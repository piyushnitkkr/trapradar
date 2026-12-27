/**
 * Dark Pattern & Hidden Renewal Radar — Interactive Popup Controller
 */

const GAUGE_CIRCUMFERENCE = 2 * Math.PI * 26;

const els = {
  statusDot: document.getElementById("statusDot"),
  domainLabel: document.getElementById("domainLabel"),
  modeBadge: document.getElementById("modeBadge"),
  gaugeFill: document.getElementById("gaugeFill"),
  riskScoreValue: document.getElementById("riskScoreValue"),
  riskLabel: document.getElementById("riskLabel"),
  riskSummaryPill: document.getElementById("riskSummaryPill"),
  riskDesc: document.getElementById("riskDesc"),
  cacheMeta: document.getElementById("cacheMeta"),
  refreshScoreBtn: document.getElementById("refreshScoreBtn"),
  communitySummary: document.getElementById("communitySummary"),
  lastReportedLabel: document.getElementById("lastReportedLabel"),
  statTotal: document.getElementById("statTotal"),
  statAutoRenew: document.getElementById("statAutoRenew"),
  statCancel: document.getElementById("statCancel"),
  statFinePrint: document.getElementById("statFinePrint"),
  statPreChecked: document.getElementById("statPreChecked"),
  localCountPill: document.getElementById("localCountPill"),
  filterRow: document.getElementById("filterRow"),
  localFindingsContainer: document.getElementById("localFindingsContainer"),
  flagAutoRenew: document.getElementById("flagAutoRenew"),
  flagCancelFriction: document.getElementById("flagCancelFriction"),
  flagFinePrint: document.getElementById("flagFinePrint"),
  flagPreChecked: document.getElementById("flagPreChecked"),
  reportBtn: document.getElementById("reportBtn"),
  scanBtn: document.getElementById("scanBtn"),
  highlightAllBtn: document.getElementById("highlightAllBtn"),
  autoScanToggle: document.getElementById("autoScanToggle"),
  clearBtn: document.getElementById("clearBtn"),
  statusToast: document.getElementById("statusToast")
};

let activeTab = null;
let currentHostname = null;
let currentFindings = [];
let currentCommunity = null;
let firebaseConfigured = false;
let reportedRecently = false;
let activeFilter = "all";
let openFindingIds = new Set();
let initializedOpen = false;
let highlightAllActive = false;

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function showToast(msg, isError = false) {
  els.statusToast.textContent = msg;
  els.statusToast.classList.toggle("error", Boolean(isError));
  els.statusToast.hidden = false;
}

function hideToast() {
  els.statusToast.hidden = true;
}

function canonicalizeHostname(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
    if (!host || host === "localhost" || /^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return null;
    return host;
  } catch {
    return null;
  }
}

function sendRuntime(message) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(message, (response) => {
      if (chrome.runtime.lastError) {
        resolve({ ok: false, error: chrome.runtime.lastError.message });
        return;
      }
      resolve(response || { ok: false });
    });
  });
}

function sendToTab(tabId, message) {
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(tabId, message, (response) => {
      if (chrome.runtime.lastError) {
        resolve({ ok: false, error: chrome.runtime.lastError.message });
        return;
      }
      resolve(response || { ok: false });
    });
  });
}

async function ensureContentScriptAndScan(tabId) {
  let res = await sendToTab(tabId, { type: "SCAN_PAGE" });
  if (res && res.ok) return res;

  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["config.js", "content/detectors.js", "content/banner.js", "content/content.js"]
    });
    res = await sendToTab(tabId, { type: "SCAN_PAGE" });
    return res;
  } catch {
    return { ok: false, error: "This page cannot be scanned (browser internal page or restricted URL)." };
  }
}

function computeRisk(findings, communityData) {
  let score = 0;
  for (const f of findings || []) {
    if (f.severity === "high") score += 24;
    else if (f.severity === "medium") score += 12;
    else score += 6;
  }
  const reports = communityData && Number(communityData.totalReports) ? Number(communityData.totalReports) : 0;
  if (reports > 0) {
    score += Math.min(25, Math.round(6 + Math.log2(reports + 1) * 5));
  }
  score = Math.min(100, score);
  const level = score >= 60 ? "high" : score >= 25 ? "medium" : "low";
  const label = score >= 60 ? "High Risk" : score >= 25 ? "Caution" : score > 0 ? "Low Risk" : "Clean";
  return { score, level, label };
}

