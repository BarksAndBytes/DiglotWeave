#!/usr/bin/env bash
# Creates the labels, milestones and issues described in ROADMAP.md using the GitHub CLI.
#
#   tools/seed_issues.sh            # dry run: prints what it would do
#   tools/seed_issues.sh --apply    # actually creates everything
#
# Requires: gh (https://cli.github.com) signed in with `gh auth login`.
# Run it once. Running --apply twice will create duplicate issues (labels are safe to repeat).
set -euo pipefail

APPLY=0
[[ "${1:-}" == "--apply" ]] && APPLY=1
REPO="${REPO:-BarksAndBytes/DiglotWeave}"

run() {
  if (( APPLY )); then
    "$@"
  else
    printf 'DRY RUN: '; printf '%q ' "$@"; echo
  fi
}

label()     { run gh label create "$1" --repo "$REPO" --color "$2" --description "$3" --force; }
milestone() { run gh api "repos/$REPO/milestones" -f title="$1" -f due_on="$2" -f description="$3"; }
issue()     { run gh issue create --repo "$REPO" --title "$1" --milestone "$2" --label "$3" --body "$4"; }

# --- Labels (bug and enhancement already exist on new repos) ---
label vocabulary      0e8a16 "Word list and translation fixes"
label learning-engine 5319e7 "Weave rate, tiers, graduation"
label testing         fbca04 "Tests and QA"
label firefox         e99695 "Firefox support"
label safari          c5def5 "Safari support"

# --- Milestones ---
M1="v0.2.0 MVP hardening"
M2="v0.3.0 Learning engine"
M3="v0.4.0 Cross-browser"
M4="v1.0.0 Public release"
milestone "$M1" "2027-01-17T23:59:59Z" "Real-browser QA, stable weaving, bigger word list"
milestone "$M2" "2027-02-21T23:59:59Z" "Engagement-based graduation, inflections, API fallback, stats"
milestone "$M3" "2027-04-04T23:59:59Z" "Firefox and Safari builds from one source"
milestone "$M4" "2027-05-16T23:59:59Z" "Second language, accessibility, store listings"

# --- v0.2.0 ---
issue "QA the MVP in Chrome on ~10 varied sites" "$M1" "testing" "Load unpacked and try news, wiki, forum, docs and SPA sites. File a bug per problem found."
issue "Make weaving deterministic per word per day" "$M1" "learning-engine,enhancement" "Currently re-rolled on every page load, so a word can flip between languages between visits. Seed by word + date."
issue "Apply pause/pace changes to open tabs immediately" "$M1" "enhancement" "Settings only take effect on the next page load. Broadcast changes to content scripts."
issue "Skip proper nouns and heading/nav regions; clamp tooltip to viewport" "$M1" "bug" "Titles like 'Time Warner' get replaced; tooltips can overflow the viewport; no touch support."
issue "Replace the *.google.com manifest exclusion with an editable default blocklist" "$M1" "enhancement" "Move the blunt exclusion into settings so users can change it."
issue "Grow the word list to ~500 words across 5 tiers" "$M1" "vocabulary" "Check the license of any imported frequency list and record attribution."
issue "Add jsdom or Playwright tests for the replacement logic" "$M1" "testing" "Content script currently has no automated tests."

# --- v0.3.0 ---
issue "Graduate words on engagement, not page loads" "$M2" "learning-engine" "A word can graduate after 10 page loads without the user ever revealing it."
issue "Light inflection handling (plurals, common verb endings)" "$M2" "learning-engine" "Replace the one-letter plural heuristic; decide how to treat gender/number agreement."
issue "Optional MyMemory fallback with persistent cache" "$M2" "enhancement" "Only for words outside the bundled list; respect the free daily limit and fail quietly."
issue "Stats page: words learned and active minutes over time" "$M2" "enhancement" "Local only, no telemetry."

# --- v0.4.0 ---
issue "Build script producing dist/chrome and dist/firefox" "$M3" "firefox,enhancement" "Per-browser manifest overlay plus webextension-polyfill."
issue "Firefox: test and submit to AMO" "$M3" "firefox" "Confirm current MV3 background requirements on MDN first."
issue "Safari: convert with safari-web-extension-converter" "$M3" "safari" "Requires a Mac with Xcode; App Store distribution needs a paid Apple Developer Program membership."

# --- v1.0.0 ---
issue "Second language pair (French or German)" "$M4" "vocabulary" "Proves the data format and enables the disabled language options."
issue "Accessibility pass and privacy policy page on GitHub Pages" "$M4" "enhancement" "Keyboard, contrast, reduced motion; policy is required by the stores."

if (( ! APPLY )); then
  echo
  echo "Dry run only. Re-run with --apply to create these on $REPO."
fi
