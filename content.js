// content.js — runs on every page (see manifest content_scripts).
// Relies on globals from lib/constants.js and lib/storage.js, loaded first.

(function () {
  const SKIP_TAGS = new Set([
    "SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "INPUT", "CODE", "PRE",
    "SELECT", "OPTION", "IFRAME", "SVG", "CANVAS",
  ]);

  let vocabByWord = new Map(); // lowercase en -> { es, pos, tier }
  let settings = null;
  let progress = null;
  let exposedThisLoad = new Set();
  let heartbeatTimer = null;
  let activeTooltip = null;

  init();

  async function init() {
    settings = await getSettings();
    if (settings.paused || isBlockedHost(settings.siteBlocklist)) return;

    progress = await getProgress();

    const vocab = await loadVocab();
    vocabByWord = filterVocabForTier(vocab, progress.unlockedTier);
    if (vocabByWord.size === 0) return;

    weavePage(document.body);
    observeMutations();
    startHeartbeat();
    document.addEventListener("visibilitychange", onVisibilityChange);

    flushExposures();
    setupTooltipDelegation();
  }

  function isBlockedHost(blocklist) {
    if (!Array.isArray(blocklist) || blocklist.length === 0) return false;
    return blocklist.some((host) => location.hostname === host || location.hostname.endsWith("." + host));
  }

  async function loadVocab() {
    const url = chrome.runtime.getURL(`data/${settings.targetLang}-en-frequency.json`);
    try {
      const res = await fetch(url);
      const data = await res.json();
      return data.words || [];
    } catch (err) {
      console.warn("[Weave] could not load bundled vocabulary list", err);
      return [];
    }
  }

  function filterVocabForTier(words, unlockedTier) {
    const map = new Map();
    for (const entry of words) {
      if (entry.tier <= unlockedTier) {
        map.set(entry.en.toLowerCase(), entry);
      }
    }
    return map;
  }

  // --- DOM walking & replacement -------------------------------------------------

  function weavePage(root) {
    const decisions = new Map(); // en word -> boolean (replace or not, decided once per pass)
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (SKIP_TAGS.has(parent.tagName)) return NodeFilter.FILTER_REJECT;
        if (parent.isContentEditable) return NodeFilter.FILTER_REJECT;
        if (parent.closest(".weave-word")) return NodeFilter.FILTER_REJECT;
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });

    const nodes = [];
    let n;
    while ((n = walker.nextNode())) nodes.push(n);

    for (const textNode of nodes) {
      processTextNode(textNode, decisions);
    }
  }

  function processTextNode(textNode, decisions) {
    const text = textNode.nodeValue;
    const wordPattern = /[A-Za-z']+/g;
    let match;
    let lastIndex = 0;
    let hasReplacement = false;
    const frag = document.createDocumentFragment();

    while ((match = wordPattern.exec(text)) !== null) {
      const raw = match[0];
      const lower = raw.toLowerCase();
      const entry = lookupVocab(lower);
      const shouldReplace = entry && decideReplace(lower, entry, decisions);

      if (shouldReplace) {
        frag.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
        frag.appendChild(buildReplacementSpan(raw, lower, entry));
        lastIndex = match.index + raw.length;
        hasReplacement = true;
        exposedThisLoad.add(lower);
      }
    }

    if (hasReplacement) {
      frag.appendChild(document.createTextNode(text.slice(lastIndex)));
      textNode.parentNode.replaceChild(frag, textNode);
    }
  }

  function lookupVocab(lower) {
    if (vocabByWord.has(lower)) return vocabByWord.get(lower);
    // Very small heuristic for simple plurals (cats -> cat). Documented
    // limitation: no real lemmatizer in v1, see README.
    if (lower.endsWith("s") && vocabByWord.has(lower.slice(0, -1))) {
      return vocabByWord.get(lower.slice(0, -1));
    }
    return null;
  }

  function decideReplace(lower, entry, decisions) {
    if (decisions.has(lower)) return decisions.get(lower);

    const wordState = progress.words[lower];
    const graduated = wordState?.graduated;
    const decision = graduated ? true : Math.random() * 100 < progress.weaveRatePercent;
    decisions.set(lower, decision);
    return decision;
  }

  function buildReplacementSpan(originalRaw, lower, entry) {
    const wordState = progress.words[lower];
    const graduated = !!wordState?.graduated;

    const span = document.createElement("span");
    span.className = graduated ? "weave-word weave-graduated" : "weave-word";
    span.textContent = matchCase(originalRaw, entry.es);
    span.dataset.original = originalRaw;
    span.dataset.enKey = lower;
    span.tabIndex = 0;
    return span;
  }

  function matchCase(originalRaw, translated) {
    if (originalRaw === originalRaw.toUpperCase()) return translated.toUpperCase();
    if (originalRaw[0] === originalRaw[0].toUpperCase()) {
      return translated.charAt(0).toUpperCase() + translated.slice(1);
    }
    return translated;
  }

  // --- Dynamic content -------------------------------------------------------

  function observeMutations() {
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE && !node.closest?.(".weave-word")) {
            weavePage(node);
          }
        }
      }
      flushExposures();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  // --- Tooltip UI --------------------------------------------------------------

  function setupTooltipDelegation() {
    document.addEventListener("mouseover", onWordHover);
    document.addEventListener("focusin", onWordHover);
    document.addEventListener("mouseout", maybeHideTooltip);
    document.addEventListener("focusout", maybeHideTooltip);
    document.addEventListener("click", onTooltipClick);
  }

  function onWordHover(e) {
    const span = e.target.closest?.(".weave-word");
    if (!span) return;
    showTooltip(span);
  }

  function maybeHideTooltip(e) {
    const leavingSpan = e.target.closest?.(".weave-word");
    const goingTo = e.relatedTarget;
    if (leavingSpan && (!goingTo || !leavingSpan.contains(goingTo))) {
      hideTooltip();
    }
  }

  function showTooltip(span) {
    hideTooltip();
    const tip = document.createElement("div");
    tip.className = "weave-tooltip";
    const original = document.createElement("div");
    original.className = "weave-tooltip-original";
    original.textContent = span.dataset.original;
    tip.appendChild(original);

    if (!span.classList.contains("weave-graduated")) {
      const actions = document.createElement("div");
      actions.className = "weave-tooltip-actions";
      actions.innerHTML = `
        <button type="button" class="weave-btn weave-btn-know" data-action="know">✓ I know this</button>
        <button type="button" class="weave-btn weave-btn-learning" data-action="learning">↺ still learning</button>
      `;
      tip.appendChild(actions);
    }

    document.body.appendChild(tip);
    positionTooltip(tip, span);
    activeTooltip = { tip, span };
  }

  function positionTooltip(tip, span) {
    const rect = span.getBoundingClientRect();
    tip.style.left = `${rect.left + window.scrollX}px`;
    tip.style.top = `${rect.bottom + window.scrollY + 6}px`;
  }

  function hideTooltip() {
    if (activeTooltip) {
      activeTooltip.tip.remove();
      activeTooltip = null;
    }
  }

  function onTooltipClick(e) {
    const button = e.target.closest?.(".weave-btn");
    if (!button || !activeTooltip) return;
    const lower = activeTooltip.span.dataset.enKey;
    const known = button.dataset.action === "know";
    chrome.runtime.sendMessage({ type: "markWord", word: lower, known }, () => {
      hideTooltip();
    });
  }

  // --- Reporting back to the background worker -------------------------------

  function flushExposures() {
    if (exposedThisLoad.size === 0) return;
    chrome.runtime.sendMessage({ type: "wordsExposed", words: Array.from(exposedThisLoad) });
    exposedThisLoad = new Set();
  }

  function startHeartbeat() {
    sendHeartbeatIfActive();
    heartbeatTimer = setInterval(sendHeartbeatIfActive, WEAVE.HEARTBEAT_INTERVAL_MS);
  }

  function sendHeartbeatIfActive() {
    if (document.hidden || !document.hasFocus()) return;
    chrome.runtime.sendMessage({ type: "heartbeat" }, (response) => {
      if (response?.progress) progress = { ...progress, ...response.progress };
    });
  }

  function onVisibilityChange() {
    if (document.hidden && heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    } else if (!document.hidden && !heartbeatTimer) {
      startHeartbeat();
    }
  }
})();
