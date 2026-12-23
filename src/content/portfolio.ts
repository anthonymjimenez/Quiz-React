/**
 * Everything the end credits say about you lives here.
 * Anything left empty simply doesn't appear.
 */
export const portfolio = {
  name: "Anthony Jimenez",
  role: "Developer & Designer",
  /** One line under your name on the final card. */
  pitch: "Everything you just watched is code: the walnut, the glass, the static and the sound.",
  /** The main call to action. Point this at your portfolio site once you have the URL. */
  primaryLink: { label: "See my work", href: "https://github.com/anthonymjimenez" },
  links: [
    { label: "GitHub", href: "https://github.com/anthonymjimenez" },
    // { label: "LinkedIn", href: "https://www.linkedin.com/in/..." },
    // { label: "Email", href: "mailto:you@example.com" },
  ],
  /** What the lava lamp says when you hover over it. It links to primaryLink. */
  lampNote: "Psst. Check out my other work",
  /** Optional: short project plugs, shown on the roll just before your final card. */
  projects: [
    // { name: "Project name", what: "One line on what it is.", href: "https://..." },
  ] as { name: string; what: string; href: string }[],
};
