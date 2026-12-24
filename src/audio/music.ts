import { audioOutput, soundStore } from "./sfx";

export type Cue = "title" | "ad" | "quiz" | "final" | "outro";
type Track = "break-room" | "code-room";
type Voice = { startedAt: number; track: Track; source: AudioBufferSourceNode; bus: GainNode };

const buffers = new Map<Track, Promise<AudioBuffer>>();
function load(ctx: AudioContext, track: Track) {
  const cached = buffers.get(track);
  if (cached) return cached;
  const request = fetch(`/audio/${track}.mp3`).then(async (response) => {
    if (!response.ok) throw new Error(response.statusText);
    return ctx.decodeAudioData(await response.arrayBuffer());
  });
  buffers.set(track, request);
  return request;
}

let cue: Cue | null = null;
let live: Voice | undefined;
let revision = 0;
let pressure = 0;
let attenuation = 1;
let release: ReturnType<typeof setTimeout> | undefined;
const positions = new Map<Track, number>();

function level() {
  const base = cue === "quiz" || cue === "final" ? 0.46 : 0.58;
  return base * (1 - 0.45 * pressure) * attenuation;
}

function mix() {
  if (live) live.bus.gain.setTargetAtTime(level(), live.bus.context.currentTime, 0.055);
}

function fadeOut() {
  if (!live) return;
  const { startedAt, track, source, bus } = live;
  const now = bus.context.currentTime;
  positions.set(track, (now - startedAt) % source.buffer!.duration);
  bus.gain.setTargetAtTime(0, now, cue ? 0.09 : 0.018);
  source.stop(now + (cue ? 0.55 : 0.12));
  source.onended = () => bus.disconnect();
  live = undefined;
}

// A late download can never bring back a channel the viewer has left.
async function sync() {
  const version = ++revision;
  const track = cue === "quiz" || cue === "final" ? "code-room" : "break-room";
  const output = cue && audioOutput();
  if (!output) return fadeOut();
  if (live?.track === track) return mix();
  const { ctx, out } = output;
  let buffer: AudioBuffer;
  try {
    buffer = await load(ctx, track);
  } catch {
    buffers.delete(track);
    if (revision === version) fadeOut();
    return; // A missing recording must never block play.
  }
  if (revision !== version) return;
  fadeOut();
  const source = ctx.createBufferSource();
  const bus = ctx.createGain();
  source.buffer = buffer;
  source.loop = true;
  source.connect(bus).connect(out);
  const now = ctx.currentTime;
  const offset = positions.get(track) ?? 0;
  bus.gain.value = 0;
  bus.gain.setTargetAtTime(level(), now, 0.11);
  source.start(now, offset);
  live = { track, source, bus, startedAt: now - offset };
}

soundStore.subscribe(sync);

function duck(amount: number, seconds: number) {
  clearTimeout(release);
  attenuation = amount;
  mix();
  release = setTimeout(() => {
    attenuation = 1;
    mix();
  }, seconds * 1000);
}

export const music = {
  set(next: Cue | null) {
    cue = next;
    clearTimeout(release);
    pressure = 0;
    attenuation = 1;
    void sync();
  },
  pressure(value: number) {
    pressure = value;
    mix();
  },
  lockIn: () => duck(0.24, 0.85),
  verdict: (correct: boolean) => duck(correct ? 0.64 : 0.38, 1.15),
};
