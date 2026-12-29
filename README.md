<div align="center">
  <img src="icons/icon128.png" width="96" height="96" alt="TrapRadar Logo" />
  <h1>TrapRadar</h1>
  <p><strong>Spot hidden auto-renewals, cancellation traps, buried fine print, and dark patterns before you click pay.</strong></p>

  <p>
    <a href="https://microsoftedge.microsoft.com/addons/detail/trapradar/ikkecocjibicamfbpaidioogjkpabmpc"><img src="https://img.shields.io/badge/Microsoft%20Edge-Install%20Now-0078d4?style=for-the-badge&logo=microsoftedge&logoColor=white" alt="Install TrapRadar on Microsoft Edge" /></a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/Manifest-V3-2563eb?style=flat-square" alt="Manifest V3" />
    <img src="https://img.shields.io/badge/Works%20On-Edge%20%7C%20Firefox%20%7C%20Opera%20%7C%20Chrome%20%7C%20Brave-0ea5e9?style=flat-square" alt="Supported Browsers" />
    <img src="https://img.shields.io/badge/Privacy-No%20Tracking-22c55e?style=flat-square" alt="Privacy First" />
    <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-f59e0b?style=flat-square" alt="MIT License" /></a>
  </p>

  <p>
    <a href="#install--use">Install &amp; Use</a> •
    <a href="#what-it-detects">What It Detects</a> •
    <a href="#privacy">Privacy</a> •
    <a href="https://github.com/piyushnitkkr/trapradar/issues">Report a Bug</a>
  </p>
</div>

---

**TrapRadar** is a free, lightweight browser extension that works out of the box—no account, no signup, and no configuration needed. It automatically scans pricing, signup, and checkout pages to warn you about sneaky renewals and dark patterns, and lets you see and contribute anonymized community reports per domain.

## Install & Use

### Microsoft Edge *(Recommended — One-Click Install)*
**[Install TrapRadar from Microsoft Edge Add-ons →](https://microsoftedge.microsoft.com/addons/detail/trapradar/ikkecocjibicamfbpaidioogjkpabmpc)**

### Chrome, Brave & Opera
1. Download **`trapradar-chromium.zip`** from the [Latest Release](https://github.com/piyushnitkkr/trapradar/releases/latest) and unzip it.
2. Open your extensions page (`chrome://extensions`).
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the unzipped folder.
5. **Pin TrapRadar** to your toolbar—done! Visit any checkout or pricing page and it will scan automatically.

### Firefox
1. Download **`trapradar-firefox.zip`** from the [Latest Release](https://github.com/piyushnitkkr/trapradar/releases/latest).
2. Open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on…** and select the downloaded ZIP (or `manifest.json`).

> **Zero setup required:** Just install it and browse normally. Click the TrapRadar icon anytime to check a site's risk score, scan manually, or report a domain.

## What It Detects

| Dark Pattern | What TrapRadar Flags |
| --- | --- |
| **Hidden Auto-Renewal** | Clauses like *"automatically renews"*, *"recurring charge"*, *"unless cancelled"*, plus estimated yearly cost when intro prices jump to standard rates (`$`, `₹`, `€`, `£`, `USD`, `INR`, `EUR`, `GBP`). |
| **Cancellation Friction** | Phone/email/mail-only cancellation, advance notice windows, *"no refunds"*, and early termination fees. |
| **Buried Fine Print** | Tiny (`< 11px`) or low-contrast (`< 3:1` WCAG) billing disclosures, including text faded via opacity. |
| **Pre-Checked Add-Ons** | Pre-checked checkboxes and toggle switches for paid add-ons, protection plans, or recurring consent. |
| **Asymmetric CTAs** | Subscribe/Accept buttons that are dramatically larger than Decline/Cancel options inside the same dialog or form. |

## Built-In Features

- **0–100 Risk Score Gauge:** Quick visual rating in both the popup and the on-page warning card.
- **Locate & Highlight All:** Click **Locate** to scroll straight to a flagged clause with a spotlight ring, or toggle **Highlight All** to mark every issue on the page.
- **Draggable Warning Banner:** Move the floating card out of the way if it covers a button.
- **Filter & Copy:** Filter findings by **High / Med / Low**, expand long quotes, and copy evidence with one click.
- **Community Reports:** See how many users flagged a domain and report deceptive sites anonymously (with a 24-hour cooldown to prevent duplicates).

## Privacy

- **Never** reads passwords, credit cards, CVVs, or form input values.
- **Never** sends full URLs, paths, or query strings—only the lowercase hostname (e.g., `example.com`).
- **No** accounts, cookies, ads, or analytics.

See [`PRIVACY.md`](./PRIVACY.md) for the full policy.

## Feedback & Bugs

Spotted a sneaky checkout page TrapRadar missed, or found a false positive?
[Open an issue on GitHub](https://github.com/piyushnitkkr/trapradar/issues).

## License

MIT — see [`LICENSE`](./LICENSE).
