/**
 * Vercel Serverless Unlimited-Scale Global Leaderboard API (`/api/leaderboard`)
 *
 * Powered by **Neon Serverless PostgreSQL (`@neondatabase/serverless`)**:
 * - Supports 1,000 to 1,000,000+ players with indexed O(log N) SQL queries (zero Blob limits!).
 * - Atomic `INSERT ... ON CONFLICT DO UPDATE` guarantees zero race conditions even when
 *   hundreds of players finish runs or stream songs at the exact same millisecond.
 * - Cumulative lifetime stream counting: `songs_streamed = GREATEST(prev + streamDelta, reported)`.
 * - Server-side pagination (`offset`, `limit`), global search (`search`), sort (`score` | `streams`),
 *   total player & total global stream stats, and exact `currentUserRank` lookup across all rows.
 */

import { neon } from '@neondatabase/serverless';

export interface ServerLeaderboardEntry {
  id: string;
  playerId: string;
  playerName: string;
  city: string;
  score: number;
  distanceM: number;
  favoriteMember: string;
  songsStreamed: number;
  createdAt: string;
  updatedAt?: string;
  rank?: number;
}

interface DbRow {
  player_key: string;
  id: string;
  player_id: string;
  player_name: string;
  city: string;
  score: number;
  distance_m: number;
  favorite_member: string;
  songs_streamed: number;
  created_at: string;
  updated_at: string | Date;
  rank?: number | string;
}

let schemaInitialized = false;

function getSql() {
  const url =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    '';
  if (!url) return null;
  return neon(url);
}

function isSeededFakeEntry(item: { id?: string; playerId?: string }): boolean {
  const id = (item.id || '').toLowerCase();
  const pid = (item.playerId || '').toLowerCase();
  return id.startsWith('seed_') || pid.startsWith('seed_');
}

function sanitizePlayerKey(raw: string): string {
  const cleaned = raw.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  return (cleaned || `anon_${Date.now()}`).slice(0, 64);
}

function mapRow(row: DbRow): ServerLeaderboardEntry {
  return {
    id: row.id,
    playerId: row.player_id,
    playerName: row.player_name,
    city: row.city,
    score: Number(row.score || 0),
    distanceM: Number(row.distance_m || 0),
    favoriteMember: row.favorite_member,
    songsStreamed: Number(row.songs_streamed || 0),
    createdAt: row.created_at,
    updatedAt:
      row.updated_at instanceof Date
        ? row.updated_at.toISOString()
        : String(row.updated_at || new Date().toISOString()),
    rank: row.rank !== undefined ? Number(row.rank) : undefined,
  };
}

async function ensureSchema(sql: ReturnType<typeof neon>) {
  if (schemaInitialized) return;
  await sql`
    CREATE TABLE IF NOT EXISTS leaderboard_entries (
      player_key TEXT PRIMARY KEY,
      id TEXT NOT NULL,
      player_id TEXT NOT NULL,
      player_name TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT 'Maharashtra',
      score INTEGER NOT NULL DEFAULT 0,
      distance_m INTEGER NOT NULL DEFAULT 0,
      favorite_member TEXT NOT NULL DEFAULT 'Shayan Pattem',
      songs_streamed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_lb_score
    ON leaderboard_entries (score DESC, songs_streamed DESC, distance_m DESC)
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_lb_streams
    ON leaderboard_entries (songs_streamed DESC, score DESC, distance_m DESC)
  `;
  schemaInitialized = true;
}

