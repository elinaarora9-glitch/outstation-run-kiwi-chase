import React, { useRef, useMemo, useEffect, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { STATION_ZONES, StationZoneConfig, ZoneId } from '../../config/themes';
import { MEMBERS_CONFIG } from '../../config/members';
import {
  useGameStore,
  PowerUpType,
  runnerControlsBridge,
  liveRunnerTelemetry,
} from '../../state/gameStore';
import { RunnerModel, RunnerPhysicsState, LANES } from './RunnerModel';
import { KiwiCatModel } from './KiwiCatModel';
import { TeammateRunners3D } from './TeammateRunners3D';
import { sfx } from '../../services/soundEffects';
import {
  getTrackBedTexture,
  getPlatformDeckTexture,
  getStationSignboardTexture,
  getDepartureLEDTexture,
  getTrainSideTexture,
  getTrainFrontTexture,
  getBarrierStripeTexture,
  getGoldenCoinTexture,
  getVendorStallTexture,
  getBrickWallTexture,
  getBuildingFacadeTexture,
} from '../../services/railwayTextures';

/**
 * Section 3 Complete Obstacle Categories (A through H):
 * A. Railway barriers: 'barrier_low' (jump), 'barrier_tall' (full-height, switch lanes)
 * B. Station luggage: 'luggage_small' (jump), 'luggage_trolley' (large, switch lanes)
 * C. Railway poles & overhead beam: 'overhead_pole_beam' (slide under)
 * D. Station benches: 'station_bench' (jump or switch lanes)
 * E. Tea stalls & vendor carts: 'chai_cart' (stationary, switch lanes)
 * F. Incoming trains: 'stationary_train', 'moving_train' (oncoming with horn & lights), 'ramp_train'
 * G. Overhead obstacles: 'barrier_high' (low hanging railway sign/beam, slide under)
 * H. Railway crossings & special hazards: 'crossing_gate' (boom barrier, slide under)
 */
type ObstacleKind =
  | 'barrier_low'
  | 'barrier_tall'
  | 'luggage_small'
  | 'luggage_trolley'
  | 'overhead_pole_beam'
  | 'station_bench'
  | 'chai_cart'
  | 'stationary_train'
  | 'moving_train'
  | 'ramp_train'
  | 'barrier_high'
  | 'crossing_gate';

interface PooledObstacle {
  active: boolean;
  lane: number;
  z: number;
  kind: ObstacleKind;
  /** Number of coupled train coaches (1, 2, or 3) for varied train lengths */
  coachCount: number;
  passed: boolean;
  hornPlayed?: boolean;
}

/**
 * Section 5 & Section 6 Collectibles & Power-Ups:
 * - 'note': Embossed Golden TTT Coin
 * - 'headphones_magnet': A. TTT Magnet (Red-and-Gold Horseshoe Magnet, 10s)
 * - 'chai_speed': B. Speed Boost (Winged Running Shoe, 7s)
 * - 'shield_powerup': C. Shield (Blue-and-Gold Protective Shield, 12s or 1 hit)
 * - 'pick_multiplier': D. Score Multiplier (Glowing Golden x2, 15s)
 * - 'trolley_token': E. Rail Rush Maintenance Trolley Sequence (12s)
 * - 'ticket': Mystery Train Ticket Bonus
 */
type CollectibleKind =
  | 'note'
  | 'headphones_magnet'
  | 'chai_speed'
  | 'shield_powerup'
  | 'pick_multiplier'
  | 'trolley_token'
  | 'ticket';

interface PooledCollectible {
  active: boolean;
  lane: number;
  /** Custom world X so coin trails can curve smoothly between lanes around obstacles */
  baseX: number;
  x: number;
  y: number;
  z: number;
  kind: CollectibleKind;
}

interface ScatteringPigeon {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  scared: boolean;
}

interface PooledSideSegment {
  z: number;
  zoneId: ZoneId;
  variant: number;
}

interface PooledMidgroundChunk {
  z: number;
  variant: number;
}

interface PooledBackgroundChunk {
  z: number;
  variant: number;
}

interface PooledCloud {
  x: number;
  y: number;
  z: number;
  scale: number;
}

const OBSTACLE_POOL_SIZE = 18; // 9 pattern rows * 2 slots (primary + companion)
const COLLECTIBLE_POOL_SIZE = 54; // 9 pattern rows * 6 obstacle-anchored coins per row
const PIGEON_COUNT = 12;
const SLEEPER_COUNT = 60;
const OHE_POLE_PAIRS = 12;
const SIDE_SEGMENT_COUNT = 10;
const SIDE_SEGMENT_LENGTH = 12.5;
const MIDGROUND_CHUNK_COUNT = 10;
const MIDGROUND_CHUNK_LENGTH = 15.0;
const BACKGROUND_CHUNK_COUNT = 8;
const BACKGROUND_CHUNK_LENGTH = 20.0;
const CLOUD_COUNT = 12;
const TRAIN_ROOF_Y = 2.32;

/** Deterministic PRNG (Mulberry32) so all teammates launching a synchronized Team Squad Run share the exact same railway track & obstacles! */
function createSeededRng(seed: number): () => number {
  let a = (Math.floor(seed) || 1) >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const IndianRailwayTrainMesh: React.FC<{
  sideTex: THREE.CanvasTexture;
  frontTex: THREE.CanvasTexture;
  roofColor: string;
  hasRamp?: boolean;
  isOncoming?: boolean;
  coachCount?: number;
}> = ({
  sideTex,
  frontTex,
  roofColor,
  hasRamp = false,
  isOncoming = false,
  coachCount = 1,
}) => {
  const indices = Array.from({ length: Math.max(1, coachCount) }, (_, i) => i);
  return (
    <group>
      {indices.map((cIdx) => {
        const zOffset = -cIdx * 8.0;
        return (
          <group key={cIdx} position={[0, 0, zOffset]}>
            <mesh position={[0, 1.15, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.82, 2.15, 7.6]} />
              <meshStandardMaterial attach="material-0" map={sideTex} roughness={0.35} />
              <meshStandardMaterial attach="material-1" map={sideTex} roughness={0.35} />
              <meshStandardMaterial attach="material-2" color={roofColor} roughness={0.5} />
              <meshStandardMaterial attach="material-3" color="#0F172A" />
              <meshStandardMaterial attach="material-4" map={frontTex} roughness={0.3} />
              <meshStandardMaterial attach="material-5" map={frontTex} roughness={0.3} />
            </mesh>

            <mesh position={[0, 2.26, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry
                args={[0.91, 0.91, 7.58, 16, 1, false, -Math.PI / 2, Math.PI]}
              />
              <meshStandardMaterial color={roofColor} roughness={0.45} metalness={0.25} />
            </mesh>

            {[-2.2, 0, 2.2].map((rz, i) => (
              <mesh key={i} position={[0, 2.35, rz]}>
                <boxGeometry args={[0.95, 0.14, 1.1]} />
                <meshStandardMaterial color="#94A3B8" metalness={0.5} roughness={0.3} />
              </mesh>
            ))}

            {/* Dark Accordion Vestibule Coupler Between Coaches */}
            {cIdx > 0 && (
              <mesh position={[0, 1.12, 4.0]}>
                <boxGeometry args={[1.42, 1.88, 0.55]} />
                <meshStandardMaterial color="#1E293B" roughness={0.85} />
              </mesh>
            )}

            {cIdx === 0 && (
              <>
                <group position={[0, 2.42, -1.8]}>
                  <mesh position={[0, 0.35, 0]} rotation={[0, 0, 0.45]}>
                    <boxGeometry args={[0.06, 0.8, 0.4]} />
                    <meshStandardMaterial color="#F97316" />
                  </mesh>
                  <mesh position={[0, 0.72, 0]}>
                    <boxGeometry args={[1.2, 0.05, 0.12]} />
                    <meshStandardMaterial color="#E2E8F0" />
                  </mesh>
                </group>

                <mesh position={[-0.5, 0.95, 3.83]}>
                  <sphereGeometry args={[isOncoming ? 0.2 : 0.14, 10, 10]} />
                  <meshBasicMaterial color={isOncoming ? '#FFFFFF' : '#FEF08A'} />
                </mesh>
                <mesh position={[0.5, 0.95, 3.83]}>
                  <sphereGeometry args={[isOncoming ? 0.2 : 0.14, 10, 10]} />
                  <meshBasicMaterial color={isOncoming ? '#FFFFFF' : '#FEF08A'} />
                </mesh>
                {isOncoming && (
                  <mesh position={[0, 0.85, 4.9]} rotation={[-Math.PI / 2, 0, 0]}>
                    <coneGeometry args={[1.1, 2.2, 12, 1, true]} />
                    <meshBasicMaterial
                      color="#FEF08A"
                      transparent
                      opacity={0.32}
                      side={THREE.DoubleSide}
                    />
                  </mesh>
                )}
              </>
            )}
          </group>
        );
      })}

      {hasRamp && (
        <group position={[0, 0, 5.1]}>
          <mesh position={[0, 1.12, 0]} rotation={[0.68, 0, 0]} receiveShadow>
            <boxGeometry args={[1.76, 0.18, 3.4]} />
            <meshStandardMaterial color="#FACC15" roughness={0.5} />
          </mesh>
          <mesh position={[0, 1.22, 0.1]} rotation={[-Math.PI / 2 + 0.68, 0, 0]}>
            <planeGeometry args={[1.1, 2.4]} />
            <meshBasicMaterial color="#00FF66" />
          </mesh>
        </group>
      )}
    </group>
  );
};

export const StationWorld: React.FC = () => {
  const screen = useGameStore((s) => s.screen);
  const currentZoneId = useGameStore((s) => s.currentZoneId);
  const runSeed = useGameStore((s) => s.runSeed);
  const rngRef = useRef<() => number>(Math.random);
  const activeMemberIndex = useGameStore((s) => s.activeMemberIndex);
  const nextMemberIndex = useGameStore((s) => s.nextMemberIndex);
  const kiwiPouncing = useGameStore((s) => s.kiwiPouncing);
  const cameraMode = useGameStore((s) => s.cameraMode);

  const activeMember = MEMBERS_CONFIG[activeMemberIndex] || MEMBERS_CONFIG[0];
  const nextMember = MEMBERS_CONFIG[nextMemberIndex] || MEMBERS_CONFIG[1];
  const zoneConfig: StationZoneConfig =
    STATION_ZONES.find((z) => z.id === currentZoneId) || STATION_ZONES[0];

  const trackBedTex = useMemo(() => getTrackBedTexture(), []);
  const platformDeckTex = useMemo(() => getPlatformDeckTexture(), []);
  const brickWallTex = useMemo(() => getBrickWallTexture(), []);
  const departureLedTex = useMemo(() => getDepartureLEDTexture(), []);
  const barrierTex = useMemo(() => getBarrierStripeTexture(), []);
  const goldenCoinTex = useMemo(() => getGoldenCoinTexture(), []);

  const chaiStallTex = useMemo(() => getVendorStallTexture('chai'), []);
  const bookStallTex = useMemo(() => getVendorStallTexture('books'), []);
  const snackStallTex = useMemo(() => getVendorStallTexture('snacks'), []);

  const buildingTextures = useMemo(
    () => [
      getBuildingFacadeTexture(0),
      getBuildingFacadeTexture(1),
      getBuildingFacadeTexture(2),
      getBuildingFacadeTexture(3),
    ],
    []
  );

  const zoneSignboardTextures = useMemo(() => {
    const map = {} as Record<ZoneId, THREE.CanvasTexture>;
    STATION_ZONES.forEach((z) => {
      map[z.id] = getStationSignboardTexture(z.stationBoardHindi, z.stationBoardEnglish);
    });
    return map;
  }, []);

  const trainSideTex = useMemo(
    () => getTrainSideTexture(zoneConfig.trainLiveryPrimary, zoneConfig.trainLiveryStripe),
    [zoneConfig.trainLiveryPrimary, zoneConfig.trainLiveryStripe]
  );
  const trainFrontTex = useMemo(
    () => getTrainFrontTexture(zoneConfig.trainLiveryPrimary, zoneConfig.trainLiveryStripe),
    [zoneConfig.trainLiveryPrimary, zoneConfig.trainLiveryStripe]
  );

  const worldScrollRef = useRef({
    foreZ: 0,
    midZ: 0,
    farZ: 0,
    skyZ: 0,
  });

  // Pattern generator state ensuring guaranteed survivable route and fair power-up spacing
  const spawnerStateRef = useRef({
    patternCounter: 0,
    lastSafeLane: 1,
    nextPowerUpDistM: 120,
    powerUpCycleIdx: 0,
  });

  const [, setSegmentZoneVersion] = useState(0);

  const runnerPhysics = useRef<RunnerPhysicsState>({
    laneIndex: 1,
    y: 0,
    vy: 0,
    groundY: 0,
    jumpsUsed: 0,
    slideTimer: 0,
    landTimer: 0,
    invulnerableTimer: 0,
    beatPulse: 0,
    spawnTimer: 0,
    collectibleTimer: 0,
    bgTrainZ: -90,
  });

  // 1. POOLED NEAR-MIDGROUND SIDE SEGMENTS
  const sideSegmentsRef = useRef<PooledSideSegment[]>(
    Array.from({ length: SIDE_SEGMENT_COUNT }, (_, i) => ({
      z: 10 - i * SIDE_SEGMENT_LENGTH,
      zoneId: 'local_platform',
      variant: i,
    }))
  );
  const sideSegmentGroupsRef = useRef<(THREE.Group | null)[]>([]);

  // 2. POOLED FAR-MIDGROUND PARALLAX CHUNKS
  const midgroundChunksRef = useRef<PooledMidgroundChunk[]>(
    Array.from({ length: MIDGROUND_CHUNK_COUNT }, (_, i) => ({
      z: 15 - i * MIDGROUND_CHUNK_LENGTH,
      variant: i,
    }))
  );
  const midgroundGroupsRef = useRef<(THREE.Group | null)[]>([]);

  // 3. POOLED DISTANT BACKGROUND PARALLAX CHUNKS
  const backgroundChunksRef = useRef<PooledBackgroundChunk[]>(
    Array.from({ length: BACKGROUND_CHUNK_COUNT }, (_, i) => ({
      z: 20 - i * BACKGROUND_CHUNK_LENGTH,
      variant: i,
    }))
  );
  const backgroundGroupsRef = useRef<(THREE.Group | null)[]>([]);

  // 4. POOLED SKY CLOUDS
  const cloudsRef = useRef<PooledCloud[]>(
    Array.from({ length: CLOUD_COUNT }, (_, i) => ({
      x: (i % 2 === 0 ? -1 : 1) * (10 + (i % 4) * 7),
      y: 12 + (i % 3) * 2.5,
      z: 5 - i * 10,
      scale: 0.9 + (i % 3) * 0.3,
    }))
  );
  const cloudGroupsRef = useRef<(THREE.Group | null)[]>([]);

  // 5. POOLED FOREGROUND OBSTACLES (9 pattern rows * 2 slots, with varied 1-3 coach trains)
  const obstaclesRef = useRef<PooledObstacle[]>(
    Array.from({ length: OBSTACLE_POOL_SIZE }, (_, i) => {
      const row = Math.floor(i / 2);
      const isSecondInRow = i % 2 === 1;
      const z = -22 - row * 28;
      const lane = (row + (isSecondInRow ? 1 : 0)) % 3;
      const earlyKinds: ObstacleKind[] = [
        'barrier_low',
        'ramp_train',
        'barrier_high',
        'stationary_train',
        'luggage_small',
        'station_bench',
      ];
      const kind =
        i === 0
          ? 'stationary_train'
          : i === 1
          ? 'barrier_low'
          : earlyKinds[row % earlyKinds.length];
      const isTrainKind =
        kind === 'stationary_train' || kind === 'moving_train' || kind === 'ramp_train';
      const coachCount = isTrainKind ? 1 + (row % 3) : 1; // Varied 1, 2, or 3 coaches!
      return {
        active: !isSecondInRow || row >= 3,
        lane: i === 0 ? 2 : i === 1 ? 1 : lane,
        z: i === 0 ? -11.5 : i === 1 ? -14.5 : z,
        kind,
        coachCount,
        passed: false,
        hornPlayed: false,
      };
    })
  );

  // 6. POOLED COLLECTIBLES (54 coins: 9 groups of 6 coins anchored directly over/around each primary obstacle row!)
  const collectiblesRef = useRef<PooledCollectible[]>(
    Array.from({ length: COLLECTIBLE_POOL_SIZE }, (_, i) => {
      const k = i % 6;
      const row = Math.floor(i / 6);
      const lane = row % 3;
      return {
        active: true,
        lane,
        baseX: LANES[lane],
        x: LANES[lane],
        y: 0.82 + Math.sin((k / 5) * Math.PI) * 1.5,
        z: -18 - row * 28 + 3.5 - k * 1.4,
        kind: 'note',
      };
    })
  );

  /**
   * Subway Surfers Obstacle-Anchored Coin Positioning:
   * Places the 6 coins of `row` directly OVER jumpable obstacles, UNDER slide barriers,
   * UP & ALONG the roof of multi-coach ramp trains, or CURVING AROUND trains/tall obstacles into `safeLane`.
   */
  const anchorCoinsToObstacleRow = (
    row: number,
    obs: PooledObstacle,
    safeLane: number,
    currentDistanceM: number
  ) => {
    const startIdx = row * 6;
    const isJumpObstacle =
      obs.kind === 'barrier_low' ||
      obs.kind === 'luggage_small' ||
      obs.kind === 'station_bench';
    const isSlideObstacle =
      obs.kind === 'barrier_high' ||
      obs.kind === 'overhead_pole_beam' ||
      obs.kind === 'crossing_gate';
    const isRampTrain = obs.kind === 'ramp_train';

    for (let k = 0; k < 6; k++) {
      const col = collectiblesRef.current[startIdx + k];
      if (!col) continue;
      col.active = true;
      col.kind = 'note';

      if (isJumpObstacle) {
        // Parabolic Jump Arc directly OVER the low obstacle in obs.lane
        col.lane = obs.lane;
        col.baseX = LANES[obs.lane];
        col.x = col.baseX;
        col.z = obs.z + 3.6 - k * 1.45;
        col.y = 0.82 + Math.sin((k / 5) * Math.PI) * 1.52;
      } else if (isSlideObstacle) {
        // Low Slide Trail directly UNDER the overhead obstacle in obs.lane
        col.lane = obs.lane;
        col.baseX = LANES[obs.lane];
        col.x = col.baseX;
        col.z = obs.z + 3.6 - k * 1.45;
        col.y = 0.56;
      } else if (isRampTrain) {
        // Climb up the boarding ramp and run along the roof of the 1-3 train coaches!
        col.lane = obs.lane;
        col.baseX = LANES[obs.lane];
        col.x = col.baseX;
        if (k === 0) {
          col.z = obs.z + 6.3;
          col.y = 0.92;
        } else if (k === 1) {
          col.z = obs.z + 4.7;
          col.y = 1.78;
        } else {
          const roofSpan = 5.5 + (obs.coachCount - 1) * 7.2;
          col.z = obs.z + 2.6 - ((k - 2) / 3) * roofSpan;
          col.y = TRAIN_ROOF_Y + 0.72;
        }
      } else {
        // Subway Surfers Dodge Curve: starts in front of the train/tall obstacle and curves into safeLane alongside it!
        // Keep sideStep compact (1.9m) so all 6 coins stay well ahead of the train's rear bumper and NEVER get recycled early!
        const targetLane = safeLane !== obs.lane ? safeLane : (obs.lane + 1) % 3;
        if (k === 0) {
          col.lane = obs.lane;
          col.baseX = LANES[obs.lane];
          col.z = obs.z + 6.4;
        } else if (k === 1) {
          col.lane = targetLane;
          col.baseX = (LANES[obs.lane] + LANES[targetLane]) * 0.5;
          col.z = obs.z + 4.5;
        } else {
          col.lane = targetLane;
          col.baseX = LANES[targetLane];
          col.z = obs.z + 2.6 - (k - 2) * 1.9;
        }
        col.x = col.baseX;
        col.y = 0.84;
      }

      // Spawn one of the 4 Power-Ups or Trolley Token along the safe path at spaced intervals
      if (
        k === 4 &&
        currentDistanceM >= spawnerStateRef.current.nextPowerUpDistM
      ) {
        const powerUpOrder: CollectibleKind[] = [
          'headphones_magnet', // A. TTT Magnet
          'chai_speed', // B. Speed Boost
          'shield_powerup', // C. Shield
          'pick_multiplier', // D. x2 Score Multiplier
          'trolley_token', // E. Rail Rush Trolley Sequence
          'ticket', // Mystery Train Ticket
        ];
        col.kind =
          powerUpOrder[spawnerStateRef.current.powerUpCycleIdx % powerUpOrder.length];
        if (!isJumpObstacle && !isRampTrain) {
          col.y = 0.95;
        }
        spawnerStateRef.current.powerUpCycleIdx += 1;
        const interval = Math.max(75, 110 - Math.floor(currentDistanceM / 400) * 8);
        spawnerStateRef.current.nextPowerUpDistM = currentDistanceM + interval;
      }
    }
  };

  const pigeonsRef = useRef<ScatteringPigeon[]>(
    Array.from({ length: PIGEON_COUNT }, (_, i) => ({
      x: (i % 2 === 0 ? -1 : 1) * (3.6 + (i % 3) * 0.35),
      y: 0.35,
      z: -10 - i * 11,
      vx: (i % 2 === 0 ? -1 : 1) * 3.5,
      vy: 4.5 + (i % 3),
      scared: false,
    }))
  );

  const obstacleGroupsRef = useRef<(THREE.Group | null)[]>([]);
  const collectibleGroupsRef = useRef<(THREE.Group | null)[]>([]);
  const pigeonGroupsRef = useRef<(THREE.Group | null)[]>([]);
  const hudTickAccumRef = useRef<{ dt: number; dist: number }>({ dt: 0, dist: 0 });

  const sleepersInstancedRef = useRef<THREE.InstancedMesh>(null);
  const ohePolesInstancedRef = useRef<THREE.InstancedMesh>(null);
  const oheArmsInstancedRef = useRef<THREE.InstancedMesh>(null);

  const bgColorRef = useRef<THREE.Color>(new THREE.Color(zoneConfig.skyTopColor));
  const fogRef = useRef<THREE.Fog>(null);
  const horizonMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const ambientLightRef = useRef<THREE.AmbientLight>(null);
  const dirLightRef = useRef<THREE.DirectionalLight>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const homeCamPos = useMemo(() => new THREE.Vector3(0, 2.45, 4.8), []);
  const targetSkyColor = useMemo(() => new THREE.Color(), []);
  const targetFogColor = useMemo(() => new THREE.Color(), []);
  const targetHorizonColor = useMemo(() => new THREE.Color(), []);

  // Update side segments immediately whenever currentZoneId changes (both in the Lobby and during live runs!)
  useEffect(() => {
    sideSegmentsRef.current.forEach((seg) => {
      if (screen === 'home' || seg.z < -8) {
        seg.zoneId = currentZoneId;
      }
    });
    setSegmentZoneVersion((v) => v + 1);
  }, [currentZoneId, screen]);

  // Every new game (or restart) triggers a fresh randomized obstacle layout & map initialization
  useEffect(() => {
    if (screen === 'playing' && useGameStore.getState().distanceM < 1) {
      hudTickAccumRef.current.dt = 0;
      hudTickAccumRef.current.dist = 0;
      runnerPhysics.current = {
        laneIndex: 1,
        y: 0,
        vy: 0,
        groundY: 0,
        jumpsUsed: 0,
        slideTimer: 0,
        landTimer: 0,
        invulnerableTimer: 0,
        beatPulse: 0,
        spawnTimer: 0,
        collectibleTimer: 0,
        bgTrainZ: -80,
      };
      const rng = createSeededRng(runSeed);
      rngRef.current = rng;

      spawnerStateRef.current = {
        patternCounter: Math.floor(rng() * 100),
        lastSafeLane: Math.floor(rng() * 3),
        nextPowerUpDistM: 85 + Math.floor(rng() * 35),
        powerUpCycleIdx: Math.floor(rng() * 6),
      };

      const startZone = useGameStore.getState().currentZoneId;
      sideSegmentsRef.current.forEach((seg, i) => {
        seg.z = 10 - i * SIDE_SEGMENT_LENGTH;
        seg.zoneId = startZone;
      });

      const allInitialKinds: ObstacleKind[] = [
        'barrier_low',
        'ramp_train',
        'barrier_high',
        'stationary_train',
        'luggage_small',
        'station_bench',
        'overhead_pole_beam',
        'chai_cart',
        'luggage_trolley',
      ];

      // Seeded obstacle placement, lane assignment, and 1-3 coach train lengths (identical across teammates in a Squad Run!)
      let currentZ = -24;
      let prevSafeLane = 1;
      for (let row = 0; row < OBSTACLE_POOL_SIZE / 2; row++) {
        const primaryIdx = row * 2;
        const companionIdx = row * 2 + 1;
        const primaryObs = obstaclesRef.current[primaryIdx];
        const companionObs = obstaclesRef.current[companionIdx];

        const safeLane = (prevSafeLane + 1 + Math.floor(rng() * 2)) % 3;
        prevSafeLane = safeLane;
        const blockedCandidates = [0, 1, 2].filter((l) => l !== safeLane);
        const primaryLane =
          blockedCandidates[Math.floor(rng() * blockedCandidates.length)] ??
          (safeLane + 1) % 3;

        const kind =
          allInitialKinds[Math.floor(rng() * allInitialKinds.length)];
        const isTrainKind =
          kind === 'stationary_train' || kind === 'moving_train' || kind === 'ramp_train';
        const coachCount = isTrainKind ? 1 + Math.floor(rng() * 3) : 1;

        primaryObs.active = true;
        primaryObs.lane = primaryLane;
        primaryObs.z = currentZ;
        primaryObs.kind = kind;
        primaryObs.coachCount = coachCount;
        primaryObs.passed = false;
        primaryObs.hornPlayed = false;

        const otherBlockedLane =
          blockedCandidates.find((l) => l !== primaryLane) ?? (primaryLane + 1) % 3;
        companionObs.active = row >= 2 && rng() < 0.65;
        companionObs.lane = otherBlockedLane;
        companionObs.z = currentZ;
        companionObs.kind =
          allInitialKinds[Math.floor(rng() * 6)];
        companionObs.coachCount = 1;
        companionObs.passed = false;
        companionObs.hornPlayed = false;

        anchorCoinsToObstacleRow(row, primaryObs, safeLane, 0);

        const trainExtraLen = (coachCount - 1) * 8.0;
        const randomGap = 24 + Math.floor(rng() * 7);
        currentZ -= randomGap + trainExtraLen;
      }
      setSegmentZoneVersion((v) => v + 1);
    }
  }, [screen, runSeed]);

  useEffect(() => {
    runnerControlsBridge.moveLeft = () => {
      if (useGameStore.getState().screen !== 'playing') return;
      if (runnerPhysics.current.laneIndex > 0) {
        runnerPhysics.current.laneIndex -= 1;
        sfx.playLaneSwitch();
      }
    };
    runnerControlsBridge.moveRight = () => {
      if (useGameStore.getState().screen !== 'playing') return;
      if (runnerPhysics.current.laneIndex < 2) {
        runnerPhysics.current.laneIndex += 1;
        sfx.playLaneSwitch();
      }
    };
    runnerControlsBridge.jump = () => {
      const st = useGameStore.getState();
      if (st.screen !== 'playing') return;
      const phys = runnerPhysics.current;

      // Target jump duration ~0.74s (vy = 10.6, gravity = 28.5)
      if (phys.y <= phys.groundY + 0.15) {
        phys.vy = 10.6;
        phys.y = phys.groundY + 0.16;
        phys.jumpsUsed = 1;
        phys.slideTimer = 0;
        sfx.playJump(false);
      }
    };
    runnerControlsBridge.slide = () => {
      if (useGameStore.getState().screen !== 'playing') return;
      // Target slide duration ~0.75s (Section 2)
      runnerPhysics.current.slideTimer = 0.75;
      if (runnerPhysics.current.y > runnerPhysics.current.groundY) {
        runnerPhysics.current.vy = -24;
      }
      sfx.playSlide();
    };
  }, []);

  useFrame((state, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const store = useGameStore.getState();
    const t = state.clock.elapsedTime;

    const bpm = 124;
    const beatPeriod = 60 / bpm;
    const beatPhase = (t % beatPeriod) / beatPeriod;
    const beatPulse = Math.pow(Math.max(0, 1 - beatPhase * 2.2), 2);
    runnerPhysics.current.beatPulse = beatPulse;

    // 1. SMOOTH ATMOSPHERIC TRANSITIONS
    const activeZone =
      STATION_ZONES.find((z) => z.id === store.currentZoneId) || STATION_ZONES[0];
    const colorLerp = Math.min(1, dt * 1.6);
    targetSkyColor.set(activeZone.skyTopColor);
    targetFogColor.set(activeZone.fogColor);
    targetHorizonColor.set(activeZone.skyHorizonColor);

    bgColorRef.current.lerp(targetSkyColor, colorLerp);
    if (state.scene.background instanceof THREE.Color) {
      state.scene.background.copy(bgColorRef.current);
    } else {
      state.scene.background = bgColorRef.current.clone();
    }
    if (fogRef.current) {
      fogRef.current.color.lerp(targetFogColor, colorLerp);
    }
    if (horizonMatRef.current) {
      horizonMatRef.current.color.lerp(targetHorizonColor, colorLerp);
    }
    if (ambientLightRef.current) {
      ambientLightRef.current.intensity = THREE.MathUtils.lerp(
        ambientLightRef.current.intensity,
        activeZone.ambientIntensity,
        colorLerp
      );
    }
    if (dirLightRef.current) {
      dirLightRef.current.intensity = THREE.MathUtils.lerp(
        dirLightRef.current.intensity,
        activeZone.directionalIntensity,
        colorLerp
      );
    }

    // 2. CONTINUOUS FORWARD MOVEMENT & PARALLAX LAYERS
    const isActivelyRunning = store.screen === 'playing' && !store.kiwiPouncing;
    const worldSpeed = isActivelyRunning
      ? store.speed
      : store.screen === 'home'
      ? 4.2
      : 0;

    const foreDeltaZ = worldSpeed * dt;
    const sideDeltaZ = worldSpeed * 0.96 * dt;
    const midDeltaZ = worldSpeed * 0.58 * dt;
    const backDeltaZ = worldSpeed * 0.22 * dt;
    const cloudDeltaZ = worldSpeed * 0.09 * dt;

    worldScrollRef.current.foreZ += foreDeltaZ;
    worldScrollRef.current.midZ += midDeltaZ;
    worldScrollRef.current.farZ += backDeltaZ;
    worldScrollRef.current.skyZ += cloudDeltaZ;

    trackBedTex.offset.y = -(worldScrollRef.current.foreZ * 0.18) % 1;
    platformDeckTex.offset.y = -(worldScrollRef.current.foreZ * 0.28) % 1;
    brickWallTex.offset.x = (worldScrollRef.current.foreZ * 0.22) % 1;

    if (sleepersInstancedRef.current) {
      const sleeperSpacing = 2.4;
      const sleeperOffset = worldScrollRef.current.foreZ % sleeperSpacing;
      for (let i = 0; i < SLEEPER_COUNT; i++) {
        const trackIdx = i % 3;
        const row = Math.floor(i / 3);
        const zPos = 10 - row * sleeperSpacing + sleeperOffset;
        dummy.position.set(LANES[trackIdx], 0.02, zPos);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        sleepersInstancedRef.current.setMatrixAt(i, dummy.matrix);
      }
      sleepersInstancedRef.current.instanceMatrix.needsUpdate = true;
    }

    if (ohePolesInstancedRef.current && oheArmsInstancedRef.current) {
      const poleSpacing = 9.0;
      const poleOffset = worldScrollRef.current.foreZ % poleSpacing;
      for (let i = 0; i < OHE_POLE_PAIRS * 2; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const row = Math.floor(i / 2);
        const zPos = 10 - row * poleSpacing + poleOffset;

        dummy.position.set(side * 3.68, 2.55, zPos);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        ohePolesInstancedRef.current.setMatrixAt(i, dummy.matrix);

        dummy.position.set(side * 2.15, 5.02, zPos);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        oheArmsInstancedRef.current.setMatrixAt(i, dummy.matrix);
      }
      ohePolesInstancedRef.current.instanceMatrix.needsUpdate = true;
      oheArmsInstancedRef.current.instanceMatrix.needsUpdate = true;
    }

    // Recycle Near-Midground Side Scenery Segments (zero-allocation min-Z loop)
    let anySegmentZoneChanged = false;
    let minSideZ = Infinity;
    const sideArr = sideSegmentsRef.current;
    for (let i = 0; i < sideArr.length; i++) {
      if (sideArr[i].z < minSideZ) minSideZ = sideArr[i].z;
    }
    for (let idx = 0; idx < sideArr.length; idx++) {
      const seg = sideArr[idx];
      seg.z += sideDeltaZ;
      if (seg.z > 17) {
        seg.z = minSideZ - SIDE_SEGMENT_LENGTH + sideDeltaZ;
        minSideZ = seg.z;
        if (seg.zoneId !== store.currentZoneId) {
          seg.zoneId = store.currentZoneId;
          anySegmentZoneChanged = true;
        }
      }
      const grp = sideSegmentGroupsRef.current[idx];
      if (grp) {
        grp.position.z = seg.z;
      }
    }
    if (anySegmentZoneChanged) {
      setSegmentZoneVersion((v) => v + 1);
    }

    // Recycle Far-Midground Building & Palm Chunks
    let minMidZ = Infinity;
    const midArr = midgroundChunksRef.current;
    for (let i = 0; i < midArr.length; i++) {
      if (midArr[i].z < minMidZ) minMidZ = midArr[i].z;
    }
    for (let idx = 0; idx < midArr.length; idx++) {
      const chunk = midArr[idx];
      chunk.z += midDeltaZ;
      if (chunk.z > 22) {
        chunk.z = minMidZ - MIDGROUND_CHUNK_LENGTH + midDeltaZ;
        minMidZ = chunk.z;
      }
      const grp = midgroundGroupsRef.current[idx];
      if (grp) {
        grp.position.z = chunk.z;
      }
    }

    // Recycle Distant Background Hill & Skyline Chunks
    let minBackZ = Infinity;
    const backArr = backgroundChunksRef.current;
    for (let i = 0; i < backArr.length; i++) {
      if (backArr[i].z < minBackZ) minBackZ = backArr[i].z;
    }
    for (let idx = 0; idx < backArr.length; idx++) {
      const chunk = backArr[idx];
      chunk.z += backDeltaZ;
      if (chunk.z > 26) {
        chunk.z = minBackZ - BACKGROUND_CHUNK_LENGTH + backDeltaZ;
        minBackZ = chunk.z;
      }
      const grp = backgroundGroupsRef.current[idx];
      if (grp) {
        grp.position.z = chunk.z;
      }
    }

    // Recycle Drifting 3D Sky Clouds
    let minCloudZ = Infinity;
    const cloudArr = cloudsRef.current;
    for (let i = 0; i < cloudArr.length; i++) {
      if (cloudArr[i].z < minCloudZ) minCloudZ = cloudArr[i].z;
    }
    for (let idx = 0; idx < cloudArr.length; idx++) {
      const cl = cloudArr[idx];
      cl.z += cloudDeltaZ;
      if (cl.z > 14) {
        cl.z = minCloudZ - 10;
        minCloudZ = cl.z;
      }
      const grp = cloudGroupsRef.current[idx];
      if (grp) {
        grp.position.set(cl.x + Math.sin(t * 0.25 + idx) * 0.6, cl.y, cl.z);
      }
    }

    if (!isActivelyRunning) {
      if (store.screen === 'home') {
        runnerPhysics.current.laneIndex = 1;
        runnerPhysics.current.y = 0;
        runnerPhysics.current.groundY = 0;
        state.camera.position.lerp(homeCamPos, Math.min(1, dt * 6));
        state.camera.lookAt(0, 1.3, -4.5);

        obstacleGroupsRef.current.forEach((grp) => {
          if (grp) grp.visible = false;
        });
        collectibleGroupsRef.current.forEach((grp) => {
          if (grp) grp.visible = false;
        });
      }
      return;
    }

    const phys = runnerPhysics.current;
    const speed = store.speed;
    const runTimeSec = store.runTimeSec;
    const runnerLane = phys.laneIndex;
    const runnerX = LANES[runnerLane];
    const isSliding = phys.slideTimer > 0;

    // Publish live zero-allocation telemetry for same-track 3D teammates
    liveRunnerTelemetry.laneIndex = runnerLane;
    liveRunnerTelemetry.yPos = phys.y;
    liveRunnerTelemetry.isSliding = isSliding;

    // Play rhythmic gravel footsteps or trolley rail clatter when on the ground
    if (phys.y <= phys.groundY + 0.08 && !isSliding) {
      sfx.playFootstep(store.trolleyActiveSec > 0);
    }

    // Section 6B: Speed Boost automatically protects the player from ordinary collision obstacles while active
    const isSpeedBoostProtected = store.activePowerUps.chai_speed > 0;

    let activeTrainRoofY = 0;
    let anyPoolRecycled = false;

    // 3 & 4. INTELLIGENT PATTERN-BASED OBSTACLE SPAWNER & MULTI-COACH COLLISION DETECTION
    obstaclesRef.current.forEach((obs, idx) => {
      const isTrain =
        obs.kind === 'moving_train' ||
        obs.kind === 'stationary_train' ||
        obs.kind === 'ramp_train';
      const trainRearLength = isTrain ? (obs.coachCount - 1) * 8.0 : 0;
      const moveSpeed = obs.kind === 'moving_train' ? speed * 1.32 : speed;
      obs.z += moveSpeed * dt;

      // Play locomotive horn or crossing bell when an oncoming train / crossing gate approaches
      if (obs.active && !obs.hornPlayed && obs.z > -32 && obs.z < -16) {
        if (obs.kind === 'moving_train') {
          obs.hornPlayed = true;
          sfx.playTrainHorn();
        } else if (obs.kind === 'crossing_gate') {
          obs.hornPlayed = true;
          sfx.playCrossingBell();
        }
      }

      // Track mission progress when an oncoming train is safely passed
      if (
        obs.active &&
        !obs.passed &&
        obs.kind === 'moving_train' &&
        obs.z > 4.2 + trainRearLength
      ) {
        obs.passed = true;
        store.recordObstacleAction('avoid_train');
      }

      // Recycle obstacle ONLY after its ENTIRE length AND all 6 of its anchored coins have passed behind the camera!
      const isCompanionObstacle = idx % 2 === 1;
      const row = Math.floor(idx / 2);
      let allRowCoinsPassed = true;
      if (!isCompanionObstacle) {
        const startColIdx = row * 6;
        for (let k = 0; k < 6; k++) {
          const c = collectiblesRef.current[startColIdx + k];
          if (c && c.active && c.z < 5.5) {
            allRowCoinsPassed = false;
            break;
          }
        }
      }

      const recycleZ = 10.5 + trainRearLength;
      if (obs.z > recycleZ && allRowCoinsPassed) {
        let minRearZ = Infinity;
        const obsArr = obstaclesRef.current;
        for (let oi = 0; oi < obsArr.length; oi++) {
          const rear = obsArr[oi].z - (obsArr[oi].coachCount - 1) * 8.0;
          if (rear < minRearZ) minRearZ = rear;
        }
        const nextRng = rngRef.current;
        const randJitter = Math.floor(nextRng() * 5);
        const baseGap =
          runTimeSec < 30
            ? 24 + randJitter
            : runTimeSec < 90
            ? 19 + randJitter
            : runTimeSec < 180
            ? 15 + randJitter
            : 13 + randJitter;

        const primaryObs = isCompanionObstacle ? obstaclesRef.current[idx - 1] : null;

        const phase1Kinds: ObstacleKind[] = [
          'barrier_low',
          'luggage_small',
          'station_bench',
          'ramp_train',
          'stationary_train',
        ];
        const phase2Kinds: ObstacleKind[] = [
          'barrier_low',
          'barrier_high',
          'overhead_pole_beam',
          'luggage_small',
          'luggage_trolley',
          'station_bench',
          'chai_cart',
          'stationary_train',
          'ramp_train',
        ];
        const phase3And4Kinds: ObstacleKind[] = [
          'barrier_low',
          'barrier_tall',
          'barrier_high',
          'overhead_pole_beam',
          'crossing_gate',
          'luggage_small',
          'luggage_trolley',
          'station_bench',
          'chai_cart',
          'stationary_train',
          'moving_train',
          'ramp_train',
        ];
        const pool =
          runTimeSec < 30
            ? phase1Kinds
            : runTimeSec < 90
            ? phase2Kinds
            : phase3And4Kinds;

        if (isCompanionObstacle && primaryObs && primaryObs.z < -20) {
          obs.active = runTimeSec >= 20 && nextRng() < 0.75;
          obs.z = primaryObs.z;
          const safeLane = spawnerStateRef.current.lastSafeLane;
          const candidateLane = [0, 1, 2].find(
            (l) => l !== primaryObs.lane && l !== safeLane
          );
          obs.lane = candidateLane !== undefined ? candidateLane : (primaryObs.lane + 1) % 3;
          obs.kind = pool[Math.floor(nextRng() * pool.length)];
          const compIsTrain =
            obs.kind === 'stationary_train' ||
            obs.kind === 'moving_train' ||
            obs.kind === 'ramp_train';
          obs.coachCount = compIsTrain ? 1 + Math.floor(nextRng() * 2) : 1;
        } else {
          spawnerStateRef.current.patternCounter += 1;
          const nextSafe =
            (spawnerStateRef.current.lastSafeLane + 1 + Math.floor(nextRng() * 2)) % 3;
          spawnerStateRef.current.lastSafeLane = nextSafe;

          const blockedLanes = [0, 1, 2].filter((l) => l !== nextSafe);
          obs.active = true;
          obs.z = Math.min(-34, minRearZ - baseGap);
          obs.lane =
            blockedLanes[Math.floor(nextRng() * blockedLanes.length)] ??
            (nextSafe + 1) % 3;
          obs.kind = pool[Math.floor(nextRng() * pool.length)];
          const primIsTrain =
            obs.kind === 'stationary_train' ||
            obs.kind === 'moving_train' ||
            obs.kind === 'ramp_train';
          // Randomized train length: 1, 2, or 3 coupled coaches!
          obs.coachCount = primIsTrain ? 1 + Math.floor(nextRng() * 3) : 1;

          // Anchor Subway-Surfers-style coin arc/line/curve directly over or around this newly spawned obstacle!
          anchorCoinsToObstacleRow(row, obs, nextSafe, store.distanceM);
        }

        obs.passed = false;
        obs.hornPlayed = false;
        anyPoolRecycled = true;
      }

      // MULTI-COACH TRAIN COLLISION & ROOF RUNNING LOGIC
      if (obs.active && obs.lane === runnerLane && isTrain) {
        if (obs.kind === 'ramp_train' && obs.z > -6.8 && obs.z < -3.4) {
          const rampProgress = THREE.MathUtils.clamp((obs.z + 6.8) / 3.4, 0, 1);
          const rampHeight = rampProgress * TRAIN_ROOF_Y;
          if (phys.y >= rampHeight - 0.75) {
            phys.y = Math.max(phys.y, rampHeight);
            activeTrainRoofY = Math.max(activeTrainRoofY, rampHeight);
          }
        }
        // Train spans from obs.z = -3.85 (front bumper reaching runner) to obs.z = 3.85 + trainRearLength (rear bumper passing runner)
        if (obs.z >= -3.85 && obs.z <= 3.85 + trainRearLength) {
          if (phys.y >= TRAIN_ROOF_Y - 0.52) {
            activeTrainRoofY = Math.max(activeTrainRoofY, TRAIN_ROOF_Y);
          } else if (
            !obs.passed &&
            obs.z >= -3.45 &&
            obs.z <= 3.45 + trainRearLength &&
            phys.invulnerableTimer <= 0
          ) {
            obs.passed = true;
            phys.invulnerableTimer = 1.25;
            store.registerStumble(
              true,
              obs.kind === 'moving_train'
                ? 'COLLIDED WITH ONCOMING EXPRESS TRAIN!'
                : 'COLLIDED WITH TRAIN COACH!'
            );
          }
        }
      } else if (
        obs.active &&
        !obs.passed &&
        Math.abs(obs.z) < 0.95 &&
        obs.lane === runnerLane &&
        phys.invulnerableTimer <= 0
      ) {
        // NON-TRAIN OBSTACLES
        let collided = false;
        let clearedAction: 'jump_obstacle' | 'slide_barrier' | null = null;
        let reason = 'CRASHED INTO OBSTACLE!';
        let isFatalObstacle = false;

        if (
          obs.kind === 'barrier_high' ||
          obs.kind === 'overhead_pole_beam' ||
          obs.kind === 'crossing_gate'
        ) {
          if (!isSliding && phys.y < 1.55) {
            collided = true;
            reason = 'HIT OVERHEAD BARRIER! SWIPE DOWN TO SLIDE UNDER!';
          } else if (isSliding) {
            clearedAction = 'slide_barrier';
          }
        } else if (
          obs.kind === 'barrier_low' ||
          obs.kind === 'luggage_small' ||
          obs.kind === 'station_bench'
        ) {
          if (phys.y < 0.62) {
            collided = true;
            reason =
              obs.kind === 'station_bench'
                ? 'HIT STATION BENCH! SWIPE UP TO JUMP OVER!'
                : obs.kind === 'luggage_small'
                ? 'TRIPPED ON STATION LUGGAGE! SWIPE UP TO JUMP!'
                : 'HIT RAILWAY BARRIER! SWIPE UP TO JUMP!';
          } else {
            clearedAction = 'jump_obstacle';
          }
        } else if (
          obs.kind === 'barrier_tall' ||
          obs.kind === 'luggage_trolley' ||
          obs.kind === 'chai_cart'
        ) {
          if (phys.y < 1.65) {
            collided = true;
            isFatalObstacle = obs.kind === 'barrier_tall';
            reason =
              obs.kind === 'chai_cart'
                ? 'CRASHED INTO CHAI VENDOR STALL! SWITCH LANES!'
                : obs.kind === 'barrier_tall'
                ? 'CRASHED INTO FULL-HEIGHT BARRICADE! SWITCH LANES!'
                : 'HIT LOADED LUGGAGE CART! SWITCH LANES!';
          }
        }

        if (clearedAction && !collided) {
          obs.passed = true;
          store.recordObstacleAction(clearedAction);
        } else if (collided) {
          if (isSpeedBoostProtected) {
            obs.active = false;
            obs.passed = true;
            sfx.playCollect('ticket');
          } else {
            obs.passed = true;
            phys.invulnerableTimer = 1.25;
            store.registerStumble(isFatalObstacle, reason);
          }
        }
      }

      const grp = obstacleGroupsRef.current[idx];
      if (grp) {
        grp.position.set(LANES[obs.lane], 0, obs.z);
        grp.visible = obs.active;
      }
    });

    if (anyPoolRecycled) {
      setSegmentZoneVersion((v) => v + 1);
    }

    phys.groundY = activeTrainRoofY;

    // JUMP & LANDING PHYSICS (Target jump duration ~0.74s)
    if (phys.y > phys.groundY || phys.vy !== 0) {
      phys.y += phys.vy * dt;
      phys.vy -= 28.5 * dt;
      if (phys.y <= phys.groundY) {
        phys.y = phys.groundY;
        phys.vy = 0;
        phys.jumpsUsed = 0;
        phys.landTimer = 0.18;
        sfx.playLand();
      }
    }

    if ((phys.landTimer || 0) > 0) {
      phys.landTimer = Math.max(0, (phys.landTimer || 0) - dt);
    }
    if (phys.slideTimer > 0) {
      phys.slideTimer = Math.max(0, phys.slideTimer - dt);
    }
    if (phys.invulnerableTimer > 0) {
      phys.invulnerableTimer = Math.max(0, phys.invulnerableTimer - dt);
    }

    // 5 & 6. OBSTACLE-ANCHORED TTT COIN MOVEMENT & MAGNET ATTRACTION
    const hasMagnet = store.activePowerUps.headphones_magnet > 0;

    collectiblesRef.current.forEach((col, idx) => {
      col.z += speed * dt;

      // Section 6A: TTT Magnet pulls coins across all 3 lanes ahead of/beside the player,
      // and NEVER attracts coins that have already passed behind the player (col.z > 0.35)!
      if (
        col.active &&
        col.kind === 'note' &&
        hasMagnet &&
        col.z >= -10.5 &&
        col.z <= 0.35
      ) {
        col.x = THREE.MathUtils.lerp(col.x, runnerX, Math.min(1, dt * 16));
        col.y = THREE.MathUtils.lerp(col.y, phys.y + 0.9, Math.min(1, dt * 16));
      } else {
        col.x = col.baseX;
      }

      // Pickup detection (supports curved transition coins between lanes as well as magnet pull)
      const inLateralRange =
        hasMagnet && col.kind === 'note'
          ? Math.abs(col.x - runnerX) < 1.45
          : Math.abs(col.x - runnerX) < 0.95;
      const inHeightRange = Math.abs(col.y - (phys.y + 0.85)) < 1.45;

      if (col.active && Math.abs(col.z) < 1.15 && inLateralRange && inHeightRange) {
        col.active = false;
        if (col.kind === 'note' || col.kind === 'ticket') {
          store.collectItem(col.kind);
        } else if (col.kind === 'trolley_token') {
          store.activateTrolleySequence();
        } else {
          store.activatePowerUp(col.kind as PowerUpType);
        }
      }

      const grp = collectibleGroupsRef.current[idx];
      if (grp) {
        grp.position.set(col.x, col.y + Math.sin(t * 5 + idx) * 0.06, col.z);
        grp.rotation.y = t * 3.2 + idx;
        grp.visible = col.active;
      }
    });

    pigeonsRef.current.forEach((pig, idx) => {
      pig.z += speed * dt;
      if (!pig.scared && pig.z > -10) {
        pig.scared = true;
      }
      if (pig.scared) {
        pig.x += pig.vx * dt;
        pig.y += pig.vy * dt;
      }
      if (pig.z > 8) {
        pig.z = -75 - idx * 9;
        pig.x = (idx % 2 === 0 ? -1 : 1) * (3.5 + (idx % 3) * 0.3);
        pig.y = 0.35;
        pig.scared = false;
      }
      const grp = pigeonGroupsRef.current[idx];
      if (grp) {
        grp.position.set(pig.x, pig.y, pig.z);
        grp.rotation.z = pig.scared ? Math.sin(t * 28 + idx) * 0.45 : 0;
      }
    });

    // Throttled HUD & score sync (~15Hz instead of 60Hz) to eliminate React/Zustand lag while keeping 3D at 60fps+
    hudTickAccumRef.current.dt += dt;
    hudTickAccumRef.current.dist += speed * dt;
    if (hudTickAccumRef.current.dt >= 0.065) {
      const flushDt = hudTickAccumRef.current.dt;
      const flushDist = hudTickAccumRef.current.dist;
      hudTickAccumRef.current.dt = 0;
      hudTickAccumRef.current.dist = 0;
      store.tickRunFrame(flushDt, flushDist, flushDist);
    }

    // 5. THIRD-PERSON CAMERA
    const subtleShakeX =
      store.screenShake > 0 ? Math.sin(t * 42) * store.screenShake * 0.14 : 0;
    const subtleShakeY =
      store.screenShake > 0 ? Math.cos(t * 36) * store.screenShake * 0.1 : 0;
    const slideCamOffset = isSliding ? -0.45 : 0;
    const slideZOffset = isSliding ? -0.35 : 0;

    state.camera.position.x = THREE.MathUtils.lerp(
      state.camera.position.x,
      runnerX * 0.22 + subtleShakeX,
      Math.min(1, dt * 9)
    );
    state.camera.position.y = THREE.MathUtils.lerp(
      state.camera.position.y,
      3.3 + phys.y * 0.44 + slideCamOffset + subtleShakeY,
      Math.min(1, dt * 9)
    );
    state.camera.position.z = THREE.MathUtils.lerp(
      state.camera.position.z,
      6.15 + slideZOffset,
      Math.min(1, dt * 7)
    );
    state.camera.lookAt(
      runnerX * 0.08,
      1.18 + phys.y * 0.32 + slideCamOffset * 0.5,
      -5.5
    );
  });

  return (
    <group>
      <fog ref={fogRef} attach="fog" args={[zoneConfig.fogColor, 34, 105]} />
      <ambientLight ref={ambientLightRef} intensity={zoneConfig.ambientIntensity} />
      <hemisphereLight args={[zoneConfig.skyHorizonColor, '#334155', 1.0]} />
      <directionalLight
        ref={dirLightRef}
        position={[10, 22, 12]}
        intensity={zoneConfig.directionalIntensity}
        color={zoneConfig.directionalColor}
        castShadow
      />

      {/* ================= SKY & HORIZON PARALLAX LAYER (0.09x Speed) ================= */}
      <mesh position={[0, 14, -95]}>
        <planeGeometry args={[220, 60]} />
        <meshBasicMaterial ref={horizonMatRef} color={zoneConfig.skyHorizonColor} />
      </mesh>
      <mesh position={[0, 13, -90]}>
        <circleGeometry args={[11, 32]} />
        <meshBasicMaterial color="#FEF08A" transparent opacity={0.88} />
      </mesh>

      {cloudsRef.current.map((cl, idx) => (
        <group
          key={idx}
          ref={(el) => {
            cloudGroupsRef.current[idx] = el;
          }}
          position={[cl.x, cl.y, cl.z]}
          scale={cl.scale}
        >
          <mesh position={[0, 0, 0]}>
            <sphereGeometry args={[2.1, 10, 10]} />
            <meshBasicMaterial color="#FFF6E0" transparent opacity={0.82} />
          </mesh>
          <mesh position={[1.7, -0.3, 0.2]}>
            <sphereGeometry args={[1.5, 10, 10]} />
            <meshBasicMaterial color="#FDE68A" transparent opacity={0.78} />
          </mesh>
          <mesh position={[-1.6, -0.35, -0.1]}>
            <sphereGeometry args={[1.45, 10, 10]} />
            <meshBasicMaterial color="#F4EAD5" transparent opacity={0.78} />
          </mesh>
        </group>
      ))}

      {/* ================= DISTANT BACKGROUND PARALLAX LAYER (0.22x Speed) ================= */}
      {backgroundChunksRef.current.map((chunk, idx) => (
        <group
          key={idx}
          ref={(el) => {
            backgroundGroupsRef.current[idx] = el;
          }}
          position={[0, 0, chunk.z]}
        >
          {[-1, 1].map((side) => (
            <group key={side} position={[side * 28, 0, 0]}>
              <mesh position={[0, 3.6, 0]}>
                <coneGeometry args={[11, 9.5, 5]} />
                <meshStandardMaterial color="#3B6E5C" roughness={0.95} />
              </mesh>
              <mesh position={[side * -4.5, 3.0, -6]}>
                <boxGeometry args={[4.5, 6.5, 4.5]} />
                <meshStandardMaterial color="#5C5366" roughness={0.9} />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* ================= FAR-MIDGROUND PARALLAX LAYER (0.58x Speed) ================= */}
      {midgroundChunksRef.current.map((chunk, idx) => {
        const bTexLeft = buildingTextures[idx % buildingTextures.length];
        const bTexRight = buildingTextures[(idx + 2) % buildingTextures.length];
        return (
          <group
            key={idx}
            ref={(el) => {
              midgroundGroupsRef.current[idx] = el;
            }}
            position={[0, 0, chunk.z]}
          >
            {[-1, 1].map((side) => {
              const bHeight = 5.2 + ((idx + (side > 0 ? 1 : 0)) % 3) * 1.6;
              return (
                <group key={side} position={[side * 12.2, 0, 0]}>
                  <mesh position={[0, bHeight / 2, -2]} castShadow>
                    <boxGeometry args={[3.8, bHeight, 5.2]} />
                    <meshStandardMaterial
                      map={side < 0 ? bTexLeft : bTexRight}
                      roughness={0.75}
                    />
                  </mesh>
                  <mesh position={[0.4, bHeight + 0.55, -2]}>
                    <cylinderGeometry args={[0.55, 0.55, 1.1, 10]} />
                    <meshStandardMaterial color="#1E293B" />
                  </mesh>

                  <group position={[-side * 2.4, 0, 4.2]}>
                    <mesh position={[0, 2.1, 0]} rotation={[0, 0, side * -0.1]}>
                      <cylinderGeometry args={[0.16, 0.24, 4.2, 8]} />
                      <meshStandardMaterial color="#5C4033" />
                    </mesh>
                    <mesh position={[-side * 0.2, 4.3, 0]}>
                      <sphereGeometry args={[1.45, 10, 10]} />
                      <meshStandardMaterial color="#236B38" />
                    </mesh>
                    {idx % 2 === 0 && (
                      <mesh position={[-side * 0.35, 4.65, 0.4]}>
                        <sphereGeometry args={[0.65, 8, 8]} />
                        <meshBasicMaterial color="#D9381E" />
                      </mesh>
                    )}
                  </group>
                </group>
              );
            })}
          </group>
        );
      })}

      {/* ================= FOREGROUND LAYER (1.00x Speed) ================= */}
      <mesh position={[0, -0.02, -38]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[7.4, 125]} />
        <meshStandardMaterial map={trackBedTex} roughness={0.85} />
      </mesh>

      <instancedMesh ref={sleepersInstancedRef} args={[undefined, undefined, SLEEPER_COUNT]}>
        <boxGeometry args={[1.65, 0.06, 0.28]} />
        <meshStandardMaterial color="#78716C" roughness={0.8} />
      </instancedMesh>

      {LANES.map((lx, li) => (
        <group key={li}>
          <mesh position={[lx - 0.52, 0.07, -38]}>
            <boxGeometry args={[0.08, 0.08, 125]} />
            <meshStandardMaterial color="#E2E8F0" metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh position={[lx + 0.52, 0.07, -38]}>
            <boxGeometry args={[0.08, 0.08, 125]} />
            <meshStandardMaterial color="#E2E8F0" metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh position={[lx, 5.0, -38]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.015, 0.015, 125, 6]} />
            <meshBasicMaterial color="#CBD5E1" />
          </mesh>
        </group>
      ))}

      <instancedMesh
        ref={ohePolesInstancedRef}
        args={[undefined, undefined, OHE_POLE_PAIRS * 2]}
      >
        <boxGeometry args={[0.14, 5.1, 0.14]} />
        <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.35} />
      </instancedMesh>
      <instancedMesh
        ref={oheArmsInstancedRef}
        args={[undefined, undefined, OHE_POLE_PAIRS * 2]}
      >
        <boxGeometry args={[3.1, 0.09, 0.09]} />
        <meshStandardMaterial color="#64748B" metalness={0.6} roughness={0.35} />
      </instancedMesh>

      {/* ================= NEAR-MIDGROUND LAYER (0.96x Speed — 10 Pooled Recyclable Side Scenery Segments) ================= */}
      {sideSegmentsRef.current.map((seg, idx) => {
        const segZone =
          STATION_ZONES.find((z) => z.id === seg.zoneId) || STATION_ZONES[0];
        const segSignTex =
          zoneSignboardTextures[segZone.id] || zoneSignboardTextures.local_platform;
        const stallTex =
          idx % 3 === 0 ? chaiStallTex : idx % 3 === 1 ? bookStallTex : snackStallTex;

        const isStationLike =
          segZone.id === 'local_platform' ||
          segZone.id === 'city_outskirts' ||
          segZone.id === 'metro_terminal';
        const isYard = segZone.id === 'rail_yard';
        const isRural = segZone.id === 'rural_track';
        const isBridge = segZone.id === 'riverside_bridge';
        const isTunnel = segZone.id === 'tunnel';

        return (
          <group
            key={idx}
            ref={(el) => {
              sideSegmentGroupsRef.current[idx] = el;
            }}
            position={[0, 0, seg.z]}
          >
            {[-1, 1].map((side) => (
              <group key={side}>
                <mesh
                  position={[side * 5.35, 0.22, 0]}
                  rotation={[0, side > 0 ? Math.PI : 0, 0]}
                  receiveShadow
                >
                  <boxGeometry args={[3.4, 0.5, SIDE_SEGMENT_LENGTH + 0.08]} />
                  <meshStandardMaterial
                    map={isRural ? undefined : platformDeckTex}
                    color={isRural ? '#688E41' : isBridge ? '#922B21' : '#FFFFFF'}
                    roughness={segZone.platformRoughness}
                    metalness={segZone.platformMetalness}
                  />
                </mesh>

                {isStationLike && (
                  <group>
                    <mesh position={[side * 6.95, 1.45, 0]}>
                      <boxGeometry args={[0.32, 2.4, SIDE_SEGMENT_LENGTH]} />
                      <meshStandardMaterial map={brickWallTex} roughness={0.8} />
                    </mesh>

                    {[-3.8, 3.8].map((pz, pi) => (
                      <mesh key={pi} position={[side * 4.45, 2.45, pz]}>
                        <cylinderGeometry args={[0.15, 0.19, 4.5, 10]} />
                        <meshStandardMaterial
                          color={segZone.pillarColor}
                          roughness={0.4}
                          metalness={0.35}
                        />
                      </mesh>
                    ))}
                    <mesh
                      position={[side * 5.25, 4.55, 0]}
                      rotation={[0, 0, side * 0.14]}
                    >
                      <boxGeometry args={[3.2, 0.16, SIDE_SEGMENT_LENGTH]} />
                      <meshStandardMaterial color={segZone.roofColor} roughness={0.5} />
                    </mesh>

                    {(idx + (side < 0 ? 0 : 1)) % 2 === 0 && (
                      <group position={[side * 4.55, 0.48, -2.2]}>
                        <mesh position={[-1.0, 0.95, 0]}>
                          <cylinderGeometry args={[0.06, 0.06, 1.9, 8]} />
                          <meshStandardMaterial color="#1A1615" />
                        </mesh>
                        <mesh position={[1.0, 0.95, 0]}>
                          <cylinderGeometry args={[0.06, 0.06, 1.9, 8]} />
                          <meshStandardMaterial color="#1A1615" />
                        </mesh>
                        <mesh position={[0, 1.55, 0]}>
                          <boxGeometry args={[2.5, 0.9, 0.14]} />
                          <meshBasicMaterial map={segSignTex} />
                        </mesh>
                      </group>
                    )}

                    <group position={[side * 5.15, 0.48, 2.4]}>
                      <mesh position={[0, 0.58, 0]} castShadow>
                        <boxGeometry args={[1.38, 0.98, 1.7]} />
                        <meshStandardMaterial map={stallTex} roughness={0.6} />
                      </mesh>
                      <mesh position={[0, 1.22, 0.32]}>
                        <cylinderGeometry args={[0.17, 0.21, 0.35, 10]} />
                        <meshStandardMaterial
                          color="#F2B705"
                          metalness={0.8}
                          roughness={0.2}
                        />
                      </mesh>
                      <mesh position={[0, 1.65, 0]}>
                        <cylinderGeometry args={[0.04, 0.04, 1.45, 8]} />
                        <meshStandardMaterial color="#1A1615" />
                      </mesh>
                      <mesh position={[0, 2.35, 0]}>
                        <coneGeometry args={[1.36, 0.66, 8]} />
                        <meshStandardMaterial
                          color={idx % 2 === 0 ? '#C83E2B' : '#145A64'}
                        />
                      </mesh>
                      <mesh position={[0, 2.36, 0]} rotation={[0, Math.PI / 8, 0]}>
                        <coneGeometry args={[1.34, 0.67, 4]} />
                        <meshStandardMaterial color="#F2B705" />
                      </mesh>
                    </group>

                    <group position={[side * 5.05, 0.48, -5.0]}>
                      <mesh position={[0, 0.28, 0]}>
                        <boxGeometry args={[0.7, 0.12, 1.6]} />
                        <meshStandardMaterial color="#78350F" />
                      </mesh>
                      <mesh position={[side * 0.28, 0.55, 0]}>
                        <boxGeometry args={[0.1, 0.48, 1.6]} />
                        <meshStandardMaterial color="#5C2D16" />
                      </mesh>
                      <mesh position={[0, 0.24, 1.35]}>
                        <boxGeometry args={[0.62, 0.36, 0.48]} />
                        <meshStandardMaterial color="#1D4ED8" />
                      </mesh>
                      <mesh position={[0, 0.52, 1.35]}>
                        <boxGeometry args={[0.48, 0.24, 0.38]} />
                        <meshStandardMaterial color="#DC2626" />
                      </mesh>
                    </group>

                    <group position={[side * 3.85, 4.1, 1.0]}>
                      <mesh
                        position={[side * 0.85, 0.05, 0]}
                        rotation={[0, 0, side * 0.35]}
                      >
                        <cylinderGeometry args={[0.14, 0.22, 2.5, 8]} />
                        <meshStandardMaterial color="#4A2C1D" />
                      </mesh>
                      <mesh position={[0, 0.52, 0]}>
                        <sphereGeometry args={[1.1, 9, 9]} />
                        <meshStandardMaterial color={segZone.foliageColor} />
                      </mesh>
                      <mesh position={[-side * 0.45, 0.38, 0.35]}>
                        <sphereGeometry args={[0.42, 8, 8]} />
                        <meshBasicMaterial
                          color={idx % 2 === 0 ? '#D9381E' : '#F26419'}
                        />
                      </mesh>
                      <mesh position={[side * 0.25, 0.65, 0.3]}>
                        <sphereGeometry args={[0.38, 8, 8]} />
                        <meshBasicMaterial color="#F2B705" />
                      </mesh>
                    </group>
                  </group>
                )}

                {isYard && (
                  <group>
                    <group position={[side * 5.65, 0.45, 0]}>
                      <IndianRailwayTrainMesh
                        sideTex={trainSideTex}
                        frontTex={trainFrontTex}
                        roofColor={segZone.roofColor}
                      />
                    </group>
                    <group position={[side * 3.9, 0.48, -3.5]}>
                      <mesh position={[0, 1.3, 0]}>
                        <cylinderGeometry args={[0.06, 0.06, 2.6, 8]} />
                        <meshStandardMaterial color="#334155" />
                      </mesh>
                      <mesh position={[0, 2.3, 0]}>
                        <boxGeometry args={[0.3, 0.72, 0.2]} />
                        <meshStandardMaterial color="#0F172A" />
                      </mesh>
                      <mesh position={[0, 2.46, 0.11]}>
                        <sphereGeometry args={[0.09, 8, 8]} />
                        <meshBasicMaterial color="#FF3B30" />
                      </mesh>
                      <mesh position={[0, 2.14, 0.11]}>
                        <sphereGeometry args={[0.09, 8, 8]} />
                        <meshBasicMaterial color="#00FF66" />
                      </mesh>
                    </group>
                  </group>
                )}

                {isRural && (
                  <group>
                    <mesh position={[side * 6.0, 0.5, 0]}>
                      <boxGeometry args={[2.8, 0.12, SIDE_SEGMENT_LENGTH]} />
                      <meshStandardMaterial color="#EAB308" roughness={0.9} />
                    </mesh>
                    {[-4, 0, 4].map((fz, fi) => (
                      <mesh key={fi} position={[side * 4.35, 0.75, fz]}>
                        <boxGeometry args={[0.14, 0.7, 0.14]} />
                        <meshStandardMaterial color="#5C4033" />
                      </mesh>
                    ))}
                    <mesh position={[side * 4.35, 0.9, 0]}>
                      <boxGeometry args={[0.08, 0.1, SIDE_SEGMENT_LENGTH]} />
                      <meshStandardMaterial color="#78350F" />
                    </mesh>
                    {[-3.2, 2.8].map((pz, pi) => (
                      <group key={pi} position={[side * (5.1 + pi * 0.7), 0.48, pz]}>
                        <mesh position={[0, 1.8, 0]} rotation={[0, 0, -side * 0.12]}>
                          <cylinderGeometry args={[0.14, 0.22, 3.6, 8]} />
                          <meshStandardMaterial color="#5C4033" />
                        </mesh>
                        <mesh position={[-side * 0.22, 3.7, 0]}>
                          <sphereGeometry args={[1.25, 9, 9]} />
                          <meshStandardMaterial color="#2E7D32" />
                        </mesh>
                      </group>
                    ))}
                  </group>
                )}

                {isBridge && (
                  <group>
                    {[-4.2, 0, 4.2].map((bz, bi) => (
                      <group key={bi} position={[side * 3.9, 2.65, bz]}>
                        <mesh>
                          <boxGeometry args={[0.34, 5.3, 0.34]} />
                          <meshStandardMaterial
                            color="#A93226"
                            metalness={0.45}
                            roughness={0.4}
                          />
                        </mesh>
                        <mesh position={[0, 0, -2.1]} rotation={[0.68, 0, 0]}>
                          <boxGeometry args={[0.24, 6.2, 0.24]} />
                          <meshStandardMaterial
                            color="#922B21"
                            metalness={0.45}
                            roughness={0.4}
                          />
                        </mesh>
                      </group>
                    ))}
                    <mesh position={[side * 3.9, 5.32, 0]}>
                      <boxGeometry args={[0.38, 0.36, SIDE_SEGMENT_LENGTH]} />
                      <meshStandardMaterial color="#A93226" metalness={0.45} roughness={0.4} />
                    </mesh>
                  </group>
                )}

                {isTunnel && (
                  <group>
                    <mesh position={[side * 4.35, 2.2, 0]}>
                      <boxGeometry args={[0.45, 4.4, SIDE_SEGMENT_LENGTH]} />
                      <meshStandardMaterial color="#4E342E" roughness={0.9} />
                    </mesh>
                    {[-3.5, 3.5].map((lz, li) => (
                      <mesh key={li} position={[side * 3.95, 2.35, lz]}>
                        <sphereGeometry args={[0.2, 8, 8]} />
                        <meshBasicMaterial color="#FDE047" />
                      </mesh>
                    ))}
                  </group>
                )}
              </group>
            ))}

            {isStationLike && idx % 3 === 0 && (
              <group position={[0, 5.15, 0]}>
                <mesh position={[0, 0.15, 0]}>
                  <boxGeometry args={[11.2, 0.24, 1.3]} />
                  <meshStandardMaterial color="#4A5568" metalness={0.5} roughness={0.4} />
                </mesh>
                <mesh position={[0, 1.05, 0]}>
                  <boxGeometry args={[11.2, 0.2, 1.3]} />
                  <meshStandardMaterial color="#4A5568" metalness={0.5} roughness={0.4} />
                </mesh>
                {/* Train Schedule LED Board mounted cleanly on the footbridge face (sweet-spot height: visible & clear of jumps/train roofs) */}
                <mesh position={[0, 0.32, 0.68]}>
                  <boxGeometry args={[4.6, 0.8, 0.14]} />
                  <meshBasicMaterial map={departureLedTex} />
                </mesh>
              </group>
            )}

            {segZone.id === 'metro_terminal' && (
              <group position={[0, 5.1, 0]}>
                <mesh>
                  <torusGeometry args={[5.2, 0.18, 8, 24, Math.PI]} />
                  <meshStandardMaterial color="#8F241E" metalness={0.4} roughness={0.4} />
                </mesh>
              </group>
            )}

            {isBridge && (
              <group>
                <mesh position={[0, 5.32, -3]}>
                  <boxGeometry args={[8.1, 0.34, 0.34]} />
                  <meshStandardMaterial color="#A93226" metalness={0.45} roughness={0.4} />
                </mesh>
                <mesh position={[0, 5.32, 3]}>
                  <boxGeometry args={[8.1, 0.34, 0.34]} />
                  <meshStandardMaterial color="#A93226" metalness={0.45} roughness={0.4} />
                </mesh>
                <mesh position={[0, -0.58, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <planeGeometry args={[95, SIDE_SEGMENT_LENGTH + 0.2]} />
                  <meshStandardMaterial color="#1E88E5" roughness={0.18} metalness={0.65} />
                </mesh>
              </group>
            )}

            {isTunnel && (
              <group>
                {[-4.2, 0, 4.2].map((tz, ti) => (
                  <mesh key={ti} position={[0, 2.15, tz]}>
                    <torusGeometry args={[4.6, 0.58, 10, 24, Math.PI]} />
                    <meshStandardMaterial color="#3E2723" roughness={0.88} />
                  </mesh>
                ))}
              </group>
            )}
          </group>
        );
      })}

      {/* ================= POOLED TRACK OBSTACLES (ALL 8 CATEGORIES A-H) ================= */}
      {obstaclesRef.current.map((obs, idx) => (
        <group
          key={idx}
          ref={(el) => {
            obstacleGroupsRef.current[idx] = el;
          }}
          position={[LANES[obs.lane], 0, obs.z]}
          visible={screen !== 'home' && obs.active}
        >
          {/* A1. Low Red-and-White Railway Barrier (Jump Over) */}
          {obs.kind === 'barrier_low' && (
            <group>
              <mesh position={[-0.78, 0.45, 0]}>
                <cylinderGeometry args={[0.06, 0.06, 0.9, 8]} />
                <meshStandardMaterial color="#1E293B" />
              </mesh>
              <mesh position={[0.78, 0.45, 0]}>
                <cylinderGeometry args={[0.06, 0.06, 0.9, 8]} />
                <meshStandardMaterial color="#1E293B" />
              </mesh>
              <mesh position={[0, 0.65, 0]} castShadow>
                <boxGeometry args={[1.76, 0.45, 0.16]} />
                <meshBasicMaterial map={barrierTex} />
              </mesh>
              <mesh position={[-0.75, 0.98, 0]}>
                <sphereGeometry args={[0.1, 10, 10]} />
                <meshBasicMaterial color="#FF3B30" />
              </mesh>
              <mesh position={[0.75, 0.98, 0]}>
                <sphereGeometry args={[0.1, 10, 10]} />
                <meshBasicMaterial color="#FF3B30" />
              </mesh>
            </group>
          )}

          {/* A2. Full-Height Red-and-White Railway Barricade (Switch Lanes) */}
          {obs.kind === 'barrier_tall' && (
            <group>
              <mesh position={[-0.82, 1.05, 0]}>
                <boxGeometry args={[0.14, 2.1, 0.18]} />
                <meshStandardMaterial color="#1E293B" />
              </mesh>
              <mesh position={[0.82, 1.05, 0]}>
                <boxGeometry args={[0.14, 2.1, 0.18]} />
                <meshStandardMaterial color="#1E293B" />
              </mesh>
              <mesh position={[0, 0.65, 0]} castShadow>
                <boxGeometry args={[1.78, 0.55, 0.18]} />
                <meshBasicMaterial map={barrierTex} />
              </mesh>
              <mesh position={[0, 1.45, 0]} castShadow>
                <boxGeometry args={[1.78, 0.55, 0.18]} />
                <meshBasicMaterial map={barrierTex} />
              </mesh>
              <mesh position={[0, 2.05, 0]}>
                <sphereGeometry args={[0.14, 10, 10]} />
                <meshBasicMaterial color="#FF3B30" />
              </mesh>
            </group>
          )}

          {/* B1. Small Station Luggage Stack (Jump Over) */}
          {obs.kind === 'luggage_small' && (
            <group>
              <mesh position={[-0.22, 0.24, 0]} castShadow>
                <boxGeometry args={[0.82, 0.44, 0.58]} />
                <meshStandardMaterial color="#9E2A2B" />
              </mesh>
              <mesh position={[0.32, 0.22, 0.08]} castShadow>
                <boxGeometry args={[0.58, 0.4, 0.48]} />
                <meshStandardMaterial color="#145A64" />
              </mesh>
              <mesh position={[-0.1, 0.56, 0]} castShadow>
                <boxGeometry args={[0.56, 0.24, 0.42]} />
                <meshStandardMaterial color="#F2B705" />
              </mesh>
            </group>
          )}

          {/* B2. Large Station Luggage Trolley (Switch Lanes) */}
          {obs.kind === 'luggage_trolley' && (
            <group>
              <mesh position={[0, 0.25, 0]} castShadow>
                <boxGeometry args={[1.45, 0.35, 1.3]} />
                <meshStandardMaterial color="#1D4ED8" />
              </mesh>
              <mesh position={[-0.25, 0.68, 0]} castShadow>
                <boxGeometry args={[0.78, 0.52, 0.95]} />
                <meshStandardMaterial color="#DC2626" />
              </mesh>
              <mesh position={[0.3, 0.65, 0]} castShadow>
                <boxGeometry args={[0.62, 0.48, 0.85]} />
                <meshStandardMaterial color="#FACC15" />
              </mesh>
              <mesh position={[0, 1.18, 0]} castShadow>
                <boxGeometry args={[0.92, 0.52, 0.75]} />
                <meshStandardMaterial color="#10B981" />
              </mesh>
            </group>
          )}

          {/* C. Overhead Railway Signal Pole Beam & Cables (Slide Under) */}
          {obs.kind === 'overhead_pole_beam' && (
            <group>
              <mesh position={[-0.88, 1.45, 0]}>
                <cylinderGeometry args={[0.08, 0.1, 2.9, 10]} />
                <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.3} />
              </mesh>
              <mesh position={[0.88, 1.45, 0]}>
                <cylinderGeometry args={[0.08, 0.1, 2.9, 10]} />
                <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.3} />
              </mesh>
              <mesh position={[0, 1.72, 0]} castShadow>
                <boxGeometry args={[1.92, 0.82, 0.22]} />
                <meshStandardMaterial color="#F2B705" />
              </mesh>
              <mesh position={[0, 1.72, 0.12]}>
                <boxGeometry args={[1.7, 0.52, 0.04]} />
                <meshBasicMaterial color="#9E2A2B" />
              </mesh>
            </group>
          )}

          {/* D. Traditional Railway Station Bench (Jump Over or Switch Lanes) */}
          {obs.kind === 'station_bench' && (
            <group>
              <mesh position={[0, 0.36, 0]} castShadow>
                <boxGeometry args={[1.55, 0.12, 0.62]} />
                <meshStandardMaterial color="#854D0E" />
              </mesh>
              <mesh position={[0, 0.64, -0.24]} castShadow>
                <boxGeometry args={[1.55, 0.42, 0.1]} />
                <meshStandardMaterial color="#713F12" />
              </mesh>
              {[-0.65, 0.65].map((bx, bi) => (
                <mesh key={bi} position={[bx, 0.2, 0]}>
                  <boxGeometry args={[0.12, 0.4, 0.58]} />
                  <meshStandardMaterial color="#1E293B" />
                </mesh>
              ))}
            </group>
          )}

          {/* E. Tea Stall & Vendor Cart (Switch Lanes) */}
          {obs.kind === 'chai_cart' && (
            <group>
              <mesh position={[0, 0.55, 0]} castShadow>
                <boxGeometry args={[1.38, 0.95, 1.38]} />
                <meshStandardMaterial map={chaiStallTex} />
              </mesh>
              <mesh position={[0, 1.2, 0]}>
                <cylinderGeometry args={[0.22, 0.26, 0.42, 12]} />
                <meshStandardMaterial color="#FACC15" metalness={0.8} roughness={0.2} />
              </mesh>
              <mesh position={[0, 1.88, 0]}>
                <coneGeometry args={[1.05, 0.58, 8]} />
                <meshStandardMaterial color="#C83E2B" />
              </mesh>
            </group>
          )}

          {/* F1. Stationary Train with Boarding Ramp (1, 2, or 3 Coupled Coaches!) */}
          {obs.kind === 'ramp_train' && (
            <IndianRailwayTrainMesh
              sideTex={trainSideTex}
              frontTex={trainFrontTex}
              roofColor={zoneConfig.roofColor}
              hasRamp={true}
              coachCount={obs.coachCount}
            />
          )}

          {/* F2. Stationary Train (1, 2, or 3 Coupled Coaches!) */}
          {obs.kind === 'stationary_train' && (
            <IndianRailwayTrainMesh
              sideTex={trainSideTex}
              frontTex={trainFrontTex}
              roofColor={zoneConfig.roofColor}
              hasRamp={false}
              coachCount={obs.coachCount}
            />
          )}

          {/* F3. Oncoming Express Train (1, 2, or 3 Coupled Coaches!) */}
          {obs.kind === 'moving_train' && (
            <IndianRailwayTrainMesh
              sideTex={trainSideTex}
              frontTex={trainFrontTex}
              roofColor={zoneConfig.roofColor}
              hasRamp={false}
              isOncoming={true}
              coachCount={obs.coachCount}
            />
          )}

          {/* G. Low Overhead Railway Sign & Clearance Barrier (Slide Under) */}
          {obs.kind === 'barrier_high' && (
            <group>
              <mesh position={[-0.86, 1.35, 0]}>
                <boxGeometry args={[0.14, 2.7, 0.22]} />
                <meshStandardMaterial color="#FACC15" />
              </mesh>
              <mesh position={[0.86, 1.35, 0]}>
                <boxGeometry args={[0.14, 2.7, 0.22]} />
                <meshStandardMaterial color="#FACC15" />
              </mesh>
              <mesh position={[0, 1.75, 0]} castShadow>
                <boxGeometry args={[1.86, 0.95, 0.26]} />
                <meshBasicMaterial map={barrierTex} />
              </mesh>
            </group>
          )}

          {/* H. Level-Crossing Boom Gate & Warning Lights (Slide Under) */}
          {obs.kind === 'crossing_gate' && (
            <group>
              <mesh position={[-0.92, 1.15, 0]}>
                <cylinderGeometry args={[0.12, 0.14, 2.3, 10]} />
                <meshStandardMaterial color="#F2B705" />
              </mesh>
              <mesh position={[0, 1.62, 0]} castShadow>
                <boxGeometry args={[1.95, 0.65, 0.18]} />
                <meshBasicMaterial map={barrierTex} />
              </mesh>
              <mesh position={[-0.92, 2.35, 0]}>
                <sphereGeometry args={[0.14, 10, 10]} />
                <meshBasicMaterial color="#FF3B30" />
              </mesh>
            </group>
          )}
        </group>
      ))}

      {/* ================= POOLED COLLECTIBLES: EMBOSSED TTT COINS & ALL 4 POWER-UPS ================= */}
      {collectiblesRef.current.map((col, idx) => (
        <group
          key={idx}
          ref={(el) => {
            collectibleGroupsRef.current[idx] = el;
          }}
          position={[col.x, col.y, col.z]}
          visible={screen !== 'home' && col.active}
        >
          {/* Section 5: Circular Gold Coin with Embossed "TTT" Lettering & Warm Glowing Outline */}
          {col.kind === 'note' && (
            <group>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.38, 0.38, 0.1, 24]} />
                <meshStandardMaterial
                  color="#FACC15"
                  emissive="#F59E0B"
                  emissiveIntensity={0.48}
                  metalness={0.82}
                  roughness={0.18}
                />
              </mesh>
              <mesh position={[0, 0, 0.056]}>
                <circleGeometry args={[0.36, 24]} />
                <meshBasicMaterial map={goldenCoinTex} side={THREE.DoubleSide} />
              </mesh>
              <mesh position={[0, 0, -0.056]} rotation={[0, Math.PI, 0]}>
                <circleGeometry args={[0.36, 24]} />
                <meshBasicMaterial map={goldenCoinTex} side={THREE.DoubleSide} />
              </mesh>
              <mesh position={[0, 0, 0]}>
                <ringGeometry args={[0.39, 0.46, 24]} />
                <meshBasicMaterial
                  color="#FEF08A"
                  transparent
                  opacity={0.72}
                  side={THREE.DoubleSide}
                />
              </mesh>
            </group>
          )}

          {/* Power-Up A: TTT Magnet (Red-and-Gold Horseshoe Magnet) */}
          {col.kind === 'headphones_magnet' && (
            <group>
              <mesh rotation={[0, 0, Math.PI]}>
                <torusGeometry args={[0.34, 0.11, 12, 20, Math.PI]} />
                <meshStandardMaterial
                  color="#DC2626"
                  emissive="#DC2626"
                  emissiveIntensity={0.45}
                />
              </mesh>
              <mesh position={[-0.34, -0.12, 0]}>
                <boxGeometry args={[0.2, 0.22, 0.2]} />
                <meshBasicMaterial color="#FACC15" />
              </mesh>
              <mesh position={[0.34, -0.12, 0]}>
                <boxGeometry args={[0.2, 0.22, 0.2]} />
                <meshBasicMaterial color="#FACC15" />
              </mesh>
              <mesh>
                <ringGeometry args={[0.52, 0.6, 24]} />
                <meshBasicMaterial color="#FACC15" side={THREE.DoubleSide} />
              </mesh>
            </group>
          )}

          {/* Power-Up B: Speed Boost (Stylised Running Shoe with Golden Trail) */}
          {col.kind === 'chai_speed' && (
            <group>
              <mesh position={[0, -0.05, 0]}>
                <boxGeometry args={[0.36, 0.28, 0.62]} />
                <meshStandardMaterial
                  color="#EA580C"
                  emissive="#F97316"
                  emissiveIntensity={0.5}
                />
              </mesh>
              <mesh position={[0, -0.2, 0]}>
                <boxGeometry args={[0.4, 0.1, 0.66]} />
                <meshBasicMaterial color="#FFFDF7" />
              </mesh>
              <mesh position={[0, 0.1, -0.1]} rotation={[0.4, 0, 0]}>
                <boxGeometry args={[0.55, 0.14, 0.28]} />
                <meshBasicMaterial color="#FACC15" />
              </mesh>
              <mesh>
                <ringGeometry args={[0.52, 0.6, 24]} />
                <meshBasicMaterial color="#FACC15" side={THREE.DoubleSide} />
              </mesh>
            </group>
          )}

          {/* Power-Up C: Shield (Blue-and-Gold Protective Shield) */}
          {col.kind === 'shield_powerup' && (
            <group>
              <mesh>
                <octahedronGeometry args={[0.42, 1]} />
                <meshStandardMaterial
                  color="#2563EB"
                  emissive="#3B82F6"
                  emissiveIntensity={0.55}
                  metalness={0.5}
                  roughness={0.2}
                />
              </mesh>
              <mesh>
                <ringGeometry args={[0.44, 0.56, 6]} />
                <meshBasicMaterial color="#FACC15" side={THREE.DoubleSide} />
              </mesh>
            </group>
          )}

          {/* Power-Up D: Score Multiplier (Glowing Golden x2 Symbol) */}
          {col.kind === 'pick_multiplier' && (
            <group>
              <mesh>
                <cylinderGeometry args={[0.44, 0.44, 0.14, 6]} />
                <meshStandardMaterial
                  color="#FACC15"
                  emissive="#F59E0B"
                  emissiveIntensity={0.75}
                />
              </mesh>
              <mesh>
                <ringGeometry args={[0.5, 0.6, 24]} />
                <meshBasicMaterial color="#FEF08A" side={THREE.DoubleSide} />
              </mesh>
            </group>
          )}

          {/* Special Sequence E: Rail Rush Maintenance Trolley Token */}
          {col.kind === 'trolley_token' && (
            <group>
              <mesh>
                <boxGeometry args={[0.62, 0.34, 0.46]} />
                <meshStandardMaterial
                  color="#F2B705"
                  emissive="#D97706"
                  emissiveIntensity={0.5}
                />
              </mesh>
              <mesh position={[0, 0.28, 0]}>
                <boxGeometry args={[0.55, 0.12, 0.12]} />
                <meshBasicMaterial color="#C83E2B" />
              </mesh>
              <mesh>
                <ringGeometry args={[0.54, 0.62, 20]} />
                <meshBasicMaterial color="#00FF66" side={THREE.DoubleSide} />
              </mesh>
            </group>
          )}

          {/* Mystery Train Ticket Bonus */}
          {col.kind === 'ticket' && (
            <group>
              <mesh>
                <boxGeometry args={[0.68, 0.44, 0.12]} />
                <meshStandardMaterial
                  color="#C83E2B"
                  emissive="#C83E2B"
                  emissiveIntensity={0.6}
                />
              </mesh>
              <mesh position={[0, 0, 0.065]}>
                <planeGeometry args={[0.56, 0.32]} />
                <meshBasicMaterial color="#FACC15" />
              </mesh>
            </group>
          )}
        </group>
      ))}

      {/* SCATTERING STATION PIGEONS */}
      {pigeonsRef.current.map((pig, idx) => (
        <group
          key={idx}
          ref={(el) => {
            pigeonGroupsRef.current[idx] = el;
          }}
          position={[pig.x, pig.y, pig.z]}
        >
          <mesh>
            <coneGeometry args={[0.16, 0.32, 5]} />
            <meshStandardMaterial color="#E2E8F0" />
          </mesh>
        </group>
      ))}

      {/* ACTIVE OUTSTATION SINGER 3D RUNNER */}
      <RunnerModel
        member={activeMember}
        nextMember={nextMember}
        physicsRef={runnerPhysics}
        cameraMode={cameraMode}
      />

      {/* LIVE SAME-TRACK 3D TEAMMATE RUNNERS (Visible right beside/ahead of you when running in a Squad!) */}
      <TeammateRunners3D physicsRef={runnerPhysics} />

      {/* MENACING KIWI THE SHADOW PANTHER-CAT CHASER */}
      <KiwiCatModel
        physicsRef={runnerPhysics}
        kiwiProximity={0.22}
        isPouncing={kiwiPouncing}
        speed={10}
      />
    </group>
  );
};
