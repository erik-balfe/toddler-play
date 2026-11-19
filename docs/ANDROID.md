# Toddler Play for Android (native, with real lockdown)

`android/` is a tiny Kotlin app: one fullscreen activity that hosts the bundled web app in a `WebView`. There is **one source of truth**: Gradle copies `index.html`, `css/`, `js/`, `icons/` and `assets/` (the bundled animal sounds) from the repo root into the APK's assets at build time.

- No Google Play Services. Dependencies: `androidx.core`, `androidx.activity`, `androidx.webkit` (all Apache-2.0).
- **No permissions at all** (not even INTERNET), so the app cannot reach the network. The WebView also refuses every request that is not our own bundled asset origin, and never navigates away.
- minSdk 26 (Android 8.0), targetSdk 35 (Android 15). Package `app.toddlerplay`.

## Lockdown layers

| Layer | What it does | Setup |
|---|---|---|
| **Always on** | immersive sticky fullscreen (system bars hidden, a swipe only shows them briefly), screen kept on, Back does nothing, no text selection or long-press menu, no external navigation, no split-screen | none |
| **Level 1: screen pinning** | calls `startLockTask()` when play starts. Home and Recents are disabled and notifications are hidden. With "Ask for PIN before unpinning" on, a child cannot leave | one-time settings change on the phone, no computer |
| **Level 2: device owner (full kiosk)** | the same, but with **no confirmation dialog**, and Home, Recents, notifications, the power menu and system info are all blocked (`setLockTaskFeatures(NONE)`) | needs a computer with `adb`, and a device with no accounts (best on a dedicated phone or tablet) |

The web layer's parental gate is the only way out in both levels: **hold the lock icon (top-right) for 3 s, solve the sum, tap "Unlock & exit"**.

## Step-by-step: Erik's phone (generic for Android 9–15)

### 1. Install the APK

1. On the phone, open the APK link (the tailnet link needs Tailscale on; the GitHub Release link needs a GitHub login with access to the private repo).
2. Download `toddler-play-0.3.0.apk` and open it. Android asks to allow installs from this source (Chrome, Brave, Files): allow it for this one install.
3. Tap Install, then Open. Later releases are signed with the same key, so they install over the old one and keep settings.

### 2. Turn on screen pinning (Level 1, once)

The app shows a **setup screen** in parent-facing text (English or Russian) the first time, whenever pinning and device-owner mode are both off. It shows live status and has an *Open security settings* button and *Check again*.

1. Open **Settings** and search for **"pin"**. The setting is called *Screen pinning*, *App pinning* or *Pin windows*.
   - Pixel / Android One: Android 9–10: Settings → Security & location → Advanced → Screen pinning. Android 11: Security → Advanced → App pinning. Android 12–14: Security & privacy → More security settings → App pinning. Android 15: Security & privacy → More security & privacy → App pinning.
   - **Samsung One UI**: Settings → Biometrics and security → Other security settings → **Pin windows**.
   - Xiaomi, OPPO, others: search Settings for "pin" or "screen pinning".
