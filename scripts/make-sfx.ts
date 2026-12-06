#!/usr/bin/env bun
/**
 * Synthesize pshot's UI sound effects into remotion/sfx/: a soft mouse press and release, three keyboard
 * taps, and a deeper Enter. Pure DSP (filtered noise + short tones), deterministic, no samples to license.
 *
 *   bun scripts/make-sfx.ts
 */
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";

const RATE = 48000;
const OUT = resolve(import.meta.dir, "../remotion/sfx");

/** Deterministic noise. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 0xffffffff) * 2 - 1;
}

/** RBJ band-pass biquad, applied in place. */
function bandpass(x: Float32Array, f0: number, q: number) {
  const w = (2 * Math.PI * f0) / RATE;
  const a = Math.sin(w) / (2 * q);
  const [b0, b2, a0, a1, a2] = [a, -a, 1 + a, -2 * Math.cos(w), 1 - a];
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  for (let i = 0; i < x.length; i++) {
    const y = (b0 * x[i]! + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    [x2, x1, y2, y1] = [x1, x[i]!, y1, y];
    x[i] = y;
  }
}

type Voice = { ms: number; seed: number; noise: { f: number; q: number; tau: number; gain: number }; tone?: { f: number; tau: number; gain: number } };

function render(v: Voice): Float32Array {
  const n = Math.round((v.ms / 1000) * RATE);
  const noise = new Float32Array(n);
  const r = rng(v.seed);
  for (let i = 0; i < n; i++) noise[i] = r() * Math.exp(-i / ((v.noise.tau / 1000) * RATE));
  bandpass(noise, v.noise.f, v.noise.q);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const tone = v.tone ? Math.sin(2 * Math.PI * v.tone.f * t) * Math.exp(-t / (v.tone.tau / 1000)) * v.tone.gain : 0;
    // 1ms fade-in so nothing clicks digitally.
    out[i] = (noise[i]! * v.noise.gain + tone) * Math.min(1, i / (RATE * 0.001));
  }
  return out;
}

function normalize(x: Float32Array, peakDb: number) {
  let peak = 0;
  for (const s of x) peak = Math.max(peak, Math.abs(s));
  const k = 10 ** (peakDb / 20) / (peak || 1);
  for (let i = 0; i < x.length; i++) x[i]! *= k;
  return x;
}

function wav(x: Float32Array): Uint8Array {
  const buf = new DataView(new ArrayBuffer(44 + x.length * 2));
  const str = (o: number, s: string) => [...s].forEach((c, i) => buf.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF");
  buf.setUint32(4, 36 + x.length * 2, true);
  str(8, "WAVEfmt ");
  buf.setUint32(16, 16, true);
  buf.setUint16(20, 1, true);
  buf.setUint16(22, 1, true);
  buf.setUint32(24, RATE, true);
  buf.setUint32(28, RATE * 2, true);
  buf.setUint16(32, 2, true);
  buf.setUint16(34, 16, true);
  str(36, "data");
  buf.setUint32(40, x.length * 2, true);
  x.forEach((s, i) => buf.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));
  return new Uint8Array(buf.buffer);
}

const SOUNDS: Record<string, { voice: Voice; peak: number }> = {
  // Trackpad/mouse: a short, bright tick on press, a lighter one on release.
  "click-down": { voice: { ms: 40, seed: 7, noise: { f: 3200, q: 1.4, tau: 1.6, gain: 1 }, tone: { f: 1900, tau: 5, gain: 0.25 } }, peak: -14 },
  "click-up": { voice: { ms: 30, seed: 11, noise: { f: 4200, q: 1.6, tau: 1.0, gain: 1 }, tone: { f: 2400, tau: 3, gain: 0.15 } }, peak: -20 },
  // Keys: a soft tap with a little body, three variants so typing doesn't machine-gun.
  "key-1": { voice: { ms: 60, seed: 21, noise: { f: 1800, q: 1.1, tau: 3.2, gain: 1 }, tone: { f: 190, tau: 9, gain: 0.35 } }, peak: -19 },
  "key-2": { voice: { ms: 60, seed: 34, noise: { f: 2100, q: 1.2, tau: 2.8, gain: 1 }, tone: { f: 210, tau: 8, gain: 0.3 } }, peak: -20 },
  "key-3": { voice: { ms: 60, seed: 55, noise: { f: 1600, q: 1.0, tau: 3.6, gain: 1 }, tone: { f: 175, tau: 10, gain: 0.35 } }, peak: -19.5 },
  // Enter: the same family, deeper and a touch longer.
  enter: { voice: { ms: 90, seed: 89, noise: { f: 1200, q: 0.9, tau: 5, gain: 1 }, tone: { f: 140, tau: 16, gain: 0.5 } }, peak: -16 },
};

mkdirSync(OUT, { recursive: true });
for (const [name, { voice, peak }] of Object.entries(SOUNDS)) {
  await Bun.write(join(OUT, `${name}.wav`), wav(normalize(render(voice), peak)));
  console.log(`✓ remotion/sfx/${name}.wav`);
}
