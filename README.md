# Toddler Play

A tap-and-play animal world for a toddler (about 2 years old). It is a vanilla JS/HTML/CSS PWA with no build step, no framework, no dependencies at runtime, no network access, no ads, no purchases, no links and no text in the child UI.

- **10 scenes**: farm, forest, ocean, garden, safari, jungle, arctic, pond, sky (birds) and night. **55 animals**, a random subset in each scene, so it stays fresh.
- **Tap**: every animal, the sun, clouds, flowers, trees, mushrooms, the tractor and so on makes a sound and an animation. Real animal recordings are used wherever a clean free one exists (see below).
- **Drag**: animals can be picked up and moved around the screen, with several fingers at once. They squish when grabbed, lift with a shadow, and settle gently when let go. Land animals fall back to the ground, flyers and swimmers stay where they are put. Two animals dragged next to each other greet each other (hearts, a little dance, a rainbow).
- **It reacts to how you play**: tapping the same animal again and again makes it jump, call a baby, dance, run laps (zoomies), spin and finally turn into another animal. Tapping the sky makes clouds, balloons, birds and sparkles; tapping the ground grows flowers, mushrooms, trees or a small animal. Lots of quick taps bring weather (rain with a rainbow, snow, bubbles). After a few dozen taps the day turns to sunset, then night with stars and a moon, and after about 100 taps the scene moves on by itself. When it is quiet, animals wander, stretch and fall asleep; a touch wakes them. Nothing can go wrong and nothing is scary.
- **Switching scenes**: swipe the empty background sideways, tap the big round picture button at the bottom, or wait. Scenes also change by themselves after about 80 s without a touch.
- **Safe sound**: sounds are normalised to the same modest loudness, run through a limiter, and capped at 8 at once. Animals without a clean free recording use synthesised voices, so there is always a sound, offline too. Nothing flashes. Animations are slow and soft, and `prefers-reduced-motion` calms them further.
- **Works offline**, installs as a PWA (fullscreen), phone and tablet, portrait and landscape.

## Run it

```sh
npm install              # only needed for the tests (playwright)
node tests/serve.mjs     # http://127.0.0.1:8830/
```

Any static file server works. Service workers and Web Audio need `https://` or `localhost`.

On a phone: open the URL, then **Add to Home Screen** (iOS: Share → Add to Home Screen; Android Chrome: menu → Install app). The installed app runs fullscreen, which is the best web-only lock mode.

Tests (Chromium with phone emulation, 100+ checks):

```sh
CHROME=/usr/bin/google-chrome node tests/e2e.mjs                    # CHROME is optional if playwright's browser is installed
SHOTS=./shots SAVE_SOUNDS=./sounds CHROME=... node tests/e2e.mjs   # also writes screenshots and WAVs
```

## Android app

There is a minimal native Android app in `android/` that wraps this exact web app and adds real lockdown (screen pinning, or full kiosk as device owner). See **`docs/ANDROID.md`** for step-by-step setup on a phone and the build and release process.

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

### The adult exit: a parental gate

It is the standard pattern used by kids' apps and Apple's Kids category guidance: something obvious to an adult, hard for a toddler to even understand.

1. A small, low-contrast **lock icon** sits in the top-right corner. It is static (no animation) and not attractive to a child. A plain tap on it does nothing.
2. **Press and hold it for 3 seconds.** A ring fills around it. Releasing early, moving off the icon, or adding a second finger cancels it.
3. A **gate** asks a randomised sum in the device language (Russian or English, from `navigator.language`), for example *"To exit, solve: 7 × 8"* or *«Чтобы выйти, решите: 7 × 8»*. Answer on the on-screen number pad and press ✓. A wrong answer gives a new sum; **3 wrong answers go back to play**. The ✕ button closes the gate.
4. The **parent panel** opens: back to play, volume, mute, automatic scene change, fullscreen (browser only), **Unlock & exit**, and **Remove kiosk (device owner)** on Android when that mode is active.

Only the adult panel has text. The child UI still has none.

**Why no PIN?** A PIN is something a parent forgets (and then they are locked out, or must reset the app), and the arithmetic gate needs nothing to remember or recover. The 3-second hold plus the sum already beats a 2-year-old by a wide margin (a child cannot hold still for 3 s *and* solve a two-digit product). On Android the system's own "ask for PIN before unpinning" is the second layer. The PIN code was removed to keep one simple mechanism.

The tests cover: tap and early release do nothing, drift or a second finger cancels, a 300-tap random storm (including taps all around the lock icon, corners, long presses and two-finger touches) never opens the gate, and random pad mashing never passes the gate. If a child did hold for 3 s and then mashed digits, the chance of a lucky correct answer is roughly 1% per attempt (3 attempts, then back to play).

### Known limits of a web-only lock

- **iPhone Safari cannot hide its toolbar or use the Fullscreen API on iPhone.** Install it to the Home Screen (it then runs standalone), and for a real lock turn on iOS **Guided Access** (Settings → Accessibility → Guided Access). iPad does support element fullscreen.
- The iOS edge-swipe back gesture and the home indicator cannot be blocked by a page. The history trap handles back, but only Guided Access or a native kiosk stops leaving the app.
- Android Chrome (browser): the first tap enters fullscreen. Users can still pull down the status bar or press Home. For a real lock use the **native Android app** in `android/` (see `docs/ANDROID.md`).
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
js/art/           inline SVG art (animals*.js, props*.js, kit.js)
js/audio.js       Web Audio engine: render, normalise, limit, polyphony cap
js/voices.js      sound table (which recording each animal plays) and synthesised fallback voices
assets/sounds/    36 CC0 animal recordings (mp3) and SOURCES.json
tools/            fetch-sounds.py: downloads CC0 recordings and writes SOURCES.json (maintainers only)
js/lockdown.js    back-trap, fullscreen, wake lock, event guards
js/adult.js       parental gate (hold the lock, solve a sum), parent panel
js/i18n.js        ru/en strings for the adult UI
js/kiosk.js       optional native bridge (window.AndroidKiosk)
android/          native Android app (Kotlin, WebView, lock task mode); builds APKs
docs/ANDROID.md   Android app: lockdown levels, setup, build, release
tests/            playwright e2e, static server, icon generator, art gallery
```

## Adding things

- **Animal**: add a function entry in `js/art/animals.js` and a voice with the same name in `js/voices.js`, add the name to a scene `pool` in `js/scenes.js`, then add it to `sw.js` only if you add files.
- **Scene**: add an object to `SCENES` (sky gradient, hills, scenery, drifters, pool) and an icon in `SCENE_ICONS` and `ICON_BG`.
- **Real sound recordings**: only CC0; see `ASSETS.md` ("Adding or replacing a recording").

License: MIT (see `LICENSE`). Third-party assets: 36 CC0 animal recordings from Freesound, all listed with author and source in `ASSETS.md`.