function renderRiskGauge() {
  const risk = computeRisk(currentFindings, currentCommunity && currentCommunity.data);
  const offset = GAUGE_CIRCUMFERENCE * (1 - risk.score / 100);
  els.gaugeFill.style.strokeDashoffset = String(offset);
  els.gaugeFill.style.stroke = risk.level === "high" ? "#ef4444" : risk.level === "medium" ? "#f59e0b" : "#22c55e";
  els.riskScoreValue.textContent = String(risk.score);

  els.riskLabel.textContent = risk.label;
  els.riskLabel.className = `risk-label ${risk.level}`;
  els.riskSummaryPill.textContent = `${currentFindings.length} issue${currentFindings.length === 1 ? "" : "s"}`;

  if (risk.score >= 60) {
    els.riskDesc.textContent = "Multiple high-severity billing or cancellation traps found. Double-check terms before paying.";
  } else if (risk.score >= 25) {
    els.riskDesc.textContent = "Some friction or recurring-billing signals detected. Use Locate to inspect each one.";
  } else if (risk.score > 0) {
    els.riskDesc.textContent = "Minor signals detected. Review the flagged item below just to be safe.";
  } else {
    els.riskDesc.textContent = "No dark patterns flagged yet on this page or from community reports.";
  }

  els.statusDot.classList.remove("high", "medium");
  if (risk.level === "high") els.statusDot.classList.add("high");
  else if (risk.level === "medium" || risk.score > 0) els.statusDot.classList.add("medium");
}

function renderCommunity(community) {
  currentCommunity = community || null;
  const isCloud = Boolean(community && !community.localOnly && firebaseConfigured);

  els.modeBadge.textContent = isCloud ? "Cloud Sync" : "Local Mode";
  els.modeBadge.classList.toggle("cloud", isCloud);

  const data = (community && community.data) || {};
  const total = Number(data.totalReports || 0);

  els.statTotal.textContent = String(total);
  els.statAutoRenew.textContent = String(Number(data.autoRenewCount || 0));
  els.statCancel.textContent = String(Number(data.cancelFrictionCount || 0));
  els.statFinePrint.textContent = String(Number(data.finePrintCount || 0));
  els.statPreChecked.textContent = String(Number(data.preCheckedCount || 0));

  if (!currentHostname) {
    els.cacheMeta.textContent = "";
    els.refreshScoreBtn.hidden = true;
    els.lastReportedLabel.hidden = true;
    els.communitySummary.textContent = "Local file or restricted tab — community lookups only run on public websites.";
    renderRiskGauge();
    return;
  }

  if (!firebaseConfigured) {
    els.cacheMeta.textContent = "No config";
    els.refreshScoreBtn.hidden = true;
    els.lastReportedLabel.hidden = true;
    els.communitySummary.textContent = "Running in 100% local mode. Add your Firebase PROJECT_ID and API_KEY in config.js to enable community scores.";
    renderRiskGauge();
    return;
  }

  els.refreshScoreBtn.hidden = false;

  if (community && community.localOnly) {
    els.cacheMeta.textContent = "Offline";
    els.lastReportedLabel.hidden = true;
    els.communitySummary.textContent = "Community database unreachable right now. Showing local analysis only.";
    renderRiskGauge();
    return;
  }

  els.cacheMeta.textContent = community && community.fromCache ? "Cached (24h)" : "Live";
  if (total === 0) {
    els.communitySummary.textContent = `No community reports yet for ${currentHostname}.`;
    els.lastReportedLabel.hidden = true;
  } else {
    els.communitySummary.textContent = `${total} user${total === 1 ? "" : "s"} reported dark patterns or renewal traps on ${currentHostname}.`;
    if (data.lastReportedAt) {
      const d = new Date(data.lastReportedAt);
      if (!Number.isNaN(d.getTime())) {
        els.lastReportedLabel.textContent = `Last reported: ${d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}`;
        els.lastReportedLabel.hidden = false;
      } else {
        els.lastReportedLabel.hidden = true;
      }
    } else {
      els.lastReportedLabel.hidden = true;
    }
  }

  renderRiskGauge();
}

function updateHighlightAllButton() {
  els.highlightAllBtn.disabled = currentFindings.length === 0;
  els.highlightAllBtn.classList.toggle("active", highlightAllActive && currentFindings.length > 0);
  els.highlightAllBtn.textContent = highlightAllActive && currentFindings.length > 0 ? "Clear Marks" : "Highlight All";
}

