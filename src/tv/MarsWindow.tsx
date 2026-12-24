import { memo, useEffect, useRef, useState } from "react";
import { sfx } from "../audio/sfx";

/**
 * The habitat's panoramic window, behind the set: the colony's launch field at night.
 * Ridges going back in the dust, Phobos and Deimos, Earth a pale blue dot low in the
 * east; the neighbours' greenhouse glowing green; the rover out on its rounds. It is
 * a little interactive: the comms dish on the left turns to follow your pointer, and
 * the supply rocket on its pad will launch if you click it (another is rolled out
 * once it's gone). With a graphics card the view moves; without one, it holds still
 * except for the things you do yourself (see room.css).
 */

const STARS = Array.from({ length: 70 }, (_, i) => {
  const r = (n: number) => {
    const x = Math.sin(n * 127.1 + i * 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  return { x: r(1) * 1000, y: r(2) * 210, size: r(3) > 0.85 ? 1.7 : 0.9, twinkle: r(4) > 0.55, delay: r(5) * 4 };
});

type Launch = "ready" | "launching" | "away" | "rolling-out";
const LAUNCH_MS = 4200;
const AWAY_MS = 5000;
const ROLL_OUT_MS = 1400;

/** The comms dish, turning to follow the pointer about the room. */
function useDishAim(head: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const element = head.current;
    if (!element) return;
    let frame = 0;
    let x = 0;
    let y = 0;
    const aim = () => {
      frame = 0;
      const box = element.getBoundingClientRect();
      if (box.width === 0) return;
      const px = box.left + box.width / 2;
      const py = box.bottom;
      const angle = (Math.atan2(x - px, py - y) * 180) / Math.PI;
      element.style.setProperty("--aim", `${Math.max(-70, Math.min(70, angle)).toFixed(1)}deg`);
    };
    const move = (event: PointerEvent) => {
      x = event.clientX;
      y = event.clientY;
      if (!frame) frame = requestAnimationFrame(aim);
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [head]);
}

export const MarsWindow = memo(function MarsWindow() {
  const head = useRef<HTMLDivElement>(null);
  const [launch, setLaunch] = useState<Launch>("ready");
  useDishAim(head);

  useEffect(() => {
    if (launch === "ready") return;
    const next: Record<Exclude<Launch, "ready">, [Launch, number]> = {
      launching: ["away", LAUNCH_MS],
      away: ["rolling-out", AWAY_MS],
      "rolling-out": ["ready", ROLL_OUT_MS],
    };
    const [state, ms] = next[launch];
    const timer = setTimeout(() => setLaunch(state), ms);
    return () => clearTimeout(timer);
  }, [launch]);

  const fire = () => {
    if (launch !== "ready") return;
    sfx.rocket();
    setLaunch("launching");
  };

  return (
    <div className="panorama">
      <div className="panorama__view" aria-hidden="true">
        <svg className="panorama__life" viewBox="0 0 1000 400" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="pn-ground" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#5a2a22" />
              <stop offset="1" stopColor="#1a0a08" />
            </linearGradient>
            <linearGradient id="pn-dust" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#e88a70" stopOpacity="0" />
              <stop offset="0.6" stopColor="#e88a70" stopOpacity="0.3" />
              <stop offset="1" stopColor="#e88a70" stopOpacity="0" />
            </linearGradient>
            <radialGradient id="pn-dome" cx="0.4" cy="0.7" r="0.8">
              <stop offset="0" stopColor="#eaffd0" />
              <stop offset="0.55" stopColor="#7adc86" />
              <stop offset="1" stopColor="#2a6a3a" />
            </radialGradient>
            <radialGradient id="pn-glow">
              <stop offset="0" stopColor="#9aff9a" stopOpacity="0.45" />
              <stop offset="1" stopColor="#9aff9a" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="pn-moon" cx="0.35" cy="0.65" r="0.8">
              <stop offset="0" stopColor="#e0d4c6" />
              <stop offset="0.6" stopColor="#8a7c74" />
              <stop offset="1" stopColor="#3a3040" />
            </radialGradient>
          </defs>
          {STARS.map((star, i) => (
            <circle
              key={i}
              className={star.twinkle ? "mars__star mars__star--twinkle" : "mars__star"}
              cx={star.x}
              cy={star.y}
              r={star.size}
              style={{ animationDelay: `${star.delay}s` }}
            />
          ))}
          {/* Earth, the pale blue dot; Phobos, lumpy and close; Deimos, a speck. */}
          <circle cx="958" cy="46" r="8" fill="#8ac0ff" opacity="0.22" />
          <circle cx="958" cy="46" r="2.6" fill="#bfe0ff" />
          <ellipse cx="236" cy="34" rx="8" ry="6" fill="url(#pn-moon)" transform="rotate(-20 236 34)" />
          <circle cx="690" cy="22" r="2.2" fill="#c8bcb0" />
          <line className="mars__meteor" x1="0" y1="0" x2="-70" y2="22" />
          {/* The ridges, far ones pale with dust, then the plain. */}
          <rect x="0" y="200" width="1000" height="100" fill="url(#pn-dust)" />
          <path d="M0 262 L60 240 L120 252 L200 226 L290 250 L380 236 L470 258 L560 232 L650 250 L740 224 L830 248 L910 232 L1000 250 V400 H0 Z" fill="#7a4452" />
          {/* The neighbours' greenhouse on the far ridge, lit from inside. */}
          <g transform="translate(316 40) scale(0.7)">
            <circle cx="884" cy="318" r="46" fill="url(#pn-glow)" />
            <path d="M856 326 a24 22 0 0 1 48 0 Z" fill="url(#pn-dome)" />
            <path d="M866 326 a14 21 0 0 1 28 0 M880 304 V326" stroke="#2a5a34" strokeOpacity="0.5" fill="none" />
            <rect x="903" y="321" width="10" height="4" fill="#6a4a44" />
            <path d="M912 326 a13 12 0 0 1 26 0 Z" fill="url(#pn-dome)" opacity="0.85" />
            <circle className="mars__beacon" cx="880" cy="301" r="2" fill="#ff5a3a" />
          </g>
          <path d="M0 286 L70 268 L150 282 L240 262 L330 280 L430 270 L540 286 L640 266 L730 282 L820 268 L900 284 L1000 270 V400 H0 Z" fill="#4a2430" />
          <path d="M0 302 Q250 292 500 300 T1000 298 V400 H0 Z" fill="url(#pn-ground)" />
          {/* Rocks on the plain. */}
          <path d="M20 352 q8 -7 18 0 Z M150 372 q10 -9 22 0 Z M108 330 q5 -4 10 0 Z" fill="#2a120e" />
          <g className="mars__rover">
            <image href="/mars/rover-2.png" x="-22" y="-34" width="44" height="44" />
          </g>
        </svg>

        {/* The comms dish: a tripod mast, and a head that turns to follow you. */}
        <div className="panorama__dish">
          <svg className="panorama__mast" viewBox="0 0 40 50">
            <path d="M20 8 L8 50 M20 8 L32 50 M20 8 V50 M12 36 H28" stroke="#2a1614" strokeWidth="2.4" fill="none" />
          </svg>
          <div className="panorama__dish-head" ref={head}>
            <svg viewBox="0 0 40 40">
              <path d="M4 22 Q20 36 36 22 Z" fill="#d8ccc4" stroke="#4a3432" strokeWidth="1.2" />
              <path d="M4 22 Q20 30 36 22" fill="none" stroke="#fffaf4" strokeOpacity="0.6" strokeWidth="1" />
              <path d="M20 28 V6" stroke="#4a3432" strokeWidth="1.6" />
              <circle className="mars__beacon mars__beacon--dish" cx="20" cy="5" r="2.2" fill="#ff5a3a" />
            </svg>
          </div>
        </div>
      </div>

      {/* The supply rocket on its pad. Click to launch. */}
      <button
        type="button"
        className={`panorama__rocket panorama__rocket--${launch}`}
        onClick={fire}
        disabled={launch !== "ready"}
        aria-label={launch === "ready" ? "Launch the supply rocket" : "The supply rocket is away"}
      >
        <svg className="panorama__pad" viewBox="0 0 60 110" aria-hidden="true">
          <path d="M10 110 V30 M10 40 H20 M10 60 H20 M10 80 H20 M4 110 L10 96 L16 110" stroke="#2a1614" strokeWidth="2" fill="none" />
          <circle className="mars__beacon" cx="10" cy="28" r="2" fill="#ff5a3a" />
          <rect x="14" y="104" width="42" height="6" rx="2" fill="#3a2624" />
          <rect x="14" y="104" width="42" height="1.4" fill="#b08a80" />
        </svg>
        <span className="panorama__smoke" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
        <svg className="panorama__ship" viewBox="0 0 30 100" aria-hidden="true">
          <defs>
            <linearGradient id="pn-hull" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#6a5a58" />
              <stop offset="0.35" stopColor="#fffaf4" />
              <stop offset="0.6" stopColor="#d8ccc4" />
              <stop offset="1" stopColor="#5a4644" />
            </linearGradient>
            <linearGradient id="pn-flame" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fffbe0" />
              <stop offset="0.4" stopColor="#ffb347" />
              <stop offset="1" stopColor="#ff5a1a" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path className="panorama__flame" d="M10 78 Q15 100 20 78 Z" fill="url(#pn-flame)" />
          <path d="M3 78 L9 62 V76 Z M27 78 L21 62 V76 Z" fill="#f26a1b" />
          <path d="M15 4 Q24 20 22 44 V76 H8 V44 Q6 20 15 4 Z" fill="url(#pn-hull)" />
          <rect x="8" y="52" width="14" height="5" fill="#f26a1b" />
          <circle cx="15" cy="34" r="3.4" fill="#2a3a4a" stroke="#8a7a74" strokeWidth="1" />
          <circle cx="14" cy="33" r="1" fill="#cfe6ff" />
        </svg>
      </button>

      {/* The frame: heavy, riveted, with mullions dividing the view. */}
      <div className="panorama__frame" aria-hidden="true" />
      <div className="panorama__mullion panorama__mullion--left" aria-hidden="true" />
      <div className="panorama__mullion panorama__mullion--right" aria-hidden="true" />
      <div className="panorama__glass" aria-hidden="true" />
    </div>
  );
});
