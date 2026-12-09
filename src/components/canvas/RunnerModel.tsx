import React, { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { BandMemberConfig } from '../../config/members';
import { CameraAngleMode, useGameStore } from '../../state/gameStore';
import { AnimatedMemberPuppet, PuppetActionMode } from '../ui/AnimatedMemberPuppet';

export interface RunnerPhysicsState {
  laneIndex: number;
  y: number;
  vy: number;
  groundY: number;
  jumpsUsed: number;
  slideTimer: number;
  landTimer?: number;
  invulnerableTimer: number;
  beatPulse: number;
  spawnTimer: number;
  collectibleTimer: number;
  bgTrainZ: number;
}

export const LANES = [-2.2, 0, 2.2];

interface RunnerModelProps {
  member: BandMemberConfig;
  nextMember?: BandMemberConfig;
  physicsRef?: React.MutableRefObject<RunnerPhysicsState>;
  speed?: number;
  handoffProgress?: number;
  hasShield?: boolean;
  hasMagnet?: boolean;
  hasSpeedBoost?: boolean;
  hasSlowMo?: boolean;
  cameraMode?: CameraAngleMode;
  isPreview?: boolean;
}

/**
 * Clean 60fps Animated Singer Runner on the 3D Indian Railways Tracks
 *
 * Strictly follows user requirement:
 * - "no character will have their individual superpower or something, just them in their clothes running,
 *   and also no special graphic except from the power ups should surround them"
 * - Removed all permanent ground aura rings, jetpack wings, chrono rings, and individual superpowers.
 * - Only displays a subtle 3D indicator when one of the 4 track power-ups (Magnet, Speed Boost, Shield)
 *   or the Rail Trolley cart is actively collected on the track.
 */
export const RunnerModel: React.FC<RunnerModelProps> = React.memo(
  ({ member, physicsRef, isPreview = false }) => {
    const groupRef = useRef<THREE.Group>(null);
    const characterDomRef = useRef<HTMLDivElement>(null);

    // Only track-collected power-up visuals (hidden by default!)
    const trolleyGroupRef = useRef<THREE.Group>(null);
    const trolleyWheelsRef = useRef<THREE.Group>(null);
    const shieldGroupRef = useRef<THREE.Group>(null);
    const shieldMeshRef = useRef<THREE.Mesh>(null);
    const magnetRingRef = useRef<THREE.Mesh>(null);
    const speedConeRef = useRef<THREE.Group>(null);

    const screen = useGameStore((s) => s.screen);

    const [currentAction, setCurrentAction] = useState<PuppetActionMode>('groove');
    const lastActionRef = useRef<PuppetActionMode>('groove');

    useFrame((state, rawDelta) => {
      if (!groupRef.current) return;
      const delta = Math.min(0.05, rawDelta);

      if (isPreview) {
        groupRef.current.position.set(0, -0.88, 0);
        return;
      }

      const store = useGameStore.getState();
      const phys = physicsRef?.current;
      const targetLaneX = phys ? LANES[phys.laneIndex] : 0;
      const jumpY = phys ? phys.y : 0;

      // Frame-rate-independent exponential smoothing (~0.15s lane switch duration)
      const prevX = groupRef.current.position.x;
      const lerpAlpha = 1 - Math.exp(-22 * delta);
      const nextX =
        Math.abs(targetLaneX - prevX) < 0.005
          ? targetLaneX
          : THREE.MathUtils.lerp(prevX, targetLaneX, lerpAlpha);
      const velocityX = (nextX - prevX) / Math.max(0.001, delta);

      groupRef.current.position.x = nextX;
      groupRef.current.position.y = jumpY;

      // Direct 60fps DOM banking tilt on the character wrapper
      if (characterDomRef.current) {
        const bankDeg = THREE.MathUtils.clamp(velocityX * 2.1, -18, 18);
        const shiftPx = THREE.MathUtils.clamp(velocityX * 1.4, -12, 12);
        characterDomRef.current.style.transform = `translate3d(${shiftPx.toFixed(
          1
        )}px, 0px, 0px) rotate(${bankDeg.toFixed(1)}deg)`;
      }

      // Connect character animation state to actual running, jumping, landing, sliding, falling, or trolley
      let nextAct: PuppetActionMode = 'groove';
      if (store.screen === 'gameover' || store.kiwiPouncing) {
        nextAct = 'fall';
      } else if (store.screen === 'playing') {
        if (store.trolleyActiveSec > 0) {
          nextAct = 'trolley';
        } else if (phys && phys.slideTimer > 0) {
          nextAct = 'slide';
        } else if (phys && phys.y > phys.groundY + 0.08) {
          nextAct = 'jump';
        } else if (phys && (phys.landTimer || 0) > 0) {
          nextAct = 'land';
        } else {
          nextAct = 'sprint';
        }
      }

      if (nextAct !== lastActionRef.current) {
        lastActionRef.current = nextAct;
        setCurrentAction(nextAct);
      }

      // ONLY show a visual when a track power-up (Shield, Magnet, Speed Boost) or Trolley is active
      const hasShield = store.activePowerUps.shield_powerup > 0;
      const hasMagnet = store.activePowerUps.headphones_magnet > 0;
      const hasSpeedBoost = store.activePowerUps.chai_speed > 0;

      if (trolleyGroupRef.current) {
        trolleyGroupRef.current.visible = store.trolleyActiveSec > 0;
        if (store.trolleyActiveSec > 0 && trolleyWheelsRef.current) {
          trolleyWheelsRef.current.children.forEach((wheel) => {
            wheel.rotation.x -= delta * store.speed * 2.2;
          });
        }
      }

      if (shieldGroupRef.current) {
        shieldGroupRef.current.visible = hasShield;
        if (hasShield && shieldMeshRef.current) {
          shieldMeshRef.current.rotation.y += delta * 2.5;
          shieldMeshRef.current.rotation.x += delta * 1.2;
        }
      }

      if (magnetRingRef.current) {
        magnetRingRef.current.visible = hasMagnet;
        if (hasMagnet) {
          magnetRingRef.current.rotation.z += delta * 4;
          const s = 1 + Math.sin(state.clock.elapsedTime * 8) * 0.12;
          magnetRingRef.current.scale.set(s, s, 1);
        }
      }

      if (speedConeRef.current) {
        speedConeRef.current.visible = hasSpeedBoost;
      }
    });

    return (
      <group ref={groupRef}>
        {/* CRISP ANIMATED CHARACTER IN 3D TRACK SPACE (JUST THEM IN THEIR CLOTHES RUNNING) */}
        <Html
          center
          position={[0, 1.32, 0]}
          zIndexRange={[18, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <div
            ref={characterDomRef}
            className="flex flex-col items-center pointer-events-none select-none will-change-transform"
          >
            <AnimatedMemberPuppet
              member={member}
              action={currentAction}
              size={screen === 'home' ? 'lg' : 'md'}
              interactive={false}
            />
          </div>
        </Html>

        {/* 3D RAIL RUSH MAINTENANCE TROLLEY VEHICLE (Only during special trolley sequence) */}
        <group ref={trolleyGroupRef} position={[0, 0.25, 0]} visible={false}>
          <mesh position={[0, 0.22, 0]} castShadow>
            <boxGeometry args={[1.42, 0.36, 1.75]} />
            <meshStandardMaterial color="#F2B705" metalness={0.35} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.24, 0]}>
            <boxGeometry args={[1.46, 0.14, 1.78]} />
            <meshStandardMaterial color="#9E2A2B" />
          </mesh>
          <mesh position={[0, 0.35, -0.9]}>
            <sphereGeometry args={[0.14, 10, 10]} />
            <meshBasicMaterial color="#FEF08A" />
          </mesh>
          <group ref={trolleyWheelsRef}>
            {[
              [-0.62, 0, -0.58],
              [0.62, 0, -0.58],
              [-0.62, 0, 0.58],
              [0.62, 0, 0.58],
            ].map((pos, wi) => (
              <mesh
                key={wi}
                position={pos as [number, number, number]}
                rotation={[0, 0, Math.PI / 2]}
              >
                <cylinderGeometry args={[0.24, 0.24, 0.12, 14]} />
                <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.2} />
              </mesh>
            ))}
          </group>
        </group>

        {/* TRACK POWER-UP VISUAL 1: BLUE-AND-GOLD PROTECTIVE SHIELD (Only when Shield power-up is active) */}
        <group ref={shieldGroupRef} visible={false}>
          <mesh ref={shieldMeshRef} position={[0, 1.1, 0]}>
            <icosahedronGeometry args={[1.22, 1]} />
            <meshBasicMaterial color="#3B82F6" transparent opacity={0.32} wireframe />
          </mesh>
        </group>

        {/* TRACK POWER-UP VISUAL 2: RED-AND-GOLD TTT MAGNET (Only when Magnet power-up is active) */}
        <mesh
          ref={magnetRingRef}
          position={[0, 1.0, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          visible={false}
        >
          <torusGeometry args={[1.45, 0.05, 10, 32]} />
          <meshBasicMaterial color="#EF4444" transparent opacity={0.75} />
        </mesh>

        {/* TRACK POWER-UP VISUAL 3: SPEED BOOST GOLDEN TRAIL (Only when Speed Boost power-up is active) */}
        <group ref={speedConeRef} position={[0, 0.95, 0.7]} visible={false}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.68, 2.0, 12, 1, true]} />
            <meshBasicMaterial
              color="#F2B705"
              transparent
              opacity={0.45}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      </group>
    );
  }
);
