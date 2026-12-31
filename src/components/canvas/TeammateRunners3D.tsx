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

interface TeammateAvatarProps {
  teammate: TeamMember;
  slotIdx: number;
  physicsRef: React.MutableRefObject<RunnerPhysicsState>;
}

const TeammateAvatar3D: React.FC<TeammateAvatarProps> = React.memo(
  ({ teammate, slotIdx, physicsRef }) => {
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

      // Look up latest live teammate telemetry straight from Zustand store (no React re-render delay!)
      const latestTeam = store.activeTeam;
      const liveMate =
        latestTeam?.members.find((m) => m.playerId === teammate.playerId) || teammate;

      const myDist = store.distanceM;
      const deltaMeters = Math.round(liveMate.distanceM - myDist);
      // Forward down the track is -Z; trailing behind is +Z
      const targetZ = -THREE.MathUtils.clamp(liveMate.distanceM - myDist, -6.5, 28);

      const mateLaneIdx = Math.max(0, Math.min(2, liveMate.laneIndex ?? 1));
      let targetX = LANES[mateLaneIdx];

      // If teammate is in the exact same lane and right beside us, offset gently so you run shoulder-to-shoulder cleanly
      const myLaneIdx = physicsRef.current?.laneIndex ?? 1;
      if (mateLaneIdx === myLaneIdx && Math.abs(targetZ) < 1.8) {
        const sideSign = slotIdx % 2 === 0 ? 1 : -1;
        targetX += sideSign * 0.62;
      }

      const targetY = Math.max(0, Math.min(6, liveMate.yPos || 0));

      const lerpFactor = 1 - Math.exp(-7.5 * delta);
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

      // Perspective-accurate scale for the 2D puppet billboard as teammate pulls ahead or falls behind
      const curZ = groupRef.current.position.z;
      const perspScale = THREE.MathUtils.clamp(
        curZ < 0 ? 1 / (1 + -curZ * 0.062) : 1 + curZ * 0.045,
        0.34,
        1.14
      );
      if (domWrapRef.current) {
        domWrapRef.current.style.transform = `scale(${perspScale.toFixed(3)})`;
        domWrapRef.current.style.opacity = curZ < -24 ? '0.68' : '0.94';
      }

      // Update floating distance gap text (+12m ahead / -4m behind / TIED) without React re-renders
      if (distBadgeRef.current && deltaMeters !== lastRenderedDeltaRef.current) {
        lastRenderedDeltaRef.current = deltaMeters;
        distBadgeRef.current.textContent =
          deltaMeters > 1
            ? `+${deltaMeters}m`
            : deltaMeters < -1
              ? `${deltaMeters}m`
              : 'SIDE BY SIDE';
      }

      // Gentle pulse on the emerald squad foot ring
      if (ringRef.current) {
        const s = 1 + Math.sin(state.clock.elapsedTime * 5 + slotIdx) * 0.08;
        ringRef.current.scale.set(s, s, 1);
      }

      // Sync puppet animation state (sprint / jump / slide)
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
      <group ref={groupRef} position={[initialLaneX, 0, -2 - slotIdx * 1.4]}>
        {/* Glowing Emerald Squad Foot Ring so teammates are unmistakably distinct from obstacles */}
        <mesh ref={ringRef} position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.52, 0.68, 24]} />
          <meshBasicMaterial color="#00FF66" transparent opacity={0.85} side={THREE.DoubleSide} />
        </mesh>

        {/* Live Animated OutStation Band Member Puppet + Floating Squad Nameplate */}
        <Html
          center
          position={[0, 1.38, 0]}
          zIndexRange={[14, 0]}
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
 * Renders up to 4 live teammates running together on the EXACT SAME 3D railway track!
 * Zero collision with teammates — race shoulder-to-shoulder, overtake each other, and dodge the same trains!
 */
export const TeammateRunners3D: React.FC<{
  physicsRef: React.MutableRefObject<RunnerPhysicsState>;
}> = ({ physicsRef }) => {
  const screen = useGameStore((s) => s.screen);
  const activeTeam = useGameStore((s) => s.activeTeam);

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
        />
      ))}
    </group>
  );
};
