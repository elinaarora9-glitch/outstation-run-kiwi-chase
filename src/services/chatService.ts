/**
 * Real-Time In-Game Chat Client Service (`/api/chat`)
 * Supports Global Station Chat (`global`) and Private Team Squad Chat (`team_<CODE>`).
 */

import { getOrCreatePlayerIdentity } from './leaderboardService';

export interface ChatMessage {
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

export const QUICK_CHAT_EMOTES: Array<{ label: string; text: string }> = [
  { label: '🚂 Catch Train!', text: '🚂 Catch the train, let’s go!' },
  { label: '🐾 Kiwi Alert!', text: '🐾 Watch out — Kiwi is right behind us!' },
  { label: '🔥 Squad Go!', text: '🔥 Let’s go squad, crush that score!' },
  { label: '🎵 Stream OS!', text: '🎵 Streaming You Are Now Heading: OutStation!' },
  { label: '⚡ Boost!', text: '⚡ Team Boost! Keep running!' },
  { label: '👑 GG!', text: '👑 GG everyone! What a run!' },
];

function getApiBaseUrl(): string {
  if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
    return 'https://outstation-run-kiwi-chase.vercel.app';
  }
  return '';
}

export async function fetchChatMessages(
  roomId: string,
  afterId = 0,
  limit = 45
): Promise<{ messages: ChatMessage[]; latestId: number; ok: boolean }> {
  try {
    const params = new URLSearchParams({
      roomId,
      afterId: String(afterId),
      limit: String(limit),
      t: String(Date.now()),
    });
    const res = await fetch(`${getApiBaseUrl()}/api/chat?${params.toString()}`, {
      method: 'GET',
      cache: 'no-store',
    });
    if (!res.ok) return { messages: [], latestId: afterId, ok: false };
    const json = (await res.json()) as {
      ok?: boolean;
      messages?: ChatMessage[];
      latestId?: number;
    };
    const messages = Array.isArray(json.messages) ? json.messages : [];
    const latestId =
      typeof json.latestId === 'number'
        ? json.latestId
        : messages.length > 0
          ? messages[messages.length - 1].id
          : afterId;
    return { messages, latestId, ok: Boolean(json.ok) };
  } catch {
    return { messages: [], latestId: afterId, ok: false };
  }
}

export async function sendChatMessage(params: {
  roomId: string;
  message: string;
  memberName: string;
  kind?: 'text' | 'quick';
}): Promise<{ ok: boolean; message?: ChatMessage; error?: string }> {
  const identity = getOrCreatePlayerIdentity();
  const trimmed = params.message.trim();
  if (!trimmed) return { ok: false, error: 'Empty message' };

  try {
    const res = await fetch(`${getApiBaseUrl()}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomId: params.roomId,
        playerId: identity.playerId,
        playerName: identity.playerName,
        city: identity.city,
        memberName: params.memberName,
        message: trimmed,
        kind: params.kind || 'text',
      }),
      cache: 'no-store',
    });
    const json = (await res.json()) as {
      ok?: boolean;
      message?: ChatMessage;
      error?: string;
    };
    if (!res.ok || !json.ok) {
      return { ok: false, error: json.error || 'Could not send message' };
    }
    return { ok: true, message: json.message };
  } catch {
    return { ok: false, error: 'Network error — try again' };
  }
}
