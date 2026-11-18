# Assets and licenses

Everything shipped in this repo is original work or generated in-repo, so there are no third-party assets and no attribution duties.

| Asset | Where | How it is made | License |
|---|---|---|---|
| Animal illustrations (32) | `js/art/animals.js` | hand-written inline SVG, flat style | MIT, same as the code (free to reuse) |
| Scenery, toys, scene icons | `js/art/props.js`, `js/scenes.js` | hand-written inline SVG and CSS gradients | MIT |
| App icons (PNG) | `icons/` | rendered from the cat SVG by `tests/make-icons.mjs` | MIT |
| Animal and effect sounds (≈47) | `js/voices.js` | **synthesised at runtime with the Web Audio API** (oscillators + formant filters + noise). Nothing is downloaded or bundled | MIT |
| Fonts | none | system UI font only (the child UI has no text) | n/a |

## Why synthesised sounds

Recorded CC0 animal sounds were evaluated (e.g. SFXMint, which is CC0 but limits anonymous downloads to 3 a day, and Freesound CC0 items that need a login). Synthesis is reliable offline, tiny (no audio files), and lets the loudness be controlled exactly.

Each voice is rendered once into an `AudioBuffer`, normalised (peak ≤ 0.6, RMS ≈ 0.12), faded in and out, then played through a limiter. This keeps every sound at the same, modest loudness.

The animal voices are "animal-ish" cartoon sounds, not field recordings.

## Swapping in real recordings later

1. Put CC0 files (mp3 for Safari compatibility) in `assets/sounds/`, for example `assets/sounds/cow.mp3`.
2. Map them in `js/voices.js`: `export const SAMPLES = { cow: 'assets/sounds/cow.mp3' }`. Samples go through the same normaliser and trimming.
3. Add the files to the precache list in `sw.js`.
4. Record the source, author and license of every file in this table before you commit it.

Only CC0 or public-domain files should be added. CC-BY and similar licenses need attribution that the child UI cannot show; keep that in this file and the parent panel if you ever use them.
