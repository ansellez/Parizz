// Tiny synthesized sound: a club beat and a riser, made with the Web Audio API (no audio files).
// Everything respects the Sound setting and fails quietly if the browser blocks audio.
import { getSettings } from './game/settings.js';

let ctx = null, master = null, lowpass = null, timer = null, nextTime = 0, step = 0, noiseBuf = null;
const BPM = 124;
const STEP = 60 / BPM / 4;
const BASS = [0, 0, 12, 0, 0, 0, 10, 0, 0, 7, 0, 0, 12, 0, 10, 0]; // semitones above A1, 0 = rest
const BASS_ROOT = 55;

function ensure() {
  if (!getSettings().sound) return null;
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.45;
      lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass'; lowpass.frequency.value = 20000;
      master.connect(lowpass).connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch { return null; }
}

function kick(t) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(150, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
  g.gain.setValueAtTime(1, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + 0.3);
}

function noise(t, dur, type, freq, vol) {
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noiseBuf;
  f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t); src.stop(t + dur + 0.02);
}

function bass(t, semis) {
  const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  o.type = 'sawtooth';
  o.frequency.value = BASS_ROOT * Math.pow(2, semis / 12);
  f.type = 'lowpass'; f.frequency.value = 420;
  g.gain.setValueAtTime(0.32, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + STEP * 1.8);
  o.connect(f).connect(g).connect(master);
  o.start(t); o.stop(t + STEP * 2);
}

function schedule() {
  while (nextTime < ctx.currentTime + 0.12) {
    const s = step % 16;
    if (s % 4 === 0) kick(nextTime);
    if (s % 4 === 2) noise(nextTime, 0.05, 'highpass', 7000, 0.18);
    if (s === 4 || s === 12) noise(nextTime, 0.14, 'bandpass', 1800, 0.35);
    if (BASS[s]) bass(nextTime, BASS[s]);
    nextTime += STEP;
    step++;
  }
}

/** Start the club beat. Call from a click or key press so the browser allows it. */
export function startClubMusic() {
  if (!ensure() || timer) return;
  step = 0; nextTime = ctx.currentTime + 0.05;
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setValueAtTime(0.45, ctx.currentTime);
  timer = setInterval(schedule, 25);
}

export function stopClubMusic(fade = 0.6) {
  if (timer) { clearInterval(timer); timer = null; }
  if (ctx && master) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(0.0001, ctx.currentTime, fade / 4); setTimeout(() => master && (master.gain.value = 0.45), fade * 1000 + 100); }
}

/** A rising whoosh to build tension. */
export function riser(dur = 3) {
  if (!ensure()) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noiseBuf; src.loop = true;
  f.type = 'bandpass'; f.Q.value = 2;
  f.frequency.setValueAtTime(200, t); f.frequency.exponentialRampToValueAtTime(9000, t + dur);
  g.gain.setValueAtTime(0.02, t); g.gain.linearRampToValueAtTime(0.5, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t); src.stop(t + dur + 0.05);
}

/** Muffle the music (the VIP room is behind a door), or open it up again. */
export function setClubMuffled(on) {
  if (!ctx || !lowpass) return;
  lowpass.frequency.setTargetAtTime(on ? 380 : 20000, ctx.currentTime, 0.15);
  master.gain.setTargetAtTime(on ? 0.3 : 0.45, ctx.currentTime, 0.15);
}

