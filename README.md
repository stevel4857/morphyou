# MorphYou

MorphYou is a calm, Google-style, search-first YouTube experience. The algorithmic home feed stays hidden until you search, results render in a clean dark grid, and saved videos stay on your device.

Version: **1.1.3**

Firefox support.

MorphYou is a separate product from MorphX.

## What it does

- Replaces the YouTube home feed with a centered MorphYou search homepage
- Hides Shorts, sponsored cards, and recommendations
- Plays videos distraction-free, with comments off by default
- Saves videos into **Saved** and **Music**, with Play All, Shuffle, Loop, and a sleep timer
- Filters results by length and date
- Pins searches such as AI Movies, AI Long-Form, and Music
- Shows **My Channels** in chronological order
- Opens a chapters and transcript drawer
- Includes optional De-clickbait and an **Original YouTube** toggle
- Exports and imports the library, pinned searches, channels, and settings as a JSON file

## Apps

Standalone MorphYou apps use the same experience as the extension:

- Windows, macOS, and Linux desktop apps (`com.steveknowsweb.morphyou`)
- Android app (`com.steveknowsweb.morphyou`)

The apps can sign in to your own YouTube/Google account, and they also work signed out. They install alongside MorphX because the app name and ID are different.

See [desktop/README.md](desktop/README.md) and [android/README.md](android/README.md).

## Load unpacked in Chrome

1. Clone or download this repository.
2. Generate icons and, optionally, a zip:

   ```bash
   npm test
   npm run package
   ```

3. Open `chrome://extensions`.
4. Turn on **Developer mode**.
5. Click **Load unpacked**.
6. Select the repository folder that contains `manifest.json`.
7. Open [https://www.youtube.com/](https://www.youtube.com/).

## Load unpacked in Edge

1. Open `edge://extensions`.
2. Turn on **Developer mode**.
3. Click **Load unpacked**.
4. Select the repository folder that contains `manifest.json`.

## Load unpacked in Firefox

1. Run `npm run package`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on**.
4. Select `dist/firefox/manifest.json`.
5. Allow MorphYou to access YouTube if Firefox asks.
6. Open [https://www.youtube.com/](https://www.youtube.com/).

The Firefox package is for current Firefox desktop and Firefox for Android 142+. Temporary add-ons unload when Firefox restarts. A signed AMO build is needed for a permanent install.

## Move a library from Chrome into an app

1. In the MorphYou extension popup, click **Export library**.
2. In the desktop or Android app, open **Saved** and click **Import**.
3. Choose the exported JSON file.

Existing Chrome library data stays in the browser. Import replaces the library, pins, channels, and settings in the destination.

## Package for sharing

```bash
npm run package
```

This writes:

- `dist/morphyou-chrome-1.1.3.zip`
- `dist/morphyou-firefox-1.1.3.zip`
- `dist/morphyou-firefox-1.1.3.xpi`
- unpacked Firefox files in `dist/firefox/`

Lint the Firefox package with `npm run lint:firefox`.

## Tests

```bash
npm test
```

## Privacy

MorphYou makes no tracking or analytics requests. Saved videos, categories, pins, channels, and preferences stay on your machine. Channel uploads are read from YouTube's public RSS feeds. Sign-in uses YouTube/Google in the app window.

## Project layout

```
manifest.json
icons/                  Split Lens SVG/512 source plus 16/48/128 PNGs
src/content/            Early hide CSS, MorphYou UI, page logic
src/lib/                URL, parse, library, backup, and settings helpers
src/popup/              Enable toggle, export/import, and quick links
src/background/         Service worker defaults
desktop/                Electron apps for Windows, macOS, and Linux
android/                Android WebView app
tests/                  Node unit tests
scripts/package.js      Pure-Node zip packager for Chrome/Edge and Firefox
```
