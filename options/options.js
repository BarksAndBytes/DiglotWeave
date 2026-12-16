async function render() {
  const settings = await getSettings();

  document.getElementById("targetLang").value = settings.targetLang;

  const isManual = typeof settings.manualWeaveRatePercent === "number";
  document.getElementById("paceAuto").checked = !isManual;
  document.getElementById("paceManual").checked = isManual;
  document.getElementById("manualSlider").value = isManual ? settings.manualWeaveRatePercent : 10;
  document.getElementById("manualValue").textContent = `${document.getElementById("manualSlider").value}%`;
  document.getElementById("manualRow").style.opacity = isManual ? "1" : "0.4";
  document.getElementById("manualSlider").disabled = !isManual;

  document.getElementById("ceilingSlider").value = settings.weaveCeilingPercent;
  document.getElementById("ceilingValue").textContent = `${settings.weaveCeilingPercent}%`;

  document.getElementById("blocklist").value = (settings.siteBlocklist || []).join("\n");
}

document.getElementById("targetLang").addEventListener("change", async (e) => {
  await setSettings({ targetLang: e.target.value });
});

document.querySelectorAll('input[name="paceMode"]').forEach((radio) => {
  radio.addEventListener("change", async (e) => {
    const manual = e.target.value === "manual";
    document.getElementById("manualRow").style.opacity = manual ? "1" : "0.4";
    document.getElementById("manualSlider").disabled = !manual;
    if (manual) {
      await setSettings({ manualWeaveRatePercent: Number(document.getElementById("manualSlider").value) });
    } else {
      await setSettings({ manualWeaveRatePercent: null });
    }
  });
});

document.getElementById("manualSlider").addEventListener("input", (e) => {
  document.getElementById("manualValue").textContent = `${e.target.value}%`;
});
document.getElementById("manualSlider").addEventListener("change", async (e) => {
  await setSettings({ manualWeaveRatePercent: Number(e.target.value) });
});

document.getElementById("ceilingSlider").addEventListener("input", (e) => {
  document.getElementById("ceilingValue").textContent = `${e.target.value}%`;
});
document.getElementById("ceilingSlider").addEventListener("change", async (e) => {
  await setSettings({ weaveCeilingPercent: Number(e.target.value) });
});

document.getElementById("saveBlocklist").addEventListener("click", async () => {
  const hosts = document
    .getElementById("blocklist")
    .value.split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  await setSettings({ siteBlocklist: hosts });
  showStatus(`Saved ${hosts.length} site${hosts.length === 1 ? "" : "s"} to leave alone.`);
});

document.getElementById("exportWords").addEventListener("click", async () => {
  const progress = await getProgress();
  const rows = Object.entries(progress.words).map(([word, state]) => ({ word, ...state }));
  const blob = new Blob([JSON.stringify(rows, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "weave-word-list.json";
  a.click();
  URL.revokeObjectURL(url);
  showStatus(`Exported ${rows.length} words.`);
});

document.getElementById("resetProgress").addEventListener("click", async () => {
  const confirmed = confirm("Reset all learning progress? This clears your weave rate, vocabulary tier, and word history. This cannot be undone.");
  if (!confirmed) return;
  await resetProgress();
  showStatus("Progress reset.");
});

function showStatus(message) {
  const el = document.getElementById("dataStatus");
  el.textContent = message;
  setTimeout(() => {
    if (el.textContent === message) el.textContent = "";
  }, 4000);
}

render();
