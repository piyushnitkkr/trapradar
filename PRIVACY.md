# Privacy Policy — TrapRadar

*Last updated: December 27, 2026*

TrapRadar is designed to protect your privacy while detecting dark patterns and hidden renewal terms.

## What Runs Locally
All DOM inspection—including regex clause checks, font-size/WCAG contrast calculations, pre-checked add-on detection, and CTA asymmetry detection—runs **100% locally inside your browser**.

## What Is Never Collected
TrapRadar **never** reads, stores, or transmits:
- Full URLs, page paths, or query parameters
- Password, credit card, CVV, or free-text form input values
- Browsing history, cookies, or personal identifiers (no accounts, no IP logging by the extension, no analytics/tracking SDKs)

## Optional Community Scores (Firebase Firestore)
When community sync is enabled in `config.js`:
- **Reads:** Only the canonical lowercase **hostname** (e.g., `example.com` with `www.` stripped) is sent to Firestore to look up aggregate report counts. Reads are cached locally in `chrome.storage.local` for 24 hours.
- **Reports:** Only when you explicitly click **Report This Site**, TrapRadar increments aggregate numeric counters (`totalReports`, `autoRenewCount`, `cancelFrictionCount`, `finePrintCount`, `preCheckedCount`) and sets a server timestamp (`lastReportedAt`) for that hostname. No user ID is attached.

You can pause auto-scanning or clear all cached data and ignored sites at any time inside the extension popup.

## Contact
For questions, privacy concerns, or issues, please open an issue at:
https://github.com/piyushnitkkr/trapradar/issues
