import React, { useState } from 'react';
import { Play, Sparkles, Volume2, Disc3 } from 'lucide-react';
import { useGameStore } from '../../state/gameStore';
import { MEMBERS_CONFIG } from '../../config/members';
import { sfx } from '../../services/soundEffects';
import { MemberFaceAvatar } from './MemberFaceAvatar';

export const SplashScreen: React.FC = () => {
  const setScreen = useGameStore((s) => s.setScreen);
  const [kiwiEarTwitch, setKiwiEarTwitch] = useState(false);

  const handleEnterStation = () => {
    sfx.playKiwiMeow(false);
    setScreen('home');
  };

  const handlePokeKiwi = (e: React.MouseEvent) => {
    e.stopPropagation();
    setKiwiEarTwitch(true);
    sfx.playKiwiMeow(false);
    setTimeout(() => setKiwiEarTwitch(false), 500);
  };

  return (
    <div
      onClick={handleEnterStation}
      className="fixed inset-0 z-40 flex flex-col items-center justify-between p-4 sm:p-6 cyber-grid-bg bg-[#050711]/90 backdrop-blur-md cursor-pointer select-none overflow-y-auto"
    >
      {/* Top Indian Railways LED Destination Board Header */}
      <div className="mt-1 flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-slate-950 font-black text-[11px] sm:text-xs tracking-widest uppercase shadow-[0_0_25px_rgba(250,204,21,0.45)] border-2 border-slate-950">
        <span className="w-2 h-2 rounded-full bg-red-600 animate-ping" />
        <span>भारतीय रेल • TRAIN 0505 • YOU ARE NOW HEADING: OUTSTATION</span>
      </div>

      {/* Center Concert Stage Hero Card */}
      <div className="w-full max-w-xl my-auto py-3 flex flex-col items-center text-center z-10">
        {/* Real OutStation Band Photo Showcase Frame */}
        <div className="relative group mb-4">
          <div className="absolute -inset-1.5 rounded-3xl bg-gradient-to-r from-orange-500 via-pink-500 to-[#00FF66] opacity-75 blur-lg group-hover:opacity-100 transition-opacity" />
          <div className="relative w-64 sm:w-72 h-44 sm:h-48 rounded-3xl overflow-hidden border-2 border-white/30 shadow-2xl bg-slate-950">
            <img
              src="/portraits/band.jpg"
              alt="OutStation — Bhuvan, Hemang, Mashaal, Kurien & Shayan"
              className="w-full h-full object-cover object-top scale-105 group-hover:scale-110 transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent" />
            <div className="absolute bottom-2.5 inset-x-3 flex items-center justify-between">
              <span className="px-2.5 py-0.5 rounded-full bg-pink-600/90 text-white font-black text-[10px] tracking-wider uppercase">
                Visva Records • I-Pop
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-950/85 border border-[#00FF66] text-[#00FF66] font-extrabold text-[10px] flex items-center gap-1">
                <Disc3 className="w-3 h-3 animate-spin" />
                &ldquo;Tum Se&rdquo; #1 Viral
              </span>
            </div>
          </div>
        </div>

        {/* Neon Arcade Title */}
        <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/10 border border-white/20 text-amber-300 text-[10px] font-extrabold tracking-widest uppercase mb-2">
          <Sparkles className="w-3 h-3 text-amber-400" />
          <span>5-Member Relay Endless Runner</span>
        </div>

        <h1 className="font-display font-black text-4xl sm:text-6xl tracking-tight text-white drop-shadow-[0_4px_24px_rgba(255,30,142,0.8)] leading-none">
          OUTSTATION{' '}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-400 via-pink-500 to-cyan-400">
            RUN
          </span>
        </h1>

        <div className="mt-2 px-5 py-1 rounded-2xl bg-[#00FF66]/15 border-2 border-[#00FF66] shadow-[0_0_24px_rgba(0,255,102,0.4)]">
          <span className="font-display font-black text-base sm:text-xl tracking-[0.2em] text-[#00FF66]">
            🐾 KIWI CHASE EDITION 🐾
          </span>
        </div>

        {/* All 5 Real Band Members Face Medallion Strip */}
        <div className="mt-4 flex items-center justify-center gap-2 sm:gap-3 flex-wrap">
          {MEMBERS_CONFIG.map((m) => (
            <div
              key={m.id}
              className="flex flex-col items-center group"
              title={`${m.fullName} (${m.hometown})`}
            >
              <MemberFaceAvatar
                member={m}
                sizePx={46}
                className="shadow-lg group-hover:scale-110 transition-transform"
              />
              <span
                className="mt-1 text-[10px] font-black tracking-wide px-1.5 py-0.2 rounded-full text-slate-950"
                style={{ backgroundColor: m.signatureColor }}
              >
                {m.name}
              </span>
            </div>
          ))}
        </div>

        {/* Ticket-Style Primary CTA */}
        <button
          type="button"
          onClick={handleEnterStation}
          className="mt-5 group relative inline-flex items-center gap-3 px-8 py-4 rounded-2xl bg-gradient-to-r from-orange-500 via-pink-600 to-purple-600 text-white font-display font-black text-base sm:text-lg tracking-wider shadow-[0_0_35px_rgba(255,30,142,0.65)] border-2 border-white/40 hover:scale-105 active:scale-95 transition-all"
        >
          <Play className="w-5 h-5 fill-white" />
          <span>BOARD OUTSTATION EXPRESS</span>
        </button>

        <span className="mt-2 text-[11px] text-slate-300 flex items-center gap-1.5 font-medium">
          <Volume2 className="w-3.5 h-3.5 text-[#00FF66]" />
          Tap anywhere to enter lobby & stream OutStation on Spotify
        </span>
      </div>

      {/* Animated Kiwi the Black Cat Peeking from Bottom-Right Corner */}
      <div
        onClick={handlePokeKiwi}
        title="Tap Kiwi to hear her meow!"
        className="fixed -bottom-2 right-3 sm:right-8 z-20 flex flex-col items-center group cursor-pointer"
      >
        <div className="mb-1 px-2.5 py-0.5 rounded-full bg-slate-950 border border-[#00FF66] text-[#00FF66] text-[10px] font-extrabold shadow-lg animate-bounce">
          Meow! Tap Kiwi 🐾
        </div>
        <svg
          width="120"
          height="108"
          viewBox="0 0 140 120"
          className="drop-shadow-[0_0_20px_rgba(0,255,102,0.5)] transition-transform duration-200 group-hover:-translate-y-2"
        >
          <polygon
            points="28,55 18,12 56,38"
            fill="#0B0D13"
            stroke="#00FF66"
            strokeWidth="2.5"
            className={`origin-bottom transition-transform duration-150 ${
              kiwiEarTwitch ? '-rotate-12' : 'group-hover:-rotate-6'
            }`}
          />
          <polygon
            points="112,55 122,12 84,38"
            fill="#0B0D13"
            stroke="#00FF66"
            strokeWidth="2.5"
            className={`origin-bottom transition-transform duration-150 ${
              kiwiEarTwitch ? 'rotate-12' : 'group-hover:rotate-6'
            }`}
          />
          <ellipse
            cx="70"
            cy="78"
            rx="48"
            ry="40"
            fill="#0B0D13"
            stroke="#232733"
            strokeWidth="2.5"
          />
          <ellipse cx="50" cy="70" rx="12" ry="8.5" fill="#00FF66" />
          <ellipse cx="90" cy="70" rx="12" ry="8.5" fill="#00FF66" />
          <ellipse cx="50" cy="70" rx="3.2" ry="7" fill="#041A0B" />
          <ellipse cx="90" cy="70" rx="3.2" ry="7" fill="#041A0B" />
          <circle cx="46" cy="67" r="2.2" fill="#FFFFFF" />
          <circle cx="86" cy="67" r="2.2" fill="#FFFFFF" />
          <polygon points="66,83 74,83 70,88" fill="#FF1E8E" />
          <line x1="12" y1="78" x2="34" y2="81" stroke="#00FF66" strokeWidth="1.8" opacity="0.7" />
          <line x1="14" y1="86" x2="34" y2="86" stroke="#00FF66" strokeWidth="1.8" opacity="0.7" />
          <line x1="128" y1="78" x2="106" y2="81" stroke="#00FF66" strokeWidth="1.8" opacity="0.7" />
          <line x1="126" y1="86" x2="106" y2="86" stroke="#00FF66" strokeWidth="1.8" opacity="0.7" />
          <ellipse cx="38" cy="112" rx="12" ry="8" fill="#141821" stroke="#00FF66" strokeWidth="1.5" />
          <ellipse cx="102" cy="112" rx="12" ry="8" fill="#141821" stroke="#00FF66" strokeWidth="1.5" />
        </svg>
      </div>

      {/* Footer Info */}
      <div className="text-[10px] text-slate-400 font-semibold tracking-wider uppercase z-10">
        Bhuvan • Hemang • Mashaal • Kurien • Shayan × Kiwi Chase
      </div>
    </div>
  );
};
