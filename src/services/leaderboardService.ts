/**
 * Unlimited-Scale Multi-User Global Leaderboard Service (Backed by Vercel Blob Cloud Storage)
 *
 * Supports 1,000 to 100,000+ players worldwide with server-side pagination, search,
 * exact global rank lookup, and cumulative lifetime Spotify stream tracking:
 * 1. Primary Cloud API: Vercel Serverless `/api/leaderboard` backed by Vercel Blob
 *    (`scores/*.json` + `deltas/*.json` + `leaderboard/master-index.json`).
 * 2. Cumulative Streams: Every stream through the website (Spotify Embed, Spotify Connect,
 *    Background Spotify App, or Spotify App launch) atomically adds to the player's
 *    lifetime cloud stream total — across runs, sessions, and visits!
 * 3. Instant Cross-Tab Sync (`BroadcastChannel` + `localStorage` event listener).
 */

export interface LeaderboardEntry {
  id: string;
  playerId?: string;
  playerName: string;
  city: string;
  score: number;
  distanceM: number;
  favoriteMember: string;
  songsStreamed: number;
  createdAt: string;
  updatedAt?: string;
  rank?: number;
  isCurrentUser?: boolean;
}

export interface LeaderboardPageResponse {
  entries: LeaderboardEntry[];
  totalPlayers: number;
  filteredTotal: number;
  totalGlobalStreams: number;
  offset: number;
  limit: number;
  hasMore: boolean;
  sortBy: 'score' | 'streams';
  currentUserRank: number | null;
  currentUserEntry: LeaderboardEntry | null;
}

const LOCAL_LB_KEY = 'outstation_kiwi_leaderboard_v4';
const NEON_BACKFILL_DONE_KEY = 'outstation_neon_backfill_v1';
const PLAYER_ID_KEY = 'outstation_player_uid';
const FAN_NAME_KEY = 'outstation_fan_name';
const FAN_CITY_KEY = 'outstation_fan_city';

function isSeededFakeEntry(item: { id?: string; playerId?: string }): boolean {
  const id = (item.id || '').toLowerCase();
  const pid = (item.playerId || '').toLowerCase();
  return id.startsWith('seed_') || pid.startsWith('seed_');
}

export const INDIAN_STATES: string[] = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

export const INDIAN_UNION_TERRITORIES: string[] = [
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
];

const LEGACY_CITY_TO_STATE: Record<string, string> = {
  Mumbai: 'Maharashtra',
  Pune: 'Maharashtra',
  'Delhi NCR': 'Delhi',
  Bengaluru: 'Karnataka',
  Hyderabad: 'Telangana',
  Kolkata: 'West Bengal',
  Chennai: 'Tamil Nadu',
  Jaipur: 'Rajasthan',
};

export function normalizeStateSelection(raw?: string | null): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return 'Maharashtra';
  if (LEGACY_CITY_TO_STATE[trimmed]) return LEGACY_CITY_TO_STATE[trimmed];
  if (INDIAN_STATES.includes(trimmed) || INDIAN_UNION_TERRITORIES.includes(trimmed)) {
    return trimmed;
  }
  return 'Maharashtra';
}

let lbBroadcastChannel: BroadcastChannel | null = null;
if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
  try {
    lbBroadcastChannel = new BroadcastChannel('outstation_live_leaderboard');
  } catch {
    lbBroadcastChannel = null;
  }
}

function getApiBaseUrl(): string {
  if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
    return 'https://outstation-run-kiwi-chase.vercel.app';
  }
  return '';
}

function normalizeKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
}

