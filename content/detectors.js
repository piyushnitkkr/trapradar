/**
 * Dark Pattern & Hidden Renewal Radar — Pure DOM Detectors
 *
 * Privacy guarantee: never reads values from password, credit-card, CVV,
 * or free-text form inputs, and never emits full URLs or query strings.
 */
(function initDetectors(root) {
  const BANNER_HOST_ID = "dark-pattern-radar-host";

  // Currency symbols and ISO codes supported for price extraction & annualization
  const CURRENCY_PATTERN = "(?:\\$|€|£|₹|USD\\s*|EUR\\s*|GBP\\s*|INR\\s*)";
  const AMOUNT_PATTERN = "(\\d{1,3}(?:,\\d{3})*(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,2})?)";
  const PERIOD_PATTERN = "(day|daily|wk|week|weekly|mo|mth|month|monthly|quarter|quarterly|yr|year|yearly|annual|annually)";

  const PRICE_WITH_PERIOD_RE = new RegExp(
    `(${CURRENCY_PATTERN})\\s*${AMOUNT_PATTERN}\\s*(?:\\/|per\\s+|a\\s+|every\\s+)?${PERIOD_PATTERN}\\b`,
    "gi"
  );

  const INTRO_JUMP_RE = new RegExp(
    `(?:trial|intro(?:ductory)?|first\\s+\\w+|promo|then|afterwards?|thereafter|renews?\\s+at|billed\\s+at)[^.\\n]{0,80}(${CURRENCY_PATTERN})\\s*${AMOUNT_PATTERN}[^.\\n]{0,25}(?:\\/|per\\s+|a\\s+)?${PERIOD_PATTERN}?`,
    "gi"
  );

  const AUTO_RENEW_PATTERNS = [
    /\bauto(?:matically)?[\s-]?renew(?:s|ed|ing|al)?\b/i,
    /\brecurring\s+(?:charge|billing|payment|subscription|fee)s?\b/i,
    /\bunless\s+(?:you\s+)?cancel(?:led|ed)?\b/i,
    /\buntil\s+(?:you\s+)?cancel(?:led|ed)?\b/i,
    /\bsubscription\s+(?:continues|renews|will\s+renew)\b/i,
    /\bbilled\s+(?:monthly|annually|yearly|quarterly|weekly)\s+until\b/i,
    /\bcharged\s+automatically\b/i,
    /\bconvert(?:s)?\s+to\s+a\s+paid\b/i
  ];

  const CANCEL_FRICTION_PATTERNS = [
    { re: /\bcancel(?:lation)?\s+(?:only\s+)?(?:by|via)\s+(?:phone|call|calling|email|mail|post|letter)\b/i, reason: "Requires phone, email, or mail to cancel" },
    { re: /\b(?:call|phone|email|contact)\s+(?:us|support|customer\s+service|billing)\s+to\s+cancel\b/i, reason: "Must contact support to cancel" },
    { re: /\bno\s+refunds?\b|\bnon-?refundable\b/i, reason: "States no refunds / non-refundable" },
    { re: /\bearly\s+termination\s+fee\b|\bcancellation\s+fee\b/i, reason: "Early termination or cancellation fee" },
    { re: /\b(?:at\s+least\s+)?\d+\s*(?:business\s+)?days?\s+(?:prior|before|advance\s+notice)\s+(?:to\s+)?(?:cancel|renewal|billing)\b/i, reason: "Requires advance notice window to cancel" },
    { re: /\bcancel\s+before\s+(?:your\s+)?trial\s+ends\b/i, reason: "Trial auto-converts unless cancelled beforehand" }
  ];

  const BILLING_KEYWORDS_RE = /\b(renew|renewal|recurring|auto-?renew|billed|billing|charge|charged|cancel|cancellation|refund|fee|trial|subscription|monthly|annual|yearly|terminate|notice)\b/i;

  const PRECHECKED_ADDON_RE = /\b(add-?on|protection|insurance|warranty|priority\s+support|auto-?renew|recurring|newsletter|marketing|sms\s+alerts|upgrade|bundle|membership|express|extended|backup|plan|donate|tip|carbon|offset)\b/i;

  const ACCEPT_CTA_RE = /\b(accept|subscribe|agree|start\s+(?:free\s+)?trial|upgrade|continue\s+with|get\s+started|enable|yes,?\s+add|confirm\s+&?\s*pay|allow\s+all|join\s+now)\b/i;
  const DECLINE_CTA_RE = /\b(decline|cancel|no\s+thanks?|skip|maybe\s+later|not\s+now|manage\s+(?:preferences|cookies|subscription)|reject|continue\s+without|dismiss|opt\s+out)\b/i;

  function normalizeCurrencySymbol(raw) {
    const token = String(raw || "").trim().toUpperCase();
    if (token === "$" || token === "USD") return "$";
    if (token === "€" || token === "EUR") return "€";
    if (token === "£" || token === "GBP") return "£";
    if (token === "₹" || token === "INR") return "₹";
    return token;
  }

  function periodToMultiplier(period) {
    const p = String(period || "").toLowerCase();
    if (p.startsWith("day") || p === "daily") return 365;
    if (p.startsWith("wk") || p.startsWith("week")) return 52;
    if (p.startsWith("mo") || p.startsWith("mth") || p.startsWith("month")) return 12;
    if (p.startsWith("quarter")) return 4;
    if (p.startsWith("yr") || p.startsWith("year") || p.startsWith("annual")) return 1;
    return 12;
  }

  function formatMoney(currency, amount) {
    const sym = normalizeCurrencySymbol(currency);
    const rounded = Number(amount);
    if (!Number.isFinite(rounded)) return `${sym}0`;
    return `${sym}${rounded.toLocaleString(undefined, { minimumFractionDigits: rounded % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;
  }

  /**
   * Parse a CSS color string ("rgb()", "rgba()", "#hex") into { r, g, b, a }.
   */
  function parseCssColor(colorStr) {
    if (!colorStr || typeof colorStr !== "string") return null;
    const str = colorStr.trim().toLowerCase();
    if (str === "transparent") return { r: 0, g: 0, b: 0, a: 0 };

    const rgbMatch = str.match(/^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
    if (rgbMatch) {
      let a = 1;
      if (rgbMatch[4] !== undefined) {
        a = rgbMatch[4].endsWith("%") ? parseFloat(rgbMatch[4]) / 100 : parseFloat(rgbMatch[4]);
      }
      return {
        r: Math.min(255, Math.max(0, Number(rgbMatch[1]))),
        g: Math.min(255, Math.max(0, Number(rgbMatch[2]))),
        b: Math.min(255, Math.max(0, Number(rgbMatch[3]))),
        a: Number.isFinite(a) ? Math.min(1, Math.max(0, a)) : 1
      };
    }

    const hexMatch = str.match(/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/);
    if (hexMatch) {
      let hex = hexMatch[1];
      if (hex.length === 3) {
        hex = hex.split("").map((c) => c + c).join("");
      }
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
      return { r, g, b, a };
    }

    return null;
  }

  function alphaComposite(fg, bg) {
    const a = fg.a + bg.a * (1 - fg.a);
    if (a === 0) return { r: 255, g: 255, b: 255, a: 1 };
    return {
      r: (fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / a,
      g: (fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / a,
      b: (fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / a,
      a
    };
  }

  /**
   * Compute cumulative effective opacity of an element by walking up ancestors.
   */
  function getEffectiveOpacity(el, win = window) {
    let opacity = 1;
    let current = el;
    while (current && current.nodeType === 1) {
      const val = parseFloat(win.getComputedStyle(current).opacity);
      if (Number.isFinite(val)) opacity *= Math.min(1, Math.max(0, val));
      if (opacity <= 0.01) return 0;
      current = current.parentElement;
    }
    return opacity;
  }

  /**
   * Walk up the DOM tree to compute an element's effective opaque background color.
   */
  function getEffectiveBackgroundColor(el, win = window) {
    const layers = [];
    let current = el;
    while (current && current.nodeType === 1) {
      const style = win.getComputedStyle(current);
      const parsed = parseCssColor(style.backgroundColor);
      if (parsed && parsed.a > 0) {
        layers.push(parsed);
        if (parsed.a >= 0.999) break;
      }
      current = current.parentElement;
    }

    // Default browser backdrop is white if nothing opaque was found
    let effective = { r: 255, g: 255, b: 255, a: 1 };
    for (let i = layers.length - 1; i >= 0; i--) {
      effective = alphaComposite(layers[i], effective);
    }
    return effective;
  }

  /**
   * WCAG 2.1 relative luminance for an RGB color.
   */
  function getRelativeLuminance(rgb) {
    const toLinear = (channel) => {
      const s = channel / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    const r = toLinear(rgb.r);
    const g = toLinear(rgb.g);
    const b = toLinear(rgb.b);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  /**
   * WCAG 2.1 contrast ratio between two RGB colors (1.0 to 21.0).
   */
  function getContrastRatio(fg, bg) {
    const l1 = getRelativeLuminance(fg);
    const l2 = getRelativeLuminance(bg);
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
  }

  function isInsideExtensionUI(el) {
    if (!el || el.nodeType !== 1) return false;
    return Boolean(el.closest && el.closest(`#${BANNER_HOST_ID}`));
  }

  function isElementVisible(el, win = window) {
    if (!el || el.nodeType !== 1) return false;
    if (isInsideExtensionUI(el)) return false;
    const style = win.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || parseFloat(style.opacity) === 0) {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function isSensitiveInput(el) {
    if (!el || el.tagName !== "INPUT") return false;
    const type = (el.getAttribute("type") || "").toLowerCase();
    if (type === "password" || type === "hidden") return true;
    const ac = (el.getAttribute("autocomplete") || "").toLowerCase();
    if (ac.startsWith("cc-")) return true;
    const nameId = `${el.name || ""} ${el.id || ""}`.toLowerCase();
    if (/\b(cardnumber|card-num|ccnum|cvv|cvc|security-?code|expiry|iban|routing)\b/.test(nameId)) {
      return true;
    }
    return false;
  }

  function cleanSnippet(text, maxLen = 190) {
    const normalized = String(text || "").replace(/\s+/g, " ").trim();
    if (normalized.length <= maxLen) return normalized;
    return `${normalized.slice(0, maxLen - 1).trim()}…`;
  }

  function buildEvidenceFields(text, maxLen = 190) {
    const normalized = String(text || "").replace(/\s+/g, " ").trim();
    const truncated = normalized.length > maxLen;
    return {
      evidenceSnippet: truncated ? `${normalized.slice(0, maxLen - 1).trim()}…` : normalized,
      evidenceFull: normalized,
      evidenceTruncated: truncated
    };
  }

  function extractPriceMentions(text) {
    const results = [];
    PRICE_WITH_PERIOD_RE.lastIndex = 0;
    let m;
    while ((m = PRICE_WITH_PERIOD_RE.exec(text)) !== null) {
      const currency = normalizeCurrencySymbol(m[1]);
      const amount = parseFloat(m[2].replace(/,/g, ""));
      const period = m[3];
      if (!Number.isFinite(amount) || amount <= 0) continue;
      const multiplier = periodToMultiplier(period);
      results.push({
        raw: m[0],
        currency,
        amount,
        period: period.toLowerCase(),
        annualized: amount * multiplier
      });
    }
    return results;
  }

  function estimateAnnualizedJump(text) {
    const mentions = extractPriceMentions(text);
    if (mentions.length >= 2) {
      // Group by currency so we never compare e.g. $29.99 against ₹2,499 as a "jump"
      const byCurrency = new Map();
      for (const m of mentions) {
        if (!byCurrency.has(m.currency)) byCurrency.set(m.currency, []);
        byCurrency.get(m.currency).push(m);
      }

      for (const group of byCurrency.values()) {
        if (group.length < 2) continue;
        const sorted = [...group].sort((a, b) => a.amount - b.amount);
        const lowest = sorted[0];
        const highest = sorted[sorted.length - 1];
        if (highest.annualized > lowest.annualized * 1.25 || highest.amount > lowest.amount * 1.5) {
          return {
            hasJump: true,
            introPrice: formatMoney(lowest.currency, lowest.amount),
            regularPrice: `${formatMoney(highest.currency, highest.amount)}/${highest.period}`,
            annualizedTotal: formatMoney(highest.currency, highest.annualized)
          };
        }
      }
    }

    if (mentions.length >= 1) {
      const only = mentions[0];
      return {
        hasJump: false,
        introPrice: null,
        regularPrice: `${formatMoney(only.currency, only.amount)}/${only.period}`,
        annualizedTotal: formatMoney(only.currency, only.annualized)
      };
    }

    INTRO_JUMP_RE.lastIndex = 0;
    const match = INTRO_JUMP_RE.exec(text);
    if (match) {
      const currency = normalizeCurrencySymbol(match[1] || "$");
      const amount = parseFloat((match[2] || "0").replace(/,/g, ""));
      const period = match[3] || "month";
      if (amount > 0) {
        return {
          hasJump: true,
          introPrice: null,
          regularPrice: `${formatMoney(currency, amount)}/${period.toLowerCase()}`,
          annualizedTotal: formatMoney(currency, amount * periodToMultiplier(period))
        };
      }
    }

    return null;
  }

  function getCandidateTextElements(doc = document) {
    const selector = "p, span, div, li, small, label, footer, section, td, strong, em, a";
    const nodes = Array.from(doc.querySelectorAll(selector));
    return nodes.filter((el) => {
      if (isInsideExtensionUI(el)) return false;
      const tag = el.tagName;
      if (tag === "SCRIPT" || tag === "STYLE" || tag === "NOSCRIPT" || tag === "INPUT" || tag === "TEXTAREA") {
        return false;
      }
      // Prefer leaf-ish elements with reasonable text length so we don't duplicate container walls
      const text = (el.textContent || "").trim();
      if (text.length < 18 || text.length > 650) return false;
      if (el.children.length > 4) return false;
      return true;
    });
  }

  /**
   * Remove duplicate parent/ancestor matches when a narrower child element
   * already matched the same category (or rule), and collapse overlapping text snippets.
   */
  function deduplicateMatches(matches, maxCount = 4) {
    // Keep only the innermost DOM match for each groupKey
    const innermost = matches.filter((m, idx) => {
      return !matches.some((other, otherIdx) => {
        if (idx === otherIdx) return false;
        if (m.groupKey !== other.groupKey) return false;
        if (m.el !== other.el && m.el.contains(other.el)) return true;
        return false;
      });
    });

    // Prefer shorter, cleaner snippets first when collapsing substring duplicates
    innermost.sort((a, b) => a.normText.length - b.normText.length);

    const kept = [];
    for (const m of innermost) {
      const isDuplicate = kept.some((existing) => {
        if (existing.groupKey !== m.groupKey) return false;
        if (existing.normText === m.normText) return true;
        if (existing.normText.length >= 18 && m.normText.includes(existing.normText)) return true;
        return false;
      });
      if (isDuplicate) continue;
      kept.push(m);
      if (kept.length >= maxCount) break;
    }

    return kept;
  }

  function detectAutoRenewClauses(doc = document, win = window, elementRegistry = null) {
    const matches = [];
    const elements = getCandidateTextElements(doc);

    for (const el of elements) {
      if (!isElementVisible(el, win)) continue;
      const text = (el.textContent || "").replace(/\s+/g, " ").trim();
      const matched = AUTO_RENEW_PATTERNS.some((re) => re.test(text));
      if (!matched) continue;

      const priceEst = estimateAnnualizedJump(text);
      let title = "Auto-renewal / recurring billing term detected";
      let suggestion = "Confirm the renewal date and whether you can disable auto-renew immediately after signup.";

      if (priceEst && priceEst.hasJump) {
        title = `Intro-to-standard renewal jump (~${priceEst.annualizedTotal}/year)`;
        suggestion = `Estimated recurring cost is ${priceEst.annualizedTotal}/yr (${priceEst.regularPrice}). Set a calendar reminder before the promo period ends.`;
      } else if (priceEst) {
        title = `Recurring charge detected (~${priceEst.annualizedTotal}/year)`;
        suggestion = `This appears to bill at ${priceEst.regularPrice} (~${priceEst.annualizedTotal}/yr). Verify cancellation steps before completing payment.`;
      }

      matches.push({
        el,
        groupKey: "auto_renew",
        normText: text.toLowerCase(),
        finding: {
          category: "auto_renew",
          severity: priceEst && priceEst.hasJump ? "high" : "medium",
          title,
          ...buildEvidenceFields(text),
          suggestion
        }
      });
    }

    return deduplicateMatches(matches, 4).map((m, i) => {
      const id = `auto_renew_${i + 1}`;
      if (elementRegistry) elementRegistry.set(id, m.el);
      return { id, ...m.finding };
    });
  }

  function detectCancellationFriction(doc = document, win = window, elementRegistry = null) {
    const matches = [];
    const elements = getCandidateTextElements(doc);

    for (const el of elements) {
      if (!isElementVisible(el, win)) continue;
      const text = (el.textContent || "").replace(/\s+/g, " ").trim();

      for (const rule of CANCEL_FRICTION_PATTERNS) {
        if (!rule.re.test(text)) continue;

        const isHigh = /phone|email|mail|fee|no\s+refunds?/i.test(rule.reason);
        matches.push({
          el,
          groupKey: rule.reason,
          normText: text.toLowerCase(),
          finding: {
            category: "cancel_friction",
            severity: isHigh ? "high" : "medium",
            title: `Cancellation friction: ${rule.reason}`,
            ...buildEvidenceFields(text),
            suggestion: "Save a screenshot of these terms and check for a self-serve cancellation toggle before paying."
          }
        });
        break;
      }
    }

    return deduplicateMatches(matches, 4).map((m, i) => {
      const id = `cancel_friction_${i + 1}`;
      if (elementRegistry) elementRegistry.set(id, m.el);
      return { id, ...m.finding };
    });
  }

  function detectFinePrint(doc = document, win = window, elementRegistry = null) {
    const matches = [];
    const elements = getCandidateTextElements(doc);

    for (const el of elements) {
      if (!isElementVisible(el, win)) continue;
      const text = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (!BILLING_KEYWORDS_RE.test(text)) continue;

      const style = win.getComputedStyle(el);
      const fontSize = parseFloat(style.fontSize) || 16;
      const fgParsed = parseCssColor(style.color) || { r: 0, g: 0, b: 0, a: 1 };
      const bgEffective = getEffectiveBackgroundColor(el, win);
      const effectiveOpacity = getEffectiveOpacity(el, win);
      const fgWithOpacity = { ...fgParsed, a: fgParsed.a * effectiveOpacity };
      const fgEffective = fgWithOpacity.a < 1 ? alphaComposite(fgWithOpacity, bgEffective) : fgWithOpacity;
      const contrast = getContrastRatio(fgEffective, bgEffective);

      const isTinyFont = fontSize < 11;
      const isLowContrast = contrast < 3.0;
      if (!isTinyFont && !isLowContrast) continue;

      const reasons = [];
      if (isTinyFont) reasons.push(`font-size ${fontSize.toFixed(1)}px (< 11px)`);
      if (isLowContrast) reasons.push(`contrast ${contrast.toFixed(2)}:1 (< 3:1)`);

      matches.push({
        el,
        groupKey: "fine_print",
        normText: text.toLowerCase(),
        finding: {
          category: "fine_print",
          severity: isTinyFont && isLowContrast ? "high" : "medium",
          title: `De-emphasized billing fine print (${reasons.join(", ")})`,
          ...buildEvidenceFields(text),
          suggestion: "Zoom in and read this buried disclosure carefully—critical renewal or refund limits are often hidden in tiny, faint text."
        }
      });
    }

    return deduplicateMatches(matches, 4).map((m, i) => {
      const id = `fine_print_${i + 1}`;
      if (elementRegistry) elementRegistry.set(id, m.el);
      return { id, ...m.finding };
    });
  }

  function getLabelTextForCheckbox(cb, doc = document) {
    if (cb.id) {
      const explicit = doc.querySelector(`label[for="${CSS.escape(cb.id)}"]`);
      if (explicit) return (explicit.textContent || "").trim();
    }
    const parentLabel = cb.closest("label");
    if (parentLabel) return (parentLabel.textContent || "").trim();
    const container = cb.closest("div, li, p, tr");
    if (container) return (container.textContent || "").trim();
    return cb.getAttribute("aria-label") || "";
  }

  function detectPreCheckedCheckboxes(doc = document, win = window, initialCheckedSet = null, elementRegistry = null) {
    const findings = [];
    const seen = new Set();
    const controls = Array.from(
      doc.querySelectorAll('input[type="checkbox"], [role="checkbox"], [role="switch"]')
    );

    for (const cb of controls) {
      if (isInsideExtensionUI(cb) || isSensitiveInput(cb)) continue;
      if (!isElementVisible(cb, win)) continue;

      const isNative = cb.tagName === "INPUT";
      const isCheckedNow = isNative ? cb.checked : cb.getAttribute("aria-checked") === "true";
      const wasCheckedInitially = initialCheckedSet
        ? initialCheckedSet.has(cb)
        : isNative
        ? cb.checked || cb.defaultChecked
        : isCheckedNow;

      if (!wasCheckedInitially && !isCheckedNow) continue;

      const labelText = getLabelTextForCheckbox(cb, doc).replace(/\s+/g, " ").trim();
      if (!labelText) continue;

      const looksRecurringOrAddon =
        PRECHECKED_ADDON_RE.test(labelText) ||
        BILLING_KEYWORDS_RE.test(labelText) ||
        /[$€£₹]\s*\d/.test(labelText);

      if (!looksRecurringOrAddon) continue;

      const key = labelText.slice(0, 80).toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);

      const id = `pre_checked_${findings.length + 1}`;
      if (elementRegistry) {
        elementRegistry.set(id, cb.closest("label, div, li") || cb);
      }

      findings.push({
        id,
        category: "pre_checked",
        severity: /[$€£₹]\s*\d|recurring|auto-?renew|monthly|annual/i.test(labelText) ? "high" : "medium",
        title: "Pre-checked add-on or billing option",
        ...buildEvidenceFields(labelText),
        suggestion: "Uncheck optional add-ons, protection plans, or recurring consent boxes before submitting your order."
      });

      if (findings.length >= 4) break;
    }

    return findings;
  }

  function findNearbyCommonContainer(elA, elB, maxDepth = 4) {
    let curr = elA;
    for (let depth = 0; depth <= maxDepth && curr && curr.nodeType === 1; depth++) {
      if (curr.contains(elB)) {
        const tag = curr.tagName;
        if (tag === "BODY" || tag === "HTML" || tag === "MAIN") return null;
        // Avoid matching unrelated buttons across giant page-wide wrappers
        const interactiveCount = curr.querySelectorAll(
          "button, a, [role='button'], input[type='submit'], input[type='button']"
        ).length;
        if (interactiveCount > 8) return null;
        return curr;
      }
      curr = curr.parentElement;
    }
    return null;
  }

  function detectAsymmetricCTAs(doc = document, win = window, elementRegistry = null) {
    const findings = [];
    const candidates = Array.from(
      doc.querySelectorAll("button, a, [role='button'], input[type='submit'], input[type='button']")
    ).filter((el) => {
      if (isInsideExtensionUI(el) || !isElementVisible(el, win)) return false;
      if (el.tagName === "INPUT") {
        const type = (el.getAttribute("type") || "").toLowerCase();
        if (type !== "submit" && type !== "button") return false;
      }
      return true;
    });

    const getLabel = (el) => {
      if (el.tagName === "INPUT") return (el.getAttribute("value") || el.getAttribute("aria-label") || "").trim();
      return (el.textContent || el.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim();
    };

    const accepts = [];
    const declines = [];

    for (const el of candidates) {
      const label = getLabel(el);
      if (!label || label.length > 80) continue;
      const rect = el.getBoundingClientRect();
      const area = rect.width * rect.height;
      if (area < 20) continue;

      if (ACCEPT_CTA_RE.test(label) && !DECLINE_CTA_RE.test(label)) {
        accepts.push({ el, label, area, rect });
      } else if (DECLINE_CTA_RE.test(label)) {
        declines.push({ el, label, area, rect });
      }
    }

    const seenPairs = new Set();

    for (const acc of accepts) {
      for (const dec of declines) {
        if (acc.el === dec.el) continue;

        // Ensure both CTAs belong to the same compact container (modal/card/form)
        const common = findNearbyCommonContainer(acc.el, dec.el, 4);
        if (!common) continue;

        const ratio = acc.area / Math.max(dec.area, 1);
        if (ratio < 2.2) continue;

        const pairKey = `${acc.label.toLowerCase()}|${dec.label.toLowerCase()}`;
        if (seenPairs.has(pairKey)) continue;
        seenPairs.add(pairKey);

        const id = `asymmetric_cta_${findings.length + 1}`;
        if (elementRegistry) elementRegistry.set(id, common);

        findings.push({
          id,
          category: "asymmetric_cta",
          severity: ratio >= 4.0 ? "high" : "low",
          title: `Asymmetric CTA buttons (${ratio.toFixed(1)}× size ratio)`,
          evidenceSnippet: `"${cleanSnippet(acc.label, 50)}" (${Math.round(acc.rect.width)}×${Math.round(acc.rect.height)}px) vs "${cleanSnippet(dec.label, 50)}" (${Math.round(dec.rect.width)}×${Math.round(dec.rect.height)}px)`,
          suggestion: "The primary action is visually much larger than the decline/cancel option. Read both choices before clicking."
        });

        if (findings.length >= 2) return findings;
      }
    }

    return findings;
  }

  function runAllDetectors(options = {}) {
    const doc = options.doc || document;
    const win = options.win || window;
    const initialCheckedSet = options.initialCheckedSet || null;
    const elementRegistry = options.elementRegistry || null;

    if (elementRegistry && typeof elementRegistry.clear === "function") {
      elementRegistry.clear();
    }

    const autoRenew = detectAutoRenewClauses(doc, win, elementRegistry);
    const cancelFriction = detectCancellationFriction(doc, win, elementRegistry);
    const finePrint = detectFinePrint(doc, win, elementRegistry);
    const preChecked = detectPreCheckedCheckboxes(doc, win, initialCheckedSet, elementRegistry);
    const asymmetricCta = detectAsymmetricCTAs(doc, win, elementRegistry);

    const all = [...autoRenew, ...cancelFriction, ...finePrint, ...preChecked, ...asymmetricCta];

    // Sort high -> medium -> low
    const order = { high: 0, medium: 1, low: 2 };
    all.sort((a, b) => (order[a.severity] ?? 3) - (order[b.severity] ?? 3));
    return all;
  }

  /**
   * Compute a 0–100 risk score and level from local findings + community reports.
   */
  function computeRiskScore(findings = [], communityData = null) {
    let score = 0;
    for (const f of findings) {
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

  function summarizeCategories(findings = []) {
    const flags = {
      auto_renew: false,
      cancel_friction: false,
      fine_print: false,
      pre_checked: false,
      asymmetric_cta: false
    };
    for (const f of findings) {
      if (f && Object.prototype.hasOwnProperty.call(flags, f.category)) {
        flags[f.category] = true;
      }
    }
    return flags;
  }

  function canonicalizeHostname(raw) {
    if (!raw || typeof raw !== "string") return "";
    let host = raw.trim().toLowerCase();
    try {
      if (host.includes("://")) {
        const parsed = new URL(host);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
        host = parsed.hostname.toLowerCase();
      } else {
        host = host.split("/")[0].split("?")[0].split("#")[0].split(":")[0];
      }
    } catch {
      return "";
    }
    host = host.replace(/^www\./, "").replace(/\.$/, "");
    if (!host || host === "localhost" || /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":")) {
      return "";
    }
    return host;
  }

  root.DPRDetectors = Object.freeze({
    BANNER_HOST_ID,
    parseCssColor,
    getEffectiveOpacity,
    getEffectiveBackgroundColor,
    getRelativeLuminance,
    getContrastRatio,
    estimateAnnualizedJump,
    detectAutoRenewClauses,
    detectCancellationFriction,
    detectFinePrint,
    detectPreCheckedCheckboxes,
    detectAsymmetricCTAs,
    runAllDetectors,
    computeRiskScore,
    summarizeCategories,
    canonicalizeHostname
  });
})(typeof globalThis !== "undefined" ? globalThis : window);
