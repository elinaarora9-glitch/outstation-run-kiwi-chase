import { OUTSTATION_TRACKS, OutStationTrackConfig, SPOTIFY_CONFIG } from '../config/tracks';
import {
  refreshSpotifyAccessToken,
  fetchSpotifyUserProfile,
  SpotifyUserProfile,
} from './spotifyAuth';

export interface SpotifyPlaybackSnapshot {
  isConnected: boolean;
  isPremiumSDK: boolean;
  isPlaying: boolean;
  isOutStationPlaying: boolean;
  trackId: string | null;
  trackTitle: string;
  artistName: string;
  albumArtUrl: string | null;
  bpm: number;
  positionMs: number;
  durationMs: number;
  deviceId: string | null;
  activeDeviceName: string | null;
  userProfile: SpotifyUserProfile | null;
  verifiedStreamsThisSession: number;
  connectMode: 'sdk' | 'connect' | 'background_app' | 'idle';
  statusMessage: string | null;
}

export interface ConnectActionResult {
  ok: boolean;
  reason?: 'NO_DEVICE' | 'PREMIUM_REQUIRED' | 'AUTH_ERROR' | 'ERROR';
  deviceName?: string;
}

type StateListener = (snapshot: SpotifyPlaybackSnapshot) => void;
type VerifiedStreamCallback = (track: OutStationTrackConfig | null, countAdded: number) => void;

declare global {
  interface Window {
    onSpotifyWebPlaybackSDKReady?: () => void;
    Spotify?: {
      Player: new (options: {
        name: string;
        getOAuthToken: (cb: (token: string) => void) => void;
        volume?: number;
      }) => SpotifyWebPlayerInstance;
    };
  }
}

interface SpotifyWebPlayerInstance {
  connect: () => Promise<boolean>;
  disconnect: () => void;
  addListener: (event: string, cb: (payload: Record<string, unknown>) => void) => void;
  togglePlay: () => Promise<void>;
  nextTrack: () => Promise<void>;
}

interface SpotifyTrackPayload {
  id?: string;
  uri?: string;
  name?: string;
  duration_ms?: number;
  artists?: Array<{ id?: string; name?: string }>;
  album?: { id?: string; images?: Array<{ url?: string }> };
}

const COUNTED_PLAYED_AT_KEY = 'outstation_verified_played_at_v1';

function loadCountedPlayedAt(): Set<string> {
  try {
    const raw = localStorage.getItem(COUNTED_PLAYED_AT_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((x) => typeof x === 'string'));
    }
  } catch {
    // Ignore
  }
  return new Set();
}

function saveCountedPlayedAt(set: Set<string>) {
  try {
    const arr = Array.from(set).slice(-120);
    localStorage.setItem(COUNTED_PLAYED_AT_KEY, JSON.stringify(arr));
  } catch {
    // Ignore
  }
}

function matchOutStationTrack(item?: SpotifyTrackPayload | null): {
  isOutStation: boolean;
  matchedConfig: OutStationTrackConfig | null;
} {
  if (!item) return { isOutStation: false, matchedConfig: null };
  const byId = item.id
    ? OUTSTATION_TRACKS.find((t) => t.spotifyTrackId === item.id) || null
    : null;
  if (byId) return { isOutStation: true, matchedConfig: byId };

  const inAlbum = item.album?.id === SPOTIFY_CONFIG.albumId;
  const byArtist = Boolean(
    item.artists?.some(
      (a) =>
        a.id === SPOTIFY_CONFIG.artistId ||
        a.name?.trim().toLowerCase() === 'outstation'
    )
  );
  if (inAlbum || byArtist) {
    const byTitle =
      OUTSTATION_TRACKS.find(
        (t) => t.title.toLowerCase() === (item.name || '').trim().toLowerCase()
      ) || null;
    return { isOutStation: true, matchedConfig: byTitle };
  }
  return { isOutStation: false, matchedConfig: null };
}

/**
 * Manages:
 * 1. Official Spotify OAuth 2.0 PKCE User Profile & Session
 * 2. Official Spotify Web Playback SDK (Desktop Premium)
 * 3. Spotify Connect Web API Controls (Play / Pause / Next / Shuffle across all 12 songs on Smartphone/Desktop Spotify App)
 * 4. Background Spotify App Live Stream Tracker (`currently-playing` >= 30s + `recently-played` deduplicated)
 *    — works for BOTH Spotify Free AND Spotify Premium users!
 */
