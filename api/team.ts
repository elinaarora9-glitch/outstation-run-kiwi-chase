/**
 * Vercel Serverless Live Team / Squad Co-Op Mode API (`/api/team`)
 *
 * Backed by Neon Serverless PostgreSQL (`@neondatabase/serverless`):
 * - Players form 2–5 player OutStation Squads (create with 6-char invite code or join open squads).
 * - Synchronized 3-second countdown (`start_run`) launches all teammates together!
 * - Live heartbeat telemetry (`heartbeat`) streams each teammate's live score, distance, band member,
 *   and running status so everyone sees their squad running live together!
 * - Co-Op Squad Multiplier rewards playing together:
 *   1 active = ×1.0, 2 active = ×1.25, 3 active = ×1.5, 4 active = ×1.75, 5 active = ×2.0!
 * - Tracks global Top Teams Leaderboard (`best_team_score` & `total_team_score`).
 */

import { neon } from '@neondatabase/serverless';

export interface ServerTeamMember {
  playerId: string;
  playerName: string;
  city: string;
  memberName: string;
  memberIndex: number;
  laneIndex: number;
  yPos: number;
  isSliding: boolean;
  currentScore: number;
  bestRunScore: number;
  distanceM: number;
  coins: number;
  isRunning: boolean;
  isAlive: boolean;
  isOnline: boolean;
  isHost: boolean;
  lastHeartbeat: string;
}

export interface ServerTeamState {
  code: string;
  name: string;
  hostPlayerId: string;
  isPublic: boolean;
  runSessionId: number;
  runStartedAt: string | null;
  runSeed: number;
  startZoneIndex: number;
  combinedRunScore: number;
  bestTeamScore: number;
  totalTeamScore: number;
  activeRunnersCount: number;
  teamMultiplier: number;
  memberCount: number;
  maxMembers: number;
  members: ServerTeamMember[];
  updatedAt: string;
}

interface TeamRow {
  code: string;
  name: string;
  host_player_id: string;
  is_public: boolean;
  run_session_id: number;
  run_started_at: string | Date | null;
  run_seed?: number;
  start_zone_index?: number;
  best_team_score: number;
  total_team_score: number;
  created_at: string | Date;
  updated_at: string | Date;
}

interface TeamMemberRow {
  team_code: string;
  player_key: string;
  player_id: string;
  player_name: string;
  city: string;
  member_name: string;
  member_index?: number;
  lane_index?: number;
  y_pos?: number;
  is_sliding?: boolean;
  current_score: number;
  best_run_score: number;
  distance_m: number;
  coins: number;
  is_running: boolean;
  is_alive: boolean;
  last_heartbeat: string | Date;
  joined_at: string | Date;
}

const MAX_TEAM_MEMBERS = 5;
const ONLINE_WINDOW_MS = 35_000;
let teamSchemaReady = false;

function getSql() {
  const url =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    '';
  if (!url) return null;
  return neon(url);
}

function sanitizeKey(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .slice(0, 64);
}

function sanitizeCode(raw: string): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
}

