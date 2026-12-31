/**
 * Live Team / Squad Co-Op Mode Client Service (`/api/team`)
 * Enables 2–5 players to team up, launch synchronized runs together, earn up to ×2.0 Squad Multiplier,
 * see teammates' live scores & distances while playing, and compete on the Global Top Teams Leaderboard.
 */

import { getOrCreatePlayerIdentity } from './leaderboardService';

export interface TeamMember {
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

export interface TeamState {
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
  members: TeamMember[];
  updatedAt: string;
}

export interface OpenTeamSummary {
  code: string;
  name: string;
  bestTeamScore: number;
  memberCount: number;
  maxMembers: number;
  activeRunners: number;
}

export interface TopTeamSummary {
  rank: number;
  code: string;
  name: string;
  bestTeamScore: number;
  totalTeamScore: number;
  isPublic: boolean;
  memberCount: number;
  maxMembers: number;
}

const ACTIVE_TEAM_CODE_KEY = 'outstation_active_team_code_v1';

function getApiBaseUrl(): string {
  if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
    return 'https://outstation-run-kiwi-chase.vercel.app';
  }
  return '';
}

export function getSavedTeamCode(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(ACTIVE_TEAM_CODE_KEY);
    return raw ? raw.trim().toUpperCase() : null;
  } catch {
    return null;
  }
}

export function saveTeamCode(code: string | null) {
  if (typeof window === 'undefined') return;
  try {
    if (code) {
      localStorage.setItem(ACTIVE_TEAM_CODE_KEY, code.trim().toUpperCase());
    } else {
      localStorage.removeItem(ACTIVE_TEAM_CODE_KEY);
    }
  } catch {
    // Ignore
  }
}

export function getInviteTeamCodeFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('team');
  if (!raw) return null;
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  return cleaned.length >= 4 ? cleaned : null;
}

export function buildTeamInviteLink(code: string): string {
  const origin =
    typeof window !== 'undefined' && window.location.protocol !== 'file:'
      ? window.location.origin
      : 'https://outstation-run-kiwi-chase.vercel.app';
  return `${origin}/?team=${encodeURIComponent(code.toUpperCase())}`;
}

export async function fetchOpenAndTopTeams(): Promise<{
  openTeams: OpenTeamSummary[];
  topTeams: TopTeamSummary[];
}> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/team?t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
    });
    if (!res.ok) return { openTeams: [], topTeams: [] };
    const json = (await res.json()) as {
      openTeams?: OpenTeamSummary[];
      topTeams?: TopTeamSummary[];
    };
    return {
      openTeams: Array.isArray(json.openTeams) ? json.openTeams : [],
      topTeams: Array.isArray(json.topTeams) ? json.topTeams : [],
    };
  } catch {
    return { openTeams: [], topTeams: [] };
  }
}

export async function fetchTeamState(
  code: string
): Promise<{ team: TeamState | null; serverTimeMs: number; notFound?: boolean }> {
  try {
    const res = await fetch(
      `${getApiBaseUrl()}/api/team?code=${encodeURIComponent(code)}&t=${Date.now()}`,
      { method: 'GET', cache: 'no-store' }
    );
    if (res.status === 404) {
      return { team: null, serverTimeMs: Date.now(), notFound: true };
    }
    if (!res.ok) return { team: null, serverTimeMs: Date.now() };
    const json = (await res.json()) as { team?: TeamState; serverTime?: string };
    return {
      team: json.team || null,
      serverTimeMs: json.serverTime ? Date.parse(json.serverTime) : Date.now(),
    };
  } catch {
    return { team: null, serverTimeMs: Date.now() };
  }
}

