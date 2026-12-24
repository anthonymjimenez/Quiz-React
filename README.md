# Pimm’s Quiz

[Play on Channel 4](https://yesnote.netlify.app/) · [Visit Ares Station](https://anthonymjimenez.github.io/which-code-is-better/#/arrival)

A four-question TV special from the crew of *The Last Dev Team on Mars*. Pick **Play quiz** to meet Pimm and Wick. Answer by tapping the picture or pressing 1–4. Turn the clock off before starting for an untimed round. The opening and commercial are skippable. The TV’s power switch pauses the quiz, and its sound switch remembers your preference.

## Run locally

Use Node 24, as configured in `.nvmrc` and `netlify.toml`.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

Netlify serves `dist` at the site root. Open `/#credits` for the credit roll.

## Production notes

- Edit the opening pitch and game URL in `src/content/sponsor.ts`. The question bank, answer order, station dial and three fictional sponsors live in `src/game/episode.ts`.
- `src/broadcast` draws the studio, actors, films, and TV signal. The answer buttons use the same layout as the picture. Check both portrait and landscape when changing it.
- `src/audio/music.ts` plays **Break Room** during the title, sponsor segments, finale and credits. **Code Room** carries the questions. The first interaction unlocks playback. Both tracks use the TV speaker and duck under game cues.
- Check the sound switch, power, mid-show break, a missed answer, a streak, and the links on the final cards before releasing.

The MIT license covers the software and documentation. The supplied recordings in `public/audio` and game artwork in `public/mars` are separate assets and are not offered under that license.
