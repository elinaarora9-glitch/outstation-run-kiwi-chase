import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RunnerPhysicsState, LANES } from './RunnerModel';
import { useGameStore } from '../../state/gameStore';

interface KiwiCatModelProps {
  physicsRef: React.MutableRefObject<RunnerPhysicsState>;
  kiwiProximity: number;
  isPouncing: boolean;
  speed: number;
}

/**
 * MENACING KIWI — Fierce Shadow Panther-Cat Chaser
 * Behavior:
 * - 0 Errors (stumbles === 0): Lags far behind out of view (z = 8.2) after initial start sprint.
 * - 1st Error (stumbles === 1): Surges forward (z = 1.35) right behind the runner's heels, snarling & chasing!
 * - 2nd Error (stumbles >= 2): Leaps onto the runner (z = 0), opens giant fanged jaws, and eats/pounces on them!
 */
export const KiwiCatModel: React.FC<KiwiCatModelProps> = ({
  physicsRef,
  isPouncing,
  speed,
}) => {
  const catGroupRef = useRef<THREE.Group>(null);
  const headGroupRef = useRef<THREE.Group>(null);
  const jawRef = useRef<THREE.Group>(null);
  const leftEarRef = useRef<THREE.Mesh>(null);
  const rightEarRef = useRef<THREE.Mesh>(null);
  const tailRef = useRef<THREE.Group>(null);
  const frontLegsRef = useRef<THREE.Group>(null);
  const backLegsRef = useRef<THREE.Group>(null);
  const pounceFXRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    if (!catGroupRef.current) return;
    const t = state.clock.elapsedTime;
    const store = useGameStore.getState();
    const screen = store.screen;
    const stumbles = store.stumbles;
    const isLobby = screen === 'home';
    const liveSpeed = store.speed || speed;
    const sprintFreq = isLobby ? 3.5 : Math.max(10, liveSpeed * 0.95);
    const runnerLaneX = LANES[physicsRef.current.laneIndex] || 0;
    const runnerJumpY = physicsRef.current.y || 0;

    if (isLobby) {
      // On the opening 3D stage, Kiwi prowls as a sleek small panther-cat on the left track behind the singer
      catGroupRef.current.position.x = THREE.MathUtils.lerp(
        catGroupRef.current.position.x,
        -1.95 + Math.sin(t * 1.4) * 0.14,
        delta * 5
      );
      catGroupRef.current.position.z = THREE.MathUtils.lerp(
        catGroupRef.current.position.z,
        1.45,
        delta * 5
      );
      catGroupRef.current.position.y = Math.abs(Math.sin(t * 2.8)) * 0.04;
      catGroupRef.current.rotation.y = THREE.MathUtils.lerp(
        catGroupRef.current.rotation.y,
        0.35,
        delta * 6
      );
      catGroupRef.current.rotation.x = 0.08;
      catGroupRef.current.scale.setScalar(0.55);
    } else if (isPouncing || stumbles >= 2) {
      // 2ND ERROR: Kiwi leaps forward at the runner's feet to end the run
      catGroupRef.current.position.x = THREE.MathUtils.lerp(
        catGroupRef.current.position.x,
        runnerLaneX,
        Math.min(1, delta * 14)
      );
      catGroupRef.current.position.z = THREE.MathUtils.lerp(
        catGroupRef.current.position.z,
        0.95,
        Math.min(1, delta * 12)
      );
      catGroupRef.current.position.y =
        runnerJumpY + 0.35 + Math.abs(Math.sin(t * 18)) * 0.18;
      catGroupRef.current.rotation.x = -0.22 + Math.sin(t * 20) * 0.25;
      catGroupRef.current.rotation.y = Math.PI + Math.sin(t * 14) * 0.2;
      catGroupRef.current.scale.setScalar(0.76);
    } else if (stumbles === 1) {
      // 1ST ERROR: Kiwi surges closer behind and offset to the side so she chases fiercely without colliding/overlapping the runner!
      const sideOffset = physicsRef.current.laneIndex === 2 ? -0.9 : 0.9;
      catGroupRef.current.position.x = THREE.MathUtils.lerp(
        catGroupRef.current.position.x,
        runnerLaneX + sideOffset,
        Math.min(1, delta * 9)
      );
      catGroupRef.current.position.z = THREE.MathUtils.lerp(
        catGroupRef.current.position.z,
        1.42,
        Math.min(1, delta * 6)
      );
      const boundY = Math.abs(Math.sin(t * sprintFreq)) * 0.14;
      catGroupRef.current.position.y = runnerJumpY * 0.25 + boundY;
      catGroupRef.current.rotation.x = Math.cos(t * sprintFreq) * 0.16;
      catGroupRef.current.rotation.y = Math.PI;
      catGroupRef.current.scale.setScalar(0.6);
    } else {
      // 0 ERRORS (Game Start & Clean Running): Kiwi's full body stays clearly visible right behind in frame (z = 1.98)
      // with a clean lateral offset (±0.98m) so she NEVER overlaps or collides with the character!
      const sideOffset = physicsRef.current.laneIndex === 2 ? -0.98 : 0.98;
      catGroupRef.current.position.x = THREE.MathUtils.lerp(
        catGroupRef.current.position.x,
        runnerLaneX + sideOffset,
        Math.min(1, delta * 7)
      );
      catGroupRef.current.position.z = THREE.MathUtils.lerp(
        catGroupRef.current.position.z,
        1.98,
        Math.min(1, delta * 6)
      );
      catGroupRef.current.position.y = Math.abs(Math.sin(t * sprintFreq)) * 0.11;
      catGroupRef.current.rotation.x = Math.cos(t * sprintFreq) * 0.12;
      catGroupRef.current.rotation.y = Math.PI;
      catGroupRef.current.scale.setScalar(0.55);
    }

    // Snarling / Eating Jaw Animation
    if (jawRef.current) {
      const snarlOpen =
        isPouncing || stumbles >= 2
          ? 0.65 + Math.abs(Math.sin(t * 22)) * 0.45 // Giant chomping bite!
          : stumbles === 1
          ? 0.35 + Math.abs(Math.sin(t * 12)) * 0.25
          : 0.15 + Math.abs(Math.sin(t * 4)) * 0.1;
      jawRef.current.rotation.x = snarlOpen;
    }

    const twitch = Math.sin(t * 4.2) > 0.85 ? Math.sin(t * 42) * 0.45 : 0;
    if (leftEarRef.current && rightEarRef.current) {
      leftEarRef.current.rotation.z = 0.28 + twitch;
      rightEarRef.current.rotation.z = -0.28 - twitch;
    }
    if (headGroupRef.current) {
      headGroupRef.current.rotation.z = Math.sin(t * 3.5) * 0.08;
    }

    if (tailRef.current) {
      tailRef.current.rotation.y = Math.sin(t * 9) * 0.65;
      tailRef.current.rotation.x = 0.45 + Math.cos(t * 6) * 0.2;
    }

    const legSwing = isLobby ? Math.sin(t * 2) * 0.12 : Math.sin(t * sprintFreq) * 1.05;
    if (frontLegsRef.current && backLegsRef.current) {
      frontLegsRef.current.rotation.x = legSwing;
      backLegsRef.current.rotation.x = -legSwing;
    }

    if (pounceFXRef.current) {
      pounceFXRef.current.rotation.y += delta * 9;
    }
  });

  return (
    <group ref={catGroupRef} position={[0, 0, 2.6]}>
      {/* MUSCULAR OBSIDIAN PANTHER TORSO */}
      <mesh position={[0, 0.38, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <capsuleGeometry args={[0.24, 0.62, 10, 14]} />
        <meshStandardMaterial color="#050608" roughness={0.22} metalness={0.35} />
      </mesh>

      {/* RAZOR-SHARP DORSAL HACKLE SPIKES */}
      {[-0.22, -0.05, 0.12, 0.28].map((sz, i) => (
        <mesh key={i} position={[0, 0.64, sz]} rotation={[-0.45, 0, 0]}>
          <coneGeometry args={[0.065, 0.22, 4]} />
          <meshStandardMaterial
            color="#0B0F17"
            emissive="#00FF66"
            emissiveIntensity={0.25}
          />
        </mesh>
      ))}

      {/* SPIKED BLOOD-CRIMSON & CHROME COLLAR */}
      <group position={[0, 0.46, 0.32]} rotation={[Math.PI / 3, 0, 0]}>
        <mesh>
          <torusGeometry args={[0.22, 0.035, 8, 20]} />
          <meshStandardMaterial
            color="#DC2626"
            emissive="#DC2626"
            emissiveIntensity={0.7}
          />
        </mesh>
        {[-0.22, -0.14, 0, 0.14, 0.22].map((sx, i) => (
          <mesh key={i} position={[sx, 0.08, 0.18]} rotation={[0.5, 0, -sx * 2]}>
            <coneGeometry args={[0.032, 0.12, 4]} />
            <meshStandardMaterial color="#E2E8F0" metalness={0.9} roughness={0.1} />
          </mesh>
        ))}
      </group>

      {/* FEROCIOUS PANTHER HEAD */}
      <group ref={headGroupRef} position={[0, 0.62, 0.44]}>
        <mesh castShadow>
          <sphereGeometry args={[0.27, 16, 16]} />
          <meshStandardMaterial color="#050608" roughness={0.2} metalness={0.3} />
        </mesh>

        <mesh ref={leftEarRef} position={[-0.18, 0.28, -0.02]} rotation={[0, 0, 0.28]}>
          <coneGeometry args={[0.1, 0.32, 4]} />
          <meshStandardMaterial color="#050608" />
        </mesh>
        <mesh ref={rightEarRef} position={[0.18, 0.28, -0.02]} rotation={[0, 0, -0.28]}>
          <coneGeometry args={[0.1, 0.32, 4]} />
          <meshStandardMaterial color="#050608" />
        </mesh>

        {/* ANGRY V-SHAPED BROW RIDGES */}
        <mesh position={[-0.1, 0.11, 0.24]} rotation={[0, 0, -0.38]}>
          <boxGeometry args={[0.15, 0.032, 0.06]} />
          <meshBasicMaterial color="#00FF66" />
        </mesh>
        <mesh position={[0.1, 0.11, 0.24]} rotation={[0, 0, 0.38]}>
          <boxGeometry args={[0.15, 0.032, 0.06]} />
          <meshBasicMaterial color="#00FF66" />
        </mesh>

        {/* SLANTED GLOWING TOXIC-GREEN PREDATOR EYES */}
        {[-0.1, 0.1].map((ex, i) => (
          <group key={i} position={[ex, 0.04, 0.23]} rotation={[0, 0, ex < 0 ? -0.28 : 0.28]}>
            <mesh>
              <sphereGeometry args={[0.072, 12, 12]} />
              <meshBasicMaterial color="#00FF66" />
            </mesh>
            <mesh position={[0, 0, 0.055]}>
              <boxGeometry args={[0.022, 0.11, 0.03]} />
              <meshBasicMaterial color="#020617" />
            </mesh>
            <mesh position={[0, 0, 0.068]}>
              <sphereGeometry args={[0.012, 6, 6]} />
              <meshBasicMaterial color="#FF1E1E" />
            </mesh>
          </group>
        ))}

        {/* Rear Eye Glow Halos */}
        <mesh position={[-0.16, 0.07, 0.12]}>
          <sphereGeometry args={[0.085, 10, 10]} />
          <meshBasicMaterial color="#00FF66" transparent opacity={0.85} />
        </mesh>
        <mesh position={[0.16, 0.07, 0.12]}>
          <sphereGeometry args={[0.085, 10, 10]} />
          <meshBasicMaterial color="#00FF66" transparent opacity={0.85} />
        </mesh>

        {/* SNARLING MUZZLE & BARED SABRE FANGS */}
        <group position={[0, -0.06, 0.23]}>
          <mesh position={[0, 0.03, 0.04]}>
            <boxGeometry args={[0.22, 0.1, 0.16]} />
            <meshStandardMaterial color="#0A0D14" />
          </mesh>
          <mesh position={[-0.075, -0.05, 0.08]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.028, 0.12, 6]} />
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>
          <mesh position={[0.075, -0.05, 0.08]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.028, 0.12, 6]} />
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>

          <group ref={jawRef} position={[0, -0.04, 0]}>
            <mesh position={[0, -0.02, 0.04]}>
              <boxGeometry args={[0.18, 0.06, 0.15]} />
              <meshStandardMaterial color="#991B1B" />
            </mesh>
            <mesh position={[-0.06, 0.03, 0.08]}>
              <coneGeometry args={[0.022, 0.08, 5]} />
              <meshBasicMaterial color="#FFFFFF" />
            </mesh>
            <mesh position={[0.06, 0.03, 0.08]}>
              <coneGeometry args={[0.022, 0.08, 5]} />
              <meshBasicMaterial color="#FFFFFF" />
            </mesh>
          </group>
        </group>
      </group>

      {/* LASHING TAIL */}
      <group ref={tailRef} position={[0, 0.46, -0.38]}>
        <mesh position={[0, 0.26, -0.16]} rotation={[-0.55, 0, 0]}>
          <capsuleGeometry args={[0.045, 0.56, 6, 8]} />
          <meshStandardMaterial color="#050608" roughness={0.25} />
        </mesh>
        <mesh position={[0, 0.54, -0.34]} rotation={[-0.8, 0, 0]}>
          <coneGeometry args={[0.07, 0.2, 5]} />
          <meshBasicMaterial color="#00FF66" />
        </mesh>
      </group>

      {/* FRONT LEGS WITH RAZOR CLAWS */}
      <group ref={frontLegsRef} position={[0, 0.28, 0.26]}>
        {[-0.13, 0.13].map((lx, i) => (
          <group key={i} position={[lx, -0.14, 0]}>
            <mesh>
              <capsuleGeometry args={[0.058, 0.26, 6, 8]} />
              <meshStandardMaterial color="#050608" />
            </mesh>
            {[-0.03, 0, 0.03].map((cx, ci) => (
              <mesh key={ci} position={[cx, -0.15, 0.08]} rotation={[Math.PI / 2.2, 0, 0]}>
                <coneGeometry args={[0.014, 0.09, 4]} />
                <meshBasicMaterial color="#00FF66" />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* BACK LEGS WITH CLAWS */}
      <group ref={backLegsRef} position={[0, 0.28, -0.26]}>
        {[-0.13, 0.13].map((lx, i) => (
          <group key={i} position={[lx, -0.14, 0]}>
            <mesh>
              <capsuleGeometry args={[0.062, 0.26, 6, 8]} />
              <meshStandardMaterial color="#050608" />
            </mesh>
            {[-0.03, 0, 0.03].map((cx, ci) => (
              <mesh key={ci} position={[cx, -0.15, 0.08]} rotation={[Math.PI / 2.2, 0, 0]}>
                <coneGeometry args={[0.014, 0.09, 4]} />
                <meshBasicMaterial color="#00FF66" />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* Hunter Aura Ring */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.38, 0.68, 24]} />
        <meshBasicMaterial
          color="#EF4444"
          transparent
          opacity={0.75}
          side={THREE.DoubleSide}
        />
      </mesh>

      {isPouncing && (
        <group ref={pounceFXRef} position={[0, 0.6, 0]}>
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const angle = (i / 6) * Math.PI * 2;
            return (
              <mesh
                key={i}
                position={[Math.cos(angle) * 0.85, 0.2, Math.sin(angle) * 0.85]}
              >
                <octahedronGeometry args={[0.16, 0]} />
                <meshBasicMaterial color={i % 2 === 0 ? '#EF4444' : '#00FF66'} />
              </mesh>
            );
          })}
        </group>
      )}
    </group>
  );
};
