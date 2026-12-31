/**
 * Vercel Serverless Real-Time In-Game Chat API (`/api/chat`)
 *
 * Backed by Neon Serverless PostgreSQL (`@neondatabase/serverless`):
 * - Supports both `'global'` (All-India Station Lounge) and private team rooms (`'team_<CODE>'`).
 * - Incremental polling via `?roomId=...&afterId=...` keeps payloads tiny for smooth 60fps gameplay.
 * - Includes per-player spam throttle and automatic history trimming per room (keeps latest 250 msgs).
 */

import { neon } from '@neondatabase/serverless';

export interface ServerChatMessage {
  id: number;
  roomId: string;
  playerId: string;
  playerName: string;
  city: string;
  memberName: string;
  message: string;
  kind: 'text' | 'quick' | 'system';
  createdAt: string;
}

interface ChatRow {
  id: number | string;
  room_id: string;
  player_id: string;
  player_name: string;
  city: string;
  member_name: string;
  message: string;
  kind: string;
  created_at: string | Date;
}

let chatSchemaReady = false;

function getSql() {
  const url =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    '';
  if (!url) return null;
  return neon(url);
}

function sanitizeRoomId(raw?: string): string {
  const cleaned = String(raw || 'global')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
  if (!cleaned) return 'global';
  if (cleaned === 'global' || cleaned.startsWith('team_')) {
    return cleaned.slice(0, 32);
  }
  return 'global';
}

function sanitizeText(raw: string, maxLen: number): string {
  return String(raw || '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function mapChatRow(row: ChatRow): ServerChatMessage {
  const kind =
    row.kind === 'quick' || row.kind === 'system' ? row.kind : 'text';
  return {
    id: Number(row.id),
    roomId: row.room_id,
    playerId: row.player_id,
    playerName: row.player_name,
    city: row.city,
    memberName: row.member_name,
    message: row.message,
    kind,
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at || new Date().toISOString()),
  };
}

async function ensureChatSchema(sql: ReturnType<typeof neon>) {
  if (chatSchemaReady) return;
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
  await sql`
    CREATE INDEX IF NOT EXISTS idx_chat_room_id
    ON chat_messages (room_id, id DESC)
  `;
  chatSchemaReady = true;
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
    return res.status(503).json({ ok: false, error: 'DATABASE_URL not configured', messages: [] });
  }

  try {
    await ensureChatSchema(sql);

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      const roomId = sanitizeRoomId(body?.roomId);
      const playerId = sanitizeText(body?.playerId || `guest_${Date.now()}`, 64);
      const playerName = sanitizeText(body?.playerName || 'Passenger', 24) || 'Passenger';
      const city = sanitizeText(body?.city || 'Maharashtra', 40) || 'Maharashtra';
      const memberName = sanitizeText(body?.memberName || 'Shayan', 24) || 'Shayan';
      const message = sanitizeText(body?.message || '', 160);
      const kind =
        body?.kind === 'quick' || body?.kind === 'system' ? body.kind : 'text';

      if (!message) {
        return res.status(400).json({ ok: false, error: 'Message cannot be empty' });
      }

      // Gentle per-player anti-spam rate check (skip for system messages)
      if (kind !== 'system') {
        const recent = (await sql`
          SELECT created_at
          FROM chat_messages
          WHERE room_id = ${roomId} AND player_id = ${playerId}
          ORDER BY id DESC
          LIMIT 1
        `) as Array<{ created_at: string | Date }>;
        if (recent.length > 0) {
          const lastMs = new Date(recent[0].created_at).getTime();
          if (Date.now() - lastMs < 800) {
            return res.status(429).json({
              ok: false,
              error: 'Slow down a moment before sending another message.',
            });
          }
        }
      }

      const inserted = (await sql`
        INSERT INTO chat_messages (
          room_id, player_id, player_name, city, member_name, message, kind
        ) VALUES (
          ${roomId}, ${playerId}, ${playerName}, ${city}, ${memberName}, ${message}, ${kind}
        )
        RETURNING *
      `) as ChatRow[];

      // Keep table lean: trim older messages beyond latest 250 per room
      await sql`
        DELETE FROM chat_messages
        WHERE room_id = ${roomId}
          AND id < (
            SELECT COALESCE(MIN(id), 0)
            FROM (
              SELECT id FROM chat_messages
              WHERE room_id = ${roomId}
              ORDER BY id DESC
              LIMIT 250
            ) keep_rows
          )
      `;

      const created = inserted[0] ? mapChatRow(inserted[0]) : null;
      return res.status(200).json({
        ok: true,
        message: created,
        latestId: created?.id ?? 0,
      });
    }

    // GET: Fetch messages for a room (either latest N or incremental afterId)
    const query = req.query || {};
    const roomId = sanitizeRoomId(query.roomId);
    const afterId = Math.max(0, Math.floor(Number(query.afterId) || 0));
    const limit = Math.max(1, Math.min(80, Math.floor(Number(query.limit) || 40)));

    let rows: ChatRow[] = [];
    if (afterId > 0) {
      rows = (await sql`
        SELECT *
        FROM chat_messages
        WHERE room_id = ${roomId} AND id > ${afterId}
        ORDER BY id ASC
        LIMIT ${limit}
      `) as ChatRow[];
    } else {
      const descRows = (await sql`
        SELECT *
        FROM chat_messages
        WHERE room_id = ${roomId}
        ORDER BY id DESC
        LIMIT ${limit}
      `) as ChatRow[];
      rows = descRows.reverse();
    }

    const messages = rows.map(mapChatRow);
    const latestId =
      messages.length > 0 ? messages[messages.length - 1].id : afterId;

    return res.status(200).json({
      ok: true,
      roomId,
      latestId,
      messages,
      serverTime: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Chat API error:', err);
    return res.status(500).json({ ok: false, error: String(err), messages: [] });
  }
}
