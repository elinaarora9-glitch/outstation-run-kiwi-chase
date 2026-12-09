import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Music,
  ExternalLink,
  KeyRound,
  CheckCircle2,
  Sparkles,
  ChevronUp,
  Play,
  Pause,
  SkipForward,
  Shuffle,
  Disc3,
  Minimize2,
  Maximize2,
  Radio,
  LogOut,
  RefreshCw,
  Smartphone,
  Copy,
  Check,
} from 'lucide-react';
import {
  useGameStore,
  getActiveTrack,
  spotifyControllerBridge,
} from '../../state/gameStore';
import { OUTSTATION_TRACKS, SPOTIFY_CONFIG } from '../../config/tracks';
import {
  getConfiguredSpotifyClientId,
  setConfiguredSpotifyClientId,
  startSpotifyPKCELogin,
  getValidSpotifyToken,
  logoutSpotify,
} from '../../services/spotifyAuth';
import { spotifyPlayer, SpotifyPlaybackSnapshot } from '../../services/spotifyPlayer';

interface SpotifyIframeController {
  loadUri: (uri: string) => void;
  play: () => void;
  pause: () => void;
  resume: () => void;
  togglePlay: () => void;
  addListener: (
    event: string,
    cb: (e: {
      data?: {
        playingURI?: string;
        isPaused?: boolean;
        isBuffering?: boolean;
        position?: number;
        duration?: number;
      };
    }) => void
  ) => void;
  destroy?: () => void;
}

interface SpotifyIframeApi {
  createController: (
    element: HTMLElement | null,
    options: { uri: string; width?: string | number; height?: string | number },
    callback: (controller: SpotifyIframeController) => void
  ) => void;
}

declare global {
  interface Window {
    onSpotifyIframeApiReady?: (IFrameAPI: SpotifyIframeApi) => void;
    __SPOTIFY_IFRAME_API__?: SpotifyIframeApi;
  }
}

