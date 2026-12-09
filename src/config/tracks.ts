import { ZoneId } from './themes';

export interface OutStationTrackConfig {
  id: string;
  title: string;
  artist: string;
  albumName: string;
  /** Official Spotify Track URI */
  spotifyUri: string;
  /** Official 22-char Spotify Track ID */
  spotifyTrackId: string;
  /** Estimated BPM for environment pulses, ceiling fans, and rhythm sync */
  bpm: number;
  durationSec: number;
  /** Each track unlocks and highlights one of the 7 Indian Railways environments */
  unlocksZone: ZoneId;
  themeLabel: string;
  accentColor: string;
  coverArtUrl: string;
  coverGradient: string;
}

/**
 * OFFICIAL OUTSTATION SPOTIFY CATALOG CONFIGURATION
 * Artist: OutStation (https://open.spotify.com/artist/1mPbly9dEPJVrAGPkkgAgH)
 * Official Complete 12-Track Mixtape Album: "You Are Now Heading: OutStation"
 * (https://open.spotify.com/album/7GEzMksMWApVPsga6vSiU1)
 * All 12 tracks below are 100% real OutStation songs on Spotify.
 */
export const SPOTIFY_CONFIG = {
  artistName: 'OutStation',
  artistId: '1mPbly9dEPJVrAGPkkgAgH',
  artistUrl: 'https://open.spotify.com/artist/1mPbly9dEPJVrAGPkkgAgH',
  albumId: '7GEzMksMWApVPsga6vSiU1',
  albumUrl: 'https://open.spotify.com/album/7GEzMksMWApVPsga6vSiU1',
  playlistId: '7GEzMksMWApVPsga6vSiU1',
  playlistUri: 'spotify:album:7GEzMksMWApVPsga6vSiU1',
  defaultClientId: import.meta.env.VITE_SPOTIFY_CLIENT_ID || '',
  redirectUri:
    import.meta.env.VITE_SPOTIFY_REDIRECT_URI ||
    (typeof window !== 'undefined' ? `${window.location.origin}/` : 'http://localhost:5173/'),
  scopes: [
    'streaming',
    'user-read-email',
    'user-read-private',
    'user-modify-playback-state',
    'user-read-playback-state',
    'user-read-currently-playing',
    'user-read-recently-played',
  ],
};