class SpotifyPlayerService {
  private player: SpotifyWebPlayerInstance | null = null;
  private listeners: Set<StateListener> = new Set();
  private pollIntervalId: number | null = null;
  private visibilityHandler: (() => void) | null = null;
  private pollTickCount = 0;
  private onVerifiedStreamCb: VerifiedStreamCallback | null = null;

  // Live 30-second stream verification state (prevents double-counting the same listen)
  private currentListenTrackId: string | null = null;
  private currentListenCredited = false;
  private lastCreditedByTrackMs: Map<string, number> = new Map();
  private countedPlayedAt: Set<string> = loadCountedPlayedAt();
  private trackerStartMs = Date.now();

  private snapshot: SpotifyPlaybackSnapshot = {
    isConnected: false,
    isPremiumSDK: false,
    isPlaying: false,
    isOutStationPlaying: false,
    trackId: null,
    trackTitle: OUTSTATION_TRACKS[0].title,
    artistName: OUTSTATION_TRACKS[0].artist,
    albumArtUrl: null,
    bpm: OUTSTATION_TRACKS[0].bpm,
    positionMs: 0,
    durationMs: OUTSTATION_TRACKS[0].durationSec * 1000,
    deviceId: null,
    activeDeviceName: null,
    userProfile: null,
    verifiedStreamsThisSession: 0,
    connectMode: 'idle',
    statusMessage: null,
  };

  public getSnapshot(): SpotifyPlaybackSnapshot {
    return { ...this.snapshot };
  }