function sanitizeText(raw: string, maxLen: number): string {
  return String(raw || '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function generateTeamCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function computeSquadMultiplier(activeRunners: number): number {
  if (activeRunners >= 5) return 2.0;
  if (activeRunners === 4) return 1.75;
  if (activeRunners === 3) return 1.5;
  if (activeRunners === 2) return 1.25;
  return 1.0;
}

async function ensureTeamSchema(sql: ReturnType<typeof neon>) {
  if (teamSchemaReady) return;
  await sql`
    CREATE TABLE IF NOT EXISTS teams (
      code TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      host_player_id TEXT NOT NULL,
      is_public BOOLEAN NOT NULL DEFAULT TRUE,
      run_session_id INTEGER NOT NULL DEFAULT 0,
      run_started_at TIMESTAMPTZ NULL,
      best_team_score INTEGER NOT NULL DEFAULT 0,
      total_team_score BIGINT NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS team_members (
      team_code TEXT NOT NULL REFERENCES teams(code) ON DELETE CASCADE,
      player_key TEXT NOT NULL,
      player_id TEXT NOT NULL,
      player_name TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT 'Maharashtra',
      member_name TEXT NOT NULL DEFAULT 'Shayan',
      current_score INTEGER NOT NULL DEFAULT 0,
      best_run_score INTEGER NOT NULL DEFAULT 0,
      distance_m INTEGER NOT NULL DEFAULT 0,
      coins INTEGER NOT NULL DEFAULT 0,
      is_running BOOLEAN NOT NULL DEFAULT FALSE,
      is_alive BOOLEAN NOT NULL DEFAULT TRUE,
      last_heartbeat TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (team_code, player_key)
    )
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_teams_best_score ON teams (best_team_score DESC, updated_at DESC)
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_team_members_code ON team_members (team_code, current_score DESC)
  `;
  // Safe additive migrations for live same-track 3D teammate telemetry & shared squad track seed
  await sql`ALTER TABLE teams ADD COLUMN IF NOT EXISTS run_seed INTEGER NOT NULL DEFAULT 1`;
  await sql`ALTER TABLE teams ADD COLUMN IF NOT EXISTS start_zone_index INTEGER NOT NULL DEFAULT 0`;
  await sql`ALTER TABLE team_members ADD COLUMN IF NOT EXISTS member_index INTEGER NOT NULL DEFAULT 0`;
  await sql`ALTER TABLE team_members ADD COLUMN IF NOT EXISTS lane_index INTEGER NOT NULL DEFAULT 1`;
  await sql`ALTER TABLE team_members ADD COLUMN IF NOT EXISTS y_pos REAL NOT NULL DEFAULT 0`;
  await sql`ALTER TABLE team_members ADD COLUMN IF NOT EXISTS is_sliding BOOLEAN NOT NULL DEFAULT FALSE`;
  // Ensure chat_messages table exists so team system messages always succeed
  await sql`
    CREATE TABLE IF NOT EXISTS chat_messages (
      id BIGSERIAL PRIMARY KEY,
      room_id TEXT NOT NULL DEFAULT 'global',
      player_id TEXT NOT NULL,
      player_name TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT 'Maharashtra',
      member_name TEXT NOT NULL DEFAULT 'Shayan',
      message TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'text',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  teamSchemaReady = true;
}

async function postTeamSystemChat(
  sql: ReturnType<typeof neon>,
  teamCode: string,
  text: string
) {
  try {
    const roomId = `team_${teamCode.toLowerCase()}`;
    await sql`
      INSERT INTO chat_messages (room_id, player_id, player_name, city, member_name, message, kind)
      VALUES (${roomId}, 'system', 'Squad Dispatch', 'Indian Railways', 'Kiwi', ${text.slice(0, 160)}, 'system')
    `;
  } catch {
    // Non-fatal
  }
}

async function buildTeamState(
  sql: ReturnType<typeof neon>,
  code: string
): Promise<ServerTeamState | null> {
  const teamRows = (await sql`
    SELECT * FROM teams WHERE code = ${code} LIMIT 1
  `) as TeamRow[];
  if (teamRows.length === 0) return null;
  const team = teamRows[0];

  const memberRows = (await sql`
    SELECT * FROM team_members
    WHERE team_code = ${code}
    ORDER BY current_score DESC, joined_at ASC
  `) as TeamMemberRow[];

  const nowMs = Date.now();
  const hostKey = sanitizeKey(team.host_player_id);

  const members: ServerTeamMember[] = memberRows.map((m) => {
    const hbMs = new Date(m.last_heartbeat).getTime();
    const isOnline = nowMs - hbMs <= ONLINE_WINDOW_MS;
    const isRunningNow = Boolean(m.is_running) && isOnline;
    return {
      playerId: m.player_id,
      playerName: m.player_name,
      city: m.city,
      memberName: m.member_name,
      memberIndex: Math.max(0, Math.min(4, Number(m.member_index ?? 0))),
      laneIndex: Math.max(0, Math.min(2, Number(m.lane_index ?? 1))),
      yPos: Number(m.y_pos ?? 0),
      isSliding: Boolean(m.is_sliding),
      currentScore: Number(m.current_score || 0),
      bestRunScore: Number(m.best_run_score || 0),
      distanceM: Number(m.distance_m || 0),
      coins: Number(m.coins || 0),
      isRunning: isRunningNow,
      isAlive: Boolean(m.is_alive),
      isOnline,
      isHost: sanitizeKey(m.player_id) === hostKey,
      lastHeartbeat:
        m.last_heartbeat instanceof Date
          ? m.last_heartbeat.toISOString()
          : String(m.last_heartbeat),
    };
  });

  const activeRunnersCount = members.filter((m) => m.isRunning && m.isAlive).length;
  const combinedRunScore = members.reduce((sum, m) => sum + m.currentScore, 0);
  const teamMultiplier = computeSquadMultiplier(activeRunnersCount);

  let bestTeamScore = Number(team.best_team_score || 0);
  if (combinedRunScore > bestTeamScore) {
    bestTeamScore = combinedRunScore;
    await sql`
      UPDATE teams
      SET best_team_score = GREATEST(best_team_score, ${combinedRunScore}),
          updated_at = NOW()
      WHERE code = ${code}
    `;
  }

  return {
    code: team.code,
    name: team.name,
    hostPlayerId: team.host_player_id,
    isPublic: Boolean(team.is_public),
    runSessionId: Number(team.run_session_id || 0),
    runStartedAt: team.run_started_at
      ? team.run_started_at instanceof Date
        ? team.run_started_at.toISOString()
        : String(team.run_started_at)
      : null,
    runSeed: Number(team.run_seed || 1),
    startZoneIndex: Math.max(0, Math.min(6, Number(team.start_zone_index ?? 0))),
    combinedRunScore,
    bestTeamScore,
    totalTeamScore: Number(team.total_team_score || 0),
    activeRunnersCount,
    teamMultiplier,
    memberCount: members.length,
    maxMembers: MAX_TEAM_MEMBERS,
    members,
    updatedAt:
      team.updated_at instanceof Date
        ? team.updated_at.toISOString()
        : String(team.updated_at),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.setHeader('CDN-Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const sql = getSql();
  if (!sql) {
    return res.status(503).json({ ok: false, error: 'DATABASE_URL not configured' });
  }

  try {
    await ensureTeamSchema(sql);

    if (req.method === 'GET') {
      const query = req.query || {};
      const code = sanitizeCode(query.code || '');

      if (code) {
        const teamState = await buildTeamState(sql, code);
        if (!teamState) {
          return res.status(404).json({ ok: false, error: 'Team not found' });
        }
        return res.status(200).json({
          ok: true,
          serverTime: new Date().toISOString(),
          team: teamState,
        });
      }

      // Open Public Squads (with open slots & active recently) + Top Teams Worldwide
      const openRows = (await sql`
        SELECT
          t.code,
          t.name,
          t.best_team_score,
          t.updated_at,
          COUNT(tm.player_key)::int AS member_count,
          COUNT(*) FILTER (WHERE tm.is_running AND tm.last_heartbeat > NOW() - INTERVAL '35 seconds')::int AS active_runners
        FROM teams t
        LEFT JOIN team_members tm ON tm.team_code = t.code
        WHERE t.is_public = TRUE
          AND t.updated_at > NOW() - INTERVAL '48 hours'
        GROUP BY t.code
        HAVING COUNT(tm.player_key) > 0 AND COUNT(tm.player_key) < ${MAX_TEAM_MEMBERS}
        ORDER BY active_runners DESC, t.updated_at DESC
        LIMIT 25
      `) as Array<{
        code: string;
        name: string;
        best_team_score: number;
        member_count: number;
        active_runners: number;
        updated_at: string | Date;
      }>;

      const topRows = (await sql`
        SELECT
          t.code,
          t.name,
          t.best_team_score,
          t.total_team_score,
          t.is_public,
          COUNT(tm.player_key)::int AS member_count
        FROM teams t
        LEFT JOIN team_members tm ON tm.team_code = t.code
        GROUP BY t.code
        HAVING t.best_team_score > 0 OR COUNT(tm.player_key) > 0
        ORDER BY t.best_team_score DESC, t.updated_at DESC
        LIMIT 50
      `) as Array<{
        code: string;
        name: string;
        best_team_score: number;
        total_team_score: string | number;
        is_public: boolean;
        member_count: number;
      }>;

      return res.status(200).json({
        ok: true,
        serverTime: new Date().toISOString(),
        openTeams: openRows.map((r) => ({
          code: r.code,
          name: r.name,
          bestTeamScore: Number(r.best_team_score || 0),
          memberCount: Number(r.member_count || 0),
          maxMembers: MAX_TEAM_MEMBERS,
          activeRunners: Number(r.active_runners || 0),
        })),
        topTeams: topRows.map((r, idx) => ({
          rank: idx + 1,
          code: r.code,
          name: r.name,
          bestTeamScore: Number(r.best_team_score || 0),
          totalTeamScore: Number(r.total_team_score || 0),
          isPublic: Boolean(r.is_public),
          memberCount: Number(r.member_count || 0),
          maxMembers: MAX_TEAM_MEMBERS,
        })),
      });
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      const action = String(body?.action || '').trim().toLowerCase();
      const playerId = sanitizeText(body?.playerId || `guest_${Date.now()}`, 64);
      const playerKey = sanitizeKey(playerId);
      const playerName = sanitizeText(body?.playerName || 'Passenger', 24) || 'Passenger';
      const city = sanitizeText(body?.city || 'Maharashtra', 40) || 'Maharashtra';
      const memberName = sanitizeText(body?.memberName || 'Shayan', 24) || 'Shayan';

      if (action === 'create') {
        const teamName =
          sanitizeText(body?.teamName || `${playerName}'s Squad`, 28) || 'OutStation Express';
        const isPublic = body?.isPublic !== false;

        let code = generateTeamCode();
        for (let attempt = 0; attempt < 5; attempt++) {
          const existing = (await sql`SELECT code FROM teams WHERE code = ${code}`) as Array<{
            code: string;
          }>;
          if (existing.length === 0) break;
          code = generateTeamCode();
        }

        // Remove player from any old team before creating a new one
        await sql`DELETE FROM team_members WHERE player_key = ${playerKey}`;

        await sql`
          INSERT INTO teams (code, name, host_player_id, is_public, run_session_id, updated_at)
          VALUES (${code}, ${teamName}, ${playerId}, ${isPublic}, 0, NOW())
        `;
        await sql`
          INSERT INTO team_members (
            team_code, player_key, player_id, player_name, city, member_name, last_heartbeat
          ) VALUES (
            ${code}, ${playerKey}, ${playerId}, ${playerName}, ${city}, ${memberName}, NOW()
          )
        `;

        await postTeamSystemChat(
          sql,
          code,
          `🚂 ${playerName} created "${teamName}" (Code: ${code}). Invite up to 5 teammates!`
        );

        const team = await buildTeamState(sql, code);
        return res.status(200).json({ ok: true, serverTime: new Date().toISOString(), team });
      }

      const code = sanitizeCode(body?.code || '');
      if (!code) {
        return res.status(400).json({ ok: false, error: 'Team code is required' });
      }

      if (action === 'join') {
        const teamRows = (await sql`SELECT * FROM teams WHERE code = ${code} LIMIT 1`) as TeamRow[];
        if (teamRows.length === 0) {
          return res.status(404).json({ ok: false, error: `No squad found with code "${code}"` });
        }

        const existingMember = (await sql`
          SELECT player_key FROM team_members WHERE team_code = ${code} AND player_key = ${playerKey}
        `) as Array<{ player_key: string }>;

        if (existingMember.length === 0) {
          const countRows = (await sql`
            SELECT COUNT(*)::int AS cnt FROM team_members WHERE team_code = ${code}
          `) as Array<{ cnt: number }>;
          if (Number(countRows[0]?.cnt || 0) >= MAX_TEAM_MEMBERS) {
            return res.status(409).json({
              ok: false,
              error: `Squad "${teamRows[0].name}" is full (5/5 runners).`,
            });
          }

          await sql`DELETE FROM team_members WHERE player_key = ${playerKey}`;
          await sql`
            INSERT INTO team_members (
              team_code, player_key, player_id, player_name, city, member_name, last_heartbeat
            ) VALUES (
              ${code}, ${playerKey}, ${playerId}, ${playerName}, ${city}, ${memberName}, NOW()
            )
          `;
          await postTeamSystemChat(
            sql,
            code,
            `🤝 ${playerName} (${memberName}) joined the squad!`
          );
        } else {
          await sql`
            UPDATE team_members
            SET player_name = ${playerName}, city = ${city}, member_name = ${memberName}, last_heartbeat = NOW()
            WHERE team_code = ${code} AND player_key = ${playerKey}
          `;
        }

        await sql`UPDATE teams SET updated_at = NOW() WHERE code = ${code}`;
        const team = await buildTeamState(sql, code);
        return res.status(200).json({ ok: true, serverTime: new Date().toISOString(), team });
      }

      if (action === 'leave') {
        await sql`DELETE FROM team_members WHERE team_code = ${code} AND player_key = ${playerKey}`;
        const remaining = (await sql`
          SELECT player_id FROM team_members WHERE team_code = ${code} ORDER BY joined_at ASC LIMIT 1
        `) as Array<{ player_id: string }>;
        if (remaining.length > 0) {
          await sql`
            UPDATE teams
            SET host_player_id = CASE WHEN LOWER(host_player_id) = LOWER(${playerId}) THEN ${remaining[0].player_id} ELSE host_player_id END,
                updated_at = NOW()
            WHERE code = ${code}
          `;
          await postTeamSystemChat(sql, code, `👋 ${playerName} left the squad.`);
        }
        return res.status(200).json({ ok: true });
      }

      if (action === 'start_run') {
        // Synchronized 3-second countdown + shared deterministic track seed & starting zone
        // so ALL teammates run on the EXACT SAME 3D railway track together!
        const startTimeIso = new Date(Date.now() + 3000).toISOString();
        const sharedRunSeed = Math.floor(1000 + Math.random() * 900000);
        const sharedStartZoneIndex = Math.floor(Math.random() * 7);
        await sql`
          UPDATE team_members
          SET current_score = 0, distance_m = 0, coins = 0, lane_index = 1, y_pos = 0, is_sliding = FALSE, is_running = TRUE, is_alive = TRUE
          WHERE team_code = ${code}
        `;
        await sql`
          UPDATE teams
          SET run_session_id = run_session_id + 1,
              run_started_at = ${startTimeIso}::timestamptz,
              run_seed = ${sharedRunSeed},
              start_zone_index = ${sharedStartZoneIndex},
              updated_at = NOW()
          WHERE code = ${code}
        `;
        await postTeamSystemChat(
          sql,
          code,
          `🚂 ${playerName} launched a LIVE SAME-TRACK SQUAD RUN! Launching together in 3... 2... 1!`
        );
        const team = await buildTeamState(sql, code);
        return res.status(200).json({ ok: true, serverTime: new Date().toISOString(), team });
      }

      if (action === 'heartbeat') {
        const currentScore = Math.max(0, Math.floor(Number(body?.currentScore) || 0));
        const distanceM = Math.max(0, Math.floor(Number(body?.distanceM) || 0));
        const coins = Math.max(0, Math.floor(Number(body?.coins) || 0));
        const memberIndex = Math.max(0, Math.min(4, Math.floor(Number(body?.memberIndex) || 0)));
        const laneIndex = Math.max(0, Math.min(2, Math.floor(Number(body?.laneIndex ?? 1))));
        const yPos = Math.max(0, Math.min(8, Number(body?.yPos) || 0));
        const isSliding = Boolean(body?.isSliding);
        const isRunning = Boolean(body?.isRunning);
        const isAlive = body?.isAlive !== false;
        const runFinishedDelta = Math.max(0, Math.floor(Number(body?.runFinishedScore) || 0));

        await sql`
          UPDATE team_members
          SET player_name = ${playerName},
              city = ${city},
              member_name = ${memberName},
              member_index = ${memberIndex},
              lane_index = ${laneIndex},
              y_pos = ${yPos},
              is_sliding = ${isSliding},
              current_score = ${currentScore},
              best_run_score = GREATEST(best_run_score, ${currentScore}),
              distance_m = ${distanceM},
              coins = ${coins},
              is_running = ${isRunning},
              is_alive = ${isAlive},
              last_heartbeat = NOW()
          WHERE team_code = ${code} AND player_key = ${playerKey}
        `;

        if (runFinishedDelta > 0) {
          await sql`
            UPDATE teams
            SET total_team_score = total_team_score + ${runFinishedDelta},
                updated_at = NOW()
            WHERE code = ${code}
          `;
          await postTeamSystemChat(
            sql,
            code,
            `🐾 ${playerName} got caught by Kiwi at ${distanceM}m (${currentScore.toLocaleString()} pts)! They can rejoin live or restart together.`
          );
        } else {
          await sql`UPDATE teams SET updated_at = NOW() WHERE code = ${code}`;
        }

        const team = await buildTeamState(sql, code);
        return res.status(200).json({ ok: true, serverTime: new Date().toISOString(), team });
      }

      if (action === 'cheer') {
        const cheerMsg =
          sanitizeText(body?.message || `⚡ ${playerName} sent a SQUAD CHEER! Keep running!`, 140);
        await postTeamSystemChat(sql, code, cheerMsg);
        const team = await buildTeamState(sql, code);
        return res.status(200).json({ ok: true, serverTime: new Date().toISOString(), team });
      }

      return res.status(400).json({ ok: false, error: `Unknown team action: ${action}` });
    }

    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  } catch (err) {
    console.error('Team API error:', err);
    return res.status(500).json({ ok: false, error: String(err) });
  }
}