export const OUTSTATION_TRACKS: OutStationTrackConfig[] = [
  {
    id: 'tum_se',
    title: 'Tum Se',
    artist: 'OutStation',
    albumName: 'You Are Now Heading: OutStation',
    spotifyTrackId: '4CaNLwUVpaMC7e3CbvFwnY',
    spotifyUri: 'spotify:track:4CaNLwUVpaMC7e3CbvFwnY',
    bpm: 124,
    durationSec: 233,
    unlocksZone: 'local_platform',
    themeLabel: 'New Delhi • Major Station',
    accentColor: '#C83E2B',
    coverArtUrl: '/portraits/tum_se_cover.jpg',
    coverGradient: 'linear-gradient(135deg, #C83E2B 0%, #F2B705 100%)',
  },
  {
    id: 'tum_se_acoustic',
    title: 'Tum Se - Acoustic',
    artist: 'OutStation',
    albumName: 'You Are Now Heading: OutStation',
    spotifyTrackId: '7wUKGsr2KF10Lwm87Zm1Gt',
    spotifyUri: 'spotify:track:7wUKGsr2KF10Lwm87Zm1Gt',
    bpm: 116,
    durationSec: 228,
    unlocksZone: 'metro_terminal',
    themeLabel: 'Grand Canopy • Metro Terminal',
    accentColor: '#8F241E',
    coverArtUrl: '/portraits/tum_se_cover.jpg',
    coverGradient: 'linear-gradient(135deg, #8F241E 0%, #F2B705 100%)',
  },
  {
    id: 'aaj_slash_kal',
    title: 'Aaj/Kal',
    artist: 'OutStation',
    albumName: 'You Are Now Heading: OutStation',
    spotifyTrackId: '1rfb1kHTFMQW9yIGPMExRC',
    spotifyUri: 'spotify:track:1rfb1kHTFMQW9yIGPMExRC',
    bpm: 120,
    durationSec: 171,
    unlocksZone: 'rural_track',
    themeLabel: 'Golden Fields • Countryside',
    accentColor: '#D97706',
    coverArtUrl: '/portraits/album_mixtape.jpg',
    coverGradient: 'linear-gradient(135deg, #D97706 0%, #2E7D32 100%)',
  },
  {
    id: 'home_double_slash_coming',
    title: 'Home//Coming',
    artist: 'OutStation',
    albumName: 'You Are Now Heading: OutStation',
    spotifyTrackId: '70TGFqerbFr570tN3WQs55',
    spotifyUri: 'spotify:track:70TGFqerbFr570tN3WQs55',
    bpm: 118,
    durationSec: 181,
    unlocksZone: 'local_platform',
    themeLabel: 'Platform Arrival • Busy Station',
    accentColor: '#F2B705',
    coverArtUrl: '/portraits/album_mixtape.jpg',
    coverGradient: 'linear-gradient(135deg, #F2B705 0%, #9E2A2B 100%)',
  },
  {
    id: 'kthy',
    title: 'KTHY',
    artist: 'OutStation',
    albumName: 'You Are Now Heading: OutStation',
    spotifyTrackId: '2DzSYOTW6zYwLyzjReBBee',
    spotifyUri: 'spotify:track:2DzSYOTW6zYwLyzjReBBee',
    bpm: 122,
    durationSec: 177,
    unlocksZone: 'tunnel',
    themeLabel: 'Lantern Glow • Mountain Tunnel',
    accentColor: '#B45309',
    coverArtUrl: '/portraits/album_mixtape.jpg',
    coverGradient: 'linear-gradient(135deg, #B45309 0%, #F2B705 100%)',
  },
  {
    id: 'kho_sa_gaya_hoon',
    title: 'Kho Sa Gaya Hoon',
    artist: 'OutStation',
    albumName: 'You Are Now Heading: OutStation',
    spotifyTrackId: '6HO2lP2juZIXMe8L6zV4nU',
    spotifyUri: 'spotify:track:6HO2lP2juZIXMe8L6zV4nU',
    bpm: 128,
    durationSec: 128,
    unlocksZone: 'rail_yard',
    themeLabel: 'Junction Lines • Rail Yard',
    accentColor: '#E05A2B',
    coverArtUrl: '/portraits/album_mixtape.jpg',
    coverGradient: 'linear-gradient(135deg, #E05A2B 0%, #F2B705 100%)',
  },
  {
    id: 'kuch_toh_hai_yahan',
    title: 'Kuch Toh Hai Yahan',
    artist: 'OutStation',
    albumName: 'You Are Now Heading: OutStation',
    spotifyTrackId: '0NZTonVN81O76OMllgiTBG',
    spotifyUri: 'spotify:track:0NZTonVN81O76OMllgiTBG',
    bpm: 120,
    durationSec: 173,
    unlocksZone: 'tunnel',
    themeLabel: 'Ghat Arches • Tunnel',
    accentColor: '#D97706',
    coverArtUrl: '/portraits/album_mixtape.jpg',
    coverGradient: 'linear-gradient(135deg, #D97706 0%, #7A1C18 100%)',
  },
  {
    id: 'dilhaara',
    title: 'Dilhaara',
    artist: 'OutStation',
    albumName: 'You Are Now Heading: OutStation',
    spotifyTrackId: '43RMan6JJampgJy3u7Dqjj',
    spotifyUri: 'spotify:track:43RMan6JJampgJy3u7Dqjj',
    bpm: 132,
    durationSec: 150,
    unlocksZone: 'riverside_bridge',
    themeLabel: 'Iron Truss • Riverside Bridge',
    accentColor: '#145A64',
    coverArtUrl: '/portraits/album_mixtape.jpg',
    coverGradient: 'linear-gradient(135deg, #145A64 0%, #C83E2B 100%)',
  },
  {
    id: 'dil_ke_apne_paas',
    title: 'Dil Ke Apne Paas',
    artist: 'OutStation',
    albumName: 'You Are Now Heading: OutStation',
    spotifyTrackId: '2JbTUlNwuHLPwvsNvUNDVD',
    spotifyUri: 'spotify:track:2JbTUlNwuHLPwvsNvUNDVD',
    bpm: 126,
    durationSec: 169,
    unlocksZone: 'riverside_bridge',
    themeLabel: 'Sunset Crossing • Riverside Bridge',
    accentColor: '#145A64',
    coverArtUrl: '/portraits/album_mixtape.jpg',
    coverGradient: 'linear-gradient(135deg, #145A64 0%, #F2B705 100%)',
  },
  {
    id: 'khoya',
    title: 'Khoya',
    artist: 'OutStation',
    albumName: 'You Are Now Heading: OutStation',
    spotifyTrackId: '33Rc3cAC8sSwphNFFrA4BG',
    spotifyUri: 'spotify:track:33Rc3cAC8sSwphNFFrA4BG',
    bpm: 122,
    durationSec: 170,
    unlocksZone: 'city_outskirts',
    themeLabel: 'Metro Horizon • City Outskirts',
    accentColor: '#9E2A2B',
    coverArtUrl: '/portraits/album_mixtape.jpg',
    coverGradient: 'linear-gradient(135deg, #9E2A2B 0%, #145A64 100%)',
  },
  {
    id: 'homecoming',
    title: 'homecoming',
    artist: 'OutStation',
    albumName: 'You Are Now Heading: OutStation',
    spotifyTrackId: '0GSJGnGna762xDVT9E5dCV',
    spotifyUri: 'spotify:track:0GSJGnGna762xDVT9E5dCV',
    bpm: 116,
    durationSec: 169,
    unlocksZone: 'local_platform',
    themeLabel: 'Golden Hour • Major Station',
    accentColor: '#F2B705',
    coverArtUrl: '/portraits/album_mixtape.jpg',
    coverGradient: 'linear-gradient(135deg, #F2B705 0%, #C83E2B 100%)',
  },
  {
    id: 'aaj_kal',
    title: 'Aaj Kal',
    artist: 'OutStation',
    albumName: 'You Are Now Heading: OutStation',
    spotifyTrackId: '1MNJ2pIdMnLm63t1G1j9pJ',
    spotifyUri: 'spotify:track:1MNJ2pIdMnLm63t1G1j9pJ',
    bpm: 118,
    durationSec: 158,
    unlocksZone: 'rural_track',
    themeLabel: 'Mustard Fields • Rural Track',
    accentColor: '#2E7D32',
    coverArtUrl: '/portraits/album_mixtape.jpg',
    coverGradient: 'linear-gradient(135deg, #2E7D32 0%, #F2B705 100%)',
  },
];
