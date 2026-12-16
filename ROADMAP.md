# DiglotWeave roadmap

Last updated: 2026-12-16. Dates assume part-time, solo work; treat them as targets, not promises. Each phase maps to a GitHub Milestone and ends in a tagged release (the Release workflow builds the installable zip).

## Where the project stands (2026-12-16)

The repository was empty before this commit. Everything below was written in one session and has **not yet been loaded in a real browser**.

| Area | State |
|---|---|
| Extension shell (MV3 manifest, service worker, content script, popup, options) | Written, syntax-checked |
| Learning engine (weave rate by active time, tier unlocking, graduation, known/still-learning) | Written; the rate and tier math is unit-tested |
| Vocabulary | 132 English→Spanish words in 3 tiers (nouns and adjectives only) |
| Tests | 10 passing (pure helpers, manifest integrity, vocabulary list shape) |
| CI / release automation | GitHub Actions CI and a tag-triggered release zip |
| Real-browser QA | **Not done.** No automated DOM tests either |
| Firefox / Safari | Not started |
| Live translation API fallback | Not started (MVP is fully offline) |

### Known problems found in review

1. **Untested in a browser.** Selectors, tooltip positioning and the MutationObserver loop have never run on a real page.
2. **Weaving is re-rolled on every page load**, so the same word can flip between English and Spanish between visits.
3. **Graduation counts page loads, not comprehension.** A word can graduate after 10 loads without the user ever hovering it.
4. **Pause and settings changes only apply on the next page load.**
5. **`*.google.com` is excluded in the manifest** as a blunt safety measure; it should become a default blocklist entry the user can edit.
6. **Plural/inflection handling is a one-letter heuristic.** "dogs" becomes singular "perro" with no agreement.
7. **Proper nouns and titles are replaced** ("Time" in "Time Warner").
8. **The popup shows a stale weave rate** after a manual-pace change until the next heartbeat.

Fixed during this session: overlapping background messages could overwrite each other's progress (read-modify-write race); writes are now serialized.

## Timeline

### Phase 0 — Foundation · Dec 16 → Dec 20, 2026
- [x] Commit the MVP, tests, CI, release workflow, issue templates
- [ ] Run `tools/seed_issues.sh --apply` to create labels, milestones and issues (needs `gh auth login` on your machine)
- [ ] Create a GitHub Project board (Backlog / This phase / In progress / Done) and add the issues
- [ ] Turn on Discussions (use it for vocabulary suggestions) and branch protection on `main` (require CI)
- [ ] Add a LICENSE (your call — MIT is typical for a free extension)

### Phase 1 — MVP hardening · Dec 21, 2026 → Jan 17, 2027 (milestone v0.2.0)
- [ ] Load unpacked in Chrome and test on ~10 varied sites (news, wiki, forum, docs, SPA); log every bug as an issue
- [ ] Deterministic weaving: seed per word per day so choices stay stable across visits
- [ ] Broadcast settings changes so pause/pace apply to open tabs immediately
- [ ] Skip proper nouns and heading/nav regions; clamp tooltip to the viewport; support touch
- [ ] Move `*.google.com` exclusion into an editable default blocklist
- [ ] Grow the word list to ~500 words across 5 tiers; check the source's license before importing a frequency list
- [ ] Add jsdom (or Playwright) tests for the replacement logic

### Phase 2 — Learning engine · Jan 18 → Feb 21, 2027 (milestone v0.3.0)
- [ ] Graduation based on engagement (hover/reveal, "I know this") rather than raw page loads
- [ ] Light inflection handling (plurals, common verb endings); decide how to handle gender/number agreement
- [ ] Add common verbs (infinitive forms only to start)
- [ ] Optional MyMemory fallback with a persistent cache; honor the free daily character limit and fail quietly
- [ ] Stats page: words learned over time, active minutes
- [ ] First-run onboarding page explaining the underline/tooltip behavior
- [ ] Share an unlisted beta zip via GitHub Releases for a few testers

### Phase 3 — Cross-browser · Feb 22 → Apr 4, 2027 (milestone v0.4.0)
- [ ] Build script producing `dist/chrome` and `dist/firefox` from one source (per-browser manifest overlay, `webextension-polyfill`)
- [ ] Firefox: confirm current MV3 background and `browser_specific_settings` requirements on MDN, then test and submit to AMO (free)
- [ ] Safari: convert with `xcrun safari-web-extension-converter` (**requires a Mac with Xcode**; App Store distribution needs a paid Apple Developer Program membership)
- [ ] CI builds all targets on every push

### Phase 4 — Polish and public release · Apr 5 → May 16, 2027 (milestone v1.0.0)
- [ ] Second language pair (French or German) to prove the data format
- [ ] Accessibility pass (keyboard, contrast, reduced motion) and privacy policy page on GitHub Pages
- [ ] Store listings: Chrome Web Store (one-time developer registration fee; confirm the amount on the registration page), Firefox AMO, Safari if a Mac is available
- [ ] Tag v1.0.0

### Backlog (unscheduled)
Spaced-repetition review of graduated words; sentence-level weaving; self-hosted LibreTranslate option; per-site pace; import/export of progress; weekly progress summary.

## Free GitHub features this plan uses

| Feature | Used for |
|---|---|
| Issues + Milestones | One milestone per phase; templates for bugs, features, vocabulary fixes |
| Projects | Kanban board across milestones |
| Actions | CI on every push/PR; tag-triggered release zip |
| Releases | Distributing beta builds and the packaged zip |
| Pages | Privacy policy and landing page (the repo is public) |
| Discussions | Vocabulary suggestions and learner feedback |
| Dependabot | Keeps the Actions versions current (add `.github/dependabot.yml` when wanted) |

## Risks and open questions
- **Safari needs a Mac.** Do you have one? If not, Safari moves to "later" or is dropped.
- **Free translation API limits.** MyMemory's anonymous daily cap is small; the bundled list stays the primary source and the cache does the rest.
- **Frequency-list licensing.** Confirm the license of any imported word list and record attribution in the repo.
- **No telemetry by design**, so feedback arrives only through Issues and Discussions.
