/**
 * Dark Pattern & Hidden Renewal Radar — Background Service Worker
 *
 * Uses the lightweight Firestore REST API (no Firebase JS SDK) to fetch and
 * submit anonymized per-domain counts, with a 24-hour chrome.storage.local cache.
 */

if (typeof importScripts === "function" && typeof globalThis.DPR_CONFIG === "undefined") {
  importScripts("../config.js");
}

const STORAGE_KEYS = {
  CACHE: "dpr_domain_cache_v1",
  REPORTED: "dpr_reported_domains_v1",
  AUTO_SCAN: "dpr_auto_scan_enabled",
  IGNORED: "dpr_ignored_domains_v1",
  LAST_LOCAL: "dpr_last_local_findings_v1"
};

const EMPTY_COUNTS = {
  totalReports: 0,
  autoRenewCount: 0,
  cancelFrictionCount: 0,
  finePrintCount: 0,
  preCheckedCount: 0,
  lastReportedAt: null
};

function getConfig() {
  return globalThis.DPR_CONFIG || {
    FIREBASE_ENABLED: false,
    FIREBASE_PROJECT_ID: "",
    FIREBASE_API_KEY: "",
    FIRESTORE_COLLECTION: "sites",
    CACHE_TTL_MS: 24 * 60 * 60 * 1000,
    REPORT_COOLDOWN_MS: 24 * 60 * 60 * 1000,
    REQUEST_TIMEOUT_MS: 6000,
    isConfigured: () => false
  };
}

/**
 * Canonicalize input strictly to a lowercase hostname without protocol, path,
 * query params, port, or leading "www.". Returns null if not a valid public domain.
 */
function canonicalizeHostname(raw) {
  if (!raw || typeof raw !== "string") return null;
  let host = raw.trim().toLowerCase();

  try {
    if (host.includes("://")) {
      const parsed = new URL(host);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
      host = parsed.hostname.toLowerCase();
    } else {
      host = host.split("/")[0].split("?")[0].split("#")[0].split(":")[0];
    }
  } catch {
    return null;
  }

  host = host.replace(/^www\./, "").replace(/\.$/, "");
  if (!host || host === "localhost" || /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":")) {
    return null;
  }
  const domainRegex = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/;
  if (host.length < 3 || host.length > 253 || !domainRegex.test(host)) {
    return null;
  }
  return host;
}

function storageGet(keys) {
  return new Promise((resolve) => {
    chrome.storage.local.get(keys, (result) => resolve(result || {}));
  });
}

function storageSet(items) {
  return new Promise((resolve) => {
    chrome.storage.local.set(items, () => resolve());
  });
}

