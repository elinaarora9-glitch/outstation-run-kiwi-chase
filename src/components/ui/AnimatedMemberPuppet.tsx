import React from 'react';
import { BandMemberConfig } from '../../config/members';

export type PuppetActionMode =
  | 'groove'
  | 'sprint'
  | 'jump_start'
  | 'jump'
  | 'land'
  | 'slide'
  | 'lane_left'
  | 'lane_right'
  | 'coin_react'
  | 'ability'
  | 'shield_hit'
  | 'fall'
  | 'trolley';

interface AnimatedMemberPuppetProps {
  member: BandMemberConfig;
  action?: PuppetActionMode;
  bpm?: number;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  interactive?: boolean;
}

/**
 * Semi-Realistic Golden-Hour Illustrated Character Rigs for PASSENGER RUN
 *
 * Designed to match the exact visual style, proportions, lighting, hairstyles, and outfits
 * of the 5 character cards in the uploaded PASSENGER RUN reference image:
 * - Heroic anatomical head-to-shoulder proportions (no wide cartoon bobbleheads or bug-eyes)
 * - Almond-shaped semi-realistic eyes with upper lid creases, dark lashes, and amber-brown irises
 * - Warm golden-hour rim lighting, sculpted nose bridge, cheekbone shading, and natural lips
 * - Layered Bézier curl locks with warm golden rim highlights
 * - Exact outfits: Shayan (burgundy embroidered blazer, striped tie, rectangular black glasses),
 *   Hemaang (studded black leather biker jacket, shoulder spikes, tartan cuffs, pearl bracelet),
 *   Bhuvan (cognac double-breasted leather jacket, 6 silver buttons, high collar, silver earring),
 *   Mashaal (black leather moto jacket, silver lapel snaps, black crew-neck tee),
 *   Kurien (brown tartan plaid jacket, red/cream paisley shoulder patch, silver pendant necklace).
 */
