/** TV controls and studio effects share a speaker and mute switch with the recordings. */
const STORAGE_KEY = "pimms-quiz:sound";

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
  // A good console set of the day: a bigger cone, so some bottom and some air get through.
  lowCut.frequency.value = 75;
  const cone = ctx.createBiquadFilter();
  cone.type = "peaking";
  cone.frequency.value = 2300;
  cone.Q.value = 0.7;
  cone.gain.value = 2;
  const highCut = ctx.createBiquadFilter();
  highCut.type = "lowpass";
  highCut.frequency.value = 11000;
  const drive = ctx.createWaveShaper();
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * 1.1) / Math.tanh(1.1);
  }
  drive.curve = curve;
  const limiter = ctx.createDynamicsCompressor();
  // Glue, then a ceiling.
  limiter.threshold.value = -14;
  limiter.ratio.value = 3.5;
  limiter.attack.value = 0.01;
  limiter.release.value = 0.2;
  input.connect(lowCut).connect(cone).connect(highCut).connect(drive).connect(limiter);
  return { input, output: limiter };
}

const MASTER_LEVEL = 1.05;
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
    // Room reverb for the studio effects.
    reverb = context.createConvolver();
    reverb.buffer = impulse(context, 2.3);
    const back = context.createGain();
    back.gain.value = 0.9;
    reverb.connect(back).connect(master);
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

let reverb: ConvolverNode | null = null;

/** A studio's reverb tail: stereo noise dying away, darker as it fades, as a real room does. */
function impulse(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let smooth = 0;
    for (let i = 0; i < length; i++) {
      const p = i / length;
      // Each sample is smoothed more as the tail goes on: the high end dies first.
      const k = 0.25 + p * 0.7;
      smooth = smooth * k + (Math.random() * 2 - 1) * (1 - k);
      data[i] = smooth * Math.pow(1 - p, 2.4) * (i < ctx.sampleRate * 0.012 ? i / (ctx.sampleRate * 0.012) : 1);
    }
  }
  return buffer;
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
    // A little studio ambience on each effect.
    if (reverb) {
      const send = a.ctx.createGain();
      send.gain.value = 0.18;
      effects.connect(send).connect(reverb);
    }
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

/** A struck bell: a few inharmonic partials, ringing down. */
function bell(frequency: number, at: number, gain: number, seconds = 1.6) {
  [1, 2.76, 5.4, 8.93].forEach((partial, i) => {
    tone(frequency * partial, { at, duration: seconds / (1 + i * 0.9), gain: gain / (1 + i * 1.6) });
  });
}

/** The classic podium buzzer: two square waves beating against each other, gated hard. */
function buzzer(at: number, seconds: number) {
  const a = effectOutput();
  if (!a) return;
  const start = a.ctx.currentTime + at;
  const env = a.ctx.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(0.16, start + 0.01);
  env.gain.setValueAtTime(0.16, start + seconds - 0.03);
  env.gain.linearRampToValueAtTime(0.0001, start + seconds);
  const filter = a.ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 1900;
  filter.connect(env).connect(a.out);
  [116, 123, 232].forEach((frequency, i) => {
    const osc = a.ctx.createOscillator();
    osc.type = i === 2 ? "sawtooth" : "square";
    osc.frequency.value = frequency;
    const level = a.ctx.createGain();
    level.gain.value = i === 2 ? 0.35 : 0.6;
    osc.connect(level).connect(filter);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  });
}

/**
 * A studio audience: a dozen voices through vowel formants. "Aww" sinks,
 * a cheer rises and breaks up into whoops.
 */
