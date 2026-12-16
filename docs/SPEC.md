# Diglot Weave Browser Extension — Project Specification

## 1. Overview

A cross-browser extension that helps users learn a new language passively while browsing the normal web. It applies the "diglot weave" method: a small, gradually increasing percentage of words on every page the user visits are replaced with their target-language equivalent. Replaced words are visually marked and reveal their original meaning on hover/tap, so comprehension is never blocked. Over time, as the user accumulates browsing time, more words convert and previously-learned words "graduate" into permanent replacements, increasing target-language exposure without requiring dedicated study sessions.

## 2. Goals & Non-Goals

**Goals**
- Passive, ambient language exposure during normal browsing, not a separate app to remember to open.
- Works across Chrome, Firefox, and Safari with one shared codebase.
- Zero ongoing cost — no paid APIs, no backend server to host.
- Difficulty increases automatically based on cumulative usage, with no manual setup required after initial language selection.

**Non-Goals (for v1)**
- Not a full grammar/conversation tutor — vocabulary exposure only.
- Not a spaced-repetition quiz app, though this is a natural Phase 2+ feature (see §11).
- No user accounts or cloud sync in v1 — all data is local to the browser profile.

## 3. Core Learning Mechanic

**Word selection.** Each target language ships with a frequency-ranked word list (e.g., from open, freely-licensed frequency corpora such as Hermit Dave's `FrequencyWords` dataset on GitHub). Words are grouped into tiers (e.g., top 100, top 500, top 1000...). The extension only ever proposes replacements for words that are: (a) in the user's current unlocked tier, (b) common parts of speech that translate cleanly in isolation (nouns, adjectives, common verbs — pronouns, articles, and function words are excluded to avoid mangling sentence structure), and (c) appear in a small built-in stoplist exclusion (proper nouns, numbers, code-like tokens).

**Replacement rendering.** On each page, a content script walks visible text nodes (skipping `<script>`, `<code>`, `<input>`, `contenteditable`, and ARIA-hidden regions), identifies eligible words, and replaces a percentage of matches (the current "weave rate") with the target-language word. Replaced words get a subtle dotted underline. Hovering (desktop) or tapping (mobile/touch) shows a small tooltip with the original word. A click can mark a word "known" (speeds up its graduation) or "still learning" (keeps showing the tooltip more readily).

**Graduation.** Each word tracks an internal exposure count + an explicit "known" flag. Once a word crosses an exposure/known threshold, it's retired from the tooltip-assisted phase and shown as a permanent replacement without the underline, simulating natural vocabulary acquisition.

## 4. Difficulty Progression (Automatic, Usage-Based)

Progression is driven by **active browsing time**, tracked locally:
- The content script reports short heartbeats (e.g., every 15s while a tab is focused and the page isn't idle) to the background service worker, which accumulates total active minutes.
- The "weave rate" (% of eligible words replaced per page) increases on a curve, e.g., starting at 2%, +1% per 30 cumulative active minutes, capped at a configurable ceiling (default 35%, adjustable in settings for advanced users).
- Vocabulary tiers unlock on a slower curve than weave rate — e.g., a new 100-word tier unlocks every ~3 hours of active time — so the user keeps deepening repetition on known words before flooding in new ones.
- All thresholds live in a single config object so they're easy to tune without touching core logic.

This gives automatic progression with no quizzes or manual leveling, matching the "based on time/usage" requirement.

## 5. Cross-Browser Architecture

Targeting Chrome, Firefox, and Safari from one codebase is the most complex part of this project. Recommended approach:

- **Shared core**: Plain JS/TypeScript using the `webextension-polyfill` library so `browser.*` APIs work identically across Chrome, Firefox, and Safari, instead of branching on `chrome.*` vs `browser.*` everywhere.
- **Manifest**: Manifest V3 as the baseline (Chrome and Edge require it; Firefox and Safari both now support MV3-style manifests). Keep a small per-browser manifest overlay (background: service worker for Chrome/Edge, scripts array fallback for Firefox where needed) generated at build time rather than hand-maintained duplicates.
- **Safari packaging caveat**: Safari extensions must be wrapped in a native app via Apple's `safari-web-extension-converter` (part of Xcode) and run through Xcode. Building and testing locally is free with a regular Apple ID. **Distributing via the Mac App Store requires the paid Apple Developer Program ($99/year)** — flagging this now since it's the one place "no budget" may eventually collide with a goal. Sideloading for personal use stays free.
- **Build tooling**: A lightweight bundler (Vite or esbuild) compiles the shared source into three target folders (`dist/chrome`, `dist/firefox`, `dist/safari`), each with its own manifest, ready to load unpacked or feed into the Safari converter.

**Components**
1. *Background service worker* — owns usage-time tracking, weave-rate calculation, translation cache, and cross-tab settings sync.
2. *Content script* — runs on every page, does DOM text scanning/replacement, renders tooltips, sends heartbeats.
3. *Popup* — quick view of current language, weave rate, pause toggle, link to options.
4. *Options page* — language selection, site allow/block list, manual pace override, reset progress, data export.

## 6. Translation & Vocabulary Data Layer (Zero Budget)

Since this needs to be free indefinitely rather than just for a demo, the design leans on **caching aggressively** rather than calling an API per word per page view:

- **Primary source — local frequency/translation lists.** Bundle a static, freely-licensed word-frequency + base-translation list per language pair where available, so the most common (and most-replaced) words need zero network calls. This also makes the extension usable offline for its core tier.
- **Fallback — MyMemory API** for words not covered by the bundled list. No signup or API key needed; anonymous tier allows 5,000 characters/day, or ~50,000/day with a free registered email used as a request parameter. Because diglot-weave only ever translates single words/short phrases, this budget goes a long way.
- **Persistent cache.** Every translation returned (from either source) is cached in local storage keyed by `sourceWord:targetLang`, so the same word is never re-requested across pages or sessions. This is the single biggest lever for staying inside free-tier limits at any real usage volume.
- **Optional self-hosted fallback.** If MyMemory's daily cap is ever hit, the architecture leaves a slot for a self-hosted LibreTranslate instance (free, open-source, unlimited, but requires the user to run their own small server) — documented as an opt-in advanced setting, not required for v1.
- **Explicitly avoided for v1**: DeepL and Azure Translator, since both require a credit-card-backed signup even on their free tiers — out of scope per the "no budget, free-only" constraint, but worth revisiting later if quality becomes a complaint (DeepL's free tier is 500k characters/month and notably higher quality for European languages).

## 7. Data Storage

- `browser.storage.local` — translation cache, per-word exposure/known state, accumulated usage-time counters. No hard size limit, but kept lean by storing only words actually encountered.
- `browser.storage.sync` — small settings object (chosen language, weave-rate ceiling, paused sites) so preferences follow the user across signed-in browser instances. Kept deliberately small since `sync` storage has tight per-item quotas.
- No external database, no analytics, no account system in v1.

## 8. UI/UX Spec

- **In-page replacement**: dotted underline under woven words; hover/tap tooltip shows the original word in small text; a small "✓ I know this" / "↺ still learning" affordance inside the tooltip.
- **Popup**: current target language + flag, current weave rate %, a pause toggle (per-site and global), a link into the options page.
- **Options page**: language picker, site blocklist/allowlist (some pages — banking, work tools — should probably stay untouched by default), manual override slider for advanced users who want to push past the automatic pace, "reset my progress" and "export my word list" actions.

## 9. Privacy & Permissions

- Manifest permissions kept minimal: `storage`, `activeTab`/`scripting`, and host permissions scoped to "all sites" only because the feature needs to run everywhere — clearly disclosed in the options page.
- Only the specific words being translated (not full page content) are ever sent to the fallback API; the bundled frequency/translation list handles most traffic locally.
- No telemetry, no third-party analytics by default.

## 10. Tech Stack Summary

- TypeScript, `webextension-polyfill`, Vite (or esbuild) for multi-target bundling.
- No UI framework strictly required for popup/options given their simplicity; plain HTML/CSS/TS keeps the bundle small (a tiny framework like Preact is a reasonable upgrade if the options page grows).
- Static frequency/translation data shipped as JSON, generated from open frequency corpora.

## 11. Project Phases

1. **MVP** — Chrome only, one language pair, bundled frequency list + MyMemory fallback, manual weave-rate slider (no auto progression yet), basic tooltip UI.
2. **Auto progression** — usage-time tracking, automatic weave-rate curve, word graduation logic, caching layer hardened.
3. **Cross-browser** — Firefox support via polyfill, then Safari packaging via Xcode conversion.
4. **Polish** — site allow/blocklist, stats dashboard (words learned, time spent), multiple simultaneous target languages, optional self-hosted LibreTranslate setting.

## 12. Open Risks & Future Enhancements

- **Translation quality**: word-level swaps from MyMemory/frequency lists can miss context (gendered nouns, idioms, polysemy). Mitigate by preferring the curated frequency-list translations over API results where both exist, and by excluding ambiguous high-risk words from auto-replacement.
- **API ceiling at scale**: if this is ever shared beyond personal use, MyMemory's free tier is shared per IP/key, not per user — caching mitigates this but a self-host fallback or a paid tier becomes necessary at real scale.
- **DOM replacement robustness**: heavily dynamic sites (SPAs, infinite scroll) need a `MutationObserver` to catch new content rather than a single pass on load.
- **Future feature**: an optional lightweight quiz/review mode (spaced repetition on graduated words) is a natural v2+ addition once the passive exposure loop is solid.