function formatMs(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = String(totalSec % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

/**
 * Official OutStation Spotify Player:
 * - Spotify OAuth 2.0 PKCE + Spotify Connect (Play / Pause / Next / Shuffle full 12-song album)
 * - Background Spotify App Live Stream Tracker (verifies >=30s listens & recently-played for BOTH Free & Premium)
 * - Official Complete 12-Song Spotify Album Embed ("You Are Now Heading: OutStation")
 */
export const SpotifyDock: React.FC = () => {
  const state = useGameStore();
  const activeTrack = getActiveTrack(state);
  const isModalOpen = state.activeModal === 'spotify';
  const showMini = state.showMiniSpotify;

  const embedMountRef = useRef<HTMLDivElement>(null);
  const iframeControllerRef = useRef<SpotifyIframeController | null>(null);
  const currentLoadedUriRef = useRef<string>(SPOTIFY_CONFIG.playlistUri);
  const embedModeRef = useRef<'album' | 'track'>('album');
  const maxPositionMsRef = useRef<number>(0);
  const autoAdvanceLockRef = useRef<number>(0);
  const embedTrackKeyRef = useRef<string>('');
  const embedTrackCreditedRef = useRef<boolean>(false);
  const embedLastPosMsRef = useRef<number>(0);

  const [iframeApiReady, setIframeApiReady] = useState(false);
  const [embedIsPlaying, setEmbedIsPlaying] = useState(false);
  const [embedMode, setEmbedMode] = useState<'album' | 'track'>('album');
  const [isCompactEmbed, setIsCompactEmbed] = useState(false);
  const [clientIdInput, setClientIdInput] = useState(getConfiguredSpotifyClientId());
  const [authError, setAuthError] = useState<string | null>(null);
  const [connectFeedback, setConnectFeedback] = useState<string | null>(null);
  const [copiedRedirect, setCopiedRedirect] = useState(false);
  const [liveSnapshot, setLiveSnapshot] = useState<SpotifyPlaybackSnapshot>(
    spotifyPlayer.getSnapshot()
  );

  const isOAuthConnected = state.isSpotifyAuthenticated || liveSnapshot.isConnected;
  const isPremiumAccount =
    liveSnapshot.userProfile?.product === 'premium' || liveSnapshot.isPremiumSDK;
  const isCurrentlyPlaying = isOAuthConnected ? liveSnapshot.isPlaying : embedIsPlaying;

  // Subscribe to live Spotify Connect / Background App playback & stream tracker snapshots
  useEffect(() => {
    return spotifyPlayer.subscribe((snap) => {
      setLiveSnapshot(snap);
      if (snap.isConnected) {
        const st = useGameStore.getState();
        st.setSpotifyStatus(true, snap.isPremiumSDK, snap.isPlaying);
      }
    });
  }, []);

  // Load Official Spotify IFrame API (complete 12-song album by default)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const initController = (IFrameAPI: SpotifyIframeApi) => {
      window.__SPOTIFY_IFRAME_API__ = IFrameAPI;
      if (!embedMountRef.current || iframeControllerRef.current) return;

      currentLoadedUriRef.current = SPOTIFY_CONFIG.playlistUri;
      embedModeRef.current = 'album';

      IFrameAPI.createController(
        embedMountRef.current,
        {
          uri: SPOTIFY_CONFIG.playlistUri,
          width: '100%',
          height: 352,
        },
        (controller) => {
          iframeControllerRef.current = controller;
          setIframeApiReady(true);

          const createdIframe = embedMountRef.current?.querySelector('iframe');
          if (createdIframe) {
            createdIframe.setAttribute(
              'allow',
              'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture'
            );
          }

          controller.addListener('playback_update', (e) => {
            const data = e?.data;
            if (!data) return;

            const playing = !data.isPaused;
            setEmbedIsPlaying(playing);

            const pos = Number(data.position || 0);
            const dur = Number(data.duration || 0);
            if (pos > maxPositionMsRef.current) {
              maxPositionMsRef.current = pos;
            }

            const st = useGameStore.getState();
            if (!st.isSpotifyAuthenticated) {
              st.setSpotifyStatus(
                st.isSpotifyAuthenticated,
                st.isSpotifyPremiumSDK,
                playing
              );

              // Count ONLY real full-length Spotify streams (dur > 45s & pos >= 30s) — NEVER count 30s previews!
              if (playing && dur > 45000) {
                const trackKey =
                  data.playingURI || `${currentLoadedUriRef.current}_${Math.round(dur / 1000)}`;
                if (trackKey !== embedTrackKeyRef.current) {
                  embedTrackKeyRef.current = trackKey;
                  embedTrackCreditedRef.current = false;
                  embedLastPosMsRef.current = pos;
                } else if (
                  embedTrackCreditedRef.current &&
                  pos < 6000 &&
                  embedLastPosMsRef.current > 25000
                ) {
                  // Full song replayed from the start — allow crediting the new full stream!
                  embedTrackCreditedRef.current = false;
                }

                if (!embedTrackCreditedRef.current && pos >= 30000) {
                  embedTrackCreditedRef.current = true;
                  st.incrementStreamCount(1);
                }

                embedLastPosMsRef.current = pos;
              }
            }

            if (embedModeRef.current === 'track') {
              const now = Date.now();
              const reachedFullTrackEnd =
                dur > 0 &&
                (pos >= dur - 900 ||
                  (Boolean(data.isPaused) && maxPositionMsRef.current >= dur - 2200));

              if (reachedFullTrackEnd && now - autoAdvanceLockRef.current > 3500) {
                autoAdvanceLockRef.current = now;
                maxPositionMsRef.current = 0;
                useGameStore.getState().nextTrack();
              }
            }
          });
        }
      );
    };

    if (window.__SPOTIFY_IFRAME_API__) {
      initController(window.__SPOTIFY_IFRAME_API__);
    } else {
      window.onSpotifyIframeApiReady = (IFrameAPI: SpotifyIframeApi) => {
        initController(IFrameAPI);
      };
      if (!document.getElementById('spotify-iframe-api-script')) {
        const script = document.createElement('script');
        script.id = 'spotify-iframe-api-script';
        script.src = 'https://open.spotify.com/embed/iframe-api/v1';
        script.async = true;
        document.body.appendChild(script);
      }
    }
  }, []);

  // Wire `spotifyControllerBridge` so selecting any song, Next, or Shuffle works seamlessly
  // via Spotify Connect (when OAuth connected) or the Spotify embed!
  useEffect(() => {
    spotifyControllerBridge.loadAndPlayTrack = (spotifyUri: string) => {
      const token = getValidSpotifyToken();
      const currentSt = useGameStore.getState();
      const targetTrack =
        OUTSTATION_TRACKS.find((t) => t.spotifyUri === spotifyUri) ||
        OUTSTATION_TRACKS[currentSt.currentTrackIndex] ||
        OUTSTATION_TRACKS[0];

      maxPositionMsRef.current = 0;
      currentLoadedUriRef.current = spotifyUri;
      const isAlbum = spotifyUri === SPOTIFY_CONFIG.playlistUri;
      embedModeRef.current = isAlbum ? 'album' : 'track';
      setEmbedMode(isAlbum ? 'album' : 'track');

      if (token) {
        void spotifyPlayer
          .playAlbumViaConnect(isAlbum ? undefined : targetTrack.spotifyUri)
          .then((res) => {
            if (!res.ok) {
              if (res.reason === 'NO_DEVICE') {
                setConnectFeedback(
                  'Tap "Open Spotify App" once to wake Spotify on your phone, then Play works right from here!'
                );
              } else if (res.reason === 'PREMIUM_REQUIRED') {
                setConnectFeedback(
                  'Tap "Open Spotify App" to play full songs — your streams auto-count live on the leaderboard!'
                );
              }
            } else {
              setConnectFeedback(null);
            }
          });
        return;
      }

      if (iframeControllerRef.current) {
        try {
          iframeControllerRef.current.loadUri(spotifyUri);
          iframeControllerRef.current.play();
          setEmbedIsPlaying(true);
        } catch {
          // Fallback to manual tap inside iframe
        }
      }
    };

    spotifyControllerBridge.togglePlay = () => {
      if (getValidSpotifyToken()) {
        if (spotifyPlayer.getSnapshot().isPlaying) {
          void spotifyPlayer.pauseViaConnect();
        } else {
          void spotifyPlayer.resumeViaConnect();
        }
        return;
      }

      if (iframeControllerRef.current) {
        try {
          iframeControllerRef.current.togglePlay();
        } catch {
          // Ignore
        }
      }
    };
  }, []);

  const handleLoadFullAlbum = async () => {
    setConnectFeedback(null);
    maxPositionMsRef.current = 0;
    currentLoadedUriRef.current = SPOTIFY_CONFIG.playlistUri;
    embedModeRef.current = 'album';
    setEmbedMode('album');
    setIsCompactEmbed(false);

    if (isOAuthConnected) {
      const res = await spotifyPlayer.playAlbumViaConnect();
      if (!res.ok) {
        if (res.reason === 'NO_DEVICE') {
          setConnectFeedback(
            'Open the Spotify app once on your phone to wake your device, then tap Play Full 12 Album again!'
          );
        } else if (res.reason === 'PREMIUM_REQUIRED') {
          setConnectFeedback(
            'Spotify Free: tap "Open Spotify App" below to play full songs — every ≥30s stream auto-counts live!'
          );
        }
      }
      return;
    }

    if (iframeControllerRef.current) {
      try {
        iframeControllerRef.current.loadUri(SPOTIFY_CONFIG.playlistUri);
        iframeControllerRef.current.play();
        setEmbedIsPlaying(true);
      } catch {
        // User can tap play directly inside the album embed
      }
    }
  };

  const handleDirectGesturePlayPause = async () => {
    setConnectFeedback(null);
    if (isOAuthConnected) {
      if (liveSnapshot.isPlaying) {
        const res = await spotifyPlayer.pauseViaConnect();
        if (!res.ok && res.reason === 'PREMIUM_REQUIRED') {
          setConnectFeedback(
            'Control playback in your Spotify App — live stream tracking is active!'
          );
        }
      } else {
        const res = liveSnapshot.isOutStationPlaying
          ? await spotifyPlayer.resumeViaConnect()
          : await spotifyPlayer.playAlbumViaConnect();
        if (!res.ok) {
          if (res.reason === 'NO_DEVICE') {
            setConnectFeedback(
              'Tap "Open Spotify App" to launch Spotify on your phone — streams will auto-track live!'
            );
          } else if (res.reason === 'PREMIUM_REQUIRED') {
            setConnectFeedback(
              'Tap "Open Spotify App" to play full songs — every song ≥30s auto-counts live!'
            );
          }
        }
      }
      return;
    }

    if (iframeControllerRef.current) {
      try {
        if (embedIsPlaying) {
          iframeControllerRef.current.pause();
          setEmbedIsPlaying(false);
        } else {
          iframeControllerRef.current.play();
          setEmbedIsPlaying(true);
        }
        return;
      } catch {
        // Fall through
      }
    }
    state.toggleMiniSpotify();
  };

  const handleNextSongClick = async () => {
    setConnectFeedback(null);
    if (isOAuthConnected && isPremiumAccount) {
      const res = await spotifyPlayer.nextTrackViaConnect();
      if (!res.ok) {
        state.nextTrack();
      }
      return;
    }
    state.nextTrack();
  };

  const handleShuffleClick = async () => {
    setConnectFeedback(null);
    if (!state.shuffleSongs) {
      state.toggleShuffleSongs();
    }
    if (isOAuthConnected && isPremiumAccount) {
      await spotifyPlayer.toggleShuffleViaConnect(true);
      const res = await spotifyPlayer.playAlbumViaConnect();
      if (res.ok) return;
    }
    state.shuffleNextTrack();
  };

  const handleOneTapConnect = async () => {
    const savedId = getConfiguredSpotifyClientId();
    if (savedId) {
      try {
        await startSpotifyPKCELogin(savedId);
        return;
      } catch (err) {
        setAuthError(String(err));
      }
    }
    state.setActiveModal('spotify');
  };

  const handlePKCELogin = async () => {
    setAuthError(null);
    const trimmed = clientIdInput.trim();
    if (!trimmed) {
      setAuthError(
        'Paste your Spotify Developer App Client ID below to enable 1-tap Spotify Connect & live background stream tracking.'
      );
      return;
    }
    try {
      setConfiguredSpotifyClientId(trimmed);
      await startSpotifyPKCELogin(trimmed);
    } catch (err) {
      setAuthError(String(err));
    }
  };

  const handleDisconnectSpotify = () => {
    logoutSpotify();
    spotifyPlayer.disconnectAll();
    state.setSpotifyStatus(false, false, false);
    setConnectFeedback(null);
  };

  const handleCopyRedirectUri = () => {
    try {
      void navigator.clipboard.writeText(SPOTIFY_CONFIG.redirectUri);
      setCopiedRedirect(true);
      window.setTimeout(() => setCopiedRedirect(false), 2000);
    } catch {
      // Ignore clipboard error
    }
  };

  const progressPct =
    liveSnapshot.durationMs > 0
      ? Math.min(100, Math.round((liveSnapshot.positionMs / liveSnapshot.durationMs) * 100))
      : 0;

  return (
    <>
      {/* PERSISTENT OUTSTATION SPOTIFY DOCK
          Kept mounted at full dimensions across all screens (Lobby, Playing, Paused, Game Over)
          so starting or ending a run NEVER interrupts the music! */}
      <div
        aria-hidden={!showMini}
        className={`fixed top-14 sm:top-16 left-2.5 z-40 w-[min(336px,calc(100vw-20px))] sm:w-[352px] max-h-[calc(100dvh-84px)] overflow-y-auto rounded-2xl bg-slate-950/95 border-2 border-[#1DB954] shadow-[0_10px_36px_rgba(0,0,0,0.85)] p-2 text-white transition-transform duration-300 ${
          showMini
            ? 'translate-x-0 pointer-events-auto'
            : '-translate-x-[135%] pointer-events-none'
        }`}
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-1 px-1 mb-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                isCurrentlyPlaying ? 'bg-[#1DB954] animate-ping' : 'bg-amber-400'
              }`}
            />
            <span className="text-[10px] font-black uppercase tracking-wider text-[#1DB954] truncate">
              {isOAuthConnected
                ? `${liveSnapshot.isPlaying ? 'Live' : 'Connected'} • ${liveSnapshot.trackTitle}`
                : embedMode === 'album'
                  ? `${embedIsPlaying ? 'Playing' : 'Ready'} • All 12 Songs`
                  : `${embedIsPlaying ? 'Playing' : 'Ready'} • ${activeTrack.title}`}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => void handleDirectGesturePlayPause()}
              className="px-2 py-0.5 rounded bg-[#1DB954] hover:bg-[#1ed760] text-slate-950 text-[10px] font-black flex items-center gap-0.5"
              title="Play / Pause OutStation Album"
            >
              {isCurrentlyPlaying ? (
                <>
                  <Pause className="w-2.5 h-2.5 fill-slate-950" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-2.5 h-2.5 fill-slate-950" />
                  <span>Play</span>
                </>
              )}
            </button>

            {!isOAuthConnected && (
              <button
                type="button"
                onClick={() => setIsCompactEmbed((v) => !v)}
                className="p-1 rounded bg-white/10 hover:bg-white/20 text-slate-200"
                title={isCompactEmbed ? 'Show Full 12-Song Tracklist' : 'Compact Player View'}
              >
                {isCompactEmbed ? (
                  <Maximize2 className="w-3 h-3" />
                ) : (
                  <Minimize2 className="w-3 h-3" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => state.setActiveModal('spotify')}
              className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white text-[10px] font-black"
            >
              All 12
            </button>

            <button
              type="button"
              onClick={() => state.toggleMiniSpotify()}
              className="p-0.5 rounded bg-white/10 hover:bg-white/20 text-slate-300"
              title="Hide Player (Music Continues Non-Stop)"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* LIVE SPOTIFY OAUTH + SPOTIFY CONNECT + BACKGROUND APP TRACKER CARD */}
        {isOAuthConnected && (
          <div className="mb-1.5 p-2.5 rounded-xl bg-gradient-to-br from-[#1DB954]/20 to-slate-900 border border-[#1DB954]/60 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Radio className="w-3.5 h-3.5 text-[#00FF66] shrink-0 animate-pulse" />
                <span className="text-[10px] font-black text-[#00FF66] truncate">
                  {liveSnapshot.userProfile?.displayName || 'Spotify Connected'} •{' '}
                  {isPremiumAccount ? 'Spotify Connect' : 'Live App Tracker'}
                </span>
              </div>
              <span className="text-[10px] font-black px-1.5 py-0.5 rounded-full bg-[#1DB954]/25 border border-[#1DB954]/60 text-[#00FF66] shrink-0">
                ✓ {state.totalStreamsCount} streams
              </span>
            </div>

            {/* Live Now Playing Display from Background Spotify App / Connect */}
            <div className="flex items-center gap-2.5 bg-slate-950/70 rounded-lg p-2 border border-white/10">
              <img
                src={liveSnapshot.albumArtUrl || activeTrack.coverArtUrl}
                alt={liveSnapshot.trackTitle}
                className="w-10 h-10 rounded-lg object-cover border border-white/15 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-black text-white truncate">
                  {liveSnapshot.isOutStationPlaying
                    ? liveSnapshot.trackTitle
                    : 'Ready: You Are Now Heading: OutStation'}
                </p>
                <p className="text-[10px] text-emerald-300 truncate">
                  {liveSnapshot.isOutStationPlaying
                    ? `${liveSnapshot.artistName}${
                        liveSnapshot.activeDeviceName ? ` • ${liveSnapshot.activeDeviceName}` : ''
                      }`
                    : 'Play any of the 12 songs in Spotify App or via Connect'}
                </p>
                {liveSnapshot.isOutStationPlaying && (
                  <div className="mt-1 flex items-center gap-1.5">
                    <div className="flex-1 h-1 rounded-full bg-white/15 overflow-hidden">
                      <div
                        className="h-full bg-[#1DB954] transition-all duration-500"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <span className="text-[9px] text-slate-400 font-mono shrink-0">
                      {formatMs(liveSnapshot.positionMs)}/{formatMs(liveSnapshot.durationMs)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Spotify Connect + Background Spotify App Action Buttons */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => void handleLoadFullAlbum()}
                className="py-1.5 px-2 rounded-lg bg-[#1DB954] hover:bg-[#1ed760] text-slate-950 font-black text-[10px] flex items-center justify-center gap-1 shadow"
              >
                <Disc3 className="w-3.5 h-3.5" />
                <span>Play Full 12 Album</span>
              </button>

              <a
                href={`https://open.spotify.com/album/${SPOTIFY_CONFIG.albumId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="py-1.5 px-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white font-black text-[10px] flex items-center justify-center gap-1"
              >
                <Smartphone className="w-3.5 h-3.5 text-[#1DB954]" />
                <span>Open Spotify App</span>
              </a>
            </div>

            {(connectFeedback || liveSnapshot.statusMessage) && (
              <p className="text-[10px] text-emerald-200 bg-slate-950/80 border border-[#1DB954]/30 rounded-lg px-2 py-1 leading-snug">
                {connectFeedback || liveSnapshot.statusMessage}
              </p>
            )}

            <div className="flex items-center justify-between pt-0.5 text-[10px]">
              <button
                type="button"
                onClick={() => {
                  void spotifyPlayer.pollCurrentlyPlaying();
                  void spotifyPlayer.pollRecentlyPlayed(false);
                }}
                className="text-slate-300 hover:text-white font-bold flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3 text-[#1DB954]" />
                <span>Sync Streams Now</span>
              </button>
              <button
                type="button"
                onClick={handleDisconnectSpotify}
                className="text-rose-300 hover:text-rose-200 font-bold flex items-center gap-1"
              >
                <LogOut className="w-3 h-3" />
                <span>Disconnect</span>
              </button>
            </div>
          </div>
        )}

        {/* Official Spotify 12-Song Album Embed Mount Container (hidden when OAuth Connect is active so audio never doubles) */}
        <div
          className={`rounded-xl overflow-hidden bg-slate-900 w-full relative transition-[height] duration-200 ${
            isOAuthConnected
              ? 'h-0 opacity-0 pointer-events-none'
              : isCompactEmbed
                ? 'h-[152px]'
                : 'h-[352px]'
          }`}
        >
          <div ref={embedMountRef} className="w-full h-[352px]" />
          {!iframeApiReady && (
            <iframe
              title="You Are Now Heading: OutStation — Complete 12-Song Album on Spotify"
              src={`https://open.spotify.com/embed/album/${SPOTIFY_CONFIG.albumId}?utm_source=generator&theme=0`}
              width="100%"
              height="352"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              className="border-0 absolute inset-0 w-full h-[352px]"
            />
          )}
        </div>

        {/* Continuous Album, Connect & Queue Controls */}
        <div className="mt-1.5 flex items-center justify-between gap-1 text-[10px] flex-wrap">
          <div className="flex items-center gap-1">
            {!isOAuthConnected && embedMode === 'track' ? (
              <button
                type="button"
                onClick={() => void handleLoadFullAlbum()}
                className="px-2 py-1 rounded-lg bg-[#1DB954] hover:bg-[#1ed760] text-slate-950 font-black flex items-center gap-1"
              >
                <Disc3 className="w-3 h-3" />
                <span>All 12 Album</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleNextSongClick()}
                className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 font-bold flex items-center gap-1"
              >
                <SkipForward className="w-3 h-3 text-[#1DB954]" />
                <span>Next</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleShuffleClick()}
              className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-amber-300 font-bold flex items-center gap-1"
            >
              <Shuffle className="w-3 h-3" />
              <span>Shuffle</span>
            </button>
          </div>

          <div className="flex items-center gap-1">
            {!isOAuthConnected && (
              <button
                type="button"
                onClick={() => void handleOneTapConnect()}
                className="px-2 py-1 rounded-lg bg-[#1DB954] hover:bg-[#1ed760] text-slate-950 font-black flex items-center gap-1"
                title="Connect Spotify OAuth for Spotify Connect & Live Background Stream Tracking"
              >
                <KeyRound className="w-3 h-3" />
                <span>Connect Spotify</span>
              </button>
            )}

            <a
              href={`https://open.spotify.com/album/${SPOTIFY_CONFIG.albumId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2 py-1 rounded-lg bg-[#1DB954]/20 hover:bg-[#1DB954]/30 border border-[#1DB954]/50 text-[#1DB954] font-bold flex items-center gap-1"
              title="Open all 12 OutStation songs in the Spotify App"
            >
              <Smartphone className="w-3 h-3" />
              <span>App</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
          </div>
        </div>
      </div>

      {/* FULL 12-SONG OUTSTATION DISCOGRAPHY JUKEBOX & SPOTIFY CONNECT MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md select-none">
          <div className="w-full max-w-lg rounded-3xl arcade-card border border-[#1DB954]/60 shadow-[0_0_45px_rgba(29,185,84,0.3)] p-4 sm:p-5 text-white max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#1DB954] flex items-center justify-center text-slate-950">
                  <Music className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display font-black text-base sm:text-lg leading-tight">
                    OutStation Complete 12-Song Jukebox
                  </h2>
                  <p className="text-xs text-[#00FF66]">
                    Spotify OAuth • Spotify Connect • Background App Stream Tracker
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => state.setActiveModal('none')}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Album & Continuous Queue Bar */}
            <div className="mt-3 p-3 rounded-2xl bg-[#1DB954]/15 border border-[#1DB954]/40 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs">
                <p className="font-extrabold text-[#00FF66]">
                  {isOAuthConnected && liveSnapshot.isOutStationPlaying
                    ? `Live on Spotify: ${liveSnapshot.trackTitle}`
                    : embedMode === 'album'
                      ? 'Album Mode: You Are Now Heading: OutStation (All 12 Songs)'
                      : `Now Playing: ${activeTrack.title}`}
                </p>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Music plays continuously across runs &amp; menus without stopping.
                </p>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    void handleLoadFullAlbum();
                    state.setActiveModal('none');
                    if (!state.showMiniSpotify) {
                      state.toggleMiniSpotify();
                    }
                  }}
                  className="px-3 py-2 rounded-xl bg-[#1DB954] hover:bg-[#1ed760] text-slate-950 font-black text-xs flex items-center gap-1.5"
                >
                  <Disc3 className="w-3.5 h-3.5" />
                  <span>Full 12-Song Album</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleShuffleClick()}
                  className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-black text-xs flex items-center gap-1.5"
                >
                  <Shuffle className="w-3.5 h-3.5 text-[#1DB954]" />
                  <span>Shuffle</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleNextSongClick()}
                  className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-black text-xs flex items-center gap-1"
                >
                  <SkipForward className="w-3.5 h-3.5 text-[#1DB954]" />
                  <span>Next</span>
                </button>
              </div>
            </div>

            {/* OAuth 2.0 PKCE + Spotify Connect + Background Spotify App Live Stream Tracking */}
            <div className="mt-3 p-4 rounded-2xl bg-slate-950/90 border border-[#1DB954]/50">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-white flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-[#1DB954]" />
                  Spotify OAuth + Connect + Live Stream Tracking
                </span>
                {isOAuthConnected && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#00FF66]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {liveSnapshot.userProfile?.displayName || 'Connected'}
                  </span>
                )}
              </div>

              {isOAuthConnected ? (
                <div className="mt-2.5 space-y-2">
                  <p className="text-[11px] text-emerald-200 leading-relaxed">
                    <strong>Live Stream Tracking Active:</strong> Play any of the 12 OutStation songs
                    in your Spotify App (background) or via Spotify Connect. Every song played past
                    30 seconds is automatically verified and synced to the global leaderboard!
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={`https://open.spotify.com/album/${SPOTIFY_CONFIG.albumId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-xl bg-[#1DB954] hover:bg-[#1ed760] text-slate-950 font-black text-xs flex items-center gap-1.5"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>Play Full 12 Songs in Spotify App</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        void spotifyPlayer.pollCurrentlyPlaying();
                        void spotifyPlayer.pollRecentlyPlayed(false);
                      }}
                      className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs flex items-center gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-[#1DB954]" />
                      <span>Sync Now</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDisconnectSpotify}
                      className="px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200 font-bold text-xs flex items-center gap-1"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Disconnect</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                    Connect Spotify via OAuth PKCE to control all 12 full songs via{' '}
                    <strong>Spotify Connect</strong> (Premium) and auto-count every verified full
                    stream played in your <strong>background Spotify App</strong> (Free &amp;
                    Premium) on the leaderboard.
                  </p>

                  {SPOTIFY_CONFIG.defaultClientId ? (
                    <div className="mt-3">
                      <button
                        type="button"
                        onClick={() => void handleOneTapConnect()}
                        className="w-full py-2.5 px-4 rounded-xl bg-[#1DB954] hover:bg-[#1ed760] text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow"
                      >
                        <KeyRound className="w-4 h-4" />
                        <span>Connect Spotify Account (1-Tap Login)</span>
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="mt-2 flex items-center gap-1.5 text-[10px] text-slate-400">
                        <span>Redirect URI:</span>
                        <code className="text-slate-200 bg-white/10 px-1.5 py-0.5 rounded truncate max-w-[230px]">
                          {SPOTIFY_CONFIG.redirectUri}
                        </code>
                        <button
                          type="button"
                          onClick={handleCopyRedirectUri}
                          className="p-1 rounded bg-white/10 hover:bg-white/20 text-slate-200 shrink-0"
                          title="Copy Redirect URI"
                        >
                          {copiedRedirect ? (
                            <Check className="w-3 h-3 text-[#00FF66]" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>

                      <div className="mt-2.5 flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={clientIdInput}
                          onChange={(e) => setClientIdInput(e.target.value)}
                          placeholder="Paste Spotify Developer Client ID"
                          className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#1DB954]"
                        />
                        <button
                          type="button"
                          onClick={() => void handlePKCELogin()}
                          className="px-4 py-2 rounded-xl bg-[#1DB954] hover:bg-[#1ed760] text-slate-950 font-extrabold text-xs shrink-0 transition-all"
                        >
                          Connect Spotify
                        </button>
                      </div>
                    </>
                  )}

                  {authError && (
                    <p className="mt-2 text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl p-2.5">
                      {authError}
                    </p>
                  )}
                </>
              )}
            </div>

            {/* All 12 Real OutStation Songs from Spotify */}
            <div className="mt-4">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 mb-2.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                Pick Any OutStation Song (Plays Full 12-Song Album Continuously)
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {OUTSTATION_TRACKS.map((tr, idx) => {
                  const selected = isOAuthConnected
                    ? liveSnapshot.trackId === tr.spotifyTrackId
                    : idx === state.currentTrackIndex;
                  const mins = Math.floor(tr.durationSec / 60);
                  const secs = String(tr.durationSec % 60).padStart(2, '0');
                  return (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() => {
                        state.selectTrack(idx, false);
                        state.setActiveModal('none');
                        if (!state.showMiniSpotify) {
                          state.toggleMiniSpotify();
                        }
                      }}
                      className={`p-2.5 rounded-2xl text-left border transition-all flex items-center gap-2.5 ${
                        selected
                          ? 'bg-[#1DB954]/20 border-[#1DB954] shadow-md'
                          : 'bg-slate-950/70 border-white/10 hover:bg-white/5'
                      }`}
                    >
                      <img
                        src={tr.coverArtUrl}
                        alt={tr.title}
                        className="w-11 h-11 rounded-xl object-cover shrink-0 border border-white/15"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-display font-black text-xs text-white truncate">
                          {tr.title}
                        </p>
                        <p className="text-[10px] text-emerald-300 truncate mt-0.5">
                          OutStation • {mins}:{secs}
                        </p>
                      </div>
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-white/10 text-slate-200 shrink-0">
                        {selected ? '▶ Playing' : 'Play'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between text-xs text-slate-400">
              <span>
                Verified Streams: <strong className="text-[#00FF66]">{state.totalStreamsCount}</strong>
              </span>
              <a
                href={SPOTIFY_CONFIG.albumUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#1DB954] font-bold hover:underline inline-flex items-center gap-1"
              >
                <span>Open OutStation Album on Spotify</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
