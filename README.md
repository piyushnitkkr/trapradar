# TrapRadar

**Dark Pattern & Hidden Renewal Radar** — a lightweight, zero-dependency Manifest V3 browser extension for **Edge, Firefox, Opera, Brave, and Chrome**.

Spots buried auto-renewals, cancellation friction, tiny/low-contrast billing fine print, pre-checked add-ons, and asymmetric buttons directly in your browser—with optional crowdsourced, anonymized domain scores powered by Firebase Firestore (Spark Free Tier).

## Features

- **Local-first DOM detection (no paid APIs):**
  - Hidden auto-renewal terms & intro-to-standard price jumps (`$`, `₹`, `€`, `£`, `USD`, `INR`, `EUR`, `GBP`) with annualized cost estimates.
  - Cancellation friction clauses (phone/email-only cancellation, advance notice windows, no refunds, early termination fees).
  - De-emphasized billing fine print (`font-size < 11px` or WCAG 2.1 contrast ratio `< 3:1`, accounting for effective background color and inherited opacity).
  - Pre-checked recurring-billing/add-on checkboxes and ARIA switches on page load.
  - Asymmetric CTA button detection inside compact modals/forms.
- **Interactive UI:**
  - Animated `0–100` risk score gauge in the popup and matching risk chip in the draggable Shadow DOM banner.
  - **Locate** spotlight ring & **Highlight All** overlay (rendered inside Shadow DOM without mutating page styles).
  - Severity filter chips (**All / High / Med / Low**), accordion cards, **Show more / Show less** evidence toggles, and one-click **Copy**.
- **Privacy by design:**
  - Never reads password, credit-card, CVV, or free-text form inputs.
  - Never sends full URLs, paths, or query parameters—only the canonical lowercase hostname (e.g., `example.com`).
  - Caches community reads in `chrome.storage.local` for 24 hours and enforces a 24-hour per-domain report cooldown.
  - Falls back cleanly to 100% local mode if offline or unconfigured.

## Quick Start (Load Unpacked)

1. Clone or download this repository.
2. Open your browser's extensions page:
   - **Chrome / Brave / Opera:** `chrome://extensions`
   - **Edge:** `edge://extensions`
   - **Firefox:** `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on** → pick `manifest.json`
3. Enable **Developer mode** → **Load unpacked** → select the `dark-pattern-radar` folder.
4. *(Optional)* Toggle **Allow access to file URLs** on the extension card and open `test-page.html` to test every detector immediately.

## Optional: Enable Crowdsourced Scores (Firebase Spark Free Tier)

1. Create a free project in the [Firebase Console](https://console.firebase.google.com/).
2. Create a **Firestore Database** in **Production mode**.
3. Publish [`firestore.rules`](./firestore.rules) in the **Rules** tab (allows single-doc `get`, blocks `list`/`delete`, enforces strict 6-field schema and `+1` max increment per report).
4. Copy your `projectId` and `apiKey` into [`config.js`](./config.js) (see [`config.example.js`](./config.example.js)).
5. *(Recommended)* In Google Cloud Console → **Credentials**, restrict your Web API Key to the **Cloud Firestore API**.

## Package for Free Browser Stores

Run the packaging script in PowerShell:

```powershell
.\package-extension.ps1
```

This creates clean, store-ready ZIPs in `dist/` (excluding `test-page.html`, `firestore.rules`, and `file://*/*` permissions):

| Store | Developer Fee | File to Upload |
| --- | --- | --- |
| **Microsoft Edge Add-ons** | **Free** | `dist/trapradar-chromium.zip` |
| **Firefox Add-ons (AMO)** | **Free** | `dist/trapradar-firefox.zip` |
| **Opera Add-ons** | **Free** | `dist/trapradar-chromium.zip` |
| **Chrome Web Store** | $5 one-time | `dist/trapradar-chromium.zip` |

See [`PRIVACY.md`](./PRIVACY.md) for the short privacy policy URL you can link in store listings.

## License

MIT — see [`LICENSE`](./LICENSE).