  public subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener({ ...this.snapshot });
    return () => this.listeners.delete(listener);
  }

  private emit() {
    const copy = { ...this.snapshot };
    this.listeners.forEach((cb) => cb(copy));
  }

  /** Loads the signed-in Spotify user profile and updates connection state */
  public async loadProfile(accessToken: string): Promise<SpotifyUserProfile | null> {
    const profile = await fetchSpotifyUserProfile(accessToken);
    this.snapshot.userProfile = profile;
    this.snapshot.isConnected = Boolean(profile);
    if (profile) {
      this.snapshot.connectMode =
        this.snapshot.isPremiumSDK
          ? 'sdk'
          : profile.product === 'premium'
            ? 'connect'
            : 'background_app';
    }
    this.emit();
    return profile;
  }

  /** Dynamically loads https://sdk.scdn.co/spotify-player.js and initializes Web Playback SDK (Desktop Premium) */
  public async initWebPlaybackSDK(
    accessToken: string,
    _onTrackStreamed?: () => void
  ): Promise<boolean> {
    if (typeof window === 'undefined' || !accessToken) return false;

    // Mobile browsers do not support Spotify Web Playback SDK — skip script injection cleanly
    // and rely on Spotify Connect + Background Spotify App tracker instead.
    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    if (isMobile) {
      return false;
    }

    return new Promise((resolve) => {
      let settled = false;
      const done = (val: boolean) => {
        if (!settled) {
          settled = true;
          resolve(val);
        }
      };

      // Safety timeout so SDK failure never blocks startup
      const timeoutId = window.setTimeout(() => done(false), 6500);

      const setupPlayer = () => {
        if (!window.Spotify) {
          window.clearTimeout(timeoutId);
          done(false);
          return;
        }

        const player = new window.Spotify.Player({
          name: 'OUTSTATION RUN: Kiwi Chase (Unofficial Fan Project)',
          getOAuthToken: async (cb) => {
            const freshToken = (await refreshSpotifyAccessToken()) || accessToken;
            cb(freshToken);
          },
          volume: 0.85,
        });

        player.addListener('ready', (payload) => {
          window.clearTimeout(timeoutId);
          const device_id = String(payload.device_id || '');
          this.snapshot.isConnected = true;
          this.snapshot.isPremiumSDK = true;
          this.snapshot.deviceId = device_id;
          this.snapshot.activeDeviceName = 'Web Browser Player';
          this.snapshot.connectMode = 'sdk';
          this.emit();
          done(true);
        });

        player.addListener('not_ready', () => {
          this.snapshot.isPremiumSDK = false;
          this.emit();
        });

        player.addListener('initialization_error', () => {
          window.clearTimeout(timeoutId);
          done(false);
        });
        player.addListener('authentication_error', () => {
          window.clearTimeout(timeoutId);
          done(false);
        });
        player.addListener('account_error', () => {
          window.clearTimeout(timeoutId);
          this.snapshot.isPremiumSDK = false;
          this.snapshot.connectMode = 'background_app';
          this.emit();
          done(false);
        });

        player.addListener('player_state_changed', (state) => {
          if (!state) return;
          const trackWindow = state.track_window as
            | {
                current_track?: {
                  id?: string;
                  uri?: string;
                  name?: string;
                  artists?: { name: string }[];
                  album?: { images?: { url: string }[] };
                };
              }
            | undefined;
          const current = trackWindow?.current_track;
          if (current) {
            this.snapshot.trackId = current.id || null;
            this.snapshot.trackTitle = current.name || this.snapshot.trackTitle;
            this.snapshot.artistName =
              current.artists?.map((a) => a.name).join(', ') || 'OutStation';
            this.snapshot.albumArtUrl = current.album?.images?.[0]?.url || null;
          }
          this.snapshot.isPlaying = !Boolean(state.paused);
          this.snapshot.positionMs = Number(state.position || 0);
          this.snapshot.durationMs = Number(state.duration || 200000);
          this.emit();
        });

        player.connect();
        this.player = player;
      };

      if (window.Spotify) {
        setupPlayer();
      } else {
        window.onSpotifyWebPlaybackSDKReady = setupPlayer;
        const existingScript = document.getElementById('spotify-player-sdk');
        if (!existingScript) {
          const script = document.createElement('script');
          script.id = 'spotify-player-sdk';
          script.src = 'https://sdk.scdn.co/spotify-player.js';
          script.async = true;
          script.onerror = () => {
            window.clearTimeout(timeoutId);
            done(false);
          };
          document.body.appendChild(script);
        }
      }
    });
  }

  /** Finds the best active Spotify Connect device (prioritizing active device, then Smartphone) */
  private async resolveConnectDevice(
    token: string
  ): Promise<{ id: string | null; name: string | null }> {
    if (this.snapshot.deviceId && this.snapshot.isPremiumSDK) {
      return { id: this.snapshot.deviceId, name: this.snapshot.activeDeviceName };
    }
    try {
      const devRes = await fetch('https://api.spotify.com/v1/me/player/devices', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!devRes.ok) return { id: null, name: null };
      const devJson = (await devRes.json()) as {
        devices?: Array<{ id?: string; name?: string; is_active?: boolean; type?: string }>;
      };
      const devices = devJson?.devices || [];
      const preferred =
        devices.find((d) => d.is_active) ||
        devices.find((d) => d.type === 'Smartphone') ||
        devices[0];
      if (preferred?.id) {
        this.snapshot.activeDeviceName = preferred.name || preferred.type || 'Spotify App';
        this.emit();
        return { id: preferred.id, name: this.snapshot.activeDeviceName };
      }
    } catch {
      // Fall through
    }
    return { id: null, name: null };
  }

  /** Plays the complete 12-song OutStation album via Spotify Connect (optionally starting at a specific song) */
  public async playAlbumViaConnect(
    startTrackUri?: string
  ): Promise<ConnectActionResult> {
    const token = await refreshSpotifyAccessToken();
    if (!token) return { ok: false, reason: 'AUTH_ERROR' };

    const device = await this.resolveConnectDevice(token);
    const deviceQuery = device.id ? `?device_id=${encodeURIComponent(device.id)}` : '';

    try {
      const bodyPayload: Record<string, unknown> = {
        context_uri: SPOTIFY_CONFIG.playlistUri,
      };
      if (startTrackUri && startTrackUri.startsWith('spotify:track:')) {
        bodyPayload.offset = { uri: startTrackUri };
      }

      const res = await fetch(`https://api.spotify.com/v1/me/player/play${deviceQuery}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(bodyPayload),
      });

      if (res.ok || res.status === 204) {
        // Keep all 12 songs on continuous album repeat
        const repeatQuery = device.id
          ? `state=context&device_id=${encodeURIComponent(device.id)}`
          : 'state=context';
        fetch(`https://api.spotify.com/v1/me/player/repeat?${repeatQuery}`, {
          method: 'PUT',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {});

        this.snapshot.isPlaying = true;
        this.snapshot.isOutStationPlaying = true;
        this.snapshot.connectMode = this.snapshot.isPremiumSDK ? 'sdk' : 'connect';
        this.snapshot.statusMessage = device.name
          ? `Playing full 12-song album on ${device.name}`
          : 'Playing full 12-song album on Spotify';
        this.emit();
        void this.pollCurrentlyPlaying();
        return { ok: true, deviceName: device.name || undefined };
      }

      if (res.status === 404) {
        this.snapshot.statusMessage =
          'Open the Spotify app once on your phone so Spotify Connect can see your device.';
        this.emit();
        return { ok: false, reason: 'NO_DEVICE' };
      }
      if (res.status === 403) {
        this.snapshot.connectMode = 'background_app';
        this.snapshot.statusMessage =
          'Spotify Free detected — open the Spotify app to play full songs; your streams will auto-track live!';
        this.emit();
        return { ok: false, reason: 'PREMIUM_REQUIRED' };
      }
      if (res.status === 401) {
        return { ok: false, reason: 'AUTH_ERROR' };
      }
    } catch {
      // Fall through
    }
    return { ok: false, reason: 'ERROR' };
  }

  /** Plays a specific track & queues all 12 OutStation songs on continuous repeat via Spotify Connect / SDK */
  public async playTrackViaSDK(
    accessToken: string,
    track: OutStationTrackConfig
  ): Promise<boolean> {
    const token = (await refreshSpotifyAccessToken()) || accessToken;
    if (!token) return false;
    const res = await this.playAlbumViaConnect(track.spotifyUri);
    if (res.ok) {
      this.snapshot.bpm = track.bpm;
      this.snapshot.trackTitle = track.title;
      this.snapshot.trackId = track.spotifyTrackId;
      this.emit();
      return true;
    }
    return false;
  }

  public async pauseViaConnect(): Promise<ConnectActionResult> {
    const token = await refreshSpotifyAccessToken();
    if (!token) return { ok: false, reason: 'AUTH_ERROR' };
    try {
      const res = await fetch('https://api.spotify.com/v1/me/player/pause', {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok || res.status === 204) {
        this.snapshot.isPlaying = false;
        this.emit();
        return { ok: true };
      }
      if (res.status === 403) return { ok: false, reason: 'PREMIUM_REQUIRED' };
      if (res.status === 404) return { ok: false, reason: 'NO_DEVICE' };
    } catch {
      // Ignore
    }
    return { ok: false, reason: 'ERROR' };
  }

  public async resumeViaConnect(): Promise<ConnectActionResult> {
    const token = await refreshSpotifyAccessToken();
    if (!token) return { ok: false, reason: 'AUTH_ERROR' };
    const device = await this.resolveConnectDevice(token);
    const deviceQuery = device.id ? `?device_id=${encodeURIComponent(device.id)}` : '';
    try {
      const res = await fetch(`https://api.spotify.com/v1/me/player/play${deviceQuery}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok || res.status === 204) {
        this.snapshot.isPlaying = true;
        this.emit();
        void this.pollCurrentlyPlaying();
        return { ok: true };
      }
      // If nothing queued yet, start the full 12-song album directly!
      if (res.status === 404 || res.status === 400) {
        return this.playAlbumViaConnect();
      }
      if (res.status === 403) return { ok: false, reason: 'PREMIUM_REQUIRED' };
    } catch {
      // Ignore
    }
    return { ok: false, reason: 'ERROR' };
  }

  public async nextTrackViaConnect(): Promise<ConnectActionResult> {
    const token = await refreshSpotifyAccessToken();
    if (!token) return { ok: false, reason: 'AUTH_ERROR' };
    try {
      const res = await fetch('https://api.spotify.com/v1/me/player/next', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok || res.status === 204) {
        window.setTimeout(() => void this.pollCurrentlyPlaying(), 700);
        return { ok: true };
      }
      if (res.status === 403) return { ok: false, reason: 'PREMIUM_REQUIRED' };
      if (res.status === 404) return { ok: false, reason: 'NO_DEVICE' };
    } catch {
      // Ignore
    }
    return { ok: false, reason: 'ERROR' };
  }

  public async toggleShuffleViaConnect(shuffleState: boolean): Promise<ConnectActionResult> {
    const token = await refreshSpotifyAccessToken();
    if (!token) return { ok: false, reason: 'AUTH_ERROR' };
    try {
      const res = await fetch(
        `https://api.spotify.com/v1/me/player/shuffle?state=${shuffleState ? 'true' : 'false'}`,
        {
          method: 'PUT',
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (res.ok || res.status === 204) return { ok: true };
      if (res.status === 403) return { ok: false, reason: 'PREMIUM_REQUIRED' };
      if (res.status === 404) return { ok: false, reason: 'NO_DEVICE' };
    } catch {
      // Ignore
    }
    return { ok: false, reason: 'ERROR' };
  }

  /**
   * Starts live background stream verification using Spotify Web API:
   * - Polls `currently-playing` every 10s (credits +1 verified stream once an OutStation track passes 30s!)
   * - Polls `recently-played` every 30s & on tab focus (catches full songs listened to in the Spotify App!)
   * Works for BOTH Spotify Free AND Spotify Premium accounts!
   */
  public startBackgroundStreamTracker(onVerifiedStream: VerifiedStreamCallback) {
    if (typeof window === 'undefined') return;
    this.stopBackgroundStreamTracker();
    this.onVerifiedStreamCb = onVerifiedStream;
    this.trackerStartMs = Date.now();
    this.pollTickCount = 0;

    // Immediate initial check
    void this.pollCurrentlyPlaying();
    void this.pollRecentlyPlayed(true);

    this.pollIntervalId = window.setInterval(() => {
      this.pollTickCount += 1;
      void this.pollCurrentlyPlaying();
      if (this.pollTickCount % 3 === 0) {
        void this.pollRecentlyPlayed(false);
      }
    }, 10_000);

    // Re-check immediately whenever the user switches back from the Spotify App to the game!
    this.visibilityHandler = () => {
      if (document.visibilityState === 'visible') {
        void this.pollCurrentlyPlaying();
        void this.pollRecentlyPlayed(false);
      }
    };
    document.addEventListener('visibilitychange', this.visibilityHandler);
  }

  public stopBackgroundStreamTracker() {
    if (this.pollIntervalId !== null) {
      window.clearInterval(this.pollIntervalId);
      this.pollIntervalId = null;
    }
    if (this.visibilityHandler) {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      this.visibilityHandler = null;
    }
  }

  public disconnectAll() {
    this.stopBackgroundStreamTracker();
    if (this.player) {
      try {
        this.player.disconnect();
      } catch {
        // Ignore
      }
      this.player = null;
    }
    this.snapshot = {
      ...this.snapshot,
      isConnected: false,
      isPremiumSDK: false,
      isPlaying: false,
      isOutStationPlaying: false,
      deviceId: null,
      activeDeviceName: null,
      userProfile: null,
      connectMode: 'idle',
      statusMessage: null,
    };
    this.emit();
  }

  /** Polls `GET /v1/me/player` / `currently-playing` for real-time song status + 30s stream verification */
  public async pollCurrentlyPlaying(): Promise<void> {
    const token = await refreshSpotifyAccessToken();
    if (!token) return;

    try {
      const res = await fetch('https://api.spotify.com/v1/me/player/currently-playing', {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.status === 204) {
        if (this.snapshot.isPlaying) {
          this.snapshot.isPlaying = false;
          this.snapshot.isOutStationPlaying = false;
          this.emit();
        }
        return;
      }
      if (!res.ok) return;

      const data = (await res.json()) as {
        is_playing?: boolean;
        progress_ms?: number;
        item?: SpotifyTrackPayload;
      };

      const item = data.item;
      if (!item) return;

      const { isOutStation, matchedConfig } = matchOutStationTrack(item);
      const progressMs = Number(data.progress_ms || 0);
      const durationMs = Number(item.duration_ms || matchedConfig?.durationSec ? (matchedConfig?.durationSec || 180) * 1000 : 180_000);
      const isPlaying = Boolean(data.is_playing);

      this.snapshot.isConnected = true;
      this.snapshot.isPlaying = isPlaying;
      this.snapshot.isOutStationPlaying = isOutStation;
      this.snapshot.trackId = item.id || null;
      this.snapshot.trackTitle = item.name || matchedConfig?.title || this.snapshot.trackTitle;
      this.snapshot.artistName =
        item.artists?.map((a) => a.name).filter(Boolean).join(', ') || 'OutStation';
      this.snapshot.albumArtUrl =
        item.album?.images?.[0]?.url || matchedConfig?.coverArtUrl || null;
      this.snapshot.positionMs = progressMs;
      this.snapshot.durationMs = durationMs;
      if (matchedConfig) {
        this.snapshot.bpm = matchedConfig.bpm;
      }
      if (this.snapshot.connectMode === 'idle') {
        this.snapshot.connectMode =
          this.snapshot.userProfile?.product === 'premium' ? 'connect' : 'background_app';
      }

      // Official 30-second Spotify Stream Verification (full tracks > 45s only — never count previews!)
      if (isOutStation && item.id && durationMs > 45_000) {
        if (this.currentListenTrackId !== item.id) {
          this.currentListenTrackId = item.id;
          this.currentListenCredited = false;
        } else if (this.currentListenCredited && progressMs < 12_000) {
          // User replayed the same song from the beginning!
          this.currentListenCredited = false;
        }

        if (!this.currentListenCredited && progressMs >= 30_000) {
          this.currentListenCredited = true;
          this.lastCreditedByTrackMs.set(item.id, Date.now());
          this.snapshot.verifiedStreamsThisSession += 1;
          this.snapshot.statusMessage = `Verified stream: ${this.snapshot.trackTitle} (+1)`;
          this.onVerifiedStreamCb?.(matchedConfig, 1);
        }
      }

      this.emit();
    } catch {
      // Network error; retry next poll
    }
  }

  /**
   * Polls `GET /v1/me/player/recently-played` to catch completed OutStation songs listened to
   * while the Spotify App was in the background or the browser tab was asleep.
   */
  public async pollRecentlyPlayed(isInitialBaseline: boolean): Promise<void> {
    const token = await refreshSpotifyAccessToken();
    if (!token) return;

    try {
      const res = await fetch('https://api.spotify.com/v1/me/player/recently-played?limit=20', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;

      const data = (await res.json()) as {
        items?: Array<{ played_at?: string; track?: SpotifyTrackPayload }>;
      };
      const items = data.items || [];
      if (!items.length) return;

      let newlyVerified = 0;
      let lastMatched: OutStationTrackConfig | null = null;

      for (const entry of items) {
        const playedAt = entry.played_at;
        const track = entry.track;
        if (!playedAt || !track) continue;

        const { isOutStation, matchedConfig } = matchOutStationTrack(track);
        if (!isOutStation) continue;

        const playedMs = Date.parse(playedAt);
        // On initial connect, record historical plays prior to this session as seen so we only
        // credit fresh streams listened from this session onward (last 10 min window allowed).
        if (isInitialBaseline && playedMs < this.trackerStartMs - 10 * 60_000) {
          this.countedPlayedAt.add(playedAt);
          continue;
        }

        if (this.countedPlayedAt.has(playedAt)) continue;
        this.countedPlayedAt.add(playedAt);

        // Avoid double-counting a listen already credited via live `currently-playing` >= 30s
        const liveCreditTs = track.id ? this.lastCreditedByTrackMs.get(track.id) || 0 : 0;
        if (liveCreditTs > 0 && Math.abs(playedMs - liveCreditTs) < 180_000) {
          continue;
        }

        newlyVerified += 1;
        lastMatched = matchedConfig;
      }

      saveCountedPlayedAt(this.countedPlayedAt);

      if (newlyVerified > 0) {
        this.snapshot.verifiedStreamsThisSession += newlyVerified;
        this.snapshot.statusMessage = `Synced +${newlyVerified} verified Spotify ${
          newlyVerified === 1 ? 'stream' : 'streams'
        }!`;
        this.emit();
        this.onVerifiedStreamCb?.(lastMatched, newlyVerified);
      }
    } catch {
      // Ignore network hiccup
    }
  }

  public syncWithTrackConfig(track: OutStationTrackConfig, isPlaying: boolean) {
    this.snapshot.trackTitle = track.title;
    this.snapshot.artistName = track.artist;
    this.snapshot.bpm = track.bpm;
    this.snapshot.durationMs = track.durationSec * 1000;
    this.snapshot.isPlaying = isPlaying;
    this.emit();
  }
}

export const spotifyPlayer = new SpotifyPlayerService();
