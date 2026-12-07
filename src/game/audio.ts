import { BiomeId, GameSettings } from './types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientOsc1: OscillatorNode | null = null;
  private ambientOsc2: OscillatorNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private currentBiome: BiomeId | null = null;
  private settings: GameSettings;

  constructor(settings: GameSettings) {
    this.settings = settings;
  }

  updateSettings(settings: GameSettings): void {
    this.settings = settings;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        settings.masterVolume,
        this.ctx.currentTime,
        0.04
      );
    }
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(
        settings.musicEnabled ? 0.085 : 0,
        this.ctx.currentTime,
        0.15
      );
    }
  }

  unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.settings.masterVolume;
      this.masterGain.connect(this.ctx.destination);
      this.startAmbientDrone();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private startAmbientDrone(): void {
    if (!this.ctx || !this.masterGain) return;
    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = this.settings.musicEnabled ? 0.08 : 0;

    this.ambientFilter = this.ctx.createBiquadFilter();
    this.ambientFilter.type = 'lowpass';
    this.ambientFilter.frequency.value = 320;

    this.ambientOsc1 = this.ctx.createOscillator();
    this.ambientOsc1.type = 'sawtooth';
    this.ambientOsc1.frequency.value = 55;

    this.ambientOsc2 = this.ctx.createOscillator();
    this.ambientOsc2.type = 'triangle';
    this.ambientOsc2.frequency.value = 82.4;

    this.ambientOsc1.connect(this.ambientFilter);
    this.ambientOsc2.connect(this.ambientFilter);
    this.ambientFilter.connect(this.ambientGain);
    this.ambientGain.connect(this.masterGain);

    this.ambientOsc1.start();
    this.ambientOsc2.start();
  }

  setBiomeAmbience(biome: BiomeId, bossActive = false): void {
    if (!this.ctx || !this.ambientOsc1 || !this.ambientOsc2 || !this.ambientFilter) return;
    if (this.currentBiome === biome && !bossActive) return;
    this.currentBiome = biome;

    const t = this.ctx.currentTime;
    const freqMap: Record<BiomeId, [number, number, number]> = {
      lava: [52, 78, 280],
      jungle: [65.4, 98, 420],
      city: [58.3, 87.3, 350],
      hell_lab: [46.2, 69.3, 500],
    };
    const [f1, f2, cutoff] = freqMap[biome];
    this.ambientOsc1.frequency.setTargetAtTime(bossActive ? f1 * 1.12 : f1, t, 0.5);
    this.ambientOsc2.frequency.setTargetAtTime(bossActive ? f2 * 1.25 : f2, t, 0.5);
    this.ambientFilter.frequency.setTargetAtTime(bossActive ? cutoff * 1.5 : cutoff, t, 0.5);
  }

  private canPlaySfx(): boolean {
    return !!(this.ctx && this.masterGain && this.settings.sfxEnabled && this.ctx.state === 'running');
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  private playNoise(duration: number, filterFreq: number, volume: number, q = 1): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const sampleCount = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = q;

    const gain = this.ctx.createGain();
    const t = this.ctx.currentTime;
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(t);
  }

  playJump(doubleJump = false): void {
    this.playTone(doubleJump ? 320 : 210, doubleJump ? 660 : 440, 0.14, 'triangle', 0.16);
  }

  playDash(): void {
    this.playNoise(0.16, 1200, 0.22, 0.8);
    this.playTone(460, 140, 0.15, 'sine', 0.12);
  }

  playMelee(comboStep: number, isPlunge = false): void {
    if (isPlunge) {
      this.playNoise(0.24, 520, 0.3, 0.7);
      this.playTone(180, 52, 0.28, 'sawtooth', 0.22);
      return;
    }
    const base = 360 + comboStep * 95;
    this.playNoise(0.11, 1800 + comboStep * 300, 0.18, 1.2);
    this.playTone(base, base * 0.45, 0.12, 'sawtooth', 0.12);
  }

  playRanged(charged = false): void {
    if (charged) {
      this.playTone(920, 240, 0.24, 'sawtooth', 0.2);
      this.playTone(1400, 480, 0.2, 'triangle', 0.14);
    } else {
      this.playTone(760, 290, 0.11, 'triangle', 0.14);
    }
  }

  playHit(heavy = false): void {
    this.playNoise(heavy ? 0.14 : 0.08, heavy ? 420 : 900, heavy ? 0.26 : 0.16, 1);
    this.playTone(heavy ? 140 : 220, 55, heavy ? 0.15 : 0.08, 'square', heavy ? 0.18 : 0.1);
  }

  playPlayerHurt(): void {
    this.playTone(220, 75, 0.22, 'sawtooth', 0.24);
    this.playNoise(0.16, 480, 0.22, 1);
  }

  playHeal(): void {
    this.playTone(523.25, 659.25, 0.18, 'sine', 0.15, 0);
    this.playTone(659.25, 783.99, 0.2, 'sine', 0.15, 0.07);
    this.playTone(783.99, 1046.5, 0.26, 'triangle', 0.14, 0.14);
  }

  playUltimate(): void {
    this.playNoise(0.45, 700, 0.32, 0.6);
    this.playTone(160, 880, 0.28, 'sawtooth', 0.22, 0);
    this.playTone(523.25, 1046.5, 0.45, 'triangle', 0.2, 0.08);
    this.playTone(220, 55, 0.55, 'sine', 0.26, 0.05);
  }

  playPickup(): void {
    this.playTone(620, 980, 0.12, 'sine', 0.12);
  }

  playEnemyDeath(isBoss = false): void {
    if (isBoss) {
      this.playNoise(0.65, 320, 0.35, 0.5);
      this.playTone(220, 42, 0.7, 'sawtooth', 0.26);
      this.playTone(440, 880, 0.5, 'triangle', 0.16, 0.25);
    } else {
      this.playNoise(0.16, 640, 0.18, 0.9);
      this.playTone(280, 70, 0.18, 'square', 0.14);
    }
  }

  playBossRoar(): void {
    this.playTone(110, 55, 0.55, 'sawtooth', 0.24);
    this.playTone(165, 82, 0.55, 'square', 0.16, 0.04);
  }

  playFootstep(biome: BiomeId): void {
    const freqMap: Record<BiomeId, number> = {
      lava: 260,
      jungle: 180,
      city: 420,
      hell_lab: 540,
    };
    this.playNoise(0.04, freqMap[biome], 0.045, 1.5);
  }
}
