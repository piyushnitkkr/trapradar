/**
 * TrapRadar — Example Configuration
 *
 * Copy this file to config.js and fill in your Firebase project details from:
 * Firebase Console -> Project Settings -> General.
 *
 * Leave placeholders unchanged or set FIREBASE_ENABLED: false to run in
 * 100% local-only mode.
 */
(function initConfig(root) {
  const DEFAULT_CONFIG = {
    FIREBASE_ENABLED: true,
    FIREBASE_PROJECT_ID: "YOUR_FIREBASE_PROJECT_ID",
    FIREBASE_API_KEY: "YOUR_FIREBASE_API_KEY",
    FIRESTORE_COLLECTION: "sites",
    CACHE_TTL_MS: 24 * 60 * 60 * 1000,
    REPORT_COOLDOWN_MS: 24 * 60 * 60 * 1000,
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
