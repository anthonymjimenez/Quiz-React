import { memo, useEffect, useRef, useState } from "react";
import { sfx } from "../audio/sfx";
import { portfolio } from "../content/portfolio";
import { prefersReducedMotion } from "./reducedMotion";

/** One split-flap digit: the old top half falls, revealing the new one behind it. */
function Flap({ value }: { value: string }) {
  const previous = useRef(value);
  const old = previous.current;
  useEffect(() => {
    previous.current = value;
  }, [value]);

  return (
    <span className="flap">
      <span className="flap__half flap__half--top">
        <span>{value}</span>
      </span>
      <span className="flap__half flap__half--bottom">
        <span>{old}</span>
      </span>
      {old !== value && (
        <span key={value} className="flap__falling">
          <span className="flap__half flap__half--top flap__half--fall-top">
            <span>{old}</span>
          </span>
          <span className="flap__half flap__half--bottom flap__half--fall-bottom">
            <span>{value}</span>
          </span>
        </span>
      )}
    </span>
  );
}

/** A late-60s flip alarm clock, telling the real time. */
export function AlarmClock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const hours = String(now.getHours() % 12 || 12).padStart(2, " ");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  const seconds = String(now.getSeconds()).padStart(2, "0");
  const afternoon = now.getHours() >= 12;

  return (
    <div className="alarm" role="img" aria-label={`An alarm clock reading ${now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`}>
      <div className="alarm__glow" />
      <div className="alarm__body">
        <span className="alarm__snooze" />
        <div className="alarm__window">
          <div className="alarm__group">
            <Flap value={hours.charAt(0).trim()} />
            <Flap value={hours.charAt(1)} />
          </div>
          <div className="alarm__group">
            <Flap value={minutes.charAt(0)} />
            <Flap value={minutes.charAt(1)} />
          </div>
          <div className="alarm__group alarm__group--small">
            <Flap value={seconds.charAt(0)} />
            <Flap value={seconds.charAt(1)} />
          </div>
        </div>
        <div className="alarm__plate">
          <span className={afternoon ? "" : "alarm__lit"}>AM</span>
          <span className={afternoon ? "alarm__lit" : ""}>PM</span>
          <span className="alarm__set">
            <i />
            Alarm
          </span>
        </div>
      </div>
      <span className="alarm__foot" />
      <span className="alarm__foot alarm__foot--right" />
    </div>
  );
}

const BLOBS = [
  { cx: 60, r: 17, travel: -132, seconds: 15, delay: -2 },
  { cx: 50, r: 12, travel: -148, seconds: 19, delay: -9 },
  { cx: 70, r: 14, travel: -108, seconds: 12, delay: -5 },
  { cx: 58, r: 9, travel: -158, seconds: 23, delay: -14 },
  { cx: 66, r: 8, travel: -96, seconds: 10, delay: -7 },
  { cx: 48, r: 7, travel: -126, seconds: 17, delay: -12 },
];

/**
 * A lava lamp. The wax merges for real: blurred circles with their alpha
 * sharpened back up, so they bulge together and pull apart. Hover to stir it.
 */
export const LavaLamp = memo(function LavaLamp() {
  const svg = useRef<SVGSVGElement>(null);

  const stir = (rate: number) => {
    if (prefersReducedMotion()) return;
    svg.current?.querySelectorAll(".lava__blob").forEach((blob) => blob.getAnimations().forEach((animation) => animation.updatePlaybackRate(rate)));
  };

  return (
    <a
      className="lava"
      href={portfolio.primaryLink.href}
      target="_blank"
      rel="noreferrer"
      onPointerEnter={() => {
        stir(3.2);
        sfx.bloop();
      }}
      onPointerLeave={() => stir(1)}
      onFocus={() => stir(3.2)}
      onBlur={() => stir(1)}
    >
      <span className="lava__glow" aria-hidden="true" />
      <span className="lava__note">
        {portfolio.lampNote} <span aria-hidden="true">→</span>
      </span>
      <svg ref={svg} className="lava__lamp" viewBox="0 0 120 360" aria-hidden="true">
        <defs>
          <linearGradient id="lava-liquid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#5b0f3f" />
            <stop offset=".55" stopColor="#a3163f" />
            <stop offset="1" stopColor="#f2531c" />
          </linearGradient>
          <linearGradient id="lava-wax" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ff8a2b" />
            <stop offset="1" stopColor="#ffd45a" />
          </linearGradient>
          <linearGradient id="lava-metal" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#17140f" />
            <stop offset=".22" stopColor="#6b5e48" />
            <stop offset=".42" stopColor="#c9b58c" />
            <stop offset=".62" stopColor="#5a4e3b" />
            <stop offset="1" stopColor="#100e0b" />
          </linearGradient>
          <linearGradient id="lava-glass" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#000" stopOpacity=".5" />
            <stop offset=".18" stopColor="#fff" stopOpacity=".26" />
            <stop offset=".3" stopColor="#fff" stopOpacity="0" />
            <stop offset=".8" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity=".55" />
          </linearGradient>
          <clipPath id="lava-bottle">
            <path d="M46 72h28l24 172c1 6-3 10-9 10H31c-6 0-10-4-9-10z" />
          </clipPath>
          <filter id="lava-goo" x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="blur" />
            <feColorMatrix in="blur" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" />
          </filter>
        </defs>

        <g clipPath="url(#lava-bottle)">
          <rect x="0" y="60" width="120" height="200" fill="url(#lava-liquid)" />
          <g filter="url(#lava-goo)" fill="url(#lava-wax)">
            <ellipse cx="60" cy="252" rx="42" ry="17" />
            <ellipse cx="60" cy="72" rx="20" ry="8" />
            {BLOBS.map((blob) => (
              <circle
                key={blob.seconds}
                className="lava__blob"
                cx={blob.cx}
                cy="236"
                r={blob.r}
                style={{ "--travel": `${blob.travel}px`, animationDuration: `${blob.seconds}s`, animationDelay: `${blob.delay}s` } as React.CSSProperties}
              />
            ))}
          </g>
          <rect x="0" y="60" width="120" height="200" fill="url(#lava-glass)" />
        </g>

        <path d="M46 72l5-30c1-5 4-8 9-8s8 3 9 8l5 30z" fill="url(#lava-metal)" />
        <path d="M44 70h32v4H44z" fill="#d8c8a4" opacity=".7" />
        <path d="M21 252c0-3 3-4 6-4h66c3 0 6 1 6 4l15 88c1 6-3 9-8 9H14c-5 0-9-3-8-9z" fill="url(#lava-metal)" />
        <path d="M21 250h78v5H21z" fill="#e9d8b0" opacity=".55" />
        <ellipse cx="60" cy="262" rx="34" ry="5" fill="#ffb35c" opacity=".4" />
        <path d="M6 342c20 5 88 5 108 0l1 3c0 4-3 6-8 6H13c-5 0-8-2-8-6z" fill="#000" opacity=".55" />
      </svg>
    </a>
  );
});
