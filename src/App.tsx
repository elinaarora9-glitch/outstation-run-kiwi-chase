import React, { useEffect, Suspense, lazy } from 'react';
import { Play, Home, RotateCcw, Volume2, VolumeX, Bell, Vibrate } from 'lucide-react';
import { GameCanvas } from './components/canvas/GameCanvas';
import { HomeScreen } from './components/ui/HomeScreen';
import { GameHUD } from './components/ui/GameHUD';
import { GameOverModal } from './components/ui/GameOverModal';
import { SpotifyDock } from './components/ui/SpotifyDock';
import { LotusCrownSVG } from './components/ui/LotusPosterFrame';
import { useGameStore, getActiveMember } from './state/gameStore';
import { handleSpotifyRedirectCallback } from './services/spotifyAuth';
import { spotifyPlayer } from './services/spotifyPlayer';
import {
  autoSyncRunScoreToLeaderboard,
  fetchLeaderboardPage,
} from './services/leaderboardService';

const CharactersModal = lazy(() =>
  import('./components/ui/CharactersModal').then((m) => ({ default: m.CharactersModal }))
);
const LeaderboardModal = lazy(() =>
  import('./components/ui/LeaderboardModal').then((m) => ({ default: m.LeaderboardModal }))
);
const SettingsModal = lazy(() =>
  import('./components/ui/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);

export const App: React.FC = () => {
  const screen = useGameStore((s) => s.screen);
  const resumeGame = useGameStore((s) => s.resumeGame);
  const startGame = useGameStore((s) => s.startGame);
  const setScreen = useGameStore((s) => s.setScreen);
  const sfxEnabled = useGameStore((s) => s.sfxEnabled);
  const announcementsEnabled = useGameStore((s) => s.announcementsEnabled);
  const hapticsEnabled = useGameStore((s) => s.hapticsEnabled);
  const toggleSetting = useGameStore((s) => s.toggleSetting);
  const setSpotifyStatus = useGameStore((s) => s.setSpotifyStatus);
  const incrementStreamCount = useGameStore((s) => s.incrementStreamCount);
  const hydrateCloudStreamCount = useGameStore((s) => s.hydrateCloudStreamCount);

  useEffect(() => {
    const hadOAuthCode =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).has('code');

    handleSpotifyRedirectCallback().then(async (token) => {
      if (token) {
        await spotifyPlayer.loadProfile(token);
        const sdkReady = await spotifyPlayer.initWebPlaybackSDK(token, () => {
          incrementStreamCount();
        });
        setSpotifyStatus(true, sdkReady, spotifyPlayer.getSnapshot().isPlaying);

        // Start live Spotify Connect + Background Spotify App stream tracker (works for BOTH Free & Premium!)
        // `incrementStreamCount(count)` automatically syncs cumulative streams to the cloud leaderboard even if score === 0!
        spotifyPlayer.startBackgroundStreamTracker((_matchedTrack, countAdded) => {
          const count = Math.max(1, countAdded);
          incrementStreamCount(count);
        });

        // Open the Spotify dock right after OAuth redirect so the user immediately sees their connected controls
        if (hadOAuthCode && !useGameStore.getState().showMiniSpotify) {
          useGameStore.getState().toggleMiniSpotify();
        }
      }
    });

    // Hydrate this player's cumulative cloud stream count on load & sync local best score/streams if present
    const st = useGameStore.getState();
    if (st.bestScore > 0 || st.totalStreamsCount > 0) {
      const member = getActiveMember(st);
      void autoSyncRunScoreToLeaderboard({
        score: st.bestScore,
        distanceM: Math.max(Math.floor(st.distanceM), Math.floor(st.bestScore / 12)),
        favoriteMember: member.fullName,
        songsStreamed: st.totalStreamsCount,
      }).then((res) => {
        if (res.currentUserEntry?.songsStreamed) {
          hydrateCloudStreamCount(res.currentUserEntry.songsStreamed);
        }
      });
    } else {
      void fetchLeaderboardPage({ offset: 0, limit: 1 }).then((res) => {
        if (res.currentUserEntry?.songsStreamed) {
          hydrateCloudStreamCount(res.currentUserEntry.songsStreamed);
        }
      });
    }

    return () => {
      spotifyPlayer.stopBackgroundStreamTracker();
    };
  }, [incrementStreamCount, hydrateCloudStreamCount, setSpotifyStatus]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#050711] text-white font-sans">
      {/* 3D Three.js Indian Railways Endless Runner World */}
      <GameCanvas />

      {/* Live 3D Stage Opening Lobby or In-Game HUD */}
      {screen === 'home' && <HomeScreen />}
      {screen === 'playing' && <GameHUD />}

      {/* Section 10 Pause Menu: Resume, Restart, Main Menu & Sound Settings */}
      {screen === 'paused' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#1A1615]/75 backdrop-blur-sm select-none">
          <div className="w-full max-w-sm rounded-2xl bg-[#9E2A2B] border-[3px] border-[#2B1810] p-2.5 shadow-[6px_6px_0px_#1A1615]">
            <div className="rounded-xl bg-[#F4EAD5] border-[2.5px] border-[#2B1810] p-5 text-center space-y-3 text-[#2B1810]">
              <div className="flex justify-center">
                <LotusCrownSVG className="w-44 h-11" />
              </div>
              <div className="-mt-1 mx-auto px-4 py-1.5 rounded-xl bg-[#F2B705] border-2 border-[#2B1810] shadow-[2px_2px_0px_#2B1810]">
                <h2 className="font-poster text-2xl text-[#8F241E] uppercase leading-none">
                  STATION HALT
                </h2>
              </div>
              <p className="font-ticket text-xs font-bold text-[#2B1810]">
                🚂 OutStation Run Paused
              </p>
              <div className="mx-auto inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#2B1810] border border-[#F2B705]">
                <span className="font-poster text-xs font-bold text-[#F2B705] tracking-wider uppercase">
                  ★ MADE BY ELINA ARORA
                </span>
              </div>

              {/* Inline Sound & Ambience Settings */}
              <div className="p-2.5 rounded-xl bg-[#EFE1C6] border-2 border-[#2B1810] space-y-1.5 text-left">
                <span className="font-poster text-xs text-[#8F241E] uppercase block">
                  SOUND SETTINGS
                </span>
                <button
                  type="button"
                  onClick={() => toggleSetting('sfx')}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#F4EAD5] border border-[#2B1810] font-ticket text-xs font-bold"
                >
                  <span className="flex items-center gap-1.5">
                    {sfxEnabled ? (
                      <Volume2 className="w-4 h-4 text-[#2E6F40]" />
                    ) : (
                      <VolumeX className="w-4 h-4 text-[#C83E2B]" />
                    )}
                    <span>Sound Effects (SFX)</span>
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] ${
                      sfxEnabled ? 'bg-[#2E6F40] text-white' : 'bg-[#C83E2B] text-white'
                    }`}
                  >
                    {sfxEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleSetting('announcements')}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#F4EAD5] border border-[#2B1810] font-ticket text-xs font-bold"
                >
                  <span className="flex items-center gap-1.5">
                    <Bell className="w-4 h-4 text-[#D97706]" />
                    <span>Station Announcements</span>
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] ${
                      announcementsEnabled
                        ? 'bg-[#2E6F40] text-white'
                        : 'bg-[#C83E2B] text-white'
                    }`}
                  >
                    {announcementsEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleSetting('haptics')}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#F4EAD5] border border-[#2B1810] font-ticket text-xs font-bold"
                >
                  <span className="flex items-center gap-1.5">
                    <Vibrate className="w-4 h-4 text-[#145A64]" />
                    <span>Haptic Vibration</span>
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] ${
                      hapticsEnabled ? 'bg-[#2E6F40] text-white' : 'bg-[#C83E2B] text-white'
                    }`}
                  >
                    {hapticsEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={resumeGame}
                  className="w-full py-3 rounded-xl bg-[#C83E2B] hover:bg-[#B23220] text-[#FFFDF7] border-[2.5px] border-[#2B1810] shadow-[3px_3px_0px_#2B1810] font-poster text-lg flex items-center justify-center gap-2"
                >
                  <Play className="w-5 h-5 fill-[#F2B705] text-[#F2B705]" />
                  <span>RESUME</span>
                </button>
                <button
                  type="button"
                  onClick={startGame}
                  className="w-full py-2.5 rounded-xl bg-[#F2B705] hover:bg-[#E0A800] text-[#2B1810] border-[2.5px] border-[#2B1810] shadow-[3px_3px_0px_#2B1810] font-poster text-base flex items-center justify-center gap-2"
                >
                  <RotateCcw className="w-4 h-4 text-[#C83E2B]" />
                  <span>RESTART</span>
                </button>
                <button
                  type="button"
                  onClick={() => setScreen('home')}
                  className="w-full py-2.5 rounded-xl bg-[#EFE1C6] hover:bg-[#F2B705]/50 text-[#2B1810] border-[2.5px] border-[#2B1810] shadow-[3px_3px_0px_#2B1810] font-poster text-base flex items-center justify-center gap-2"
                >
                  <Home className="w-4 h-4 text-[#C83E2B]" />
                  <span>MAIN MENU</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Game Over + Mission Progress & Shareable Instagram Story Score Card Modal */}
      {screen === 'gameover' && <GameOverModal />}

      {/* Official OutStation Spotify Stream Bar & Jukebox */}
      <SpotifyDock />

      {/* Lazy-Loaded Modals */}
      <Suspense fallback={null}>
        <CharactersModal />
        <LeaderboardModal />
        <SettingsModal />
      </Suspense>
    </div>
  );
};

export default App;
