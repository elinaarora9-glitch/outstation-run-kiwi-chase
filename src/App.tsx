import React, { useEffect, useRef, Suspense, lazy } from 'react';
import { Play, Home, RotateCcw, Volume2, VolumeX, Bell, Vibrate, Users } from 'lucide-react';
import { GameCanvas } from './components/canvas/GameCanvas';
import { HomeScreen } from './components/ui/HomeScreen';
import { GameHUD } from './components/ui/GameHUD';
import { GameOverModal } from './components/ui/GameOverModal';
import { SpotifyDock } from './components/ui/SpotifyDock';
import { ChatOverlay } from './components/ui/ChatOverlay';
import { LotusCrownSVG } from './components/ui/LotusPosterFrame';
import { useGameStore, getActiveMember, liveRunnerTelemetry } from './state/gameStore';
import { handleSpotifyRedirectCallback } from './services/spotifyAuth';
import { spotifyPlayer } from './services/spotifyPlayer';
import {
  autoSyncRunScoreToLeaderboard,
  fetchLeaderboardPage,
} from './services/leaderboardService';
import {
  fetchTeamState,
  getInviteTeamCodeFromUrl,
  getSavedTeamCode,
  saveTeamCode,
  sendTeamHeartbeat,
} from './services/teamService';

const CharactersModal = lazy(() =>
  import('./components/ui/CharactersModal').then((m) => ({ default: m.CharactersModal }))
);
const LeaderboardModal = lazy(() =>
  import('./components/ui/LeaderboardModal').then((m) => ({ default: m.LeaderboardModal }))
);
const SettingsModal = lazy(() =>
  import('./components/ui/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const TeamModal = lazy(() =>
  import('./components/ui/TeamModal').then((m) => ({ default: m.TeamModal }))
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
  const activeTeam = useGameStore((s) => s.activeTeam);
  const teamCountdownSec = useGameStore((s) => s.teamCountdownSec);
  const setActiveTeam = useGameStore((s) => s.setActiveTeam);
  const setTeamCountdownSec = useGameStore((s) => s.setTeamCountdownSec);
  const setPendingInviteTeamCode = useGameStore((s) => s.setPendingInviteTeamCode);
  const setActiveModal = useGameStore((s) => s.setActiveModal);

  const lastHandledTeamRunSessionRef = useRef<number>(-1);
  const prevScreenRef = useRef(screen);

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

  // Auto-detect `?team=CODE` invite link or reconnect to saved Squad on startup
  useEffect(() => {
    const inviteCode = getInviteTeamCodeFromUrl();
    if (inviteCode) {
      setPendingInviteTeamCode(inviteCode);
      setActiveModal('team');
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('team');
        window.history.replaceState({}, document.title, url.toString());
      } catch {
        // Ignore
      }
      return;
    }

    const savedCode = getSavedTeamCode();
    if (savedCode) {
      void fetchTeamState(savedCode).then((res) => {
        if (res.team) {
          lastHandledTeamRunSessionRef.current = res.team.runSessionId;
          setActiveTeam(res.team);
        } else if (res.notFound) {
          saveTeamCode(null);
        }
      });
    }
  }, [setActiveModal, setActiveTeam, setPendingInviteTeamCode]);

  // Live Team Co-Op Heartbeat & Synchronized 3-2-1 Squad Run Countdown
  useEffect(() => {
    const teamCode = activeTeam?.code;
    if (!teamCode) {
      lastHandledTeamRunSessionRef.current = -1;
      return;
    }

    if (lastHandledTeamRunSessionRef.current === -1 && activeTeam) {
      lastHandledTeamRunSessionRef.current = activeTeam.runSessionId;
    }

    let countdownTimerId: number | null = null;

    const handleSyncCheck = (
      latestTeam: NonNullable<typeof activeTeam>,
      serverTimeMs: number
    ) => {
      setActiveTeam(latestTeam);
      if (
        latestTeam.runSessionId > lastHandledTeamRunSessionRef.current &&
        latestTeam.runStartedAt
      ) {
        lastHandledTeamRunSessionRef.current = latestTeam.runSessionId;
        const startMs = Date.parse(latestTeam.runStartedAt);
        const remainingMs = startMs - serverTimeMs;

        // Launch synchronized squad run if triggered within the last 12 seconds!
        if (remainingMs > -12_000) {
          const sharedTrack = {
            runSeed: latestTeam.runSeed,
            startZoneIndex: latestTeam.startZoneIndex,
          };
          if (countdownTimerId !== null) window.clearInterval(countdownTimerId);
          if (remainingMs <= 300) {
            setTeamCountdownSec(0);
            useGameStore.getState().startGame(sharedTrack);
          } else {
            const targetLocalMs = Date.now() + remainingMs;
            setTeamCountdownSec(Math.max(1, Math.ceil(remainingMs / 1000)));
            countdownTimerId = window.setInterval(() => {
              const left = targetLocalMs - Date.now();
              if (left <= 0) {
                if (countdownTimerId !== null) {
                  window.clearInterval(countdownTimerId);
                  countdownTimerId = null;
                }
                setTeamCountdownSec(0);
                useGameStore.getState().startGame(sharedTrack);
              } else {
                setTeamCountdownSec(Math.max(1, Math.ceil(left / 1000)));
              }
            }, 200);
          }
        }
      }
    };

    const sendPulse = async () => {
      if (document.visibilityState === 'hidden') return;
      const st = useGameStore.getState();
      const member = getActiveMember(st);
      const isPlayingNow = st.screen === 'playing';
      const res = await sendTeamHeartbeat({
        code: teamCode,
        memberName: member.name,
        memberIndex: st.activeMemberIndex,
        laneIndex: liveRunnerTelemetry.laneIndex,
        yPos: liveRunnerTelemetry.yPos,
        isSliding: liveRunnerTelemetry.isSliding,
        currentScore: isPlayingNow ? st.score : Math.max(st.score, 0),
        distanceM: isPlayingNow ? st.distanceM : Math.max(st.distanceM, 0),
        coins: st.notesCollected,
        isRunning: isPlayingNow,
        isAlive: st.screen !== 'gameover',
      });
      if (res.team) {
        handleSyncCheck(res.team, res.serverTimeMs);
      }
    };

    void sendPulse();
    // Fast 1.2s telemetry while playing, 1.8s on Game Over (so live teammates & Restart Squad sync instantly!), 4s in lobby
    const intervalMs = screen === 'playing' ? 1200 : screen === 'gameover' ? 1800 : 4000;
    const timer = window.setInterval(() => void sendPulse(), intervalMs);

    return () => {
      window.clearInterval(timer);
      if (countdownTimerId !== null) window.clearInterval(countdownTimerId);
    };
  }, [activeTeam?.code, screen, setActiveTeam, setTeamCountdownSec]);

  // Send immediate heartbeat on run death OR instant rejoin so teammates NEVER go out of sync!
  useEffect(() => {
    const prevScreen = prevScreenRef.current;
    prevScreenRef.current = screen;
    if (!activeTeam?.code) return;

    const st = useGameStore.getState();
    const member = getActiveMember(st);

    if (prevScreen === 'playing' && screen === 'gameover') {
      void sendTeamHeartbeat({
        code: activeTeam.code,
        memberName: member.name,
        memberIndex: st.activeMemberIndex,
        laneIndex: liveRunnerTelemetry.laneIndex,
        yPos: 0,
        isSliding: false,
        currentScore: st.score,
        distanceM: st.distanceM,
        coins: st.notesCollected,
        isRunning: false,
        isAlive: false,
        runFinishedScore: st.score,
      }).then((res) => {
        if (res.team) setActiveTeam(res.team);
      });
    } else if (prevScreen !== 'playing' && screen === 'playing') {
      void sendTeamHeartbeat({
        code: activeTeam.code,
        memberName: member.name,
        memberIndex: st.activeMemberIndex,
        laneIndex: liveRunnerTelemetry.laneIndex,
        yPos: liveRunnerTelemetry.yPos,
        isSliding: false,
        currentScore: st.score,
        distanceM: st.distanceM,
        coins: st.notesCollected,
        isRunning: true,
        isAlive: true,
      }).then((res) => {
        if (res.team) setActiveTeam(res.team);
      });
    }
  }, [screen, activeTeam?.code, setActiveTeam]);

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
                  onClick={() => startGame()}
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

      {/* Synchronized 3-2-1 Team Squad Run Countdown Overlay */}
      {teamCountdownSec > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm pointer-events-none select-none">
          <div className="px-8 py-6 rounded-3xl bg-[#2B1810] border-4 border-[#00FF66] shadow-[0_0_50px_rgba(0,255,102,0.5)] text-center space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#00FF66] text-slate-950 font-black text-xs uppercase">
              <Users className="w-3.5 h-3.5" />
              <span>{activeTeam?.name || 'SQUAD EXPRESS'} — LAUNCHING TOGETHER!</span>
            </div>
            <p className="font-poster text-7xl text-[#F2B705] leading-none drop-shadow-[0_4px_0_#000]">
              {teamCountdownSec}
            </p>
            <p className="font-ticket text-xs text-emerald-300 font-bold">
              GET READY TO RUN AS A TEAM!
            </p>
          </div>
        </div>
      )}

      {/* Game Over + Mission Progress & Shareable Instagram Story Score Card Modal */}
      {screen === 'gameover' && <GameOverModal />}

      {/* Official OutStation Spotify Stream Bar & Jukebox */}
      <SpotifyDock />

      {/* Real-Time In-Game Global & Team Squad Chat */}
      <ChatOverlay />

      {/* Lazy-Loaded Modals */}
      <Suspense fallback={null}>
        <CharactersModal />
        <LeaderboardModal />
        <SettingsModal />
        <TeamModal />
      </Suspense>
    </div>
  );
};

export default App;
