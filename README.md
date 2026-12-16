# Weave — DiglotWeave

A browser extension that teaches vocabulary passively using the diglot weave method: a small share of eligible words on every page you read are swapped for their translation. Hover (or focus) a woven word to see the original; mark it "I know this" or "still learning". The share of woven words grows on its own with your active browsing time.

**Status:** early MVP (English → Spanish, Chrome, fully offline). See [ROADMAP.md](ROADMAP.md) for where it stands and the timeline, and [docs/SPEC.md](docs/SPEC.md) for the original design.

## Try it in Chrome

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose this folder.
3. Browse normally. The toolbar popup shows your current weave rate; Settings lets you set pace, exclude sites, export your word list, or reset progress.

No build step and no npm dependencies.

## Develop

```
npm run check   # syntax-check every shipped JS file
npm test        # unit tests (Node's built-in runner)
python3 tools/make_icons.py   # regenerate icons (needs Pillow)
```

To publish a build, push a tag such as `v0.2.0`; the Release workflow runs the checks and attaches an installable zip.

## How it works

- `lib/constants.js` — every tunable number (weave-rate curve, tier unlock pace, graduation threshold).
- `lib/storage.js` — settings (`storage.sync`) and progress (`storage.local`) helpers, plus the pure functions that turn active minutes into a weave rate and unlocked tier.
- `background.js` — the single writer for progress; writes are serialized so concurrent tabs can't overwrite each other.
- `content.js` — walks page text, replaces eligible words, shows the tooltip, reports active time and exposures.
- `data/es-en-frequency.json` — bundled vocabulary in tiers; later tiers unlock as you browse.
- `popup/`, `options/` — toolbar popup and settings page.

## Known limitations
No real lemmatization (a one-letter plural heuristic only), weaving is re-rolled on every page load, and settings changes apply on the next page load. The full list is in [ROADMAP.md](ROADMAP.md).

## Privacy
Everything stays in your browser's local extension storage. No analytics, no telemetry, no network requests.
