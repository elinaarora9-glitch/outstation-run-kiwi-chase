import React, { useState } from 'react';
import {
  Play,
  Music,
  Trophy,
  Users,
  MessageCircle,
  Settings,
  ChevronLeft,
  ChevronRight,
  Map,
  X,
  Zap,
  Heart,
  Gauge,
} from 'lucide-react';
import { useGameStore, getActiveMember, getActiveTrack } from '../../state/gameStore';
import { MEMBERS_CONFIG, BandMemberConfig } from '../../config/members';
import { STATION_ZONES } from '../../config/themes';
import { sfx } from '../../services/soundEffects';
import {
  LotusCrownSVG,
  GoldenTTTCoinIcon,
  PowerUpBadgeIcon,
  EnvironmentIllustrationSVG,
} from './LotusPosterFrame';

/**
 * 5-Segment Stat Bar Pill matching the bottom of each character card in the PASSENGER RUN reference sheet
 * (SPEED / AGILITY / STAMINA)
 */
export const StatBarRow: React.FC<{
  label: 'SPEED' | 'AGILITY' | 'STAMINA';
  value: number;
  compact?: boolean;
}> = ({ label, value, compact = false }) => (
  <div
    className={`flex items-center justify-between gap-1.5 rounded-full bg-[#3A2618]/90 border border-[#F4EAD5]/60 ${
      compact ? 'px-2 py-0.5' : 'px-2.5 py-1'
    }`}
  >
    <div className="flex items-center gap-1">
      {label === 'SPEED' && <Gauge className="w-3 h-3 text-[#F4EAD5]" />}
      {label === 'AGILITY' && <Zap className="w-3 h-3 text-[#F2B705]" />}
      {label === 'STAMINA' && <Heart className="w-3 h-3 text-[#F4EAD5]" />}
      <span
        className={`font-poster italic tracking-wider text-[#F4EAD5] leading-none ${
          compact ? 'text-[9px]' : 'text-[10px]'
        }`}
      >
        {label}
      </span>
    </div>
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((bar) => (
        <span
          key={bar}
          className={`${
            compact ? 'w-2 h-2.5' : 'w-2.5 h-3'
          } rounded-[2px] skew-x-[-10deg] border border-[#2B1810] ${
            bar <= value ? 'bg-[#F59E0B]' : 'bg-[#2B1810]/60'
          }`}
        />
      ))}
    </div>
  </div>
);

/**
 * Character Card Component matching the uploaded PASSENGER RUN 5-card roster image
 */
