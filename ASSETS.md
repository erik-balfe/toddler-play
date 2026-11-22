# Assets and licenses

Code, artwork and the synthesised fallback sounds are original work (MIT). The only third-party assets are the **37 animal recordings** below. All of them are **CC0 1.0 (public-domain dedication)**: no attribution is required, but the sources are listed anyway.

| Asset | Where | How it is made | License |
|---|---|---|---|
| Animal illustrations (55) | `js/art/animals.js`, `js/art/animals2.js`, `js/art/kit.js` | hand-written inline SVG, flat style | MIT, same as the code |
| Scenery, toys, scene icons | `js/art/props.js`, `js/art/props2.js`, `js/scenes.js` | hand-written inline SVG and CSS gradients | MIT |
| App icons (PNG) | `icons/` | rendered from the cat SVG by `tests/make-icons.mjs` | MIT |
| Animal recordings (37) | `assets/sounds/*.mp3` | real recordings from Freesound, **CC0 only**, cut to the loudest 0.3-3 s, mono, 22.05 kHz, 40 kbps mp3 (≈ 321 KB in total) | CC0 1.0, see the table |
| Effect sounds, and the fallback for every animal | `js/voices.js` | **synthesised at runtime with the Web Audio API** (oscillators + formant filters + noise) | MIT |
| Fonts | none | system UI font only (the child UI has no text) | n/a |

## How the sounds work

* Every animal that has a recording plays it. The recording goes through the same normaliser as the synthesised voices (peak ≤ 0.6, RMS ≈ 0.12, short fade in/out) and a limiter, so everything is equally loud and safe.
* If a recording cannot be loaded, the synthesised voice of the same name plays instead; animals without their own voice borrow another one at a different pitch (`ALIASES` in `js/voices.js`). The app therefore always makes a sound, also fully offline.
* Baby animals and escalating taps play the same recording at a higher pitch (playback rate).
* mp3 was chosen because it decodes everywhere the app runs (Android WebView, iOS Safari, Chrome). `assets/sounds/` is copied into the APK by the Gradle `copyWebAssets` task and precached by the service worker; the app still needs no INTERNET permission.
* Animals with synthesised voices only (no clean CC0 recording found, or the recording would have been frightening, e.g. an angry bear): rabbit, squirrel, hedgehog, bear, polar bear, panda, koala, dolphin, crab, octopus, turtle, starfish, fish, ladybug, butterfly, snail, giraffe. The bat plays the mouse recording at a higher pitch.

## Recordings (all CC0 1.0, https://creativecommons.org/publicdomain/zero/1.0/)

Each file was verified to carry the "Creative Commons 0" license on its own Freesound page by `tools/fetch-sounds.py`, which also downloads, cuts and encodes the files and writes `assets/sounds/SOURCES.json` (the machine-readable version of this table; `tests/e2e.mjs` checks that both agree).