function crowd(kind: "aww" | "cheer", seconds: number, loudness = 1, at = 0) {
  const a = effectOutput();
  if (!a) return;
  const start = a.ctx.currentTime + at;
  const bus = a.ctx.createGain();
  bus.gain.setValueAtTime(0.0001, start);
  bus.gain.exponentialRampToValueAtTime(0.05 * loudness, start + (kind === "aww" ? 0.18 : 0.08));
  bus.gain.setTargetAtTime(0.0001, start + seconds * 0.55, seconds * 0.2);
  // Two formants make the vowel: "aw" is low and dark, a cheer is an open "ah" heading to "ee".
  const formants = kind === "aww" ? [[650, 520], [1000, 820]] : [[750, 420], [1250, 2100]];
  const outputs = formants.map(([from, to]) => {
    const filter = a.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 5;
    filter.frequency.setValueAtTime(from ?? 700, start);
    filter.frequency.exponentialRampToValueAtTime(to ?? 700, start + seconds * 0.8);
    filter.connect(bus);
    return filter;
  });
  bus.connect(a.out);
  for (let i = 0; i < 12; i++) {
    const osc = a.ctx.createOscillator();
    osc.type = "sawtooth";
    const pitch = (i % 2 ? 190 : 120) * (0.85 + Math.random() * 0.4);
    const delay = Math.random() * 0.12;
    osc.frequency.setValueAtTime(pitch * (kind === "aww" ? 1.25 : 0.9), start + delay);
    osc.frequency.exponentialRampToValueAtTime(pitch * (kind === "aww" ? 0.78 : 1.5), start + delay + seconds * (0.5 + Math.random() * 0.4));
    const vibrato = a.ctx.createOscillator();
    const depth = a.ctx.createGain();
    vibrato.frequency.value = 4 + Math.random() * 3;
    depth.gain.value = pitch * 0.03;
    vibrato.connect(depth).connect(osc.frequency);
    outputs.forEach((filter) => osc.connect(filter));
    osc.start(start + delay);
    vibrato.start(start + delay);
    osc.stop(start + seconds + 0.05);
    vibrato.stop(start + seconds + 0.05);
  }
  // Breath and chatter under the voices.
  burst(at, seconds * 0.8, 0.03 * loudness, kind === "aww" ? 900 : 1600, 0.6);
}

