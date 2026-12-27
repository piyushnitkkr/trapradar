/**
 * Dark Pattern & Hidden Renewal Radar — Content Script Orchestrator
 *
 * Handles URL gating for checkout/pricing/signup pages, snapshots initially
 * checked boxes on load, runs debounced MutationObserver scans, and coordinates
 * with background/service-worker.js for cached Firestore community scores.
 */
(function initContentScript() {
  if (window.__dprContentScriptLoaded) return;
  window.__dprContentScriptLoaded = true;

  const detectors = globalThis.DPRDetectors;
  const BannerClass = globalThis.DPRBanner && globalThis.DPRBanner.RadarBanner;
  const OverlayClass = globalThis.DPRBanner && globalThis.DPRBanner.HighlightOverlay;
  const HIGHLIGHT_HOST_ID = (globalThis.DPRBanner && globalThis.DPRBanner.HIGHLIGHT_HOST_ID) || "dark-pattern-radar-highlights";
  if (!detectors || !BannerClass) return;

  const overlay = OverlayClass ? new OverlayClass() : null;
  const elementRegistry = new Map();
  let highlightAllActive = false;

  const CHECKOUT_GATE_RE = /(pricing|price|checkout|cart|subscribe|subscription|signup|sign-up|register|billing|payment|plan|plans|trial|order|upgrade|renew|membership|paywall|account)/i;

  const initialCheckedSet = new Set();
  function captureInitialCheckboxes() {
    document
      .querySelectorAll('input[type="checkbox"], [role="checkbox"], [role="switch"]')
      .forEach((cb) => {
        const checked = cb.tagName === "INPUT"
          ? cb.checked || cb.defaultChecked
          : cb.getAttribute("aria-checked") === "true";
        if (checked) {
          initialCheckedSet.add(cb);
        }
      });
  }
  captureInitialCheckboxes();

  const hostname = detectors.canonicalizeHostname(window.location.href);
  let lastFindings = [];
  let lastCommunity = null;
  let dismissedForSession = false;
  let reportedRecently = false;
  let autoScanCached = true;
  let ignoredDomainsCached = [];
  let lastHref = window.location.href;
  let scanTimer = null;
  let lastScanAt = 0;

  function sendRuntimeMessage(payload) {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage(payload, (response) => {
          if (chrome.runtime.lastError) {
            resolve({ ok: false, error: chrome.runtime.lastError.message });
            return;
          }
          resolve(response || { ok: false });
        });
      } catch (err) {
        resolve({ ok: false, error: String(err && err.message ? err.message : err) });
      }
    });
  }

  function isCandidatePage() {
    if (window.location.protocol === "file:") return true;
    const pathAndTitle = `${window.location.pathname} ${document.title || ""}`;
    if (CHECKOUT_GATE_RE.test(pathAndTitle)) return true;

    // Also gate on obvious checkout/subscription DOM signals
    const hasPasswordOrCard = Boolean(
      document.querySelector('input[autocomplete^="cc-"], input[name*="card" i], input[name*="cvv" i]')
    );
    if (hasPasswordOrCard) return true;

    const bodyText = (document.body && document.body.innerText ? document.body.innerText.slice(0, 6000) : "");
    return /\b(auto-?renew|recurring\s+charge|start\s+(?:your\s+)?free\s+trial|cancel\s+anytime|billing\s+cycle)\b/i.test(bodyText);
  }

  function locateFinding(findingId) {
    if (!overlay || !findingId) return false;
    const el = elementRegistry.get(findingId);
    const finding = lastFindings.find((f) => f.id === findingId);
    if (!el || !finding) return false;
    const label = finding.category.replace(/_/g, " ").toUpperCase();
    return overlay.spotlight(el, label, finding.severity);
  }

  function applyHighlightAll(active) {
    highlightAllActive = Boolean(active);
    if (!overlay) return;
    if (!highlightAllActive) {
      overlay.clear();
      return;
    }
    const items = [];
    for (const f of lastFindings) {
      const el = elementRegistry.get(f.id);
      if (!el) continue;
      items.push({
        el,
        label: f.category.replace(/_/g, " ").toUpperCase(),
        severity: f.severity
      });
    }
    overlay.setPersistent(items);
  }

  const banner = new BannerClass({
    onDismiss: () => {
      dismissedForSession = true;
      applyHighlightAll(false);
    },
    onLocate: (findingId) => {
      locateFinding(findingId);
    },
    onToggleHighlightAll: (active) => {
      applyHighlightAll(active);
    },
    onIgnore: async () => {
      if (!hostname) return;
      await sendRuntimeMessage({ type: "IGNORE_DOMAIN", hostname });
      applyHighlightAll(false);
      banner.remove();
      dismissedForSession = true;
    },
    onReport: async () => {
      if (!hostname) return;
      const flags = detectors.summarizeCategories(lastFindings);
      const res = await sendRuntimeMessage({
        type: "SUBMIT_REPORT",
        hostname,
        flags,
        localFindings: lastFindings
      });

      if (res && res.ok) {
        reportedRecently = true;
        lastCommunity = {
          ...(lastCommunity || {}),
          ok: true,
          localOnly: false,
          fromCache: false,
          data: res.data,
          reportedRecently: true
        };
        banner.render({
          hostname,
          findings: lastFindings,
          community: lastCommunity,
          reportedRecently: true,
          forceShow: true,
          statusMessage: "Thanks! Anonymized report added to community radar."
        });
      } else {
        banner.render({
          hostname,
          findings: lastFindings,
          community: lastCommunity,
          reportedRecently: Boolean(res && res.cooldown),
          forceShow: true,
          statusMessage: (res && res.error) || "Could not submit report right now.",
          statusIsError: true
        });
      }
    }
  });

  async function runScan(options = {}) {
    const manual = Boolean(options.manual);
    const now = Date.now();
    if (!manual && now - lastScanAt < 800) return;
    lastScanAt = now;

    const status = await sendRuntimeMessage({ type: "GET_STATUS_FOR_DOMAIN", hostname });
    ignoredDomainsCached = (status && status.ignoredDomains) || [];
    autoScanCached = status && status.autoScanEnabled !== undefined ? status.autoScanEnabled : true;
    reportedRecently = Boolean(status && status.reportedRecently);

    if (!manual) {
      if (!autoScanCached) return;
      if (hostname && ignoredDomainsCached.includes(hostname)) return;
      if (!isCandidatePage()) return;
    }

    lastFindings = detectors.runAllDetectors({
      doc: document,
      win: window,
      initialCheckedSet,
      elementRegistry
    });

    if (highlightAllActive) {
      applyHighlightAll(true);
    }

    lastCommunity = await sendRuntimeMessage({
      type: "GET_DOMAIN_SCORE",
      hostname,
      forceRefresh: Boolean(options.forceRefresh)
    });

    if (lastCommunity && typeof lastCommunity.reportedRecently === "boolean") {
      reportedRecently = lastCommunity.reportedRecently;
    }

    await sendRuntimeMessage({
      type: "UPDATE_BADGE",
      localFindings: lastFindings,
      communityData: lastCommunity && lastCommunity.data ? lastCommunity.data : null
    });

    if (manual || !dismissedForSession) {
      banner.render({
        hostname,
        findings: lastFindings,
        community: lastCommunity,
        reportedRecently,
        highlightAllActive,
        forceShow: manual
      });
    }

    return {
      ok: true,
      hostname,
      findings: lastFindings,
      community: lastCommunity,
      reportedRecently,
      highlightAllActive
    };
  }

  function scheduleScan() {
    if (scanTimer) clearTimeout(scanTimer);
    scanTimer = setTimeout(() => {
      runScan({ manual: false });
    }, 900);
  }

  // Observe dynamic SPA / checkout modal mutations while ignoring our own Shadow DOM host
  const observer = new MutationObserver((mutations) => {
    // Fast path: skip scheduling when auto-scan is paused or this domain is ignored
    if (!autoScanCached || (hostname && ignoredDomainsCached.includes(hostname))) return;

    const relevant = mutations.some((m) => {
      const target = m.target;
      if (!target || target.nodeType !== 1) return false;
      if (target.id === detectors.BANNER_HOST_ID || target.id === HIGHLIGHT_HOST_ID) return false;
      if (target.closest && (target.closest(`#${detectors.BANNER_HOST_ID}`) || target.closest(`#${HIGHLIGHT_HOST_ID}`))) return false;
      return m.addedNodes.length > 0;
    });
    if (relevant) scheduleScan();
  });

  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
  }

  // Keep cached settings in sync when changed from popup or another tab
  if (chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== "local") return;
      if (changes.dpr_auto_scan_enabled) {
        autoScanCached = changes.dpr_auto_scan_enabled.newValue !== false;
      }
      if (changes.dpr_ignored_domains_v1) {
        ignoredDomainsCached = Array.isArray(changes.dpr_ignored_domains_v1.newValue)
          ? changes.dpr_ignored_domains_v1.newValue
          : [];
      }
      if (changes.dpr_reported_domains_v1 && hostname) {
        const map = changes.dpr_reported_domains_v1.newValue || {};
        if (!map[hostname]) reportedRecently = false;
      }
    });
  }

  // Detect SPA navigation (history pushState / popstate / hashchange)
  function checkRouteChange() {
    if (window.location.href !== lastHref) {
      lastHref = window.location.href;
      dismissedForSession = false;
      captureInitialCheckboxes();
      scheduleScan();
    }
  }
  window.addEventListener("popstate", checkRouteChange);
  window.addEventListener("hashchange", checkRouteChange);

  // Run initial scan after idle load
  runScan({ manual: false });

  // Respond to popup requests
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || !message.type) return false;

    if (message.type === "GET_PAGE_STATE") {
      sendResponse({
        ok: true,
        hostname,
        isLocalFile: window.location.protocol === "file:",
        findings: lastFindings,
        community: lastCommunity,
        reportedRecently,
        highlightAllActive
      });
      return false;
    }

    if (message.type === "LOCATE_FINDING") {
      const ok = locateFinding(message.findingId);
      sendResponse({ ok });
      return false;
    }

    if (message.type === "TOGGLE_HIGHLIGHT_ALL") {
      applyHighlightAll(Boolean(message.active));
      if (!dismissedForSession && (lastFindings.length > 0 || (lastCommunity && lastCommunity.data && lastCommunity.data.totalReports > 0))) {
        banner.render({
          hostname,
          findings: lastFindings,
          community: lastCommunity,
          reportedRecently,
          highlightAllActive
        });
      }
      sendResponse({ ok: true, highlightAllActive });
      return false;
    }

    if (message.type === "SCAN_PAGE") {
      dismissedForSession = false;
      runScan({ manual: true, forceRefresh: Boolean(message.forceRefresh) }).then((result) => {
        sendResponse(result || { ok: true, hostname, findings: lastFindings, community: lastCommunity, reportedRecently });
      });
      return true;
    }

    if (message.type === "COMMUNITY_UPDATED") {
      lastCommunity = message.community || lastCommunity;
      reportedRecently = Boolean(message.reportedRecently);
      if (!dismissedForSession && (lastFindings.length > 0 || (lastCommunity && lastCommunity.data && lastCommunity.data.totalReports > 0))) {
        banner.render({
          hostname,
          findings: lastFindings,
          community: lastCommunity,
          reportedRecently
        });
      }
      sendResponse({ ok: true });
      return false;
    }

    return false;
  });
})();
