/**
 * The room's lights. With them off, the set is the only light in the room: the
 * wall and shelf fall dark, the clock shows only its digits, and the lava lamp
 * is switched off and stops simulating. It's the cheapest way to run the show,
 * and it looks good. The choice is remembered; a struggling machine dims them
 * itself (see quality.ts), without overriding a choice you've made.
 */
const STORAGE_KEY = "pimms-quiz:lights";
const listeners = new Set<() => void>();

function stored(): boolean | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === null ? null : value === "on";
  } catch {
    return null;
  }
}

let on = stored() ?? true;

function publish() {
  document.documentElement.dataset.lights = on ? "on" : "off";
  listeners.forEach((listener) => listener());
}

export const lights = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  get: () => on,
  /** The wall switch: remembered for next time. */
  toggle() {
    on = !on;
    try {
      localStorage.setItem(STORAGE_KEY, on ? "on" : "off");
    } catch {
      // Private browsing: it just won't be remembered.
    }
    publish();
  },
  /** The set asking for the lights down, to keep the picture smooth. A choice you've made stands. */
  dim() {
    if (stored() !== null || !on) return;
    on = false;
    publish();
  },
};

if (typeof document !== "undefined") document.documentElement.dataset.lights = on ? "on" : "off";
