import { useEffect, useRef, useState } from "react";
import { sfx } from "../audio/sfx";
import { sponsors } from "../game/episode";
import { prefersReducedMotion } from "../tv/reducedMotion";
import { onFocusedControl } from "./QuestionScreen";

/** Each commercial is a tiny story: the problem, the product, the payoff. */
const BEAT_MS = [1500, 1500, 2300];
const FILM_MS = BEAT_MS.reduce((total, ms) => total + ms, 0);

const VOICEOVER: Record<string, [string, string]> = {
  kwik: ["Poor Walter. Nobody trusted that smile.", "Then he tried new Kwik-Brite."],
  dandy: ["7:59, and no time for breakfast?", "Just pour, and add milk."],
  glo: ["Scuffed. Dull. What will the neighbors think?", "One pass with Glo-Maid…"],
};

function Walter({ mood }: { mood: "sad" | "scrub" | "grin" }) {
  return (
    <g className={`walter walter--${mood}`}>
      <path d="M130 300c2-52 30-70 70-70s68 18 70 70z" fill="#23242c" />
      <path d="M182 230l18 18 18-18-2-26h-32z" fill="#f3e6cc" />
      <path d="M176 226l24 17 24-17v24l-24-8-24 8z" fill="#d8301c" />
      <path d="M146 92c0-34 24-52 54-52 28 0 52 20 52 54l-4 58c-3 26-24 42-48 42-26 0-46-18-50-44z" fill="#f0b98a" />
      <path d="M138 112c-8-50 24-82 64-82 32 0 58 20 54 54l-12 16c0-18-4-30-12-36-26 12-60 12-78 4-8 12-12 28-12 46z" fill="#2a1a12" />
      <g fill="#fff9ea" stroke="#14120f" strokeWidth="5">
        <rect x="156" y="100" width="34" height="26" rx="6" />
        <rect x="208" y="100" width="34" height="26" rx="6" />
      </g>
      <path d="M190 110h18" stroke="#14120f" strokeWidth="5" />
      <g fill="#14120f">
        <circle cx={mood === "sad" ? 173 : 175} cy={mood === "sad" ? 118 : 113} r="5" />
        <circle cx={mood === "sad" ? 225 : 227} cy={mood === "sad" ? 118 : 113} r="5" />
      </g>
      <g stroke="#2a1a12" strokeWidth="6" strokeLinecap="round">
        <path d={mood === "sad" ? "M156 88l30 8M242 88l-30 8" : "M158 92l28-6M240 92l-28-6"} />
      </g>
      {mood === "sad" && (
        <g>
          {/* A grimace, showing all of the problem. */}
          <path d="M160 178c8-24 72-24 80 0-24-8-56-8-80 0z" fill="#4c1b10" />
          <path d="M172 170l8-7 3 10zM186 160l11-2v13l-10 1zM201 158l11 2-1 12-10-1zM216 162l9 7-10 3z" fill="#c2b34f" />
        </g>
      )}
      {mood !== "sad" && (
        <g>
          <path d="M158 146c22 8 62 8 84 0-2 26-20 38-42 38s-40-12-42-38z" fill="#7a2a17" />
          <path d={`M162 149c20 6 56 6 76 0l-3 14c-20 5-50 5-70 0z`} fill={mood === "grin" ? "#fff" : "#e7e2c4"} />
          <path d="M180 152v13M200 153v13M220 152v13" stroke="#c9c4a8" strokeWidth="1.500" />
        </g>
      )}
    </g>
  );
}

function Sparkle({ x, y, size, delay = 0 }: { x: number; y: number; size: number; delay?: number }) {
  return (
    <path
      className="ad__sparkle"
      style={{ "--at": `${x}px ${y}px`, animationDelay: `${delay}s` } as React.CSSProperties}
      d={`M${x} ${y - size}l${size * 0.18} ${size * 0.82} ${size * 0.82} ${size * 0.18} -${size * 0.82} ${size * 0.18} -${size * 0.18} ${size * 0.82} -${size * 0.18} -${size * 0.82} -${size * 0.82} -${size * 0.18} ${size * 0.82} -${size * 0.18}z`}
      fill="#fff"
    />
  );
}

