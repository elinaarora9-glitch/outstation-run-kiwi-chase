export type HairStylePreset =
  | 'spiky'
  | 'wavy_curtains'
  | 'undercut_quiff'
  | 'headband_locks'
  | 'messy_crop';

export interface FaceCropConfig {
  src: string;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

export interface MemberStatsConfig {
  /** 1..5 bars matching the reference character cards */
  speed: number;
  agility: number;
  stamina: number;
}

export interface BandMemberConfig {
  id: 'MEMBER_1' | 'MEMBER_2' | 'MEMBER_3' | 'MEMBER_4' | 'MEMBER_5';
  name: string;
  fullName: string;
  hometown: string;
  ageLabel: string;
  instagram: string;
  role: string;
  bioFact: string;
  /** Card header & background theme color matching the Passenger Run roster reference */
  cardBgColor: string;
  cardEmblem: 'crown' | 'vinyl' | 'star' | 'flame';
  signatureColor: string;
  secondaryColor: string;
  skinTone: string;
  hairColor: string;
  hairStyle: HairStylePreset;
  jacketColor: string;
  shirtColor: string;
  pantsColor: string;
  hasGlasses?: boolean;
  outfitDescription: string;
  glbPath: string | null;
  /** Cropped illustrated portrait from the Passenger Run reference sheet */
  portraitUrl: string;
  /** Full vertical character card from the Passenger Run reference sheet */
  cardUrl: string;
  /** Real photoshoot portrait fallback */
  realPhotoUrl: string;
  faceCrop: FaceCropConfig;
  groupFaceCrop: FaceCropConfig;
  /** 5-bar Speed, Agility & Stamina stats from the Passenger Run reference cards */
  stats: MemberStatsConfig;
}

/**
 * PASSENGER RUN — 5 CHARACTERS CONFIGURATION
 * Styled after the uploaded PASSENGER RUN Character Cards reference image:
 * Shayan, Hemaang, Bhuvan, Mashaal, and Kurien in their signature jackets & clothes,
 * with Speed / Agility / Stamina stat bars and zero individual superpowers.
 */
export const MEMBERS_CONFIG: BandMemberConfig[] = [
  {
    id: 'MEMBER_5',
    name: 'Shayan',
    fullName: 'Shayan Pattem',
    hometown: 'Hyderabad, Telangana',
    ageLabel: '18 • Harmony Whiz',
    instagram: '@weareoutstation',
    role: 'Burgundy Blazer • Striped Tie & Black-Frame Glasses',
    bioFact: 'An army kid from Hyderabad and the youngest member of OutStation—bringing razor-sharp vocal harmonies.',
    cardBgColor: '#7F1D1D',
    cardEmblem: 'crown',
    signatureColor: '#9E2A2B',
    secondaryColor: '#F2B705',
    skinTone: '#DF9E73',
    hairColor: '#2A1B15',
    hairStyle: 'headband_locks',
    jacketColor: '#7A1C24', // Burgundy embroidered blazer jacket from reference
    shirtColor: '#F5E6D3',  // Cream shirt + red/brown striped tie
    pantsColor: '#231A18',
    hasGlasses: true,
    outfitDescription: 'Burgundy Embroidered Blazer + Striped Tie & Fastrack Rectangular Glasses',
    glbPath: null,
    portraitUrl: '/portraits/photo_shayan.jpg',
    cardUrl: '/portraits/card_shayan.jpg',
    realPhotoUrl: '/portraits/photo_shayan.jpg',
    faceCrop: {
      src: '/portraits/photo_shayan.jpg',
      cx: 0.56,
      cy: 0.34,
      rx: 0.36,
      ry: 0.36,
    },
    groupFaceCrop: {
      src: '/portraits/band.jpg',
      cx: 0.38,
      cy: 0.33,
      rx: 0.1,
      ry: 0.11,
    },
    stats: {
      speed: 4,
      agility: 4,
      stamina: 4,
    },
  },
  {
    id: 'MEMBER_2',
    name: 'Hemaang',
    fullName: 'Hemaang Pratap Singh',
    hometown: 'Prayagraj, Uttar Pradesh',
    ageLabel: '20 • Crowd-Pleaser',
    instagram: '@hemaaangsingh',
    role: 'Studded Leather Biker Jacket • Tartan Cuff',
    bioFact: 'Found the OutStation audition on Snapchat in Prayagraj—bringing high-energy charisma to every track.',
    cardBgColor: '#1E3F4E',
    cardEmblem: 'vinyl',
    signatureColor: '#264653',
    secondaryColor: '#E76F51',
    skinTone: '#D69163',
    hairColor: '#16141A',
    hairStyle: 'messy_crop',
    jacketColor: '#1E222B', // Black studded leather biker jacket with silver spikes & tartan plaid cuff
    shirtColor: '#111318',
    pantsColor: '#1B222C',
    outfitDescription: 'Black Studded Leather Biker Jacket + Tartan Cuffs, Pearl Bracelet & Silver Rings',
    glbPath: null,
    portraitUrl: '/portraits/photo_hemaang.jpg',
    cardUrl: '/portraits/card_hemaang.jpg',
    realPhotoUrl: '/portraits/photo_hemaang.jpg',
    faceCrop: {
      src: '/portraits/photo_hemaang.jpg',
      cx: 0.52,
      cy: 0.32,
      rx: 0.34,
      ry: 0.34,
    },
    groupFaceCrop: {
      src: '/portraits/band.jpg',
      cx: 0.53,
      cy: 0.41,
      rx: 0.1,
      ry: 0.11,
    },
    stats: {
      speed: 4,
      agility: 4,
      stamina: 4,
    },
  },
  {
    id: 'MEMBER_1',
    name: 'Bhuvan',
    fullName: 'Bhuvan Shetty',
    hometown: 'Udupi, Karnataka',
    ageLabel: '22 • Powerhouse Vocalist',
    instagram: '@bhuvan_shettyy',
    role: 'Cognac Double-Breasted Leather Jacket',
    bioFact: 'Trained in Carnatic music in Udupi; anchors the band with soaring vocals and effortless composure.',
    cardBgColor: '#B45309',
    cardEmblem: 'star',
    signatureColor: '#B45309',
    secondaryColor: '#F2B705',
    skinTone: '#D99668',
    hairColor: '#1A1311',
    hairStyle: 'wavy_curtains',
    jacketColor: '#7C3A1D', // Cognac-brown double-breasted leather jacket with 6 silver buttons
    shirtColor: '#F4EAD5',
    pantsColor: '#1F1916',
    outfitDescription: 'Cognac Asymmetrical Double-Breasted Leather Jacket + Silver Buttons & Waist Buckle',
    glbPath: null,
    portraitUrl: '/portraits/photo_bhuvan.jpg',
    cardUrl: '/portraits/card_bhuvan.jpg',
    realPhotoUrl: '/portraits/photo_bhuvan.jpg',
    faceCrop: {
      src: '/portraits/photo_bhuvan.jpg',
      cx: 0.52,
      cy: 0.24,
      rx: 0.32,
      ry: 0.32,
    },
    groupFaceCrop: {
      src: '/portraits/band.jpg',
      cx: 0.76,
      cy: 0.49,
      rx: 0.11,
      ry: 0.11,
    },
    stats: {
      speed: 4,
      agility: 3,
      stamina: 4,
    },
  },
  {
    id: 'MEMBER_3',
    name: 'Mashaal',
    fullName: 'Mashaal Shaikh',
    hometown: 'Goa',
    ageLabel: '21 • Piano Prodigy',
    instagram: '@weareoutstation',
    role: 'Midnight Black Leather Moto Jacket & Black Tee',
    bioFact: 'Experiences synesthesia—he sees vivid colors when hearing music, and composes late-night piano arrangements.',
    cardBgColor: '#3A4A40',
    cardEmblem: 'flame',
    signatureColor: '#3A4A40',
    secondaryColor: '#F2B705',
    skinTone: '#DF9F75',
    hairColor: '#141215',
    hairStyle: 'undercut_quiff',
    jacketColor: '#18181B', // Sleek black leather moto jacket with silver collar snaps
    shirtColor: '#0F1115',  // Plain black crew-neck t-shirt
    pantsColor: '#1C2026',
    outfitDescription: 'Distressed Dark-Brown/Black Leather Trench Jacket + Curved Epaulettes & Cuff Buckles',
    glbPath: null,
    portraitUrl: '/portraits/photo_mashaal.jpg',
    cardUrl: '/portraits/card_mashaal.jpg',
    realPhotoUrl: '/portraits/photo_mashaal.jpg',
    faceCrop: {
      src: '/portraits/photo_mashaal.jpg',
      cx: 0.5,
      cy: 0.25,
      rx: 0.32,
      ry: 0.32,
    },
    groupFaceCrop: {
      src: '/portraits/band.jpg',
      cx: 0.24,
      cy: 0.37,
      rx: 0.1,
      ry: 0.11,
    },
    stats: {
      speed: 4,
      agility: 4,
      stamina: 4,
    },
  },
  {
    id: 'MEMBER_4',
    name: 'Kurien',
    fullName: 'Kurien Sebastian',
    hometown: 'Delhi / Kerala',
    ageLabel: '20 • Soulful Guitarist',
    instagram: '@weareoutstation',
    role: 'Brown Plaid & Paisley Jacket • Silver Pendant Chain',
    bioFact: 'A Malayali raised in Delhi known for his soulful guitar playing, warm humor, and emotional depth.',
    cardBgColor: '#1E3A5F',
    cardEmblem: 'crown',
    signatureColor: '#1E3A5F',
    secondaryColor: '#F2B705',
    skinTone: '#C68256',
    hairColor: '#151318',
    hairStyle: 'spiky',
    jacketColor: '#5C3A21', // Brown tartan plaid jacket with red-and-cream paisley shoulder patch
    shirtColor: '#141519',  // Black tee with silver pendant chain
    pantsColor: '#1E2530',
    outfitDescription: 'Brown Tartan Plaid & Paisley Overshirt + Black Collar/Cuffs, Silver Chain & Pleated Trousers',
    glbPath: null,
    portraitUrl: '/portraits/photo_kurien.jpg',
    cardUrl: '/portraits/card_kurien.jpg',
    realPhotoUrl: '/portraits/photo_kurien.jpg',
    faceCrop: {
      src: '/portraits/photo_kurien.jpg',
      cx: 0.54,
      cy: 0.16,
      rx: 0.3,
      ry: 0.3,
    },
    groupFaceCrop: {
      src: '/portraits/band.jpg',
      cx: 0.52,
      cy: 0.64,
      rx: 0.1,
      ry: 0.11,
    },
    stats: {
      speed: 4,
      agility: 4,
      stamina: 4,
    },
  },
];