export const sfx = {
  /** A big chrome push-button: a deep clack with a little spring in it. */
  press() {
    burst(0, 0.02, 0.28, 1800, 1.2);
    burst(0.012, 0.05, 0.1, 600, 1);
    tone(110, { duration: 0.09, type: "sine", gain: 0.16, slideTo: 70 });
  },
  /** The channel dial: a detent clunking home. */
  dial() {
    burst(0, 0.014, 0.3, 3000, 1.6);
    burst(0.018, 0.03, 0.12, 900, 1.2);
    tone(180, { duration: 0.04, type: "sine", gain: 0.08 });
  },
  /** An answer key going down: a firm, short click. */
  key() {
    burst(0, 0.012, 0.26, 2400, 1.4);
    tone(150, { duration: 0.06, type: "sine", gain: 0.12, slideTo: 100 });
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
  /**
   * The sound of each beat of a product film: a shimmer for the close-up, the
   * product at work on the turntable, its big moment, and then the jingle.
   */
  ad(which: number, beat: number) {
    const kind = which % 3;
    if (beat === 3) return sfx.press();
    if (beat === 0) return sfx.dial();
    if (kind === 0) {
      // The rover: an electric motor whining up, then six wheels crunching off across the regolith.
      tone(90, { at: 0.2, duration: beat === 1 ? 3.6 : 2.8, type: "sawtooth", gain: 0.04, slideTo: beat === 1 ? 140 : 260, cutoff: 900 });
      for (let i = 0; i < (beat === 1 ? 10 : 24); i++) burst(0.3 + i * 0.12, 0.08, 0.05, 700 + Math.random() * 400, 1);
    } else if (kind === 1) {
      if (beat === 1) {
        // The toaster's timer, ticking.
        for (let i = 0; i < 14; i++) burst(0.3 + i * 0.28, 0.012, 0.12, 3200, 2);
      } else {
        // Ding! And the toast springs up.
        bell(2093, 0.55, 0.14);
        tone(300, { at: 0.6, duration: 0.35, type: "triangle", gain: 0.12, slideTo: 900 });
      }
    } else {
      // Coffee: a gentle gurgle, then it perks, bloop after bloop.
      const bloops = beat === 1 ? 4 : 12;
      for (let i = 0; i < bloops; i++) tone(180 + Math.random() * 160, { at: 0.4 + i * (beat === 1 ? 0.8 : 0.22), duration: 0.14, type: "sine", gain: 0.12, slideTo: 400 + Math.random() * 200 });
    }
  },
  /** The supply rocket, out of the window: ignition, a long low rumble, a whistle climbing away. */
  rocket() {
    burst(0, 0.25, 0.08, 600, 0.5);
    burst(0.15, 3.4, 0.13, 160, 0.5);
    burst(0.3, 2.8, 0.04, 1100, 0.4);
    tone(180, { at: 0.2, duration: 3.4, type: "sawtooth", gain: 0.015, slideTo: 720, cutoff: 900 });
    tone(660, { at: 0.6, duration: 3, type: "sine", gain: 0.02, slideTo: 1760 });
  },
  /** The wall switch: a stiff snap. */
  lightSwitch() {
    burst(0, 0.012, 0.34, 2600, 1.6);
    burst(0.01, 0.03, 0.12, 900, 1);
    tone(160, { duration: 0.05, type: "triangle", gain: 0.08 });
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
    bell(1047, 0, 0.06, 0.4);
  },
  chase(step: number) {
    tone(520 + step * 35, { duration: 0.05, type: "sine", gain: 0.05 });
  },
  /** The shot clock's last seconds: a clock's tick, not a beep. */
  tick() {
    burst(0, 0.01, 0.22, 4200, 2.5);
    tone(1760, { duration: 0.04, type: "sine", gain: 0.03 });
  },
  /** The film leader's countdown: a soft bell on each number, a brighter one at the last. */
  countdown(final = false) {
    bell(final ? 1319 : 880, 0, 0.08, final ? 1.2 : 0.5);
  },
  /** The answer locks in: a heavy relay on the podium, and the board arms itself. */
  lockIn() {
    tone(95, { duration: 0.11, type: "square", gain: 0.22, slideTo: 48, cutoff: 700 });
    burst(0, 0.018, 0.32, 2600, 1.2);
    burst(0.045, 0.014, 0.2, 1800, 1.4);
    tone(1568, { at: 0.02, duration: 0.09, type: "triangle", gain: 0.08 });
  },
  /** Right: the bell, twice, and the studio audience on its feet. */
  correct(streak = 1) {
    const lift = Math.pow(2, Math.min(streak - 1, 5) / 12);
    bell(1318 * lift, 0, 0.2);
    bell(1760 * lift, 0.13, 0.22);
    crowd("cheer", 1.4, 0.9 + Math.min(streak, 4) * 0.12);
    applause(1.8 + Math.min(streak, 4) * 0.3, 70 + streak * 12);
  },
  /** Wrong: the buzzer, a proper one, and a room full of sympathy. */
  wrong() {
    buzzer(0, 0.62);
    crowd("aww", 1.3, 1, 0.2);
  },
  /** Time's up: the bell rings out the round, then the buzzer. */
  timeUp() {
    [0, 0.11, 0.22].forEach((at) => bell(988, at, 0.12, 0.5));
    buzzer(0.34, 0.5);
    crowd("aww", 1.1, 0.8, 0.5);
  },
  /** After a miss, the right answer lights up with a soft chime. */
  reveal() {
    bell(784, 0, 0.09, 1.2);
    bell(1175, 0.08, 0.07, 1.2);
  },
  /** The tally board's number wheels, clattering round. */
  tally(clicks: number, seconds = 0.7) {
    const count = Math.min(18, Math.max(3, clicks));
    for (let i = 0; i < count; i++) {
      const at = (i / count) * seconds * (0.6 + 0.4 * (i / count));
      burst(at, 0.012, 0.11, 3800 + (i % 3) * 500, 2);
      tone(2200, { at, duration: 0.015, type: "square", gain: 0.02, cutoff: 4000 });
    }
  },
  /** A latched key lets go and springs back up. */
  keyUp() {
    burst(0, 0.015, 0.12, 3000, 1.2);
    tone(240, { duration: 0.04, type: "triangle", gain: 0.06 });
  },
  fanfare(tier: number) {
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
