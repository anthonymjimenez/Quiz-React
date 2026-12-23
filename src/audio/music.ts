import { audioOutput, audioUnlocked, soundStore } from "./sfx";

/**
 * The show's soundtrack, composed here and synthesized live: a swinging lounge
 * combo of walking bass, ride cymbal, organ and vibes. It's written bar by bar,
 * so it can change with the game at the top of the next bar.
 */
export type Cue = "title" | "quiz" | "final" | "outro";

const STEPS_PER_BAR = 8;
const SWING = 0.64; // Where the offbeat eighth falls within the beat.

type Bar = {
  /** Organ and vibes chord tones, in MIDI note numbers. */
  chord: [number, number, number];
  /** Walking bass, one note per beat. */
  bass: [number, number, number, number];
  /** The vibes melody, one entry per eighth note. */
  tune: (number | null)[];
};

/** I-vi-ii-V, then iii-VI-ii-V: the round of changes behind a thousand cocktail hours. */
export const CHANGES: Bar[] = [
  { chord: [64, 67, 69], bass: [36, 40, 43, 45], tune: [76, null, 79, 81, null, 79, 76, null] },
  { chord: [64, 67, 72], bass: [33, 36, 40, 43], tune: [72, null, 76, 79, null, 76, 72, null] },
  { chord: [65, 69, 72], bass: [38, 41, 45, 44], tune: [74, 77, 81, null, 84, 81, 77, null] },
  { chord: [65, 67, 71], bass: [43, 41, 40, 38], tune: [79, null, null, 83, null, 86, 83, 79] },
  { chord: [67, 71, 74], bass: [40, 43, 47, 45], tune: [79, 83, 86, null, 83, null, 79, null] },
  { chord: [67, 69, 73], bass: [45, 43, 40, 37], tune: [81, null, 85, 88, null, 85, 81, 79] },
  { chord: [65, 69, 72], bass: [38, 45, 41, 44], tune: [77, 81, null, 84, 81, null, 77, 74] },
  { chord: [65, 71, 74], bass: [43, 42, 41, 37], tune: [71, null, 74, 77, 79, null, null, null] },
];

/** The grand prize: no more swing, just a pedal note and rising dread. */
const VAMP: [number, number, number][] = [
  [62, 65, 69],
  [63, 67, 70],
  [62, 65, 69],
  [61, 65, 68],
];

const hz = (note: number) => 440 * Math.pow(2, (note - 69) / 12);

interface Voices {
  ctx: BaseAudioContext;
  out: AudioNode;
  noise: AudioBuffer;
}