| Voice | Original (source URL) | Author (Freesound user) | License | Size, length |
|---|---|---|---|---|
| bee | [Bee buzzing.wav](https://freesound.org/people/DrDufus/sounds/462875/) | DrDufus | CC0 1.0 | 8.6 KB, 1.66 s |
| bird | [Single Bird Chirp 2](https://freesound.org/people/alegemaate/sounds/233254/) | alegemaate | CC0 1.0 | 4.7 KB, 0.86 s |
| cat | [cat meow](https://freesound.org/people/tuberatanka/sounds/110011/) | tuberatanka | CC0 1.0 | 8.1 KB, 1.54 s |
| chick | [Fowl - Chicken; Baby Chick, Peep](https://freesound.org/people/TheKingOfGeeks360/sounds/826677/) | TheKingOfGeeks360 | CC0 1.0 | 9.3 KB, 1.78 s |
| cow | [cows_mooing_mono_4824.wav](https://freesound.org/people/Mystikuum/sounds/401636/) | Mystikuum | CC0 1.0 | 13.6 KB, 2.67 s |
| cricket | [Cricket chirping](https://freesound.org/people/Breviceps/sounds/583074/) | Breviceps | CC0 1.0 | 8.8 KB, 1.67 s |
| crocodile | [Tiny Croc Chirp](https://freesound.org/people/iwanPlays/sounds/511430/) | iwanPlays | CC0 1.0 | 10.7 KB, 2.07 s |
| crow | [Crow Caw](https://freesound.org/people/Jofae/sounds/361470/) | Jofae | CC0 1.0 | 2.3 KB, 0.36 s |
| deer | [Deer Meewing 01.wav](https://freesound.org/people/msantoro11/sounds/351113/) | msantoro11 | CC0 1.0 | 12.5 KB, 2.45 s |
| dog | [Dog Bark](https://freesound.org/people/aunrea/sounds/495658/) | aunrea | CC0 1.0 | 8.5 KB, 1.64 s |
| donkey | [Donkey Bray](https://freesound.org/people/StarNinjas37/sounds/560692/) | StarNinjas37 | CC0 1.0 | 6.2 KB, 1.16 s |
| duck | [Duck quacking.mp3](https://freesound.org/people/DigPro120/sounds/558858/) | DigPro120 | CC0 1.0 | 5.5 KB, 0.99 s |
| eagle | [Eagle s.mp3](https://freesound.org/people/GrayEpic/sounds/697363/) | GrayEpic | CC0 1.0 | 10.3 KB, 2.0 s |
| elephant | [Elephant Trumpets Growls.flac](https://freesound.org/people/D.jones/sounds/527845/) | D.jones | CC0 1.0 | 6.7 KB, 1.26 s |
| flamingo | [Flamingos](https://freesound.org/people/Breviceps/sounds/535778/) | Breviceps | CC0 1.0 | 11.7 KB, 2.27 s |
| fox | [foxBark2.wav](https://freesound.org/people/Setzilla/sounds/173208/) | Setzilla | CC0 1.0 | 8.5 KB, 1.64 s |
| frog | [Frog.ogg](https://freesound.org/people/egomassive/sounds/536759/) | egomassive | CC0 1.0 | 2.6 KB, 0.43 s |
| goat | [Single Goat Bleating 2x](https://freesound.org/people/Kinoton/sounds/581240/) | Kinoton | CC0 1.0 | 12.6 KB, 2.47 s |
| goose | [goose honk](https://freesound.org/people/jahjahjahjah/sounds/805297/) | jahjahjahjah | CC0 1.0 | 1.8 KB, 0.24 s |
| hippo | [Hippopotamus Sounds](https://freesound.org/people/cmp1/sounds/759858/) | cmp1 | CC0 1.0 | 12.5 KB, 2.44 s |
| horse | [horse](https://freesound.org/people/dontwanttobehere/sounds/656661/) | dontwanttobehere | CC0 1.0 | 13.4 KB, 2.62 s |
| lion | [poujade_eva_2020_2021_RoarOfLion(son2).wav](https://freesound.org/people/iut_Paris8/sounds/567803/) | iut_Paris8 | CC0 1.0 | 8.6 KB, 1.65 s |
| monkey | [Monkey noise (imitation) 3](https://freesound.org/people/wilika2/sounds/588625/) | wilika2 | CC0 1.0 | 10.0 KB, 1.94 s |
| mouse | [Cartoon - Bat / Mouse Squeak](https://freesound.org/people/Breviceps/sounds/445958/) | Breviceps | CC0 1.0 | 2.5 KB, 0.42 s |
| owl | [owl_hooting_000102_0145S3 002-070 000-002 068-074.wav](https://freesound.org/people/Gerent/sounds/558396/) | Gerent | CC0 1.0 | 11.7 KB, 2.28 s |
| parrot | [Black Cockatoo (Calyptorhynchus banksii)](https://freesound.org/people/Breviceps/sounds/535815/) | Breviceps | CC0 1.0 | 9.8 KB, 1.9 s |
| penguin | [Penguin Squeak](https://freesound.org/people/Breviceps/sounds/705839/) | Breviceps | CC0 1.0 | 3.4 KB, 0.58 s |
| pig | [Pig Oink](https://freesound.org/people/qubodup/sounds/442906/) | qubodup | CC0 1.0 | 4.2 KB, 0.74 s |
| rooster | [Rooster crow](https://freesound.org/people/jsbarrett/sounds/200339/) | jsbarrett | CC0 1.0 | 9.9 KB, 1.91 s |
| seal | [Lobo Marino Grunendo - Growling Sea Lion](https://freesound.org/people/Diim_1/sounds/849186/) | Diim_1 | CC0 1.0 | 9.8 KB, 1.9 s |
| sheep | [Sheep baaing 5 - Norwegian sheep expressing itself concisely](https://freesound.org/people/michaelperfect/sounds/710300/) | michaelperfect | CC0 1.0 | 9.3 KB, 1.78 s |
| swan | [Waterfowl - Coscoroba Swan, Single](https://freesound.org/people/TheKingOfGeeks360/sounds/879963/) | TheKingOfGeeks360 | CC0 1.0 | 6.1 KB, 1.13 s |
| tiger | [tiger_roar.wav](https://freesound.org/people/Vaporpup/sounds/571288/) | Vaporpup | CC0 1.0 | 5.7 KB, 1.06 s |
| toucan | [Toucans - Keel-billed Toucan](https://freesound.org/people/TheKingOfGeeks360/sounds/845715/) | TheKingOfGeeks360 | CC0 1.0 | 8.9 KB, 1.71 s |
| whale | [whale song](https://freesound.org/people/muri_kuri/sounds/684188/) | muri_kuri | CC0 1.0 | 14.6 KB, 2.87 s |
| wolf | [22_Lobo_aullando.wav](https://freesound.org/people/JoseAgudelo/sounds/472402/) | JoseAgudelo | CC0 1.0 | 15.4 KB, 3.05 s |
| zebra | [Zebras - Grant's Zebra Braying](https://freesound.org/people/TheKingOfGeeks360/sounds/850661/) | TheKingOfGeeks360 | CC0 1.0 | 12.2 KB, 2.4 s |

Note: the recordings are cut from the originals (loudest 0.3-3 s), re-encoded to mono mp3 and level-normalised at playback. Freesound's CC0 license permits this without conditions.

## Adding or replacing a recording

1. Find a sound on https://freesound.org with the license filter "Creative Commons 0" (never CC-BY-NC or anything unclear).
2. Add `name: (user, id, seconds)` to `SOUNDS` in `tools/fetch-sounds.py` and run it (needs `ffmpeg`, `requests`, `bs4`). It refuses anything that is not CC0 on the sound's own page.
3. Add the name to `SAMPLES` in `js/voices.js`, to the cache list in `sw.js` (and bump its `VERSION`), re-run the table generator in this file's history (or edit the table by hand), then run `node tests/e2e.mjs`.

## Why not the synthesised voices everywhere

Real recordings are what a two-year-old expects to hear, but they are noisy, uneven and sometimes loud, so they are cut, normalised and limited. The synthesised voices stay as the fallback and for the animals without a good CC0 recording.


## v0.4 candidates (not in the shipped app)

v0.4 ships **52 realistic animal cutouts** (`assets/animals/*.webp`, ~1.8 MB) generated with **Grok Imagine** (subscription OAuth, attributed “Created with Grok”) and **238 Russian voice lines** (`assets/voice/*.mp3`, voice **ara**, ~3.0 MB) pre-generated with xAI TTS via the same Grok subscription OAuth (never an API key). Raw generation files live in `assets/v0.4-candidates/` (not packed into the APK). See `assets/v0.4-candidates/LICENSES.md`, `tools/voice-lines.json` and `docs/DESIGN-v0.4.md`.
