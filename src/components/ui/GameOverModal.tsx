import React, { useMemo, useState } from 'react';
import {
  Play,
  Home,
  Download,
  Share2,
  Link2,
  Trophy,
  Check,
  Sparkles,
  CheckCircle2,
  Users,
  Zap,
} from 'lucide-react';
import {
  useGameStore,
  getActiveMember,
  getActiveTrack,
} from '../../state/gameStore';
import { STATION_ZONES } from '../../config/themes';
import { generateInstagramStoryScoreCard } from '../../services/scoreCardGenerator';
import { triggerTeamRunStart } from '../../services/teamService';
import { getOrCreatePlayerIdentity } from '../../services/leaderboardService';
import { LotusCrownSVG, GoldenTTTCoinIcon } from './LotusPosterFrame';

/**
 * Section 10 Lotus-Framed Vintage Indian Poster "GAME OVER & RESTART" Screen
 * Displays:
 * - Final score
 * - TTT coins collected
 * - Distance travelled
 * - Highest score
 * - Live Mission progress (with progress bars & completion badges for the 8 missions)
 * - Restart button (with satisfying departure transition)
 * - Main menu button
 */
export const GameOverModal: React.FC = () => {
  const state = useGameStore();
  const activeMember = getActiveMember(state);
  const activeTrack = getActiveTrack(state);
  const currentZone =
    STATION_ZONES.find((z) => z.id === state.currentZoneId) || STATION_ZONES[0];

  const [copiedChallenge, setCopiedChallenge] = useState(false);
  const [showStoryPreview, setShowStoryPreview] = useState(false);
  const [isRestarting, setIsRestarting] = useState(false);
  const [syncingSquadRestart, setSyncingSquadRestart] = useState(false);

  const activeTeam = state.activeTeam;
  const myPlayerId = getOrCreatePlayerIdentity().playerId;
  const aliveTeammates = (activeTeam?.members || []).filter(
    (m) => m.playerId !== myPlayerId && m.isRunning && m.isAlive
  );
  const maxAliveMateDist = aliveTeammates.reduce(
    (maxD, m) => Math.max(maxD, m.distanceM || 0),
    0
  );

  const finalScore = Math.floor(state.score);
  const formattedScore = String(Math.max(0, finalScore)).padStart(6, '0');
  const formattedBest = String(Math.max(0, Math.floor(state.bestScore))).padStart(6, '0');

  const scoreCardDataUrl = useMemo(() => {
    if (state.screen !== 'gameover') return '';
    return generateInstagramStoryScoreCard({
      score: finalScore,
      bestScore: state.bestScore,
      distanceM: state.distanceM,
      notesCollected: state.notesCollected,
      relaysCompleted: state.relaysCompleted,
      runnerName: activeMember.fullName,
      runnerColor: activeMember.signatureColor,
      trackTitle: activeTrack.title,
      zoneName: currentZone.name,
      sessionStreams: state.sessionStreamsCount,
    });
  }, [
    state.screen,
    finalScore,
    state.bestScore,
    state.distanceM,
    state.notesCollected,
    state.relaysCompleted,
    activeMember.fullName,
    activeMember.signatureColor,
    activeTrack.title,
    currentZone.name,
    state.sessionStreamsCount,
  ]);

  if (state.screen !== 'gameover') return null;

  const handleRestartWithTransition = () => {
    setIsRestarting(true);
    setTimeout(() => {
      if (activeTeam) {
        // Rejoin the EXACT SAME squad railway track & catch up right behind alive teammates!
        const catchUpDistanceM =
          aliveTeammates.length > 0 ? Math.max(0, maxAliveMateDist - 6) : 0;
        state.startGame({
          runSeed: activeTeam.runSeed,
          startZoneIndex: activeTeam.startZoneIndex,
          catchUpDistanceM,
        });
      } else {
        state.startGame();
      }
    }, 220);
  };

  const handleRestartWholeSquadTogether = async () => {
    if (!activeTeam || syncingSquadRestart) return;
    setSyncingSquadRestart(true);
    const res = await triggerTeamRunStart({
      code: activeTeam.code,
      memberName: activeMember.name,
    });
    setSyncingSquadRestart(false);
    if (res.team) {
      state.setActiveTeam(res.team);
    }
  };

  const handleDownloadStoryCard = () => {
    if (!scoreCardDataUrl) return;
    const link = document.createElement('a');
    link.download = `OutStation-KiwiChase-${finalScore}.png`;
    link.href = scoreCardDataUrl;
    link.click();
  };

  const handleNativeShareStory = async () => {
    try {
      if (navigator.share && scoreCardDataUrl) {
        const res = await fetch(scoreCardDataUrl);
        const blob = await res.blob();
        const file = new File([blob], 'OutStation-KiwiChase-Story.png', {
          type: 'image/png',
        });
        await navigator.share({
          title: 'OUTSTATION RUN: Kiwi Chase',
          text: `I scored ${finalScore.toLocaleString()} pts running with ${activeMember.fullName} while streaming "${activeTrack.title}" by OutStation! Can you outrun Kiwi? 🐾`,
          files: [file],
        });
        return;
      }
    } catch {
      // Fallback to download
    }
    handleDownloadStoryCard();
  };

  const handleCopyChallengeLink = () => {
    const url = new URL(window.location.origin + window.location.pathname);
    url.searchParams.set('challengeScore', String(finalScore));
    url.searchParams.set('runner', activeMember.fullName);
    navigator.clipboard?.writeText(url.toString());
    setCopiedChallenge(true);
    setTimeout(() => setCopiedChallenge(false), 3000);
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#1A1615]/75 backdrop-blur-sm overflow-y-auto select-none transition-opacity duration-200 ${
        isRestarting ? 'opacity-0 scale-95' : 'opacity-100 scale-100'
      }`}
    >
      {/* Outer Crimson-Maroon & Cream Parchment Ornamental Card */}
      <div className="w-full max-w-md rounded-2xl bg-[#9E2A2B] border-[3px] border-[#2B1810] p-2.5 shadow-[6px_6px_0px_#1A1615] my-auto max-h-[94vh] overflow-y-auto">
        <div className="rounded-xl bg-[#F4EAD5] border-[2.5px] border-[#2B1810] px-5 py-4 text-[#2B1810] relative overflow-hidden">
          {/* Top Header Label */}
          <div className="text-center border-b-2 border-[#2B1810]/20 pb-1 flex flex-col items-center gap-0.5">
            <span className="font-poster text-sm tracking-wider uppercase text-[#2B1810]">
              GAME OVER &amp; RESTART
            </span>
            <span className="px-2 py-0.5 rounded bg-[#2B1810] border border-[#F2B705] font-poster text-[11px] font-bold text-[#F2B705] tracking-wider uppercase leading-none">
              ★ OUTSTATION RUN • MADE BY ELINA ARORA
            </span>
          </div>

          {/* Top Blooming Pink Lotus & Floral Vine Crown */}
          <div className="mt-1.5 flex justify-center">
            <LotusCrownSVG className="w-48 h-12" />
          </div>

          {/* Golden Ribbon Banner: "GAME OVER" */}
          <div className="-mt-1 mx-auto max-w-xs py-2 px-4 rounded-xl bg-gradient-to-b from-[#FCE38A] via-[#F2B705] to-[#D99B00] border-[2.5px] border-[#2B1810] shadow-[3px_3px_0px_#2B1810] text-center">
            <h2
              className="font-poster text-3xl sm:text-4xl text-[#8F241E] tracking-wide uppercase leading-none"
              style={{ textShadow: '1px 1px 0 #FFFDF7' }}
            >
              GAME OVER
            </h2>
          </div>

          {/* Collision Reason Subtitle */}
          <p className="mt-1.5 text-center font-ticket text-[11px] font-bold text-[#8F241E]">
            🐾 {state.lastCollisionReason || 'COLLIDED WITH RAILWAY HAZARD!'}
          </p>

          {/* Section 10 Required Metrics: Final Score, TTT Coins Collected, Distance Travelled & Highest Score */}
          <div className="mt-2.5 px-4 py-2.5 rounded-xl bg-[#EFE1C6] border-2 border-[#2B1810] space-y-1.5">
            <div className="flex items-center justify-between border-b border-[#2B1810]/20 pb-1">
              <span className="font-poster text-lg text-[#2B1810]">SCORE:</span>
              <span className="font-ticket font-bold text-2xl text-[#2B1810] tracking-wider">
                {formattedScore}
              </span>
            </div>

            <div className="flex items-center justify-between border-b border-[#2B1810]/20 pb-1">
              <span className="font-poster text-lg text-[#2B1810]">TTT COINS:</span>
              <span className="font-ticket font-bold text-xl text-[#2B1810] flex items-center gap-1.5">
                {state.notesCollected}
                <GoldenTTTCoinIcon className="w-6 h-6" />
              </span>
            </div>

            <div className="flex items-center justify-between border-b border-[#2B1810]/20 pb-1">
              <span className="font-poster text-sm text-[#7A1C18]">DISTANCE TRAVELLED:</span>
              <span className="font-ticket font-bold text-sm text-[#2B1810]">
                {Math.floor(state.distanceM)} m
              </span>
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <span className="font-poster text-sm text-[#7A1C18]">HIGHEST SCORE:</span>
              <span className="font-ticket font-bold text-sm text-[#8F241E]">
                {formattedBest}
              </span>
            </div>

            <div className="flex items-center justify-between pt-1 border-t border-[#2B1810]/15">
              <span className="font-ticket text-[10px] font-bold text-[#2E6F40] flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>AUTO-SYNCED TO LIVE LEADERBOARD</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  state.setScreen('home');
                  state.setActiveModal('leaderboard');
                }}
                className="font-ticket text-[10px] font-bold text-[#8F241E] underline flex items-center gap-1 hover:text-[#C83E2B]"
              >
                <Trophy className="w-3 h-3" />
                <span>VIEW RANKINGS</span>
              </button>
            </div>
          </div>

          {/* Section 9 & Section 10: Live Mission Progress Panel */}
          <div className="mt-2.5 p-2.5 rounded-xl bg-[#EFE1C6] border-2 border-[#2B1810]">
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-poster text-xs uppercase text-[#2B1810]">
                MISSIONS &amp; ACHIEVEMENTS ({state.dailyMissions.filter((m) => m.completed).length}/
                {state.dailyMissions.length})
              </span>
              <span className="font-ticket text-[10px] font-bold text-[#8F241E]">
                WALLET: {state.totalMetroCoins} TTT
              </span>
            </div>
            <div className="max-h-28 overflow-y-auto space-y-1.5 pr-1">
              {state.dailyMissions.map((m) => {
                const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
                return (
                  <div
                    key={m.id}
                    className={`p-1.5 rounded-lg border border-[#2B1810] ${
                      m.completed ? 'bg-[#F2B705]/35' : 'bg-[#F4EAD5]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="flex items-center gap-1 text-[#2B1810]">
                        {m.completed && <CheckCircle2 className="w-3.5 h-3.5 text-[#2E6F40]" />}
                        <span>{m.title}</span>
                      </span>
                      <span className="font-ticket text-[10px] text-[#8F241E]">
                        {m.progress}/{m.target} (+{m.rewardCoins} TTT)
                      </span>
                    </div>
                    <div className="mt-1 w-full h-1.5 rounded-full bg-[#2B1810]/15 overflow-hidden">
                      <div
                        className="h-full bg-[#2E6F40]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* LIVE TEAM SQUAD SYNC CARD (Shown when in a Squad so death NEVER desyncs teammates!) */}
          {activeTeam && (
            <div className="mt-3 p-2.5 rounded-xl bg-[#1A1615] border-2 border-[#00FF66] text-white space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-poster text-[#00FF66] uppercase flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" />
                  <span>{activeTeam.name} • LIVE SQUAD SYNC</span>
                </span>
                <span className="font-ticket font-bold text-amber-300">
                  TOTAL: {activeTeam.combinedRunScore.toLocaleString()}
                </span>
              </div>

              <div className="space-y-1 max-h-24 overflow-y-auto">
                {activeTeam.members.map((m) => (
                  <div
                    key={m.playerId}
                    className="flex items-center justify-between text-[10px] font-ticket bg-white/5 rounded-lg px-2 py-1"
                  >
                    <span className="flex items-center gap-1.5 min-w-0 truncate">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          m.isRunning && m.isAlive
                            ? 'bg-[#00FF66] animate-ping'
                            : 'bg-rose-400'
                        }`}
                      />
                      <span className="truncate font-bold">{m.playerName}</span>
                      <span className="text-[9px] text-slate-400">
                        {m.isRunning && m.isAlive ? 'RUNNING' : 'CAUGHT'}
                      </span>
                    </span>
                    <span className="text-amber-300 font-bold shrink-0">
                      {m.currentScore.toLocaleString()} • {m.distanceM}m
                    </span>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={handleRestartWithTransition}
                  className="py-2 px-3 rounded-xl bg-[#00FF66] hover:bg-[#1ed760] text-slate-950 font-poster text-xs flex items-center justify-center gap-1.5"
                >
                  <Zap className="w-3.5 h-3.5 fill-slate-950" />
                  <span>
                    {aliveTeammates.length > 0
                      ? 'REJOIN SQUAD LIVE'
                      : 'RUN SAME TRACK AGAIN'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={syncingSquadRestart}
                  onClick={() => void handleRestartWholeSquadTogether()}
                  className="py-2 px-3 rounded-xl bg-[#F2B705] hover:bg-[#E0A800] disabled:opacity-50 text-slate-950 font-poster text-xs flex items-center justify-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 fill-[#C83E2B]" />
                  <span>
                    {syncingSquadRestart ? 'SYNCING...' : 'RESTART SQUAD (3s)'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Blueprint Mustard-Gold Rounded Pill Buttons: "▶ RESTART" & "🏠 MAIN MENU" */}
          <div className="mt-3 space-y-2">
            {!activeTeam && (
              <button
                type="button"
                onClick={handleRestartWithTransition}
                className="w-full py-2.5 px-5 rounded-xl bg-[#F2B705] hover:bg-[#E0A800] border-[2.5px] border-[#2B1810] shadow-[3px_3px_0px_#2B1810] flex items-center justify-center gap-2.5 transition-transform active:translate-x-0.5 active:translate-y-0.5"
              >
                <Play className="w-5 h-5 fill-[#C83E2B] text-[#2B1810]" />
                <span className="font-poster text-xl text-[#2B1810] tracking-wide">RESTART</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => state.setScreen('home')}
              className="w-full py-2.5 px-5 rounded-xl bg-[#F2B705] hover:bg-[#E0A800] border-[2.5px] border-[#2B1810] shadow-[3px_3px_0px_#2B1810] flex items-center justify-center gap-2.5 transition-transform active:translate-x-0.5 active:translate-y-0.5"
            >
              <Home className="w-5 h-5 text-[#C83E2B]" />
              <span className="font-poster text-xl text-[#2B1810] tracking-wide">MAIN MENU</span>
            </button>
          </div>

          {/* Shareable Instagram Story Card & Leaderboard Row */}
          <div className="mt-2.5 pt-2 border-t-2 border-[#2B1810]/20">
            <div className="grid grid-cols-4 gap-1.5">
              <button
                type="button"
                onClick={handleDownloadStoryCard}
                className="py-1.5 px-2 rounded-lg bg-[#C83E2B] text-[#FFFDF7] border border-[#2B1810] font-ticket font-bold text-[10px] flex items-center justify-center gap-1"
              >
                <Download className="w-3.5 h-3.5" />
                <span>IG Card</span>
              </button>

              <button
                type="button"
                onClick={handleNativeShareStory}
                className="py-1.5 px-2 rounded-lg bg-[#145A64] text-[#F4EAD5] border border-[#2B1810] font-ticket font-bold text-[10px] flex items-center justify-center gap-1"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share</span>
              </button>

              <button
                type="button"
                onClick={handleCopyChallengeLink}
                className="py-1.5 px-2 rounded-lg bg-[#EFE1C6] text-[#2B1810] border border-[#2B1810] font-ticket font-bold text-[10px] flex items-center justify-center gap-1"
              >
                {copiedChallenge ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-green-700" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Challenge</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowStoryPreview(!showStoryPreview)}
                className="py-1.5 px-2 rounded-lg bg-[#EFE1C6] text-[#2B1810] border border-[#2B1810] font-ticket font-bold text-[10px] flex items-center justify-center gap-1"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#C83E2B]" />
                <span>{showStoryPreview ? 'Hide' : 'Preview'}</span>
              </button>
            </div>

            {showStoryPreview && scoreCardDataUrl && (
              <div className="mt-2 flex flex-col items-center">
                <img
                  src={scoreCardDataUrl}
                  alt="OutStation Run Shareable Score Card"
                  className="w-32 rounded-lg border-2 border-[#2B1810] shadow-md"
                />
                <button
                  type="button"
                  onClick={() => {
                    state.setScreen('home');
                    state.setActiveModal('leaderboard');
                  }}
                  className="mt-1 font-ticket text-[10px] font-bold text-[#8F241E] underline flex items-center gap-1"
                >
                  <Trophy className="w-3 h-3" />
                  <span>View All-India Fan Leaderboard</span>
                </button>
              </div>
            )}
          </div>

          {/* Bottom Blooming Pink Lotus & Floral Vine Footer */}
          <div className="mt-1.5 flex justify-center">
            <LotusCrownSVG className="w-40 h-10" />
          </div>
        </div>
      </div>
    </div>
  );
};
