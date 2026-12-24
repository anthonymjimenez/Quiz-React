# Pimm’s Quiz

[Play on Channel 4](https://yesnote.netlify.app/) · [Visit Ares Station](https://anthonymjimenez.github.io/which-code-is-better/#/arrival)

A four-question TV special from the crew of *The Last Dev Team on Mars*. Pick **Play quiz** to meet Pimm and Wick. Answer by tapping the picture or pressing 1–4. Turn the clock off before starting for an untimed round. The opening and commercial are skippable. The TV’s power switch pauses the quiz, and its sound switch remembers your preference.

## Explore the dial

Channel 4 holds your place through questions, reveals, the commercial and the credits. Pick another station at any time, then press **4** to resume. On phones the receiver uses preset keys below the picture in portrait and to the right in landscape. Replay skips the intro, swaps the question set and rotates sponsors.

| Station | Programme |
| --- | --- |
| 2 | Ares dust forecast |
| 4 | Pimm’s Quiz |
| 5 | Habitat security cameras |
| 7 / 11 / 13 | Trundle Rover, Toast-O-Matic and Percolux |
| 9 | Perfect AI’s private feed |
| U | The Last Dev Team on Mars trailer |

## Run locally

Use Node 24, as configured in `.nvmrc` and `netlify.toml`.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

Netlify serves `dist` at the site root. Open `/#credits` to preview the three credit cards. The last one stays on screen.

## Production notes

- Edit the opening pitch and game URL in `src/content/sponsor.ts`. The question bank, answer order, station dial and three fictional sponsors live in `src/game/episode.ts`.
- `src/broadcast` draws the studio, actors, films, and TV signal. The answer buttons use the same layout as the picture. Check both portrait and landscape when changing it.
- `src/audio/music.ts` plays **Break Room** during the title, sponsor segments, finale and credits. **Code Room** carries the questions. The first interaction unlocks playback. Both tracks use the TV speaker and duck under game cues. The supplied loops have a short crossfade at the seam. Preserve gapless metadata on export to avoid a pause on repeat.
- Check the sound switch, power, mid-show break, a missed answer, a streak, and the links on the final cards before releasing.

The MIT license covers the software and documentation. The supplied recordings in `public/audio` and game artwork in `public/mars` are separate assets and are not offered under that license.
