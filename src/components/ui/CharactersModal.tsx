import React, { useState } from 'react';
import { X, Check, MapPin } from 'lucide-react';
import { MEMBERS_CONFIG } from '../../config/members';
import { useGameStore } from '../../state/gameStore';
import { AnimatedMemberPuppet } from './AnimatedMemberPuppet';
import { StatBarRow } from './HomeScreen';

export const CharactersModal: React.FC = () => {
  const activeModal = useGameStore((s) => s.activeModal);
  const activeMemberIndex = useGameStore((s) => s.activeMemberIndex);
  const selectStartingMember = useGameStore((s) => s.selectStartingMember);
  const setActiveModal = useGameStore((s) => s.setActiveModal);

  const [viewMode, setViewMode] = useState<'card' | 'animated'>('card');

  if (activeModal !== 'characters') return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 bg-[#1A1615]/85 backdrop-blur-sm select-none">
      <div className="w-full max-w-6xl rounded-2xl vintage-poster-card p-3.5 sm:p-5 max-h-[92vh] overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-[#1A1615]">
          <div>
            <span className="font-ticket text-[10px] sm:text-xs font-bold uppercase tracking-widest px-2 py-0.5 bg-[#9E2A2B] text-[#FFFDF7]">
              OUTSTATION RUN • CHARACTER ROSTER
            </span>
            <h2 className="font-poster text-xl sm:text-3xl text-[#1A1615] mt-1">
              Shayan • Hemaang • Bhuvan • Mashaal • Kurien
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center bg-[#EFE1C6] p-1 rounded-lg border-2 border-[#1A1615]">
              <button
                type="button"
                onClick={() => setViewMode('card')}
                className={`px-3 py-1 rounded font-ticket text-xs font-bold ${
                  viewMode === 'card'
                    ? 'bg-[#9E2A2B] text-[#FFFDF7]'
                    : 'text-[#1A1615]'
                }`}
              >
                POSTER CARDS
              </button>
              <button
                type="button"
                onClick={() => setViewMode('animated')}
                className={`px-3 py-1 rounded font-ticket text-xs font-bold ${
                  viewMode === 'animated'
                    ? 'bg-[#145A64] text-[#F4EAD5]'
                    : 'text-[#1A1615]'
                }`}
              >
                LIVE ANIMATION
              </button>
            </div>

            <button
              type="button"
              onClick={() => setActiveModal('none')}
              className="vintage-btn-red p-2 rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {MEMBERS_CONFIG.map((member, idx) => {
            const isSelected = idx === activeMemberIndex;
            return (
              <div
                key={member.id}
                style={{ backgroundColor: member.cardBgColor }}
                className={`p-3 rounded-2xl flex flex-col justify-between border-[3px] text-[#FFF6E5] transition-all ${
                  isSelected
                    ? 'border-[#F2B705] ring-2 ring-[#F2B705] shadow-[0_8px_24px_rgba(0,0,0,0.5)]'
                    : 'border-[#2B1810] shadow-[4px_4px_0px_#1A1615]'
                }`}
              >
                <div>
                  {/* Slanted Character Header */}
                  <div className="flex items-center justify-between pb-1.5 px-1">
                    <h3
                      className="font-poster italic text-2xl uppercase tracking-wide text-[#FFF6E5] leading-none"
                      style={{
                        textShadow: '2px 2px 0 #1A1615',
                        transform: 'rotate(-3deg)',
                      }}
                    >
                      {member.name}
                    </h3>
                    <span className="text-base">
                      {member.cardEmblem === 'crown'
                        ? '👑'
                        : member.cardEmblem === 'vinyl'
                        ? '💿'
                        : member.cardEmblem === 'flame'
                        ? '🔥'
                        : '✦'}
                    </span>
                  </div>

                  {viewMode === 'card' ? (
                    <div className="w-full h-52 rounded-xl border-2 border-[#2B1810] overflow-hidden relative bg-[#1A1615]">
                      <img
                        src={member.portraitUrl}
                        alt={member.fullName}
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                  ) : (
                    <div className="w-full h-52 rounded-xl border-2 border-[#2B1810] bg-[#F4EAD5]/15 flex items-center justify-center relative overflow-hidden">
                      <AnimatedMemberPuppet
                        member={member}
                        action="sprint"
                        size="md"
                        interactive={false}
                      />
                    </div>
                  )}

                  <div className="mt-2">
                    <p className="font-ticket text-[11px] font-bold text-[#F2B705] flex items-center gap-1">
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span className="truncate">{member.hometown}</span>
                    </p>
                    <p className="text-[11px] text-[#F4EAD5]/90 mt-0.5 leading-snug">
                      {member.outfitDescription}
                    </p>
                  </div>

                  {/* Speed, Agility, Stamina Stat Bars */}
                  <div className="mt-2.5 space-y-1.5">
                    <StatBarRow label="SPEED" value={member.stats.speed} />
                    <StatBarRow label="AGILITY" value={member.stats.agility} />
                    <StatBarRow label="STAMINA" value={member.stats.stamina} />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    selectStartingMember(idx);
                    setActiveModal('none');
                  }}
                  className={`mt-3 w-full py-2 rounded-xl font-poster text-sm tracking-wide flex items-center justify-center gap-1.5 border-2 border-[#1A1615] ${
                    isSelected
                      ? 'bg-[#F2B705] text-[#1A1615]'
                      : 'bg-[#F4EAD5] text-[#1A1615] hover:bg-[#F2B705]'
                  }`}
                >
                  {isSelected ? (
                    <>
                      <Check className="w-4 h-4 stroke-[3]" />
                      <span>SELECTED</span>
                    </>
                  ) : (
                    <span>RUN AS {member.name.toUpperCase()}</span>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
