import React from 'react';
import { ZoneId } from '../../config/themes';

/**
 * Hand-Illustrated Vintage Indian Lotus & Floral Vine Ornaments,
 * Stamped Golden "TTT" Coin Medallions, Power-Up Badges, and Environment Mini-Posters
 * faithfully matching the "PASSENGER RUN — GAMEPLAY VISUAL BLUEPRINT" aesthetic.
 */

export const LotusCrownSVG: React.FC<{ className?: string; compact?: boolean }> = ({
  className = 'w-44 h-12',
  compact = false,
}) => (
  <svg
    viewBox="0 0 260 72"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Left & Right Curling Green Vines */}
    {!compact && (
      <g stroke="#1E4D2B" strokeWidth="2.4" strokeLinecap="round">
        <path d="M92 48 C 68 52, 46 34, 18 42 C 8 45, 6 56, 16 58" fill="none" />
        <path d="M168 48 C 192 52, 214 34, 242 42 C 252 45, 254 56, 244 58" fill="none" />
        {/* Left Vine Leaves */}
        <path d="M66 44 C 56 32, 44 34, 48 44 Z" fill="#3B7A3E" stroke="#1A1615" strokeWidth="1.6" />
        <path d="M38 39 C 28 27, 18 31, 24 41 Z" fill="#4E944F" stroke="#1A1615" strokeWidth="1.6" />
        {/* Right Vine Leaves */}
        <path d="M194 44 C 204 32, 216 34, 212 44 Z" fill="#3B7A3E" stroke="#1A1615" strokeWidth="1.6" />
        <path d="M222 39 C 232 27, 242 31, 236 41 Z" fill="#4E944F" stroke="#1A1615" strokeWidth="1.6" />
        {/* Side Pink Lotus Buds */}
        <path
          d="M54 48 C 44 48, 38 56, 46 62 C 54 62, 58 54, 54 48 Z"
          fill="#E85D75"
          stroke="#1A1615"
          strokeWidth="1.6"
        />
        <path
          d="M206 48 C 216 48, 222 56, 214 62 C 206 62, 202 54, 206 48 Z"
          fill="#E85D75"
          stroke="#1A1615"
          strokeWidth="1.6"
        />
      </g>
    )}

    {/* Green Lotus Base Pad Leaves */}
    <path
      d="M78 52 C 62 46, 58 60, 84 62 C 102 63, 118 58, 130 55 Z"
      fill="#3B7A3E"
      stroke="#1A1615"
      strokeWidth="2"
    />
    <path
      d="M182 52 C 198 46, 202 60, 176 62 C 158 63, 142 58, 130 55 Z"
      fill="#3B7A3E"
      stroke="#1A1615"
      strokeWidth="2"
    />

    {/* Outer Lower Pink Petals */}
    <path
      d="M130 54 C 102 56, 76 46, 72 34 C 86 30, 108 36, 130 50 Z"
      fill="#D94E67"
      stroke="#1A1615"
      strokeWidth="2"
    />
    <path
      d="M130 54 C 158 56, 184 46, 188 34 C 174 30, 152 36, 130 50 Z"
      fill="#D94E67"
      stroke="#1A1615"
      strokeWidth="2"
    />

    {/* Mid Layer Rose-Pink Petals */}
    <path
      d="M130 52 C 104 46, 86 28, 90 14 C 104 16, 118 28, 130 48 Z"
      fill="#EC6B82"
      stroke="#1A1615"
      strokeWidth="2"
    />
    <path
      d="M130 52 C 156 46, 174 28, 170 14 C 156 16, 142 28, 130 48 Z"
      fill="#EC6B82"
      stroke="#1A1615"
      strokeWidth="2"
    />

    {/* Inner Blooming Petals */}
    <path
      d="M130 51 C 112 40, 104 20, 110 8 C 120 14, 126 28, 130 48 Z"
      fill="#F48CA0"
      stroke="#1A1615"
      strokeWidth="2"
    />
    <path
      d="M130 51 C 148 40, 156 20, 150 8 C 140 14, 134 28, 130 48 Z"
      fill="#F48CA0"
      stroke="#1A1615"
      strokeWidth="2"
    />

    {/* Golden Stamens Halo */}
    <ellipse cx="130" cy="24" rx="11" ry="7" fill="#F2B705" stroke="#1A1615" strokeWidth="1.6" />

    {/* Center Crown Lotus Petal */}
    <path
      d="M130 54 C 116 40, 116 18, 130 4 C 144 18, 144 40, 130 54 Z"
      fill="#F7A1B2"
      stroke="#1A1615"
      strokeWidth="2.2"
    />
    <path
      d="M130 60 C 122 54, 122 46, 130 40 C 138 46, 138 54, 130 60 Z"
      fill="#D94E67"
      stroke="#1A1615"
      strokeWidth="2"
    />
  </svg>
);