function renderFilterChips() {
  if (!currentFindings.length) {
    els.filterRow.hidden = true;
    els.filterRow.innerHTML = "";
    return;
  }

  const counts = {
    all: currentFindings.length,
    high: currentFindings.filter((f) => f.severity === "high").length,
    medium: currentFindings.filter((f) => f.severity === "medium").length,
    low: currentFindings.filter((f) => f.severity === "low").length
  };

  els.filterRow.hidden = false;
  els.filterRow.innerHTML = `
    <button type="button" class="filter-chip ${activeFilter === "all" ? "active" : ""}" data-filter="all">All (${counts.all})</button>
    ${counts.high ? `<button type="button" class="filter-chip high ${activeFilter === "high" ? "active" : ""}" data-filter="high">High (${counts.high})</button>` : ""}
    ${counts.medium ? `<button type="button" class="filter-chip medium ${activeFilter === "medium" ? "active" : ""}" data-filter="medium">Med (${counts.medium})</button>` : ""}
    ${counts.low ? `<button type="button" class="filter-chip ${activeFilter === "low" ? "active" : ""}" data-filter="low">Low (${counts.low})</button>` : ""}
  `;

  els.filterRow.querySelectorAll("[data-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeFilter = btn.getAttribute("data-filter") || "all";
      renderFindings(currentFindings, false);
    });
  });
}

function renderFindings(findings, syncCheckboxes = true) {
  currentFindings = Array.isArray(findings) ? findings : [];
  els.localCountPill.textContent = String(currentFindings.length);

  if (!initializedOpen && currentFindings.length > 0) {
    openFindingIds.add(currentFindings[0].id);
    initializedOpen = true;
  }

  renderFilterChips();
  updateHighlightAllButton();

  const filtered = activeFilter === "all"
    ? currentFindings
    : currentFindings.filter((f) => f.severity === activeFilter);

  if (filtered.length === 0) {
    els.localFindingsContainer.innerHTML = `<div class="empty">${currentFindings.length ? "No findings match this filter." : "No dark patterns detected on this page right now."}</div>`;
  } else {
    els.localFindingsContainer.innerHTML = filtered
      .map((f) => {
        const isOpen = openFindingIds.has(f.id);
        const isTruncated = Boolean(f.evidenceTruncated && f.evidenceFull && f.evidenceFull !== f.evidenceSnippet);
        const shortEsc = escapeHtml(f.evidenceSnippet);
        const fullEsc = escapeHtml(f.evidenceFull || f.evidenceSnippet);
        return `
        <div class="finding ${escapeHtml(f.severity)} ${isOpen ? "open" : ""}" data-id="${escapeHtml(f.id)}">
          <div class="finding-head" data-action="accordion">
            <span class="finding-title">${escapeHtml(f.title)}</span>
            <span class="finding-badges">
              <span class="sev ${escapeHtml(f.severity)}">${escapeHtml(f.severity)}</span>
              <span class="caret">▸</span>
            </span>
          </div>
          <div class="finding-details">
            <div class="evidence" data-expanded="false" data-short="${shortEsc}" data-full="${fullEsc}">
              "<span class="evidence-text">${shortEsc}</span>"${
                isTruncated
                  ? `<button class="evidence-toggle" type="button">Show more</button>`
                  : ""
              }
            </div>
            <div class="suggestion">${escapeHtml(f.suggestion)}</div>
            <div class="item-actions">
              <button type="button" class="mini-action" data-action="locate" data-id="${escapeHtml(f.id)}">Locate</button>
              <button type="button" class="mini-action" data-action="copy" data-id="${escapeHtml(f.id)}">Copy</button>
            </div>
          </div>
        </div>`;
      })
      .join("");

    els.localFindingsContainer.querySelectorAll('[data-action="accordion"]').forEach((head) => {
      head.addEventListener("click", () => {
        const card = head.closest(".finding");
        const id = card && card.getAttribute("data-id");
        if (!card || !id) return;
        if (openFindingIds.has(id)) {
          openFindingIds.delete(id);
          card.classList.remove("open");
        } else {
          openFindingIds.add(id);
          card.classList.add("open");
        }
      });
    });

    els.localFindingsContainer.querySelectorAll('[data-action="locate"]').forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!activeTab) return;
        const id = btn.getAttribute("data-id");
        const res = await sendToTab(activeTab.id, { type: "LOCATE_FINDING", findingId: id });
        if (res && res.ok) {
          btn.textContent = "Found!";
        } else {
          btn.textContent = "Not visible";
        }
        setTimeout(() => { btn.textContent = "Locate"; }, 1200);
      });
    });

    els.localFindingsContainer.querySelectorAll('[data-action="copy"]').forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-id");
        const found = currentFindings.find((f) => f.id === id);
        if (!found) return;
        try {
          await navigator.clipboard.writeText(`${found.title}\n"${found.evidenceFull || found.evidenceSnippet}"`);
          btn.textContent = "Copied!";
        } catch {
          btn.textContent = "Failed";
        }
        setTimeout(() => { btn.textContent = "Copy"; }, 1200);
      });
    });

    els.localFindingsContainer.querySelectorAll(".evidence-toggle").forEach((btn) => {
      btn.addEventListener("click", () => {
        const container = btn.closest(".evidence");
        const textEl = container && container.querySelector(".evidence-text");
        if (!container || !textEl) return;
        const expanded = container.getAttribute("data-expanded") === "true";
        textEl.textContent = expanded
          ? container.getAttribute("data-short") || ""
          : container.getAttribute("data-full") || "";
        container.setAttribute("data-expanded", expanded ? "false" : "true");
        btn.textContent = expanded ? "Show more" : "Show less";
      });
    });
  }

  if (syncCheckboxes) {
    els.flagAutoRenew.checked = currentFindings.some((f) => f.category === "auto_renew");
    els.flagCancelFriction.checked = currentFindings.some((f) => f.category === "cancel_friction");
    els.flagFinePrint.checked = currentFindings.some((f) => f.category === "fine_print");
    els.flagPreChecked.checked = currentFindings.some((f) => f.category === "pre_checked");
  }

  renderRiskGauge();
}