export function getOrCreatePlayerIdentity(): {
  playerId: string;
  playerName: string;
  city: string;
} {
  if (typeof window === 'undefined') {
    return { playerId: 'guest', playerName: 'Passenger_001', city: 'Maharashtra' };
  }
  let playerId = localStorage.getItem(PLAYER_ID_KEY);
  if (!playerId) {
    playerId = `uid_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    localStorage.setItem(PLAYER_ID_KEY, playerId);
  }
  let playerName = localStorage.getItem(FAN_NAME_KEY);
  if (!playerName) {
    const suffix = Math.floor(100 + Math.random() * 900);
    playerName = `Passenger_${suffix}`;
    localStorage.setItem(FAN_NAME_KEY, playerName);
  }
  const rawCity = localStorage.getItem(FAN_CITY_KEY);
  const city = normalizeStateSelection(rawCity);
  if (rawCity !== city) {
    localStorage.setItem(FAN_CITY_KEY, city);
  }
  return { playerId, playerName, city };
}

export function updatePlayerProfile(playerName: string, city: string) {
  if (typeof window === 'undefined') return;
  if (playerName.trim()) {
    localStorage.setItem(FAN_NAME_KEY, playerName.trim());
  }
  if (city.trim()) {
    localStorage.setItem(FAN_CITY_KEY, city.trim());
  }
}

function tagCurrentUser(
  entries: LeaderboardEntry[],
  currentPlayerId: string
): LeaderboardEntry[] {
  const normalizedCurrent = normalizeKey(currentPlayerId);
  return entries
    .filter((item) => item && typeof item.score === 'number' && !isSeededFakeEntry(item))
    .map((item) => ({
      ...item,
      isCurrentUser:
        Boolean(item.isCurrentUser) ||
        (item.playerId ? normalizeKey(item.playerId) === normalizedCurrent : false),
    }));
}

function deduplicateAndSortLocal(
  entries: LeaderboardEntry[],
  currentPlayerId: string,
  sortBy: 'score' | 'streams' = 'score'
): LeaderboardEntry[] {
  const normalizedCurrent = normalizeKey(currentPlayerId);
  const map = new Map<string, LeaderboardEntry>();

  for (const item of entries) {
    if (!item || typeof item.score !== 'number' || isSeededFakeEntry(item)) continue;
    const key = normalizeKey(item.playerId || item.playerName || item.id);
    const existing = map.get(key);
    const isCurrentUser =
      Boolean(item.isCurrentUser) ||
      (item.playerId ? normalizeKey(item.playerId) === normalizedCurrent : false);

    if (!existing) {
      map.set(key, { ...item, isCurrentUser });
    } else {
      const incomingTime = item.updatedAt ? Date.parse(item.updatedAt) : 0;
      const existingTime = existing.updatedAt ? Date.parse(existing.updatedAt) : 0;
      const incomingIsNewer = incomingTime >= existingTime;

      map.set(key, {
        ...existing,
        ...(incomingIsNewer ? item : {}),
        playerName: incomingIsNewer ? item.playerName : existing.playerName,
        city: incomingIsNewer ? item.city : existing.city,
        favoriteMember: incomingIsNewer ? item.favoriteMember : existing.favoriteMember,
        score: Math.max(item.score, existing.score),
        distanceM: Math.max(item.distanceM || 0, existing.distanceM || 0),
        songsStreamed: Math.max(item.songsStreamed || 0, existing.songsStreamed || 0),
        updatedAt: incomingIsNewer ? item.updatedAt : existing.updatedAt,
        isCurrentUser: isCurrentUser || existing.isCurrentUser,
      });
    }
  }

  return Array.from(map.values())
    .sort((a, b) => {
      if (sortBy === 'streams') {
        if (b.songsStreamed !== a.songsStreamed) return b.songsStreamed - a.songsStreamed;
        return b.score - a.score;
      }
      if (b.score !== a.score) return b.score - a.score;
      return b.songsStreamed - a.songsStreamed;
    })
    .map((e, i) => ({ ...e, rank: e.rank ?? i + 1 }));
}

function readLocalCache(): LeaderboardEntry[] {
  try {
    localStorage.removeItem('outstation_kiwi_leaderboard_v3');
    const raw = localStorage.getItem(LOCAL_LB_KEY);
    return raw ? (JSON.parse(raw) as LeaderboardEntry[]) : [];
  } catch {
    return [];
  }
}

function writeLocalCache(entries: LeaderboardEntry[]) {
  try {
    // Store at most 250 top entries in localStorage to stay well below browser 5MB quota
    localStorage.setItem(LOCAL_LB_KEY, JSON.stringify(entries.slice(0, 250)));
  } catch {
    // Ignore storage quota
  }
}

/**
 * Fetches a paginated slice of the unlimited global leaderboard from `/api/leaderboard`,
 * along with total player count, total global streams, and the current user's exact global rank.
 */
export async function fetchLeaderboardPage(options?: {
  offset?: number;
  limit?: number;
  search?: string;
  sortBy?: 'score' | 'streams';
}): Promise<LeaderboardPageResponse> {
  const { playerId } = getOrCreatePlayerIdentity();
  const offset = Math.max(0, options?.offset ?? 0);
  const limit = Math.max(1, Math.min(500, options?.limit ?? 100));
  const search = (options?.search || '').trim();
  const sortBy: 'score' | 'streams' = options?.sortBy === 'streams' ? 'streams' : 'score';

  const params = new URLSearchParams({
    offset: String(offset),
    limit: String(limit),
    sortBy,
    playerId,
    t: String(Date.now()),
  });
  if (search) {
    params.set('search', search);
  }

  try {
    const apiRes = await fetch(`${getApiBaseUrl()}/api/leaderboard?${params.toString()}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'Cache-Control': 'no-cache',
      },
      cache: 'no-store',
    });

    if (apiRes.ok) {
      const json = (await apiRes.json()) as {
        storage?: string;
        entries?: LeaderboardEntry[];
        totalPlayers?: number;
        filteredTotal?: number;
        totalGlobalStreams?: number;
        offset?: number;
        limit?: number;
        hasMore?: boolean;
        sortBy?: 'score' | 'streams';
        currentUserRank?: number | null;
        currentUserEntry?: LeaderboardEntry | null;
      };

      // Automatic one-time recovery: if this browser cached real players before the Blob->Neon migration,
      // safely backfill any missing real players into Neon Postgres (never overwrites newer scores/streams).
      if (
        json.storage === 'neon_postgres' &&
        typeof window !== 'undefined' &&
        !localStorage.getItem(NEON_BACKFILL_DONE_KEY)
      ) {
        const cachedReal = readLocalCache().filter(
          (e) => e && typeof e.score === 'number' && !isSeededFakeEntry(e)
        );
        if (cachedReal.length > 0 && (json.totalPlayers ?? 0) < cachedReal.length) {
          localStorage.setItem(NEON_BACKFILL_DONE_KEY, '1');
          try {
            const restoreRes = await fetch(
              `${getApiBaseUrl()}/api/leaderboard?${params.toString()}`,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ restoreEntries: cachedReal }),
                cache: 'no-store',
              }
            );
            if (restoreRes.ok) {
              const restored = (await restoreRes.json()) as typeof json;
              Object.assign(json, restored);
            }
          } catch {
            localStorage.removeItem(NEON_BACKFILL_DONE_KEY);
          }
        } else if ((json.totalPlayers ?? 0) > 0) {
          localStorage.setItem(NEON_BACKFILL_DONE_KEY, '1');
        }
      }

      const taggedEntries = tagCurrentUser(json.entries || [], playerId);
      const currentUserEntry = json.currentUserEntry
        ? { ...json.currentUserEntry, isCurrentUser: true }
        : null;

      if (offset === 0 && !search && sortBy === 'score' && taggedEntries.length > 0) {
        writeLocalCache(taggedEntries);
      }

      return {
        entries: taggedEntries,
        totalPlayers: json.totalPlayers ?? taggedEntries.length,
        filteredTotal: json.filteredTotal ?? taggedEntries.length,
        totalGlobalStreams:
          json.totalGlobalStreams ??
          taggedEntries.reduce((acc, e) => acc + (e.songsStreamed || 0), 0),
        offset: json.offset ?? offset,
        limit: json.limit ?? limit,
        hasMore: Boolean(json.hasMore),
        sortBy: json.sortBy ?? sortBy,
        currentUserRank: json.currentUserRank ?? null,
        currentUserEntry,
      };
    }
  } catch {
    // Offline or network hiccup; fall back cleanly to local cache
  }

  // Offline fallback
  const localSorted = deduplicateAndSortLocal(readLocalCache(), playerId, sortBy);
  const filtered = search
    ? localSorted.filter(
        (e) =>
          e.playerName.toLowerCase().includes(search.toLowerCase()) ||
          e.city.toLowerCase().includes(search.toLowerCase()) ||
          e.favoriteMember.toLowerCase().includes(search.toLowerCase())
      )
    : localSorted;
  const userEntry = localSorted.find((e) => e.isCurrentUser) || null;
  const slice = filtered.slice(offset, offset + limit);

  return {
    entries: slice,
    totalPlayers: localSorted.length,
    filteredTotal: filtered.length,
    totalGlobalStreams: localSorted.reduce((acc, e) => acc + (e.songsStreamed || 0), 0),
    offset,
    limit,
    hasMore: offset + slice.length < filtered.length,
    sortBy,
    currentUserRank: userEntry?.rank ?? null,
    currentUserEntry: userEntry,
  };
}

