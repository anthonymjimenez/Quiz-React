import { portfolio } from "../content/portfolio";
import { openingSponsor } from "../content/sponsor";

/**
 * The credits roll in the picture (scenes.ts). Here they are as text, for
 * screen readers, with the links.
 */
export function Credits() {
  return (
    <div className="controls">
      <h2 className="sr-only">Credits</h2>
      <p className="sr-only">
        Pimm’s Quiz. Written, designed and built by {portfolio.name}, {portfolio.role}. {portfolio.pitch} Featuring “Break Room” and “Code Room” on the soundtrack.
      </p>
      <ul className="sr-only">
        {portfolio.links.map((link) => (
          <li key={link.href}>
            <a href={link.href} target="_blank" rel="noreferrer">
              {link.label}
            </a>
          </li>
        ))}
        {openingSponsor.url && (
          <li>
            <a href={openingSponsor.url} target="_blank" rel="noreferrer">
              Play {openingSponsor.name.join(" ")} ({openingSponsor.tagline})
            </a>
          </li>
        )}
      </ul>
    </div>
  );
}
