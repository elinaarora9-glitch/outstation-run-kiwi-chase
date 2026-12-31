import React, { useRef, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { StationWorld } from './StationWorld';
import { useGameStore, runnerControlsBridge } from '../../state/gameStore';

export const GameCanvas: React.FC = () => {
  const pointerStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const lastTouchTimeRef = useRef<number>(0);

  const dispatchInputAction = (action: 'left' | 'right' | 'jump' | 'slide') => {
    if (action === 'left') runnerControlsBridge.moveLeft();
    else if (action === 'right') runnerControlsBridge.moveRight();
    else if (action === 'jump') runnerControlsBridge.jump();
    else if (action === 'slide') runnerControlsBridge.slide();
  };

  // Keyboard Controls (Arrow keys, WASD, Escape/P for Pause/Resume, Space for Baton Handoff/Beat Tap, E for Ability, C for Camera)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;

      // Never steal keys while typing inside In-Game Chat, Team Squad, or Leaderboard inputs!
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const store = useGameStore.getState();

      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        if (store.activeModal !== 'none') {
          store.setActiveModal('none');
          return;
        }
        if (store.screen === 'playing') {
          store.pauseGame();
        } else if (store.screen === 'paused') {
          store.resumeGame();
        }
        return;
      }

      if (store.screen !== 'playing') return;

      switch (e.key) {
        case 'ArrowLeft':
        case 'a':
        case 'A':
          e.preventDefault();
          dispatchInputAction('left');
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          e.preventDefault();
          dispatchInputAction('right');
          break;
        case 'ArrowUp':
        case 'w':
        case 'W':
          e.preventDefault();
          dispatchInputAction('jump');
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          e.preventDefault();
          dispatchInputAction('slide');
          break;
        case ' ':
          e.preventDefault();
          dispatchInputAction('jump');
          break;
        case 'c':
        case 'C':
          e.preventDefault();
          store.cycleCameraMode();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Unified Touch & Mouse Swipe Handler
  const handleStart = (clientX: number, clientY: number) => {
    pointerStartRef.current = {
      x: clientX,
      y: clientY,
      time: performance.now(),
    };
  };

  const handleEnd = (clientX: number, clientY: number) => {
    if (!pointerStartRef.current) return;
    const store = useGameStore.getState();
    if (store.screen !== 'playing') {
      pointerStartRef.current = null;
      return;
    }

    const dx = clientX - pointerStartRef.current.x;
    const dy = clientY - pointerStartRef.current.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    pointerStartRef.current = null;

    if (Math.max(absX, absY) > 22) {
      if (absX > absY) {
        if (dx < 0) dispatchInputAction('left');
        else dispatchInputAction('right');
      } else {
        if (dy < 0) dispatchInputAction('jump');
        else dispatchInputAction('slide');
      }
    }
  };

  return (
    <div
      className="fixed inset-0 w-full h-full select-none touch-none"
      onTouchStart={(e) => {
        lastTouchTimeRef.current = performance.now();
        if (e.touches[0]) handleStart(e.touches[0].clientX, e.touches[0].clientY);
      }}
      onTouchEnd={(e) => {
        lastTouchTimeRef.current = performance.now();
        if (e.changedTouches[0])
          handleEnd(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
      }}
      onMouseDown={(e) => {
        if (performance.now() - lastTouchTimeRef.current < 400) return;
        handleStart(e.clientX, e.clientY);
      }}
      onMouseUp={(e) => {
        if (performance.now() - lastTouchTimeRef.current < 400) return;
        handleEnd(e.clientX, e.clientY);
      }}
    >
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 3.4, 5.4], fov: 56, near: 0.1, far: 110 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <StationWorld />
      </Canvas>
    </div>
  );
};
