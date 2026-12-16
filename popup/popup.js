const LANG_LABELS = { es: "Spanish" };

async function render() {
  const [settings, progress] = await Promise.all([getSettings(), getProgress()]);

  document.getElementById("targetLangLabel").textContent = LANG_LABELS[settings.targetLang] || settings.targetLang;

  const rate = Math.round(progress.weaveRatePercent);
  document.getElementById("weaveRateValue").textContent = `${rate}%`;

  const ceiling = settings.weaveCeilingPercent || WEAVE.WEAVE_CEILING_PERCENT;
  const fillPercent = Math.min(100, (rate / ceiling) * 100);
  document.getElementById("stitchFill").style.width = `${fillPercent}%`;

  document.getElementById("tierValue").textContent = progress.unlockedTier;
  document.getElementById("activeTimeValue").textContent = formatMinutes(progress.activeMinutes);

  const graduatedCount = Object.values(progress.words).filter((w) => w.graduated).length;
  document.getElementById("graduatedValue").textContent = graduatedCount;

  document.getElementById("pauseToggle").checked = !settings.paused;
}

document.getElementById("pauseToggle").addEventListener("change", async (e) => {
  await setSettings({ paused: !e.target.checked });
});

document.getElementById("openOptions").addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});

render();
