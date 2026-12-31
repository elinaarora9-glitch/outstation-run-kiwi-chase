import React, { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { MEMBERS_CONFIG, BandMemberConfig } from '../../config/members';
import { useGameStore } from '../../state/gameStore';
import { TeamMember } from '../../services/teamService';
import { getOrCreatePlayerIdentity } from '../../services/leaderboardService';
import { AnimatedMemberPuppet, PuppetActionMode } from '../ui/AnimatedMemberPuppet';
import { LANES, RunnerPhysicsState } from './RunnerModel';

function resolveMemberConfig(tm: TeamMember): BandMemberConfig {
  if (typeof tm.memberIndex === 'number' && MEMBERS_CONFIG[tm.memberIndex]) {
    return MEMBERS_CONFIG[tm.memberIndex];
  }
  const byName = MEMBERS_CONFIG.find(
    (m) => m.name.toLowerCase() === (tm.memberName || '').toLowerCase()
  );
  return byName || MEMBERS_CONFIG[0];
}

interface ResolvedSlotPos {
  x: number;
  z: number;
}

interface TeammateAvatarProps {
  teammate: TeamMember;
  slotIdx: number;
  physicsRef: React.MutableRefObject<RunnerPhysicsState>;
  sharedSlotPositionsRef: React.MutableRefObject<ResolvedSlotPos[]>;
}

const TeammateAvatar3D: React.FC<TeammateAvatarProps> = React.memo(
  ({ teammate, slotIdx, physicsRef, sharedSlotPositionsRef }) => {
    const groupRef = useRef<THREE.Group>(null);
    const domWrapRef = useRef<HTMLDivElement>(null);
    const distBadgeRef = useRef<HTMLSpanElement>(null);
    const ringRef = useRef<THREE.Mesh>(null);
    const [action, setAction] = useState<PuppetActionMode>('sprint');
    const lastActionRef = useRef<PuppetActionMode>('sprint');
    const lastRenderedDeltaRef = useRef<number>(9999);

    const memberCfg = resolveMemberConfig(teammate);

    useFrame((state, rawDelta) => {
      if (!groupRef.current) return;
      const delta = Math.min(0.05, rawDelta);
      const store = useGameStore.getState();

      // Read live teammate telemetry directly from Zustand store (zero React re-render delay)
      const latestTeam = store.activeTeam;
      const liveMate =
        latestTeam?.members.find((m) => m.playerId === teammate.playerId) || teammate;

      const myDist = store.distanceM;
      const rawDeltaM = liveMate.distanceM - myDist;
      const deltaMeters = Math.round(rawDeltaM);

      // Forward down the railway track is -Z; trailing behind is +Z (clamped ahead of Kiwi at +1.98!)
      let targetZ = -THREE.MathUtils.clamp(rawDeltaM, -1.35, 28);

      const mateLaneIdx = Math.max(0, Math.min(2, liveMate.laneIndex ?? 1));
      const myLaneIdx = physicsRef.current?.laneIndex ?? 1;
      const myX = LANES[myLaneIdx];
      let targetX = LANES[mateLaneIdx];

      // 1. STRICT PERSONAL-SPACE SEPARATION FROM LOCAL RUNNER (Never clash or block your own character!)
      if (Math.abs(targetZ) < 3.4 && Math.abs(targetX - myX) < 1.35) {
        // Pick a clear lateral side that stays inside track bounds [-2.95, 2.95]
        let preferredSign = slotIdx % 2 === 0 ? 1 : -1;
        if (myX > 1.5) preferredSign = -1;
        else if (myX < -1.5) preferredSign = 1;

        targetX = THREE.MathUtils.clamp(myX + preferredSign * 1.45, -2.95, 2.95);

        // Also keep a clean Z stagger so teammate never stands directly over your runner's face/torso
        if (rawDeltaM >= 0) {
          targetZ = Math.min(targetZ, -2.15 - slotIdx * 0.65);
        } else {
          targetZ = Math.min(-1.55 - slotIdx * 0.55, targetZ);
        }
      }

      // 2. PAIRWISE SEPARATION BETWEEN MULTIPLE TEAMMATES (No two teammates ever stack on each other!)
      const prevSlots = sharedSlotPositionsRef.current;
      for (let i = 0; i < slotIdx; i++) {
        const other = prevSlots[i];
        if (!other) continue;
        const dx = targetX - other.x;
        const dz = targetZ - other.z;
        if (Math.abs(dz) < 2.2 && Math.abs(dx) < 1.15) {
          const pushSign = dx >= 0 ? 1 : -1;
          targetX = THREE.MathUtils.clamp(other.x + pushSign * 1.25, -2.95, 2.95);
          targetZ -= 1.1;
        }
      }
      prevSlots[slotIdx] = { x: targetX, z: targetZ };

      const targetY = Math.max(0, Math.min(6, liveMate.yPos || 0));

      const lerpFactor = 1 - Math.exp(-8 * delta);
      groupRef.current.position.x = THREE.MathUtils.lerp(
        groupRef.current.position.x,
        targetX,
        lerpFactor
      );
      groupRef.current.position.y = THREE.MathUtils.lerp(
        groupRef.current.position.y,
        targetY,
        1 - Math.exp(-12 * delta)
      );
      groupRef.current.position.z = THREE.MathUtils.lerp(
        groupRef.current.position.z,
        targetZ,
        lerpFactor
      );

      // Perspective scale (0.82x base so your own foreground runner is always crisp & dominant)
      const curZ = groupRef.current.position.z;
      const perspScale = THREE.MathUtils.clamp(
        curZ < 0 ? 0.84 / (1 + -curZ * 0.062) : 0.84,
        0.32,
        0.88
      );
      if (domWrapRef.current) {
        domWrapRef.current.style.transform = `scale(${perspScale.toFixed(3)})`;
        domWrapRef.current.style.opacity = curZ < -22 ? '0.62' : '0.88';
      }

      if (distBadgeRef.current && deltaMeters !== lastRenderedDeltaRef.current) {
        lastRenderedDeltaRef.current = deltaMeters;
        distBadgeRef.current.textContent =
          deltaMeters > 1
            ? `+${deltaMeters}m`
            : deltaMeters < -1
              ? `${deltaMeters}m`
              : 'SIDE BY SIDE';
      }

      if (ringRef.current) {
        const s = 1 + Math.sin(state.clock.elapsedTime * 5 + slotIdx) * 0.08;
        ringRef.current.scale.set(s, s, 1);
      }

      const nextAct: PuppetActionMode = !liveMate.isAlive
        ? 'fall'
        : liveMate.isSliding
          ? 'slide'
          : targetY > 0.2
            ? 'jump'
            : 'sprint';
      if (nextAct !== lastActionRef.current) {
        lastActionRef.current = nextAct;
        setAction(nextAct);
      }
    });

    const initialLaneX = LANES[Math.max(0, Math.min(2, teammate.laneIndex ?? 1))];

    return (
      <group ref={groupRef} position={[initialLaneX, 0, -2.4 - slotIdx * 1.3]}>
        {/* Glowing Emerald Squad Foot Ring */}
        <mesh ref={ringRef} position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.46, 0.62, 24]} />
          <meshBasicMaterial color="#00FF66" transparent opacity={0.82} side={THREE.DoubleSide} />
        </mesh>

        {/* Live Animated OutStation Band Member Puppet + Floating Squad Nameplate (behind local player's z-index!) */}
        <Html
          center
          position={[0, 1.34, 0]}
          zIndexRange={[10, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <div
            ref={domWrapRef}
            className="flex flex-col items-center pointer-events-none select-none will-change-transform origin-bottom"
          >
            <div className="mb-1 px-2 py-0.5 rounded-full bg-slate-950/90 border border-[#00FF66] shadow-md flex items-center gap-1 whitespace-nowrap">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00FF66]" />
              <span className="text-[10px] font-black text-white max-w-[90px] truncate">
                {teammate.playerName}
              </span>
              <span
                ref={distBadgeRef}
                className="text-[9px] font-mono font-bold text-[#00FF66]"
              >
                SIDE BY SIDE
              </span>
            </div>
            <AnimatedMemberPuppet
              member={memberCfg}
              action={action}
              size="md"
              interactive={false}
            />
          </div>
        </Html>
      </group>
    );
  }
);

/**
 * Renders up to 4 live teammates running together on the EXACT SAME 3D railway track
 * with strict personal-space & pairwise separation so puppets NEVER clash or overlap!
 */
export const TeammateRunners3D: React.FC<{
  physicsRef: React.MutableRefObject<RunnerPhysicsState>;
}> = ({ physicsRef }) => {
  const screen = useGameStore((s) => s.screen);
  const activeTeam = useGameStore((s) => s.activeTeam);
  const sharedSlotPositionsRef = useRef<ResolvedSlotPos[]>([]);

  if ((screen !== 'playing' && screen !== 'paused') || !activeTeam) {
    return null;
  }

  const myPlayerId = getOrCreatePlayerIdentity().playerId;
  const activeTeammates = activeTeam.members
    .filter((m) => m.playerId !== myPlayerId && m.isRunning && m.isAlive)
    .slice(0, 4);

  if (activeTeammates.length === 0) return null;

  return (
    <group>
      {activeTeammates.map((tm, idx) => (
        <TeammateAvatar3D
          key={tm.playerId}
          teammate={tm}
          slotIdx={idx}
          physicsRef={physicsRef}
          sharedSlotPositionsRef={sharedSlotPositionsRef}
        />
      ))}
    </group>
  );
};
