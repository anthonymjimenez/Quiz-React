import { afterEach, expect, it, vi } from "vitest";
import { Timeline } from "./timeline";

afterEach(() => vi.useRealTimers());
it("freezes the picture and every deadline, including cues added while away", () => {
  vi.useFakeTimers();
  const clock = new Timeline();
  const events: number[] = [];
  clock.after(() => events.push(2), 2000);
  vi.advanceTimersByTime(650);
  clock.pause(true);
  const held = clock.now();
  vi.advanceTimersByTime(25000);
  clock.after(() => events.push(1), 100);
  clock.pause(true);
  vi.advanceTimersByTime(10000);
  expect(clock.now()).toBe(held);
  expect(events).toEqual([]);
  clock.pause(false);
  vi.advanceTimersByTime(1349);
  expect(events).toEqual([1]);
  vi.advanceTimersByTime(1);
  expect(events).toEqual([1, 2]);
});
it("cancels skipped callbacks even while repeatedly channel surfing", () => {
  vi.useFakeTimers();
  const clock = new Timeline();
  const stale = vi.fn(), current = vi.fn();
  const cancel = clock.after(stale, 100);
  clock.after(current, 100);
  for (let i = 0; i < 5; i++) {
    vi.advanceTimersByTime(19);
    clock.pause(true);
    cancel();
    vi.advanceTimersByTime(60000);
    clock.pause(false);
  }
  expect(current).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1000);
  expect(current).toHaveBeenCalledOnce();
  expect(stale).not.toHaveBeenCalled();
});
