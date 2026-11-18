# Toddler Play

A tap-and-play animal world for a toddler (about 2 years old). It is a vanilla JS/HTML/CSS PWA with no build step, no framework, no dependencies at runtime, no network access, no ads, no purchases, no links and no text in the child UI.

- **5 scenes**: farm, forest, ocean, garden, safari. Each visit shows a different random subset of 32 animals, so it stays fresh.
- **Tap anything**: every animal, the sun, clouds, flowers, trees, mushrooms and the tractor makes a sound and an animation. Tapping an empty spot makes a chime and a floating star or heart. Balloons and bubbles rise and pop. A butterfly, bird, bee or fish sometimes flies past.
- **Surprise**: tap the same animal 5 times and it turns into another one.
- **Switching scenes**: swipe the whole screen sideways, tap the big round picture button at the bottom, or wait. Scenes also change by themselves after about 80 s without a touch.
- **Safe sound**: all sounds are synthesised and normalised to the same modest loudness, run through a limiter, and capped at 8 at once. Nothing flashes. Animations are slow and soft.
- **Works offline**, installs as a PWA (fullscreen), phone and tablet, portrait and landscape.

## Run it

```sh
npm install              # only needed for the tests (playwright)
node tests/serve.mjs     # http://127.0.0.1:8830/
```

Any static file server works. Service workers and Web Audio need `https://` or `localhost`.

On a phone: open the URL, then **Add to Home Screen** (iOS: Share → Add to Home Screen; Android Chrome: menu → Install app). The installed app runs fullscreen, which is the best web-only lock mode.

Tests (Chromium with phone emulation, 90+ checks):

```sh
CHROME=/usr/bin/google-chrome node tests/e2e.mjs                    # CHROME is optional if playwright's browser is installed
SHOTS=./shots SAVE_SOUNDS=./sounds CHROME=... node tests/e2e.mjs   # also writes screenshots and WAVs
```

## Lockdown (web layer)

Play mode starts with the first tap on the big pink play button. That tap is needed by every browser for audio and fullscreen.

| Threat | What the page does |
|---|---|
| Back button / swipe-back | pushes 3 history entries and pushes again on every `popstate` |
| Reload, close, navigate away | `beforeunload` prompt; `window.open` disabled; clicks on links cancelled; strict CSP (`connect-src 'self'`, `form-action 'none'`) |
| Pinch zoom, double-tap zoom, pull-to-refresh, overscroll | `touch-action: none`, `overscroll-behavior: none`, `touchmove` / `gesture*` prevented, fixed viewport |
| Select text, long-press menu, image drag, right-click | `user-select: none`, `-webkit-touch-callout: none`, `contextmenu` / `selectstart` / `dragstart` prevented, art is inline SVG |
| Keyboard | every key swallowed while locked (Esc is requested through the Keyboard Lock API where available) |
| Browser chrome | Fullscreen API on the first tap, and re-requested after a tap if it was lost; screen Wake Lock so it does not sleep |

### The hidden adult exit

1. **Press and hold the top-left corner for 2 seconds** without moving. A thin ring fills after the first half-second.
2. Within 8 seconds, **tap the other corners in this order: top-right, bottom-right, bottom-left**. Taps must be quick (under 0.7 s) and with one finger. Three small dots show progress.
3. Anything else resets it: a wrong corner, a tap elsewhere, a slow tap, a second finger, drifting out of the corner, or waiting too long.
4. A 4-digit **PIN pad** opens. The default PIN is **1234**. Change it in the parent panel first. 5 wrong tries lock the pad for 30 seconds. The PIN is stored salted and hashed (SHA-256) in `localStorage`.
5. **Parent panel**: back to play, volume, mute, automatic scene change on/off, leave or enter fullscreen, change PIN, and **Unlock & exit** (unlocks, leaves fullscreen, and calls `AndroidKiosk.exit()` if a native wrapper is present).

The tests cover a 300-tap random storm (including corners, long presses, drags and two-finger touches) that never opens the panel, plus a list of near-miss gestures.

### Known limits of a web-only lock

- **iPhone Safari cannot hide its toolbar or use the Fullscreen API on iPhone.** Install it to the Home Screen (it then runs standalone), and for a real lock turn on iOS **Guided Access** (Settings → Accessibility → Guided Access). iPad does support element fullscreen.
- The iOS edge-swipe back gesture and the home indicator cannot be blocked by a page. The history trap handles back, but only Guided Access or a native kiosk stops leaving the app.
- Android Chrome: the first tap enters fullscreen. Users can still pull down the status bar or press Home. For a real lock use the WebView wrapper (`docs/ANDROID.md`) with `startLockTask()`, or Android screen pinning.
- Desktop browsers: Esc can leave fullscreen. This is a phone and tablet toy.
- Sounds on iPhone follow the ring/silent switch for Web Audio in Safari tabs. Turn silent mode off.
- The wake lock needs a secure context and a supporting browser (iOS 16.4+, Chrome 84+).

## Layout

```
index.html, manifest.webmanifest, sw.js
css/app.css
js/main.js        wiring, taps, swipes
js/stage.js       scenes, animals, particles, drifters, animations
js/scenes.js      scene data (sky, hills, scenery, animal pools)
js/art/           inline SVG art (animals.js, props.js)
js/audio.js       Web Audio engine: render, normalise, limit, polyphony cap
js/voices.js      synthesised animal and effect sounds
js/lockdown.js    back-trap, fullscreen, wake lock, event guards
js/adult.js       hidden gesture, PIN pad, parent panel
js/kiosk.js       optional native bridge (window.AndroidKiosk)
docs/ANDROID.md   WebView kiosk porting notes
tests/            playwright e2e, static server, icon generator, art gallery
```

## Adding things

- **Animal**: add a function entry in `js/art/animals.js` and a voice with the same name in `js/voices.js`, add the name to a scene `pool` in `js/scenes.js`, then add it to `sw.js` only if you add files.
- **Scene**: add an object to `SCENES` (sky gradient, hills, scenery, drifters, pool) and an icon in `SCENE_ICONS` and `ICON_BG`.
- **Real sound recordings**: see `ASSETS.md`.

License: MIT (see `LICENSE`). Third-party assets: none (see `ASSETS.md`).