function updateReportButton() {
  if (!currentHostname) {
    els.reportBtn.disabled = true;
    els.reportBtn.textContent = "Public Domains Only";
    return;
  }
  if (reportedRecently) {
    els.reportBtn.disabled = true;
    els.reportBtn.textContent = "Already Reported (24h Cooldown)";
    return;
  }
  if (!firebaseConfigured) {
    els.reportBtn.disabled = true;
    els.reportBtn.textContent = "Configure Firebase in config.js";
    return;
  }
  els.reportBtn.disabled = false;
  els.reportBtn.textContent = "Report This Site";
}

async function init() {
  const settings = await sendRuntime({ type: "GET_SETTINGS" });
  firebaseConfigured = Boolean(settings && settings.firebaseConfigured);
  els.autoScanToggle.checked = settings && settings.autoScanEnabled !== undefined ? settings.autoScanEnabled : true;

  const tabs = await new Promise((resolve) => chrome.tabs.query({ active: true, currentWindow: true }, resolve));
  activeTab = tabs && tabs[0];
  if (!activeTab) {
    els.domainLabel.textContent = "No active tab";
    updateReportButton();
    return;
  }

  currentHostname = canonicalizeHostname(activeTab.url || "");
  if (activeTab.url && activeTab.url.startsWith("file://")) {
    els.domainLabel.textContent = "Local file (test mode)";
  } else {
    els.domainLabel.textContent = currentHostname || "Restricted / internal page";
  }

  const pageState = await sendToTab(activeTab.id, { type: "GET_PAGE_STATE" });
  if (pageState && pageState.ok) {
    reportedRecently = Boolean(pageState.reportedRecently);
    highlightAllActive = Boolean(pageState.highlightAllActive);
    renderFindings(pageState.findings || []);
    if (pageState.community) {
      renderCommunity(pageState.community);
    } else {
      const score = await sendRuntime({ type: "GET_DOMAIN_SCORE", hostname: currentHostname });
      reportedRecently = reportedRecently || Boolean(score && score.reportedRecently);
      renderCommunity(score);
    }
  } else {
    const score = await sendRuntime({ type: "GET_DOMAIN_SCORE", hostname: currentHostname });
    reportedRecently = Boolean(score && score.reportedRecently);
    renderCommunity(score);
    renderFindings([]);
  }

  updateReportButton();
}

