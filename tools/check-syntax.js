// Syntax-check every JS file that ships in the extension. Used by CI and `npm run check`.
const { spawnSync } = require("node:child_process");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const files = [
  "background.js",
  "content.js",
  "lib/constants.js",
  "lib/storage.js",
  "popup/popup.js",
  "options/options.js",
];

let failed = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, ["--check", path.join(root, f)], { encoding: "utf8" });
  if (r.status === 0) {
    console.log(`ok    ${f}`);
  } else {
    failed += 1;
    console.error(`FAIL  ${f}\n${r.stderr}`);
  }
}
process.exit(failed ? 1 : 0);