2. Turn it **ON**.
3. Turn on **"Ask for PIN before unpinning"** (Samsung: "Ask for PIN before unpinning" or "Use screen lock type to unpin"). This needs a screen lock set. Without it, a child can leave by holding Back + Recents (3-button navigation) or swiping up and holding (gesture navigation).
4. Back in Toddler Play tap **Check again**, then **Start playing**.
5. Tap the big pink play button. Android shows **"Screen pinned"**: tap **Got it** / **Start**. (Android may ask each time pinning starts. That is the system's confirmation, not something the app can skip without Level 2.)

To leave: hold the lock icon for 3 s → solve the sum → **Unlock & exit**. In an emergency, unpin with the system gesture and your screen-lock PIN.

### 3. Optional Level 2: full kiosk (device owner)

Use this on a **dedicated** phone or tablet. Read the warning at the end first.

1. The device must have **no accounts** (remove Google, Samsung and other accounts, or factory-reset it) and **no extra users**. Enable *Developer options* and *USB debugging* (Settings → About phone → tap Build number 7 times).
2. Install the APK (step 1) and connect the phone to a computer with `adb`.
3. Run:
   ```sh
   adb shell dpm set-device-owner app.toddlerplay/.AdminReceiver
   ```
   It should print `Success`. If it says *"already some accounts on the device"* remove them; if it says *"not allowed"*, the device vendor (some Samsung, Xiaomi) blocks it. Use Level 1 instead.
4. Open the app. The setup screen shows *Full kiosk: ACTIVE*. Play now locks with no dialog.

**Remove device owner** (from the app, after the gate): parent panel → **Remove kiosk (device owner)** (tap twice). The app then calls `clearDeviceOwnerApp()`.

> **Warning.** A release build cannot be removed as device owner with `adb dpm remove-active-admin`, and a device-owner app cannot be uninstalled normally. The panel button is the intended way out. If the app were broken beyond reach, the last resort is a factory reset. Do not do Level 2 on your daily phone.

## Web ↔ native bridge

`js/kiosk.js` calls `window.AndroidKiosk` (exposed with `addJavascriptInterface`). In a normal browser every call is a no-op.

| Native method | Called by the web layer when |
|---|---|
| `onLock()` | the big play button is tapped → `startLockTask()` |
| `onUnlock()` | play mode ends → `stopLockTask()` |
| `exit()` | the parent chose **Unlock & exit** after the gate → `stopLockTask()` then `finishAndRemoveTask()` |
| `isDeviceOwner()` | the panel opens (decides whether to show *Remove kiosk*) |
| `clearDeviceOwner()` | the parent confirmed *Remove kiosk* |

The page also exposes `ToddlerPlay.lock()`, `.unlock()` and `.isLocked()` for native code to call with `evaluateJavascript`.

## Build

Needs JDK 17 and the Android SDK (platform 35, build-tools 35).

```sh
cd android
./gradlew testDebugUnitTest lintRelease assembleRelease    # APK: app/build/outputs/apk/release/app-release.apk
./gradlew connectedDebugAndroidTest                        # on an emulator or device: launches the activity and checks the WebView
```

Without signing environment variables the release APK is signed with the debug key. For a real release set `TP_KEYSTORE`, `TP_KEYSTORE_PASSWORD`, `TP_KEY_ALIAS` and `TP_KEY_PASSWORD`.

## CI and releases (GitHub Actions)

- `.github/workflows/android.yml`: JDK 17 + Gradle → unit tests, lint, signed release APK, checks (signature, no INTERNET, assets bundled), uploads the APK as an artifact. An **emulator** job (API 30) launches the app and checks that the web app loaded. Pushing a tag `vX.Y.Z` that matches `tp.versionName` also creates a **GitHub Release** with the APK.
- `.github/workflows/web.yml`: the Playwright web tests.
- Signing key: generated once, stored as repo secrets `TP_KEYSTORE_B64`, `TP_KEYSTORE_PASSWORD`, `TP_KEY_ALIAS`, `TP_KEY_PASSWORD`. A copy of the keystore is kept outside the repo, with mode 600, on the build box. **Back it up and never commit it.** Losing it means future updates cannot install over the old app.
- To release: bump `tp.versionName` and `tp.versionCode` in `android/gradle.properties` (the code must increase), commit, then `git tag vX.Y.Z && git push origin vX.Y.Z`.

## Limits

- Pinning (Level 1) does not block the power button, volume keys, incoming-call screens or alarms. Level 2 also blocks the power menu.
- Some vendors (Samsung Knox, Xiaomi) restrict device-owner provisioning.
- Registering as a Home launcher would make the lock even stronger, but it is invasive (it replaces the launcher); it is intentionally not done.
- The web app is identical on both platforms; sound recognisability and iOS limits are described in the main README.