function KwikScene({ beat }: { beat: number }) {
  return (
    <svg className="ad__scene" viewBox="0 0 400 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      {beat === 0 && (
        <g>
          <path className="ad__cloud" d="M118 70c-4-24 28-34 38-14 8-22 46-20 50 4 20-10 44 6 32 26H128c-14 0-20-10-10-16z" fill="#55534a" />
          <g className="ad__rain" stroke="#55534a" strokeWidth="4" strokeLinecap="round">
            <path d="M140 96l-4 14M176 96l-4 14M212 96l-4 14M158 112l-4 14M196 112l-4 14" />
          </g>
          <g transform="translate(0 34)">
            <Walter mood="sad" />
          </g>
        </g>
      )}
      {beat === 1 && (
        <g>
          <g transform="translate(-50 20)">
            <Walter mood="scrub" />
          </g>
          <g className="ad__tin">
            <rect x="276" y="84" width="78" height="132" rx="10" fill="#d8301c" />
            <rect x="276" y="84" width="78" height="20" rx="8" fill="#e9e4d3" />
            <path d="M286 170l59-40v30l-59 40z" fill="#fff6dd" />
            <text x="315" y="156" textAnchor="middle" fontSize="15" fontWeight="900" fill="#d8301c" transform="rotate(-34 315 156)">KWIK</text>
          </g>
          <g className="ad__brush">
            <rect x="150" y="178" width="126" height="11" rx="5" fill="#1f4fbf" />
            <rect x="118" y="172" width="40" height="16" rx="3" fill="#fff" />
            <path d="M121 172v-9M128 172v-9M135 172v-9M142 172v-9M149 172v-9" stroke="#fff" strokeWidth="3" />
          </g>
          <g className="ad__foam" fill="#fff">
            <circle cx="112" cy="200" r="11" />
            <circle cx="164" cy="214" r="8" />
            <circle cx="92" cy="172" r="7" />
            <circle cx="186" cy="196" r="6" />
          </g>
        </g>
      )}
      {beat === 2 && (
        <g>
          <g className="ad__spin">
            {Array.from({ length: 12 }, (_, i) => (
              <path key={i} d="M200 96L170 -300H230z" fill="#ffc21f" transform={`rotate(${i * 30} 200 96)`} />
            ))}
          </g>
          <g className="ad__pop" transform="translate(0 -38)">
            <Walter mood="grin" />
          </g>
          <Sparkle x={246} y={120} size={30} />
          <Sparkle x={120} y={60} size={18} delay={0.25} />
          <Sparkle x={296} y={48} size={14} delay={0.45} />
        </g>
      )}
    </svg>
  );
}

