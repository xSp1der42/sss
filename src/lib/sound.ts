"use client";

/**
 * Tiny Web Audio sound kit. No audio files, no dependencies.
 * The AudioContext is created on the first user gesture, which keeps browsers happy.
 */

const MUTE_KEY = "hol:muted";

let context: AudioContext | null = null;
let muted = false;
let initialized = false;

function readMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

function ensureContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!initialized) {
    initialized = true;
    muted = readMuted();
  }
  if (!context) {
    const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    context = new AudioCtx();
  }
  if (context.state === "suspended") {
    void context.resume();
  }
  return context;
}

export function isMuted(): boolean {
  if (!initialized && typeof window !== "undefined") {
    initialized = true;
    muted = readMuted();
  }
  return muted;
}

export function setMuted(next: boolean): void {
  muted = next;
  initialized = true;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(MUTE_KEY, next ? "1" : "0");
    } catch {
      /* private mode — sound preference simply won't persist */
    }
  }
}

export function toggleMuted(): boolean {
  setMuted(!isMuted());
  return isMuted();
}

function noiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

/** Soft mechanical tick for taps and counter steps. */
export function playClick(): void {
  const ctx = ensureContext();
  if (!ctx || muted) return;

  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(0.07, now + 0.005);
  master.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
  master.connect(ctx.destination);

  const osc = ctx.createOscillator();
  osc.type = "square";
  osc.frequency.setValueAtTime(2100, now);
  osc.frequency.exponentialRampToValueAtTime(900, now + 0.045);
  osc.connect(master);
  osc.start(now);
  osc.stop(now + 0.07);

  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer(ctx, 0.03);
  const noiseFilter = ctx.createBiquadFilter();
  noiseFilter.type = "bandpass";
  noiseFilter.frequency.value = 3200;
  noiseFilter.Q.value = 0.9;
  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.035, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
  noise.connect(noiseFilter).connect(noiseGain).connect(ctx.destination);
  noise.start(now);
}

/** Warm marimba chord for a correct answer. */
export function playWin(): void {
  const ctx = ensureContext();
  if (!ctx || muted) return;

  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(ctx.destination);

  const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
  notes.forEach((frequency, index) => {
    const start = now + index * 0.075;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.12 - index * 0.012, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.95);
    gain.connect(master);

    const fundamental = ctx.createOscillator();
    fundamental.type = "triangle";
    fundamental.frequency.value = frequency;
    fundamental.connect(gain);

    const overtone = ctx.createOscillator();
    overtone.type = "sine";
    overtone.frequency.value = frequency * 2;
    const overtoneGain = ctx.createGain();
    overtoneGain.gain.value = 0.28;
    overtone.connect(overtoneGain).connect(gain);

    fundamental.start(start);
    overtone.start(start);
    fundamental.stop(start + 1);
    overtone.stop(start + 0.6);
  });

  // A gentle low body under the chord.
  const body = ctx.createOscillator();
  body.type = "sine";
  body.frequency.setValueAtTime(130.81, now);
  const bodyGain = ctx.createGain();
  bodyGain.gain.setValueAtTime(0.06, now);
  bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
  body.connect(bodyGain).connect(master);
  body.start(now);
  body.stop(now + 0.85);
}

/** Dense analog sub-bass drop for a loss. */
export function playLose(): void {
  const ctx = ensureContext();
  if (!ctx || muted) return;

  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.5, now);
  master.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);
  master.connect(ctx.destination);

  const sub = ctx.createOscillator();
  sub.type = "sine";
  sub.frequency.setValueAtTime(118, now);
  sub.frequency.exponentialRampToValueAtTime(36, now + 0.85);
  sub.connect(master);
  sub.start(now);
  sub.stop(now + 1.05);

  const growl = ctx.createOscillator();
  growl.type = "sawtooth";
  growl.frequency.setValueAtTime(74, now);
  growl.frequency.exponentialRampToValueAtTime(28, now + 0.7);
  const growlFilter = ctx.createBiquadFilter();
  growlFilter.type = "lowpass";
  growlFilter.frequency.setValueAtTime(340, now);
  growlFilter.frequency.exponentialRampToValueAtTime(90, now + 0.7);
  const growlGain = ctx.createGain();
  growlGain.gain.setValueAtTime(0.16, now);
  growlGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);
  growl.connect(growlFilter).connect(growlGain).connect(ctx.destination);
  growl.start(now);
  growl.stop(now + 0.8);

  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer(ctx, 0.4);
  const noiseFilter = ctx.createBiquadFilter();
  noiseFilter.type = "lowpass";
  noiseFilter.frequency.value = 500;
  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.09, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
  noise.connect(noiseFilter).connect(noiseGain).connect(ctx.destination);
  noise.start(now);
}

/** A short ascending sparkle for a new personal best. */
export function playRecord(): void {
  const ctx = ensureContext();
  if (!ctx || muted) return;

  const now = ctx.currentTime;
  const notes = [659.25, 880, 1318.51];
  notes.forEach((frequency, index) => {
    const start = now + index * 0.09;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.08, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.45);
    gain.connect(ctx.destination);
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = frequency;
    osc.connect(gain);
    osc.start(start);
    osc.stop(start + 0.5);
  });
}
