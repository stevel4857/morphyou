# MorphYou

MorphYou is a Manifest V3 Chrome/Edge extension that turns YouTube into a calm, Google-style, search-first video experience. The algorithmic home feed stays hidden until you search, results render in a clean dark grid, and saved videos stay in local browser storage.

Version: **1.0.0**

## What it does

- Replaces `https://www.youtube.com/` with a centered MorphYou search homepage
- Hides the home feed, Shorts, category chips, guide/sidebar, and recommendations
- Renders YouTube search results in a MorphYou video grid with one-click Save
- Keeps native watch-page playback, fullscreen, theater mode, captions, speed, and quality
- Saves videos and custom categories in `chrome.storage.local`
- Includes an **Original YouTube** toggle when you want the standard site back
- Lets you pin labeled search shortcuts with optional length filters, and play a Saved or Music category with Play All, Shuffle, Loop, and a sleep timer
- Adds a chronological **My Channels** view from public YouTube RSS feeds
- Shows a chapters and transcript drawer on watch pages
- Includes an optional **De-clickbait** toggle, off by default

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

## Package for sharing

```bash
npm run package
```

This writes `dist/morphyou-chrome-1.0.0.zip` with a pure Node script. It does not use the system `zip` command.

## Tests

```bash
npm test
```

The unit tests cover:

- URL mode routing for `home` / `results` / `watch`
- Saved library and category CRUD
- Search-result parsing and filtering helpers
- Pinned searches, length/date filters, Play All, sleep timer, channel RSS parsing, chapters/transcripts, and de-clickbait helpers

## Privacy

MorphYou makes no tracking or analytics requests. Saved videos, categories, pins, channels, and preferences stay in `chrome.storage.local` on your machine. Channel uploads are read from YouTube's public RSS feeds.

## Project layout

```
manifest.json
icons/                  Split Lens SVG/512 source plus 16/48/128 PNGs
src/content/            Early hide CSS, MorphYou UI, page logic
src/lib/                URL, parse, library, and settings helpers
src/popup/              Enable toggle and quick links
src/background/         Service worker defaults
tests/                  Node unit tests
scripts/package.js      Pure-Node zip packager
```
