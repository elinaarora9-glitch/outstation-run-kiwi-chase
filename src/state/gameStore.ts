import { create } from 'zustand';
import { MEMBERS_CONFIG, BandMemberConfig } from '../config/members';
import { STATION_ZONES, ZoneId } from '../config/themes';
import { OUTSTATION_TRACKS, OutStationTrackConfig } from '../config/tracks';
import { sfx } from '../services/soundEffects';
import {
  autoSyncRunScoreToLeaderboard,
  syncStreamToLeaderboard,
} from '../services/leaderboardService';
import { TeamState } from '../services/teamService';

export type ScreenMode = 'home' | 'playing' | 'paused' | 'gameover';
export type PowerUpType =
  | 'chai_speed' // Speed Boost (Winged Running Shoe, 7s)
  | 'headphones_magnet' // TTT Magnet (Red-and-Gold Horseshoe Magnet, 10s)
  | 'pick_multiplier' // Score Multiplier (Glowing Golden x2, 15s)
  | 'shield_powerup'; // Shield (Blue-and-Gold Protective Shield, 12s or 1 hit)

export type CameraAngleMode = 'idol_34' | 'chase' | 'front_stage';

export interface DailyMission {
  id: string;
  title: string;
  target: number;
  progress: number;
  rewardPts: number;
  rewardCoins: number;
  completed: boolean;
}

export interface ChallengeBannerInfo {
  targetScore: number;
  challengerRunner: string;
}

export interface MysteryTicketReward {
  id: string;
  title: string;
  description: string;
  icon: string;
}

export const runnerControlsBridge = {
  moveLeft: () => {},
  moveRight: () => {},
  jump: () => {},
  slide: () => {},
};

/** Zero-allocation live 3D runner telemetry updated inside StationWorld's useFrame for same-track teammates */
export const liveRunnerTelemetry = {
  laneIndex: 1,
  yPos: 0,
  isSliding: false,
};

export const spotifyControllerBridge = {
  loadAndPlayTrack: (_spotifyUri: string) => {},
  togglePlay: () => {},
};

/**
 * Section 4 Starting Difficulty & Tuning Values:
 * - Starting speed: 10.0 units/sec
 * - Speed increase: +0.15 units/sec per 10 seconds (+ gradual distance scaling)
 * - Maximum speed: 22.0 units/sec
 */
export const INITIAL_RUN_SPEED = 10.0;
export const MAX_RUN_SPEED = 22.0;

interface GameStoreState {
  screen: ScreenMode;
  activeModal: 'none' | 'characters' | 'leaderboard' | 'settings' | 'spotify' | 'team';
  cameraMode: CameraAngleMode;
  showMiniSpotify: boolean;

  // Live In-Game Chat & Team Co-Op State
  showChatDrawer: boolean;
  activeChatTab: 'global' | 'team';
  unreadChatCount: number;
  activeTeam: TeamState | null;
  teamMultiplier: number;
  teamCountdownSec: number;
  pendingInviteTeamCode: string | null;

  // Run Metrics
  score: number;
  bestScore: number;
  distanceM: number;
  runTimeSec: number;
  collisionFreeTimeSec: number;
  /** TTT Coins collected this run */
  notesCollected: number;
  /** Persistent total TTT Coins wallet */
  totalMetroCoins: number;
  /** Mystery Train Tickets collected this run */
  mysteryTicketsCollected: number;
  lastMysteryReward: MysteryTicketReward | null;
  unboxedRewardsHistory: MysteryTicketReward[];
  multiplier: number;
  speed: number;

  // Relay, Trolley & Character Animation Reaction Timers
  activeMemberIndex: number;
  nextMemberIndex: number;
  relayTimerSec: number;
  inBatonZone: boolean;
  handoffAnimProgress: number;
  relaysCompleted: number;
  abilityActiveSec: number;
  abilityCooldownSec: number;
  /** Rail Rush-inspired Railway Maintenance Trolley / Cart special sequence timer */
  trolleyActiveSec: number;
  coinReactTimer: number;
  powerUpReactTimer: number;
  shieldBreakTimer: number;

  // Kiwi Chase & Obstacle Collision State
  stumbles: number;
  kiwiProximity: number;
  kiwiPouncing: boolean;
  screenShake: number;
  hitFlashTimer: number;
  lastCollisionReason: string | null;

  // Active Power-ups (remaining seconds for all 4 main power-ups)
  activePowerUps: Record<PowerUpType, number>;

  // Environment Zone & Run Randomization
  currentZoneId: ZoneId;
  runStartZoneIndex: number;
  hasUserSelectedZone: boolean;
  runSeed: number;
  unlockedZones: ZoneId[];
  stationAnnouncement: string | null;

  // Spotify & Beat Sync State
  currentTrackIndex: number;
  shuffleSongs: boolean;
  sessionStreamsCount: number;
  totalStreamsCount: number;
  isSpotifyAuthenticated: boolean;
  isSpotifyPremiumSDK: boolean;
  isMusicPlaying: boolean;
  beatCombo: number;
  lastBeatFeedback: string | null;

  // Settings & 8 Persistent Missions
  sfxEnabled: boolean;
  announcementsEnabled: boolean;
  hapticsEnabled: boolean;
  dailyMissions: DailyMission[];
  challengeBanner: ChallengeBannerInfo | null;

