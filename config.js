/**
 * Dark Pattern & Hidden Renewal Radar — Configuration
 *
 * Replace the placeholder values below with your Firebase project details
 * from: Firebase Console -> Project Settings -> General.
 *
 * When FIREBASE_ENABLED is false or placeholders are left unchanged, the
 * extension automatically runs in 100% local-only mode.
 */
(function initConfig(root) {
  const DEFAULT_CONFIG = {
    FIREBASE_ENABLED: true,
    FIREBASE_PROJECT_ID: "dark-pattern-radar",
    FIREBASE_API_KEY: "AIzaSyAwCpRWgV-cjJAXRaJgiF_yBNv5F70Hom0",

    // Firestore collection name for per-domain aggregates
    FIRESTORE_COLLECTION: "sites",

    // Cache community reads in chrome.storage.local for 24 hours
    CACHE_TTL_MS: 24 * 60 * 60 * 1000,

    // Prevent duplicate community reports from the same browser per domain for 24 hours
    REPORT_COOLDOWN_MS: 24 * 60 * 60 * 1000,

    // Network request timeout for Firestore REST calls
    REQUEST_TIMEOUT_MS: 6000
  };

  function isFirebaseConfigured(cfg) {
    if (!cfg || !cfg.FIREBASE_ENABLED) return false;
    const pid = String(cfg.FIREBASE_PROJECT_ID || "").trim();
    const key = String(cfg.FIREBASE_API_KEY || "").trim();
    if (!pid || !key) return false;
    if (pid.startsWith("YOUR_") || key.startsWith("YOUR_")) return false;
    return true;
  }

  root.DPR_CONFIG = Object.freeze({
    ...DEFAULT_CONFIG,
    isConfigured: () => isFirebaseConfigured(DEFAULT_CONFIG)
  });
})(typeof globalThis !== "undefined" ? globalThis : self);
