// Channel 4 owns one clock. Frames, sound cues and callbacks all stop together.
// The receiver and the other stations deliberately keep wall time.
type Event = { due: number; run: () => void; handle?: ReturnType<typeof setTimeout> };

export class Timeline {
  private pausedAt: number | null = null;
  private elapsedPause = 0;
  private events = new Set<Event>();

  now = () => (this.pausedAt ?? performance.now()) - this.elapsedPause;

  private arm(event: Event) {
    if (this.pausedAt !== null) return;
    event.handle = setTimeout(() => {
      if (this.events.delete(event)) event.run();
    }, Math.max(0, event.due - this.now()));
  }

  after = (run: () => void, delay: number) => {
    const event: Event = { run, due: this.now() + delay };
    this.events.add(event);
    this.arm(event);
    return () => {
      clearTimeout(event.handle);
      this.events.delete(event);
    };
  };

  pause(value: boolean) {
    if (value && this.pausedAt === null) {
      this.pausedAt = performance.now();
      for (const event of this.events) clearTimeout(event.handle);
    } else if (!value && this.pausedAt !== null) {
      this.elapsedPause += performance.now() - this.pausedAt;
      this.pausedAt = null;
      for (const event of this.events) this.arm(event);
    }
  }
}

export const showClock = new Timeline();