  // Actions
  setScreen: (screen: ScreenMode) => void;
  setActiveModal: (
    modal: 'none' | 'characters' | 'leaderboard' | 'settings' | 'spotify' | 'team'
  ) => void;
  cycleCameraMode: () => void;
  toggleMiniSpotify: () => void;
  toggleChatDrawer: (tab?: 'global' | 'team') => void;
  setChatDrawerOpen: (open: boolean, tab?: 'global' | 'team') => void;
  setActiveChatTab: (tab: 'global' | 'team') => void;
  incrementUnreadChat: (delta?: number) => void;
  clearUnreadChat: () => void;
  setActiveTeam: (team: TeamState | null) => void;
  setTeamCountdownSec: (sec: number) => void;
  setPendingInviteTeamCode: (code: string | null) => void;
  selectStartingMember: (index: number) => void;
  startGame: (sharedTrack?: {
    runSeed?: number;
    startZoneIndex?: number;
    catchUpDistanceM?: number;
  }) => void;
  pauseGame: () => void;
  resumeGame: () => void;
  endGame: () => void;

  triggerMoveLeft: () => void;
  triggerMoveRight: () => void;
  triggerJump: () => void;
  triggerSlide: () => void;

  tickRunFrame: (dt: number, extraScore: number, extraDistance: number) => void;
  collectItem: (kind: 'note' | 'vinyl' | 'ticket') => void;
  activatePowerUp: (powerUp: PowerUpType) => void;
  activateTrolleySequence: () => void;
  recordObstacleAction: (
    action: 'jump_obstacle' | 'slide_barrier' | 'avoid_train'
  ) => void;
  triggerMemberAbility: () => void;
  setInBatonZone: (inZone: boolean) => void;
  triggerBatonHandoff: () => void;
  registerStumble: (fatal?: boolean, reason?: string) => void;
  tapBeat: (beatPhaseAccuracy: number) => void;

  selectTrack: (index: number, countAsStream?: boolean) => void;
  nextTrack: () => void;
  shuffleNextTrack: () => void;
  toggleShuffleSongs: () => void;
  incrementStreamCount: (delta?: number) => void;
  hydrateCloudStreamCount: (cloudStreams: number) => void;
  setSpotifyStatus: (auth: boolean, premium: boolean, playing: boolean) => void;
  setCurrentZone: (zoneId: ZoneId) => void;
  triggerAnnouncement: (text?: string) => void;
  toggleSetting: (key: 'sfx' | 'announcements' | 'haptics') => void;
}

const DEFAULT_MISSIONS: DailyMission[] = [
  {
    id: 'm_coins_100',
    title: 'Collect 100 TTT coins',
    target: 100,
    progress: 0,
    rewardPts: 400,
    rewardCoins: 150,
    completed: false,
  },
  {
    id: 'm_dist_1000',
    title: 'Run 1,000 metres',
    target: 1000,
    progress: 0,
    rewardPts: 500,
    rewardCoins: 200,
    completed: false,
  },
  {
    id: 'm_jump_15',
    title: 'Jump over 15 obstacles',
    target: 15,
    progress: 0,
    rewardPts: 350,
    rewardCoins: 120,
    completed: false,
  },
  {
    id: 'm_slide_10',
    title: 'Slide under 10 barriers',
    target: 10,
    progress: 0,
    rewardPts: 350,
    rewardCoins: 120,
    completed: false,
  },
  {
    id: 'm_magnets_3',
    title: 'Collect 3 TTT Magnets',
    target: 3,
    progress: 0,
    rewardPts: 400,
    rewardCoins: 150,
    completed: false,
  },
  {
    id: 'm_trains_5',
    title: 'Avoid 5 oncoming trains',
    target: 5,
    progress: 0,
    rewardPts: 450,
    rewardCoins: 180,
    completed: false,
  },
  {
    id: 'm_clean_60s',
    title: 'Run for 60 seconds without colliding',
    target: 60,
    progress: 0,
    rewardPts: 500,
    rewardCoins: 200,
    completed: false,
  },
  {
    id: 'm_single_50',
    title: 'Collect 50 TTT coins in one run',
    target: 50,
    progress: 0,
    rewardPts: 400,
    rewardCoins: 150,
    completed: false,
  },
];

function loadSavedMissions(): DailyMission[] {
  if (typeof window === 'undefined') return DEFAULT_MISSIONS;
  try {
    const raw = localStorage.getItem('outstation_missions_v2');
    if (!raw) return DEFAULT_MISSIONS;
    const saved = JSON.parse(raw) as DailyMission[];
    return DEFAULT_MISSIONS.map((def) => {
      const match = saved.find((s) => s.id === def.id);
      return match ? { ...def, progress: match.progress, completed: match.completed } : def;
    });
  } catch {
    return DEFAULT_MISSIONS;
  }
}

function saveMissionsToStorage(missions: DailyMission[]) {
  try {
    localStorage.setItem('outstation_missions_v2', JSON.stringify(missions));
  } catch {
    // Ignore storage quota errors
  }
}

