// Shared storage helpers. Classic script — relies on the global `WEAVE`
// constants object and the `chrome` (or `browser`) extension APIs already
// being available in whichever context includes this file.

const weaveApi =
  typeof chrome !== "undefined" ? chrome : typeof browser !== "undefined" ? browser : null;

function defaultSettings() {
  return {
    targetLang: WEAVE.DEFAULT_LANG,
    paused: false,
    manualWeaveRatePercent: null, // null = automatic curve
    weaveCeilingPercent: WEAVE.WEAVE_CEILING_PERCENT,
    siteBlocklist: [], // hostnames the extension should never touch
  };
}

function defaultProgress() {
  return {
    activeMinutes: 0,
    unlockedTier: 1,
    weaveRatePercent: WEAVE.WEAVE_BASE_PERCENT,
    words: {}, // en word -> { exposures, knownByUser, graduated }
  };
}

function getSettings() {
  return new Promise((resolve) => {
    weaveApi.storage.sync.get([WEAVE.STORAGE_KEY_SETTINGS], (result) => {
      resolve({ ...defaultSettings(), ...(result[WEAVE.STORAGE_KEY_SETTINGS] || {}) });
    });
  });
}

function setSettings(partial) {
  return getSettings().then((current) => {
    const next = { ...current, ...partial };
    return new Promise((resolve) => {
      weaveApi.storage.sync.set({ [WEAVE.STORAGE_KEY_SETTINGS]: next }, () => resolve(next));
    });
  });
}

function getProgress() {
  return new Promise((resolve) => {
    weaveApi.storage.local.get([WEAVE.STORAGE_KEY_PROGRESS], (result) => {
      const stored = result[WEAVE.STORAGE_KEY_PROGRESS] || {};
      const merged = { ...defaultProgress(), ...stored };
      merged.words = { ...(stored.words || {}) };
      resolve(merged);
    });
  });
}

function setProgress(progress) {
  return new Promise((resolve) => {
    weaveApi.storage.local.set({ [WEAVE.STORAGE_KEY_PROGRESS]: progress }, () => resolve(progress));
  });
}

function resetProgress() {
  return setProgress(defaultProgress());
}

// Pure function: derive the weave rate (%) from accumulated active minutes
// and any manual override / ceiling the user has set.
function computeWeaveRatePercent(activeMinutes, settings) {
  if (typeof settings.manualWeaveRatePercent === "number") {
    return settings.manualWeaveRatePercent;
  }
  const ceiling = settings.weaveCeilingPercent ?? WEAVE.WEAVE_CEILING_PERCENT;
  const steps = Math.floor(activeMinutes / WEAVE.WEAVE_STEP_MINUTES);
  const raw = WEAVE.WEAVE_BASE_PERCENT + steps * WEAVE.WEAVE_STEP_PERCENT;
  return Math.min(raw, ceiling);
}

// Pure function: derive which vocabulary tier is unlocked from active minutes.
function computeUnlockedTier(activeMinutes) {
  return 1 + Math.floor(activeMinutes / WEAVE.TIER_UNLOCK_MINUTES);
}

function formatMinutes(totalMinutes) {
  const mins = Math.round(totalMinutes);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h <= 0) return `${m}m`;
  return `${h}h ${m}m`;
}

// Allow the pure helpers to be unit-tested under Node (see test/).
if (typeof module !== "undefined" && module.exports) {
  module.exports = { computeWeaveRatePercent, computeUnlockedTier, formatMinutes };
}