export const AnimatedMemberPuppet: React.FC<AnimatedMemberPuppetProps> = React.memo(
  ({ member, action = 'groove', bpm = 124, size = 'lg' }) => {
    const activePose = action;
    const beatSec = (60 / bpm).toFixed(2);

    const isBhuvan = member.id === 'MEMBER_1';
    const isHemang = member.id === 'MEMBER_2';
    const isMashaal = member.id === 'MEMBER_3';
    const isKurien = member.id === 'MEMBER_4';
    const isShayan = member.id === 'MEMBER_5';

    const sizeClass =
      size === 'sm'
        ? 'w-24 h-36'
        : size === 'md'
        ? 'w-36 h-52'
        : size === 'lg'
        ? 'w-48 h-68'
        : 'w-56 h-80';

    const isRunning =
      activePose === 'sprint' ||
      activePose === 'ability' ||
      activePose === 'coin_react' ||
      activePose === 'lane_left' ||
      activePose === 'lane_right';
    const isJumping = activePose === 'jump' || activePose === 'jump_start';
    const isLanding = activePose === 'land';
    const isSliding = activePose === 'slide';
    const isFalling = activePose === 'fall';
    const isShieldHit = activePose === 'shield_hit';
    const isTrolley = activePose === 'trolley';

    const innerBounceAnim =
      isSliding || isJumping || isFalling || isTrolley || isLanding
        ? 'none'
        : isRunning
        ? 'puppetSprint 0.28s ease-in-out infinite'
        : `puppetGroove ${beatSec}s ease-in-out infinite`;

    const headAnim =
      isSliding || isFalling
        ? 'none'
        : `headBob ${isRunning ? '0.28s' : `${beatSec}s`} ease-in-out infinite alternate`;

    const leftArmAnim =
      isSliding || isJumping || isTrolley || isFalling
        ? 'none'
        : isRunning
        ? 'armSwingLeft 0.26s ease-in-out infinite alternate'
        : `armGrooveLeft ${beatSec}s ease-in-out infinite alternate`;

    const rightArmAnim =
      isSliding || isJumping || isTrolley || isFalling
        ? 'none'
        : isRunning
        ? 'armSwingRight 0.26s ease-in-out infinite alternate'
        : `armGrooveRight ${beatSec}s ease-in-out infinite alternate`;

    const leftLegAnim =
      isSliding || isJumping || isTrolley || isFalling
        ? 'none'
        : isRunning
        ? 'legSprintLeft 0.24s ease-in-out infinite alternate'
        : `legGrooveLeft ${beatSec}s ease-in-out infinite alternate`;

    const rightLegAnim =
      isSliding || isJumping || isTrolley || isFalling
        ? 'none'
        : isRunning
        ? 'legSprintRight 0.24s ease-in-out infinite alternate'
        : `legGrooveRight ${beatSec}s ease-in-out infinite alternate`;

    const outerPoseTransform = isFalling
      ? 'translate(0px, 76px) rotate(68deg) scale(0.92)'
      : isSliding
      ? 'translate(0px, 74px) rotate(-38deg) scaleY(0.84)'
      : isLanding
      ? 'translate(0px, 14px) scaleY(0.92) scaleX(1.04)'
      : isJumping
      ? 'translate(0px, -14px) rotate(-4deg)'
      : activePose === 'lane_left'
      ? 'translate(-10px, 0px) rotate(-11deg)'
      : activePose === 'lane_right'
      ? 'translate(10px, 0px) rotate(11deg)'
      : isShieldHit
      ? 'translate(0px, 6px) rotate(-8deg)'
      : isTrolley
      ? 'translate(0px, -6px)'
      : 'translate(0px, 0px) rotate(0deg) scale(1)';

    const leftLegPoseTransform = isSliding
      ? 'rotate(54deg) translate(-12px, -18px)'
      : isJumping
      ? 'rotate(-26deg) translateY(-12px)'
      : 'rotate(0deg)';

    const rightLegPoseTransform = isSliding
      ? 'rotate(-42deg) translate(10px, -22px)'
      : isJumping
      ? 'rotate(24deg) translateY(-14px)'
      : 'rotate(0deg)';

    const leftArmPoseTransform = isSliding
      ? 'rotate(48deg) translateY(-8px)'
      : isJumping
      ? 'rotate(38deg)'
      : 'rotate(0deg)';

    const rightArmPoseTransform = isSliding
      ? 'rotate(-52deg) translateY(-8px)'
      : isJumping
      ? 'rotate(-42deg)'
      : 'rotate(0deg)';

    const headPoseTransform = isSliding
      ? 'rotate(26deg) translate(6px, 6px)'
      : 'rotate(0deg)';

    return (
      <div className={`relative flex items-center justify-center select-none ${sizeClass}`}>
        <svg
          viewBox="0 0 260 360"
          className="w-full h-full overflow-visible drop-shadow-[0_10px_14px_rgba(0,0,0,0.48)]"
        >
          <defs>
            {/* Golden-Hour 3D Skin Gradient matching the reference illustrations */}
            <linearGradient id={`skin-${member.id}`} x1="12%" y1="10%" x2="88%" y2="92%">
              <stop offset="0%" stopColor="#FAD2AE" />
              <stop offset="48%" stopColor={member.skinTone} />
              <stop offset="85%" stopColor="#9C5A34" />
              <stop offset="100%" stopColor="#6E3B1E" />
            </linearGradient>

            {/* Nose & Cheek Golden Highlight */}
            <linearGradient id="golden-rim" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#D97706" stopOpacity="0" />
            </linearGradient>

            {/* Rich Multi-Tone Curly Hair Gradient */}
            <linearGradient id={`hair-${member.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#5C3B24" />
              <stop offset="32%" stopColor={member.hairColor} />
              <stop offset="100%" stopColor="#080607" />
            </linearGradient>

            {/* Cognac Double-Breasted Leather Jacket Gradient (Bhuvan) */}
            <linearGradient id="cognac-leather" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#B85D32" />
              <stop offset="45%" stopColor="#853D1E" />
              <stop offset="100%" stopColor="#471E0C" />
            </linearGradient>

            {/* Black Biker/Moto Leather Jacket Sheen (Hemaang & Mashaal) */}
            <linearGradient id="black-leather" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#474E5E" />
              <stop offset="40%" stopColor="#1E212A" />
              <stop offset="100%" stopColor="#0A0C10" />
            </linearGradient>

            {/* Burgundy Blazer Gradient (Shayan) */}
            <linearGradient id="burgundy-blazer" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#9E2A32" />
              <stop offset="50%" stopColor="#721820" />
              <stop offset="100%" stopColor="#420C11" />
            </linearGradient>

            {/* Brown Tartan Plaid Jacket Gradient (Kurien) */}
            <linearGradient id="plaid-brown" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#7C4E2B" />
              <stop offset="55%" stopColor="#54331A" />
              <stop offset="100%" stopColor="#331D0D" />
            </linearGradient>
          </defs>

          {/* Subtle Dark Ground Contact Shadow (Zero neon rings!) */}
          <ellipse
            cx="130"
            cy="342"
            rx={isSliding ? 68 : isJumping ? 30 : 42}
            ry={isJumping ? 6 : 9}
            fill="rgba(15, 12, 10, 0.36)"
            style={{ transition: 'all 0.14s ease-out' }}
          />

          {/* OUTER POSE GROUP */}
          <g
            style={{
              transformOrigin: '130px 230px',
              transform: outerPoseTransform,
              transition: 'transform 0.15s cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            {/* INNER SPRINT BOUNCE GROUP */}
            <g
              style={{
                animation: innerBounceAnim,
                transformOrigin: '130px 210px',
              }}
            >
              {/* ================= 1. ATHLETIC LEGS & FOOTWEAR ================= */}
              {/* Left Leg */}
              <g
                style={{
                  transformOrigin: '112px 225px',
                  transform: leftLegPoseTransform,
                  transition: 'transform 0.14s cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                <g style={{ animation: leftLegAnim, transformOrigin: '112px 225px' }}>
                  <path
                    d="M96,220 C94,250 92,278 90,306 L116,306 C118,278 120,250 122,220 Z"
                    fill={member.pantsColor}
                    stroke="#141110"
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M113,226 L110,302"
                    stroke="rgba(0,0,0,0.32)"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  <g transform="translate(82, 304)">
                    <path
                      d="M6,0 L34,0 L38,21 C38,25 0,25 0,21 C0,14 4,8 6,0 Z"
                      fill={isBhuvan || isShayan ? '#2B1810' : '#18181B'}
                      stroke="#141110"
                      strokeWidth="2.2"
                    />
                    <path
                      d="M2,20 L37,20 L37,26 C37,28 1,28 1,26 Z"
                      fill="#D6C7B2"
                      stroke="#141110"
                      strokeWidth="1.8"
                    />
                  </g>
                </g>
              </g>

              {/* Right Leg */}
              <g
                style={{
                  transformOrigin: '148px 225px',
                  transform: rightLegPoseTransform,
                  transition: 'transform 0.14s cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                <g style={{ animation: rightLegAnim, transformOrigin: '148px 225px' }}>
                  <path
                    d="M138,220 C140,250 142,278 144,306 L170,306 C168,278 166,250 164,220 Z"
                    fill={member.pantsColor}
                    stroke="#141110"
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M147,226 L150,302"
                    stroke="rgba(0,0,0,0.32)"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  <g transform="translate(140, 304)">
                    <path
                      d="M4,0 L32,0 C34,8 38,14 38,21 C38,25 0,25 0,21 Z"
                      fill={isBhuvan || isShayan ? '#2B1810' : '#18181B'}
                      stroke="#141110"
                      strokeWidth="2.2"
                    />
                    <path
                      d="M1,20 L36,20 L36,26 C36,28 1,28 1,26 Z"
                      fill="#D6C7B2"
                      stroke="#141110"
                      strokeWidth="1.8"
                    />
                  </g>
                </g>
              </g>

              {/* ================= 2. LEFT ARM & SLEEVE ================= */}
              <g
                style={{
                  transformOrigin: '80px 136px',
                  transform: leftArmPoseTransform,
                  transition: 'transform 0.14s cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                <g style={{ animation: leftArmAnim, transformOrigin: '80px 136px' }}>
                  <path
                    d="M72,130 C56,148 52,178 55,208 L76,210 C77,184 82,158 90,138 Z"
                    fill={
                      isBhuvan
                        ? 'url(#cognac-leather)'
                        : isHemang || isMashaal
                        ? 'url(#black-leather)'
                        : isShayan
                        ? 'url(#burgundy-blazer)'
                        : 'url(#plaid-brown)'
                    }
                    stroke="#141110"
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                  />
                  {/* Leather Sleeve Highlight */}
                  <path
                    d="M66,142 C60,160 58,180 60,198"
                    fill="none"
                    stroke="rgba(253, 230, 138, 0.25)"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  {/* Hemaang's Red-Green-Gold Tartan Plaid Cuff & White Pearl Bracelet */}
                  {isHemang && (
                    <g>
                      <rect
                        x="54"
                        y="194"
                        width="22"
                        height="14"
                        rx="2"
                        fill="#B82924"
                        stroke="#141110"
                        strokeWidth="1.6"
                      />
                      <line x1="54" y1="201" x2="76" y2="201" stroke="#F2B705" strokeWidth="1.8" />
                      <line x1="65" y1="194" x2="65" y2="208" stroke="#1E4D2B" strokeWidth="2.2" />
                      <circle cx="59" cy="210" r="2.6" fill="#F8FAFC" stroke="#141110" strokeWidth="0.9" />
                      <circle cx="65" cy="211" r="2.6" fill="#F8FAFC" stroke="#141110" strokeWidth="0.9" />
                      <circle cx="71" cy="210" r="2.6" fill="#F8FAFC" stroke="#141110" strokeWidth="0.9" />
                    </g>
                  )}
                  <circle
                    cx="65"
                    cy="218"
                    r="10"
                    fill={`url(#skin-${member.id})`}
                    stroke="#141110"
                    strokeWidth="2"
                  />
                </g>
              </g>

              {/* ================= 3. V-TAPERED TORSO & EXACT REFERENCE OUTFITS ================= */}
              <g>
                {/* Athletic V-Tapered Base Torso */}
                <path
                  d="M78,128 C78,122 182,122 182,128 L170,224 C170,228 90,228 90,224 Z"
                  fill={member.shirtColor}
                  stroke="#141110"
                  strokeWidth="2.4"
                />

                {/* 1. SHAYAN: Burgundy Embroidered Blazer + Cream Shirt + Diagonal Striped Tie */}
                {isShayan && (
                  <g>
                    {/* Red & Brown Diagonal Striped Necktie */}
                    <polygon
                      points="124,132 136,132 140,204 130,218 120,204"
                      fill="#A82E26"
                      stroke="#141110"
                      strokeWidth="2"
                    />
                    <line x1="122" y1="145" x2="137" y2="153" stroke="#3B1D14" strokeWidth="3.5" />
                    <line x1="121" y1="158" x2="138" y2="166" stroke="#EAB308" strokeWidth="2" />
                    <line x1="120" y1="172" x2="139" y2="180" stroke="#3B1D14" strokeWidth="3.5" />
                    <line x1="120" y1="186" x2="139" y2="194" stroke="#EAB308" strokeWidth="2" />
                    {/* Burgundy Blazer Panels */}
                    <path
                      d="M74,128 L115,128 L111,226 L86,225 Z"
                      fill="url(#burgundy-blazer)"
                      stroke="#141110"
                      strokeWidth="2.4"
                    />
                    <path
                      d="M145,128 L186,128 L174,225 L149,226 Z"
                      fill="url(#burgundy-blazer)"
                      stroke="#141110"
                      strokeWidth="2.4"
                    />
                    {/* Embroidered / Textured Crimson Lapels */}
                    <polygon
                      points="115,128 92,158 108,196 117,144"
                      fill="#8E222B"
                      stroke="#E2878B"
                      strokeWidth="1.6"
                      strokeDasharray="5 2"
                    />
                    <polygon
                      points="145,128 168,158 152,196 143,144"
                      fill="#8E222B"
                      stroke="#E2878B"
                      strokeWidth="1.6"
                      strokeDasharray="5 2"
                    />
                    {/* Crisp Cream Shirt Collar */}
                    <polygon points="113,122 98,142 122,140" fill="#F5E6D3" stroke="#141110" strokeWidth="1.8" />
                    <polygon points="147,122 162,142 138,140" fill="#F5E6D3" stroke="#141110" strokeWidth="1.8" />
                    {/* Gold Embroidered Crest on Chest */}
                    <path
                      d="M158,176 L168,176 L168,190 L163,194 L158,190 Z"
                      fill="none"
                      stroke="#F2B705"
                      strokeWidth="1.8"
                    />
                  </g>
                )}

                {/* 2. HEMAANG: Black Studded Leather Biker Jacket with Silver Shoulder Spikes */}
                {isHemang && (
                  <g>
                    <path
                      d="M74,128 L120,128 L114,226 L86,225 Z"
                      fill="url(#black-leather)"
                      stroke="#141110"
                      strokeWidth="2.4"
                    />
                    <path
                      d="M140,128 L186,128 L174,225 L146,226 Z"
                      fill="url(#black-leather)"
                      stroke="#141110"
                      strokeWidth="2.4"
                    />
                    <polygon
                      points="120,128 90,162 114,192 126,146"
                      fill="#2B303C"
                      stroke="#141110"
                      strokeWidth="2"
                    />
                    <polygon
                      points="140,128 170,162 146,192 134,146"
                      fill="#2B303C"
                      stroke="#141110"
                      strokeWidth="2"
                    />
                    <line x1="118" y1="150" x2="105" y2="218" stroke="#CBD5E1" strokeWidth="2" strokeDasharray="3 2" />
                    {/* Silver Shoulder Spikes & Lapel Studs */}
                    <polygon points="78,128 83,116 88,128" fill="#E2E8F0" stroke="#141110" strokeWidth="1.4" />
                    <polygon points="90,128 95,117 100,128" fill="#E2E8F0" stroke="#141110" strokeWidth="1.4" />
                    <polygon points="160,128 165,117 170,128" fill="#E2E8F0" stroke="#141110" strokeWidth="1.4" />
                    <polygon points="172,128 177,116 182,128" fill="#E2E8F0" stroke="#141110" strokeWidth="1.4" />
                    <circle cx="99" cy="162" r="2.8" fill="#E2E8F0" stroke="#141110" strokeWidth="1" />
                    <circle cx="161" cy="162" r="2.8" fill="#E2E8F0" stroke="#141110" strokeWidth="1" />
                    <circle cx="94" cy="176" r="2.8" fill="#E2E8F0" stroke="#141110" strokeWidth="1" />
                    <circle cx="166" cy="176" r="2.8" fill="#E2E8F0" stroke="#141110" strokeWidth="1" />
                  </g>
                )}

                {/* 3. BHUVAN: Cognac Double-Breasted Leather Jacket with 6 Silver Buttons & Waist Buckle */}
                {isBhuvan && (
                  <g>
                    <path
                      d="M74,128 L186,128 L174,226 L86,226 Z"
                      fill="url(#cognac-leather)"
                      stroke="#141110"
                      strokeWidth="2.4"
                    />
                    {/* Structured High Stand/Fold Leather Collar & Curved Epaulettes */}
                    <path
                      d="M104,116 L125,138 L110,146 L96,128 Z"
                      fill="#9E4D28"
                      stroke="#141110"
                      strokeWidth="2"
                    />
                    <path
                      d="M156,116 L135,138 L150,146 L164,128 Z"
                      fill="#9E4D28"
                      stroke="#141110"
                      strokeWidth="2"
                    />
                    <rect x="74" y="123" width="24" height="7" rx="3" fill="#A6522B" stroke="#141110" strokeWidth="1.8" />
                    <rect x="162" y="123" width="24" height="7" rx="3" fill="#A6522B" stroke="#141110" strokeWidth="1.8" />
                    <circle cx="91" cy="126.5" r="2.2" fill="#E2E8F0" stroke="#141110" strokeWidth="1" />
                    <circle cx="169" cy="126.5" r="2.2" fill="#E2E8F0" stroke="#141110" strokeWidth="1" />
                    {/* Asymmetrical Double-Breasted Placket, Buttonholes & 6 Silver Buttons */}
                    <path
                      d="M110,138 L113,204 L125,226"
                      fill="none"
                      stroke="#3B180A"
                      strokeWidth="2.4"
                    />
                    {[154, 178, 202].map((by, bi) => (
                      <g key={bi}>
                        <line x1="120" y1={by} x2="128" y2={by} stroke="#3B180A" strokeWidth="2.2" />
                        <circle cx="119" cy={by} r="4.5" fill="#E2E8F0" stroke="#141110" strokeWidth="1.5" />
                        <circle cx="145" cy={by} r="4.5" fill="#E2E8F0" stroke="#141110" strokeWidth="1.5" />
                      </g>
                    ))}
                    {/* Hanging Leather Waist Strap with Silver Buckle (from photo) */}
                    <rect x="148" y="198" width="7" height="24" rx="2" fill="#6E3015" stroke="#141110" strokeWidth="1.5" />
                    <rect x="146.5" y="211" width="10" height="6" rx="1" fill="none" stroke="#E2E8F0" strokeWidth="1.8" />
                  </g>
                )}

                {/* 4. MASHAAL: Distressed Dark-Brown/Black Leather Trench Jacket with Curved Shoulder Epaulettes */}
                {isMashaal && (
                  <g>
                    <path
                      d="M74,128 L114,128 L108,226 L86,225 Z"
                      fill="url(#black-leather)"
                      stroke="#141110"
                      strokeWidth="2.4"
                    />
                    <path
                      d="M146,128 L186,128 L174,225 L152,226 Z"
                      fill="url(#black-leather)"
                      stroke="#141110"
                      strokeWidth="2.4"
                    />
                    {/* Warm Vintage Bronze Leather Rub Highlights (matching Mashaal's real jacket photo) */}
                    <path
                      d="M82,140 C86,166 86,194 88,218"
                      fill="none"
                      stroke="rgba(180, 108, 56, 0.35)"
                      strokeWidth="5"
                      strokeLinecap="round"
                    />
                    <path
                      d="M178,140 C174,166 174,194 172,218"
                      fill="none"
                      stroke="rgba(180, 108, 56, 0.35)"
                      strokeWidth="5"
                      strokeLinecap="round"
                    />
                    {/* Curved Shoulder Loops / Epaulettes */}
                    <path
                      d="M72,130 Q84,116 98,127"
                      fill="none"
                      stroke="#2B231D"
                      strokeWidth="5"
                      strokeLinecap="round"
                    />
                    <path
                      d="M162,127 Q176,116 188,130"
                      fill="none"
                      stroke="#2B231D"
                      strokeWidth="5"
                      strokeLinecap="round"
                    />
                    {/* Wide Trench Notched Lapels */}
                    <polygon
                      points="114,126 86,158 108,194 116,142"
                      fill="#2B2623"
                      stroke="#141110"
                      strokeWidth="2"
                    />
                    <polygon
                      points="146,126 174,158 152,194 144,142"
                      fill="#2B2623"
                      stroke="#141110"
                      strokeWidth="2"
                    />
                    <rect x="93" y="206" width="11" height="4" rx="1" fill="#141110" stroke="#785A46" strokeWidth="1" />
                    <rect x="156" y="206" width="11" height="4" rx="1" fill="#141110" stroke="#785A46" strokeWidth="1" />
                  </g>
                )}

                {/* 5. KURIEN: Brown Tartan Plaid & Paisley Overshirt with Black Collar/Cuffs & Silver Necklace */}
                {isKurien && (
                  <g>
                    <path
                      d="M74,128 L112,128 L107,226 L86,225 Z"
                      fill="url(#plaid-brown)"
                      stroke="#141110"
                      strokeWidth="2.4"
                    />
                    <path
                      d="M148,128 L186,128 L174,225 L153,226 Z"
                      fill="url(#plaid-brown)"
                      stroke="#141110"
                      strokeWidth="2.4"
                    />
                    {/* Black Suede Overshirt Collar Panels (matching Kurien's real photo) */}
                    <polygon points="112,122 92,138 112,142" fill="#141619" stroke="#141110" strokeWidth="1.8" />
                    <polygon points="148,122 168,138 148,142" fill="#141619" stroke="#141110" strokeWidth="1.8" />
                    {/* Tartan Plaid Grid */}
                    <line x1="94" y1="138" x2="90" y2="225" stroke="#261409" strokeWidth="2.2" />
                    <line x1="166" y1="138" x2="170" y2="225" stroke="#261409" strokeWidth="2.2" />
                    <line x1="76" y1="164" x2="108" y2="164" stroke="#9C663B" strokeWidth="2.2" />
                    <line x1="152" y1="164" x2="184" y2="164" stroke="#9C663B" strokeWidth="2.2" />
                    <line x1="80" y1="194" x2="107" y2="194" stroke="#9C663B" strokeWidth="2.2" />
                    <line x1="153" y1="194" x2="180" y2="194" stroke="#9C663B" strokeWidth="2.2" />
                    {/* Cream & Terracotta Paisley & Floral Motifs on Both Panels */}
                    <path
                      d="M77,138 C93,138 102,150 96,166 C89,172 79,164 77,138 Z"
                      fill="#D97757"
                      stroke="#F4EAD5"
                      strokeWidth="1.8"
                    />
                    <circle cx="88" cy="152" r="3.5" fill="none" stroke="#F4EAD5" strokeWidth="1.4" />
                    <path
                      d="M181,168 C166,168 158,180 163,194 C170,200 179,192 181,168 Z"
                      fill="#D97757"
                      stroke="#F4EAD5"
                      strokeWidth="1.8"
                    />
                    <circle cx="171" cy="182" r="3.2" fill="none" stroke="#F4EAD5" strokeWidth="1.4" />
                    {/* Silver Chain Necklace & Circular Key/Cross Pendant */}
                    <path
                      d="M113,132 Q130,174 147,132"
                      fill="none"
                      stroke="#E2E8F0"
                      strokeWidth="2.2"
                    />
                    <line x1="130" y1="154" x2="130" y2="174" stroke="#E2E8F0" strokeWidth="2.2" />
                    <circle cx="130" cy="171" r="4.2" fill="none" stroke="#E2E8F0" strokeWidth="1.8" />
                  </g>
                )}
              </g>

              {/* ================= 4. RIGHT ARM & SLEEVE ================= */}
              <g
                style={{
                  transformOrigin: '180px 136px',
                  transform: rightArmPoseTransform,
                  transition: 'transform 0.14s cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                <g style={{ animation: rightArmAnim, transformOrigin: '180px 136px' }}>
                  <path
                    d="M188,130 C204,148 208,178 205,208 L184,210 C183,184 178,158 170,138 Z"
                    fill={
                      isBhuvan
                        ? 'url(#cognac-leather)'
                        : isHemang || isMashaal
                        ? 'url(#black-leather)'
                        : isShayan
                        ? 'url(#burgundy-blazer)'
                        : 'url(#plaid-brown)'
                    }
                    stroke="#141110"
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                  />
                  {isHemang && (
                    <rect
                      x="184"
                      y="194"
                      width="22"
                      height="14"
                      rx="2"
                      fill="#B82924"
                      stroke="#141110"
                      strokeWidth="1.6"
                    />
                  )}
                  <circle
                    cx="195"
                    cy="218"
                    r="10"
                    fill={`url(#skin-${member.id})`}
                    stroke="#141110"
                    strokeWidth="2"
                  />
                </g>
              </g>

              {/* ================= 5. HEROIC SEMI-REALISTIC HEAD, FACE & HAIR ================= */}
              <g
                style={{
                  transformOrigin: '130px 116px',
                  transform: headPoseTransform,
                  transition: 'transform 0.14s cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                <g style={{ animation: headAnim, transformOrigin: '130px 116px' }}>
                  {/* Sculpted Neck with Golden-Hour Jaw Shadow */}
                  <path
                    d="M116,104 L144,104 L146,132 L114,132 Z"
                    fill={`url(#skin-${member.id})`}
                    stroke="#141110"
                    strokeWidth="2.2"
                  />
                  <path
                    d="M115,108 C124,118 138,118 145,110 L145,122 C135,126 122,124 115,116 Z"
                    fill="rgba(78, 36, 16, 0.38)"
                  />

                  {/* Ears */}
                  <ellipse
                    cx="91"
                    cy="78"
                    rx="6"
                    ry="10.5"
                    fill={`url(#skin-${member.id})`}
                    stroke="#141110"
                    strokeWidth="2"
                  />
                  <ellipse
                    cx="169"
                    cy="78"
                    rx="6"
                    ry="10.5"
                    fill={`url(#skin-${member.id})`}
                    stroke="#141110"
                    strokeWidth="2"
                  />
                  {/* Bhuvan's Silver Cross Drop Earring */}
                  {isBhuvan && (
                    <g stroke="#E2E8F0" strokeWidth="2" strokeLinecap="round">
                      <line x1="169" y1="88" x2="169" y2="98" />
                      <line x1="166" y1="93" x2="172" y2="93" />
                    </g>
                  )}

                  {/* Sleek Heroic Chiseled Jawline & Cheekbones (Proportionally balanced, never wide/cartoony!) */}
                  <path
                    d="M94,54 C94,28 166,28 166,54 C166,74 162,90 151,103 C142,113 135,116 130,116 C125,116 118,113 109,103 C98,90 94,74 94,54 Z"
                    fill={`url(#skin-${member.id})`}
                    stroke="#141110"
                    strokeWidth="2.4"
                  />

                  {/* Golden-Hour Rim Highlight along Left Cheekbone & Temple */}
                  <path
                    d="M96,56 C96,74 100,90 110,101 C104,88 102,72 103,56 Z"
                    fill="url(#golden-rim)"
                  />
                  {/* Warm Cheekbone Contour Shadow on Right Jaw */}
                  <path
                    d="M164,58 C164,76 160,92 149,103 C142,110 135,114 130,115 C142,112 154,96 158,76 Z"
                    fill="rgba(82, 38, 18, 0.28)"
                  />

                  {/* Sculpted Nose Bridge Highlight & Shaded Nose Tip */}
                  <polygon
                    points="129,66 132,66 133,86 127,86"
                    fill="rgba(254, 240, 138, 0.35)"
                  />
                  <path
                    d="M129,67 L126,86 L133,88"
                    fill="none"
                    stroke="#6E381D"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M124,87 Q130,91 136,87"
                    fill="none"
                    stroke="#5C2D16"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />

                  {/* Expressive Tapered Eyebrows */}
                  <path
                    d="M101,62 Q112,57 123,61"
                    fill="none"
                    stroke="#14100E"
                    strokeWidth="3.6"
                    strokeLinecap="round"
                  />
                  <path
                    d="M137,61 Q148,57 159,62"
                    fill="none"
                    stroke="#14100E"
                    strokeWidth="3.6"
                    strokeLinecap="round"
                  />

                  {/* Almond-Shaped Semi-Realistic Eyes with Upper Eyelid Crease & Warm Chestnut Irises */}
                  <g>
                    {/* Left Eye */}
                    <path
                      d="M103,68 Q113,64 122,69"
                      fill="none"
                      stroke="#6E381D"
                      strokeWidth="1.4"
                    />
                    <path
                      d="M103,72 Q113,66 122,72 Q113,77 103,72 Z"
                      fill="#FFFDF9"
                      stroke="#14100E"
                      strokeWidth="1.8"
                    />
                    <circle cx="113" cy="71.8" r="3.8" fill="#4A2511" />
                    <circle cx="113" cy="71.8" r="2.0" fill="#0B090A" />
                    <circle cx="114.5" cy="70.4" r="1.2" fill="#FFFDF7" />
                    <path
                      d="M102,72 Q113,65 123,72"
                      fill="none"
                      stroke="#14100E"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                    />

                    {/* Right Eye */}
                    <path
                      d="M138,69 Q147,64 157,68"
                      fill="none"
                      stroke="#6E381D"
                      strokeWidth="1.4"
                    />
                    <path
                      d="M138,72 Q147,66 157,72 Q147,77 138,72 Z"
                      fill="#FFFDF9"
                      stroke="#14100E"
                      strokeWidth="1.8"
                    />
                    <circle cx="147" cy="71.8" r="3.8" fill="#4A2511" />
                    <circle cx="147" cy="71.8" r="2.0" fill="#0B090A" />
                    <circle cx="148.5" cy="70.4" r="1.2" fill="#FFFDF7" />
                    <path
                      d="M137,72 Q147,65 158,72"
                      fill="none"
                      stroke="#14100E"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                    />
                  </g>

                  {/* SHAYAN'S THICK BLACK-FRAMED RECTANGULAR EYEGLASSES */}
                  {isShayan && (
                    <g>
                      <rect
                        x="98"
                        y="63"
                        width="27"
                        height="17"
                        rx="3.5"
                        fill="rgba(255,255,255,0.1)"
                        stroke="#11131A"
                        strokeWidth="3.4"
                      />
                      <rect
                        x="135"
                        y="63"
                        width="27"
                        height="17"
                        rx="3.5"
                        fill="rgba(255,255,255,0.1)"
                        stroke="#11131A"
                        strokeWidth="3.4"
                      />
                      <line x1="125" y1="70" x2="135" y2="70" stroke="#11131A" strokeWidth="3.4" />
                      <line x1="92" y1="69" x2="98" y2="69" stroke="#11131A" strokeWidth="3" />
                      <line x1="162" y1="69" x2="168" y2="69" stroke="#11131A" strokeWidth="3" />
                      <line
                        x1="102"
                        y1="77"
                        x2="109"
                        y2="66"
                        stroke="#FFFFFF"
                        strokeWidth="1.6"
                        opacity="0.65"
                        strokeLinecap="round"
                      />
                      <line
                        x1="139"
                        y1="77"
                        x2="146"
                        y2="66"
                        stroke="#FFFFFF"
                        strokeWidth="1.6"
                        opacity="0.65"
                        strokeLinecap="round"
                      />
                    </g>
                  )}

                  {/* Sculpted Natural Upper & Lower Lips with Chin Dimple Shadow */}
                  <path
                    d="M120,97 C125,95 128,96 130,97 C132,96 135,95 140,97 C136,101 124,101 120,97 Z"
                    fill="#8C4230"
                  />
                  <path
                    d="M121,98 C126,103 134,103 139,98 C135,104 125,104 121,98 Z"
                    fill="#B8624D"
                  />
                  <path
                    d="M119,97.5 Q130,100 141,97.5"
                    fill="none"
                    stroke="#3E1910"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M126,107 Q130,109 134,107"
                    fill="none"
                    stroke="rgba(92, 45, 22, 0.45)"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />

                  {/* ================= 6. SCULPTED LAYERED CURLY HAIRSTYLES ================= */}
                  {/* Base Hair Crown Silhouette */}
                  <path
                    d="M90,66 C82,36 98,10 130,10 C162,10 178,36 170,66 C164,46 150,38 130,38 C110,38 96,46 90,66 Z"
                    fill={`url(#hair-${member.id})`}
                    stroke="#14100E"
                    strokeWidth="2"
                  />

                  {/* Sculpted Wavy Curl Locks & Golden-Hour Rim Highlights */}
                  <path
                    d="M90,56 C84,42 92,24 108,20 C114,12 132,10 146,16 C162,18 174,34 170,54 C162,40 150,36 130,36 C110,36 98,42 90,56 Z"
                    fill={`url(#hair-${member.id})`}
                  />
                  {/* Forehead Hanging Curls */}
                  <path
                    d="M96,42 C102,32 114,34 112,48 C108,54 102,56 105,60"
                    fill="none"
                    stroke={member.hairColor}
                    strokeWidth="7"
                    strokeLinecap="round"
                  />
                  <path
                    d="M116,36 C122,28 134,30 131,46 C128,53 122,56 126,60"
                    fill="none"
                    stroke={member.hairColor}
                    strokeWidth="7.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M138,36 C146,28 156,34 150,48 C146,54 142,57 146,60"
                    fill="none"
                    stroke={member.hairColor}
                    strokeWidth="7"
                    strokeLinecap="round"
                  />
                  {(isMashaal || isKurien || isHemang) && (
                    <path
                      d="M102,44 C114,56 126,58 136,46 C144,56 154,56 160,44"
                      fill="none"
                      stroke="#110E12"
                      strokeWidth="6.5"
                      strokeLinecap="round"
                    />
                  )}
                  {/* Warm Golden Rim-Light Curl Streaks (Left & Top Crown) */}
                  <path
                    d="M92,42 Q98,26 114,22"
                    fill="none"
                    stroke="#D97706"
                    strokeWidth="2.2"
                    opacity="0.65"
                    strokeLinecap="round"
                  />
                  <path
                    d="M118,18 Q132,14 146,20"
                    fill="none"
                    stroke="#F59E0B"
                    strokeWidth="2"
                    opacity="0.55"
                    strokeLinecap="round"
                  />
                </g>
              </g>

              {/* ================= 7. RAIL RUSH MAINTENANCE TROLLEY OVERLAY ================= */}
              {isTrolley && (
                <g transform="translate(0, 12)">
                  <line
                    x1="130"
                    y1="190"
                    x2="130"
                    y2="255"
                    stroke="#1A1615"
                    strokeWidth="7"
                    strokeLinecap="round"
                  />
                  <rect
                    x="92"
                    y="184"
                    width="76"
                    height="11"
                    rx="5"
                    fill="#C83E2B"
                    stroke="#1A1615"
                    strokeWidth="3"
                  />
                  <polygon
                    points="56,252 204,252 192,312 68,312"
                    fill="#F2B705"
                    stroke="#1A1615"
                    strokeWidth="3.5"
                  />
                  <rect
                    x="64"
                    y="276"
                    width="132"
                    height="22"
                    fill="#9E2A2B"
                    stroke="#1A1615"
                    strokeWidth="2.5"
                  />
                  <text
                    x="130"
                    y="291"
                    textAnchor="middle"
                    fill="#FFFDF7"
                    fontSize="11"
                    fontWeight="900"
                    fontFamily="monospace"
                  >
                    भारतीय रेल • TROLLEY
                  </text>
                  <circle cx="84" cy="318" r="18" fill="#334155" stroke="#1A1615" strokeWidth="3.5" />
                  <circle cx="84" cy="318" r="8" fill="#F2B705" stroke="#1A1615" strokeWidth="2" />
                  <circle cx="176" cy="318" r="18" fill="#334155" stroke="#1A1615" strokeWidth="3.5" />
                  <circle cx="176" cy="318" r="8" fill="#F2B705" stroke="#1A1615" strokeWidth="2" />
                </g>
              )}
            </g>
          </g>
        </svg>
      </div>
    );
  }
);
