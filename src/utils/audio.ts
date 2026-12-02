export type SoundEvent =
  | 'move'
  | 'capture'
  | 'castle'
  | 'check'
  | 'promote'
  | 'gameEnd'
  | 'premove';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freqStart: number,
  freqEnd: number,
  duration: number,
  type: OscillatorType,
  gainPeak: number,
  delay = 0
): void {
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function playWoodImpact(ctx: AudioContext, pitch: number, gainPeak: number, delay = 0): void {
  const now = ctx.currentTime + delay;
  // Short filtered noise burst for wood grain transient
  const bufferSize = Math.floor(ctx.sampleRate * 0.045);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.22));
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(pitch * 2.2, now);
  filter.Q.setValueAtTime(2.4, now);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(gainPeak * 0.7, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

  noise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(ctx.destination);
  noise.start(now);

  // Body thud
  playTone(ctx, pitch, pitch * 0.45, 0.075, 'triangle', gainPeak, delay);
}

export function playChessSound(event: SoundEvent, enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    switch (event) {
      case 'move':
        playWoodImpact(ctx, 210, 0.24);
        break;
      case 'capture':
        playWoodImpact(ctx, 290, 0.34);
        playTone(ctx, 540, 140, 0.06, 'sine', 0.14, 0.005);
        break;
      case 'castle':
        playWoodImpact(ctx, 210, 0.22, 0);
        playWoodImpact(ctx, 250, 0.22, 0.085);
        break;
      case 'promote':
        playWoodImpact(ctx, 240, 0.25, 0);
        playTone(ctx, 523.25, 659.25, 0.14, 'triangle', 0.16, 0.03);
        break;
      case 'check':
        playWoodImpact(ctx, 260, 0.26, 0);
        playTone(ctx, 680, 440, 0.18, 'sine', 0.18, 0.02);
        break;
      case 'premove':
        playTone(ctx, 320, 220, 0.045, 'sine', 0.1);
        break;
      case 'gameEnd':
        playTone(ctx, 392.0, 392.0, 0.2, 'triangle', 0.15, 0);
        playTone(ctx, 493.88, 493.88, 0.22, 'triangle', 0.14, 0.09);
        playTone(ctx, 587.33, 587.33, 0.32, 'triangle', 0.16, 0.18);
        break;
    }
  } catch {
    // Audio playback may be blocked prior to user interaction
  }
}

export function triggerHaptic(pattern: 'capture' | 'check' | 'light', enabled = true): void {
  if (!enabled) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;

  try {
    if (pattern === 'capture') {
      navigator.vibrate(18);
    } else if (pattern === 'check') {
      navigator.vibrate([24, 36, 28]);
    } else {
      navigator.vibrate(8);
    }
  } catch {
    // Ignore unsupported vibration calls
  }
}