export async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  const page = await fetchLeaderboardPage({ offset: 0, limit: 100 });
  return page.entries;
}

export async function submitLeaderboardScorePage(
  entry: Omit<LeaderboardEntry, 'id' | 'createdAt'> & {
    streamDelta?: number;
    sortBy?: 'score' | 'streams';
  }
): Promise<LeaderboardPageResponse> {
  const identity = getOrCreatePlayerIdentity();
  const playerId = entry.playerId || identity.playerId;
  const playerName = entry.playerName.trim() || identity.playerName;
  const city = entry.city.trim() || identity.city;
  const sortBy: 'score' | 'streams' = entry.sortBy === 'streams' ? 'streams' : 'score';

  updatePlayerProfile(playerName, city);

  const nowIso = new Date().toISOString();
  const newEntry: LeaderboardEntry & { streamDelta?: number } = {
    id: `user_${normalizeKey(playerId)}`,
    playerId,
    playerName,
    city,
    score: Math.max(0, Math.floor(entry.score || 0)),
    distanceM: Math.max(0, Math.floor(entry.distanceM || 0)),
    favoriteMember: entry.favoriteMember,
    songsStreamed: Math.max(0, Math.floor(entry.songsStreamed || 0)),
    streamDelta: entry.streamDelta ? Math.max(0, Math.floor(entry.streamDelta)) : undefined,
    createdAt: nowIso.slice(0, 10),
    updatedAt: nowIso,
    isCurrentUser: true,
  };

  // Update local cache immediately
  const mergedLocal = deduplicateAndSortLocal([...readLocalCache(), newEntry], playerId, sortBy);
  writeLocalCache(mergedLocal);

  try {
    lbBroadcastChannel?.postMessage({ type: 'LEADERBOARD_UPDATED', entry: newEntry });
  } catch {
    // Ignore broadcast error
  }

  try {
    const query = new URLSearchParams({
      offset: '0',
      limit: '100',
      sortBy,
      playerId,
    });
    const postRes = await fetch(`${getApiBaseUrl()}/api/leaderboard?${query.toString()}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newEntry),
      keepalive: true,
      cache: 'no-store',
    });

    if (postRes.ok) {
      const json = (await postRes.json()) as {
        entries?: LeaderboardEntry[];
        totalPlayers?: number;
        filteredTotal?: number;
        totalGlobalStreams?: number;
        offset?: number;
        limit?: number;
        hasMore?: boolean;
        sortBy?: 'score' | 'streams';
        currentUserRank?: number | null;
        currentUserEntry?: LeaderboardEntry | null;
      };
      const tagged = tagCurrentUser(json.entries || [], playerId);
      const currentUserEntry = json.currentUserEntry
        ? { ...json.currentUserEntry, isCurrentUser: true }
        : null;
      if (sortBy === 'score' && tagged.length > 0) {
        writeLocalCache(tagged);
      }
      return {
        entries: tagged,
        totalPlayers: json.totalPlayers ?? tagged.length,
        filteredTotal: json.filteredTotal ?? tagged.length,
        totalGlobalStreams:
          json.totalGlobalStreams ??
          tagged.reduce((acc, e) => acc + (e.songsStreamed || 0), 0),
        offset: json.offset ?? 0,
        limit: json.limit ?? 100,
        hasMore: Boolean(json.hasMore),
        sortBy: json.sortBy ?? sortBy,
        currentUserRank: json.currentUserRank ?? null,
        currentUserEntry,
      };
    }
  } catch {
    // Saved locally; will sync on next connection
  }

  return fetchLeaderboardPage({ offset: 0, limit: 100, sortBy });
}

export async function submitLeaderboardScore(
  entry: Omit<LeaderboardEntry, 'id' | 'createdAt'> & { streamDelta?: number }
): Promise<LeaderboardEntry[]> {
  const page = await submitLeaderboardScorePage(entry);
  return page.entries;
}

/**
 * Automatically called at the end of every run (`endGame()`), on startup, and in the leaderboard modal
 * so EVERY player's score & lifetime streams sync globally across all devices automatically!
 */
export async function autoSyncRunScoreToLeaderboard(params: {
  score: number;
  distanceM: number;
  favoriteMember: string;
  songsStreamed: number;
  streamDelta?: number;
}): Promise<LeaderboardPageResponse> {
  if (
    params.score <= 0 &&
    params.distanceM <= 0 &&
    params.songsStreamed <= 0 &&
    !(params.streamDelta && params.streamDelta > 0)
  ) {
    return fetchLeaderboardPage({ offset: 0, limit: 100 });
  }
  const identity = getOrCreatePlayerIdentity();
  return submitLeaderboardScorePage({
    playerId: identity.playerId,
    playerName: identity.playerName,
    city: identity.city,
    score: Math.floor(params.score || 0),
    distanceM: Math.floor(params.distanceM || 0),
    favoriteMember: params.favoriteMember,
    songsStreamed: Math.max(0, Math.floor(params.songsStreamed || 0)),
    streamDelta: params.streamDelta,
  });
}

// Batched stream delta uploader so rapid stream events never drop or overwhelm `/api/leaderboard`
let pendingStreamDelta = 0;
let streamFlushTimer: number | null = null;
let latestStreamContext: {
  score: number;
  distanceM: number;
  favoriteMember: string;
  totalStreamsCount: number;
  onCloudStreamsSynced?: (cloudStreams: number) => void;
} | null = null;

/**
 * Atomically records EVERY website stream (Spotify Embed, Spotify Connect, Background Spotify App,
 * or Spotify App launch) onto the player's cumulative global leaderboard entry — even if score is 0!
 */
export function syncStreamToLeaderboard(params: {
  streamDelta: number;
  totalStreamsCount: number;
  score: number;
  distanceM: number;
  favoriteMember: string;
  onCloudStreamsSynced?: (cloudStreams: number) => void;
}) {
  const delta = Math.max(0, Math.floor(params.streamDelta || 0));
  if (delta <= 0 && params.totalStreamsCount <= 0) return;

  pendingStreamDelta += delta;
  latestStreamContext = {
    score: Math.max(0, Math.floor(params.score || 0)),
    distanceM: Math.max(0, Math.floor(params.distanceM || 0)),
    favoriteMember: params.favoriteMember,
    totalStreamsCount: Math.max(0, Math.floor(params.totalStreamsCount || 0)),
    onCloudStreamsSynced: params.onCloudStreamsSynced,
  };

  if (typeof window === 'undefined') return;
  if (streamFlushTimer !== null) {
    window.clearTimeout(streamFlushTimer);
  }

  streamFlushTimer = window.setTimeout(() => {
    streamFlushTimer = null;
    const deltaToSend = pendingStreamDelta;
    const ctx = latestStreamContext;
    pendingStreamDelta = 0;
    if (!ctx) return;

    void autoSyncRunScoreToLeaderboard({
      score: ctx.score,
      distanceM: ctx.distanceM,
      favoriteMember: ctx.favoriteMember,
      songsStreamed: ctx.totalStreamsCount,
      streamDelta: deltaToSend,
    }).then((res) => {
      const cloudStreams = res.currentUserEntry?.songsStreamed ?? 0;
      if (cloudStreams > 0) {
        ctx.onCloudStreamsSynced?.(cloudStreams);
      }
    });
  }, 850);
}

export function subscribeToLeaderboardUpdates(onUpdate: () => void): () => void {
  const handleStorage = (e: StorageEvent) => {
    if (e.key === LOCAL_LB_KEY) onUpdate();
  };
  const handleBroadcast = () => onUpdate();

  window.addEventListener('storage', handleStorage);
  lbBroadcastChannel?.addEventListener('message', handleBroadcast);

  return () => {
    window.removeEventListener('storage', handleStorage);
    lbBroadcastChannel?.removeEventListener('message', handleBroadcast);
  };
}
