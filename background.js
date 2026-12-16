importScripts("lib/constants.js", "lib/storage.js");

// --- First install: seed defaults ---
chrome.runtime.onInstalled.addListener(async () => {
  const settings = await getSettings();
  const progress = await getProgress();
  await setSettings(settings);
  await setProgress(progress);
});

// --- Central message handling ---
// All progress writes go through this one worker. Each handler is a
// read-modify-write on chrome.storage, and handlers are async, so two
// overlapping messages (e.g. a heartbeat and an exposure report from
// different tabs) could each read the same snapshot and one would overwrite
// the other. `enqueue` runs the mutating handlers strictly one at a time.
let writeQueue = Promise.resolve();
function enqueue(task) {
  const run = writeQueue.then(task, task);
  writeQueue = run.catch(() => {}); // keep the chain alive after a failure
  return run;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message).then(sendResponse);
  return true; // keep the message channel open for the async response
});

async function handleMessage(message) {
  switch (message?.type) {
    case "heartbeat":
      return enqueue(onHeartbeat);
    case "wordsExposed":
      return enqueue(() => onWordsExposed(message.words || []));
    case "markWord":
      return enqueue(() => onMarkWord(message.word, message.known));
    case "getState":
      return getState();
    default:
      return { ok: false, error: "unknown message type" };
  }
}

async function getState() {
  const [settings, progress] = await Promise.all([getSettings(), getProgress()]);
  return { settings, progress };
}

async function onHeartbeat() {
  const [settings, progress] = await Promise.all([getSettings(), getProgress()]);
  progress.activeMinutes += WEAVE.HEARTBEAT_MINUTES;
  progress.weaveRatePercent = computeWeaveRatePercent(progress.activeMinutes, settings);
  progress.unlockedTier = computeUnlockedTier(progress.activeMinutes);
  await setProgress(progress);
  return { ok: true, progress };
}

async function onWordsExposed(words) {
  const progress = await getProgress();
  for (const word of words) {
    const entry = progress.words[word] || { exposures: 0, knownByUser: null, graduated: false };
    entry.exposures += 1;
    if (!entry.graduated && entry.knownByUser !== false && entry.exposures >= WEAVE.GRADUATION_EXPOSURES) {
      entry.graduated = true;
    }
    progress.words[word] = entry;
  }
  await setProgress(progress);
  return { ok: true };
}

async function onMarkWord(word, known) {
  const progress = await getProgress();
  const entry = progress.words[word] || { exposures: 0, knownByUser: null, graduated: false };
  entry.knownByUser = known;
  if (known) {
    entry.graduated = true;
  } else {
    // "still learning" — un-graduate and soften the exposure count so it
    // takes a bit longer to auto-graduate again.
    entry.graduated = false;
    entry.exposures = Math.floor(entry.exposures / 2);
  }
  progress.words[word] = entry;
  await setProgress(progress);
  return { ok: true, entry };
}
