const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));

function exists(rel) {
  return fs.existsSync(path.join(root, rel));
}

test("every file the manifest references exists", () => {
  const refs = [
    ...Object.values(manifest.icons),
    ...Object.values(manifest.action.default_icon),
    manifest.action.default_popup,
    manifest.background.service_worker,
    manifest.options_page,
    ...manifest.content_scripts.flatMap((c) => [...c.js, ...(c.css || [])]),
  ];
  for (const rel of refs) assert.ok(exists(rel), `manifest references missing file: ${rel}`);
});

test("manifest is Manifest V3 with the minimal permission set", () => {
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.permissions, ["storage"]);
});

for (const file of fs.readdirSync(path.join(root, "data")).filter((f) => f.endsWith("-frequency.json"))) {
  test(`vocabulary list ${file} is well-formed`, () => {
    const data = JSON.parse(fs.readFileSync(path.join(root, "data", file), "utf8"));
    assert.ok(Array.isArray(data.words) && data.words.length > 0, "words must be a non-empty array");

    const seen = new Set();
    for (const w of data.words) {
      assert.equal(typeof w.en, "string");
      assert.equal(typeof w.es === "string" ? w.es : w[data.targetLang], w.es, "translation must be a string");
      assert.ok(w.es.length > 0, `empty translation for "${w.en}"`);
      assert.ok(Number.isInteger(w.tier) && w.tier >= 1, `bad tier for "${w.en}"`);
      assert.ok(!seen.has(w.en.toLowerCase()), `duplicate word "${w.en}"`);
      seen.add(w.en.toLowerCase());
    }

    // Tiers must be contiguous from 1 so a tier never unlocks with nothing in it.
    const tiers = [...new Set(data.words.map((w) => w.tier))].sort((a, b) => a - b);
    tiers.forEach((t, i) => assert.equal(t, i + 1, "tiers must be contiguous starting at 1"));
  });
}
