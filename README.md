<div align="center">
  <img src="icons/icon128.png" width="96" height="96" alt="TrapRadar Logo" />
  <h1>TrapRadar</h1>
  <p><strong>Spot hidden auto-renewals, cancellation traps, buried fine print, and dark patterns before you click pay.</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Manifest-V3-2563eb?style=flat-square" alt="Manifest V3" />
    <img src="https://img.shields.io/badge/Dependencies-Zero-22c55e?style=flat-square" alt="Zero Dependencies" />
    <img src="https://img.shields.io/badge/Privacy-Hostname%20Only-0ea5e9?style=flat-square" alt="Privacy First" />
    <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-f59e0b?style=flat-square" alt="MIT License" /></a>
  </p>

  <p>
    <a href="#install">Install</a> •
    <a href="#what-it-detects">What It Detects</a> •
    <a href="#privacy">Privacy</a> •
    <a href="#self-hosting-community-sync">Self-Hosting</a> •
    <a href="https://github.com/piyushnitkkr/trapradar/issues">Report a Bug</a>
  </p>
</div>

---

**TrapRadar** is a lightweight, zero-dependency browser extension for **Edge, Firefox, Opera, Brave, and Chrome**. It inspects pricing, signup, and checkout pages locally in your browser and optionally shows crowdsourced, anonymized domain scores powered by Firebase Firestore (Spark Free Tier).

## What It Detects

| Dark Pattern | How TrapRadar Flags It | Typical Severity |
| --- | --- | --- |
| **Hidden Auto-Renewal** | Clauses like *"automatically renews"*, *"recurring charge"*, *"unless cancelled"*, plus annualized cost estimates for intro-to-standard price jumps (`$`, `₹`, `€`, `£`, `USD`, `INR`, `EUR`, `GBP`). | High / Medium |
| **Cancellation Friction** | Phone/email/mail-only cancellation, advance notice windows, *"no refunds"*, and early termination fees. | High / Medium |
| **Buried Fine Print** | Billing/renewal disclosures with `font-size < 11px` or WCAG 2.1 contrast ratio `< 3:1` (accounting for effective background color and inherited opacity). | High / Medium |
| **Pre-Checked Add-Ons** | Pre-checked checkboxes and ARIA switches (`role="checkbox"` / `role="switch"`) for paid add-ons, protection plans, or recurring consent. | High / Medium |
| **Asymmetric CTAs** | Primary Accept/Subscribe buttons significantly larger in pixel area than Decline/Cancel actions inside the same compact modal or form. | High / Low |

## Interactive Features

- **Risk Score Gauge (0–100):** Live animated ring gauge in the popup and matching risk bar on the page banner.
- **Locate & Spotlight:** Click **Locate** on any finding to smoothly scroll to the flagged element and highlight it with a fading Shadow DOM spotlight ring (without modifying the page's styles).
- **Highlight All:** Toggle persistent outline marks over every detected element on the page at once.
- **Draggable Shadow DOM Banner:** Drag the floating warning card out of the way if it covers a checkout button. Host-page CSS cannot break or hide it.
- **Filter Chips & Accordion Cards:** Filter by **All / High / Med / Low**, expand full truncated evidence with **Show more**, and copy proof with one click via **Copy**.
- **24-Hour Smart Caching:** Community lookups are cached locally in `chrome.storage.local` for 24 hours, and reporting includes a 24-hour per-domain cooldown.

## Install

### Option 1: From GitHub (Chrome, Edge, Brave, Opera)
1. Download the latest ZIP from [Releases](https://github.com/piyushnitkkr/trapradar/releases) — or clone/download this repository.
2. Open your extensions page:
   - **Chrome / Brave / Opera:** `chrome://extensions`
   - **Edge:** `edge://extensions`
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the extracted folder (the folder containing `manifest.json`).
5. *(Optional)* Click **Details → Allow access to file URLs** and open [`test-page.html`](./test-page.html) to try every detector right away.

### Option 2: Firefox (Temporary Add-on)
1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…** and select `manifest.json`.

### Browser Stores
Clean, store-ready packages can be built with `.\package-extension.ps1`:

| Store | Developer Fee | Package |
| --- | --- | --- |
| **Microsoft Edge Add-ons** | Free | `dist/trapradar-chromium.zip` |
| **Firefox Add-ons (AMO)** | Free | `dist/trapradar-firefox.zip` |
| **Opera Add-ons** | Free | `dist/trapradar-chromium.zip` |
| **Chrome Web Store** | $5 one-time | `dist/trapradar-chromium.zip` |

## Privacy

TrapRadar is **local-first and privacy-minimal**:
- **Never** reads `type="password"`, credit-card, CVV, or free-text form inputs.
- **Never** sends full URLs, paths, or query parameters—only the canonical lowercase hostname (e.g., `example.com`).
- **No** accounts, analytics SDKs, cookies, or tracking.
- Gracefully runs in **100% local mode** if you are offline or disable Firebase.

Read the full policy in [`PRIVACY.md`](./PRIVACY.md).

## Self-Hosting Community Sync

If you fork TrapRadar and want to use your own free Firebase backend:
1. Create a free project in the [Firebase Console](https://console.firebase.google.com/).
2. Enable **Firestore Database** in **Production mode**.
3. Publish [`firestore.rules`](./firestore.rules) in the **Rules** tab (allows single-document `get`, blocks `list`/`delete`, enforces exact 6-field schema and `+1` max increment per report).
4. Copy [`config.example.js`](./config.example.js) to `config.js` and add your `FIREBASE_PROJECT_ID` and `FIREBASE_API_KEY`.
5. In Google Cloud Console → **Credentials**, restrict your Web API Key to the **Cloud Firestore API**.

## Development & Packaging

```powershell
# Run syntax validation (requires Node.js)
Get-ChildItem -Recurse -Filter *.js | ForEach-Object { node --check $_.FullName }

# Build clean Chromium & Firefox store ZIPs in ./dist/
.\package-extension.ps1
```

No build step or bundler is required—every file runs directly as vanilla HTML, CSS, and ES6+ JavaScript.

## Contributing

Found a checkout page with a dark pattern TrapRadar missed, or hit a false positive?
[Open an issue](https://github.com/piyushnitkkr/trapradar/issues) or submit a pull request!

## License

MIT — see [`LICENSE`](./LICENSE).