function DandyScene({ beat }: { beat: number }) {
  return (
    <svg className="ad__scene" viewBox="0 0 400 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      {beat === 0 && (
        <g>
          <rect x="50" y="210" width="300" height="14" rx="3" fill="#4a4234" />
          <g className="ad__shake">
            <circle cx="200" cy="120" r="78" fill="#efe7d0" stroke="#3a342a" strokeWidth="9" />
            <circle cx="146" cy="46" r="22" fill="#3a342a" />
            <circle cx="254" cy="46" r="22" fill="#3a342a" />
            <path d="M200 120V70" stroke="#3a342a" strokeWidth="9" strokeLinecap="round" />
            <path d="M200 120l-7-38" stroke="#d8301c" strokeWidth="5" strokeLinecap="round" transform="rotate(-6 200 120)" />
            <path d="M200 120h-38" stroke="#3a342a" strokeWidth="9" strokeLinecap="round" transform="rotate(-20 200 120)" />
            <path d="M146 194l-14 18M254 194l14 18" stroke="#3a342a" strokeWidth="9" strokeLinecap="round" />
          </g>
          <g className="ad__ring" fill="none" stroke="#3a342a" strokeWidth="5" strokeLinecap="round">
            <path d="M94 34c-14 12-20 28-20 46M306 34c14 12 20 28 20 46M72 18c-20 18-30 40-30 66M328 18c20 18 30 40 30 66" />
          </g>
        </g>
      )}
      {beat === 1 && (
        <g>
          <rect x="0" y="214" width="400" height="90" fill="#f5e3b0" />
          <path d="M128 190h144c0 38-28 60-72 60s-72-22-72-60z" fill="#fff" stroke="#1f4fbf" strokeWidth="7" />
          <rect x="128" y="182" width="144" height="13" rx="6" fill="#ffb81c" />
          <g className="ad__box">
            <rect x="252" y="6" width="92" height="124" rx="6" fill="#e0206e" />
            <text x="298" y="58" textAnchor="middle" fontSize="21" fontWeight="900" fontStyle="italic" fill="#fff6dd">Dandy-O</text>
            <circle cx="298" cy="90" r="18" fill="#ffb81c" />
          </g>
          <g className="ad__flakes" fill="#e3a400">
            <rect x="212" y="90" width="12" height="7" rx="3" />
            <rect x="194" y="118" width="12" height="7" rx="3" />
            <rect x="218" y="146" width="12" height="7" rx="3" />
            <rect x="186" y="156" width="12" height="7" rx="3" />
            <rect x="202" y="172" width="12" height="7" rx="3" />
          </g>
          <g className="ad__bottle">
            <path d="M58 10h34v26l14 20v92H44V56l14-20z" fill="#fff" stroke="#1f4fbf" strokeWidth="6" />
            <path d="M46 92h58v54H46z" fill="#d8f3f7" />
          </g>
          <path className="ad__pour" d="M108 128c28 6 52 24 62 54" fill="none" stroke="#fff" strokeWidth="10" strokeLinecap="round" />
        </g>
      )}
      {beat === 2 && (
        <g>
          <circle className="ad__sun" cx="200" cy="176" r="112" fill="#ffb81c" />
          <rect x="-200" y="176" width="800" height="200" fill="#f5e3b0" />
          <g className="ad__runner">
            <circle cx="200" cy="92" r="24" fill="#f0b98a" />
            <path d="M180 86c0-20 36-22 42-2-14-6-28-6-42 2z" fill="#2a1a12" />
            <path d="M178 120h44l8 58h-58z" fill="#1f4fbf" />
            <path d="M176 174l-26 32M220 174l22 34" stroke="#23242c" strokeWidth="13" strokeLinecap="round" />
            <path d="M222 124l38 16M180 124l-34 10" stroke="#1f4fbf" strokeWidth="11" strokeLinecap="round" />
            <rect x="252" y="134" width="36" height="26" rx="4" fill="#6d4119" />
          </g>
          <g className="ad__speedlines" stroke="#17100a" strokeWidth="5" strokeLinecap="round">
            <path d="M92 102h46M72 134h58M96 166h38" />
          </g>
        </g>
      )}
    </svg>
  );
}

function GloScene({ beat }: { beat: number }) {
  const tiles = (
    <g>
      {Array.from({ length: 5 }, (_, row) =>
        Array.from({ length: 9 }, (_, column) => (
          <path
            key={`${row}-${column}`}
            d={`M${-120 + column * 80 + (row - 2) * (column - 4) * -7} ${116 + row * 38}h80l${(column - 4) * -7 + 6} 38h-80z`}
            fill={(row + column) % 2 ? "currentColor" : "none"}
          />
        )),
      )}
    </g>
  );
  return (
    <svg className="ad__scene" viewBox="0 0 400 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      {beat === 0 && (
        <g>
          <rect x="-200" y="116" width="800" height="200" fill="#8f887c" />
          <g color="#6f695f">{tiles}</g>
          <g fill="#3c362c" opacity="0.82">
            <ellipse cx="140" cy="214" rx="16" ry="7" transform="rotate(-14 140 214)" />
            <ellipse cx="196" cy="180" rx="15" ry="6" transform="rotate(-14 196 180)" />
            <ellipse cx="250" cy="216" rx="16" ry="7" transform="rotate(-14 250 216)" />
            <ellipse cx="300" cy="172" rx="14" ry="6" transform="rotate(-14 300 172)" />
            <path d="M66 246c30-10 52-8 86 4-36 2-60 4-86-4zM240 262c28-8 48-6 74 2-26 4-50 4-74-2z" />
          </g>
          <g className="ad__neighbors" fill="#3c362c">
            <circle cx="170" cy="78" r="20" />
            <path d="M142 116c0-22 12-32 28-32s28 10 28 32z" />
            <circle cx="232" cy="70" r="22" />
            <path d="M202 116c0-26 14-36 30-36s30 10 30 36z" />
            <path d="M164 74l12 2M224 68l14 2" stroke="#8f887c" strokeWidth="3" />
          </g>
        </g>
      )}
      {beat === 1 && (
        <g>
          <rect x="-200" y="116" width="800" height="200" fill="#8f887c" />
          <g color="#6f695f">{tiles}</g>
          <g className="ad__wiped">
            <rect x="-200" y="116" width="800" height="200" fill="#fff6dd" />
            <g color="#00a39b">{tiles}</g>
          </g>
          <g className="ad__mop">
            <rect x="186" y="-6" width="12" height="210" rx="6" fill="#6d4119" transform="rotate(14 192 200)" />
            <path d="M146 196h86l18 48H128z" fill="#fff6dd" stroke="#17100a" strokeWidth="4" />
            <path d="M152 206l-8 34M176 206l-4 36M202 206l4 36M226 206l10 34" stroke="#17100a" strokeWidth="3" />
          </g>
        </g>
      )}
      {beat === 2 && (
        <g>
          <rect x="-200" y="116" width="800" height="200" fill="#fff6dd" />
          <g color="#00a39b">{tiles}</g>
          <path className="ad__gleam" d="M60 116h60L40 316h-60zM146 116h24l-80 200h-24z" fill="#fff" opacity="0.8" />
          {/* The neighbors are back, and now they're impressed. */}
          <g className="ad__applause">
            <circle cx="150" cy="70" r="20" fill="#f0b98a" />
            <path d="M122 116c0-24 12-32 28-32s28 8 28 32z" fill="#ffd23a" />
            <path d="M138 70a12 10 0 0 0 24 0z" fill="#7a2a17" />
            <circle cx="250" cy="64" r="22" fill="#c98d5e" />
            <path d="M220 116c0-28 14-36 30-36s30 8 30 36z" fill="#1fb6c9" />
            <path d="M237 66a13 11 0 0 0 26 0z" fill="#5c1e0c" />
          </g>
          <Sparkle x={112} y={176} size={30} />
          <Sparkle x={300} y={150} size={24} delay={0.3} />
          <Sparkle x={220} y={250} size={18} delay={0.55} />
        </g>
      )}
    </svg>
  );
}

