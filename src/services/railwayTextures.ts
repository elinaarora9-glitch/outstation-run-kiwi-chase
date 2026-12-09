import * as THREE from 'three';
import { BandMemberConfig } from '../config/members';

const textureCache = new Map<string, THREE.CanvasTexture>();

/**
 * High-Resolution Procedural Texture Generator for Indian Railways & OutStation 3D Characters
 * Eliminates flat untextured polygons by painting rich, authentic details onto CanvasTextures.
 */

/** 1. 3-Track Railway Bed Texture (Crushed stone ballast, concrete sleepers/ties, and dual steel rails) */
export function getTrackBedTexture(): THREE.CanvasTexture {
  const key = 'track_bed_v2';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Warm earthy ballast base
  ctx.fillStyle = '#4A4039';
  ctx.fillRect(0, 0, 512, 512);

  // Procedural gravel ballast speckles
  for (let i = 0; i < 1800; i++) {
    const x = (i * 73) % 512;
    const y = (i * 137) % 512;
    const tones = ['#38302A', '#5E5249', '#6B5E54', '#2E2722'];
    ctx.fillStyle = tones[i % tones.length];
    ctx.fillRect(x, y, 4, 4);
  }

  // 3 Lane Centres in 512px width (-2.2, 0, +2.2 out of 7.4m total width)
  const laneCenters = [104, 256, 408];

  // Concrete Sleepers (Ties) across each of the 3 tracks
  for (let row = 0; row < 8; row++) {
    const y = row * 64 + 14;
    laneCenters.forEach((cx) => {
      // Sleeper shadow
      ctx.fillStyle = '#231E1A';
      ctx.fillRect(cx - 56, y + 4, 112, 26);
      // Concrete sleeper body
      ctx.fillStyle = '#8C857B';
      ctx.fillRect(cx - 54, y, 108, 24);
      // Sleeper highlight & rail clips
      ctx.fillStyle = '#A8A096';
      ctx.fillRect(cx - 52, y + 3, 104, 6);
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(cx - 38, y + 2, 12, 20);
      ctx.fillRect(cx + 26, y + 2, 12, 20);
    });
  }

  // Gleaming Dual Steel Rails for all 3 lanes
  laneCenters.forEach((cx) => {
    [-32, 32].forEach((offset) => {
      const rx = cx + offset;
      // Rail dark base
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(rx - 6, 0, 12, 512);
      // Polished steel crown
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(rx - 3, 0, 6, 512);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(rx - 1, 0, 2, 512);
    });
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 18);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

/** 2. Raised Indian Railways Passenger Platform Deck Texture (Warm sandstone/terracotta tiles & golden safety strip) */
export function getPlatformDeckTexture(): THREE.CanvasTexture {
  const key = 'platform_deck_v3_storybook';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Warm Indian sandstone / terracotta platform tiles matching the Passenger Run blueprint
  ctx.fillStyle = '#C98A63';
  ctx.fillRect(0, 0, 256, 256);

  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#CE9169' : '#BA7B54';
      ctx.fillRect(c * 64 + 2, r * 64 + 2, 60, 60);
      ctx.strokeStyle = '#6B3E26';
      ctx.lineWidth = 2;
      ctx.strokeRect(c * 64 + 2, r * 64 + 2, 60, 60);
    }
  }

  // Warm Mustard-Gold Tactile Safety Line along inner edge
  ctx.fillStyle = '#F2B705';
  ctx.fillRect(0, 0, 34, 256);
  ctx.fillStyle = '#9E2A2B';
  for (let y = 8; y < 256; y += 28) {
    ctx.fillRect(6, y, 22, 12);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 28);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

/** 3. Iconic Indian Railways Yellow & Black Station Nameboard Texture (Supports dynamic Hindi + English station names) */
export function getStationSignboardTexture(
  hindiTitle = 'नई दिल्ली',
  englishTitle = 'NEW DELHI'
): THREE.CanvasTexture {
  const key = `station_signboard_v4_${hindiTitle}_${englishTitle}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 360;
  const ctx = canvas.getContext('2d')!;

  // Warm Mustard-Yellow Indian Railways Signboard
  ctx.fillStyle = '#F2B705';
  ctx.fillRect(0, 0, 1024, 360);

  // Dark Charcoal-Brown Hand-Inked Outer Border
  ctx.strokeStyle = '#1A1615';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, 1006, 342);

  // Sindoor Crimson Inner Rule
  ctx.strokeStyle = '#9E2A2B';
  ctx.lineWidth = 6;
  ctx.strokeRect(26, 26, 972, 308);

  // Bold Devanagari Station Name on Top
  ctx.fillStyle = '#1A1615';
  ctx.textAlign = 'center';
  ctx.font = '900 92px "Rozha One", "Eczar", serif';
  ctx.fillText(hindiTitle, 512, 148);

  // Divider bar
  ctx.fillStyle = '#1A1615';
  ctx.fillRect(120, 178, 784, 6);

  // Bold English Station Name Below
  ctx.fillStyle = '#1A1615';
  ctx.font = '900 64px "Rozha One", Georgia, serif';
  ctx.fillText(englishTitle, 512, 262);

  // Small Sindoor Bottom Ribbon
  ctx.fillStyle = '#9E2A2B';
  ctx.fillRect(200, 288, 624, 44);
  ctx.fillStyle = '#F4EAD5';
  ctx.font = '800 26px monospace';
  ctx.fillText('भारतीय रेल • INDIAN RAILWAYS', 512, 318);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

/** 3d. Arched Red-Brick & Terracotta Station Boundary Wall Texture */
export function getBrickWallTexture(): THREE.CanvasTexture {
  const key = 'station_brick_wall_v1';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#A84A32';
  ctx.fillRect(0, 0, 512, 256);

  // Brick courses
  ctx.strokeStyle = '#5C2214';
  ctx.lineWidth = 3;
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
    const offset = (row % 2) * 32;
    for (let col = 0; col < 10; col++) {
      const x = col * 64 + offset;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 32);
      ctx.stroke();
    }
  }

  // Cream sandstone top coping & recessed arch panels
  ctx.fillStyle = '#E8D3B3';
  ctx.fillRect(0, 0, 512, 24);
  ctx.strokeStyle = '#1A1615';
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, 512, 24);

  [128, 384].forEach((cx) => {
    ctx.fillStyle = '#823320';
    ctx.beginPath();
    ctx.arc(cx, 120, 74, Math.PI, 0);
    ctx.lineTo(cx + 74, 240);
    ctx.lineTo(cx - 74, 240);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#F2B705';
    ctx.lineWidth = 5;
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

/** 3e. Hand-Painted Indian Building Facade Texture (Windows, Balconies & Shutters for Moving Midground Buildings) */
export function getBuildingFacadeTexture(variant = 0): THREE.CanvasTexture {
  const key = `building_facade_v1_${variant}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const palettes = [
    { wall: '#E5B887', trim: '#9E2A2B', shutter: '#145A64' },
    { wall: '#D98A5B', trim: '#F2B705', shutter: '#2E6F40' },
    { wall: '#E8D5B5', trim: '#145A64', shutter: '#C83E2B' },
    { wall: '#C97A53', trim: '#F4EAD5', shutter: '#2B1810' },
  ];
  const pal = palettes[variant % palettes.length];

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = pal.wall;
  ctx.fillRect(0, 0, 256, 512);

  ctx.strokeStyle = '#1A1615';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 506);

  // Horizontal floor cornice bands
  for (let floor = 0; floor < 4; floor++) {
    const fy = 24 + floor * 120;
    ctx.fillStyle = pal.trim;
    ctx.fillRect(6, fy - 12, 244, 10);

    // 3 arched windows per floor
    [46, 128, 210].forEach((wx) => {
      ctx.fillStyle = pal.shutter;
      ctx.fillRect(wx - 24, fy + 10, 48, 72);
      ctx.strokeStyle = '#1A1615';
      ctx.lineWidth = 3;
      ctx.strokeRect(wx - 24, fy + 10, 48, 72);
      // Warm lit window pane
      ctx.fillStyle = '#FDE68A';
      ctx.fillRect(wx - 16, fy + 18, 32, 56);
      // Window bars
      ctx.fillStyle = '#1A1615';
      ctx.fillRect(wx - 1, fy + 18, 2, 56);
      ctx.fillRect(wx - 16, fy + 44, 32, 2);
    });
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

/** 3b. Golden Stamped Medallion Coin Texture ("TTT / OS") matching the blueprint coins */
export function getGoldenCoinTexture(): THREE.CanvasTexture {
  const key = 'golden_coin_ttt_v1';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
  grad.addColorStop(0, '#FFF6B3');
  grad.addColorStop(0.55, '#FACC15');
  grad.addColorStop(1, '#D97706');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();

  // Embossed double rim
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 114, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(128, 128, 98, 0, Math.PI * 2);
  ctx.stroke();

  // Bold Italic "TTT" / "OS" Stamp in the Center
  ctx.fillStyle = '#451A03';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic 900 76px Georgia, serif';
  ctx.fillText('TTT', 128, 122);

  ctx.font = '900 24px monospace';
  ctx.fillStyle = '#78350F';
  ctx.fillText('• OUTSTATION •', 128, 174);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

/** 3c. Hand-Painted Vendor Stall & Cart Panel Texture ("चाय", "किताबें", "समोसा") */
export function getVendorStallTexture(
  kind: 'chai' | 'books' | 'snacks' = 'chai'
): THREE.CanvasTexture {
  const key = `vendor_stall_panel_v2_${kind}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const configs = {
    chai: {
      bg: '#E07A2B',
      border: '#9E2A2B',
      hindi: 'चाय',
      sub: 'गरमा गरम • CHAI',
    },
    books: {
      bg: '#145A64',
      border: '#F2B705',
      hindi: 'किताबें',
      sub: 'अख़बार • BOOKSTALL',
    },
    snacks: {
      bg: '#9E2A2B',
      border: '#F2B705',
      hindi: 'नाश्ता',
      sub: 'समोसा • REFRESHMENTS',
    },
  };
  const cfg = configs[kind];

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = cfg.bg;
  ctx.fillRect(0, 0, 256, 192);

  ctx.strokeStyle = '#2B1810';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 182);

  ctx.fillStyle = '#F4EAD5';
  ctx.fillRect(22, 34, 212, 124);
  ctx.strokeStyle = cfg.border;
  ctx.lineWidth = 5;
  ctx.strokeRect(22, 34, 212, 124);

  ctx.fillStyle = '#1A1615';
  ctx.textAlign = 'center';
  ctx.font = '900 62px serif';
  ctx.fillText(cfg.hindi, 128, 108);

  ctx.fillStyle = '#9E2A2B';
  ctx.font = '800 20px sans-serif';
  ctx.fillText(cfg.sub, 128, 145);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

export function getChaiCartTexture(): THREE.CanvasTexture {
  return getVendorStallTexture('chai');
}

/** 4. Red LED Digital Dot-Matrix Departure Indicator Texture */
export function getDepartureLEDTexture(): THREE.CanvasTexture {
  const key = 'departure_led_v2';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090D16';
  ctx.fillRect(0, 0, 1024, 192);

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 1014, 182);

  ctx.fillStyle = '#FACC15';
  ctx.font = '900 34px monospace';
  ctx.fillText('TRAIN NO.   TRAIN NAME                 PF   STATUS', 45, 55);

  ctx.fillStyle = '#FF3B30';
  ctx.font = '900 42px monospace';
  ctx.fillText('05051       TUM SE SUPERFAST EXP       05   ARRIVING', 45, 112);

  ctx.fillStyle = '#00FF66';
  ctx.fillText('12952       OUTSTATION RAJDHANI        02   ON TIME', 45, 162);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

/** 5. Detailed Indian Railways Coach Side Livery Texture (Two-tone Mustard Yellow & Crimson Maroon with "भारतीय रेल") */
export function getTrainSideTexture(
  primaryColor: string,
  stripeColor: string,
  label = 'भारतीय रेल'
): THREE.CanvasTexture {
  const key = `train_side_v3_${primaryColor}_${stripeColor}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Upper band in warm mustard-gold (like the Passenger Run blueprint coach!)
  ctx.fillStyle = stripeColor;
  ctx.fillRect(0, 0, 1024, 240);

  // Lower body in rich crimson-maroon
  ctx.fillStyle = primaryColor;
  ctx.fillRect(0, 240, 1024, 272);

  // Dark hand-inked outline & waist stripes
  ctx.fillStyle = '#1A1615';
  ctx.fillRect(0, 0, 1024, 10);
  ctx.fillRect(0, 236, 1024, 8);
  ctx.fillStyle = stripeColor;
  ctx.fillRect(0, 244, 1024, 22);
  ctx.fillStyle = '#1A1615';
  ctx.fillRect(0, 266, 1024, 6);
  ctx.fillStyle = stripeColor;
  ctx.fillRect(0, 392, 1024, 24);

  // Entry Doors at both ends with windows & grab rails
  [125, 835].forEach((dx) => {
    ctx.fillStyle = '#5C1916';
    ctx.fillRect(dx, 95, 72, 290);
    ctx.strokeStyle = '#1A1615';
    ctx.lineWidth = 6;
    ctx.strokeRect(dx, 95, 72, 290);
    // Door window
    ctx.fillStyle = '#3B6E8C';
    ctx.fillRect(dx + 14, 118, 44, 76);
    ctx.strokeRect(dx + 14, 118, 44, 76);
    // Yellow safety handrails
    ctx.fillStyle = '#F2B705';
    ctx.fillRect(dx - 7, 145, 5, 180);
    ctx.fillRect(dx + 74, 145, 5, 180);
  });

  // Passenger Windows with hand-inked frames & safety grill bars
  for (let w = 0; w < 5; w++) {
    const wx = 235 + w * 116;
    ctx.fillStyle = '#1A1615';
    ctx.fillRect(wx - 5, 116, 90, 104);
    ctx.fillStyle = '#4B7F9F';
    ctx.fillRect(wx, 121, 80, 94);
    // Warm interior reflection
    ctx.fillStyle = '#FDE68A';
    ctx.fillRect(wx + 6, 152, 68, 56);
    // Window grill bars
    ctx.fillStyle = '#1A1615';
    for (let g = 1; g <= 3; g++) {
      ctx.fillRect(wx, 121 + g * 23, 80, 4);
    }
  }

  // Bold Devanagari "भारतीय रेल" Header Lettering on the Yellow Upper Band
  ctx.fillStyle = '#1A1615';
  ctx.font = '900 54px "Rozha One", "Eczar", serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, 512, 78);

  // Corrugated lower body ribs
  ctx.fillStyle = 'rgba(26, 22, 21, 0.28)';
  for (let y = 425; y < 495; y += 16) {
    ctx.fillRect(0, y, 1024, 6);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

/** 6. Detailed Indian Railways Locomotive Front Texture (Windshields, Headlights, Cowcatcher Stripes) */
export function getTrainFrontTexture(primaryColor: string, stripeColor: string): THREE.CanvasTexture {
  const key = `train_front_${primaryColor}_${stripeColor}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = primaryColor;
  ctx.fillRect(0, 0, 512, 512);

  // Cream/Yellow V-shaped front waist band
  ctx.fillStyle = stripeColor;
  ctx.fillRect(0, 250, 512, 65);

  // Top LED Destination Board ("CSMT - OUTSTATION FAST")
  ctx.fillStyle = '#090D16';
  ctx.fillRect(96, 26, 320, 48);
  ctx.fillStyle = '#00FF66';
  ctx.font = '900 28px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('0505 OUTSTATION EXP', 256, 59);

  // Twin Cab Windshields with Wipers
  [64, 276].forEach((wx) => {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(wx - 6, 92, 184, 124);
    const grad = ctx.createLinearGradient(wx, 96, wx, 210);
    grad.addColorStop(0, '#0284C7');
    grad.addColorStop(1, '#BAE6FD');
    ctx.fillStyle = grad;
    ctx.fillRect(wx, 96, 172, 116);
    // Wiper blade
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(wx + 86, 208);
    ctx.lineTo(wx + 40, 120);
    ctx.stroke();
  });

  // Center Twin Halogen Headlight Cluster
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.roundRect(186, 252, 140, 62, 24);
  ctx.fill();
  [224, 288].forEach((hx) => {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(hx, 283, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(hx, 283, 14, 0, Math.PI * 2);
    ctx.fill();
  });

  // Bottom Red & Yellow Hazard Cowcatcher Stripes
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(0, 410, 512, 102);
  ctx.fillStyle = '#FACC15';
  for (let x = -40; x < 540; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 410);
    ctx.lineTo(x + 32, 410);
    ctx.lineTo(x + 64, 512);
    ctx.lineTo(x + 32, 512);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

/** 7. Red & White Diagonal Striped Railway Track Barrier Texture */
export function getBarrierStripeTexture(): THREE.CanvasTexture {
  const key = 'barrier_stripe_v2';
  if (textureCache.has(key)) return textureCache.get(key)!;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, 512, 128);

  ctx.fillStyle = '#DC2626';
  for (let x = -64; x < 576; x += 96) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 48, 0);
    ctx.lineTo(x + 96, 128);
    ctx.lineTo(x + 48, 128);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 504, 120);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

/** 8. High-Res Cartoon/Anime Face Texture for 3D Runner Head */
export function getSinger3DFaceTexture(member: BandMemberConfig): THREE.CanvasTexture {
  const key = `singer_face_3d_${member.id}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Base warm skin tone
  ctx.fillStyle = member.skinTone;
  ctx.fillRect(0, 0, 512, 512);

  // Cheek warmth
  ctx.fillStyle = 'rgba(244, 63, 94, 0.14)';
  ctx.beginPath();
  ctx.ellipse(150, 295, 42, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(362, 295, 42, 24, 0, 0, Math.PI * 2);
  ctx.fill();

  // Thick Expressive Eyebrows
  ctx.strokeStyle = '#11131A';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(135, 195);
  ctx.quadraticCurveTo(175, 178, 215, 192);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(297, 192);
  ctx.quadraticCurveTo(337, 178, 377, 195);
  ctx.stroke();

  // Anime Eyes (Kurien has his signature playful wink on left eye!)
  if (member.id === 'MEMBER_4') {
    ctx.strokeStyle = '#11131A';
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(142, 242);
    ctx.quadraticCurveTo(178, 216, 212, 242);
    ctx.stroke();
  } else {
    // Left eye
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(176, 238, 32, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1E1410';
    ctx.beginPath();
    ctx.arc(178, 238, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(185, 230, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Right eye
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(336, 238, 32, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1E1410';
  ctx.beginPath();
  ctx.arc(334, 238, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(341, 230, 7, 0, Math.PI * 2);
  ctx.fill();

  // Nose
  ctx.strokeStyle = 'rgba(90, 45, 25, 0.55)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(256, 235);
  ctx.lineTo(246, 285);
  ctx.lineTo(266, 290);
  ctx.stroke();

  // Mouth / Smile
  if (member.id === 'MEMBER_2' || member.id === 'MEMBER_3') {
    // Confident smirk
    ctx.strokeStyle = '#11131A';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(212, 342);
    ctx.quadraticCurveTo(262, 360, 306, 330);
    ctx.stroke();
  } else {
    // Big bright toothy smile
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#11131A';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(200, 330);
    ctx.quadraticCurveTo(256, 385, 312, 330);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

/** 9. High-Res Outfit Torso Texture for Each of the 5 OutStation Singers */
export function getSinger3DOutfitTexture(member: BandMemberConfig): THREE.CanvasTexture {
  const key = `singer_outfit_3d_${member.id}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Base jacket color
  ctx.fillStyle = member.jacketColor;
  ctx.fillRect(0, 0, 512, 512);

  // Center inner shirt / tee panel
  ctx.fillStyle = member.shirtColor;
  ctx.fillRect(156, 0, 200, 512);

  if (member.id === 'MEMBER_1') {
    // Bhuvan: Olive corduroy vertical ribs + silver chain & oval pendant
    ctx.fillStyle = '#2A382A';
    for (let x = 16; x < 148; x += 24) ctx.fillRect(x, 0, 8, 512);
    for (let x = 368; x < 500; x += 24) ctx.fillRect(x, 0, 8, 512);
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(190, 10);
    ctx.quadraticCurveTo(256, 175, 322, 10);
    ctx.stroke();
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.ellipse(256, 155, 22, 30, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (member.id === 'MEMBER_2') {
    // Hemang: Pink gingham shirt grid + blue denim jacket pockets & buttons
    ctx.fillStyle = '#FB7185';
    for (let x = 166; x < 350; x += 36) ctx.fillRect(x, 0, 14, 512);
    for (let y = 20; y < 512; y += 36) ctx.fillRect(156, y, 200, 14);
    ctx.strokeStyle = '#93C5FD';
    ctx.lineWidth = 6;
    ctx.strokeRect(32, 130, 96, 100);
    ctx.strokeRect(384, 130, 96, 100);
  } else if (member.id === 'MEMBER_3') {
    // Mashaal: Black blazer lapels + "Pretty PLEASE" calligraphy
    ctx.fillStyle = '#0F172A';
    ctx.font = 'italic 900 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Pretty', 256, 190);
    ctx.font = '900 42px sans-serif';
    ctx.fillText('PLEASE', 256, 245);
  } else if (member.id === 'MEMBER_4') {
    // Kurien: Mustard knit cardigan texture & large dark buttons
    ctx.fillStyle = '#CA8A04';
    ctx.fillRect(156, 130, 200, 382);
    ctx.fillStyle = '#854D0E';
    for (let y = 40; y < 480; y += 48) {
      ctx.fillRect(24, y, 120, 14);
      ctx.fillRect(368, y + 20, 120, 14);
    }
    [185, 285, 385].forEach((by) => {
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(256, by, 20, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (member.id === 'MEMBER_5') {
    // Shayan: Vintage patterned tie over white shirt + cream bomber jacket
    ctx.fillStyle = '#312E81';
    ctx.beginPath();
    ctx.moveTo(234, 0);
    ctx.lineTo(278, 0);
    ctx.lineTo(286, 340);
    ctx.lineTo(256, 390);
    ctx.lineTo(226, 340);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(256, 110, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#EC4899';
    ctx.beginPath();
    ctx.arc(256, 210, 16, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}