function voice(v: Voices, note: number, at: number, seconds: number, type: OscillatorType, level: number, cutoff?: number) {
  const osc = v.ctx.createOscillator();
  const env = v.ctx.createGain();
  osc.type = type;
  osc.frequency.value = hz(note);
  env.gain.setValueAtTime(0.0001, at);
  env.gain.exponentialRampToValueAtTime(level, at + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
  if (cutoff) {
    const filter = v.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    osc.connect(filter).connect(env);
  } else {
    osc.connect(env);
  }
  env.connect(v.out);
  osc.start(at);
  osc.stop(at + seconds + 0.02);
}

function tick(v: Voices, at: number, seconds: number, level: number, frequency: number) {
  const source = v.ctx.createBufferSource();
  source.buffer = v.noise;
  const filter = v.ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = frequency;
  filter.Q.value = 1.1;
  const env = v.ctx.createGain();
  env.gain.setValueAtTime(level, at);
  env.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
  source.connect(filter).connect(env).connect(v.out);
  source.start(at, (at * 7.31) % 0.4);
  source.stop(at + seconds + 0.02);
}

const bass = (v: Voices, note: number, at: number, seconds: number, level = 0.34) => {
  voice(v, note + 12, at, seconds, "triangle", level); // Up an octave: this speaker has no real low end.
  // The second partial is what a phone speaker can actually reproduce.
  voice(v, note + 24, at, seconds * 0.45, "sine", level * 0.42);
};

const vibes = (v: Voices, note: number, at: number, level = 0.15) => {
  voice(v, note, at, 0.85, "sine", level);
  voice(v, note + 24, at, 0.16, "sine", level * 0.22);
};

const organ = (v: Voices, chord: number[], at: number, seconds: number, level = 0.085) => {
  for (const note of chord) {
    voice(v, note, at, seconds, "sine", level);
    voice(v, note + 12, at, seconds, "sine", level * 0.5);
  }
};

const brass = (v: Voices, chord: number[], at: number, seconds: number, level = 0.06) => {
  for (const note of chord) voice(v, note, at, seconds, "sawtooth", level, 2400);
};

/** How fast each part of the show runs. The quiz picks up a little every round. */
export function tempo(cue: Cue, level: number): number {
  if (cue === "title") return 104;
  if (cue === "outro") return 92;
  if (cue === "final") return 152;
  return 128 + level * 3;
}

/** Writes one bar of a cue into the audio graph, and returns how long it lasts. */
export function scheduleBar(v: Voices, cue: Cue, level: number, bar: number, start: number): number {
  const beat = 60 / tempo(cue, level);
  const step = (index: number) => {
    const whole = Math.floor(index / 2);
    return start + beat * (whole + (index % 2 ? (cue === "final" ? 0.5 : SWING) : 0));
  };

  if (cue === "final") {
    const chord = VAMP[bar % VAMP.length] ?? VAMP[0];
    for (let i = 0; i < STEPS_PER_BAR; i++) bass(v, 50, step(i), beat * 0.42, i % 2 ? 0.3 : 0.46);
    for (let i = 0; i < STEPS_PER_BAR; i++) tick(v, step(i), 0.05, i % 2 ? 0.06 : 0.1, 7000);
    [2, 6].forEach((index) => tick(v, step(index), 0.12, 0.12, 2400));
    if (chord) {
      brass(v, chord, step(0), beat * 1.1, 0.17);
      brass(v, chord, step(5), beat * 0.5, 0.14);
    }
    // Every fourth bar, the timpani build.
    if (bar % VAMP.length === 3) for (let i = 0; i < 8; i++) bass(v, 31, start + beat * 2 + (i * beat) / 4, beat * 0.3, 0.1 + i * 0.03);
    return beat * 4;
  }

  const changes = CHANGES[bar % CHANGES.length] ?? CHANGES[0];
  if (!changes) return beat * 4;
  // The key rises a whole tone for the last rounds before the grand prize.
  const lift = cue === "quiz" && level >= 5 ? 2 : 0;
  const chord = changes.chord.map((note) => note + lift);

  if (cue === "title" || cue === "outro") {
    // Brushed and unhurried: bass on one and three, and the vibes drifting over the chord.
    bass(v, changes.bass[0], start, beat * 1.6, 0.24);
    bass(v, changes.bass[2], start + beat * 2, beat * 1.6, 0.2);
    [0, 3, 6].forEach((index, i) => {
      const note = chord[i];
      if (note !== undefined) vibes(v, note + 12, step(index), 0.11);
    });
    if (cue === "outro") organ(v, chord, start, beat * 3.6, 0.04);
    tick(v, start + beat, 0.09, 0.02, 5200);
    tick(v, start + beat * 3, 0.09, 0.02, 5200);
    return beat * 4;
  }

  changes.bass.forEach((note, i) => bass(v, note + lift, start + beat * i, beat * 0.82));

  // The ride: "ding, ding-a-ding."
  [0, 2, 3, 4, 6, 7].forEach((index) => tick(v, step(index), 0.07, index % 4 === 0 ? 0.06 : 0.04, 8200));
  // Brushes on the backbeat, once the round is under way.
  if (level >= 2) [2, 6].forEach((index) => tick(v, step(index), 0.12, 0.05, 2400));

  // Organ stabs on the offbeats.
  // They carry the early rounds, before the vibes arrive.
  const comp = level < 3 ? 0.125 : 0.085;
  organ(v, chord, step(3), beat * 0.4, comp);
  organ(v, chord, step(6), beat * 0.5, comp);

  // The vibes come in for round three, and carry the tune from there.
  if (level >= 3) {
    changes.tune.forEach((note, index) => {
      if (note !== null) vibes(v, note + lift, step(index));
    });
  }

  // From round five, brass on every turnaround.
  if (level >= 5 && bar % CHANGES.length === 7) {
    brass(v, chord, step(0), beat * 0.5);
    brass(v, chord, step(3), beat * 0.9);
  }
  return beat * 4;
}

const LOOKAHEAD_S = 0.5;
/** Well under the effects, so a right or wrong answer always cuts through. */
const MUSIC_LEVEL = 0.34;

function makeNoise(ctx: BaseAudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

let want: { cue: Cue; level: number } | null = null;
let take: { gain: GainNode; cue: Cue; bar: number; nextAt: number; voices: Voices } | null = null;
let timer = 0;
let noise: AudioBuffer | null = null;

function endTake(seconds = 0.12) {
  if (!take) return;
  const { gain } = take;
  // Including any pending recovery from a duck, which would bring it straight back.
  gain.gain.cancelScheduledValues(gain.context.currentTime);
  gain.gain.setTargetAtTime(0.0001, gain.context.currentTime, seconds / 3);
  window.setTimeout(() => gain.disconnect(), seconds * 1000 + 2500);
  take = null;
}

function pump() {
  if (!want) return;
  const output = audioUnlocked() && soundStore.get() ? audioOutput() : null;
  if (!output) {
    endTake();
    return;
  }
  if (!take || take.cue !== want.cue) {
    endTake();
    noise ??= makeNoise(output.ctx);
    const gain = output.ctx.createGain();
    gain.gain.value = MUSIC_LEVEL;
    gain.connect(output.out);
    take = { gain, cue: want.cue, bar: 0, nextAt: output.ctx.currentTime + 0.06, voices: { ctx: output.ctx, out: gain, noise } };
  }
  // If the tab was away, pick up from now rather than trying to catch up.
  if (take.nextAt < output.ctx.currentTime) take.nextAt = output.ctx.currentTime + 0.02;
  while (take.nextAt < output.ctx.currentTime + LOOKAHEAD_S) {
    take.nextAt += scheduleBar(take.voices, take.cue, want.level, take.bar, take.nextAt);
    take.bar += 1;
  }
}

export const music = {
  /** Says what should be playing. Safe to call as often as you like. */
  set(cue: Cue | null, level = 1) {
    if (!cue) {
      want = null;
      endTake();
      window.clearInterval(timer);
      timer = 0;
      return;
    }
    want = { cue, level };
    if (!timer) timer = window.setInterval(pump, 120);
    pump();
  },
  /** Dips the music for a moment, so a sound effect can land. */
  duck(amount = 0.4, seconds = 0.6) {
    if (!take) return;
    const { gain } = take;
    const now = gain.context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(MUSIC_LEVEL * amount, now, 0.015);
    gain.gain.setTargetAtTime(MUSIC_LEVEL, now + seconds, 0.12);
  },
};

// Turning the sound off and on, or the first click, should take effect right away.
soundStore.subscribe(() => pump());