function storageRemove(keys) {
  return new Promise((resolve) => {
    chrome.storage.local.remove(keys, () => resolve());
  });
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 6000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function parseFirestoreInt(field) {
  if (!field) return 0;
  if (field.integerValue !== undefined) return parseInt(field.integerValue, 10) || 0;
  if (field.doubleValue !== undefined) return Math.round(Number(field.doubleValue)) || 0;
  return 0;
}

function parseFirestoreDocument(doc) {
  const fields = (doc && doc.fields) || {};
  return {
    totalReports: parseFirestoreInt(fields.totalReports),
    autoRenewCount: parseFirestoreInt(fields.autoRenewCount),
    cancelFrictionCount: parseFirestoreInt(fields.cancelFrictionCount),
    finePrintCount: parseFirestoreInt(fields.finePrintCount),
    preCheckedCount: parseFirestoreInt(fields.preCheckedCount),
    lastReportedAt: (fields.lastReportedAt && fields.lastReportedAt.timestampValue) || null
  };
}

/**
 * Fetch community dark-pattern score for a canonical hostname.
 * Uses a 24-hour TTL cache in chrome.storage.local.
 */
async function getDomainScore(rawHostname, forceRefresh = false) {
  const cfg = getConfig();
  const hostname = canonicalizeHostname(rawHostname);

  if (!hostname) {
    return {
      ok: true,
      hostname: null,
      localOnly: true,
      reason: "invalid_or_local_host",
      data: { ...EMPTY_COUNTS },
      fromCache: false,
      reportedRecently: false
    };
  }

  const reportedStore = await storageGet([STORAGE_KEYS.REPORTED, STORAGE_KEYS.CACHE]);
  const reportedMap = reportedStore[STORAGE_KEYS.REPORTED] || {};
  const lastReportedLocal = reportedMap[hostname] || 0;
  const reportedRecently = Date.now() - lastReportedLocal < cfg.REPORT_COOLDOWN_MS;
  const cooldownUntil = reportedRecently ? lastReportedLocal + cfg.REPORT_COOLDOWN_MS : null;

  if (!cfg.isConfigured()) {
    return {
      ok: true,
      hostname,
      localOnly: true,
      reason: "firebase_not_configured",
      data: { ...EMPTY_COUNTS },
      fromCache: false,
      reportedRecently,
      cooldownUntil
    };
  }

  const cache = reportedStore[STORAGE_KEYS.CACHE] || {};
  const entry = cache[hostname];
  const now = Date.now();

  if (!forceRefresh && entry && now - entry.fetchedAt < cfg.CACHE_TTL_MS) {
    return {
      ok: true,
      hostname,
      localOnly: false,
      data: entry.data || { ...EMPTY_COUNTS },
      exists: Boolean(entry.exists),
      fromCache: true,
      fetchedAt: entry.fetchedAt,
      reportedRecently,
      cooldownUntil
    };
  }

  const url =
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.FIREBASE_PROJECT_ID)}` +
    `/databases/(default)/documents/${encodeURIComponent(cfg.FIRESTORE_COLLECTION)}` +
    `/${encodeURIComponent(hostname)}?key=${encodeURIComponent(cfg.FIREBASE_API_KEY)}`;

  try {
    const res = await fetchWithTimeout(url, { method: "GET" }, cfg.REQUEST_TIMEOUT_MS);

    if (res.status === 404) {
      const cleanData = { ...EMPTY_COUNTS };
      cache[hostname] = { data: cleanData, exists: false, fetchedAt: now };
      await storageSet({ [STORAGE_KEYS.CACHE]: cache });
      return {
        ok: true,
        hostname,
        localOnly: false,
        data: cleanData,
        exists: false,
        fromCache: false,
        fetchedAt: now,
        reportedRecently,
        cooldownUntil
      };
    }

    if (!res.ok) {
      const errorText = await res.text().catch(() => "");
      return {
        ok: false,
        hostname,
        localOnly: true,
        reason: `http_${res.status}`,
        error: errorText.slice(0, 200),
        data: entry ? entry.data : { ...EMPTY_COUNTS },
        fromCache: Boolean(entry),
        reportedRecently,
        cooldownUntil
      };
    }

    const doc = await res.json();
    const parsed = parseFirestoreDocument(doc);
    cache[hostname] = { data: parsed, exists: true, fetchedAt: now };
    await storageSet({ [STORAGE_KEYS.CACHE]: cache });

    return {
      ok: true,
      hostname,
      localOnly: false,
      data: parsed,
      exists: true,
      fromCache: false,
      fetchedAt: now,
      reportedRecently,
      cooldownUntil
    };
  } catch (err) {
    return {
      ok: false,
      hostname,
      localOnly: true,
      reason: err && err.name === "AbortError" ? "timeout" : "network_error",
      error: err ? String(err.message || err) : "Unknown error",
      data: entry ? entry.data : { ...EMPTY_COUNTS },
      fromCache: Boolean(entry),
      reportedRecently,
      cooldownUntil
    };
  }
}

/**
 * Submit an anonymized report using Firestore REST :commit + fieldTransform increments.
 * Concurrent reports from multiple users increment atomically without overwriting.
 */
async function submitDomainReport(rawHostname, flags = {}) {
  const cfg = getConfig();
  const hostname = canonicalizeHostname(rawHostname);

  if (!hostname) {
    return { ok: false, error: "Reports can only be submitted for valid public website domains." };
  }

  if (!cfg.isConfigured()) {
    return {
      ok: false,
      localOnly: true,
      error: "Firebase is not configured yet. Add your PROJECT_ID and API_KEY in config.js."
    };
  }

  const store = await storageGet([STORAGE_KEYS.REPORTED, STORAGE_KEYS.CACHE]);
  const reportedMap = store[STORAGE_KEYS.REPORTED] || {};
  const lastReported = reportedMap[hostname] || 0;
  const now = Date.now();

  if (now - lastReported < cfg.REPORT_COOLDOWN_MS) {
    return {
      ok: false,
      cooldown: true,
      cooldownUntil: lastReported + cfg.REPORT_COOLDOWN_MS,
      error: "You already reported this domain within the last 24 hours."
    };
  }

  const incAutoRenew = flags.auto_renew || flags.autoRenew ? 1 : 0;
  const incCancelFriction = flags.cancel_friction || flags.cancelFriction ? 1 : 0;
  const incFinePrint = flags.fine_print || flags.finePrint ? 1 : 0;
  const incPreChecked = flags.pre_checked || flags.preChecked ? 1 : 0;

  if (incAutoRenew + incCancelFriction + incFinePrint + incPreChecked === 0) {
    return {
      ok: false,
      reason: "no_flags_selected",
      error: "Please select at least one category before submitting a report."
    };
  }

  const docPath = `projects/${cfg.FIREBASE_PROJECT_ID}/databases/(default)/documents/${cfg.FIRESTORE_COLLECTION}/${hostname}`;
  const commitUrl =
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.FIREBASE_PROJECT_ID)}` +
    `/databases/(default)/documents:commit?key=${encodeURIComponent(cfg.FIREBASE_API_KEY)}`;

  const payload = {
    writes: [
      {
        transform: {
          document: docPath,
          fieldTransforms: [
            { fieldPath: "totalReports", increment: { integerValue: "1" } },
            { fieldPath: "autoRenewCount", increment: { integerValue: String(incAutoRenew) } },
            { fieldPath: "cancelFrictionCount", increment: { integerValue: String(incCancelFriction) } },
            { fieldPath: "finePrintCount", increment: { integerValue: String(incFinePrint) } },
            { fieldPath: "preCheckedCount", increment: { integerValue: String(incPreChecked) } },
            { fieldPath: "lastReportedAt", setToServerValue: "REQUEST_TIME" }
          ]
        }
      }
    ]
  };

  try {
    const res = await fetchWithTimeout(
      commitUrl,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      },
      cfg.REQUEST_TIMEOUT_MS
    );

    if (!res.ok) {
      const errorText = await res.text().catch(() => "");
      return {
        ok: false,
        reason: `http_${res.status}`,
        error: `Firestore rejected report (${res.status}). ${errorText.slice(0, 160)}`
      };
    }

    const commitJson = await res.json().catch(() => null);
    const transformResults =
      commitJson &&
      Array.isArray(commitJson.writeResults) &&
      commitJson.writeResults[0] &&
      Array.isArray(commitJson.writeResults[0].transformResults)
        ? commitJson.writeResults[0].transformResults
        : null;

    // Record 24-hour local cooldown for this domain
    reportedMap[hostname] = now;

    // Use real server-returned counts from transformResults when available, else fallback to optimistic increment
    const cache = store[STORAGE_KEYS.CACHE] || {};
    const prev = (cache[hostname] && cache[hostname].data) || { ...EMPTY_COUNTS };
    const updatedData = transformResults && transformResults.length >= 6
      ? {
          totalReports: parseFirestoreInt(transformResults[0]),
          autoRenewCount: parseFirestoreInt(transformResults[1]),
          cancelFrictionCount: parseFirestoreInt(transformResults[2]),
          finePrintCount: parseFirestoreInt(transformResults[3]),
          preCheckedCount: parseFirestoreInt(transformResults[4]),
          lastReportedAt: (transformResults[5] && transformResults[5].timestampValue) || new Date(now).toISOString()
        }
      : {
          totalReports: prev.totalReports + 1,
          autoRenewCount: prev.autoRenewCount + incAutoRenew,
          cancelFrictionCount: prev.cancelFrictionCount + incCancelFriction,
          finePrintCount: prev.finePrintCount + incFinePrint,
          preCheckedCount: prev.preCheckedCount + incPreChecked,
          lastReportedAt: new Date(now).toISOString()
        };
    cache[hostname] = { data: updatedData, exists: true, fetchedAt: now };

    await storageSet({
      [STORAGE_KEYS.REPORTED]: reportedMap,
      [STORAGE_KEYS.CACHE]: cache
    });

    return {
      ok: true,
      hostname,
      data: updatedData,
      reportedRecently: true,
      cooldownUntil: now + cfg.REPORT_COOLDOWN_MS
    };
  } catch (err) {
    return {
      ok: false,
      localOnly: true,
      reason: err && err.name === "AbortError" ? "timeout" : "network_error",
      error: "Offline or request timed out. Report could not be submitted right now."
    };
  }
}

