export type ZoneId =
  | 'local_platform'
  | 'rail_yard'
  | 'rural_track'
  | 'riverside_bridge'
  | 'tunnel'
  | 'city_outskirts'
  | 'metro_terminal';

export interface StationZoneConfig {
  id: ZoneId;
  name: string;
  hindiName: string;
  stationBoardHindi: string;
  stationBoardEnglish: string;
  subtitle: string;
  blueprintTag: string;
  startDistanceM: number;
  skyTopColor: string;
  skyHorizonColor: string;
  fogColor: string;
  platformColor: string;
  platformRoughness: number;
  platformMetalness: number;
  pillarColor: string;
  roofColor: string;
  wallColor: string;
  foliageColor: string;
  neonAccentPrimary: string;
  neonAccentSecondary: string;
  ambientIntensity: number;
  directionalIntensity: number;
  directionalColor: string;
  hasRain: boolean;
  hasNeonArches: boolean;
  trainLiveryPrimary: string;
  trainLiveryStripe: string;
}

/**
 * 7 Seamless Procedural Indian Railway Environments:
 * 1. Busy Railway Station (New Delhi / OutStation Jn.)
 * 2. Railway Platform & Train Yard (Mughalsarai / Junction Yard)
 * 3. Open Countryside (Rural Track, Mustard Fields & Palm Groves)
 * 4. Railway Bridge (Iconic Red Steel Truss Bridge over River)
 * 5. Tunnel (Arched Sahyadri Brick/Stone Tunnel with Dynamic Warm Lanterns)
 * 6. Suburban Railway Stretch (City Outskirts, Apartments & Green Trees)
 * 7. Large Metropolitan Station (Grand Heritage Terminal Canopy & Multiple Platforms)
 */
