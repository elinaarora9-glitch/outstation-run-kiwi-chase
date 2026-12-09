/**
 * Complete Procedural Web Audio SFX & Indian Railways Ambience Engine for PASSENGER RUN
 * Implements all sound effects from Section 12:
 * - Running footsteps on gravel/sleepers
 * - Jumping, Landing, Sliding, Lane switching
 * - TTT coin collection
 * - Magnet, Speed Boost, Shield, Score Multiplier & Trolley activation
 * - Shield breaking
 * - Indian Railways dual-tone train horns & level-crossing bells
 * - Station announcements, Obstacle collisions, Mission completion & Game Over
 * (Music and SFX remain independently adjustable.)
 */

export type PowerUpSoundKind =
  | 'magnet'
  | 'speed_boost'
  | 'shield'
  | 'score_multiplier'
  | 'trolley';

class SoundEffectsEngine {
  private ctx: AudioContext | null = null;
  private sfxEnabled: boolean = true;
  private announcementsEnabled: boolean = true;
  private hapticsEnabled: boolean = true;
  private noteIndex: number = 0;
  private lastFootstepTime: number = 0;
  private lastTrainHornTime: number = 0;
  private readonly pentatonicNotes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

  private getContext(): AudioContext | null {
    if (!this.sfxEnabled || typeof window === 'undefined') return null;
    // Tell iOS 17+ Safari to MIX game SFX with background Spotify App music instead of pausing Spotify!
    try {
      const nav = navigator as unknown as { audioSession?: { type: string } };
      if (nav.audioSession && nav.audioSession.type !== 'ambient') {
        nav.audioSession.type = 'ambient';
      }
    } catch {
      // Ignore on unsupported browsers
    }
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setSettings(opts: {
    sfx?: boolean;
    announcements?: boolean;
    haptics?: boolean;
  }) {
    if (opts.sfx !== undefined) this.sfxEnabled = opts.sfx;
    if (opts.announcements !== undefined) this.announcementsEnabled = opts.announcements;
    if (opts.haptics !== undefined) this.hapticsEnabled = opts.haptics;
  }

  public vibrate(pattern: number | number[]) {
    if (!this.hapticsEnabled) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(pattern);
      }
    } catch {
      // Ignore on unsupported devices
    }
  }

  /** Soft rhythmic gravel footstep cadence linked to running speed */
  public playFootstep(isTrolley = false) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastFootstepTime < 0.14) return;
    this.lastFootstepTime = now;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isTrolley ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(isTrolley ? 135 : 95, now);
    osc.frequency.exponentialRampToValueAtTime(isTrolley ? 85 : 48, now + 0.045);

    gain.gain.setValueAtTime(isTrolley ? 0.035 : 0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playJump(isDoubleJump = false) {
    const ctx = this.getContext();
    this.vibrate(12);
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isDoubleJump ? 'triangle' : 'sine';
    const baseFreq = isDoubleJump ? 340 : 210;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 2.4, now + 0.15);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  /** Crisp thud when landing back on the railway sleepers after a jump */
  public playLand() {
    const ctx = this.getContext();
    this.vibrate(8);
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.08);

    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  public playSlide() {
    const ctx = this.getContext();
    this.vibrate(15);
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(230, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.16);

    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playLaneSwitch() {
    const ctx = this.getContext();
    this.vibrate(8);
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(580, now + 0.05);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playCollect(kind: 'note' | 'vinyl' | 'ticket' | 'powerup' = 'note') {
    const ctx = this.getContext();
    this.vibrate(kind === 'powerup' ? [15, 30, 20] : 10);
    if (!ctx) return;
    const now = ctx.currentTime;

    if (kind === 'note') {
      const freq = this.pentatonicNotes[this.noteIndex % this.pentatonicNotes.length];
      this.noteIndex++;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.06, now + 0.11);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    } else {
      const freqs =
        kind === 'powerup' ? [523.25, 659.25, 783.99, 1046.5] : [659.25, 880.0, 1174.66];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const start = now + idx * 0.04;
        osc.frequency.setValueAtTime(f, start);
        gain.gain.setValueAtTime(0.11, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.21);
      });
    }
  }

  /** Distinct activation sound for Magnet, Speed Boost, Shield, Multiplier & Rail Trolley */
  public playPowerUpActivate(kind: PowerUpSoundKind) {
    const ctx = this.getContext();
    this.vibrate([18, 25, 30]);
    if (!ctx) return;
    const now = ctx.currentTime;

    const chordMap: Record<PowerUpSoundKind, number[]> = {
      magnet: [440, 554.37, 659.25, 880],
      speed_boost: [392, 523.25, 659.25, 987.77],
      shield: [349.23, 440, 523.25, 698.46],
      score_multiplier: [523.25, 659.25, 783.99, 1046.5],
      trolley: [329.63, 440, 554.37, 659.25],
    };

    const notes = chordMap[kind] || chordMap.magnet;
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'speed_boost' ? 'sawtooth' : 'triangle';
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.23);
    });
  }

  /** Crystalline shatter + protective surge when a Shield absorbs an obstacle collision */
  public playShieldBreak() {
    const ctx = this.getContext();
    this.vibrate([35, 20, 45]);
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [987.77, 783.99, 587.33, 392.0];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const t = now + idx * 0.035;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.7, t + 0.14);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }

  /** Dual-tone Indian Railways locomotive air-horn when an oncoming train approaches */
  public playTrainHorn() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastTrainHornTime < 2.4) return;
    this.lastTrainHornTime = now;

    // Classic Indian Railways WDM-3A / WAP-7 dual-chime horn (311 Hz + 370 Hz)
    [311.13, 369.99].forEach((freq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.linearRampToValueAtTime(freq * 0.96, now + 0.48);

      gain.gain.setValueAtTime(0.005, now);
      gain.gain.linearRampToValueAtTime(0.065, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.52);
    });
  }

  /** Level-crossing bell chime */
  public playCrossingBell() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.16].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1174.66, now + offset);
      gain.gain.setValueAtTime(0.07, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.15);
    });
  }

  /** Celebratory chime when a player completes a mission */
  public playMissionComplete() {
    const ctx = this.getContext();
    this.vibrate([25, 30, 25, 50]);
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.06;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.13, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.29);
    });
  }

  /** Dramatic descending cadence on Game Over */
  public playGameOver() {
    const ctx = this.getContext();
    this.vibrate([70, 40, 100]);
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [440, 392, 349.23, 293.66];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const t = now + idx * 0.11;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.27);
    });
  }

  public playBatonHandoff() {
    const ctx = this.getContext();
    this.vibrate([25, 40, 25, 40, 60]);
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.05;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playKiwiMeow(isPounce = false) {
    const ctx = this.getContext();
    this.vibrate(isPounce ? [60, 40, 90] : [30, 20, 40]);
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(4.5, now);

    if (isPounce) {
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.linearRampToValueAtTime(920, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(380, now + 0.45);
      filter.frequency.setValueAtTime(800, now);
      filter.frequency.linearRampToValueAtTime(1650, now + 0.15);
      filter.frequency.exponentialRampToValueAtTime(600, now + 0.45);
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.2, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.5);
    } else {
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.linearRampToValueAtTime(760, now + 0.12);
      osc.frequency.exponentialRampToValueAtTime(410, now + 0.35);

      filter.frequency.setValueAtTime(750, now);
      filter.frequency.linearRampToValueAtTime(1400, now + 0.12);
      filter.frequency.exponentialRampToValueAtTime(620, now + 0.35);

      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.37);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.38);
    }
  }

  public playStumble() {
    const ctx = this.getContext();
    this.vibrate([50, 30, 70]);
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.22);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);

    setTimeout(() => this.playKiwiMeow(false), 180);
  }

  public playBeatHit(perfect = true) {
    const ctx = this.getContext();
    this.vibrate(perfect ? 18 : 10);
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(perfect ? 880 : 587.33, now);
    osc.frequency.exponentialRampToValueAtTime(perfect ? 1318.5 : 659.25, now + 0.11);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playStationAnnouncement(customText?: string): string {
    const announcements = [
      'यात्रीगण कृपया ध्यान दें... गाड़ी संख्या 0-5-0-5 आउटस्टेशन एक्सप्रेस प्लेटफ़ॉर्म नंबर पाँच पर खड़ी है!',
      'Yatriyon kripya dhyan dein... Bhuvan, Hemang, Mashaal, Kurien & Shayan OutStation Special platform par aa rahi hai!',
      'Attention passengers: Fast Express approaching on Center Track — collect TTT coins and mind the barriers!',
      'गाड़ी संख्या 2-0-2-6 तुम से सुपरफास्ट एक्सप्रेस थोड़ी ही देर में प्रस्थान करेगी।',
    ];
    const line = customText || announcements[Math.floor(Math.random() * announcements.length)];

    if (!this.announcementsEnabled) return line;

    const ctx = this.getContext();
    if (ctx) {
      const now = ctx.currentTime;
      const chimeFreqs = [783.99, 659.25, 523.25];
      chimeFreqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const t = now + idx * 0.28;
        osc.frequency.setValueAtTime(f, t);
        gain.gain.setValueAtTime(0.07, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.43);
      });
    }

    return line;
  }
}

export const sfx = new SoundEffectsEngine();