async function upsertPlayerEntry(
  sql: ReturnType<typeof neon>,
  payload: {
    playerId?: string;
    playerName?: string;
    city?: string;
    score?: number;
    distanceM?: number;
    favoriteMember?: string;
    songsStreamed?: number;
    streamDelta?: number;
    createdAt?: string;
  },
  preserveExistingProfileIfOlder = false
): Promise<string | null> {
  if (isSeededFakeEntry({ id: payload.playerId, playerId: payload.playerId })) {
    return null;
  }

  const rawPlayerId = String(payload.playerId || payload.playerName || `anon_${Date.now()}`);
  const safeKey = sanitizePlayerKey(rawPlayerId);
  const id = `user_${safeKey}`;
  const playerName = String(payload.playerName || 'Passenger Runner').trim().slice(0, 24) || 'Passenger Runner';
  const city = String(payload.city || 'Maharashtra').trim().slice(0, 44) || 'Maharashtra';
  const favoriteMember = String(payload.favoriteMember || 'Shayan Pattem').trim().slice(0, 32) || 'Shayan Pattem';
  const score = Math.max(0, Math.floor(Number(payload.score) || 0));
  const distanceM = Math.max(0, Math.floor(Number(payload.distanceM) || 0));
  const streamDelta = Math.max(0, Math.min(500, Math.floor(Number(payload.streamDelta) || 0)));
  const reportedStreams = Math.max(0, Math.floor(Number(payload.songsStreamed) || 0));
  const initialStreams = Math.max(streamDelta, reportedStreams);
  const createdAt = String(payload.createdAt || new Date().toISOString().slice(0, 10)).slice(0, 20);

  if (preserveExistingProfileIfOlder) {
    // Backfill mode: insert missing players or merge higher score/streams without overwriting newer profile edits
    await sql`
      INSERT INTO leaderboard_entries (
        player_key, id, player_id, player_name, city,
        score, distance_m, favorite_member, songs_streamed, created_at, updated_at
      ) VALUES (
        ${safeKey}, ${id}, ${rawPlayerId}, ${playerName}, ${city},
        ${score}, ${distanceM}, ${favoriteMember}, ${initialStreams}, ${createdAt}, NOW()
      )
      ON CONFLICT (player_key) DO UPDATE SET
        score = GREATEST(leaderboard_entries.score, EXCLUDED.score),
        distance_m = GREATEST(leaderboard_entries.distance_m, EXCLUDED.distance_m),
        songs_streamed = GREATEST(leaderboard_entries.songs_streamed, EXCLUDED.songs_streamed)
    `;
  } else {
    // Live submit / stream sync mode: atomically preserve max score & accumulate lifetime streams!
    await sql`
      INSERT INTO leaderboard_entries (
        player_key, id, player_id, player_name, city,
        score, distance_m, favorite_member, songs_streamed, created_at, updated_at
      ) VALUES (
        ${safeKey}, ${id}, ${rawPlayerId}, ${playerName}, ${city},
        ${score}, ${distanceM}, ${favoriteMember}, ${initialStreams}, ${createdAt}, NOW()
      )
      ON CONFLICT (player_key) DO UPDATE SET
        player_name = CASE WHEN EXCLUDED.player_name <> '' THEN EXCLUDED.player_name ELSE leaderboard_entries.player_name END,
        city = CASE WHEN EXCLUDED.city <> '' THEN EXCLUDED.city ELSE leaderboard_entries.city END,
        favorite_member = CASE WHEN EXCLUDED.favorite_member <> '' THEN EXCLUDED.favorite_member ELSE leaderboard_entries.favorite_member END,
        score = GREATEST(leaderboard_entries.score, EXCLUDED.score),
        distance_m = GREATEST(leaderboard_entries.distance_m, EXCLUDED.distance_m),
        songs_streamed = GREATEST(
          leaderboard_entries.songs_streamed + ${streamDelta},
          EXCLUDED.songs_streamed
        ),
        updated_at = NOW()
    `;
  }

  return rawPlayerId;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.setHeader('CDN-Cache-Control', 'no-store');
  res.setHeader('Vercel-CDN-Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const sql = getSql();
  if (!sql) {
    return res.status(503).json({
      ok: false,
      storage: 'unconfigured',
      error: 'DATABASE_URL not configured',
      totalPlayers: 0,
      filteredTotal: 0,
      totalGlobalStreams: 0,
      offset: 0,
      limit: 100,
      hasMore: false,
      currentUserRank: null,
      currentUserEntry: null,
      entries: [],
    });
  }

  try {
    await ensureSchema(sql);

    let postedPlayerId = '';

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;

      // Optional automatic recovery of cached real players from before Blob quota suspension
      if (body && Array.isArray(body.restoreEntries)) {
        const toRestore = body.restoreEntries.slice(0, 250);
        for (const item of toRestore) {
          if (!item || typeof item.score !== 'number' || isSeededFakeEntry(item)) continue;
          await upsertPlayerEntry(sql, item, true);
        }
      }

      if (
        body &&
        (typeof body.score === 'number' ||
          typeof body.streamDelta === 'number' ||
          typeof body.songsStreamed === 'number')
      ) {
        const upsertedId = await upsertPlayerEntry(sql, body, false);
        if (upsertedId) postedPlayerId = upsertedId;
      }
    }

    const query = req.query || {};
    const sortBy: 'score' | 'streams' = query.sortBy === 'streams' ? 'streams' : 'score';
    const offset = Math.max(0, Math.floor(Number(query.offset) || 0));
    const limit = Math.max(1, Math.min(500, Math.floor(Number(query.limit) || 100)));
    const searchRaw = typeof query.search === 'string' ? query.search.trim() : '';
    const requestedPlayerId =
      typeof query.playerId === 'string' && query.playerId.trim()
        ? query.playerId.trim()
        : postedPlayerId;

    // 1. Global aggregate totals (fast SQL aggregation across unlimited players)
    const totalsRows = (await sql`
      SELECT
        COUNT(*)::int AS total_players,
        COALESCE(SUM(songs_streamed), 0)::bigint AS total_streams
      FROM leaderboard_entries
    `) as Array<{ total_players: number; total_streams: string | number }>;

    const totalPlayers = Number(totalsRows[0]?.total_players || 0);
    const totalGlobalStreams = Number(totalsRows[0]?.total_streams || 0);

    // 2. Paginated (and optionally searched) rankings with exact 1-based global rank
    let pageRows: DbRow[] = [];
    let filteredTotal = totalPlayers;

    if (searchRaw) {
      const pattern = `%${searchRaw}%`;
      const countRows = (await sql`
        SELECT COUNT(*)::int AS cnt
        FROM leaderboard_entries
        WHERE player_name ILIKE ${pattern}
           OR city ILIKE ${pattern}
           OR favorite_member ILIKE ${pattern}
      `) as Array<{ cnt: number }>;
      filteredTotal = Number(countRows[0]?.cnt || 0);

      if (sortBy === 'streams') {
        pageRows = (await sql`
          WITH ranked AS (
            SELECT *,
              ROW_NUMBER() OVER (ORDER BY songs_streamed DESC, score DESC, distance_m DESC, updated_at ASC) AS rank
            FROM leaderboard_entries
          )
          SELECT * FROM ranked
          WHERE player_name ILIKE ${pattern}
             OR city ILIKE ${pattern}
             OR favorite_member ILIKE ${pattern}
          ORDER BY rank ASC
          LIMIT ${limit} OFFSET ${offset}
        `) as DbRow[];
      } else {
        pageRows = (await sql`
          WITH ranked AS (
            SELECT *,
              ROW_NUMBER() OVER (ORDER BY score DESC, songs_streamed DESC, distance_m DESC, updated_at ASC) AS rank
            FROM leaderboard_entries
          )
          SELECT * FROM ranked
          WHERE player_name ILIKE ${pattern}
             OR city ILIKE ${pattern}
             OR favorite_member ILIKE ${pattern}
          ORDER BY rank ASC
          LIMIT ${limit} OFFSET ${offset}
        `) as DbRow[];
      }
    } else if (sortBy === 'streams') {
      pageRows = (await sql`
        SELECT *
        FROM leaderboard_entries
        ORDER BY songs_streamed DESC, score DESC, distance_m DESC, updated_at ASC
        LIMIT ${limit} OFFSET ${offset}
      `) as DbRow[];
      pageRows = pageRows.map((row, idx) => ({ ...row, rank: offset + idx + 1 }));
    } else {
      pageRows = (await sql`
        SELECT *
        FROM leaderboard_entries
        ORDER BY score DESC, songs_streamed DESC, distance_m DESC, updated_at ASC
        LIMIT ${limit} OFFSET ${offset}
      `) as DbRow[];
      pageRows = pageRows.map((row, idx) => ({ ...row, rank: offset + idx + 1 }));
    }

    // 3. Exact global rank & record for the current player (even if ranked #50,000!)
    let currentUserRank: number | null = null;
    let currentUserEntry: ServerLeaderboardEntry | null = null;

    if (requestedPlayerId) {
      const reqKey = sanitizePlayerKey(requestedPlayerId);
      const userRows = (await sql`
        SELECT * FROM leaderboard_entries WHERE player_key = ${reqKey} LIMIT 1
      `) as DbRow[];

      if (userRows.length > 0) {
        const u = userRows[0];
        let aheadRows: Array<{ ahead: number }> = [{ ahead: 0 }];
        if (sortBy === 'streams') {
          aheadRows = (await sql`
            SELECT COUNT(*)::int AS ahead
            FROM leaderboard_entries
            WHERE songs_streamed > ${u.songs_streamed}
               OR (songs_streamed = ${u.songs_streamed} AND score > ${u.score})
               OR (songs_streamed = ${u.songs_streamed} AND score = ${u.score} AND distance_m > ${u.distance_m})
          `) as Array<{ ahead: number }>;
        } else {
          aheadRows = (await sql`
            SELECT COUNT(*)::int AS ahead
            FROM leaderboard_entries
            WHERE score > ${u.score}
               OR (score = ${u.score} AND songs_streamed > ${u.songs_streamed})
               OR (score = ${u.score} AND songs_streamed = ${u.songs_streamed} AND distance_m > ${u.distance_m})
          `) as Array<{ ahead: number }>;
        }
        currentUserRank = Number(aheadRows[0]?.ahead || 0) + 1;
        currentUserEntry = mapRow({ ...u, rank: currentUserRank });
      }
    }

    const entries = pageRows.map(mapRow);

    return res.status(200).json({
      ok: true,
      storage: 'neon_postgres',
      totalPlayers,
      totalCloudPlayers: totalPlayers,
      filteredTotal,
      totalGlobalStreams,
      offset,
      limit,
      hasMore: offset + entries.length < filteredTotal,
      sortBy,
      currentUserRank,
      currentUserEntry,
      updatedAt: new Date().toISOString(),
      entries,
    });
  } catch (err) {
    console.error('Neon Postgres leaderboard error:', err);
    return res.status(500).json({
      ok: false,
      storage: 'error',
      error: String(err),
      totalPlayers: 0,
      filteredTotal: 0,
      totalGlobalStreams: 0,
      offset: 0,
      limit: 100,
      hasMore: false,
      currentUserRank: null,
      currentUserEntry: null,
      entries: [],
    });
  }
}
