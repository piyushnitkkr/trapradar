/**
 * Dark Pattern & Hidden Renewal Radar — Interactive Shadow DOM Banner & Highlights
 *
 * Isolates all markup, animations, and spotlight highlight overlays inside
 * attached Shadow DOM roots so host-page CSS cannot break or hide them.
 */
(function initBanner(root) {
  const HOST_ID = (root.DPRDetectors && root.DPRDetectors.BANNER_HOST_ID) || "dark-pattern-radar-host";
  const HIGHLIGHT_HOST_ID = "dark-pattern-radar-highlights";

  const BANNER_CSS = `
    :host {
      all: initial;
      position: fixed;
      top: 16px;
      right: 16px;
      z-index: 2147483647;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      color: #f8fafc;
      line-height: 1.45;
      font-size: 13px;
    }

    * {
      box-sizing: border-box;
    }

    @keyframes dprPulse {
      0% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.55); }
      70% { box-shadow: 0 0 0 8px rgba(239, 68, 68, 0); }
      100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); }
    }

    @keyframes dprPulseAmber {
      0% { box-shadow: 0 0 0 0 rgba(245, 158, 11, 0.55); }
      70% { box-shadow: 0 0 0 8px rgba(245, 158, 11, 0); }
      100% { box-shadow: 0 0 0 0 rgba(245, 158, 11, 0); }
    }

    @keyframes dprSlideIn {
      from { opacity: 0; transform: translateY(-8px) scale(0.98); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }

    .card {
      width: 364px;
      max-width: calc(100vw - 24px);
      background: #0f172a;
      border: 1px solid #334155;
      border-radius: 14px;
      box-shadow: 0 22px 48px rgba(2, 6, 23, 0.6), 0 0 0 1px rgba(148, 163, 184, 0.1);
      overflow: hidden;
      animation: dprSlideIn 0.2s ease-out;
    }

    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 11px 13px;
      background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%);
      border-bottom: 1px solid #1e293b;
      cursor: grab;
      user-select: none;
      touch-action: none;
    }

    .header.dragging {
      cursor: grabbing;
    }

    .header-left {
      display: flex;
      align-items: center;
      gap: 9px;
      min-width: 0;
    }

    .radar-dot {
      width: 10px;
      height: 10px;
      border-radius: 999px;
      flex-shrink: 0;
      background: #ef4444;
      animation: dprPulse 2s infinite;
    }

    .radar-dot.medium {
      background: #f59e0b;
      animation: dprPulseAmber 2.2s infinite;
    }

    .radar-dot.low {
      background: #3b82f6;
      animation: none;
      box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.22);
    }

    .title-wrap {
      min-width: 0;
    }

    .title-row {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .title {
      font-size: 13px;
      font-weight: 700;
      color: #f8fafc;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .risk-chip {
      font-size: 9.5px;
      font-weight: 700;
      padding: 1px 6px;
      border-radius: 999px;
      background: rgba(239, 68, 68, 0.2);
      color: #fca5a5;
      border: 1px solid rgba(239, 68, 68, 0.35);
      white-space: nowrap;
    }

    .risk-chip.medium {
      background: rgba(245, 158, 11, 0.2);
      color: #fcd34d;
      border-color: rgba(245, 158, 11, 0.35);
    }

    .risk-chip.low {
      background: rgba(34, 197, 94, 0.18);
      color: #86efac;
      border-color: rgba(34, 197, 94, 0.32);
    }

    .subtitle {
      font-size: 11px;
      color: #94a3b8;
    }

    .header-actions {
      display: flex;
      align-items: center;
      gap: 3px;
    }

    .icon-btn {
      width: 26px;
      height: 26px;
      border: 0;
      border-radius: 7px;
      background: transparent;
      color: #94a3b8;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 15px;
      line-height: 1;
      transition: background 0.14s ease, color 0.14s ease;
    }

    .icon-btn:hover {
      background: #334155;
      color: #f8fafc;
    }

    .risk-track {
      height: 3px;
      width: 100%;
      background: #1e293b;
      overflow: hidden;
    }

    .risk-fill {
      height: 100%;
      background: linear-gradient(90deg, #22c55e 0%, #f59e0b 50%, #ef4444 100%);
      transition: width 0.35s ease;
    }

    .body {
      padding: 11px 13px 13px;
      max-height: 62vh;
      overflow-y: auto;
    }

    .body.collapsed {
      display: none;
    }

    .community-bar {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 10px;
      margin-bottom: 9px;
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 9px;
      font-size: 11.5px;
      color: #cbd5e1;
    }

    .community-bar strong {
      color: #f8fafc;
    }

    .mode-pill {
      flex-shrink: 0;
      font-size: 9.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      padding: 2px 6px;
      border-radius: 999px;
      background: rgba(56, 189, 248, 0.15);
      color: #7dd3fc;
      border: 1px solid rgba(56, 189, 248, 0.3);
    }

    .mode-pill.local {
      background: rgba(148, 163, 184, 0.16);
      color: #cbd5e1;
      border-color: rgba(148, 163, 184, 0.3);
    }

    .filter-row {
      display: flex;
      flex-wrap: wrap;
      gap: 5px;
      margin-bottom: 9px;
    }

    .filter-chip {
      border: 1px solid #334155;
      background: #111c33;
      color: #94a3b8;
      border-radius: 999px;
      padding: 3px 9px;
      font-size: 10.5px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.14s ease;
    }

    .filter-chip:hover {
      color: #f8fafc;
      border-color: #475569;
    }

    .filter-chip.active {
      background: #3b82f6;
      border-color: #60a5fa;
      color: #fff;
    }

    .filter-chip.active.high {
      background: #ef4444;
      border-color: #f87171;
    }

    .filter-chip.active.medium {
      background: #d97706;
      border-color: #fbbf24;
    }

    .finding-list {
      display: flex;
      flex-direction: column;
      gap: 7px;
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .finding {
      background: #111c33;
      border: 1px solid #24324d;
      border-left: 3px solid #ef4444;
      border-radius: 8px;
      overflow: hidden;
      transition: border-color 0.15s ease, transform 0.12s ease;
    }

    .finding:hover {
      border-color: #3b4f75;
    }

    .finding.medium {
      border-left-color: #f59e0b;
    }

    .finding.low {
      border-left-color: #3b82f6;
    }

    .finding-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      padding: 8px 10px;
      cursor: pointer;
      user-select: none;
    }

    .finding-head:hover {
      background: rgba(51, 65, 85, 0.28);
    }

    .finding-title {
      font-size: 11.8px;
      font-weight: 600;
      color: #f1f5f9;
      flex: 1 1 auto;
    }

    .finding-badges {
      display: flex;
      align-items: center;
      gap: 5px;
      flex-shrink: 0;
    }

    .sev {
      font-size: 9px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      padding: 1px 5px;
      border-radius: 4px;
      background: rgba(239, 68, 68, 0.18);
      color: #fca5a5;
    }

    .sev.medium {
      background: rgba(245, 158, 11, 0.18);
      color: #fcd34d;
    }

    .sev.low {
      background: rgba(59, 130, 246, 0.18);
      color: #93c5fd;
    }

    .caret {
      font-size: 11px;
      color: #64748b;
      transition: transform 0.15s ease;
    }

    .finding.open .caret {
      transform: rotate(90deg);
      color: #cbd5e1;
    }

    .finding-details {
      display: none;
      padding: 0 10px 9px;
      border-top: 1px solid rgba(51, 65, 85, 0.45);
    }

    .finding.open .finding-details {
      display: block;
    }

    .evidence {
      font-size: 11px;
      color: #94a3b8;
      margin: 6px 0 5px;
      word-break: break-word;
    }

    .evidence-toggle {
      display: inline-block;
      margin-left: 4px;
      padding: 0;
      border: 0;
      background: transparent;
      color: #7dd3fc;
      font-size: 10.5px;
      font-weight: 600;
      cursor: pointer;
    }

    .evidence-toggle:hover {
      text-decoration: underline;
    }

    .suggestion {
      font-size: 11px;
      color: #cbd5e1;
      margin-bottom: 6px;
    }

    .item-actions {
      display: flex;
      gap: 6px;
    }

    .mini-action {
      border: 1px solid #334155;
      background: #0f172a;
      color: #cbd5e1;
      border-radius: 6px;
      padding: 3px 8px;
      font-size: 10.5px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.14s ease, color 0.14s ease, border-color 0.14s ease;
    }

    .mini-action:hover {
      background: #1e293b;
      border-color: #60a5fa;
      color: #f8fafc;
    }

    .empty-local {
      font-size: 12px;
      color: #94a3b8;
      padding: 10px 0;
      text-align: center;
    }

    .footer {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 11px;
      padding-top: 10px;
      border-top: 1px solid #1e293b;
    }

    .btn {
      flex: 1 1 auto;
      border: 0;
      border-radius: 8px;
      padding: 7px 10px;
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s ease, transform 0.08s ease, opacity 0.15s ease;
    }

    .btn:active:not(:disabled) {
      transform: scale(0.98);
    }

    .btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .btn-primary {
      background: #ef4444;
      color: #fff;
    }

    .btn-primary:hover:not(:disabled) {
      background: #dc2626;
    }

    .btn-secondary {
      background: #1e293b;
      color: #e2e8f0;
      border: 1px solid #334155;
    }

    .btn-secondary:hover:not(:disabled) {
      background: #334155;
    }

    .btn-secondary.active {
      background: rgba(59, 130, 246, 0.2);
      border-color: #60a5fa;
      color: #bfdbfe;
    }

    .status-msg {
      width: 100%;
      font-size: 11px;
      color: #86efac;
      margin-top: 2px;
    }

    .status-msg.error {
      color: #fca5a5;
    }
  `;

  const HIGHLIGHT_CSS = `
    :host {
      all: initial;
      position: fixed;
      inset: 0;
      pointer-events: none;
      z-index: 2147483645;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }

    @keyframes dprSpotlight {
      0% { transform: scale(1.03); opacity: 0; }
      20% { transform: scale(1); opacity: 1; }
      80% { opacity: 1; }
      100% { opacity: 0; }
    }

    .ring {
      position: fixed;
      border-radius: 7px;
      border: 2.5px solid #ef4444;
      background: rgba(239, 68, 68, 0.12);
      box-shadow: 0 0 0 4px rgba(239, 68, 68, 0.22), 0 8px 24px rgba(239, 68, 68, 0.25);
      pointer-events: none;
      transition: all 0.12s ease;
    }

    .ring.medium {
      border-color: #f59e0b;
      background: rgba(245, 158, 11, 0.12);
      box-shadow: 0 0 0 4px rgba(245, 158, 11, 0.22);
    }

    .ring.low {
      border-color: #3b82f6;
      background: rgba(59, 130, 246, 0.12);
      box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.22);
    }

    .ring.spotlight {
      animation: dprSpotlight 2.8s ease-out forwards;
    }

    .tag {
      position: absolute;
      top: -21px;
      left: -2px;
      background: #ef4444;
      color: #fff;
      font-size: 10px;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: 4px 4px 4px 0;
      white-space: nowrap;
      letter-spacing: 0.02em;
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.25);
    }

    .ring.medium .tag {
      background: #d97706;
    }

    .ring.low .tag {
      background: #2563eb;
    }
  `;

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getHighestSeverity(findings) {
    if (!findings || !findings.length) return "low";
    if (findings.some((f) => f.severity === "high")) return "high";
    if (findings.some((f) => f.severity === "medium")) return "medium";
    return "low";
  }

  function buildCommunityText(community) {
    if (!community || community.localOnly) {
      if (community && community.reason === "invalid_or_local_host") {
        return "Local file/page — community sync disabled.";
      }
      if (community && community.reason === "firebase_not_configured") {
        return "<strong>Local-only mode.</strong> Add Firebase keys in <code>config.js</code> for community scores.";
      }
      return "<strong>Local-only mode.</strong> Offline or community DB unreachable.";
    }

    const data = community.data || {};
    const total = Number(data.totalReports || 0);
    if (total === 0) {
      return "No community reports for this domain yet.";
    }

    const parts = [];
    if (data.autoRenewCount) parts.push(`${data.autoRenewCount} auto-renew`);
    if (data.cancelFrictionCount) parts.push(`${data.cancelFrictionCount} hard cancel`);
    if (data.finePrintCount) parts.push(`${data.finePrintCount} fine print`);
    if (data.preCheckedCount) parts.push(`${data.preCheckedCount} pre-checked`);

    const detail = parts.length ? ` (${parts.join(", ")})` : "";
    return `<strong>${total} community report${total === 1 ? "" : "s"}</strong> on this domain${escapeHtml(detail)}.`;
  }

  /**
   * Shadow DOM overlay manager for spotlighting/highlighting detected DOM elements
   * without mutating any host element styles.
   */
  class HighlightOverlay {
    constructor() {
      this.host = null;
      this.shadow = null;
      this.persistentItems = [];
      this.repositionBound = () => this.redrawPersistent();
      this.spotlightTimer = null;
    }

    ensureHost() {
      let existing = document.getElementById(HIGHLIGHT_HOST_ID);
      if (existing && existing.shadowRoot) {
        this.host = existing;
        this.shadow = existing.shadowRoot;
        return;
      }
      if (existing) existing.remove();
      const host = document.createElement("div");
      host.id = HIGHLIGHT_HOST_ID;
      host.setAttribute("data-dpr-ui", "true");
      const shadow = host.attachShadow({ mode: "open" });

      const style = document.createElement("style");
      style.textContent = HIGHLIGHT_CSS;
      shadow.appendChild(style);

      const layer = document.createElement("div");
      layer.className = "dpr-hl-layer";
      shadow.appendChild(layer);

      (document.documentElement || document.body).appendChild(host);
      this.host = host;
      this.shadow = shadow;
    }

    createRing(el, label, severity = "high", spotlight = false) {
      if (!el || !el.getBoundingClientRect) return null;
      const rect = el.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return null;

      const pad = 4;
      const ring = document.createElement("div");
      ring.className = `ring ${severity}${spotlight ? " spotlight" : ""}`;
      ring.style.top = `${Math.max(2, rect.top - pad)}px`;
      ring.style.left = `${Math.max(2, rect.left - pad)}px`;
      ring.style.width = `${rect.width + pad * 2}px`;
      ring.style.height = `${rect.height + pad * 2}px`;

      const tag = document.createElement("span");
      tag.className = "tag";
      tag.textContent = label;
      ring.appendChild(tag);
      return ring;
    }

    spotlight(el, label, severity = "high") {
      if (!el) return false;
      this.ensureHost();
      try {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      } catch {
        // Fallback if scrollIntoView options unsupported
        el.scrollIntoView();
      }

      const layer = this.shadow.querySelector(".dpr-hl-layer");
      if (this.spotlightTimer) clearTimeout(this.spotlightTimer);

      // Wait briefly for smooth scroll to settle, then draw spotlight ring
      setTimeout(() => {
        layer.querySelectorAll(".ring.spotlight").forEach((n) => n.remove());
        const ring = this.createRing(el, label, severity, true);
        if (ring) {
          layer.appendChild(ring);
          this.spotlightTimer = setTimeout(() => {
            ring.remove();
            if (!this.persistentItems.length) this.clear();
          }, 2900);
        }
      }, 280);
      return true;
    }

    setPersistent(items = []) {
      this.persistentItems = items.filter((item) => item && item.el);
      if (!this.persistentItems.length) {
        this.clear();
        return;
      }
      this.ensureHost();
      window.addEventListener("scroll", this.repositionBound, { passive: true, capture: true });
      window.addEventListener("resize", this.repositionBound, { passive: true });
      this.redrawPersistent();
    }

    redrawPersistent() {
      if (!this.shadow) return;
      const layer = this.shadow.querySelector(".dpr-hl-layer");
      layer.querySelectorAll(".ring:not(.spotlight)").forEach((n) => n.remove());
      for (const item of this.persistentItems) {
        const ring = this.createRing(item.el, item.label, item.severity, false);
        if (ring) layer.appendChild(ring);
      }
    }

    clear() {
      this.persistentItems = [];
      window.removeEventListener("scroll", this.repositionBound, { capture: true });
      window.removeEventListener("resize", this.repositionBound);
      if (this.spotlightTimer) {
        clearTimeout(this.spotlightTimer);
        this.spotlightTimer = null;
      }
      if (this.host && this.host.parentNode) {
        this.host.parentNode.removeChild(this.host);
      }
      this.host = null;
      this.shadow = null;
    }
  }

  class RadarBanner {
    constructor(callbacks = {}) {
      this.callbacks = callbacks;
      this.collapsed = false;
      this.activeFilter = "all";
      this.openFindingIds = new Set();
      this.initializedOpenSet = false;
      this.highlightAllActive = false;
      this.position = null; // { left, top } once dragged
      this.host = null;
      this.shadow = null;
      this.lastState = null;
    }

    ensureHost() {
      let existing = document.getElementById(HOST_ID);
      if (existing && existing.shadowRoot) {
        this.host = existing;
        this.shadow = existing.shadowRoot;
        this.applyPosition();
        return;
      }

      if (existing) existing.remove();
      const host = document.createElement("div");
      host.id = HOST_ID;
      host.setAttribute("data-dpr-ui", "true");
      const shadow = host.attachShadow({ mode: "open" });

      const style = document.createElement("style");
      style.textContent = BANNER_CSS;
      shadow.appendChild(style);

      const container = document.createElement("div");
      container.className = "dpr-root";
      shadow.appendChild(container);

      (document.documentElement || document.body).appendChild(host);
      this.host = host;
      this.shadow = shadow;
      this.applyPosition();
    }

    applyPosition() {
      if (!this.host || !this.position) return;
      this.host.style.right = "auto";
      this.host.style.left = `${this.position.left}px`;
      this.host.style.top = `${this.position.top}px`;
    }

    attachDragBehavior(headerEl) {
      if (!headerEl || !this.host) return;
      let dragging = false;
      let moved = false;
      let startX = 0;
      let startY = 0;
      let startLeft = 0;
      let startTop = 0;

      headerEl.addEventListener("pointerdown", (e) => {
        if (e.target.closest(".icon-btn") || e.button !== 0) return;
        const rect = this.host.getBoundingClientRect();
        dragging = true;
        moved = false;
        startX = e.clientX;
        startY = e.clientY;
        startLeft = rect.left;
        startTop = rect.top;
        headerEl.classList.add("dragging");
        try {
          headerEl.setPointerCapture(e.pointerId);
        } catch {
          // Ignore if unsupported
        }
      });

      headerEl.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
        if (!moved) return;
        const rect = this.host.getBoundingClientRect();
        const maxLeft = Math.max(8, window.innerWidth - rect.width - 8);
        const maxTop = Math.max(8, window.innerHeight - 60);
        this.position = {
          left: Math.min(maxLeft, Math.max(8, startLeft + dx)),
          top: Math.min(maxTop, Math.max(8, startTop + dy))
        };
        this.applyPosition();
      });

      const endDrag = (e) => {
        if (!dragging) return;
        dragging = false;
        headerEl.classList.remove("dragging");
        try {
          headerEl.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
        if (!moved && !e.target.closest(".icon-btn")) {
          this.collapsed = !this.collapsed;
          this.render(this.lastState);
        }
      };

      headerEl.addEventListener("pointerup", endDrag);
      headerEl.addEventListener("pointercancel", endDrag);
    }

    render(state) {
      const findings = Array.isArray(state.findings) ? state.findings : [];
      const community = state.community || null;
      const communityTotal = community && community.data ? Number(community.data.totalReports || 0) : 0;

      if (!state.forceShow && findings.length === 0 && communityTotal === 0) {
        this.remove();
        return;
      }

      if (!this.initializedOpenSet && findings.length > 0) {
        // Open the first high finding by default so users immediately see an example
        this.openFindingIds.add(findings[0].id);
        this.initializedOpenSet = true;
      }

      if (typeof state.highlightAllActive === "boolean") {
        this.highlightAllActive = state.highlightAllActive;
      }

      this.lastState = state;
      this.ensureHost();

      const rootEl = this.shadow.querySelector(".dpr-root");
      const detectors = root.DPRDetectors;
      const risk = detectors && detectors.computeRiskScore
        ? detectors.computeRiskScore(findings, community && community.data)
        : { score: findings.length ? 40 : 0, level: getHighestSeverity(findings), label: findings.length ? "Caution" : "Clean" };

      const severity = findings.length ? getHighestSeverity(findings) : communityTotal >= 5 ? "high" : "medium";
      const isLocalOnly = !community || community.localOnly;
      const reportedRecently = Boolean(state.reportedRecently || (community && community.reportedRecently));
      const hasReportableCategory = findings.some((f) =>
        ["auto_renew", "cancel_friction", "fine_print", "pre_checked"].includes(f.category)
      );
      const canReport = Boolean(state.hostname && !reportedRecently && !isLocalOnly && hasReportableCategory);

      const counts = {
        all: findings.length,
        high: findings.filter((f) => f.severity === "high").length,
        medium: findings.filter((f) => f.severity === "medium").length,
        low: findings.filter((f) => f.severity === "low").length
      };

      const filtered = this.activeFilter === "all"
        ? findings
        : findings.filter((f) => f.severity === this.activeFilter);

      const filterHtml = findings.length
        ? `<div class="filter-row" role="tablist" aria-label="Filter findings by severity">
            <button type="button" class="filter-chip ${this.activeFilter === "all" ? "active" : ""}" data-filter="all">All (${counts.all})</button>
            ${counts.high ? `<button type="button" class="filter-chip high ${this.activeFilter === "high" ? "active" : ""}" data-filter="high">High (${counts.high})</button>` : ""}
            ${counts.medium ? `<button type="button" class="filter-chip medium ${this.activeFilter === "medium" ? "active" : ""}" data-filter="medium">Med (${counts.medium})</button>` : ""}
            ${counts.low ? `<button type="button" class="filter-chip ${this.activeFilter === "low" ? "active" : ""}" data-filter="low">Low (${counts.low})</button>` : ""}
          </div>`
        : "";

      const findingsHtml = filtered.length
        ? `<ul class="finding-list">${filtered
            .slice(0, 8)
            .map((f) => {
              const isOpen = this.openFindingIds.has(f.id);
              const isTruncated = Boolean(f.evidenceTruncated && f.evidenceFull && f.evidenceFull !== f.evidenceSnippet);
              const shortEsc = escapeHtml(f.evidenceSnippet);
              const fullEsc = escapeHtml(f.evidenceFull || f.evidenceSnippet);
              return `
              <li class="finding ${escapeHtml(f.severity)} ${isOpen ? "open" : ""}" data-finding-id="${escapeHtml(f.id)}">
                <div class="finding-head" data-action="accordion" data-id="${escapeHtml(f.id)}">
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
                        ? `<button class="evidence-toggle" type="button" data-action="expand-evidence">Show more</button>`
                        : ""
                    }
                  </div>
                  <div class="suggestion">${escapeHtml(f.suggestion)}</div>
                  <div class="item-actions">
                    <button type="button" class="mini-action" data-action="locate" data-id="${escapeHtml(f.id)}">Locate</button>
                    <button type="button" class="mini-action" data-action="copy" data-id="${escapeHtml(f.id)}">Copy</button>
                  </div>
                </div>
              </li>`;
            })
            .join("")}</ul>`
        : `<div class="empty-local">${findings.length ? "No findings match this filter." : "No local dark patterns detected right now."}</div>`;

      const statusHtml = state.statusMessage
        ? `<div class="status-msg ${state.statusIsError ? "error" : ""}">${escapeHtml(state.statusMessage)}</div>`
        : "";

      const reportLabel = reportedRecently
        ? "Reported (24h)"
        : !state.hostname
        ? "Local File"
        : isLocalOnly
        ? "Sync Offline"
        : "Report Site";

      rootEl.innerHTML = `
        <div class="card" role="region" aria-label="Dark Pattern & Hidden Renewal Radar">
          <div class="header" data-drag-handle="true" title="Click to collapse/expand, drag to move">
            <div class="header-left">
              <span class="radar-dot ${escapeHtml(severity)}"></span>
              <div class="title-wrap">
                <div class="title-row">
                  <span class="title">TrapRadar</span>
                  <span class="risk-chip ${escapeHtml(risk.level)}">${risk.score}/100</span>
                </div>
                <div class="subtitle">${findings.length} finding${findings.length === 1 ? "" : "s"}${communityTotal ? ` · ${communityTotal} community` : ""}</div>
              </div>
            </div>
            <div class="header-actions">
              <button class="icon-btn" data-action="toggle-collapse" title="${this.collapsed ? "Expand" : "Collapse"}" aria-label="Toggle details">${this.collapsed ? "+" : "−"}</button>
              <button class="icon-btn" data-action="dismiss" title="Dismiss banner" aria-label="Dismiss banner">×</button>
            </div>
          </div>
          <div class="risk-track"><div class="risk-fill" style="width:${risk.score}%"></div></div>
          <div class="body ${this.collapsed ? "collapsed" : ""}">
            <div class="community-bar">
              <div>${buildCommunityText(community)}</div>
              <span class="mode-pill ${isLocalOnly ? "local" : ""}">${isLocalOnly ? "Local" : community.fromCache ? "Cached" : "Live"}</span>
            </div>
            ${filterHtml}
            ${findingsHtml}
            <div class="footer">
              <button class="btn btn-secondary ${this.highlightAllActive ? "active" : ""}" data-action="highlight-all" ${findings.length ? "" : "disabled"}>${this.highlightAllActive ? "Clear Marks" : "Highlight All"}</button>
              <button class="btn btn-primary" data-action="report" ${canReport ? "" : "disabled"}>${escapeHtml(reportLabel)}</button>
              <button class="btn btn-secondary" data-action="ignore" ${state.hostname ? "" : "disabled"}>Ignore</button>
              ${statusHtml}
            </div>
          </div>
        </div>
      `;

      this.attachDragBehavior(rootEl.querySelector('[data-drag-handle="true"]'));

      const collapseBtn = rootEl.querySelector('[data-action="toggle-collapse"]');
      if (collapseBtn) {
        collapseBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          this.collapsed = !this.collapsed;
          this.render(this.lastState);
        });
      }

      const dismissBtn = rootEl.querySelector('[data-action="dismiss"]');
      if (dismissBtn) {
        dismissBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          this.remove();
          if (this.callbacks.onDismiss) this.callbacks.onDismiss();
        });
      }

      rootEl.querySelectorAll("[data-filter]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          this.activeFilter = btn.getAttribute("data-filter") || "all";
          this.render(this.lastState);
        });
      });

      rootEl.querySelectorAll('[data-action="accordion"]').forEach((head) => {
        head.addEventListener("click", (e) => {
          e.stopPropagation();
          const id = head.getAttribute("data-id");
          const li = head.closest(".finding");
          if (!id || !li) return;
          if (this.openFindingIds.has(id)) {
            this.openFindingIds.delete(id);
            li.classList.remove("open");
          } else {
            this.openFindingIds.add(id);
            li.classList.add("open");
          }
        });
      });

      rootEl.querySelectorAll('[data-action="locate"]').forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const id = btn.getAttribute("data-id");
          if (this.callbacks.onLocate && id) this.callbacks.onLocate(id);
        });
      });

      rootEl.querySelectorAll('[data-action="copy"]').forEach((btn) => {
        btn.addEventListener("click", async (e) => {
          e.stopPropagation();
          const id = btn.getAttribute("data-id");
          const found = findings.find((f) => f.id === id);
          if (!found) return;
          const text = `${found.title}\n"${found.evidenceFull || found.evidenceSnippet}"`;
          try {
            await navigator.clipboard.writeText(text);
            const old = btn.textContent;
            btn.textContent = "Copied!";
            setTimeout(() => { btn.textContent = old; }, 1200);
          } catch {
            btn.textContent = "Copy failed";
            setTimeout(() => { btn.textContent = "Copy"; }, 1200);
          }
        });
      });

      rootEl.querySelectorAll('[data-action="expand-evidence"]').forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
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

      const hlBtn = rootEl.querySelector('[data-action="highlight-all"]');
      if (hlBtn) {
        hlBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          this.highlightAllActive = !this.highlightAllActive;
          if (this.callbacks.onToggleHighlightAll) {
            this.callbacks.onToggleHighlightAll(this.highlightAllActive);
          }
          this.render(this.lastState);
        });
      }

      const reportBtn = rootEl.querySelector('[data-action="report"]');
      if (reportBtn) {
        reportBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          if (this.callbacks.onReport) this.callbacks.onReport();
        });
      }

      const ignoreBtn = rootEl.querySelector('[data-action="ignore"]');
      if (ignoreBtn) {
        ignoreBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          if (this.callbacks.onIgnore) this.callbacks.onIgnore();
        });
      }
    }

    remove() {
      if (this.host && this.host.parentNode) {
        this.host.parentNode.removeChild(this.host);
      }
      this.host = null;
      this.shadow = null;
    }
  }

  root.DPRBanner = { RadarBanner, HighlightOverlay, HIGHLIGHT_HOST_ID };
})(typeof globalThis !== "undefined" ? globalThis : window);