export async function createTeam(params: {
  teamName: string;
  isPublic: boolean;
  memberName: string;
}): Promise<{ ok: boolean; team?: TeamState; error?: string }> {
  const identity = getOrCreatePlayerIdentity();
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/team`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'create',
        playerId: identity.playerId,
        playerName: identity.playerName,
        city: identity.city,
        memberName: params.memberName,
        teamName: params.teamName,
        isPublic: params.isPublic,
      }),
      cache: 'no-store',
    });
    const json = (await res.json()) as { ok?: boolean; team?: TeamState; error?: string };
    if (!res.ok || !json.ok || !json.team) {
      return { ok: false, error: json.error || 'Could not create team' };
    }
    saveTeamCode(json.team.code);
    return { ok: true, team: json.team };
  } catch {
    return { ok: false, error: 'Network error — try again' };
  }
}

export async function joinTeam(params: {
  code: string;
  memberName: string;
}): Promise<{ ok: boolean; team?: TeamState; error?: string }> {
  const identity = getOrCreatePlayerIdentity();
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/team`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'join',
        code: params.code.trim().toUpperCase(),
        playerId: identity.playerId,
        playerName: identity.playerName,
        city: identity.city,
        memberName: params.memberName,
      }),
      cache: 'no-store',
    });
    const json = (await res.json()) as { ok?: boolean; team?: TeamState; error?: string };
    if (!res.ok || !json.ok || !json.team) {
      return { ok: false, error: json.error || 'Could not join squad' };
    }
    saveTeamCode(json.team.code);
    return { ok: true, team: json.team };
  } catch {
    return { ok: false, error: 'Network error — try again' };
  }
}

export async function leaveTeam(code: string): Promise<void> {
  const identity = getOrCreatePlayerIdentity();
  saveTeamCode(null);
  try {
    await fetch(`${getApiBaseUrl()}/api/team`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'leave',
        code,
        playerId: identity.playerId,
        playerName: identity.playerName,
      }),
      keepalive: true,
      cache: 'no-store',
    });
  } catch {
    // Ignore
  }
}

export async function triggerTeamRunStart(params: {
  code: string;
  memberName: string;
}): Promise<{ ok: boolean; team?: TeamState; serverTimeMs: number }> {
  const identity = getOrCreatePlayerIdentity();
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/team`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'start_run',
        code: params.code,
        playerId: identity.playerId,
        playerName: identity.playerName,
        city: identity.city,
        memberName: params.memberName,
      }),
      cache: 'no-store',
    });
    const json = (await res.json()) as {
      ok?: boolean;
      team?: TeamState;
      serverTime?: string;
    };
    return {
      ok: Boolean(res.ok && json.ok),
      team: json.team,
      serverTimeMs: json.serverTime ? Date.parse(json.serverTime) : Date.now(),
    };
  } catch {
    return { ok: false, serverTimeMs: Date.now() };
  }
}

export async function sendTeamHeartbeat(params: {
  code: string;
  memberName: string;
  memberIndex: number;
  laneIndex: number;
  yPos: number;
  isSliding: boolean;
  currentScore: number;
  distanceM: number;
  coins: number;
  isRunning: boolean;
  isAlive: boolean;
  runFinishedScore?: number;
}): Promise<{ team: TeamState | null; serverTimeMs: number }> {
  const identity = getOrCreatePlayerIdentity();
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/team`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'heartbeat',
        code: params.code,
        playerId: identity.playerId,
        playerName: identity.playerName,
        city: identity.city,
        memberName: params.memberName,
        memberIndex: params.memberIndex,
        laneIndex: params.laneIndex,
        yPos: Number(params.yPos.toFixed(2)),
        isSliding: params.isSliding,
        currentScore: Math.floor(params.currentScore),
        distanceM: Math.floor(params.distanceM),
        coins: Math.floor(params.coins),
        isRunning: params.isRunning,
        isAlive: params.isAlive,
        runFinishedScore: params.runFinishedScore ? Math.floor(params.runFinishedScore) : 0,
      }),
      keepalive: Boolean(params.runFinishedScore),
      cache: 'no-store',
    });
    if (!res.ok) return { team: null, serverTimeMs: Date.now() };
    const json = (await res.json()) as { team?: TeamState; serverTime?: string };
    return {
      team: json.team || null,
      serverTimeMs: json.serverTime ? Date.parse(json.serverTime) : Date.now(),
    };
  } catch {
    return { team: null, serverTimeMs: Date.now() };
  }
}

export async function sendTeamCheer(params: {
  code: string;
  memberName: string;
  message?: string;
}): Promise<TeamState | null> {
  const identity = getOrCreatePlayerIdentity();
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/team`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'cheer',
        code: params.code,
        playerId: identity.playerId,
        playerName: identity.playerName,
        memberName: params.memberName,
        message: params.message,
      }),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { team?: TeamState };
    return json.team || null;
  } catch {
    return null;
  }
}