export const STATION_ZONES: StationZoneConfig[] = [
  {
    id: 'local_platform',
    name: 'Busy Railway Station',
    hindiName: 'नई दिल्ली • व्यस्त रेलवे स्टेशन',
    stationBoardHindi: 'नई दिल्ली जंक्शन',
    stationBoardEnglish: 'NEW DELHI JN.',
    subtitle: '(Busy Station)',
    blueprintTag: '1. BUSY STATION',
    startDistanceM: 0,
    skyTopColor: '#3E88C7',
    skyHorizonColor: '#FCE3A6',
    fogColor: '#F3D299',
    platformColor: '#C87D55',
    platformRoughness: 0.65,
    platformMetalness: 0.1,
    pillarColor: '#7A2A1D',
    roofColor: '#5B3A29',
    wallColor: '#A94A32',
    foliageColor: '#236B38',
    neonAccentPrimary: '#C83E2B',
    neonAccentSecondary: '#F2B705',
    ambientIntensity: 1.45,
    directionalIntensity: 1.95,
    directionalColor: '#FFF5E1',
    hasRain: false,
    hasNeonArches: false,
    trainLiveryPrimary: '#B8332A',
    trainLiveryStripe: '#F5B82E',
  },
  {
    id: 'rail_yard',
    name: 'Platform & Train Yard',
    hindiName: 'रेलवे यार्ड • मालगाड़ी और कोचेस',
    stationBoardHindi: 'आउटस्टेशन यार्ड',
    stationBoardEnglish: 'OUTSTATION YARD',
    subtitle: '(Trains & Yard)',
    blueprintTag: '2. TRAIN YARD',
    startDistanceM: 180,
    skyTopColor: '#357ABD',
    skyHorizonColor: '#F7CE7E',
    fogColor: '#E9C27B',
    platformColor: '#8B735B',
    platformRoughness: 0.72,
    platformMetalness: 0.18,
    pillarColor: '#4A5568',
    roofColor: '#2D3748',
    wallColor: '#785A46',
    foliageColor: '#2E6F40',
    neonAccentPrimary: '#E05A2B',
    neonAccentSecondary: '#F2B705',
    ambientIntensity: 1.4,
    directionalIntensity: 1.85,
    directionalColor: '#FFF3D6',
    hasRain: false,
    hasNeonArches: false,
    trainLiveryPrimary: '#C83E2B',
    trainLiveryStripe: '#FACC15',
  },
  {
    id: 'rural_track',
    name: 'Open Countryside',
    hindiName: 'खुला देहात • सरसों के खेत और ताड़',
    stationBoardHindi: 'ग्रामीण हॉल्ट',
    stationBoardEnglish: 'COUNTRYSIDE HALT',
    subtitle: '(Fields & Palms)',
    blueprintTag: '3. COUNTRYSIDE',
    startDistanceM: 360,
    skyTopColor: '#4495D9',
    skyHorizonColor: '#F9E69E',
    fogColor: '#DCE8B5',
    platformColor: '#7D9D54',
    platformRoughness: 0.85,
    platformMetalness: 0.05,
    pillarColor: '#5C4033',
    roofColor: '#3E5C2B',
    wallColor: '#8D6E63',
    foliageColor: '#2E7D32',
    neonAccentPrimary: '#2E7D32',
    neonAccentSecondary: '#F2B705',
    ambientIntensity: 1.5,
    directionalIntensity: 2.0,
    directionalColor: '#FFFDF0',
    hasRain: false,
    hasNeonArches: false,
    trainLiveryPrimary: '#1D5B79',
    trainLiveryStripe: '#F5B82E',
  },
  {
    id: 'riverside_bridge',
    name: 'Railway Bridge',
    hindiName: 'नदी का लोहे का पुल • रेलवे ब्रिज',
    stationBoardHindi: 'गोदावरी ब्रिज',
    stationBoardEnglish: 'RIVER BRIDGE',
    subtitle: '(Iconic Truss Bridge)',
    blueprintTag: '4. RAILWAY BRIDGE',
    startDistanceM: 540,
    skyTopColor: '#3A89C9',
    skyHorizonColor: '#F4DFAA',
    fogColor: '#C5E1E8',
    platformColor: '#9E3324',
    platformRoughness: 0.45,
    platformMetalness: 0.45,
    pillarColor: '#A93226',
    roofColor: '#922B21',
    wallColor: '#8E281C',
    foliageColor: '#1E6B45',
    neonAccentPrimary: '#C83E2B',
    neonAccentSecondary: '#38BDF8',
    ambientIntensity: 1.45,
    directionalIntensity: 1.9,
    directionalColor: '#FFF8E7',
    hasRain: false,
    hasNeonArches: true,
    trainLiveryPrimary: '#B8332A',
    trainLiveryStripe: '#F2B705',
  },
  {
    id: 'tunnel',
    name: 'Mountain Tunnel',
    hindiName: 'पहाड़ी सुरंग • सुनहरी रोशनी',
    stationBoardHindi: 'सह्याद्री सुरंग',
    stationBoardEnglish: 'GHAT TUNNEL',
    subtitle: '(Dynamic Lighting)',
    blueprintTag: '5. TUNNEL',
    startDistanceM: 720,
    skyTopColor: '#2B1B17',
    skyHorizonColor: '#F59E0B',
    fogColor: '#3E2723',
    platformColor: '#5D4037',
    platformRoughness: 0.75,
    platformMetalness: 0.2,
    pillarColor: '#4E342E',
    roofColor: '#3E2723',
    wallColor: '#4A2E25',
    foliageColor: '#255233',
    neonAccentPrimary: '#F59E0B',
    neonAccentSecondary: '#FDE047',
    ambientIntensity: 1.0,
    directionalIntensity: 1.7,
    directionalColor: '#FDE68A',
    hasRain: false,
    hasNeonArches: true,
    trainLiveryPrimary: '#C83E2B',
    trainLiveryStripe: '#FEF08A',
  },
  {
    id: 'city_outskirts',
    name: 'Suburban Stretch',
    hindiName: 'उपनगरीय रेलवे • शहर और हरियाली',
    stationBoardHindi: 'बांद्रा उपनगरीय',
    stationBoardEnglish: 'SUBURBAN LINE',
    subtitle: '(Suburban Stretch)',
    blueprintTag: '6. SUBURBAN',
    startDistanceM: 900,
    skyTopColor: '#3E88C7',
    skyHorizonColor: '#F9D98C',
    fogColor: '#E5D3A8',
    platformColor: '#7B6D5F',
    platformRoughness: 0.6,
    platformMetalness: 0.2,
    pillarColor: '#145A64',
    roofColor: '#334155',
    wallColor: '#BA6E47',
    foliageColor: '#276E45',
    neonAccentPrimary: '#145A64',
    neonAccentSecondary: '#F2B705',
    ambientIntensity: 1.4,
    directionalIntensity: 1.85,
    directionalColor: '#FFF6E0',
    hasRain: false,
    hasNeonArches: false,
    trainLiveryPrimary: '#9E2A2B',
    trainLiveryStripe: '#F2B705',
  },
  {
    id: 'metro_terminal',
    name: 'Metropolitan Station',
    hindiName: 'महानगर टर्मिनस • ग्रैंड जंक्शन',
    stationBoardHindi: 'मुंबई सेंट्रल टर्मिनस',
    stationBoardEnglish: 'METRO TERMINAL',
    subtitle: '(Grand Terminal)',
    blueprintTag: '7. METRO STATION',
    startDistanceM: 1080,
    skyTopColor: '#2D6BA3',
    skyHorizonColor: '#F6C270',
    fogColor: '#E5B879',
    platformColor: '#B56B45',
    platformRoughness: 0.5,
    platformMetalness: 0.25,
    pillarColor: '#8F241E',
    roofColor: '#145A64',
    wallColor: '#9E2A2B',
    foliageColor: '#1E5E3A',
    neonAccentPrimary: '#F2B705',
    neonAccentSecondary: '#C83E2B',
    ambientIntensity: 1.45,
    directionalIntensity: 1.95,
    directionalColor: '#FFF3D1',
    hasRain: false,
    hasNeonArches: true,
    trainLiveryPrimary: '#7A1C18',
    trainLiveryStripe: '#F2B705',
  },
];

/**
 * Given any cumulative run distance (in meters), returns the current active ZoneConfig
 * cycling seamlessly through all 7 Indian railway environments every 180 meters.
 */
export function getZoneForDistance(distanceM: number): StationZoneConfig {
  const cycleLength = STATION_ZONES.length * 180; // 1260m full 7-zone cycle
  const wrappedDist = Math.max(0, distanceM) % cycleLength;
  const idx = Math.min(
    STATION_ZONES.length - 1,
    Math.floor(wrappedDist / 180)
  );
  return STATION_ZONES[idx];
}
