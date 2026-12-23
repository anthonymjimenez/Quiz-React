import { useEffect, useRef } from "react";
import { portfolio } from "../content/portfolio";
import { prefersReducedMotion } from "../tv/reducedMotion";
import { Ground } from "./Ground";
import { lookStyle } from "./TitleCard";
import { titleLook } from "../game/episode";

const SCROLL_PX_PER_SECOND = 92;

const ROLL: [role: string, who: string][] = [
  ["Starring", "You"],
  ["Written, designed & built by", portfolio.name],
  ["Set, wood & glass", "CSS and SVG"],
  ["Snow", "Canvas"],
  ["Lava", "An SVG filter"],
  ["Sound", "The Web Audio API"],
  ["Typefaces", "Fraunces and Jost"],
  ["Image files used", "None"],
  ["Audio files used", "None"],
  ["Kwik-Brite appears courtesy of", "Nobody. It isn’t real."],
];

/**
 * Real rolling credits. They scroll themselves until you touch them, then the
 * scroll is yours, and they finish on the contact card.
 */
export function Credits() {
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    // Arrow keys and screen readers start here, with the credits.
    element.focus({ preventScroll: true });
    if (prefersReducedMotion()) return;

    let frame = 0;
    let last = performance.now();
    let position = 0;
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const tick = (now: number) => {
      position += ((now - last) / 1000) * SCROLL_PX_PER_SECOND;
      last = now;
      element.scrollTop = position;
      if (position >= element.scrollHeight - element.clientHeight) {
        stop();
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    const events = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    events.forEach((name) => element.addEventListener(name, stop, { passive: true }));
    return () => {
      stop();
      events.forEach((name) => element.removeEventListener(name, stop));
    };
  }, []);

  return (
    <div ref={scroller} className="picture__scroll roll" tabIndex={0} aria-label="End credits">
      <div className="roll__lead" aria-hidden="true" />
      <p className="roll__title">Who Knew?!</p>
      <dl className="roll__list">
        {ROLL.map(([role, who]) => (
          <div key={role}>
            <dt>{role}</dt>
            <dd>{who}</dd>
          </div>
        ))}
      </dl>

      {portfolio.projects.length > 0 && (
        <section className="roll__projects">
          <h3>Also by {portfolio.name}</h3>
          {portfolio.projects.map((project) => (
            <a key={project.href} href={project.href} target="_blank" rel="noreferrer">
              <strong>{project.name}</strong>
              <span>{project.what}</span>
            </a>
          ))}
        </section>
      )}

      <section className="roll__card" aria-labelledby="credits-name" style={lookStyle(titleLook)} data-pattern="rays">
        <Ground />
        <div className="roll__plate">
          <p className="roll__kicker">This show was built by</p>
          <h2 id="credits-name" className="roll__name">
            {portfolio.name}
          </h2>
          <p className="roll__role">{portfolio.role}</p>
          <p className="roll__pitch">{portfolio.pitch}</p>
        </div>
        <p className="roll__links">
          <a className="roll__primary" href={portfolio.primaryLink.href} target="_blank" rel="noreferrer">
            {portfolio.primaryLink.label} →
          </a>
          {portfolio.links
            .filter((link) => link.href !== portfolio.primaryLink.href)
            .map((link) => (
              <a key={link.href} href={link.href} target="_blank" rel="noreferrer">
                {link.label}
              </a>
            ))}
        </p>
      </section>
    </div>
  );
}