// ---------------------------------------------------------------- sound effects (short synthesized cues)
let sfxOut = null;
function sfxBus() {
  if (!ensure()) return null;
  if (!sfxOut) { sfxOut = ctx.createGain(); sfxOut.gain.value = 0.5; sfxOut.connect(ctx.destination); }
  return sfxOut;
}
function note(freq, t, dur, { type = 'sine', vol = 0.25, slideTo = null, attack = 0.01 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(sfxOut);
  o.start(t); o.stop(t + dur + 0.05);
}
const hz = (semisFromA4) => 440 * Math.pow(2, semisFromA4 / 12);

const CUES = {
  win: (t) => { note(hz(7), t, 0.16, { type: 'triangle' }); note(hz(14), t + 0.09, 0.32, { type: 'triangle', vol: 0.3 }); },
  ick: (t) => { note(170, t, 0.35, { type: 'sawtooth', vol: 0.16, slideTo: 80 }); },
  number: (t) => { [3, 7, 10, 15].forEach((s, i) => note(hz(s), t + i * 0.08, 0.28, { type: 'triangle', vol: 0.24 })); },
  pop: (t) => { note(hz(12), t, 0.07, { type: 'square', vol: 0.08 }); },
  unlock: (t) => { [12, 16, 19, 24].forEach((s, i) => note(hz(s), t + i * 0.07, 0.4, { type: 'sine', vol: 0.2 })); },
  rank: (t) => { [0, 4, 7, 12].forEach((s, i) => note(hz(s), t + i * 0.18, 0.7, { type: 'triangle', vol: 0.26 })); },
  drop: (t) => { // a long falling whistle, then a deep boom as he lands
    note(1200, t, 2.2, { type: 'sine', vol: 0.18, slideTo: 90, attack: 0.3 });
    note(55, t + 2.1, 1.2, { type: 'sine', vol: 0.5, slideTo: 35 });
  },
  stab: (t) => { // cartoon: a slide-whistle "boing" and a soft thump. Nothing gory.
    note(300, t, 0.35, { type: 'triangle', vol: 0.3, slideTo: 1500 });
    note(120, t + 0.34, 0.25, { type: 'sine', vol: 0.45, slideTo: 50 });
  },
  heartbeat: (t) => { for (const d of [0, 0.3, 1.1, 1.4]) note(64, t + d, 0.24, { type: 'sine', vol: 0.75, slideTo: 36 }); }, // lub-dub, lub-dub
  halo: (t) => { [0, 4, 7, 11].forEach((s) => note(hz(s + 12), t, 2.4, { type: 'sine', vol: 0.12, attack: 0.5 })); },
};

/** Play a short sound cue: win, ick, number, pop, unlock, rank, drop, stab, halo. */
export function sfx(name) {
  try { if (!sfxBus() || !CUES[name]) return; CUES[name](ctx.currentTime + 0.02); } catch { /* audio is optional */ }
}

// ---------------------------------------------------------------- quiet piano (stand-in under the flashback)
let pianoTimer = null, pianoBus = null;
const PIANO_CHORDS = [[-12, -5, 0, 4], [-16, -9, -4, 0], [-9, -2, 3, 7], [-14, -7, -2, 2]]; // semitones from A4, one chord per bar
export function startSadPiano() {
  if (!ensure() || pianoTimer) return;
  pianoBus = ctx.createGain(); pianoBus.gain.value = 0.55;
  const echo = ctx.createDelay(1), fb = ctx.createGain(), wet = ctx.createGain();
  echo.delayTime.value = 0.32; fb.gain.value = 0.38; wet.gain.value = 0.35;
  pianoBus.connect(ctx.destination); pianoBus.connect(echo); echo.connect(fb).connect(echo); echo.connect(wet).connect(ctx.destination);
  const beat = 0.62;
  let t = ctx.currentTime + 0.1, i = 0;
  const pluck = (f, at, vol) => {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o2.type = 'sine'; o.frequency.value = f; o2.frequency.value = f * 2;
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + 1.6);
    o.connect(g); o2.connect(g); g.connect(pianoBus); o.start(at); o2.start(at); o.stop(at + 1.7); o2.stop(at + 1.7);
  };
  const tick = () => {
    while (t < ctx.currentTime + 0.4) {
      const chord = PIANO_CHORDS[Math.floor(i / 8) % PIANO_CHORDS.length], k = i % 8;
      const order = [0, 2, 1, 3, 2, 3, 1, 2]; // a slow rolling pattern
      pluck(hz(chord[order[k]]), t, k === 0 ? 0.2 : 0.12);
      if (k === 0) pluck(hz(chord[0] - 12), t, 0.16);
      t += beat / 2; i++;
    }
  };
  tick(); pianoTimer = setInterval(tick, 120);
}
export function stopSadPiano(fade = 1.2) {
  if (pianoTimer) { clearInterval(pianoTimer); pianoTimer = null; }
  if (ctx && pianoBus) { const b = pianoBus; b.gain.setTargetAtTime(0.0001, ctx.currentTime, fade / 4); setTimeout(() => b.disconnect(), fade * 1000 + 2500); pianoBus = null; }
}
