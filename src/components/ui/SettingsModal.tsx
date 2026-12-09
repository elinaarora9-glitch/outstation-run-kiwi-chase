import React from 'react';
import { X, Volume2, Radio, Smartphone, Sliders } from 'lucide-react';
import { useGameStore } from '../../state/gameStore';

export const SettingsModal: React.FC = () => {
  const state = useGameStore();
  if (state.activeModal !== 'settings') return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md select-none">
      <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-white/15 shadow-2xl p-5 text-white">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-600 flex items-center justify-center text-white">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-black text-lg">Station & Audio Settings</h2>
              <p className="text-xs text-slate-400">Optimized for 60fps Mobile Play</p>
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

        <div className="mt-4 space-y-3">
          {/* SFX Toggle */}
          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-950/80 border border-white/10">
            <div className="flex items-center gap-3">
              <Volume2 className="w-5 h-5 text-cyan-400" />
              <div>
                <p className="font-bold text-sm">Game SFX & Kiwi Meows</p>
                <p className="text-[11px] text-slate-400">
                  Jump, slide, music note chimes & Kiwi cat calls
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => state.toggleSetting('sfx')}
              className={`px-3.5 py-1.5 rounded-xl font-extrabold text-xs transition-all ${
                state.sfxEnabled
                  ? 'bg-[#00FF66] text-slate-950'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {state.sfxEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Station Announcements Toggle */}
          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-950/80 border border-white/10">
            <div className="flex items-center gap-3">
              <Radio className="w-5 h-5 text-amber-400" />
              <div>
                <p className="font-bold text-sm">Indian Railways Announcements</p>
                <p className="text-[11px] text-slate-400">
                  &ldquo;Gaadi number 0505 platform par aa rahi hai&rdquo;
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => state.toggleSetting('announcements')}
              className={`px-3.5 py-1.5 rounded-xl font-extrabold text-xs transition-all ${
                state.announcementsEnabled
                  ? 'bg-[#00FF66] text-slate-950'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {state.announcementsEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Mobile Haptics Toggle */}
          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-950/80 border border-white/10">
            <div className="flex items-center gap-3">
              <Smartphone className="w-5 h-5 text-pink-400" />
              <div>
                <p className="font-bold text-sm">Haptic Vibration</p>
                <p className="text-[11px] text-slate-400">
                  Tactile feedback on jumps, relays & stumbles
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => state.toggleSetting('haptics')}
              className={`px-3.5 py-1.5 rounded-xl font-extrabold text-xs transition-all ${
                state.hapticsEnabled
                  ? 'bg-[#00FF66] text-slate-950'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {state.hapticsEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        <div className="mt-5 p-3 rounded-2xl bg-white/5 text-[11px] text-slate-400 leading-relaxed">
          <strong className="text-white">Controls Guide:</strong>
          <br />• <strong>Mobile:</strong> Swipe Left/Right to change lanes, Swipe Up to Jump, Swipe Down to Slide.
          <br />• <strong>Desktop:</strong> Arrow Keys or WASD to move/jump/slide, Spacebar to Jump.
        </div>

        <div className="mt-3 p-3 rounded-2xl bg-slate-950/80 border border-white/10 text-[10px] text-slate-400 leading-relaxed">
          <strong className="text-slate-200">Notice &amp; Privacy:</strong> Unofficial, non-commercial
          project made by Elina Arora. Not affiliated with or endorsed by OutStation, Visva Records,
          Republic Records, or UMG. All trademarks &amp; media belong to their respective owners.
          Leaderboard stores only your chosen display name, Indian state, score, and stream count.
        </div>
      </div>
    </div>
  );
};