/** A commercial, on film. Ad channels just run theirs on a loop. */
export function AdFilm({ index, loop = false }: { index: number; loop?: boolean }) {
  const sponsor = sponsors[index % sponsors.length];
  const [beat, setBeat] = useState(() => (prefersReducedMotion() ? 2 : 0));
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    setBeat(0);
    sfx.ad(index, 0);
    const timers = [
      window.setTimeout(() => {
        setBeat(1);
        sfx.ad(index, 1);
      }, BEAT_MS[0]),
      window.setTimeout(
        () => {
          setBeat(2);
          sfx.ad(index, 2);
        },
        (BEAT_MS[0] ?? 0) + (BEAT_MS[1] ?? 0),
      ),
    ];
    if (loop) timers.push(window.setTimeout(() => setRun((current) => current + 1), FILM_MS + 900));
    return () => timers.forEach(clearTimeout);
  }, [index, loop, run]);

  if (!sponsor) return null;
  const voiceover = VOICEOVER[sponsor.id];

  return (
    <div className="ad" data-ad={sponsor.id} data-beat={beat} role="status">
      <div className="ad__art" aria-hidden="true" />
      {sponsor.id === "kwik" && <KwikScene key={`scene-${beat}`} beat={beat} />}
      {sponsor.id === "dandy" && <DandyScene key={`scene-${beat}`} beat={beat} />}
      {sponsor.id === "glo" && <GloScene key={`scene-${beat}`} beat={beat} />}

      {beat < 2 ? (
        <p key={`line-${beat}`} className="ad__voiceover">
          {voiceover?.[beat]}
        </p>
      ) : (
        <div className="ad__endcard">
          <div className="ad__plate">
            <p className="ad__brand">{sponsor.brand}</p>
            <p className="ad__what">{sponsor.what}</p>
          </div>
          <p className="ad__line">“{sponsor.line}”</p>
          <p className="ad__price">{sponsor.price}</p>
        </div>
      )}
      <div className="ad__film" aria-hidden="true" />
    </div>
  );
}

/** A short break. The clock stops, and a click or Enter gets you straight back. */
export function CommercialBreak({ index, paused, onDone }: { index: number; paused: boolean; onDone: () => void }) {
  const done = useRef(onDone);
  done.current = onDone;

  // With the set off, the commercial waits, and starts over when it comes back on.
  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(() => done.current(), FILM_MS);
    const onKey = (event: KeyboardEvent) => {
      if (!event.repeat && (event.key === "Enter" || event.key === " ") && !onFocusedControl(event)) {
        event.preventDefault();
        done.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [index, paused]);

  return (
    <div className="ad-break" onClick={onDone}>
      {!paused && <AdFilm index={index} />}
      <p className="ad-break__back" aria-hidden="true">
        We’ll be right back
      </p>
    </div>
  );
}