/** Glowing Golden "TTT" Stamped Coin Badge (Exact match to Blueprint Coins) */
export const GoldenTTTCoinIcon: React.FC<{ className?: string }> = ({
  className = 'w-7 h-7',
}) => (
  <svg
    viewBox="0 0 64 64"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="tttCoinGrad" cx="38%" cy="35%" r="65%">
        <stop offset="0%" stopColor="#FFF7B2" />
        <stop offset="55%" stopColor="#FACC15" />
        <stop offset="100%" stopColor="#D97706" />
      </radialGradient>
    </defs>
    <circle cx="32" cy="32" r="29" fill="url(#tttCoinGrad)" stroke="#2B1810" strokeWidth="3.5" />
    <circle
      cx="32"
      cy="32"
      r="23"
      fill="none"
      stroke="#92400E"
      strokeWidth="2"
      strokeDasharray="4 2"
    />
    <text
      x="32"
      y="38"
      textAnchor="middle"
      fill="#2B1810"
      fontFamily="Georgia, serif"
      fontWeight="900"
      fontStyle="italic"
      fontSize="19"
    >
      TTT
    </text>
  </svg>
);

/** Hand-Illustrated Power-Up Cards Icons (Magnet, Winged Sneaker Speed Boost, Shield, x2 Score Multiplier) */
export const PowerUpBadgeIcon: React.FC<{
  kind: 'magnet' | 'speed' | 'shield' | 'multiplier';
  className?: string;
}> = ({ kind, className = 'w-11 h-11' }) => {
  if (kind === 'magnet') {
    return (
      <svg viewBox="0 0 64 64" className={className}>
        {/* Lightning sparks */}
        <path d="M16 10 L10 20 L17 20 L12 28" stroke="#F2B705" strokeWidth="2.5" fill="none" />
        <path d="M48 10 L54 20 L47 20 L52 28" stroke="#F2B705" strokeWidth="2.5" fill="none" />
        {/* Red Horseshoe Magnet with Silver Tips */}
        <path
          d="M16 20 V36 C16 46 23 53 32 53 C41 53 48 46 48 36 V20 H38 V35 C38 39 35.5 42 32 42 C28.5 42 26 39 26 35 V20 Z"
          fill="#D93829"
          stroke="#1A1615"
          strokeWidth="3.2"
        />
        <rect x="16" y="16" width="10" height="8" fill="#E2E8F0" stroke="#1A1615" strokeWidth="2.8" />
        <rect x="38" y="16" width="10" height="8" fill="#E2E8F0" stroke="#1A1615" strokeWidth="2.8" />
      </svg>
    );
  }
  if (kind === 'speed') {
    return (
      <svg viewBox="0 0 64 64" className={className}>
        {/* Motion lines */}
        <line x1="6" y1="28" x2="18" y2="28" stroke="#D93829" strokeWidth="3" strokeLinecap="round" />
        <line x1="4" y1="36" x2="14" y2="36" stroke="#F2B705" strokeWidth="3" strokeLinecap="round" />
        {/* Orange & Gold Running Sneaker */}
        <path
          d="M18 38 L24 20 L35 23 L42 34 L54 37 C58 38 58 46 54 48 L16 48 C13 48 14 41 18 38 Z"
          fill="#E85D2A"
          stroke="#1A1615"
          strokeWidth="3.2"
        />
        {/* Golden Wing / Stripe on Sneaker */}
        <path
          d="M23 36 C30 34 36 37 44 41"
          stroke="#F2B705"
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
        />
        {/* White Sole */}
        <rect x="15" y="45" width="41" height="6" rx="3" fill="#FFFDF7" stroke="#1A1615" strokeWidth="2.8" />
      </svg>
    );
  }
  if (kind === 'shield') {
    return (
      <svg viewBox="0 0 64 64" className={className}>
        <path
          d="M32 8 L52 16 V31 C52 44 43 53 32 57 C21 53 12 44 12 31 V16 Z"
          fill="#F2B705"
          stroke="#1A1615"
          strokeWidth="3.2"
        />
        <path
          d="M32 14 L46 20 V31 C46 40 39 47 32 50 C25 47 18 40 18 31 V20 Z"
          fill="#2563EB"
          stroke="#1A1615"
          strokeWidth="2.4"
        />
        <path d="M32 14 V50" stroke="#60A5FA" strokeWidth="2.2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" className={className}>
      <rect
        x="8"
        y="12"
        width="48"
        height="40"
        rx="10"
        fill="#2B1810"
        stroke="#1A1615"
        strokeWidth="2.5"
      />
      <text
        x="32"
        y="42"
        textAnchor="middle"
        fill="#F2B705"
        stroke="#1A1615"
        strokeWidth="1.2"
        fontFamily="'Rozha One', Georgia, serif"
        fontWeight="900"
        fontSize="30"
      >
        x2
      </text>
    </svg>
  );
};

/** Hand-Illustrated Mini-Poster Thumbnails for the 6 Indian Railway Environments */
export const EnvironmentIllustrationSVG: React.FC<{
  zoneId: ZoneId;
  className?: string;
}> = ({ zoneId, className = 'w-full h-16' }) => {
  return (
    <svg
      viewBox="0 0 160 96"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      preserveAspectRatio="xMidYMid slice"
    >
      {/* Sky Backdrop */}
      <rect
        width="160"
        height="96"
        fill={
          zoneId === 'tunnel'
            ? '#3B231A'
            : zoneId === 'riverside_bridge'
            ? '#68B0D8'
            : '#5BA4CF'
        }
      />
      {/* Warm Golden Horizon */}
      <rect
        y="36"
        width="160"
        height="60"
        fill={zoneId === 'tunnel' ? '#D97706' : '#F7DC94'}
        opacity="0.85"
      />

      {/* Receding Railway Tracks */}
      <polygon points="68,54 92,54 142,96 18,96" fill="#8C6D53" stroke="#1A1615" strokeWidth="1.5" />
      <line x1="74" y1="54" x2="36" y2="96" stroke="#1A1615" strokeWidth="2.5" />
      <line x1="86" y1="54" x2="124" y2="96" stroke="#1A1615" strokeWidth="2.5" />
      {[62, 70, 78, 86, 93].map((y, idx) => (
        <line
          key={idx}
          x1={72 - idx * 8}
          y1={y}
          x2={88 + idx * 8}
          y2={y}
          stroke="#3E2723"
          strokeWidth="2"
        />
      ))}

      {zoneId === 'local_platform' && (
        <g>
          {/* Left Platform & Yellow "नई दिल्ली / NEW DELHI" Signboard + Chai Cart */}
          <polygon points="0,54 68,54 22,96 0,96" fill="#C98A63" stroke="#1A1615" strokeWidth="1.5" />
          <rect x="8" y="22" width="42" height="22" fill="#F2B705" stroke="#1A1615" strokeWidth="2" />
          <text x="29" y="32" textAnchor="middle" fontSize="7" fontWeight="900" fill="#1A1615">
            नई दिल्ली
          </text>
          <text x="29" y="40" textAnchor="middle" fontSize="6" fontWeight="900" fill="#1A1615">
            NEW DELHI
          </text>
          {/* Chai Cart Umbrella */}
          <polygon points="48,38 66,38 57,29" fill="#C83E2B" stroke="#1A1615" strokeWidth="1.5" />
          <rect x="50" y="44" width="14" height="10" fill="#E07A2B" stroke="#1A1615" strokeWidth="1.5" />
          {/* Right Yellow & Maroon Coach */}
          <polygon points="94,32 160,18 160,82 94,62" fill="#B8332A" stroke="#1A1615" strokeWidth="2" />
          <polygon points="94,32 160,18 160,42 94,46" fill="#F2B705" stroke="#1A1615" strokeWidth="1.8" />
        </g>
      )}

      {zoneId === 'rail_yard' && (
        <g>
          {/* Left Train Coach */}
          <polygon points="0,18 64,34 64,64 0,84" fill="#B8332A" stroke="#1A1615" strokeWidth="2" />
          <polygon points="0,18 64,34 64,46 0,40" fill="#F2B705" stroke="#1A1615" strokeWidth="1.5" />
          {/* Right Train Coach */}
          <polygon points="96,34 160,18 160,84 96,64" fill="#B8332A" stroke="#1A1615" strokeWidth="2" />
          <polygon points="96,34 160,18 160,40 96,46" fill="#F2B705" stroke="#1A1615" strokeWidth="1.5" />
          {/* Center Distant Train */}
          <rect x="72" y="38" width="16" height="18" fill="#1D5B79" stroke="#1A1615" strokeWidth="1.5" />
        </g>
      )}

      {zoneId === 'rural_track' && (
        <g>
          {/* Green Hills & Fields */}
          <path d="M0 54 Q 40 34 80 54 Q 120 32 160 54 Z" fill="#4E944F" stroke="#1A1615" strokeWidth="1.5" />
          <polygon points="0,54 68,54 18,96 0,96" fill="#7D9D54" />
          <polygon points="92,54 160,54 160,96 142,96" fill="#7D9D54" />
          {/* Coconut Palm Trees */}
          <line x1="126" y1="68" x2="122" y2="26" stroke="#5C4033" strokeWidth="3.5" />
          <circle cx="122" cy="24" r="12" fill="#2E7D32" stroke="#1A1615" strokeWidth="1.5" />
          <line x1="28" y1="66" x2="32" y2="30" stroke="#5C4033" strokeWidth="3" />
          <circle cx="32" cy="28" r="10" fill="#2E7D32" stroke="#1A1615" strokeWidth="1.5" />
        </g>
      )}

      {zoneId === 'riverside_bridge' && (
        <g>
          {/* Blue River Below */}
          <rect x="0" y="56" width="160" height="40" fill="#2589BD" />
          {/* Iconic Red Steel Truss Bridge */}
          <polygon
            points="12,56 38,16 148,16 156,56"
            fill="none"
            stroke="#B8332A"
            strokeWidth="4"
          />
          <line x1="38" y1="16" x2="58" y2="56" stroke="#B8332A" strokeWidth="3" />
          <line x1="58" y1="56" x2="82" y2="16" stroke="#B8332A" strokeWidth="3" />
          <line x1="82" y1="16" x2="106" y2="56" stroke="#B8332A" strokeWidth="3" />
          <line x1="106" y1="56" x2="132" y2="16" stroke="#B8332A" strokeWidth="3" />
          <rect x="10" y="52" width="144" height="6" fill="#7A1C18" stroke="#1A1615" strokeWidth="1.5" />
        </g>
      )}

      {zoneId === 'tunnel' && (
        <g>
          {/* Brick Mountain Tunnel Arch */}
          <path
            d="M0 0 H160 V96 H128 V48 A48 42 0 0 0 32 48 V96 H0 Z"
            fill="#4E342E"
            stroke="#1A1615"
            strokeWidth="2"
          />
          <path
            d="M26 96 V48 A54 46 0 0 1 134 48 V96"
            fill="none"
            stroke="#F2B705"
            strokeWidth="2.5"
            strokeDasharray="6 4"
          />
          {/* Approaching Train inside Tunnel */}
          <rect x="70" y="42" width="24" height="24" rx="3" fill="#F2B705" stroke="#1A1615" strokeWidth="1.8" />
          <rect x="70" y="54" width="24" height="12" fill="#B8332A" stroke="#1A1615" strokeWidth="1.5" />
          <circle cx="82" cy="46" r="3" fill="#FFFDF7" />
        </g>
      )}

      {zoneId === 'city_outskirts' && (
        <g>
          {/* Urban Skyline Blocks + Green Trees */}
          <rect x="8" y="24" width="22" height="30" fill="#D9A05B" stroke="#1A1615" strokeWidth="1.5" />
          <rect x="32" y="30" width="18" height="24" fill="#C86D51" stroke="#1A1615" strokeWidth="1.5" />
          <rect x="116" y="22" width="26" height="32" fill="#E2B887" stroke="#1A1615" strokeWidth="1.5" />
          <circle cx="52" cy="48" r="11" fill="#2E7D32" stroke="#1A1615" strokeWidth="1.5" />
          <circle cx="110" cy="48" r="12" fill="#2E7D32" stroke="#1A1615" strokeWidth="1.5" />
          <rect x="72" y="38" width="16" height="18" fill="#F2B705" stroke="#1A1615" strokeWidth="1.5" />
        </g>
      )}

      {zoneId === 'metro_terminal' && (
        <g>
          {/* Grand Indo-Saracenic Arched Terminal Roof & Multiple Platforms */}
          <path
            d="M6 54 A74 42 0 0 1 154 54"
            fill="none"
            stroke="#8F241E"
            strokeWidth="4"
          />
          <polygon points="0,54 68,54 22,96 0,96" fill="#B56B45" stroke="#1A1615" strokeWidth="1.5" />
          <polygon points="92,54 160,54 160,96 138,96" fill="#B56B45" stroke="#1A1615" strokeWidth="1.5" />
          <rect x="14" y="28" width="36" height="18" fill="#F2B705" stroke="#1A1615" strokeWidth="1.8" />
          <polygon points="98,32 152,20 152,78 98,60" fill="#7A1C18" stroke="#1A1615" strokeWidth="1.8" />
        </g>
      )}
    </svg>
  );
};