function getInitialChallenge(): ChallengeBannerInfo | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const cScore = Number(params.get('challengeScore') || '0');
  const cRunner = params.get('runner') || 'Bhuvan';
  if (cScore > 0) {
    return { targetScore: cScore, challengerRunner: cRunner };
  }
  return null;
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  screen: 'home',
  activeModal: 'none',
  cameraMode: 'idol_34',
  showMiniSpotify: false,

  showChatDrawer: false,
  activeChatTab: 'global',
  unreadChatCount: 0,
  activeTeam: null,
  teamMultiplier: 1.0,
  teamCountdownSec: 0,
  pendingInviteTeamCode: null,

  score: 0,
  bestScore: Number(localStorage.getItem('outstation_best_score') || '0'),
  distanceM: 0,
  runTimeSec: 0,
  collisionFreeTimeSec: 0,
  notesCollected: 0,
  totalMetroCoins: Number(localStorage.getItem('outstation_metro_coins') || '0'),
  mysteryTicketsCollected: 0,
  lastMysteryReward: null,
  unboxedRewardsHistory: [],
  multiplier: 1,
  speed: INITIAL_RUN_SPEED,

  activeMemberIndex: 0,
  nextMemberIndex: 1,
  relayTimerSec: 35,
  inBatonZone: false,
  handoffAnimProgress: 0,
  relaysCompleted: 0,
  abilityActiveSec: 0,
  abilityCooldownSec: 0,
  trolleyActiveSec: 0,
  coinReactTimer: 0,
  powerUpReactTimer: 0,
  shieldBreakTimer: 0,

  stumbles: 0,
  kiwiProximity: 0.22,
  kiwiPouncing: false,
  screenShake: 0,
  hitFlashTimer: 0,
  lastCollisionReason: null,

  activePowerUps: {
    chai_speed: 0,
    headphones_magnet: 0,
    pick_multiplier: 0,
    shield_powerup: 0,
  },

  currentZoneId: 'local_platform',
  runStartZoneIndex: 0,
  hasUserSelectedZone: false,
  runSeed: 1,
  unlockedZones: [
    'local_platform',
    'rail_yard',
    'rural_track',
    'riverside_bridge',
    'tunnel',
    'city_outskirts',
    'metro_terminal',
  ],
  stationAnnouncement: null,

  currentTrackIndex: 0,
  shuffleSongs: false,
  sessionStreamsCount: Number(sessionStorage.getItem('outstation_session_streams') || '0'),
  totalStreamsCount: Number(localStorage.getItem('outstation_total_streams') || '0'),
  isSpotifyAuthenticated: false,
  isSpotifyPremiumSDK: false,
  isMusicPlaying: false,
  beatCombo: 0,
  lastBeatFeedback: null,

  sfxEnabled: true,
  announcementsEnabled: true,
  hapticsEnabled: true,
  dailyMissions: loadSavedMissions(),
  challengeBanner: getInitialChallenge(),

  setScreen: (screen) => set({ screen }),
  setActiveModal: (activeModal) => set({ activeModal }),

  cycleCameraMode: () => {
    const order: CameraAngleMode[] = ['idol_34', 'front_stage', 'chase'];
    const next = order[(order.indexOf(get().cameraMode) + 1) % order.length];
    const labels: Record<CameraAngleMode, string> = {
      idol_34: 'CAMERA: 3/4 IDOL ACTION CAM',
      front_stage: 'CAMERA: FRONT FACE IDOL CAM',
      chase: 'CAMERA: CLASSIC CHASE CAM',
    };
    set({ cameraMode: next, lastBeatFeedback: labels[next] });
  },

  toggleMiniSpotify: () => set({ showMiniSpotify: !get().showMiniSpotify }),

  toggleChatDrawer: (tab) => {
    const state = get();
    const nextOpen = tab ? (state.showChatDrawer && state.activeChatTab === tab ? false : true) : !state.showChatDrawer;
    set({
      showChatDrawer: nextOpen,
      activeChatTab: tab || state.activeChatTab,
      unreadChatCount: nextOpen ? 0 : state.unreadChatCount,
    });
  },

  setChatDrawerOpen: (open, tab) =>
    set((s) => ({
      showChatDrawer: open,
      activeChatTab: tab || s.activeChatTab,
      unreadChatCount: open ? 0 : s.unreadChatCount,
    })),

  setActiveChatTab: (activeChatTab) => set({ activeChatTab, unreadChatCount: 0 }),

  incrementUnreadChat: (delta = 1) =>
    set((s) => ({
      unreadChatCount: s.showChatDrawer ? 0 : Math.min(99, s.unreadChatCount + Math.max(1, delta)),
    })),

  clearUnreadChat: () => set({ unreadChatCount: 0 }),

  setActiveTeam: (team) =>
    set((s) => ({
      activeTeam: team,
      teamMultiplier: team ? Math.max(1, team.teamMultiplier || 1) : 1.0,
      activeChatTab: !team && s.activeChatTab === 'team' ? 'global' : s.activeChatTab,
    })),

  setTeamCountdownSec: (teamCountdownSec) => set({ teamCountdownSec }),

  setPendingInviteTeamCode: (pendingInviteTeamCode) => set({ pendingInviteTeamCode }),

  selectStartingMember: (index) => {
    const clamped =
      ((index % MEMBERS_CONFIG.length) + MEMBERS_CONFIG.length) % MEMBERS_CONFIG.length;
    set({
      activeMemberIndex: clamped,
      nextMemberIndex: (clamped + 1) % MEMBERS_CONFIG.length,
    });
  },

  startGame: (sharedTrack) => {
    const state = get();
    const startMember = state.activeMemberIndex;
    const announcement = sfx.playStationAnnouncement();

    // Starting or ending a run NEVER reloads, changes, or stops the currently playing song!
    // Music plays continuously across Lobby, Gameplay, Pause, and Game Over.

    // Reset single-run missions if not yet completed
    const refreshedMissions = state.dailyMissions.map((m) =>
      m.id === 'm_single_50' && !m.completed ? { ...m, progress: 0 } : m
    );

    // Choose starting map & shared seed:
    // 1. If explicit sharedTrack OR player is in an active Team Squad, ALWAYS stay locked on the squad's
    //    exact shared startZoneIndex & runSeed so teammates never desync onto different tracks!
    // 2. Else if user explicitly clicked a zone in the lobby, start in that zone.
    // 3. Otherwise pick a fresh random starting map different from the previous run.
    const effectiveShared =
      sharedTrack ||
      (state.activeTeam
        ? {
            runSeed: state.activeTeam.runSeed,
            startZoneIndex: state.activeTeam.startZoneIndex,
          }
        : undefined);

    let startZoneIndex = STATION_ZONES.findIndex((z) => z.id === state.currentZoneId);
    if (startZoneIndex < 0) startZoneIndex = 0;

    if (typeof effectiveShared?.startZoneIndex === 'number') {
      startZoneIndex =
        ((Math.floor(effectiveShared.startZoneIndex) % STATION_ZONES.length) +
          STATION_ZONES.length) %
        STATION_ZONES.length;
    } else if (!state.hasUserSelectedZone) {
      const candidateIndices = STATION_ZONES.map((_, i) => i).filter(
        (i) => i !== state.runStartZoneIndex
      );
      startZoneIndex =
        candidateIndices[Math.floor(Math.random() * candidateIndices.length)] ?? 0;
    }

    const catchUpDist = Math.max(0, Math.floor(effectiveShared?.catchUpDistanceM || 0));
    const currentZoneAtDistIdx =
      (startZoneIndex + Math.floor(catchUpDist / 140)) % STATION_ZONES.length;
    const startZoneCfg = STATION_ZONES[currentZoneAtDistIdx] || STATION_ZONES[0];
    const nextRunSeed =
      typeof effectiveShared?.runSeed === 'number' && effectiveShared.runSeed > 0
        ? Math.floor(effectiveShared.runSeed)
        : state.runSeed + 1 + Math.floor(Math.random() * 10000);

    set({
      screen: 'playing',
      activeModal: 'none',
      score: 0,
      distanceM: catchUpDist,
      runTimeSec: 0,
      collisionFreeTimeSec: 0,
      notesCollected: 0,
      mysteryTicketsCollected: 0,
      lastMysteryReward: null,
      unboxedRewardsHistory: [],
      multiplier: 1,
      speed: INITIAL_RUN_SPEED,
      activeMemberIndex: startMember,
      nextMemberIndex: (startMember + 1) % MEMBERS_CONFIG.length,
      relayTimerSec: 35,
      inBatonZone: false,
      handoffAnimProgress: 0,
      relaysCompleted: 0,
      abilityActiveSec: 0,
      abilityCooldownSec: 0,
      trolleyActiveSec: 0,
      coinReactTimer: 0,
      powerUpReactTimer: 0,
      shieldBreakTimer: 0,
      stumbles: 0,
      kiwiProximity: 0.22,
      kiwiPouncing: false,
      screenShake: 0,
      hitFlashTimer: 0,
      lastCollisionReason: null,
      activePowerUps: {
        chai_speed: 0,
        headphones_magnet: 0,
        pick_multiplier: 0,
        // Brief 3s safety shield when rejoining a live squad mid-run so you never spawn directly into an obstacle
        shield_powerup: catchUpDist > 0 ? 3 : 0,
      },
      dailyMissions: refreshedMissions,
      currentZoneId: startZoneCfg.id,
      runStartZoneIndex: startZoneIndex,
      hasUserSelectedZone: false,
      runSeed: nextRunSeed,
      stationAnnouncement: announcement,
      beatCombo: 0,
      lastBeatFeedback: `🚂 ${startZoneCfg.blueprintTag}: ${startZoneCfg.stationBoardHindi} • ${startZoneCfg.stationBoardEnglish}`,
    });
  },

  pauseGame: () => set({ screen: 'paused' }),
  resumeGame: () => set({ screen: 'playing' }),

  endGame: () => {
    const state = get();
    const finalScore = Math.floor(state.score);
    const newBest = Math.max(finalScore, state.bestScore);
    localStorage.setItem('outstation_best_score', String(newBest));
    saveMissionsToStorage(state.dailyMissions);
    sfx.playGameOver();

    // Automatically push this run's score to the multi-user global leaderboard on every run completion!
    const activeMember = MEMBERS_CONFIG[state.activeMemberIndex] || MEMBERS_CONFIG[0];
    void autoSyncRunScoreToLeaderboard({
      score: Math.max(finalScore, newBest),
      distanceM: Math.max(Math.floor(state.distanceM), Math.floor(newBest / 12)),
      favoriteMember: activeMember.fullName,
      songsStreamed: state.totalStreamsCount,
    });

    set({
      screen: 'gameover',
      bestScore: newBest,
      kiwiPouncing: false,
    });
  },

  triggerMoveLeft: () => runnerControlsBridge.moveLeft(),
  triggerMoveRight: () => runnerControlsBridge.moveRight(),
  triggerJump: () => runnerControlsBridge.jump(),
  triggerSlide: () => runnerControlsBridge.slide(),

  tickRunFrame: (dt, _extraScore, extraDistance) => {
    const state = get();
    if (state.screen !== 'playing' || state.kiwiPouncing) return;

    const chai = Math.max(0, state.activePowerUps.chai_speed - dt);
    const magnet = Math.max(0, state.activePowerUps.headphones_magnet - dt);
    const pick = Math.max(0, state.activePowerUps.pick_multiplier - dt);
    const shieldPw = Math.max(0, state.activePowerUps.shield_powerup - dt);

    const abilityActive = Math.max(0, state.abilityActiveSec - dt);
    const abilityCd = Math.max(0, state.abilityCooldownSec - dt);
    const prevTrolley = state.trolleyActiveSec;
    const trolleyActive = Math.max(0, prevTrolley - dt);
    const trolleyJustFinished = prevTrolley > 0 && trolleyActive <= 0;

    const coinReact = Math.max(0, state.coinReactTimer - dt);
    const powerUpReact = Math.max(0, state.powerUpReactTimer - dt);
    const shieldBreak = Math.max(0, state.shieldBreakTimer - dt);
    const hitFlash = Math.max(0, state.hitFlashTimer - dt * 2.2);

    const newRunTime = state.runTimeSec + dt;
    const newCleanTime = state.collisionFreeTimeSec + dt;

    // Keep the player's chosen member for the entire run (never auto-switch mid-run!)
    const relayTimer = state.relayTimerSec;
    const inBatonZone = false;
    const handoffAnim = Math.max(0, state.handoffAnimProgress - dt * 0.85);

    // Section 6D & Section 8: Score Multiplier doubles distance-based score during its active period
    const mult = pick > 0 ? 2 : 1;

    // Section 4 Speed Progression:
    // Starts at 10.0 units/sec, increases smoothly with time (+0.15 per 10s) and distance up to MAX_RUN_SPEED = 22.0
    const newDistance = state.distanceM + extraDistance;
    const timeAccel = (newRunTime / 10) * 0.15;
    const distAccel = Math.pow(newDistance / 115, 0.85) * 1.15;
    const baseSpeed = Math.min(MAX_RUN_SPEED, INITIAL_RUN_SPEED + timeAccel + distAccel);

    const stumblePenalty = hitFlash > 0.2 ? 0.72 : 1.0;
    const effectiveSpeed =
      baseSpeed *
      stumblePenalty *
      (chai > 0 ? 1.36 : trolleyActive > 0 ? 1.18 : 1.0);

    const zoneOffsetSteps = Math.floor(Math.max(0, newDistance) / 140);
    const nextZoneIdx = (state.runStartZoneIndex + zoneOffsetSteps) % STATION_ZONES.length;
    const nextZoneCfg = STATION_ZONES[nextZoneIdx] || STATION_ZONES[0];
    const nextZone: ZoneId = nextZoneCfg.id;
    const zoneChanged = nextZone !== state.currentZoneId;

    const targetProx = state.stumbles === 0 ? 0.22 : state.stumbles === 1 ? 0.84 : 1.0;
    const newProx = state.kiwiProximity + (targetProx - state.kiwiProximity) * Math.min(1, dt * 4);

    // Real-time distance score: 1 point per metre * multiplier * Team Co-Op Multiplier (+250 bonus on finishing a Trolley sequence)
    const effectiveMult = mult * (state.teamMultiplier || 1.0);
    const distancePoints = extraDistance * effectiveMult;
    let missionBonusScore = trolleyJustFinished ? 250 * effectiveMult : 0;
    let missionBonusCoins = 0;
    let completedMissionTitle = '';

    // Update distance & 60s clean-run missions ONLY when integer progress changes (avoids per-frame GC churn)
    const floorDist = Math.floor(newDistance);
    const floorClean = Math.floor(newCleanTime);
    const needsMissionUpdate = state.dailyMissions.some(
      (m) =>
        !m.completed &&
        ((m.id === 'm_dist_1000' && Math.min(m.target, floorDist) !== m.progress) ||
          (m.id === 'm_clean_60s' && Math.min(m.target, floorClean) !== m.progress))
    );

    const updatedMissions = needsMissionUpdate
      ? state.dailyMissions.map((m) => {
          if (m.completed) return m;
          if (m.id === 'm_dist_1000') {
            const progress = Math.min(m.target, floorDist);
            const completed = progress >= m.target;
            if (completed) {
              missionBonusScore += m.rewardPts;
              missionBonusCoins += m.rewardCoins;
              completedMissionTitle = m.title;
            }
            return { ...m, progress, completed };
          }
          if (m.id === 'm_clean_60s') {
            const progress = Math.min(m.target, floorClean);
            const completed = progress >= m.target;
            if (completed) {
              missionBonusScore += m.rewardPts;
              missionBonusCoins += m.rewardCoins;
              completedMissionTitle = m.title;
            }
            return { ...m, progress, completed };
          }
          return m;
        })
      : state.dailyMissions;

    if (completedMissionTitle) {
      sfx.playMissionComplete();
      saveMissionsToStorage(updatedMissions);
    }

    const newTotalCoins = state.totalMetroCoins + missionBonusCoins;
    if (missionBonusCoins > 0) {
      localStorage.setItem('outstation_metro_coins', String(newTotalCoins));
    }

    const currentScore = state.score + distancePoints + missionBonusScore;
    const newBest = Math.max(state.bestScore, Math.floor(currentScore));

    set({
      score: currentScore,
      bestScore: newBest,
      distanceM: newDistance,
      runTimeSec: newRunTime,
      collisionFreeTimeSec: newCleanTime,
      totalMetroCoins: newTotalCoins,
      multiplier: mult,
      speed: effectiveSpeed,
      relayTimerSec: relayTimer,
      inBatonZone,
      handoffAnimProgress: handoffAnim,
      abilityActiveSec: abilityActive,
      abilityCooldownSec: abilityCd,
      trolleyActiveSec: trolleyActive,
      coinReactTimer: coinReact,
      powerUpReactTimer: powerUpReact,
      shieldBreakTimer: shieldBreak,
      kiwiProximity: newProx,
      screenShake: Math.max(0, state.screenShake - dt * 2.8),
      hitFlashTimer: hitFlash,
      currentZoneId: nextZone,
      dailyMissions: updatedMissions,
      lastBeatFeedback: completedMissionTitle
        ? `🏆 MISSION COMPLETE: ${completedMissionTitle.toUpperCase()} (+${missionBonusCoins} TTT COINS!)`
        : trolleyJustFinished
        ? `🛤️ RAIL TROLLEY SEQUENCE COMPLETE! +250 BONUS SCORE!`
        : zoneChanged
        ? `🚂 ${nextZoneCfg.blueprintTag}: ${nextZoneCfg.stationBoardHindi} • ${nextZoneCfg.stationBoardEnglish}`
        : state.lastBeatFeedback,
      activePowerUps: {
        chai_speed: chai,
        headphones_magnet: magnet,
        pick_multiplier: pick,
        shield_powerup: shieldPw,
      },
    });
  },

  collectItem: (kind) => {
    const state = get();
    sfx.playCollect(kind);

    if (kind === 'ticket') {
      const possibleRewards: MysteryTicketReward[] = [
        {
          id: 'jackpot_coins',
          title: 'TATKAL TTT COIN JACKPOT!',
          description: '+25 TTT Coins & +250 Bonus Score',
          icon: '🪙',
        },
        {
          id: 'free_magnet',
          title: 'TTT MAGNET ACTIVATED!',
          description: '10s Magnetic Coin Pull Across All 3 Tracks',
          icon: '🧲',
        },
        {
          id: 'kiwi_repel',
          title: 'BLUE & GOLD SHIELD ACTIVATED!',
          description: '1-Hit Collision Protection & Pushes Kiwi Back',
          icon: '🛡️',
        },
        {
          id: 'super_multiplier',
          title: '2X SCORE MULTIPLIER!',
          description: '15s Double Distance Score Activated',
          icon: '✨',
        },
      ];
      const reward =
        possibleRewards[
          (state.mysteryTicketsCollected + Math.floor(state.distanceM)) % possibleRewards.length
        ];

      const extraCoins = reward.id === 'jackpot_coins' ? 25 : 5;
      const newCoins = state.notesCollected + extraCoins;
      const newTotalWallet = state.totalMetroCoins + extraCoins;
      localStorage.setItem('outstation_metro_coins', String(newTotalWallet));

      const updatedPowerUps = { ...state.activePowerUps };
      if (reward.id === 'free_magnet') updatedPowerUps.headphones_magnet = 10;
      if (reward.id === 'kiwi_repel') updatedPowerUps.shield_powerup = 12;
      if (reward.id === 'super_multiplier') updatedPowerUps.pick_multiplier = 15;

      const newStumbles =
        reward.id === 'kiwi_repel' ? Math.max(0, state.stumbles - 1) : state.stumbles;

      set({
        score: state.score + 250 * state.multiplier,
        notesCollected: newCoins,
        totalMetroCoins: newTotalWallet,
        mysteryTicketsCollected: state.mysteryTicketsCollected + 1,
        lastMysteryReward: reward,
        unboxedRewardsHistory: [...state.unboxedRewardsHistory, reward],
        activePowerUps: updatedPowerUps,
        stumbles: newStumbles,
        powerUpReactTimer: 0.55,
        lastBeatFeedback: `🎫 MYSTERY TICKET: ${reward.title} (${reward.description})`,
      });
      return;
    }

    // Section 5 & Section 6D: Every TTT coin increases the coin counter by 1 (never doubled by score multiplier!)
    const addCoins = kind === 'note' ? 1 : 5;
    const newCoins = state.notesCollected + addCoins;
    let newTotalWallet = state.totalMetroCoins + addCoins;
    let bonusPts = 0;
    let completedTitle = '';

    const missions = state.dailyMissions.map((m) => {
      if (m.completed) return m;
      if (m.id === 'm_coins_100') {
        const progress = Math.min(m.target, m.progress + addCoins);
        const completed = progress >= m.target;
        if (completed) {
          bonusPts += m.rewardPts;
          newTotalWallet += m.rewardCoins;
          completedTitle = m.title;
        }
        return { ...m, progress, completed };
      }
      if (m.id === 'm_single_50') {
        const progress = Math.min(m.target, newCoins);
        const completed = progress >= m.target;
        if (completed) {
          bonusPts += m.rewardPts;
          newTotalWallet += m.rewardCoins;
          completedTitle = m.title;
        }
        return { ...m, progress, completed };
      }
      return m;
    });

    localStorage.setItem('outstation_metro_coins', String(newTotalWallet));
    if (completedTitle) {
      sfx.playMissionComplete();
      saveMissionsToStorage(missions);
    }

    set({
      score: state.score + bonusPts,
      notesCollected: newCoins,
      totalMetroCoins: newTotalWallet,
      coinReactTimer: 0.28,
      dailyMissions: missions,
      lastBeatFeedback: completedTitle
        ? `🏆 MISSION COMPLETE: ${completedTitle.toUpperCase()}!`
        : state.lastBeatFeedback,
    });
  },

  activatePowerUp: (powerUp) => {
    const state = get();
    const soundKindMap: Record<
      PowerUpType,
      'magnet' | 'speed_boost' | 'shield' | 'score_multiplier'
    > = {
      headphones_magnet: 'magnet',
      chai_speed: 'speed_boost',
      shield_powerup: 'shield',
      pick_multiplier: 'score_multiplier',
    };
    sfx.playPowerUpActivate(soundKindMap[powerUp]);

    // Section 6 Durations: Magnet = 10s, Speed Boost = 7s, Shield = 12s (or 1 hit), Multiplier = 15s
    const durations: Record<PowerUpType, number> = {
      headphones_magnet: 10,
      chai_speed: 7,
      shield_powerup: 12,
      pick_multiplier: 15,
    };
    const labels: Record<PowerUpType, string> = {
      headphones_magnet: '🧲 TTT MAGNET (10s) — ATTRACTS COINS ACROSS ALL 3 LANES!',
      chai_speed: '👟 SPEED BOOST (7s) — TURBO SPRINT & OBSTACLE PROTECTION!',
      shield_powerup: '🛡️ SHIELD (12s) — PROTECTS AGAINST 1 COLLISION!',
      pick_multiplier: '✨ x2 SCORE MULTIPLIER (15s) — DOUBLE DISTANCE SCORE!',
    };

    let bonusPts = 0;
    let bonusCoins = 0;
    let completedTitle = '';
    const missions = state.dailyMissions.map((m) => {
      if (!m.completed && m.id === 'm_magnets_3' && powerUp === 'headphones_magnet') {
        const progress = Math.min(m.target, m.progress + 1);
        const completed = progress >= m.target;
        if (completed) {
          bonusPts += m.rewardPts;
          bonusCoins += m.rewardCoins;
          completedTitle = m.title;
        }
        return { ...m, progress, completed };
      }
      return m;
    });

    if (completedTitle) {
      sfx.playMissionComplete();
    }
    saveMissionsToStorage(missions);

    const newTotalCoins = state.totalMetroCoins + bonusCoins;
    if (bonusCoins > 0) {
      localStorage.setItem('outstation_metro_coins', String(newTotalCoins));
    }

    const newStumbles =
      powerUp === 'chai_speed' || powerUp === 'shield_powerup'
        ? Math.max(0, state.stumbles - 1)
        : state.stumbles;

    set({
      activePowerUps: {
        ...state.activePowerUps,
        [powerUp]: durations[powerUp],
      },
      stumbles: newStumbles,
      score: state.score + bonusPts,
      totalMetroCoins: newTotalCoins,
      powerUpReactTimer: 0.55,
      dailyMissions: missions,
      lastBeatFeedback: completedTitle
        ? `🏆 MISSION COMPLETE: ${completedTitle.toUpperCase()}!`
        : labels[powerUp],
    });
  },

  activateTrolleySequence: () => {
    const state = get();
    sfx.playPowerUpActivate('trolley');
    set({
      trolleyActiveSec: 12,
      powerUpReactTimer: 0.55,
      lastBeatFeedback:
        '🛤️ RAIL RUSH TROLLEY SEQUENCE (12s) — RIDE THE MAINTENANCE CART & COLLECT TTT COINS!',
    });
  },

  recordObstacleAction: (action) => {
    const state = get();
    const targetMissionId =
      action === 'jump_obstacle'
        ? 'm_jump_15'
        : action === 'slide_barrier'
        ? 'm_slide_10'
        : 'm_trains_5';

    let bonusPts = 0;
    let bonusCoins = 0;
    let completedTitle = '';

    const missions = state.dailyMissions.map((m) => {
      if (!m.completed && m.id === targetMissionId) {
        const progress = Math.min(m.target, m.progress + 1);
        const completed = progress >= m.target;
        if (completed) {
          bonusPts += m.rewardPts;
          bonusCoins += m.rewardCoins;
          completedTitle = m.title;
        }
        return { ...m, progress, completed };
      }
      return m;
    });

    saveMissionsToStorage(missions);
    if (completedTitle) {
      sfx.playMissionComplete();
    }

    const newTotalCoins = state.totalMetroCoins + bonusCoins;
    if (bonusCoins > 0) {
      localStorage.setItem('outstation_metro_coins', String(newTotalCoins));
    }

    set({
      score: state.score + bonusPts,
      totalMetroCoins: newTotalCoins,
      dailyMissions: missions,
      lastBeatFeedback: completedTitle
        ? `🏆 MISSION COMPLETE: ${completedTitle.toUpperCase()} (+${bonusCoins} TTT COINS!)`
        : state.lastBeatFeedback,
    });
  },

  triggerMemberAbility: () => {
    // Individual character superpowers removed per user specification; only track power-ups apply.
  },

  setInBatonZone: () => set({ inBatonZone: false }),

  triggerBatonHandoff: () => {
    // Disabled: player runs exclusively with the member they selected without switching mid-run
  },

  registerStumble: (fatal = false, reason = 'CRASHED INTO OBSTACLE!') => {
    const state = get();
    if (state.kiwiPouncing) return;

    // Section 6C: Check if Shield power-up is active
    const hasPowerUpShield = state.activePowerUps.shield_powerup > 0;

    if (hasPowerUpShield) {
      sfx.playShieldBreak();
      set({
        activePowerUps: {
          ...state.activePowerUps,
          shield_powerup: 0,
        },
        shieldBreakTimer: 0.7,
        screenShake: 0.45,
        hitFlashTimer: 0.3,
        lastBeatFeedback: `🛡️ SHIELD BROKE & PROTECTED YOU FROM COLLISION! KEEP RUNNING!`,
      });
      return;
    }

    // If riding the Rail Rush Maintenance Trolley, hitting a non-train obstacle knocks you out of the trolley safely!
    if (state.trolleyActiveSec > 0 && !fatal) {
      sfx.playShieldBreak();
      set({
        trolleyActiveSec: 0,
        shieldBreakTimer: 0.65,
        screenShake: 0.5,
        hitFlashTimer: 0.35,
        lastBeatFeedback: `🛤️ TROLLEY ABSORBED THE IMPACT — BACK ON FOOT!`,
      });
      return;
    }

    const nextStumbles = fatal ? 2 : state.stumbles + 1;
    if (nextStumbles >= 2) {
      sfx.playKiwiMeow(true);
      set({
        stumbles: 2,
        collisionFreeTimeSec: 0,
        kiwiProximity: 1.0,
        kiwiPouncing: true,
        screenShake: 1.2,
        hitFlashTimer: 1.0,
        lastCollisionReason: reason,
        lastBeatFeedback: `💥 ${reason} — RUN ENDED! 🐾`,
      });
      setTimeout(() => {
        if (get().kiwiPouncing) {
          get().endGame();
        }
      }, 1250);
    } else {
      sfx.playStumble();
      set({
        stumbles: 1,
        collisionFreeTimeSec: 0,
        kiwiProximity: 0.85,
        screenShake: 0.85,
        hitFlashTimer: 0.75,
        beatCombo: 0,
        lastCollisionReason: reason,
        lastBeatFeedback: `⚠️ ${reason} — KIWI IS CHASING AT YOUR HEELS!`,
      });
    }
  },

  tapBeat: (beatPhaseAccuracy) => {
    const state = get();
    const isGood = beatPhaseAccuracy >= 0.55;
    sfx.playBeatHit(isGood);

    if (isGood) {
      const newCombo = state.beatCombo + 1;
      const bonus =
        (beatPhaseAccuracy > 0.82 ? 40 : 25) * Math.min(4, 1 + Math.floor(newCombo / 3));

      set({
        score: state.score + bonus,
        beatCombo: newCombo,
        abilityCooldownSec: Math.max(0, state.abilityCooldownSec - 1.5),
        lastBeatFeedback:
          beatPhaseAccuracy > 0.82
            ? `🎵 PERFECT BEAT! x${newCombo} (+${bonus})`
            : `🎵 ON BEAT! x${newCombo} (+${bonus})`,
      });
    } else {
      set({
        beatCombo: 0,
        lastBeatFeedback: 'OFF BEAT',
      });
    }
  },

  selectTrack: (index, countAsStream = false) => {
    const state = get();
    const clamped =
      ((index % OUTSTATION_TRACKS.length) + OUTSTATION_TRACKS.length) % OUTSTATION_TRACKS.length;
    const track = OUTSTATION_TRACKS[clamped];

    spotifyControllerBridge.loadAndPlayTrack(track.spotifyUri);

    // Songs are 100% independent of maps/themes — selecting a song never changes currentZoneId!
    set({
      currentTrackIndex: clamped,
      lastBeatFeedback: `🎧 STREAMING "${track.title.toUpperCase()}" BY OUTSTATION`,
    });

    if (countAsStream) {
      get().incrementStreamCount(1);
    }
  },

  nextTrack: () => {
    const state = get();
    if (state.shuffleSongs) {
      get().shuffleNextTrack();
      return;
    }
    const nextIdx = (state.currentTrackIndex + 1) % OUTSTATION_TRACKS.length;
    get().selectTrack(nextIdx, false);
  },

  shuffleNextTrack: () => {
    const state = get();
    const candidates = OUTSTATION_TRACKS.map((_, i) => i).filter(
      (i) => i !== state.currentTrackIndex
    );
    const randomIdx =
      candidates[Math.floor(Math.random() * candidates.length)] ??
      (state.currentTrackIndex + 1) % OUTSTATION_TRACKS.length;
    get().selectTrack(randomIdx, false);
  },

  toggleShuffleSongs: () => {
    const nextShuffle = !get().shuffleSongs;
    set({
      shuffleSongs: nextShuffle,
      lastBeatFeedback: nextShuffle
        ? '🔀 SHUFFLE ON — CONTINUOUSLY SHUFFLING ALL 12 OUTSTATION SONGS'
        : '🔁 CONTINUOUS QUEUE — PLAYING ALL 12 OUTSTATION SONGS IN ORDER',
    });
  },

  incrementStreamCount: (delta = 1) => {
    const step = Math.max(1, Math.floor(delta || 1));
    const state = get();
    const newSession = state.sessionStreamsCount + step;
    const newTotal = state.totalStreamsCount + step;
    try {
      sessionStorage.setItem('outstation_session_streams', String(newSession));
      localStorage.setItem('outstation_total_streams', String(newTotal));
    } catch {
      // Ignore storage error
    }
    set({
      sessionStreamsCount: newSession,
      totalStreamsCount: newTotal,
    });

    // Immediately sync cumulative stream count to the global cloud leaderboard (even if score === 0!)
    const activeMember = getActiveMember(state);
    syncStreamToLeaderboard({
      streamDelta: step,
      totalStreamsCount: newTotal,
      score: Math.max(Math.floor(state.score), state.bestScore),
      distanceM: Math.max(Math.floor(state.distanceM), Math.floor(state.bestScore / 12)),
      favoriteMember: activeMember.fullName,
      onCloudStreamsSynced: (cloudStreams) => {
        get().hydrateCloudStreamCount(cloudStreams);
      },
    });
  },

  hydrateCloudStreamCount: (cloudStreams) => {
    const safeCloud = Math.max(0, Math.floor(cloudStreams || 0));
    const state = get();
    if (safeCloud > state.totalStreamsCount) {
      try {
        localStorage.setItem('outstation_total_streams', String(safeCloud));
      } catch {
        // Ignore storage error
      }
      set({ totalStreamsCount: safeCloud });
    }
  },

  setSpotifyStatus: (isSpotifyAuthenticated, isSpotifyPremiumSDK, isMusicPlaying) =>
    set({ isSpotifyAuthenticated, isSpotifyPremiumSDK, isMusicPlaying }),

  setCurrentZone: (currentZoneId) => {
    const idx = STATION_ZONES.findIndex((z) => z.id === currentZoneId);
    set({
      currentZoneId,
      runStartZoneIndex: idx >= 0 ? idx : 0,
      hasUserSelectedZone: true,
    });
  },

  triggerAnnouncement: (text) => {
    const line = sfx.playStationAnnouncement(text);
    set({ stationAnnouncement: line });
  },

  toggleSetting: (key) => {
    const state = get();
    if (key === 'sfx') {
      const next = !state.sfxEnabled;
      sfx.setSettings({ sfx: next });
      set({ sfxEnabled: next });
    } else if (key === 'announcements') {
      const next = !state.announcementsEnabled;
      sfx.setSettings({ announcements: next });
      set({ announcementsEnabled: next });
    } else if (key === 'haptics') {
      const next = !state.hapticsEnabled;
      sfx.setSettings({ haptics: next });
      set({ hapticsEnabled: next });
    }
  },
}));

export function getActiveMember(state: { activeMemberIndex: number }): BandMemberConfig {
  return MEMBERS_CONFIG[state.activeMemberIndex] || MEMBERS_CONFIG[0];
}

export function getNextMember(state: { nextMemberIndex: number }): BandMemberConfig {
  return MEMBERS_CONFIG[state.nextMemberIndex] || MEMBERS_CONFIG[1];
}

export function getActiveTrack(state: { currentTrackIndex: number }): OutStationTrackConfig {
  return OUTSTATION_TRACKS[state.currentTrackIndex] || OUTSTATION_TRACKS[0];
}
