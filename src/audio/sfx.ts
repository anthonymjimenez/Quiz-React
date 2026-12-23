/**
 * Every sound in the show is synthesized with the Web Audio API, so there are
 * no audio files to load. The audio context starts on the first sound, which
 * always follows a click or key press, as browsers require.
 */
const STORAGE_KEY = "who-knew:sound";

let enabled = readPreference();
/** Browsers won't play audio until the first click or key press. */
let unlocked = false;
let context: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
const listeners = new Set<() => void>();

function readPreference(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

export const soundStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  get: () => enabled,
  toggle() {
    enabled = !enabled;
    try {
      localStorage.setItem(STORAGE_KEY, enabled ? "on" : "off");
    } catch {
      // Private browsing: the preference just won't persist.
    }
    if (context && master) {
      // Fade rather than cut, so notes already scheduled don't ring on.
      master.gain.setTargetAtTime(enabled ? MASTER_LEVEL : 0, context.currentTime, 0.02);
    }
    listeners.forEach((listener) => listener());
    if (enabled) sfx.key();
  },
};

/**
 * Everything you hear comes out of the set's speaker: a small paper cone with no
 * real bass or treble, pushed slightly into distortion.
 */
export function buildSpeaker(ctx: BaseAudioContext): { input: GainNode; output: AudioNode } {
  const input = ctx.createGain();
  const lowCut = ctx.createBiquadFilter();
  lowCut.type = "highpass";
  lowCut.frequency.value = 130;
  const cone = ctx.createBiquadFilter();
  cone.type = "peaking";
  cone.frequency.value = 1900;
  cone.Q.value = 0.8;
  cone.gain.value = 3;
  const highCut = ctx.createBiquadFilter();
  highCut.type = "lowpass";
  highCut.frequency.value = 7200;
  const drive = ctx.createWaveShaper();
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * 1.35) / Math.tanh(1.35);
  }
  drive.curve = curve;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.ratio.value = 6;
  input.connect(lowCut).connect(cone).connect(highCut).connect(drive).connect(limiter);
  return { input, output: limiter };
}

const MASTER_LEVEL = 1.25;
/** True only while the power switch itself is making its sound. */
let switching = false;

/** Whether the set is on. A set that's off makes no sound, apart from its own switch. */
let powered = true;
export const setPowered = (on: boolean) => {
  if (powered && !on) hushEffects();
  powered = on;
};

/** Effects share a bus, so that anything already queued can be cut off. */
let effects: GainNode | null = null;

/** Silences every effect already playing or scheduled. Later effects start afresh. */
export function hushEffects() {
  if (!effects) return;
  const old = effects;
  effects = null;
  old.gain.cancelScheduledValues(old.context.currentTime);
  old.gain.setTargetAtTime(0.0001, old.context.currentTime, 0.015);
  window.setTimeout(() => old.disconnect(), 300);
}

function audio(): { ctx: AudioContext; out: GainNode } | null {
  // Browsers refuse audio before the first click or key press, so don't even ask.
  if (!unlocked || !enabled || typeof AudioContext === "undefined") return null;
  if (!context) {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = MASTER_LEVEL;
    const speaker = buildSpeaker(context);
    master.connect(speaker.input);
    speaker.output.connect(context.destination);
    // No point running the audio engine in a tab nobody's looking at.
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) void context?.suspend();
      else void context?.resume();
    });
  }
  // iOS can also report "interrupted", after a phone call for instance.
  if (context.state !== "running" && !document.hidden) void context.resume();
  return master ? { ctx: context, out: master } : null;
}

/** Where an effect should play. The power switch's own sound goes straight out, past the bus. */
function effectOutput(): { ctx: AudioContext; out: AudioNode } | null {
  // A hidden tab's audio clock is stopped, so anything queued now would all play on return.
  if (document.hidden || !(powered || switching)) return null;
  const a = audio();
  if (!a) return null;
  if (switching) return a;
  if (!effects) {
    effects = a.ctx.createGain();
    effects.connect(a.out);
  }
  return { ctx: a.ctx, out: effects };
}

/** The running audio context, for the soundtrack. Null while sound is off. */
export const audioOutput = audio;

export const audioUnlocked = () => unlocked;
if (typeof window !== "undefined") {
  const unlock = () => {
    unlocked = true;
    window.removeEventListener("pointerdown", unlock, true);
    window.removeEventListener("keydown", unlock, true);
    listeners.forEach((listener) => listener());
  };
  window.addEventListener("pointerdown", unlock, true);
  window.addEventListener("keydown", unlock, true);
}

interface ToneOptions {
  at?: number;
  duration: number;
  type?: OscillatorType;
  gain?: number;
  slideTo?: number;
  cutoff?: number;
}

