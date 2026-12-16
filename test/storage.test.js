const test = require("node:test");
const assert = require("node:assert/strict");

// lib/storage.js reads the global `WEAVE`, exactly as it does in the extension.
global.WEAVE = require("../lib/constants.js").WEAVE;
const { computeWeaveRatePercent, computeUnlockedTier, formatMinutes } = require("../lib/storage.js");

const auto = { manualWeaveRatePercent: null, weaveCeilingPercent: 35 };

test("weave rate starts at the base percentage", () => {
  assert.equal(computeWeaveRatePercent(0, auto), WEAVE.WEAVE_BASE_PERCENT);
});

test("weave rate rises one step per WEAVE_STEP_MINUTES", () => {
  const minutes = WEAVE.WEAVE_STEP_MINUTES * 3;
  assert.equal(
    computeWeaveRatePercent(minutes, auto),
    WEAVE.WEAVE_BASE_PERCENT + 3 * WEAVE.WEAVE_STEP_PERCENT
  );
});

test("weave rate does not step before a full interval has passed", () => {
  assert.equal(
    computeWeaveRatePercent(WEAVE.WEAVE_STEP_MINUTES - 0.1, auto),
    WEAVE.WEAVE_BASE_PERCENT
  );
});

test("weave rate is capped at the user's ceiling", () => {
  assert.equal(computeWeaveRatePercent(100000, { ...auto, weaveCeilingPercent: 20 }), 20);
});

test("a manual override wins over the automatic curve", () => {
  assert.equal(computeWeaveRatePercent(100000, { ...auto, manualWeaveRatePercent: 7 }), 7);
  assert.equal(computeWeaveRatePercent(0, { ...auto, manualWeaveRatePercent: 0 }), 0);
});

test("tier 1 is unlocked immediately and a new tier unlocks per TIER_UNLOCK_MINUTES", () => {
  assert.equal(computeUnlockedTier(0), 1);
  assert.equal(computeUnlockedTier(WEAVE.TIER_UNLOCK_MINUTES - 1), 1);
  assert.equal(computeUnlockedTier(WEAVE.TIER_UNLOCK_MINUTES), 2);
  assert.equal(computeUnlockedTier(WEAVE.TIER_UNLOCK_MINUTES * 2), 3);
});

test("formatMinutes renders minutes and hours", () => {
  assert.equal(formatMinutes(0), "0m");
  assert.equal(formatMinutes(45), "45m");
  assert.equal(formatMinutes(60), "1h 0m");
  assert.equal(formatMinutes(125), "2h 5m");
});
