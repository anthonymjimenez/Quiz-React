import { afterEach, beforeEach, expect, it, vi } from "vitest";

const speaker = vi.hoisted(() => ({
  play: vi.fn(), stop: vi.fn(), ramp: vi.fn(), decode: vi.fn(), enabled: true,
  listen: () => {},
}));
vi.mock("./sfx", () => ({
  soundStore: { subscribe: (cb: () => void) => { speaker.listen = cb; } },
  audioOutput: () => speaker.enabled ? {
    ctx: {
      currentTime: 5,
      decodeAudioData: speaker.decode,
      createBufferSource: () => ({ start: speaker.play, stop: speaker.stop, connect: () => ({ connect: vi.fn() }) }),
      createGain: () => ({ context: { currentTime: 5 }, gain: { setTargetAtTime: speaker.ramp } }),
    },
  } : null,
}));

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  speaker.enabled = true;
  speaker.decode.mockResolvedValue({ duration: 38.4 });
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) })));
});
afterEach(() => vi.unstubAllGlobals());

it("keeps the recording running across rounds and resumes the break without refetching", async () => {
  const { music } = await import("./music");
  music.set("title");
  await vi.waitFor(() => expect(speaker.play).toHaveBeenCalledTimes(1));
  music.set("quiz");
  await vi.waitFor(() => expect(speaker.play).toHaveBeenCalledTimes(2));
  music.set("final");
  music.set("ad");
  await vi.waitFor(() => expect(speaker.play).toHaveBeenCalledTimes(3));
  expect(fetch).toHaveBeenNthCalledWith(1, "/audio/break-room.mp3");
  expect(fetch).toHaveBeenNthCalledWith(2, "/audio/code-room.mp3");
  expect(fetch).toHaveBeenCalledTimes(2);
  music.set(null);
  expect(speaker.stop).toHaveBeenCalledTimes(3);
});

it("defers loading until unlocked, ducks for the countdown and obeys mute", async () => {
  const { music } = await import("./music");
  speaker.enabled = false;
  music.set("quiz");
  expect(fetch).not.toHaveBeenCalled();
  speaker.enabled = true;
  speaker.listen();
  await vi.waitFor(() => expect(speaker.play).toHaveBeenCalledOnce());
  music.pressure(1);
  expect(speaker.ramp.mock.calls[1]?.[0]).toBeLessThan(speaker.ramp.mock.calls[0]?.[0]);
  speaker.enabled = false;
  speaker.listen();
  expect(speaker.stop).toHaveBeenCalledOnce();
});

it("ignores a late ad download when the show has been switched off", async () => {
  const { music } = await import("./music");
  music.set("ad");
  music.set(null);
  await vi.waitFor(() => expect(speaker.decode).toHaveBeenCalledOnce());
  expect(speaker.play).not.toHaveBeenCalled();
});