export const PassengerRunCharacterCard: React.FC<{
  member: BandMemberConfig;
  isSelected: boolean;
  onSelect: () => void;
  compact?: boolean;
}> = ({ member, isSelected, onSelect, compact = false }) => {
  return (
    <button
      type="button"
      onClick={onSelect}
      style={{ backgroundColor: member.cardBgColor }}
      className={`group relative rounded-2xl border-[2.5px] transition-all flex flex-col justify-between overflow-hidden text-left ${
        compact ? 'p-1.5 w-[132px] sm:w-auto shrink-0' : 'p-2.5 w-full'
      } ${
        isSelected
          ? 'border-[#F2B705] ring-2 ring-[#F2B705] shadow-[0_6px_18px_rgba(0,0,0,0.65)] -translate-y-1'
          : 'border-[#F4EAD5]/75 opacity-90 hover:opacity-100 hover:-translate-y-0.5'
      }`}
    >
      {/* Card Header: Slanted Cream Typography ("SHAYAN", "HEMAANG", "BHUVAN", "MASHAAL", "KURIEN") */}
      <div className="w-full flex items-center justify-between px-1 pb-1">
        <span
          className={`font-poster italic uppercase text-[#FFF6E5] tracking-wide leading-none block ${
            compact ? 'text-sm sm:text-base' : 'text-xl'
          }`}
          style={{
            textShadow: '2px 2px 0 #1A1615',
            transform: 'rotate(-4deg)',
          }}
        >
          {member.name}
        </span>
        <span className="text-xs">
          {member.cardEmblem === 'crown'
            ? '👑'
            : member.cardEmblem === 'vinyl'
            ? '💿'
            : member.cardEmblem === 'flame'
            ? '🔥'
            : '✦'}
        </span>
      </div>

      {/* Illustrated Portrait from Reference Sheet */}
      <div
        className={`w-full rounded-xl border-2 border-[#2B1810] overflow-hidden bg-[#1A1615] relative ${
          compact ? 'h-20 sm:h-24' : 'h-44'
        }`}
      >
        <img
          src={member.portraitUrl}
          alt={member.fullName}
          className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
        />
        {isSelected && (
          <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-[#F2B705] text-[#1A1615] font-ticket font-bold text-[8px] border border-[#1A1615]">
            ACTIVE
          </span>
        )}
      </div>

      {/* Bottom 3 Stat Bars: SPEED, AGILITY, STAMINA */}
      <div className="w-full mt-1.5 space-y-1">
        <StatBarRow label="SPEED" value={member.stats.speed} compact={compact} />
        <StatBarRow label="AGILITY" value={member.stats.agility} compact={compact} />
        <StatBarRow label="STAMINA" value={member.stats.stamina} compact={compact} />
      </div>
    </button>
  );
};

/**
 * Full-Screen Moving 3D World Home Screen with Winged "PASSENGER RUN" Emblem & 5 Reference Character Cards
 * Works seamlessly on both Mobile Phones (360px+) and Desktop screens!
 */
export const HomeScreen: React.FC = () => {
  const state = useGameStore();
  const activeMember = getActiveMember(state);
  const activeTrack = getActiveTrack(state);
  const currentZone =
    STATION_ZONES.find((z) => z.id === state.currentZoneId) || STATION_ZONES[0];

  const [showBlueprintModal, setShowBlueprintModal] = useState(false);

  const handlePrevSinger = () => {
    sfx.playLaneSwitch();
    state.selectStartingMember(state.activeMemberIndex - 1);
  };

  const handleNextSinger = () => {
    sfx.playLaneSwitch();
    state.selectStartingMember(state.activeMemberIndex + 1);
  };

  const formattedBestScore = String(Math.max(0, Math.floor(state.bestScore))).padStart(6, '0');

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between p-2 sm:p-3.5 pointer-events-none select-none overflow-hidden">
      {/* Subtle Vintage Indian Poster Outer Frame Border */}
      <div className="fixed inset-0 border-[4px] sm:border-[6px] border-[#8F241E] pointer-events-none z-0 shadow-[inset_0_0_0_2px_#2B1810]" />

      {/* ================= TOP BAR: WINGED "PASSENGER RUN" LOGO & QUICK ACTIONS ================= */}
      <div className="relative z-10 w-full max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-1.5 pointer-events-auto">
        {/* Left: Golden Winged "PASSENGER RUN" Emblem Plaque */}
        <div className="flex items-center gap-2 rounded-2xl bg-[#2B1810]/95 border-2 border-[#F2B705] px-3 py-1.5 shadow-[3px_3px_0px_#1A1615]">
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="text-[#F2B705] text-xs">🪽</span>
              <h1
                className="font-poster italic text-lg sm:text-2xl text-[#FCE38A] tracking-wider leading-none uppercase"
                style={{ textShadow: '2px 2px 0 #9E2A2B' }}
              >
                OUTSTATION RUN
              </h1>
              <span className="text-[#F2B705] text-xs">🪽</span>
            </div>
            <span className="font-ticket text-[9px] font-bold text-[#F4EAD5]/90 leading-tight mt-0.5">
              🚂 {currentZone.blueprintTag}: {currentZone.stationBoardHindi}
            </span>
            <div className="mt-1 inline-flex items-center gap-1 self-start px-2 py-0.5 rounded-md bg-[#F2B705] border border-[#1A1615] shadow-[1.5px_1.5px_0px_#1A1615]">
              <span className="font-poster text-[11px] sm:text-xs font-bold text-[#8F241E] tracking-wider uppercase leading-none">
                ★ MADE BY ELINA ARORA
              </span>
            </div>
          </div>
        </div>

        {/* Right: Quick Action Buttons & Best Score / TTT Coins */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowBlueprintModal(true)}
            className="px-2.5 py-1.5 rounded-xl bg-[#F2B705] hover:bg-[#E0A800] border-2 border-[#2B1810] shadow-[2px_2px_0px_#2B1810] font-poster text-[11px] sm:text-xs text-[#2B1810] flex items-center gap-1"
          >
            <Map className="w-3.5 h-3.5 text-[#8F241E]" />
            <span>7 ZONES</span>
          </button>

          <button
            type="button"
            onClick={() => state.setActiveModal('characters')}
            className="px-2.5 py-1.5 rounded-xl bg-[#F4EAD5] hover:bg-[#EFE1C6] border-2 border-[#2B1810] shadow-[2px_2px_0px_#2B1810] font-poster text-[11px] sm:text-xs text-[#2B1810] flex items-center gap-1"
          >
            <Users className="w-3.5 h-3.5 text-[#C83E2B]" />
            <span>CARDS</span>
          </button>

          <button
            type="button"
            onClick={() => state.setActiveModal('team')}
            className={`px-2.5 py-1.5 rounded-xl border-2 border-[#2B1810] shadow-[2px_2px_0px_#2B1810] font-ticket text-[11px] font-bold flex items-center gap-1 ${
              state.activeTeam
                ? 'bg-[#00FF66] text-[#2B1810]'
                : 'bg-[#F2B705] hover:bg-[#E0A800] text-[#2B1810]'
            }`}
            title="Play Together as a Team Squad (Co-Op)"
          >
            <Users className="w-3.5 h-3.5" />
            <span>
              {state.activeTeam
                ? `TEAM (${state.activeTeam.memberCount}/5)`
                : 'TEAM'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => state.toggleChatDrawer()}
            className="relative px-2.5 py-1.5 rounded-xl bg-[#F4EAD5] hover:bg-[#EFE1C6] text-[#2B1810] border-2 border-[#2B1810] shadow-[2px_2px_0px_#2B1810] font-ticket text-[11px] font-bold flex items-center gap-1"
            title="Live Station & Team Chat"
          >
            <MessageCircle className="w-3.5 h-3.5 text-[#145A64]" />
            <span className="hidden sm:inline">CHAT</span>
            {state.unreadChatCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#C83E2B] text-white text-[9px] font-black flex items-center justify-center border border-[#2B1810]">
                {state.unreadChatCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => state.toggleMiniSpotify()}
            className="px-2.5 py-1.5 rounded-xl bg-[#145A64] text-[#F4EAD5] border-2 border-[#2B1810] shadow-[2px_2px_0px_#2B1810] font-ticket text-[11px] font-bold flex items-center gap-1"
          >
            <Music className="w-3.5 h-3.5 text-[#F2B705]" />
            <span className="max-w-[75px] sm:max-w-[100px] truncate">{activeTrack.title}</span>
          </button>

          <button
            type="button"
            onClick={() => state.setActiveModal('leaderboard')}
            className="p-1.5 sm:p-2 rounded-xl bg-[#F4EAD5] hover:bg-[#EFE1C6] border-2 border-[#2B1810] shadow-[2px_2px_0px_#2B1810]"
            title="Leaderboard"
          >
            <Trophy className="w-4 h-4 text-[#C83E2B]" />
          </button>

          <button
            type="button"
            onClick={() => state.setActiveModal('settings')}
            className="p-1.5 sm:p-2 rounded-xl bg-[#F4EAD5] hover:bg-[#EFE1C6] border-2 border-[#2B1810] shadow-[2px_2px_0px_#2B1810]"
            title="Settings"
          >
            <Settings className="w-4 h-4 text-[#2B1810]" />
          </button>

          <div className="flex items-center gap-1">
            <div className="hidden sm:block px-2.5 py-1 rounded-xl bg-[#2B1810]/95 border-2 border-[#F4EAD5]/85 font-ticket font-bold text-xs text-[#FFFDF7]">
              HI: {formattedBestScore}
            </div>
            <div className="px-2 py-1 rounded-xl bg-[#2B1810]/95 border-2 border-[#F4EAD5]/85 flex items-center gap-1">
              <span className="font-ticket font-bold text-xs text-[#FFFDF7]">
                {state.totalMetroCoins}
              </span>
              <GoldenTTTCoinIcon className="w-4 h-4" />
            </div>
          </div>
        </div>
      </div>

      {/* ================= CENTER STAGE: OPEN TO THE LIVE 3D RUNNER & MOVING RAILWAY WORLD ================= */}
      <div className="relative z-10 w-full max-w-6xl mx-auto my-auto flex items-center justify-between px-1">
        <button
          type="button"
          onClick={handlePrevSinger}
          className="pointer-events-auto w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#F2B705] hover:bg-[#E0A800] border-2 border-[#2B1810] shadow-[3px_3px_0px_#2B1810] flex items-center justify-center"
          aria-label="Previous Character"
        >
          <ChevronLeft className="w-6 h-6 text-[#2B1810] stroke-[3]" />
        </button>

        <div className="flex-1" />

        <button
          type="button"
          onClick={handleNextSinger}
          className="pointer-events-auto w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#F2B705] hover:bg-[#E0A800] border-2 border-[#2B1810] shadow-[3px_3px_0px_#2B1810] flex items-center justify-center"
          aria-label="Next Character"
        >
          <ChevronRight className="w-6 h-6 text-[#2B1810] stroke-[3]" />
        </button>
      </div>

      {/* ================= BOTTOM DOCK: 5 PASSENGER RUN CHARACTER CARDS (WITH SPEED/AGILITY/STAMINA) & START CTA ================= */}
      <div className="relative z-10 w-full max-w-6xl mx-auto space-y-2 pointer-events-auto">
        {/* 5 Character Cards Strip (Scrollable on small mobile screens, 5-column grid on tablet/desktop) */}
        <div className="flex sm:grid sm:grid-cols-5 gap-2 overflow-x-auto no-scrollbar pb-1 pt-1 px-1">
          {MEMBERS_CONFIG.map((member, idx) => (
            <PassengerRunCharacterCard
              key={member.id}
              member={member}
              isSelected={idx === state.activeMemberIndex}
              onSelect={() => {
                sfx.playLaneSwitch();
                state.selectStartingMember(idx);
              }}
              compact={true}
            />
          ))}
        </div>

        {/* Bottom Launch Bar: Environment Quick Switcher + Primary START RUN CTA */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F4EAD5]/95 p-2 rounded-2xl border-2 border-[#2B1810] shadow-[4px_4px_0px_#2B1810]">
          {/* 7 Environments Horizontal Pill Selector */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full sm:flex-1 sm:min-w-0 py-0.5">
            {STATION_ZONES.map((zone) => {
              const isSelected = state.currentZoneId === zone.id;
              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => {
                    sfx.playLaneSwitch();
                    state.setCurrentZone(zone.id);
                  }}
                  className={`px-2 py-1 rounded-lg font-ticket text-[10px] font-bold shrink-0 transition-all border ${
                    isSelected
                      ? 'bg-[#F2B705] text-[#2B1810] border-[#2B1810] shadow-[2px_2px_0px_#2B1810]'
                      : 'bg-[#EFE1C6] text-[#2B1810]/80 border-[#2B1810]/30 hover:border-[#2B1810]'
                  }`}
                >
                  {zone.blueprintTag}
                </button>
              );
            })}
          </div>

          {/* Primary Vintage Poster START RUN Button */}
          <button
            type="button"
            onClick={() => state.startGame()}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#C83E2B] hover:bg-[#B23220] text-[#FFFDF7] border-[2.5px] border-[#2B1810] shadow-[3px_3px_0px_#2B1810] flex items-center justify-center gap-2.5 transition-transform active:translate-x-0.5 active:translate-y-0.5"
          >
            <Play className="w-5 h-5 fill-[#F2B705] text-[#F2B705]" />
            <div className="text-left">
              <span className="font-poster text-lg sm:text-xl tracking-wide block leading-none">
                RUN AS {activeMember.name.toUpperCase()}
              </span>
              <span className="font-ticket text-[9px] font-bold text-[#F2B705] block leading-none mt-0.5">
                TAP OR SWIPE • COLLECT TTT COINS
              </span>
            </div>
          </button>
        </div>

        {/* Unofficial Non-Commercial Notice */}
        <p className="text-center text-[9px] sm:text-[10px] leading-snug text-[#F4EAD5]/90 bg-[#1A1615]/75 backdrop-blur-sm px-2.5 py-1 rounded-lg border border-[#F4EAD5]/20">
          Unofficial, non-commercial project made by Elina Arora. Not affiliated with or endorsed by
          OutStation, Visva Records, Republic Records, or UMG. All trademarks &amp; media belong to
          their respective owners.
        </p>
      </div>

      {/* ================= 7 ZONES & POWER-UPS BLUEPRINT MODAL ================= */}
      {showBlueprintModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#1A1615]/80 backdrop-blur-sm pointer-events-auto overflow-y-auto">
          <div className="w-full max-w-5xl rounded-2xl bg-[#9E2A2B] border-[3px] border-[#2B1810] p-3 shadow-[6px_6px_0px_#1A1615] max-h-[92vh] overflow-y-auto">
            <div className="rounded-xl bg-[#F4EAD5] border-[2.5px] border-[#2B1810] p-4 space-y-4">
              <div className="flex items-center justify-between border-b-2 border-[#2B1810]/20 pb-2">
                <div className="flex items-center gap-3">
                  <LotusCrownSVG className="w-24 h-7" compact />
                  <div>
                    <h2 className="font-poster text-xl sm:text-2xl text-[#2B1810] leading-none">
                      OUTSTATION RUN — 7 INDIAN RAILWAY ZONES &amp; POWER-UPS
                    </h2>
                    <p className="font-ticket text-xs font-bold text-[#8F241E]">
                      Click any of the 7 procedural Indian Railway environments below to preview it live
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBlueprintModal(false)}
                  className="p-2 rounded-xl bg-[#C83E2B] text-[#FFFDF7] border-2 border-[#2B1810]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                {STATION_ZONES.map((zone) => {
                  const isSelected = state.currentZoneId === zone.id;
                  return (
                    <button
                      key={zone.id}
                      type="button"
                      onClick={() => {
                        sfx.playLaneSwitch();
                        state.setCurrentZone(zone.id);
                        setShowBlueprintModal(false);
                      }}
                      className={`text-center flex flex-col items-center rounded-xl p-1.5 transition-all border-2 ${
                        isSelected
                          ? 'bg-[#F2B705]/45 border-[#C83E2B] shadow-[2px_2px_0px_#C83E2B]'
                          : 'bg-[#EFE1C6] border-[#2B1810]/40 hover:border-[#2B1810]'
                      }`}
                    >
                      <div className="w-full h-16 rounded border border-[#2B1810] overflow-hidden">
                        <EnvironmentIllustrationSVG zoneId={zone.id} className="w-full h-full" />
                      </div>
                      <span className="mt-1 font-poster text-[11px] text-[#2B1810] leading-none uppercase">
                        {zone.blueprintTag}
                      </span>
                      <span className="font-ticket text-[9px] font-bold text-[#8F241E] mt-0.5">
                        {zone.stationBoardHindi}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="p-3 rounded-xl bg-[#EFE1C6] border-2 border-[#2B1810]">
                <h3 className="font-poster text-sm text-[#2B1810] uppercase mb-2">
                  4 TRACK POWER-UPS (NO CHARACTER SUPERPOWERS)
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                  {[
                    { kind: 'magnet' as const, title: 'TTT MAGNET', sub: 'Attracts TTT Coins (10s)' },
                    { kind: 'speed' as const, title: 'SPEED BOOST', sub: 'Turbo Sprint (7s)' },
                    { kind: 'shield' as const, title: 'SHIELD', sub: '1-Hit Protection (12s)' },
                    { kind: 'multiplier' as const, title: 'MULTIPLIER', sub: '×2 Distance Score (15s)' },
                  ].map((pw) => (
                    <div
                      key={pw.kind}
                      className="p-2 rounded-lg bg-[#F4EAD5] border border-[#2B1810] flex flex-col items-center"
                    >
                      <PowerUpBadgeIcon kind={pw.kind} className="w-9 h-9" />
                      <span className="mt-1 font-poster text-xs text-[#2B1810] leading-none">
                        {pw.title}
                      </span>
                      <span className="font-ticket text-[9px] font-bold text-[#8F241E]">
                        {pw.sub}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