function tone(frequency: number, { at = 0, duration, type = "sine", gain = 0.3, slideTo, cutoff }: ToneOptions) {
  const a = effectOutput();
  if (!a) return;
  const start = a.ctx.currentTime + at;
  const osc = a.ctx.createOscillator();
  const env = a.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
  env.gain.setValueAtTime(0.0001, start);
  env.gain.exponentialRampToValueAtTime(gain, start + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  if (cutoff) {
    const filter = a.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    osc.connect(filter).connect(env);
  } else {
    osc.connect(env);
  }
  env.connect(a.out);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function burst(at: number, duration: number, gain: number, frequency: number, q = 0.8) {
  const a = effectOutput();
  if (!a) return;
  if (!noise) {
    noise = a.ctx.createBuffer(1, a.ctx.sampleRate, a.ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const start = a.ctx.currentTime + at;
  const source = a.ctx.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  const filter = a.ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = frequency;
  filter.Q.value = q;
  const env = a.ctx.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.exponentialRampToValueAtTime(gain, start + 0.006);
  env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  source.connect(filter).connect(env).connect(a.out);
  source.start(start, Math.random() * 0.9);
  source.stop(start + duration + 0.02);
}

/** Many small claps, randomly spaced, reads as a crowd. */
function applause(seconds: number, density: number) {
  for (let i = 0; i < seconds * density; i++) {
    const at = Math.random() * seconds;
    const fade = 1 - at / seconds;
    burst(at, 0.05 + Math.random() * 0.05, 0.03 + 0.09 * fade * Math.random(), 900 + Math.random() * 2200, 1.2);
  }
}

export const sfx = {
  press() {
    tone(180, { duration: 0.08, type: "square", gain: 0.12, slideTo: 90, cutoff: 1200 });
    burst(0, 0.03, 0.16, 2400);
  },
  dial() {
    tone(210, { duration: 0.035, type: "square", gain: 0.1, cutoff: 1600 });
    burst(0, 0.025, 0.22, 3200, 1.4);
    burst(0.02, 0.02, 0.1, 1500, 1.2);
  },
  key() {
    burst(0, 0.02, 0.2, 2100, 1);
    tone(130, { duration: 0.07, type: "triangle", gain: 0.14 });
  },
  static(seconds = 0.25) {
    burst(0, seconds, 0.07, 3600, 0.25);
  },
  /** The switch clunks, the transformer hums up, and the tube crackles into life. */
  powerOn() {
    burst(0, 0.04, 0.34, 1400, 0.9);
    tone(70, { at: 0, duration: 0.12, type: "square", gain: 0.2, cutoff: 500 });
    tone(60, { at: 0.04, duration: 1.3, type: "sawtooth", gain: 0.05, slideTo: 120, cutoff: 420 });
    tone(15700, { at: 0.25, duration: 1.1, gain: 0.008 });
    burst(0.15, 0.9, 0.07, 3600, 0.25);
    for (let i = 0; i < 12; i++) burst(0.18 + Math.random() * 0.9, 0.018, 0.1, 5200, 1.5);
  },
  powerOff() {
    switching = true;
    burst(0, 0.03, 0.28, 1800, 1);
    tone(3000, { at: 0.02, duration: 0.25, gain: 0.02, slideTo: 200 });
    switching = false;
  },
  /** The sound of each beat of a commercial. */
  ad(which: number, beat: number) {
    const kind = which % 3;
    if (beat === 2) {
      tone(2100, { duration: 0.5, gain: 0.1 });
      sfx.jingle(kind);
      return;
    }
    if (kind === 0) {
      if (beat === 0) {
        // A disappointed trombone.
        [311, 294, 277, 233].forEach((frequency, i) =>
          tone(frequency, { at: i * 0.3, duration: i === 3 ? 0.6 : 0.28, type: "sawtooth", gain: 0.1, cutoff: 1200, slideTo: i === 3 ? 216 : undefined }),
        );
      } else {
        for (let i = 0; i < 9; i++) burst(0.2 + i * 0.13, 0.09, 0.09, i % 2 ? 3400 : 4600, 1);
      }
    } else if (kind === 1) {
      if (beat === 0) {
        // The alarm clock going off.
        for (let i = 0; i < 14; i++) tone(i % 2 ? 1250 : 1480, { at: i * 0.085, duration: 0.07, type: "square", gain: 0.055, cutoff: 3600 });
      } else {
        for (let i = 0; i < 16; i++) burst(0.1 + i * 0.07, 0.06, 0.04, 1700 - i * 45, 1.4);
      }
    } else if (beat === 0) {
      burst(0.15, 0.14, 0.1, 900, 1);
      burst(0.6, 0.14, 0.1, 820, 1);
    } else {
      burst(0.1, 0.9, 0.12, 2600, 0.5);
    }
  },
  /** A short vibraphone sting for the show's open. */
  sting() {
    [392, 494, 587, 784, 988, 1175].forEach((frequency, i) => {
      const at = i * 0.11;
      tone(frequency, { at, duration: 0.7, type: "sine", gain: 0.16 });
      tone(frequency * 4, { at, duration: 0.12, type: "sine", gain: 0.025 });
    });
  },
  /** A commercial's jingle. Each sponsor has its own. */
  jingle(which = 0) {
    const tunes = [
      [659, 784, 880, 784, 1047],
      [523, 659, 523, 784, 1047],
      [784, 659, 784, 988, 1175],
    ];
    (tunes[which % tunes.length] ?? []).forEach((frequency, i) => {
      tone(frequency, { at: i * 0.15, duration: 0.24, type: "triangle", gain: 0.15 });
      tone(frequency / 2, { at: i * 0.15, duration: 0.16, type: "square", gain: 0.035, cutoff: 1200 });
    });
  },
  /** The wax stirring, when you hover over the lava lamp. */
  bloop() {
    tone(210, { duration: 0.24, gain: 0.11, slideTo: 520 });
    tone(330, { at: 0.12, duration: 0.2, gain: 0.07, slideTo: 700 });
  },
  /** A quiet crackle, when the signal stumbles. */
  crackle() {
    for (let i = 0; i < 4; i++) burst(Math.random() * 0.12, 0.02, 0.035, 4200, 1.2);
  },
  select() {
    tone(660, { duration: 0.07, type: "triangle", gain: 0.14 });
  },
  chase(step: number) {
    tone(500 + step * 35, { duration: 0.05, type: "square", gain: 0.06, cutoff: 2400 });
  },
  tick() {
    tone(1100, { duration: 0.05, type: "square", gain: 0.07, cutoff: 3000 });
  },
  countdown(final = false) {
    tone(final ? 880 : 440, { duration: final ? 0.5 : 0.16, type: "sawtooth", gain: 0.16, cutoff: 2200 });
  },
  /** A bright chime that climbs with your streak, and a quick cheer. */
  correct(streak = 1) {
    const lift = Math.pow(2, Math.min(streak - 1, 6) / 12);
    [784, 988, 1175, 1568].forEach((frequency, i) => {
      tone(frequency * lift, { at: i * 0.05, duration: 0.34, type: "triangle", gain: 0.2 });
      tone(frequency * lift * 2, { at: i * 0.05, duration: 0.16, gain: 0.05 });
    });
    applause(0.8, 55);
  },
  wrong() {
    tone(150, { duration: 0.55, type: "sawtooth", gain: 0.22, slideTo: 104, cutoff: 800 });
    tone(155, { duration: 0.55, type: "square", gain: 0.14, slideTo: 100, cutoff: 600 });
  },
  timeUp() {
    tone(420, { duration: 0.2, type: "square", gain: 0.16, cutoff: 1800 });
    tone(420, { at: 0.26, duration: 0.2, type: "square", gain: 0.16, cutoff: 1800 });
    tone(210, { at: 0.52, duration: 0.6, type: "sawtooth", gain: 0.2, cutoff: 900 });
  },
  fanfare(tier: number) {
    const chord = tier >= 2 ? [523, 659, 784, 1047] : tier === 1 ? [392, 494, 587] : [330, 392, 466];
    [0, 0.16, 0.32].forEach((at, i) => {
      chord.forEach((note) => tone(note, { at, duration: i === 2 ? 1.3 : 0.14, type: "sawtooth", gain: 0.09, cutoff: 2600 }));
    });
    if (tier >= 1) applause(tier >= 2 ? 3.5 : 2, tier >= 2 ? 110 : 60);
  },
};

let ambience: { stop: () => void } | null = null;
let ambienceKind: "snow" | "tone" | null = null;

/** What an empty channel sounds like: a steady hiss of snow, or the test card's tone. */
export function setAmbience(kind: "snow" | "tone" | null) {
  ambienceKind = kind;
  ambience?.stop();
  ambience = null;
  const a = kind && audioUnlocked() ? audio() : null;
  if (!a || !kind) return;
  const env = a.ctx.createGain();
  env.gain.setValueAtTime(0.0001, a.ctx.currentTime);
  env.gain.exponentialRampToValueAtTime(kind === "snow" ? 0.05 : 0.018, a.ctx.currentTime + 0.12);
  env.connect(a.out);
  let source: AudioScheduledSourceNode;
  if (kind === "tone") {
    const osc = a.ctx.createOscillator();
    osc.frequency.value = 1000;
    osc.connect(env);
    source = osc;
  } else {
    const buffer = a.ctx.createBuffer(1, a.ctx.sampleRate, a.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const loop = a.ctx.createBufferSource();
    loop.buffer = buffer;
    loop.loop = true;
    loop.connect(env);
    source = loop;
  }
  source.start();
  ambience = {
    stop() {
      env.gain.setTargetAtTime(0.0001, a.ctx.currentTime, 0.02);
      source.stop(a.ctx.currentTime + 0.12);
    },
  };
}

// Turning the sound back on should bring back whatever the channel sounds like.
soundStore.subscribe(() => setAmbience(ambienceKind));