els.scanBtn.addEventListener("click", async () => {
  if (!activeTab) return;
  hideToast();
  els.scanBtn.disabled = true;
  els.scanBtn.textContent = "Scanning…";

  const res = await ensureContentScriptAndScan(activeTab.id);
  els.scanBtn.disabled = false;
  els.scanBtn.textContent = "Scan This Page";

  if (!res || !res.ok) {
    showToast((res && res.error) || "Could not scan this tab.", true);
    return;
  }

  reportedRecently = Boolean(res.reportedRecently);
  highlightAllActive = Boolean(res.highlightAllActive);
  activeFilter = "all";
  openFindingIds = new Set();
  initializedOpen = false;
  renderFindings(res.findings || []);
  renderCommunity(res.community);
  updateReportButton();
  showToast(`Scan complete: ${(res.findings || []).length} finding(s) found.`);
});

els.highlightAllBtn.addEventListener("click", async () => {
  if (!activeTab || !currentFindings.length) return;
  highlightAllActive = !highlightAllActive;
  const res = await sendToTab(activeTab.id, {
    type: "TOGGLE_HIGHLIGHT_ALL",
    active: highlightAllActive
  });
  if (res && res.ok) {
    highlightAllActive = Boolean(res.highlightAllActive);
  }
  updateHighlightAllButton();
});

els.reportBtn.addEventListener("click", async () => {
  if (!currentHostname || reportedRecently) return;
  hideToast();

  const flags = {
    auto_renew: els.flagAutoRenew.checked,
    cancel_friction: els.flagCancelFriction.checked,
    fine_print: els.flagFinePrint.checked,
    pre_checked: els.flagPreChecked.checked
  };

  if (!flags.auto_renew && !flags.cancel_friction && !flags.fine_print && !flags.pre_checked) {
    showToast("Select at least one flag category before reporting.", true);
    return;
  }

  els.reportBtn.disabled = true;
  els.reportBtn.textContent = "Submitting…";

  const res = await sendRuntime({
    type: "SUBMIT_REPORT",
    hostname: currentHostname,
    flags,
    tabId: activeTab ? activeTab.id : undefined,
    localFindings: currentFindings
  });

  if (res && res.ok) {
    reportedRecently = true;
    const updatedCommunity = {
      ok: true,
      hostname: currentHostname,
      localOnly: false,
      fromCache: false,
      data: res.data,
      reportedRecently: true
    };
    renderCommunity(updatedCommunity);
    if (activeTab) {
      sendToTab(activeTab.id, {
        type: "COMMUNITY_UPDATED",
        community: updatedCommunity,
        reportedRecently: true
      });
    }
    showToast("Thank you! Your anonymized report was saved.");
  } else {
    showToast((res && res.error) || "Failed to submit report.", true);
  }

  updateReportButton();
});

els.autoScanToggle.addEventListener("change", async () => {
  await sendRuntime({ type: "SET_AUTO_SCAN", enabled: els.autoScanToggle.checked });
  showToast(els.autoScanToggle.checked ? "Auto-scan enabled." : "Auto-scan paused.");
});

els.refreshScoreBtn.addEventListener("click", async () => {
  if (!currentHostname || !firebaseConfigured) return;
  hideToast();
  els.refreshScoreBtn.disabled = true;
  const score = await sendRuntime({
    type: "GET_DOMAIN_SCORE",
    hostname: currentHostname,
    forceRefresh: true
  });
  els.refreshScoreBtn.disabled = false;
  reportedRecently = Boolean(score && score.reportedRecently);
  renderCommunity(score);
  updateReportButton();
  if (activeTab && score && score.ok) {
    sendToTab(activeTab.id, {
      type: "COMMUNITY_UPDATED",
      community: score,
      reportedRecently
    });
  }
  showToast("Community score refreshed from Firestore.");
});

els.clearBtn.addEventListener("click", async () => {
  await sendRuntime({ type: "CLEAR_CACHE_AND_IGNORED" });
  reportedRecently = false;
  showToast("Cleared 24h cache, cooldowns, and ignored sites.");
  if (currentHostname) {
    const score = await sendRuntime({ type: "GET_DOMAIN_SCORE", hostname: currentHostname, forceRefresh: true });
    renderCommunity(score);
    if (activeTab) {
      sendToTab(activeTab.id, {
        type: "COMMUNITY_UPDATED",
        community: score,
        reportedRecently: false
      });
    }
  }
  updateReportButton();
});

init();