/**
 * Update toolbar icon badge count and color for a specific tab.
 */
function updateTabBadge(tabId, localFindings = [], communityData = null) {
  if (!tabId && tabId !== 0) return;
  const localCount = Array.isArray(localFindings) ? localFindings.length : 0;
  const communityReports = communityData && Number(communityData.totalReports) ? Number(communityData.totalReports) : 0;

  const hasHigh = Array.isArray(localFindings) && localFindings.some((f) => f.severity === "high");
  const hasMedium = Array.isArray(localFindings) && localFindings.some((f) => f.severity === "medium");

  let text = "";
  let color = "#2563eb";

  if (localCount > 0) {
    text = localCount > 99 ? "99+" : String(localCount);
    color = hasHigh || communityReports >= 5 ? "#dc2626" : hasMedium ? "#d97706" : "#2563eb";
  } else if (communityReports > 0) {
    text = "!";
    color = communityReports >= 5 ? "#dc2626" : "#d97706";
  }

  try {
    chrome.action.setBadgeText({ tabId, text });
    if (text) {
      chrome.action.setBadgeBackgroundColor({ tabId, color });
    }
  } catch {
    // Ignore if tab closed before badge update
  }
}

async function getSettings() {
  const store = await storageGet([STORAGE_KEYS.AUTO_SCAN, STORAGE_KEYS.IGNORED]);
  return {
    autoScanEnabled: store[STORAGE_KEYS.AUTO_SCAN] !== false,
    ignoredDomains: Array.isArray(store[STORAGE_KEYS.IGNORED]) ? store[STORAGE_KEYS.IGNORED] : []
  };
}

