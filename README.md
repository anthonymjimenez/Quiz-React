# Who Knew?!

A one-minute quiz show on a 1968 color television. Turn on the set, press Start, answer six
rapid-fire questions about who really invented things, and stay for the credits. It's a portfolio
piece: the end credits are the pitch.

Jump straight to them with `#credits` on the URL. Edit what they say in
`src/content/portfolio.ts`, and the questions in `src/game/episode.ts`.

## The details

- **A believable tube.** The picture warms up from a line of light, the colours swim as it
  degausses, and it collapses to a fading dot when switched off. There's grain, a drifting
  hum bar and chroma that never quite lines up with the picture.
- **Working picture controls.** Real Color and Tint knobs: turn Color to zero to watch the
  show in black and white.
- **A dial you can play with.** The show is on Channel 4. The others have snow, color bars
  and old ads, found through real canvas static and a vertical-hold roll. Start always finds the show.
- **It never stops.** Answers react instantly with a stamp, a rolling score and a set that
  responds, then the dial clicks to the next channel by itself. Stakes rise each round.
- **A living picture.** Every round has its own palette and moving op-art: rays turn, rings
  tunnel, stripes and checks scroll. It spins up when you're right and stalls when you're wrong.
- **Real switchgear.** The dial clicks between detents, and can be dragged, clicked or driven
  with arrow keys (the numbers are native radio buttons). The light on its cap stays still
  while the knob turns. No two screw slots on the plate line up.
- **An analog shot clock and a mechanical score counter.** An SVG panel meter whose needle
  sweeps into a red zone and snaps back each round, and number wheels that roll from nine to zero.
- **A signal that misbehaves.** A soft raster drawn for your screen's exact pixels, flicker and
  faint snow, and every few seconds a sync tear, a band of static or a ghost.
- **Commercials with a plot.** Each is a tiny animated story, with its own voice-over and sound
  cues: poor Walter's smile, the 7:59 alarm, the neighbors and the floor.
- **A room lit by the set.** The picture floods the panelling, pours across the walnut shelf and
  catches the edges of the props, jumping with every channel change. A flip alarm clock tells the
  real time, and a lava lamp has real merging wax. Hover over the lamp.
  The reflections in the glass shift slightly as you move.
- **A show, not a form.** You switch on a dark set and it warms up through snow. Then film
  leader, a color bumper, commercials for products that never existed, and rolling end credits.
- **A score written in code.** A swinging lounge combo (walking bass, ride, organ, vibes)
  synthesized live with the Web Audio API. It builds each round, shifts key, turns tense for the
  grand prize, and plays through a simulated TV speaker along with every sound effect.
- **Runs on what you've got.** Everything animates on the GPU. The set watches its own frame
  rate and quietly sheds expensive effects on slow devices. It fits phones in either orientation.
- **A state machine at the core.** One reducer owns the game, so impossible states,
  like answers leaking between quizzes, can't be represented.
- **Accessible.** Native form controls, full keyboard play (keys 1–4), managed focus,
  screen-reader announcements, reduced-motion support and an optional shot clock.
- **Respects your time.** About a minute from start to finish, the intro can be skipped, Enter works throughout,
  and there's a button and a direct link straight to the credits. No network requests at all.

## Stack

React 19, TypeScript, Vite and Vitest. There are no UI or animation libraries, and no
images: the wood, metal, glass and static are all CSS, SVG and canvas.

## Running it

```bash
npm install
npm run dev        # local dev server
npm test           # game logic and API tests
npm run build      # typecheck and production build, output in dist/
```

## Layout

```
src/content/  what the credits say about you
src/game/     the episode, state machine and scoring (no UI)
src/audio/    synthesized sound effects
src/tv/       the set and the room: tube, dial, meter, counter, static, props
src/screens/  what's on the air: ident, leader, quiz, sponsors, finale, credits
src/styles/   design tokens, room, cabinet, tube and picture
```

Produced by [Anthony Jimenez](https://github.com/anthonymjimenez).
