import React from 'react';
import {
  Music,
  SkipForward,
  Camera,
  MessageCircle,
  Users,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';
import {
  useGameStore,
  getActiveMember,
  getActiveTrack,
  INITIAL_RUN_SPEED,
} from '../../state/gameStore';
import { GoldenTTTCoinIcon, PowerUpBadgeIcon } from './LotusPosterFrame';

/**
 * Mobile & Desktop Responsive In-Game HUD for OUTSTATION RUN
 * - TOP LEFT: Pause button (||) + compact Runner & Kiwi chase indicator
 * - TOP CENTRE: Current Score (6-digit), Highest Score, and Active Score Multiplier (×1 / ×2)
 * - TOP RIGHT: TTT Coin Counter (with embossed TTT coin icon)
 * - BOTTOM: Active Power-Up Indicators & Remaining Duration bars + 6-segment Power-Up Meter + Touch D-Pad
 */
export const GameHUD: React.FC = () => {
  const activeMemberIndex = useGameStore((s) => s.activeMemberIndex);
  const currentTrackIndex = useGameStore((s) => s.currentTrackIndex);
  const displayScore = useGameStore((s) => Math.floor(s.score));
  const displayBest = useGameStore((s) => Math.floor(s.bestScore));
  const displayDist = useGameStore((s) => Math.floor(s.distanceM));
  const notesCollected = useGameStore((s) => s.notesCollected);
  const multiplier = useGameStore((s) => s.multiplier);
  const speedTenths = useGameStore((s) => Math.round((s.speed / INITIAL_RUN_SPEED) * 10));
  const stumbles = useGameStore((s) => s.stumbles);
  const hitFlashActive = useGameStore((s) => s.hitFlashTimer > 0.05);

  const magnetSec = useGameStore((s) => Math.ceil(s.activePowerUps.headphones_magnet));
  const speedBoostSec = useGameStore((s) => Math.ceil(s.activePowerUps.chai_speed));
  const shieldSec = useGameStore((s) => Math.ceil(s.activePowerUps.shield_powerup));
  const multiplierSec = useGameStore((s) => Math.ceil(s.activePowerUps.pick_multiplier));
  const trolleySec = useGameStore((s) => Math.ceil(s.trolleyActiveSec));
  const activeTeam = useGameStore((s) => s.activeTeam);
  const teamMultiplier = useGameStore((s) => s.teamMultiplier);
  const unreadChatCount = useGameStore((s) => s.unreadChatCount);

  const state = useGameStore.getState();
  const activeMember = getActiveMember({ activeMemberIndex });
  const activeTrack = getActiveTrack({ currentTrackIndex });

  const speedMultiplier = (speedTenths / 10).toFixed(1);
  const isKiwiChasing = stumbles >= 1;
  const formattedScore = String(Math.max(0, displayScore)).padStart(6, '0');
  const formattedBest = String(Math.max(0, displayBest)).padStart(6, '0');

  const activeIndicators: Array<{
    key: string;
    label: string;
    remainingSec: number;
    maxSec: number;
    iconKind: 'magnet' | 'speed' | 'shield' | 'multiplier';
    badgeColor: string;
  }> = [];

  if (magnetSec > 0) {
    activeIndicators.push({
      key: 'magnet',
      label: 'TTT MAGNET',
      remainingSec: magnetSec,
      maxSec: 10,
      iconKind: 'magnet',
      badgeColor: '#C83E2B',
    });
  }
  if (speedBoostSec > 0) {
    activeIndicators.push({
      key: 'speed',
      label: 'SPEED BOOST',
      remainingSec: speedBoostSec,
      maxSec: 7,
      iconKind: 'speed',
      badgeColor: '#E85D2A',
    });
  }
  if (shieldSec > 0) {
    activeIndicators.push({
      key: 'shield',
      label: 'SHIELD',
      remainingSec: shieldSec,
      maxSec: 12,
      iconKind: 'shield',
      badgeColor: '#2563EB',
    });
  }
  if (multiplierSec > 0) {
    activeIndicators.push({
      key: 'multiplier',
      label: 'x2 MULTIPLIER',
      remainingSec: multiplierSec,
      maxSec: 15,
      iconKind: 'multiplier',
      badgeColor: '#D97706',
    });
  }
  if (trolleySec > 0) {
    activeIndicators.push({
      key: 'trolley',
      label: 'RAIL TROLLEY',
      remainingSec: trolleySec,
      maxSec: 12,
      iconKind: 'speed',
      badgeColor: '#2E6F40',
    });
  }

  const maxActiveSec = Math.max(
    speedBoostSec,
    magnetSec,
    shieldSec,
    multiplierSec,
    trolleySec
  );
  const litSegments =
    maxActiveSec > 0
      ? Math.max(1, Math.min(6, Math.ceil((maxActiveSec / 12) * 6)))
      : 0;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-2 sm:p-4 select-none">
      {/* Outer Vintage Indian Poster Frame Border */}
      <div className="fixed inset-0 border-[4px] sm:border-[6px] border-[#8F241E] pointer-events-none z-0 shadow-[inset_0_0_0_2px_#2B1810]" />

      {/* Red Damage Vignette Flash when hitting an obstacle */}
      {hitFlashActive && (
        <div className="fixed inset-0 pointer-events-none z-10 border-[12px] border-[#C83E2B] bg-[#C83E2B]/25 transition-opacity" />
      )}

      {/* ================= TOP HUD BAR ================= */}
      <div className="relative z-10 w-full max-w-7xl mx-auto flex items-start justify-between gap-1.5">
        {/* TOP LEFT: Pause Button (||) + Compact Runner Status + Persistent Creator Plaque */}
        <div className="pointer-events-auto flex flex-col items-start gap-1">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                state.pauseGame();
              }}
              className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-[#C83E2B] hover:bg-[#B23220] border-[2.5px] border-[#F4EAD5] shadow-[3px_3px_0px_#2B1810] flex items-center justify-center gap-1.5 transition-transform active:translate-x-0.5 active:translate-y-0.5"
              aria-label="Pause Game"
            >
              <span className="w-1.5 h-4 sm:h-5 bg-[#F4EAD5] rounded-sm" />
              <span className="w-1.5 h-4 sm:h-5 bg-[#F4EAD5] rounded-sm" />
            </button>

            <div className="hidden md:flex rounded-2xl bg-[#F4EAD5]/95 border-2 border-[#2B1810] shadow-[3px_3px_0px_#2B1810] px-2.5 py-1.5 items-center gap-2">
              <img
                src={activeMember.portraitUrl}
                alt={activeMember.fullName}
                className="w-8 h-8 rounded-lg object-cover object-top border border-[#2B1810]"
              />
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-poster text-xs sm:text-sm text-[#2B1810] leading-none">
                    {activeMember.name}
                  </span>
                  <span
                    className={`font-ticket px-1.5 py-0.5 rounded text-[9px] font-bold uppercase border border-[#2B1810] ${
                      isKiwiChasing
                        ? 'bg-[#C83E2B] text-[#FFFDF7] animate-pulse'
                        : 'bg-[#145A64] text-[#F4EAD5]'
                    }`}
                  >
                    {isKiwiChasing ? '🐾 KIWI AT HEELS' : '🐾 CLEAR'}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 font-ticket text-[9px] font-bold text-[#2B1810]">
                  <span>{speedMultiplier}x SPD</span>
                  <span>•</span>
                  <span>{displayDist}m</span>
                </div>
              </div>
            </div>
          </div>

          {/* Continuous Title & Creator Graphic Stamp Throughout Gameplay */}
          <div className="pointer-events-none px-2.5 py-1 rounded-xl bg-[#2B1810]/95 border-2 border-[#F2B705] shadow-[2px_2px_0px_#1A1615] flex flex-col">
            <span
              className="font-poster italic text-xs sm:text-sm text-[#FCE38A] tracking-wider uppercase leading-none"
              style={{ textShadow: '1px 1px 0 #9E2A2B' }}
            >
              🪽 OUTSTATION RUN
            </span>
            <span className="font-poster text-[10px] sm:text-xs font-bold text-[#F2B705] tracking-wider uppercase leading-tight mt-0.5">
              ★ MADE BY ELINA ARORA
            </span>
          </div>
        </div>

        {/* TOP CENTRE: Current Score, Active Score Multiplier & Highest Score */}
        <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
          <div
            className={`px-2.5 sm:px-3 py-1.5 rounded-2xl border-2 border-[#F4EAD5]/85 shadow-[3px_3px_0px_#1A1615] font-poster text-base sm:text-xl leading-none ${
              multiplier > 1
                ? 'bg-[#C83E2B] text-[#F2B705] animate-pulse'
                : 'bg-[#2B1810]/95 text-[#F2B705]'
            }`}
          >
            ×{multiplier}
          </div>

          <div className="px-3 sm:px-4 py-1 sm:py-1.5 rounded-2xl bg-[#2B1810]/95 border-2 border-[#F4EAD5]/85 shadow-[3px_3px_0px_#1A1615] text-center">
            <span className="font-ticket font-bold text-base sm:text-2xl text-[#FFFDF7] tracking-wider leading-none block">
              {formattedScore}
            </span>
            <span className="font-ticket text-[8px] sm:text-[9px] font-bold text-[#F2B705] tracking-widest block leading-none mt-0.5">
              HI: {formattedBest}
            </span>
          </div>
        </div>

        {/* TOP RIGHT: TTT Coin Counter & Camera Toggle */}
        <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
          <div className="px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-2xl bg-[#2B1810]/95 border-2 border-[#F4EAD5]/85 shadow-[3px_3px_0px_#1A1615] flex items-center gap-1.5 sm:gap-2">
            <div className="text-right">
              <span className="font-ticket font-bold text-sm sm:text-xl text-[#FFFDF7] leading-none block">
                {notesCollected}
              </span>
              <span className="font-ticket text-[7px] sm:text-[8px] font-bold text-[#F2B705] uppercase tracking-wider block leading-none">
                TTT
              </span>
            </div>
            <GoldenTTTCoinIcon className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              state.toggleChatDrawer(activeTeam ? 'team' : 'global');
            }}
            className="relative p-2 sm:p-2.5 rounded-xl bg-[#F4EAD5] hover:bg-[#EFE1C6] text-[#2B1810] border-2 border-[#2B1810] shadow-[2px_2px_0px_#2B1810]"
            title="Live In-Game Chat"
            aria-label="Live In-Game Chat"
          >
            <MessageCircle className="w-4 h-4 text-[#145A64]" />
            {unreadChatCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#C83E2B] text-white text-[9px] font-black flex items-center justify-center border border-[#2B1810]">
                {unreadChatCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              state.toggleMiniSpotify();
            }}
            className="flex md:hidden p-2 rounded-xl bg-[#145A64] text-[#F4EAD5] border-2 border-[#2B1810] shadow-[2px_2px_0px_#2B1810]"
            title="Toggle Spotify Player"
            aria-label="Toggle Spotify Player"
          >
            <Music className="w-4 h-4 text-[#F2B705]" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              useGameStore.getState().cycleCameraMode();
            }}
            className="hidden sm:flex p-2.5 rounded-xl bg-[#F2B705] hover:bg-[#E0A800] border-2 border-[#2B1810] shadow-[2px_2px_0px_#2B1810] text-[#2B1810]"
            title="Switch Camera Angle"
          >
            <Camera className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* LIVE TEAM SQUAD TELEMETRY STRIP (Only shown when running together in a Team Squad!) */}
      {activeTeam && (
        <div className="relative z-10 w-full max-w-7xl mx-auto mt-1.5 flex justify-start pointer-events-none">
          <div className="pointer-events-auto px-2.5 py-1.5 rounded-2xl bg-[#1A1615]/82 backdrop-blur-sm border-2 border-[#00FF66]/75 shadow-lg text-white max-w-[235px] sm:max-w-[270px]">
            <div className="flex items-center justify-between gap-2 text-[10px]">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  state.toggleChatDrawer('team');
                }}
                className="font-poster text-[#00FF66] uppercase tracking-wide flex items-center gap-1 truncate hover:underline"
                title="Open Team Chat"
              >
                <Users className="w-3 h-3 shrink-0" />
                <span className="truncate">{activeTeam.name}</span>
              </button>
              <span className="px-1.5 py-0.2 rounded bg-[#00FF66] text-slate-950 font-black shrink-0">
                ×{teamMultiplier.toFixed(2)}
              </span>
            </div>

            <div className="mt-1 space-y-0.5">
              {activeTeam.members.slice(0, 5).map((m) => (
                <div
                  key={m.playerId}
                  className="flex items-center justify-between gap-2 text-[10px] font-ticket"
                >
                  <span className="flex items-center gap-1 min-w-0 truncate">
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        m.isRunning ? 'bg-[#00FF66]' : m.isOnline ? 'bg-amber-400' : 'bg-slate-500'
                      }`}
                    />
                    <span className="truncate text-slate-100">{m.playerName}</span>
                  </span>
                  <span className="text-amber-300 font-bold shrink-0">
                    {m.currentScore.toLocaleString()} • {m.distanceM}m
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-1 pt-1 border-t border-white/15 flex items-center justify-between text-[9px] font-ticket text-emerald-300">
              <span>SQUAD TOTAL</span>
              <strong className="text-[#00FF66]">
                {activeTeam.combinedRunScore.toLocaleString()} pts
              </strong>
            </div>
          </div>
        </div>
      )}

      {/* CENTER OF SCREEN IS 100% OPEN (No floating zone banner blocking the tracks or schedule board) */}
      <div className="my-auto" />

      {/* ================= BOTTOM HUD BAR: POWER-UP METER & MOBILE/DESKTOP CONTROLS ================= */}
      <div className="relative z-10 w-full max-w-7xl mx-auto flex flex-col gap-1.5">
        {activeIndicators.length > 0 && (
          <div className="mx-auto flex flex-wrap items-center justify-center gap-1.5 pointer-events-none">
            {activeIndicators.map((ind) => {
              const pct = Math.max(0, Math.min(100, (ind.remainingSec / ind.maxSec) * 100));
              return (
                <div
                  key={ind.key}
                  className="px-2.5 py-1 rounded-2xl bg-[#F4EAD5]/95 border-2 border-[#2B1810] shadow-[3px_3px_0px_#2B1810] flex items-center gap-2 min-w-[145px]"
                >
                  <PowerUpBadgeIcon kind={ind.iconKind} className="w-6 h-6 shrink-0" />
                  <div className="flex-1">
                    <div className="flex items-center justify-between font-poster text-[11px] text-[#2B1810] leading-none">
                      <span>{ind.label}</span>
                      <span className="font-ticket font-bold text-[10px] text-[#8F241E]">
                        {ind.remainingSec}s
                      </span>
                    </div>
                    <div className="mt-1 w-full h-1.5 rounded-full bg-[#2B1810]/20 border border-[#2B1810] overflow-hidden">
                      <div
                        className="h-full transition-all"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: ind.badgeColor,
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex items-end justify-between gap-2">
          {/* Bottom-Left: Blueprint Winged-Sneaker 6-Segment Power-Up Meter */}
          <div className="pointer-events-none flex items-center">
            <div
              className={`w-11 h-11 sm:w-13 sm:h-13 rounded-full bg-[#F4EAD5] border-[2.5px] border-[#2B1810] shadow-[3px_3px_0px_#2B1810] flex items-center justify-center z-10 ${
                maxActiveSec > 0 ? 'ring-3 ring-[#F2B705]' : ''
              }`}
            >
              <PowerUpBadgeIcon
                kind={
                  magnetSec > 0
                    ? 'magnet'
                    : shieldSec > 0
                    ? 'shield'
                    : multiplierSec > 0
                    ? 'multiplier'
                    : 'speed'
                }
                className="w-8 h-8 sm:w-9 sm:h-9"
              />
            </div>
            <div className="-ml-2.5 pl-3.5 pr-2.5 py-1.5 rounded-r-full bg-[#2E6F40] border-[2.5px] border-[#2B1810] shadow-[3px_3px_0px_#2B1810] flex flex-col">
              <div className="flex items-center gap-1">
                {[0, 1, 2, 3, 4, 5].map((seg) => (
                  <span
                    key={seg}
                    className={`w-2 h-3.5 sm:h-4 rounded-[2px] border border-[#2B1810] transition-colors ${
                      seg < litSegments ? 'bg-[#F2B705]' : 'bg-[#1B4326]'
                    }`}
                  />
                ))}
              </div>
              <span className="font-ticket text-[7px] sm:text-[8px] font-bold text-[#F4EAD5] uppercase tracking-wider mt-0.5 text-left">
                {maxActiveSec > 0 ? `POWER-UP (${maxActiveSec}s)` : 'GRAB POWER-UPS'}
              </span>
            </div>
          </div>

          {/* Bottom-Right: Touch D-Pad + OutStation Spotify Song Pill */}
          <div className="pointer-events-auto flex items-center gap-1.5">
            <div className="flex items-center gap-1 bg-[#F4EAD5]/95 p-1 rounded-xl border-2 border-[#2B1810] shadow-[3px_3px_0px_#2B1810]">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  state.triggerMoveLeft();
                }}
                className="px-2 py-1.5 rounded-lg bg-[#EFE1C6] hover:bg-[#F2B705] border border-[#2B1810] font-ticket font-bold text-xs text-[#2B1810] flex items-center"
                aria-label="Move Left"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  state.triggerJump();
                }}
                className="px-2 sm:px-2.5 py-1.5 rounded-lg bg-[#C83E2B] text-[#FFFDF7] border border-[#2B1810] font-poster text-xs flex items-center gap-0.5"
              >
                <ChevronUp className="w-4 h-4 stroke-[3]" />
                <span>JUMP</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  state.triggerSlide();
                }}
                className="px-2 sm:px-2.5 py-1.5 rounded-lg bg-[#145A64] text-[#F4EAD5] border border-[#2B1810] font-poster text-xs flex items-center gap-0.5"
              >
                <ChevronDown className="w-4 h-4 stroke-[3]" />
                <span>SLIDE</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  state.triggerMoveRight();
                }}
                className="px-2 py-1.5 rounded-lg bg-[#EFE1C6] hover:bg-[#F2B705] border border-[#2B1810] font-ticket font-bold text-xs text-[#2B1810] flex items-center"
                aria-label="Move Right"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="hidden md:flex items-center gap-1 px-2.5 py-2 rounded-xl bg-[#145A64] text-[#F4EAD5] border-2 border-[#2B1810] shadow-[3px_3px_0px_#2B1810] font-ticket text-xs font-bold">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  state.toggleMiniSpotify();
                }}
                className="flex items-center gap-1 hover:underline"
              >
                <Music className="w-3.5 h-3.5 text-[#F2B705]" />
                <span className="max-w-[85px] truncate">{activeTrack.title}</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  state.nextTrack();
                }}
                className="p-0.5 hover:text-[#F2B705]"
                title="Next OutStation Song"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