async function setAutoScan(enabled) {
  await storageSet({ [STORAGE_KEYS.AUTO_SCAN]: Boolean(enabled) });
  return { ok: true, autoScanEnabled: Boolean(enabled) };
}

async function addIgnoredDomain(rawHostname) {
  const hostname = canonicalizeHostname(rawHostname);
  if (!hostname) return { ok: false, error: "Invalid domain" };
  const store = await storageGet([STORAGE_KEYS.IGNORED]);
  const list = Array.isArray(store[STORAGE_KEYS.IGNORED]) ? store[STORAGE_KEYS.IGNORED] : [];
  if (!list.includes(hostname)) {
    list.push(hostname);
    await storageSet({ [STORAGE_KEYS.IGNORED]: list });
  }
  return { ok: true, ignoredDomains: list };
}

async function clearCacheAndIgnored() {
  await storageRemove([
    STORAGE_KEYS.CACHE,
    STORAGE_KEYS.IGNORED,
    STORAGE_KEYS.REPORTED,
    STORAGE_KEYS.LAST_LOCAL
  ]);
  return { ok: true };
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || !message.type) return false;

  const tabId = message.tabId ?? (sender && sender.tab ? sender.tab.id : undefined);

  (async () => {
    switch (message.type) {
      case "GET_DOMAIN_SCORE": {
        const result = await getDomainScore(message.hostname, Boolean(message.forceRefresh));
        sendResponse(result);
        break;
      }

      case "SUBMIT_REPORT": {
        const result = await submitDomainReport(message.hostname, message.flags || {});
        if (result.ok && tabId !== undefined) {
          updateTabBadge(tabId, message.localFindings || [], result.data);
        }
        sendResponse(result);
        break;
      }

      case "UPDATE_BADGE": {
        if (tabId !== undefined) {
          updateTabBadge(tabId, message.localFindings || [], message.communityData || null);
        }
        sendResponse({ ok: true });
        break;
      }

      case "GET_SETTINGS": {
        const settings = await getSettings();
        sendResponse({
          ok: true,
          ...settings,
          firebaseConfigured: getConfig().isConfigured()
        });
        break;
      }

      case "SET_AUTO_SCAN": {
        sendResponse(await setAutoScan(message.enabled));
        break;
      }

      case "IGNORE_DOMAIN": {
        sendResponse(await addIgnoredDomain(message.hostname));
        break;
      }

      case "CLEAR_CACHE_AND_IGNORED": {
        sendResponse(await clearCacheAndIgnored());
        break;
      }

      case "GET_STATUS_FOR_DOMAIN": {
        const hostname = canonicalizeHostname(message.hostname);
        const cfg = getConfig();
        const store = await storageGet([STORAGE_KEYS.REPORTED, STORAGE_KEYS.AUTO_SCAN, STORAGE_KEYS.IGNORED]);
        const reportedMap = store[STORAGE_KEYS.REPORTED] || {};
        const lastReported = hostname ? reportedMap[hostname] || 0 : 0;
        const reportedRecently = Boolean(hostname && Date.now() - lastReported < cfg.REPORT_COOLDOWN_MS);
        sendResponse({
          ok: true,
          hostname,
          firebaseConfigured: cfg.isConfigured(),
          autoScanEnabled: store[STORAGE_KEYS.AUTO_SCAN] !== false,
          ignoredDomains: Array.isArray(store[STORAGE_KEYS.IGNORED]) ? store[STORAGE_KEYS.IGNORED] : [],
          reportedRecently,
          cooldownUntil: reportedRecently ? lastReported + cfg.REPORT_COOLDOWN_MS : null
        });
        break;
      }

      default:
        sendResponse({ ok: false, error: "Unknown message type" });
    }
  })().catch((err) => {
    sendResponse({ ok: false, error: err ? String(err.message || err) : "Internal error" });
  });

  return true; // Keep message channel open for async response
});
