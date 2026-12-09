import React from 'react';
import { BandMemberConfig } from '../../config/members';
import { AnimatedMemberPuppet } from '../ui/AnimatedMemberPuppet';

/**
 * Interactive Animated Character Preview Card for the Characters Modal
 */
export const CharacterCard3D: React.FC<{ member: BandMemberConfig }> = ({ member }) => {
  return (
    <div className="w-full h-52 border-2 border-[#1A1615] overflow-hidden relative bg-gradient-to-b from-[#124E5B] to-[#0D3842] flex items-center justify-center">
      <AnimatedMemberPuppet
        member={member}
        action="groove"
        size="md"
        interactive={true}
      />
      <span className="absolute bottom-1.5 right-2 font-ticket text-[9px] font-bold px-1.5 py-0.5 bg-[#1A1615] text-[#F2B705]">
        TAP TO ANIMATE
      </span>
    </div>
  );
};
