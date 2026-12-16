// Shared constants. Loaded as a classic script (no imports/exports) so the
// same file works unmodified in the service worker (via importScripts),
// content scripts, and plain extension pages (via <script src>).
//
// Tune the learning curve here without touching logic elsewhere.
const WEAVE = {
  // --- Weave rate curve (% of eligible words replaced per page) ---
  WEAVE_BASE_PERCENT: 2,        // starting replacement rate
  WEAVE_STEP_PERCENT: 1,        // increase per step
  WEAVE_STEP_MINUTES: 30,       // active minutes per step
  WEAVE_CEILING_PERCENT: 35,    // default max (user-adjustable in options)

  // --- Vocabulary tier unlocking ---
  TIER_UNLOCK_MINUTES: 180,     // active minutes between unlocking new tiers

  // --- Word graduation (when the tooltip-assisted phase ends) ---
  GRADUATION_EXPOSURES: 10,     // page views containing the word before auto-graduating

  // --- Heartbeat ---
  HEARTBEAT_INTERVAL_MS: 15000, // how often the content script reports active time
  HEARTBEAT_MINUTES: 15 / 60,   // active minutes credited per heartbeat

  // --- Storage keys ---
  STORAGE_KEY_SETTINGS: "weaveSettings",
  STORAGE_KEY_PROGRESS: "weaveProgress",

  DEFAULT_LANG: "es",
};

// Allow the pure helpers in lib/storage.js to be unit-tested under Node.
if (typeof module !== "undefined" && module.exports) {
  module.exports = { WEAVE };
}
