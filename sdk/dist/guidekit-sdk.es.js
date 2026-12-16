var tt = Object.defineProperty;
var et = (o, i, t) => i in o ? tt(o, i, { enumerable: !0, configurable: !0, writable: !0, value: t }) : o[i] = t;
var p = (o, i, t) => et(o, typeof i != "symbol" ? i + "" : i, t);
class it {
  constructor(i, t = "http://127.0.0.1:8000/api/v1", e) {
    p(this, "baseUrl");
    p(this, "apiKey");
    p(this, "runtimeToken");
    p(this, "runtimeTokenExpiresAt", 0);
    p(this, "turnstileTokenProvider");
    this.apiKey = i, this.baseUrl = t.replace(/\/+$/, ""), this.turnstileTokenProvider = e;
  }
  setApiKey(i) {
    this.apiKey = i;
  }
  setBaseUrl(i) {
    this.baseUrl = i.replace(/\/+$/, "");
  }
  getTokenStorageKey() {
    return `guidekit_sdk_token_${this.apiKey}`;
  }
  async getRuntimeToken() {
    if (this.runtimeToken && Date.now() < this.runtimeTokenExpiresAt - 3e4)
      return this.runtimeToken;
    try {
      const s = sessionStorage.getItem(this.getTokenStorageKey());
      if (s) {
        const n = JSON.parse(s);
        if (n.token && typeof n.expiresAt == "number" && Date.now() < n.expiresAt - 3e4)
          return this.runtimeToken = n.token, this.runtimeTokenExpiresAt = n.expiresAt, n.token;
      }
    } catch {
    }
    const i = await fetch(`${this.baseUrl}/sdk/challenge-ticket`, {
      method: "POST",
      headers: { "X-GuideKit-Key": this.apiKey }
    });
    if (!i.ok)
      throw new Error(`Visitor verification could not start (${i.status})`);
    const t = await i.json();
    let e;
    if (this.turnstileTokenProvider)
      e = await this.turnstileTokenProvider(
        t.ticket,
        t.turnstile_site_key || void 0
      );
    else if (location.hostname === "localhost" || location.hostname === "127.0.0.1")
      e = "dev-bypass";
    else
      throw new Error("GuideKit visitor verification is not configured");
    const r = await fetch(`${this.baseUrl}/sdk/session`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-GuideKit-Key": this.apiKey
      },
      body: JSON.stringify({
        ticket: t.ticket,
        turnstile_token: e
      })
    });
    if (!r.ok)
      throw new Error(`Visitor verification failed (${r.status})`);
    const a = await r.json();
    this.runtimeToken = a.session_token, this.runtimeTokenExpiresAt = Date.parse(a.expires_at);
    try {
      sessionStorage.setItem(
        this.getTokenStorageKey(),
        JSON.stringify({ token: this.runtimeToken, expiresAt: this.runtimeTokenExpiresAt })
      );
    } catch {
    }
    return this.runtimeToken;
  }
  async runtimeHeaders(i = {}) {
    try {
      return {
        ...i,
        Authorization: `Bearer ${await this.getRuntimeToken()}`
      };
    } catch (t) {
      if (typeof location < "u" && (location.hostname === "localhost" || location.hostname === "127.0.0.1"))
        return {
          ...i,
          "X-GuideKit-Key": this.apiKey
        };
      throw t;
    }
  }
  /**
   * Synchronously read cached manifest from localStorage if present
   */
  getCachedManifest() {
    try {
      const i = localStorage.getItem(`guidekit_manifest_data_${this.apiKey}`);
      return i ? JSON.parse(i) : null;
    } catch {
      return null;
    }
  }
  /**
   * Fetch manifest with ETag caching
   */
  async fetchManifest() {
    const i = `guidekit_manifest_etag_${this.apiKey}`, t = `guidekit_manifest_data_${this.apiKey}`, e = localStorage.getItem(i);
    try {
      const r = await this.runtimeHeaders();
      e && (r["If-None-Match"] = e);
      const a = await fetch(`${this.baseUrl}/sdk/manifest`, {
        method: "GET",
        cache: "no-cache",
        headers: r
      });
      if (a.status === 304) {
        const l = localStorage.getItem(t);
        if (l)
          return JSON.parse(l);
      }
      if (!a.ok)
        throw new Error(`Manifest fetch failed with status ${a.status}`);
      const s = a.headers.get("ETag"), n = await a.json();
      return s && localStorage.setItem(i, s), localStorage.setItem(t, JSON.stringify(n)), n;
    } catch (r) {
      console.warn("[GuideKit] Manifest fetch error, falling back to cache:", r);
      const a = localStorage.getItem(t);
      return a ? JSON.parse(a) : null;
    }
  }
  /**
   * Send chat message to runtime router
   */
  async chat(i) {
    const t = await fetch(`${this.baseUrl}/sdk/chat`, {
      method: "POST",
      headers: await this.runtimeHeaders({
        "Content-Type": "application/json"
      }),
      body: JSON.stringify({
        visitor_id: i.visitorId,
        session_id: i.sessionId,
        message: i.message,
        locale: i.locale || "en",
        current_path: i.currentPath,
        auth_state: i.authState
      })
    });
    if (!t.ok) {
      const e = await t.text();
      throw new Error(`Chat API error (${t.status}): ${e}`);
    }
    return await t.json();
  }
  /**
   * Invoke Tier 3 Cloud AI Self-Healing Resolver
   */
  async heal(i) {
    const t = await fetch(`${this.baseUrl}/sdk/heal`, {
      method: "POST",
      headers: await this.runtimeHeaders({
        "Content-Type": "application/json"
      }),
      body: JSON.stringify({
        step_id: i.stepId,
        page_path: i.pagePath,
        dom_hash: i.domHash,
        locale: i.locale || "en",
        candidates: i.candidates
      })
    });
    if (!t.ok) {
      const e = await t.text();
      throw new Error(`Heal API error (${t.status}): ${e}`);
    }
    return await t.json();
  }
  /**
   * Send batched telemetry events
   */
  async sendEvents(i) {
    if (!(i.tourEvents.length === 0 && i.resolutionLogs.length === 0))
      try {
        await fetch(`${this.baseUrl}/sdk/events`, {
          method: "POST",
          headers: await this.runtimeHeaders({
            "Content-Type": "application/json"
          }),
          body: JSON.stringify({
            session_id: i.sessionId,
            tour_events: i.tourEvents,
            resolution_logs: i.resolutionLogs
          })
        });
      } catch (t) {
        console.warn("[GuideKit] Failed to flush telemetry batch:", t);
      }
  }
}
class rt {
  constructor(i, t) {
    p(this, "client");
    p(this, "tourEvents", []);
    p(this, "resolutionLogs", []);
    p(this, "sessionId");
    p(this, "flushTimer", null);
    this.client = i, this.sessionId = t, this.startPeriodicFlush(), typeof window < "u" && (window.addEventListener("beforeunload", () => this.flush()), document.addEventListener("visibilitychange", () => {
      document.visibilityState === "hidden" && this.flush();
    }));
  }
  setSessionId(i) {
    this.sessionId = i;
  }
  trackTourEvent(i) {
    this.tourEvents.push(i), this.tourEvents.length >= 10 && this.flush();
  }
  trackResolution(i) {
    this.resolutionLogs.push(i), this.resolutionLogs.length >= 10 && this.flush();
  }
  async flush() {
    if (this.tourEvents.length === 0 && this.resolutionLogs.length === 0) return;
    const i = [...this.tourEvents], t = [...this.resolutionLogs];
    this.tourEvents = [], this.resolutionLogs = [], await this.client.sendEvents({
      sessionId: this.sessionId,
      tourEvents: i,
      resolutionLogs: t
    });
  }
  startPeriodicFlush() {
    typeof window > "u" || (this.flushTimer = setInterval(() => {
      this.flush();
    }, 4e3));
  }
  destroy() {
    this.flushTimer && clearInterval(this.flushTimer), this.flush();
  }
}
const at = `
  #guidekit-spotlight-root {
    position: fixed;
    top: 0;
    left: 0;
    width: 100vw;
    height: 100vh;
    pointer-events: none;
    z-index: 2147483600;
    transition: opacity 0.2s ease;
  }

  .guidekit-spotlight-svg {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  .guidekit-spotlight-card {
    position: absolute;
    pointer-events: auto;
    background: #0D0E12;
    border: 1px solid #232631;
    border-radius: 12px;
    padding: 16px;
    width: 320px;
    box-shadow: 0 20px 40px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(255, 255, 255, 0.05);
    color: #F3F4F6;
    font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    font-size: 13px;
    line-height: 1.5;
    z-index: 2147483605;
    transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .guidekit-card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
  }

  .guidekit-step-badge {
    font-size: 11px;
    font-weight: 700;
    color: #10B981;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  .guidekit-tier-badge {
    font-size: 10px;
    padding: 2px 6px;
    border-radius: 4px;
    font-weight: 600;
  }
  .tier-primary { background: rgba(16, 185, 129, 0.15); color: #10B981; border: 1px solid rgba(16, 185, 129, 0.3); }
  .tier-fingerprint { background: rgba(59, 130, 246, 0.15); color: #60A5FA; border: 1px solid rgba(59, 130, 246, 0.3); }
  .tier-ai { background: rgba(245, 158, 11, 0.15); color: #F59E0B; border: 1px solid rgba(245, 158, 11, 0.3); }
  .tier-cache { background: rgba(168, 85, 247, 0.15); color: #C084FC; border: 1px solid rgba(168, 85, 247, 0.3); }

  .guidekit-card-title {
    font-size: 15px;
    font-weight: 700;
    color: #FFFFFF;
    margin: 4px 0 6px 0;
  }

  .guidekit-card-desc {
    color: #9CA3AF;
    font-size: 12px;
    margin-bottom: 14px;
  }

  .guidekit-card-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-top: 1px solid #1C1E26;
    padding-top: 10px;
    margin-top: 6px;
  }

  .guidekit-btn-group {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .guidekit-btn {
    padding: 6px 12px;
    border-radius: 6px;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
    border: 1px solid transparent;
    transition: all 0.15s ease;
  }

  .guidekit-btn-next { background: #10B981; color: #0A0A0C; }
  .guidekit-btn-next:hover { background: #059669; }
  .guidekit-btn-prev { background: #1A1C23; color: #D1D5DB; border-color: #282C37; }
  .guidekit-btn-prev:hover { background: #222530; }
  .guidekit-btn-close { background: transparent; color: #9CA3AF; padding: 4px 8px; }
  .guidekit-btn-close:hover { color: #FFFFFF; }
  .guidekit-btn-tts { background: #1A1C23; color: #FBBF24; border: 1px solid #282C37; padding: 5px 8px; }
`;
class ot {
  constructor() {
    p(this, "rootEl", null);
    p(this, "currentElement", null);
    p(this, "currentStep", null);
    p(this, "currentTier", "matched_primary");
    p(this, "locale", "en");
    p(this, "callbacks");
    p(this, "advanceListenerCleanups", []);
    p(this, "resizeHandler");
    this.resizeHandler = () => this.reposition(), this.injectStyles();
  }
  injectStyles() {
    if (!(typeof document > "u") && !document.getElementById("guidekit-spotlight-styles")) {
      const i = document.createElement("style");
      i.id = "guidekit-spotlight-styles", i.textContent = at, document.head.appendChild(i);
    }
  }
  /**
   * Highlight target element with SVG spotlight cutout and floating popover
   */
  highlight(i, t, e, r, a, s) {
    this.destroy(), this.currentElement = i, this.currentStep = t, this.currentTier = r, this.locale = a, this.callbacks = s, i.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" }), this.rootEl = document.createElement("div"), this.rootEl.id = "guidekit-spotlight-root", document.body.appendChild(this.rootEl), this.render(e), window.addEventListener("resize", this.resizeHandler, { passive: !0 }), window.addEventListener("scroll", this.resizeHandler, { passive: !0 }), this.bindAdvanceOnTrigger(i, t);
  }
  getTierBadge(i) {
    switch (i) {
      case "matched_primary":
        return { label: "Tier 1 · 0ms", className: "tier-primary" };
      case "matched_fingerprint":
        return { label: "Tier 2 · Fingerprint", className: "tier-fingerprint" };
      case "healed_by_ai":
        return { label: "Tier 3 · ⚡ Auto-Healed", className: "tier-ai" };
      case "cache_hit":
        return { label: "Tier 3 · ⚡ 0ms Cache Hit", className: "tier-cache" };
      default:
        return { label: "Text Guidance", className: "tier-primary" };
    }
  }
  render(i) {
    var C, P, D, U;
    if (!this.rootEl || !this.currentElement || !this.currentStep) return;
    const t = this.currentElement.getBoundingClientRect(), e = 6, r = Math.max(0, t.left - e), a = Math.max(0, t.top - e), s = t.width + e * 2, n = t.height + e * 2, l = 8, d = window.innerWidth, c = window.innerHeight, u = `M 0,0 L ${d},0 L ${d},${c} L 0,${c} Z M ${r + l},${a} L ${r + s - l},${a} Q ${r + s},${a} ${r + s},${a + l} L ${r + s},${a + n - l} Q ${r + s},${a + n} ${r + s - l},${a + n} L ${r + l},${a + n} Q ${r},${a + n} ${r},${a + n - l} L ${r},${a + l} Q ${r},${a} ${r + l},${a} Z`, h = this.getTierBadge(this.currentTier), f = this.currentStep.content || {}, g = f[this.locale] || f.en || {}, w = g.title || this.currentStep.guide_id || "Step", b = g.description || "", y = this.currentStep.execution_index <= 1, T = this.currentStep.execution_index >= i;
    this.rootEl.innerHTML = `
      <svg class="guidekit-spotlight-svg" viewBox="0 0 ${d} ${c}">
        <path d="${u}" fill="rgba(4, 5, 8, 0.72)" fill-rule="evenodd" />
        <rect x="${r}" y="${a}" width="${s}" height="${n}" rx="${l}" fill="none" stroke="#10B981" stroke-width="2" stroke-opacity="0.8" />
      </svg>
      <div class="guidekit-spotlight-card" id="guidekit-card">
        <div class="guidekit-card-header">
          <span class="guidekit-step-badge">Step ${this.currentStep.execution_index} of ${i}</span>
          <span class="guidekit-tier-badge ${h.className}">${h.label}</span>
        </div>
        <div class="guidekit-card-title">${w}</div>
        <div class="guidekit-card-desc">${b}</div>
        <div class="guidekit-card-footer">
          <button class="guidekit-btn guidekit-btn-tts" id="gk-btn-tts" title="Listen instructions">🔊</button>
          <div class="guidekit-btn-group">
            ${y ? "" : '<button class="guidekit-btn guidekit-btn-prev" id="gk-btn-prev">← Prev</button>'}
            <button class="guidekit-btn guidekit-btn-next" id="gk-btn-next">${T ? "Finish ✓" : "Next →"}</button>
            <button class="guidekit-btn guidekit-btn-close" id="gk-btn-close">×</button>
          </div>
        </div>
      </div>
    `;
    const E = this.rootEl.querySelector("#guidekit-card");
    E && this.positionCard(E, t), (C = this.rootEl.querySelector("#gk-btn-next")) == null || C.addEventListener("click", () => {
      var A;
      return (A = this.callbacks) == null ? void 0 : A.onNext();
    }), (P = this.rootEl.querySelector("#gk-btn-prev")) == null || P.addEventListener("click", () => {
      var A;
      return (A = this.callbacks) == null ? void 0 : A.onPrev();
    }), (D = this.rootEl.querySelector("#gk-btn-close")) == null || D.addEventListener("click", () => {
      var A;
      return (A = this.callbacks) == null ? void 0 : A.onClose();
    }), (U = this.rootEl.querySelector("#gk-btn-tts")) == null || U.addEventListener("click", () => this.speak(w, b));
  }
  positionCard(i, t) {
    let s = t.bottom + 12, n = t.left;
    s + 180 > window.innerHeight - 20 && (s = Math.max(20, t.top - 180 - 12)), n + 320 > window.innerWidth - 20 && (n = Math.max(20, window.innerWidth - 320 - 20)), i.style.top = `${s}px`, i.style.left = `${n}px`;
  }
  reposition() {
    if (!this.rootEl || !this.currentElement || !this.currentStep) return;
    const i = this.currentElement.getBoundingClientRect(), t = 6, e = Math.max(0, i.left - t), r = Math.max(0, i.top - t), a = i.width + t * 2, s = i.height + t * 2, n = 8, l = window.innerWidth, d = window.innerHeight, c = this.rootEl.querySelector("path"), u = this.rootEl.querySelector("rect"), h = this.rootEl.querySelector("svg");
    if (c && u && h) {
      h.setAttribute("viewBox", `0 0 ${l} ${d}`);
      const g = `M 0,0 L ${l},0 L ${l},${d} L 0,${d} Z M ${e + n},${r} L ${e + a - n},${r} Q ${e + a},${r} ${e + a},${r + n} L ${e + a},${r + s - n} Q ${e + a},${r + s} ${e + a - n},${r + s} L ${e + n},${r + s} Q ${e},${r + s} ${e},${r + s - n} L ${e},${r + n} Q ${e},${r} ${e + n},${r} Z`;
      c.setAttribute("d", g), u.setAttribute("x", `${e}`), u.setAttribute("y", `${r}`), u.setAttribute("width", `${a}`), u.setAttribute("height", `${s}`);
    }
    const f = this.rootEl.querySelector("#guidekit-card");
    f && this.positionCard(f, i);
  }
  bindAdvanceOnTrigger(i, t) {
    this.clearAdvanceListeners();
    const e = t.advance_on || "click";
    if (e === "click") {
      const r = () => {
        var a, s, n;
        (s = (a = this.callbacks) == null ? void 0 : a.onStepCompleted) == null || s.call(a, t), (n = this.callbacks) == null || n.onNext();
      };
      i.addEventListener("click", r, { once: !0 }), this.advanceListenerCleanups.push(() => i.removeEventListener("click", r));
    } else if (e === "input_valid") {
      const r = (a) => {
        var s, n, l;
        a.key === "Enter" && ((n = (s = this.callbacks) == null ? void 0 : s.onStepCompleted) == null || n.call(s, t), (l = this.callbacks) == null || l.onNext());
      };
      i.addEventListener("keydown", r), this.advanceListenerCleanups.push(() => i.removeEventListener("keydown", r));
    }
  }
  clearAdvanceListeners() {
    for (const i of this.advanceListenerCleanups)
      i();
    this.advanceListenerCleanups = [];
  }
  speak(i, t) {
    if (!(typeof window > "u" || !("speechSynthesis" in window)))
      try {
        window.speechSynthesis.cancel();
        const e = new SpeechSynthesisUtterance(`${i}. ${t}`);
        e.lang = this.locale === "hi" ? "hi-IN" : "en-US", window.speechSynthesis.speak(e);
      } catch {
      }
  }
  destroy() {
    this.clearAdvanceListeners(), window.removeEventListener("resize", this.resizeHandler), window.removeEventListener("scroll", this.resizeHandler), this.rootEl && (this.rootEl.remove(), this.rootEl = null), this.currentElement = null, this.currentStep = null;
  }
}
function st(o) {
  if (o.id)
    return `#${typeof CSS < "u" && CSS.escape ? CSS.escape(o.id) : o.id}`;
  const i = o.getAttribute("data-guide-id");
  if (i)
    return `[data-guide-id="${i}"]`;
  const t = o.getAttribute("data-testid");
  if (t)
    return `[data-testid="${t}"]`;
  const e = o.getAttribute("name");
  if (e && o.tagName.toLowerCase() === "input")
    return `input[name="${e}"]`;
  const r = o.tagName.toLowerCase(), a = Array.from(o.classList).filter((s) => !s.includes(":") && !s.includes("[") && !s.includes("/"));
  return a.length > 0 ? `${r}.${a.slice(0, 2).join(".")}` : r;
}
function nt(o = 40) {
  if (typeof document > "u") return [];
  const i = [
    "button",
    "a[href]",
    "input",
    "select",
    "textarea",
    "[role='button']",
    "[role='link']",
    "[role='tab']",
    "[role='checkbox']"
  ], t = Array.from(document.querySelectorAll(i.join(","))), e = [];
  for (let r = 0; r < t.length && e.length < o; r++) {
    const a = t[r];
    if (a.closest("guidekit-widget") || a.closest("#guidekit-spotlight-root"))
      continue;
    const s = a.getBoundingClientRect(), n = window.getComputedStyle ? window.getComputedStyle(a) : null;
    if (!(s.width > 0 && s.height > 0 && (n == null ? void 0 : n.display) !== "none" && (n == null ? void 0 : n.visibility) !== "hidden")) continue;
    const d = a.tagName.toLowerCase(), c = a.getAttribute("role") || (d === "button" ? "button" : d === "a" ? "link" : void 0), u = (a.innerText || a.textContent || "").replace(/\s+/g, " ").trim(), h = a.getAttribute("aria-label") || a.getAttribute("title") || void 0, f = st(a), g = {};
    for (const y of ["id", "class", "name", "type", "data-testid", "data-guide-id", "placeholder"]) {
      const T = a.getAttribute(y);
      T && (g[y] = T);
    }
    const w = a.closest("header, nav, main, footer, section, form"), b = w ? `${w.tagName.toLowerCase()}${w.id ? "#" + w.id : ""}` : void 0;
    e.push({
      candidate_id: `cand_${e.length}_${d}_${g.id || "elem"}`,
      tag: d,
      role: c,
      text: u.substring(0, 100) || void 0,
      accessible_name: h,
      css_selector: f,
      attrs: g,
      landmark: b
    });
  }
  return e;
}
async function lt(o) {
  const i = o.map((e) => `${e.tag}|${e.attrs.id || ""}|${e.attrs["data-testid"] || ""}|${e.text || ""}`).sort().join(";");
  if (typeof crypto < "u" && crypto.subtle && typeof TextEncoder < "u")
    try {
      const e = new TextEncoder().encode(i), r = await crypto.subtle.digest("SHA-256", e);
      return Array.from(new Uint8Array(r)).map((s) => s.toString(16).padStart(2, "0")).join("");
    } catch {
    }
  let t = 2166136261;
  for (let e = 0; e < i.length; e++)
    t ^= i.charCodeAt(e), t += (t << 1) + (t << 4) + (t << 7) + (t << 8) + (t << 24);
  return "dom_" + (t >>> 0).toString(16);
}
function B(o) {
  if (!o || typeof window > "u") return !1;
  try {
    if (o.type === "cookie" && o.name)
      return document.cookie.split(";").some((i) => i.trim().startsWith(`${o.name}=`));
    if (o.type === "localStorage" && o.key) {
      const i = localStorage.getItem(o.key);
      return i !== null && i !== "" && i !== "null" && i !== "undefined";
    }
    if (o.type === "dom" && o.selector)
      return document.querySelector(o.selector) !== null;
  } catch {
    return !1;
  }
  return !1;
}
function R() {
  var t;
  if (typeof window > "u") return "/";
  const o = document.querySelector("[data-current-route]");
  if (o) {
    const e = o.getAttribute("data-current-route");
    if (e) return e.startsWith("/") ? e : "/" + e;
  }
  const i = (t = document.body) == null ? void 0 : t.getAttribute("data-guidekit-route");
  return i ? i.startsWith("/") ? i : "/" + i : window.location.pathname || "/";
}
function dt(o) {
  var e;
  if (typeof window > "u")
    return { is_logged_in: !1, role: null };
  let i = !1;
  if (o != null && o.signed_in && B(o.signed_in) && (i = !0), !i && (o != null && o.alt) && Array.isArray(o.alt)) {
    for (const r of o.alt)
      if (B(r)) {
        i = !0;
        break;
      }
  }
  if (!i) {
    const r = [
      "token",
      "access_token",
      "auth_token",
      "session",
      "driver_token",
      "passenger_token",
      "guidekit_demo_auth"
    ];
    for (const a of r) {
      const s = localStorage.getItem(a);
      if (s && s !== "false" && s !== "null" && s !== "") {
        i = !0;
        break;
      }
    }
  }
  let t = null;
  if (i) {
    if (o != null && o.role_source) {
      const r = o.role_source;
      if (r.type === "localStorage" && r.key)
        t = localStorage.getItem(r.key);
      else if (r.type === "dom" && r.selector) {
        const a = document.querySelector(r.selector);
        a && (t = r.attribute ? a.getAttribute(r.attribute) : ((e = a.textContent) == null ? void 0 : e.trim()) || null);
      }
    }
    t || (t = localStorage.getItem("role") || localStorage.getItem("user_role") || (localStorage.getItem("driver_token") ? "driver" : null) || (localStorage.getItem("passenger_token") ? "passenger" : null));
  }
  return {
    is_logged_in: i,
    role: t ? t.toLowerCase() : null
  };
}
function j(o) {
  return o ? o.tagName.toLowerCase() === "option" ? o.closest("select") || o.parentElement : o : null;
}
function L(o) {
  if (!o.isConnected) return !1;
  if (o.tagName.toLowerCase() === "option") {
    const e = o.closest("select") || o.parentElement;
    if (e) return L(e);
  }
  const i = o.getBoundingClientRect();
  if (i.width <= 0 || i.height <= 0) return !1;
  const t = window.getComputedStyle ? window.getComputedStyle(o) : null;
  return !(t && (t.display === "none" || t.visibility === "hidden" || t.opacity === "0"));
}
function ct(o) {
  if (typeof document > "u") return null;
  const i = o.target_fingerprint || {}, t = i.guide_id || o.guide_id;
  if (t) {
    const r = j(document.querySelector(`[data-guide-id="${t}"]`));
    if (r && L(r)) return r;
  }
  if (i.attrs && i.attrs["data-testid"]) {
    const r = j(document.querySelector(`[data-testid="${i.attrs["data-testid"]}"]`));
    if (r && L(r)) return r;
  }
  const e = i.css || i.primary_selector;
  if (e)
    try {
      const r = j(document.querySelector(e));
      if (r && L(r)) return r;
    } catch {
    }
  if (i.attrs && i.attrs.id) {
    const r = j(document.getElementById(i.attrs.id));
    if (r && L(r)) return r;
  }
  return null;
}
function ht(o) {
  if (typeof document > "u") return { element: null, score: 0 };
  const i = o.target_fingerprint || {}, t = (i.tag || "").toLowerCase(), e = (i.role || (t === "button" ? "button" : t === "a" ? "link" : "")).toLowerCase(), r = (i.text || "").toLowerCase().trim(), a = i.attrs || {}, s = Array.from(
    document.querySelectorAll("button, a, input, select, textarea, [role='button'], [role='link']")
  ).filter((d) => d.closest("guidekit-widget") || d.closest("#guidekit-spotlight-root") ? !1 : L(d));
  let n = null, l = 0;
  for (const d of s) {
    let c = 0;
    const u = d.tagName.toLowerCase(), h = (d.getAttribute("role") || (u === "button" ? "button" : u === "a" ? "link" : "")).toLowerCase(), f = (d.innerText || d.textContent || "").toLowerCase().trim(), g = d.getAttribute("data-testid") || "", w = d.id || "";
    e && h === e ? c += 0.35 : t && u === t && (c += 0.3), r && f && (f === r ? c += 0.45 : (f.includes(r) || r.includes(f)) && (c += 0.3)), a["data-testid"] && g && (g === a["data-testid"] ? c += 0.3 : (g.includes(a["data-testid"]) || a["data-testid"].includes(g)) && (c += 0.15)), a.id && w && w === a.id && (c += 0.2), c > l && (l = c, n = d);
  }
  return l >= 0.72 ? { element: n, score: l } : { element: null, score: l };
}
async function pt(o, i, t, e = "en") {
  const r = Date.now(), a = R(), s = ct(o);
  if (s) {
    const h = Date.now() - r;
    return t.trackResolution({
      step_id: o.step_id,
      status: "matched_primary",
      resolution_ms: h,
      page_path: a
    }), {
      element: s,
      status: "matched_primary",
      confidence: 1,
      resolutionTimeMs: h
    };
  }
  const n = ht(o);
  if (n.element) {
    const h = Date.now() - r;
    return t.trackResolution({
      step_id: o.step_id,
      status: "matched_fingerprint",
      resolution_ms: h,
      page_path: a
    }), {
      element: n.element,
      status: "matched_fingerprint",
      confidence: n.score,
      resolutionTimeMs: h
    };
  }
  try {
    const h = nt(40), f = await lt(h), g = await i.heal({
      stepId: o.step_id,
      pagePath: a,
      domHash: f,
      locale: e,
      candidates: h
    }), w = Date.now() - r;
    if ((g.status === "healed_by_ai" || g.status === "cache_hit") && g.suggested_selector) {
      const b = document.querySelector(g.suggested_selector);
      if (b && L(b))
        return t.trackResolution({
          step_id: o.step_id,
          status: g.status,
          resolution_ms: w,
          page_path: a,
          dom_hash: f,
          detected_dom_selector: g.suggested_selector
        }), {
          element: b,
          status: g.status,
          suggestedSelector: g.suggested_selector,
          confidence: g.confidence,
          resolutionTimeMs: w
        };
    }
  } catch (h) {
    console.warn("[GuideKit] Tier 3 AI heal failed or was unreachable:", h);
  }
  const l = Date.now() - r, d = o.content || {}, c = d[e] || d.en || {}, u = c.description || c.title || `Perform action on ${o.route_pattern}`;
  return t.trackResolution({
    step_id: o.step_id,
    status: "fallback_to_text",
    resolution_ms: l,
    page_path: a
  }), {
    element: null,
    status: "fallback_to_text",
    fallbackText: u,
    confidence: 0,
    resolutionTimeMs: l
  };
}
const gt = '/*! tailwindcss v4.3.5 | MIT License | https://tailwindcss.com */@layer properties{@supports (((-webkit-hyphens:none)) and (not (margin-trim:block))) or ((-moz-orient:inline) and (not (color:rgb(from red r g b)))){*,:before,:after,::backdrop{--tw-translate-x:0;--tw-translate-y:0;--tw-translate-z:0;--tw-rotate-x:initial;--tw-rotate-y:initial;--tw-rotate-z:initial;--tw-skew-x:initial;--tw-skew-y:initial;--tw-border-style:solid;--tw-leading:initial;--tw-font-weight:initial;--tw-tracking:initial;--tw-shadow:0 0 #0000;--tw-shadow-color:initial;--tw-shadow-alpha:100%;--tw-inset-shadow:0 0 #0000;--tw-inset-shadow-color:initial;--tw-inset-shadow-alpha:100%;--tw-ring-color:initial;--tw-ring-shadow:0 0 #0000;--tw-inset-ring-color:initial;--tw-inset-ring-shadow:0 0 #0000;--tw-ring-inset:initial;--tw-ring-offset-width:0px;--tw-ring-offset-color:#fff;--tw-ring-offset-shadow:0 0 #0000;--tw-outline-style:solid;--tw-blur:initial;--tw-brightness:initial;--tw-contrast:initial;--tw-grayscale:initial;--tw-hue-rotate:initial;--tw-invert:initial;--tw-opacity:initial;--tw-saturate:initial;--tw-sepia:initial;--tw-drop-shadow:initial;--tw-drop-shadow-color:initial;--tw-drop-shadow-alpha:100%;--tw-drop-shadow-size:initial;--tw-backdrop-blur:initial;--tw-backdrop-brightness:initial;--tw-backdrop-contrast:initial;--tw-backdrop-grayscale:initial;--tw-backdrop-hue-rotate:initial;--tw-backdrop-invert:initial;--tw-backdrop-opacity:initial;--tw-backdrop-saturate:initial;--tw-backdrop-sepia:initial;--tw-duration:initial}}}@layer theme{:root,:host{--font-sans:-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", "Noto Sans", Arial, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji";--font-mono:ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;--color-red-100:oklch(93.6% .032 17.717);--color-red-300:oklch(80.8% .114 19.571);--color-red-400:oklch(70.4% .191 22.216);--color-red-950:oklch(25.8% .092 26.042);--color-amber-200:oklch(92.4% .12 95.746);--color-amber-300:oklch(87.9% .169 91.605);--color-amber-400:oklch(82.8% .189 84.429);--color-amber-950:oklch(27.9% .077 45.635);--color-emerald-400:oklch(76.5% .177 163.223);--color-white:#fff;--spacing:.25rem;--text-xs:.75rem;--text-xs--line-height:calc(1 / .75);--text-sm:.875rem;--text-sm--line-height:calc(1.25 / .875);--font-weight-medium:500;--radius-md:.375rem;--radius-lg:.5rem;--radius-xl:.75rem;--radius-2xl:1rem;--animate-pulse:pulse 2s cubic-bezier(.4, 0, .6, 1) infinite;--blur-2xl:40px;--default-transition-duration:.15s;--default-transition-timing-function:cubic-bezier(.4, 0, .2, 1);--default-font-family:var(--font-sans);--default-mono-font-family:var(--font-mono)}}@layer base{*,:after,:before,::backdrop{box-sizing:border-box;border:0 solid;margin:0;padding:0}::file-selector-button{box-sizing:border-box;border:0 solid;margin:0;padding:0}html,:host{-webkit-text-size-adjust:100%;-moz-tab-size:4;tab-size:4;line-height:1.5;font-family:var(--default-font-family,-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", "Noto Sans", Arial, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji");font-feature-settings:var(--default-font-feature-settings,normal);font-variation-settings:var(--default-font-variation-settings,normal);-webkit-tap-highlight-color:transparent}hr{height:0;color:inherit;border-top-width:1px}abbr:where([title]){-webkit-text-decoration:underline dotted;text-decoration:underline dotted}h1,h2,h3,h4,h5,h6{font-size:inherit;font-weight:inherit}a{color:inherit;-webkit-text-decoration:inherit;text-decoration:inherit}b,strong{font-weight:bolder}code,kbd,samp,pre{font-family:var(--default-mono-font-family,ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace);font-feature-settings:var(--default-mono-font-feature-settings,normal);font-variation-settings:var(--default-mono-font-variation-settings,normal);font-size:1em}small{font-size:80%}sub,sup{vertical-align:baseline;font-size:75%;line-height:0;position:relative}sub{bottom:-.25em}sup{top:-.5em}table{text-indent:0;border-color:inherit;border-collapse:collapse}:-moz-focusring:where(:not(iframe)){outline:auto}progress{vertical-align:baseline}summary{display:list-item}ol,ul,menu{list-style:none}img,svg,video,canvas,audio,iframe,embed,object{vertical-align:middle;display:block}img,video{max-width:100%;height:auto}button,input,select,optgroup,textarea{font:inherit;font-feature-settings:inherit;font-variation-settings:inherit;letter-spacing:inherit;color:inherit;opacity:1;background-color:#0000;border-radius:0}::file-selector-button{font:inherit;font-feature-settings:inherit;font-variation-settings:inherit;letter-spacing:inherit;color:inherit;opacity:1;background-color:#0000;border-radius:0}:where(select:is([multiple],[size])) optgroup{font-weight:bolder}:where(select:is([multiple],[size])) optgroup option{padding-inline-start:20px}::file-selector-button{margin-inline-end:4px}::placeholder{opacity:1}@supports (not ((-webkit-appearance:-apple-pay-button))) or (contain-intrinsic-size:1px){::placeholder{color:currentColor}@supports (color:color-mix(in lab,red,red)){::placeholder{color:color-mix(in oklab,currentcolor 50%,transparent)}}}textarea{resize:vertical}::-webkit-search-decoration{-webkit-appearance:none}::-webkit-date-and-time-value{min-height:1lh;text-align:inherit}::-webkit-datetime-edit{display:inline-flex}::-webkit-datetime-edit-fields-wrapper{padding:0}::-webkit-datetime-edit{padding-block:0}::-webkit-datetime-edit-year-field{padding-block:0}::-webkit-datetime-edit-month-field{padding-block:0}::-webkit-datetime-edit-day-field{padding-block:0}::-webkit-datetime-edit-hour-field{padding-block:0}::-webkit-datetime-edit-minute-field{padding-block:0}::-webkit-datetime-edit-second-field{padding-block:0}::-webkit-datetime-edit-millisecond-field{padding-block:0}::-webkit-datetime-edit-meridiem-field{padding-block:0}::-webkit-calendar-picker-indicator{line-height:1}:-moz-ui-invalid{box-shadow:none}button,input:where([type=button],[type=reset],[type=submit]){-webkit-appearance:button;-moz-appearance:button;appearance:button}::file-selector-button{-webkit-appearance:button;-moz-appearance:button;appearance:button}::-webkit-inner-spin-button{height:auto}::-webkit-outer-spin-button{height:auto}[hidden]:where(:not([hidden=until-found])){display:none!important}}@layer components;@layer utilities{.pointer-events-auto{pointer-events:auto}.pointer-events-none{pointer-events:none}.visible{visibility:visible}.sr-only{clip-path:inset(50%);white-space:nowrap;border-width:0;width:1px;height:1px;margin:-1px;padding:0;position:absolute;overflow:hidden}.absolute{position:absolute}.fixed{position:fixed}.relative{position:relative}.inset-x-0{inset-inline:0}.top-0{top:0}.left-1{left:var(--spacing)}.left-1\\/2{left:50%}.z-0{z-index:0}.z-10{z-index:10}.z-20{z-index:20}.z-\\[2147483640\\]{z-index:2147483640}.container{width:100%}@media (min-width:40rem){.container{max-width:40rem}}@media (min-width:48rem){.container{max-width:48rem}}@media (min-width:64rem){.container{max-width:64rem}}@media (min-width:80rem){.container{max-width:80rem}}@media (min-width:96rem){.container{max-width:96rem}}.mx-4{margin-inline:calc(var(--spacing) * 4)}.mt-1{margin-top:var(--spacing)}.mt-2{margin-top:calc(var(--spacing) * 2)}.mt-3{margin-top:calc(var(--spacing) * 3)}.-mb-\\[2px\\]{margin-bottom:-2px}.-mb-\\[3px\\]{margin-bottom:-3px}.-mb-\\[4px\\]{margin-bottom:-4px}.mb-1{margin-bottom:var(--spacing)}.mb-1\\.5{margin-bottom:calc(var(--spacing) * 1.5)}.mb-2{margin-bottom:calc(var(--spacing) * 2)}.mb-3{margin-bottom:calc(var(--spacing) * 3)}.ml-9{margin-left:calc(var(--spacing) * 9)}.block{display:block}.flex{display:flex}.grid{display:grid}.hidden{display:none}.inline{display:inline}.inline-block{display:inline-block}.inline-flex{display:inline-flex}.table{display:table}.h-1{height:var(--spacing)}.h-1\\.5{height:calc(var(--spacing) * 1.5)}.h-4{height:calc(var(--spacing) * 4)}.h-7{height:calc(var(--spacing) * 7)}.h-8{height:calc(var(--spacing) * 8)}.h-9{height:calc(var(--spacing) * 9)}.h-10{height:calc(var(--spacing) * 10)}.h-11{height:calc(var(--spacing) * 11)}.h-12{height:calc(var(--spacing) * 12)}.h-14{height:calc(var(--spacing) * 14)}.h-\\[17px\\]{height:17px}.h-\\[18px\\]{height:18px}.h-\\[min\\(var\\(--gk-panel-height\\)\\,calc\\(100dvh-32px\\)\\)\\]{height:min(var(--gk-panel-height),calc(100dvh - 32px))}.h-full{height:100%}.min-h-11{min-height:calc(var(--spacing) * 11)}.min-h-12{min-height:calc(var(--spacing) * 12)}.min-h-14{min-height:calc(var(--spacing) * 14)}.min-h-16{min-height:calc(var(--spacing) * 16)}.min-h-\\[34px\\]{min-height:34px}.min-h-\\[46px\\]{min-height:46px}.w-1{width:var(--spacing)}.w-1\\.5{width:calc(var(--spacing) * 1.5)}.w-4{width:calc(var(--spacing) * 4)}.w-7{width:calc(var(--spacing) * 7)}.w-8{width:calc(var(--spacing) * 8)}.w-9{width:calc(var(--spacing) * 9)}.w-11{width:calc(var(--spacing) * 11)}.w-12{width:calc(var(--spacing) * 12)}.w-14{width:calc(var(--spacing) * 14)}.w-\\[17px\\]{width:17px}.w-\\[18px\\]{width:18px}.w-full{width:100%}.max-w-\\[82\\%\\]{max-width:82%}.max-w-\\[92\\%\\]{max-width:92%}.max-w-\\[min\\(360px\\,var\\(--gk-panel-max-width\\)\\)\\]{max-width:min(360px,var(--gk-panel-max-width))}.max-w-full{max-width:100%}.min-w-0{min-width:0}.min-w-11{min-width:calc(var(--spacing) * 11)}.min-w-\\[92px\\]{min-width:92px}.min-w-\\[96px\\]{min-width:96px}.min-w-\\[112px\\]{min-width:112px}.min-w-\\[128px\\]{min-width:128px}.flex-1{flex:1}.flex-shrink{flex-shrink:1}.shrink-0{flex-shrink:0}.grow{flex-grow:1}.-translate-x-1{--tw-translate-x:calc(var(--spacing) * -1);translate:var(--tw-translate-x) var(--tw-translate-y)}.-translate-x-1\\/2{--tw-translate-x: -50% ;translate:var(--tw-translate-x) var(--tw-translate-y)}.translate-y-\\[2px\\]{--tw-translate-y:2px;translate:var(--tw-translate-x) var(--tw-translate-y)}.scale-\\[1\\.28\\]{scale:1.28}.transform{transform:var(--tw-rotate-x, ) var(--tw-rotate-y, ) var(--tw-rotate-z, ) var(--tw-skew-x, ) var(--tw-skew-y, )}.animate-pulse{animation:var(--animate-pulse)}.resize{resize:both}.flex-col{flex-direction:column}.flex-wrap{flex-wrap:wrap}.place-items-center{place-items:center}.items-center{align-items:center}.items-end{align-items:flex-end}.justify-between{justify-content:space-between}.justify-center{justify-content:center}.justify-end{justify-content:flex-end}.justify-start{justify-content:flex-start}.gap-1{gap:var(--spacing)}.gap-1\\.5{gap:calc(var(--spacing) * 1.5)}.gap-2{gap:calc(var(--spacing) * 2)}.gap-3{gap:calc(var(--spacing) * 3)}.gap-4{gap:calc(var(--spacing) * 4)}.gap-5{gap:calc(var(--spacing) * 5)}.self-end{align-self:flex-end}.self-start{align-self:flex-start}.truncate{text-overflow:ellipsis;white-space:nowrap;overflow:hidden}.overflow-hidden{overflow:hidden}.overflow-x-auto{overflow-x:auto}.overflow-y-auto{overflow-y:auto}.rounded-2xl{border-radius:var(--radius-2xl)}.rounded-\\[12px\\]{border-radius:12px}.rounded-\\[14px\\]{border-radius:14px}.rounded-\\[15px\\]{border-radius:15px}.rounded-\\[16px\\]{border-radius:16px}.rounded-\\[20px\\]{border-radius:20px}.rounded-\\[var\\(--gk-radius\\)\\]{border-radius:var(--gk-radius)}.rounded-full{border-radius:2147483647px}.rounded-lg{border-radius:var(--radius-lg)}.rounded-xl{border-radius:var(--radius-xl)}.rounded-br-md{border-bottom-right-radius:var(--radius-md)}.rounded-bl-md{border-bottom-left-radius:var(--radius-md)}.border{border-style:var(--tw-border-style);border-width:1px}.border-0{border-style:var(--tw-border-style);border-width:0}.border-t{border-top-style:var(--tw-border-style);border-top-width:1px}.border-b{border-bottom-style:var(--tw-border-style);border-bottom-width:1px}.border-\\[var\\(--gk-accent\\)\\]\\/40{border-color:var(--gk-accent)}@supports (color:color-mix(in lab,red,red)){.border-\\[var\\(--gk-accent\\)\\]\\/40{border-color:color-mix(in oklab,var(--gk-accent) 40%,transparent)}}.border-amber-400{border-color:var(--color-amber-400)}.border-red-400{border-color:var(--color-red-400)}.border-white{border-color:var(--color-white)}.border-white\\/\\[0\\.1\\]{border-color:#ffffff1a}@supports (color:color-mix(in lab,red,red)){.border-white\\/\\[0\\.1\\]{border-color:color-mix(in oklab,var(--color-white) 10%,transparent)}}.border-white\\/\\[0\\.06\\]{border-color:#ffffff0f}@supports (color:color-mix(in lab,red,red)){.border-white\\/\\[0\\.06\\]{border-color:color-mix(in oklab,var(--color-white) 6%,transparent)}}.border-white\\/\\[0\\.07\\]{border-color:#ffffff12}@supports (color:color-mix(in lab,red,red)){.border-white\\/\\[0\\.07\\]{border-color:color-mix(in oklab,var(--color-white) 7%,transparent)}}.border-white\\/\\[0\\.08\\]{border-color:#ffffff14}@supports (color:color-mix(in lab,red,red)){.border-white\\/\\[0\\.08\\]{border-color:color-mix(in oklab,var(--color-white) 8%,transparent)}}.border-white\\/\\[0\\.12\\]{border-color:#ffffff1f}@supports (color:color-mix(in lab,red,red)){.border-white\\/\\[0\\.12\\]{border-color:color-mix(in oklab,var(--color-white) 12%,transparent)}}.border-white\\/\\[0\\.14\\]{border-color:#ffffff24}@supports (color:color-mix(in lab,red,red)){.border-white\\/\\[0\\.14\\]{border-color:color-mix(in oklab,var(--color-white) 14%,transparent)}}.bg-\\[\\#0d1320\\]{background-color:#0d1320}.bg-\\[var\\(--gk-accent\\)\\]{background-color:var(--gk-accent)}.bg-\\[var\\(--gk-canvas\\)\\]{background-color:var(--gk-canvas)}.bg-\\[var\\(--gk-surface\\)\\]{background-color:var(--gk-surface)}.bg-\\[var\\(--gk-surface-hover\\)\\]{background-color:var(--gk-surface-hover)}.bg-amber-300{background-color:var(--color-amber-300)}.bg-amber-400{background-color:var(--color-amber-400)}.bg-amber-400\\/10{background-color:#fcbb001a}@supports (color:color-mix(in lab,red,red)){.bg-amber-400\\/10{background-color:color-mix(in oklab,var(--color-amber-400) 10%,transparent)}}.bg-amber-950{background-color:var(--color-amber-950)}.bg-amber-950\\/30{background-color:#4619014d}@supports (color:color-mix(in lab,red,red)){.bg-amber-950\\/30{background-color:color-mix(in oklab,var(--color-amber-950) 30%,transparent)}}.bg-emerald-400{background-color:var(--color-emerald-400)}.bg-red-950{background-color:var(--color-red-950)}.bg-red-950\\/45{background-color:#46080973}@supports (color:color-mix(in lab,red,red)){.bg-red-950\\/45{background-color:color-mix(in oklab,var(--color-red-950) 45%,transparent)}}.bg-transparent{background-color:#0000}.bg-white{background-color:var(--color-white)}.bg-white\\/\\[0\\.14\\]{background-color:#ffffff24}@supports (color:color-mix(in lab,red,red)){.bg-white\\/\\[0\\.14\\]{background-color:color-mix(in oklab,var(--color-white) 14%,transparent)}}.object-cover{object-fit:cover}.object-top{object-position:top}.p-1{padding:var(--spacing)}.p-1\\.5{padding:calc(var(--spacing) * 1.5)}.p-3{padding:calc(var(--spacing) * 3)}.p-3\\.5{padding:calc(var(--spacing) * 3.5)}.p-4{padding:calc(var(--spacing) * 4)}.px-2{padding-inline:calc(var(--spacing) * 2)}.px-3{padding-inline:calc(var(--spacing) * 3)}.px-3\\.5{padding-inline:calc(var(--spacing) * 3.5)}.px-4{padding-inline:calc(var(--spacing) * 4)}.py-1{padding-block:var(--spacing)}.py-1\\.5{padding-block:calc(var(--spacing) * 1.5)}.py-2{padding-block:calc(var(--spacing) * 2)}.py-2\\.5{padding-block:calc(var(--spacing) * 2.5)}.py-3{padding-block:calc(var(--spacing) * 3)}.py-3\\.5{padding-block:calc(var(--spacing) * 3.5)}.pt-0{padding-top:0}.pt-0\\.5{padding-top:calc(var(--spacing) * .5)}.pt-1{padding-top:var(--spacing)}.pt-2{padding-top:calc(var(--spacing) * 2)}.pt-3{padding-top:calc(var(--spacing) * 3)}.pt-3\\.5{padding-top:calc(var(--spacing) * 3.5)}.pb-2{padding-bottom:calc(var(--spacing) * 2)}.pb-3{padding-bottom:calc(var(--spacing) * 3)}.pl-4{padding-left:calc(var(--spacing) * 4)}.text-left{text-align:left}.text-sm{font-size:var(--text-sm);line-height:var(--tw-leading,var(--text-sm--line-height))}.text-xs{font-size:var(--text-xs);line-height:var(--tw-leading,var(--text-xs--line-height))}.text-\\[10px\\]{font-size:10px}.text-\\[11\\.5px\\]{font-size:11.5px}.text-\\[11px\\]{font-size:11px}.text-\\[12\\.5px\\]{font-size:12.5px}.text-\\[13px\\]{font-size:13px}.leading-4{--tw-leading:calc(var(--spacing) * 4);line-height:calc(var(--spacing) * 4)}.leading-5{--tw-leading:calc(var(--spacing) * 5);line-height:calc(var(--spacing) * 5)}.leading-\\[1\\.55\\]{--tw-leading:1.55;line-height:1.55}.font-medium{--tw-font-weight:var(--font-weight-medium);font-weight:var(--font-weight-medium)}.tracking-\\[0\\.08em\\]{--tw-tracking:.08em;letter-spacing:.08em}.whitespace-nowrap{white-space:nowrap}.text-\\[var\\(--gk-accent\\)\\]{color:var(--gk-accent)}.text-\\[var\\(--gk-accent-text\\)\\]{color:var(--gk-accent-text)}.text-\\[var\\(--gk-muted\\)\\]{color:var(--gk-muted)}.text-\\[var\\(--gk-text\\)\\]{color:var(--gk-text)}.text-amber-200{color:var(--color-amber-200)}.text-amber-300{color:var(--color-amber-300)}.text-amber-950{color:var(--color-amber-950)}.text-red-100{color:var(--color-red-100)}.text-red-300{color:var(--color-red-300)}.lowercase{text-transform:lowercase}.uppercase{text-transform:uppercase}.shadow{--tw-shadow:0 1px 3px 0 var(--tw-shadow-color,#0000001a), 0 1px 2px -1px var(--tw-shadow-color,#0000001a);box-shadow:var(--tw-inset-shadow),var(--tw-inset-ring-shadow),var(--tw-ring-offset-shadow),var(--tw-ring-shadow),var(--tw-shadow)}.shadow-\\[0_0_0_3px_rgba\\(82\\,169\\,255\\,0\\.1\\)\\]{--tw-shadow:0 0 0 3px var(--tw-shadow-color,#52a9ff1a);box-shadow:var(--tw-inset-shadow),var(--tw-inset-ring-shadow),var(--tw-ring-offset-shadow),var(--tw-ring-shadow),var(--tw-shadow)}.shadow-\\[0_0_0_4px_rgba\\(82\\,169\\,255\\,0\\.09\\)\\]{--tw-shadow:0 0 0 4px var(--tw-shadow-color,#52a9ff17);box-shadow:var(--tw-inset-shadow),var(--tw-inset-ring-shadow),var(--tw-ring-offset-shadow),var(--tw-ring-shadow),var(--tw-shadow)}.shadow-\\[0_1px_0_rgba\\(255\\,255\\,255\\,0\\.04\\)_inset\\]{--tw-shadow:0 1px 0 var(--tw-shadow-color,#ffffff0a) inset;box-shadow:var(--tw-inset-shadow),var(--tw-inset-ring-shadow),var(--tw-ring-offset-shadow),var(--tw-ring-shadow),var(--tw-shadow)}.shadow-\\[0_1px_0_rgba\\(255\\,255\\,255\\,0\\.15\\)_inset\\]{--tw-shadow:0 1px 0 var(--tw-shadow-color,#ffffff26) inset;box-shadow:var(--tw-inset-shadow),var(--tw-inset-ring-shadow),var(--tw-ring-offset-shadow),var(--tw-ring-shadow),var(--tw-shadow)}.shadow-\\[0_1px_0_rgba\\(255\\,255\\,255\\,0\\.035\\)_inset\\]{--tw-shadow:0 1px 0 var(--tw-shadow-color,#ffffff09) inset;box-shadow:var(--tw-inset-shadow),var(--tw-inset-ring-shadow),var(--tw-ring-offset-shadow),var(--tw-ring-shadow),var(--tw-shadow)}.shadow-\\[0_14px_38px_rgba\\(0\\,0\\,0\\,0\\.56\\)\\]{--tw-shadow:0 14px 38px var(--tw-shadow-color,#0000008f);box-shadow:var(--tw-inset-shadow),var(--tw-inset-ring-shadow),var(--tw-ring-offset-shadow),var(--tw-ring-shadow),var(--tw-shadow)}.shadow-\\[0_16px_44px_rgba\\(0\\,0\\,0\\,0\\.52\\)\\]{--tw-shadow:0 16px 44px var(--tw-shadow-color,#00000085);box-shadow:var(--tw-inset-shadow),var(--tw-inset-ring-shadow),var(--tw-ring-offset-shadow),var(--tw-ring-shadow),var(--tw-shadow)}.shadow-\\[0_18px_55px_rgba\\(0\\,0\\,0\\,0\\.56\\)\\]{--tw-shadow:0 18px 55px var(--tw-shadow-color,#0000008f);box-shadow:var(--tw-inset-shadow),var(--tw-inset-ring-shadow),var(--tw-ring-offset-shadow),var(--tw-ring-shadow),var(--tw-shadow)}.shadow-\\[0_28px_90px_rgba\\(0\\,0\\,0\\,0\\.68\\)\\]{--tw-shadow:0 28px 90px var(--tw-shadow-color,#000000ad);box-shadow:var(--tw-inset-shadow),var(--tw-inset-ring-shadow),var(--tw-ring-offset-shadow),var(--tw-ring-shadow),var(--tw-shadow)}.ring{--tw-ring-shadow:var(--tw-ring-inset, ) 0 0 0 calc(1px + var(--tw-ring-offset-width)) var(--tw-ring-color,currentcolor);box-shadow:var(--tw-inset-shadow),var(--tw-inset-ring-shadow),var(--tw-ring-offset-shadow),var(--tw-ring-shadow),var(--tw-shadow)}.outline{outline-style:var(--tw-outline-style);outline-width:1px}.drop-shadow-\\[0_2px_3px_rgba\\(0\\,0\\,0\\,0\\.65\\)\\]{--tw-drop-shadow-size:drop-shadow(0 2px 3px var(--tw-drop-shadow-color,#000000a6));--tw-drop-shadow:var(--tw-drop-shadow-size);filter:var(--tw-blur, ) var(--tw-brightness, ) var(--tw-contrast, ) var(--tw-grayscale, ) var(--tw-hue-rotate, ) var(--tw-invert, ) var(--tw-saturate, ) var(--tw-sepia, ) var(--tw-drop-shadow, )}.drop-shadow-\\[0_8px_14px_rgba\\(0\\,0\\,0\\,0\\.45\\)\\]{--tw-drop-shadow-size:drop-shadow(0 8px 14px var(--tw-drop-shadow-color,#00000073));--tw-drop-shadow:var(--tw-drop-shadow-size);filter:var(--tw-blur, ) var(--tw-brightness, ) var(--tw-contrast, ) var(--tw-grayscale, ) var(--tw-hue-rotate, ) var(--tw-invert, ) var(--tw-saturate, ) var(--tw-sepia, ) var(--tw-drop-shadow, )}.backdrop-blur-2xl{--tw-backdrop-blur:blur(var(--blur-2xl));-webkit-backdrop-filter:var(--tw-backdrop-blur, ) var(--tw-backdrop-brightness, ) var(--tw-backdrop-contrast, ) var(--tw-backdrop-grayscale, ) var(--tw-backdrop-hue-rotate, ) var(--tw-backdrop-invert, ) var(--tw-backdrop-opacity, ) var(--tw-backdrop-saturate, ) var(--tw-backdrop-sepia, );backdrop-filter:var(--tw-backdrop-blur, ) var(--tw-backdrop-brightness, ) var(--tw-backdrop-contrast, ) var(--tw-backdrop-grayscale, ) var(--tw-backdrop-hue-rotate, ) var(--tw-backdrop-invert, ) var(--tw-backdrop-opacity, ) var(--tw-backdrop-saturate, ) var(--tw-backdrop-sepia, )}.transition{transition-property:color,background-color,border-color,outline-color,text-decoration-color,fill,stroke,--tw-gradient-from,--tw-gradient-via,--tw-gradient-to,opacity,box-shadow,transform,translate,scale,rotate,filter,-webkit-backdrop-filter,backdrop-filter,display,content-visibility,overlay,pointer-events;transition-timing-function:var(--tw-ease,var(--default-transition-timing-function));transition-duration:var(--tw-duration,var(--default-transition-duration))}.transition-\\[background-color\\,border-color\\,color\\,transform\\]{transition-property:background-color,border-color,color,transform;transition-timing-function:var(--tw-ease,var(--default-transition-timing-function));transition-duration:var(--tw-duration,var(--default-transition-duration))}.transition-\\[background-color\\,transform\\]{transition-property:background-color,transform;transition-timing-function:var(--tw-ease,var(--default-transition-timing-function));transition-duration:var(--tw-duration,var(--default-transition-duration))}.transition-\\[box-shadow\\,background-color\\]{transition-property:box-shadow,background-color;transition-timing-function:var(--tw-ease,var(--default-transition-timing-function));transition-duration:var(--tw-duration,var(--default-transition-duration))}.transition-\\[transform\\,background-color\\]{transition-property:transform,background-color;transition-timing-function:var(--tw-ease,var(--default-transition-timing-function));transition-duration:var(--tw-duration,var(--default-transition-duration))}.transition-colors{transition-property:color,background-color,border-color,outline-color,text-decoration-color,fill,stroke,--tw-gradient-from,--tw-gradient-via,--tw-gradient-to;transition-timing-function:var(--tw-ease,var(--default-transition-timing-function));transition-duration:var(--tw-duration,var(--default-transition-duration))}.transition-transform{transition-property:transform,translate,scale,rotate;transition-timing-function:var(--tw-ease,var(--default-transition-timing-function));transition-duration:var(--tw-duration,var(--default-transition-duration))}.duration-150{--tw-duration:.15s;transition-duration:.15s}.outline-none{--tw-outline-style:none;outline-style:none}.select-none{-webkit-user-select:none;user-select:none}@media (hover:hover){:is(:where(.group\\/drag):hover .group-hover\\/drag\\:bg-white\\/\\[0\\.32\\]){background-color:#ffffff52}@supports (color:color-mix(in lab,red,red)){:is(:where(.group\\/drag):hover .group-hover\\/drag\\:bg-white\\/\\[0\\.32\\]){background-color:color-mix(in oklab,var(--color-white) 32%,transparent)}}}.placeholder\\:text-\\[var\\(--gk-muted\\)\\]::placeholder{color:var(--gk-muted)}.focus-within\\:bg-\\[var\\(--gk-surface-hover\\)\\]:focus-within{background-color:var(--gk-surface-hover)}.focus-within\\:shadow-\\[0_0_0_2px_var\\(--gk-accent\\)\\]:focus-within{--tw-shadow:0 0 0 2px var(--tw-shadow-color,var(--gk-accent));box-shadow:var(--tw-inset-shadow),var(--tw-inset-ring-shadow),var(--tw-ring-offset-shadow),var(--tw-ring-shadow),var(--tw-shadow)}@media (hover:hover){.hover\\:-translate-y-0\\.5:hover{--tw-translate-y:calc(var(--spacing) * -.5);translate:var(--tw-translate-x) var(--tw-translate-y)}.hover\\:border-\\[var\\(--gk-accent\\)\\]\\/40:hover{border-color:var(--gk-accent)}@supports (color:color-mix(in lab,red,red)){.hover\\:border-\\[var\\(--gk-accent\\)\\]\\/40:hover{border-color:color-mix(in oklab,var(--gk-accent) 40%,transparent)}}.hover\\:bg-\\[var\\(--gk-accent-hover\\)\\]:hover{background-color:var(--gk-accent-hover)}.hover\\:bg-\\[var\\(--gk-surface\\)\\]:hover{background-color:var(--gk-surface)}.hover\\:bg-\\[var\\(--gk-surface-hover\\)\\]:hover{background-color:var(--gk-surface-hover)}.hover\\:bg-amber-200:hover{background-color:var(--color-amber-200)}.hover\\:bg-red-400\\/10:hover{background-color:#ff65681a}@supports (color:color-mix(in lab,red,red)){.hover\\:bg-red-400\\/10:hover{background-color:color-mix(in oklab,var(--color-red-400) 10%,transparent)}}.hover\\:text-\\[var\\(--gk-text\\)\\]:hover{color:var(--gk-text)}.hover\\:text-red-300:hover{color:var(--color-red-300)}}.focus-visible\\:ring-2:focus-visible{--tw-ring-shadow:var(--tw-ring-inset, ) 0 0 0 calc(2px + var(--tw-ring-offset-width)) var(--tw-ring-color,currentcolor);box-shadow:var(--tw-inset-shadow),var(--tw-inset-ring-shadow),var(--tw-ring-offset-shadow),var(--tw-ring-shadow),var(--tw-shadow)}.focus-visible\\:ring-\\[var\\(--gk-accent\\)\\]:focus-visible{--tw-ring-color:var(--gk-accent)}.focus-visible\\:ring-offset-2:focus-visible{--tw-ring-offset-width:2px;--tw-ring-offset-shadow:var(--tw-ring-inset, ) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color)}.focus-visible\\:ring-offset-\\[var\\(--gk-canvas\\)\\]:focus-visible{--tw-ring-offset-color:var(--gk-canvas)}.focus-visible\\:outline-none:focus-visible{--tw-outline-style:none;outline-style:none}.active\\:translate-y-0:active{--tw-translate-y:0px;translate:var(--tw-translate-x) var(--tw-translate-y)}.active\\:translate-y-px:active{--tw-translate-y:1px;translate:var(--tw-translate-x) var(--tw-translate-y)}.disabled\\:cursor-not-allowed:disabled{cursor:not-allowed}.disabled\\:opacity-35:disabled{opacity:.35}@media (min-width:40rem){.sm\\:p-4{padding:calc(var(--spacing) * 4)}.sm\\:pt-2{padding-top:calc(var(--spacing) * 2)}}}:host{--gk-accent:#52a9ff;--gk-accent-hover:#75bbef;--gk-canvas:#0f1217f5;--gk-surface:#1d222b;--gk-surface-hover:#252b35;--gk-border:#ffffff17;--gk-text:#f1f4f9;--gk-muted:#b8c0ce;--gk-font-family:Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;--gk-bottom-offset:24px;--gk-side-offset:24px;--gk-panel-width:420px;--gk-panel-height:560px;--gk-panel-max-width: calc(100vw - 32px) ;--gk-radius:24px;color-scheme:dark;font-family:var(--gk-font-family)}:host,:host *{box-sizing:border-box}.gk-root{width:100vw;max-width:100vw;inset-inline:0 auto;bottom:max(var(--gk-bottom-offset),env(safe-area-inset-bottom));padding-inline:max(var(--gk-side-offset),12px)}.chat-panel-shell{will-change:transform}.chat-panel-shell.is-resetting{transition:transform .2s cubic-bezier(.16,1,.3,1)}.chat-panel-shell.is-dragging .chat-panel{box-shadow:0 34px 100px #000000c7,0 0 0 1px var(--gk-accent)}@supports (color:color-mix(in lab,red,red)){.chat-panel-shell.is-dragging .chat-panel{box-shadow:0 34px 100px #000000c7,0 0 0 1px color-mix(in srgb,var(--gk-accent) 42%,transparent)}}.chat-panel-shell.is-dragging .chat-panel{-webkit-user-select:none;user-select:none}.gk-drag-header{cursor:grab;touch-action:none}.chat-panel-shell.is-dragging .gk-drag-header,.chat-panel-shell.is-dragging .drag-handle-btn{cursor:grabbing}.drag-handle-btn{cursor:grab;touch-action:none}.chat-panel{width:min(var(--gk-panel-width),var(--gk-panel-max-width));transform-origin:bottom}.gk-panel-opening{will-change:transform,opacity;animation:.24s cubic-bezier(.16,1,.3,1) both gk-panel-in}.gk-panel-closing{pointer-events:none;will-change:transform,opacity;animation:.18s cubic-bezier(.4,0,1,1) both gk-panel-out!important}.gk-launcher-opening{transform-origin:bottom;will-change:transform,opacity;animation:.18s cubic-bezier(.16,1,.3,1) both gk-launcher-in}.messages-area{overscroll-behavior:contain}.gk-scrollbar{scrollbar-color:var(--gk-border) transparent}@supports (color:color-mix(in lab,red,red)){.gk-scrollbar{scrollbar-color:color-mix(in srgb,var(--gk-border) 80%,transparent) transparent}}.gk-scrollbar{scrollbar-width:thin}.gk-scrollbar::-webkit-scrollbar{width:8px;height:8px}.gk-scrollbar::-webkit-scrollbar-thumb{background:var(--gk-border);border:2px solid #0000;border-radius:999px}@supports (color:color-mix(in lab,red,red)){.gk-scrollbar::-webkit-scrollbar-thumb{background:color-mix(in srgb,var(--gk-border) 80%,transparent)}}.gk-scrollbar::-webkit-scrollbar-thumb{background-clip:padding-box}@keyframes gk-panel-in{0%{opacity:0;transform:translateY(18px)scale(.965)}to{opacity:1;transform:translateY(0)scale(1)}}@keyframes gk-panel-out{0%{opacity:1;transform:translateY(0)scale(1)}to{opacity:0;transform:translateY(16px)scale(.97)}}@keyframes gk-launcher-in{0%{opacity:0;transform:translateY(5px)scale(.86)}to{opacity:1;transform:translateY(0)scale(1)}}@media (max-width:480px){.gk-root{padding-inline:max(var(--gk-side-offset),8px)}.chat-panel{height:min(var(--gk-panel-height),calc(100dvh - 32px))}}@media (prefers-reduced-motion:reduce){:host *,:host :before,:host :after{scroll-behavior:auto!important;transition-duration:.01ms!important;animation:none!important}}@property --tw-translate-x{syntax:"*";inherits:false;initial-value:0}@property --tw-translate-y{syntax:"*";inherits:false;initial-value:0}@property --tw-translate-z{syntax:"*";inherits:false;initial-value:0}@property --tw-rotate-x{syntax:"*";inherits:false}@property --tw-rotate-y{syntax:"*";inherits:false}@property --tw-rotate-z{syntax:"*";inherits:false}@property --tw-skew-x{syntax:"*";inherits:false}@property --tw-skew-y{syntax:"*";inherits:false}@property --tw-border-style{syntax:"*";inherits:false;initial-value:solid}@property --tw-leading{syntax:"*";inherits:false}@property --tw-font-weight{syntax:"*";inherits:false}@property --tw-tracking{syntax:"*";inherits:false}@property --tw-shadow{syntax:"*";inherits:false;initial-value:0 0 #0000}@property --tw-shadow-color{syntax:"*";inherits:false}@property --tw-shadow-alpha{syntax:"<percentage>";inherits:false;initial-value:100%}@property --tw-inset-shadow{syntax:"*";inherits:false;initial-value:0 0 #0000}@property --tw-inset-shadow-color{syntax:"*";inherits:false}@property --tw-inset-shadow-alpha{syntax:"<percentage>";inherits:false;initial-value:100%}@property --tw-ring-color{syntax:"*";inherits:false}@property --tw-ring-shadow{syntax:"*";inherits:false;initial-value:0 0 #0000}@property --tw-inset-ring-color{syntax:"*";inherits:false}@property --tw-inset-ring-shadow{syntax:"*";inherits:false;initial-value:0 0 #0000}@property --tw-ring-inset{syntax:"*";inherits:false}@property --tw-ring-offset-width{syntax:"<length>";inherits:false;initial-value:0}@property --tw-ring-offset-color{syntax:"*";inherits:false;initial-value:#fff}@property --tw-ring-offset-shadow{syntax:"*";inherits:false;initial-value:0 0 #0000}@property --tw-outline-style{syntax:"*";inherits:false;initial-value:solid}@property --tw-blur{syntax:"*";inherits:false}@property --tw-brightness{syntax:"*";inherits:false}@property --tw-contrast{syntax:"*";inherits:false}@property --tw-grayscale{syntax:"*";inherits:false}@property --tw-hue-rotate{syntax:"*";inherits:false}@property --tw-invert{syntax:"*";inherits:false}@property --tw-opacity{syntax:"*";inherits:false}@property --tw-saturate{syntax:"*";inherits:false}@property --tw-sepia{syntax:"*";inherits:false}@property --tw-drop-shadow{syntax:"*";inherits:false}@property --tw-drop-shadow-color{syntax:"*";inherits:false}@property --tw-drop-shadow-alpha{syntax:"<percentage>";inherits:false;initial-value:100%}@property --tw-drop-shadow-size{syntax:"*";inherits:false}@property --tw-backdrop-blur{syntax:"*";inherits:false}@property --tw-backdrop-brightness{syntax:"*";inherits:false}@property --tw-backdrop-contrast{syntax:"*";inherits:false}@property --tw-backdrop-grayscale{syntax:"*";inherits:false}@property --tw-backdrop-hue-rotate{syntax:"*";inherits:false}@property --tw-backdrop-invert{syntax:"*";inherits:false}@property --tw-backdrop-opacity{syntax:"*";inherits:false}@property --tw-backdrop-saturate{syntax:"*";inherits:false}@property --tw-backdrop-sepia{syntax:"*";inherits:false}@property --tw-duration{syntax:"*";inherits:false}@keyframes pulse{50%{opacity:.5}}', K = {
  panda: {
    width: 68,
    bodyHeight: 72,
    pawsHeight: 6,
    body: "data:image/webp;base64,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",
    paws: "data:image/webp;base64,UklGRqACAABXRUJQVlA4WAoAAAAQAAAAhwAADAAAQUxQSHABAAARkGttu2k738RBbCe1Wiedbdso09ksnQs4VYzSdmUnlW0nc/7zK7bmXDsXEBETgCIXksL0Dpl1TB88j7RB1AWe/j8i6YJwK2CthSlBVaDfU0qqkCVJFcjZ0BpRLdpep6TxjtmhcyFJkF/jYBUiW7T5IJJASNZkZwtJSRC8DEYF4ldgAX28QF4YhAz33f+eIZ7ndlQgpVGXg4/lebIzoLOjgVY1dLFEXjfUOg3600Xy8rkptEGGjUXDN/wX4vzjQhikNdjPv3mCFBLvnSNnoQIZN+j1jBTnpZBInn+8VqVVIqUbXqJ33jtSJCd45r6aDoPMa7Td840kgw+BFE8G55zwdgsopFaov5u5v1+QFC/ki8O7t81pBo0y1EC7kZv33GPB54+Ye6g5NNIrYPCuU0fXdWgw+Vog+W1XU+QalKXSAGCHn331g3yyqEFl7+VbFncHNLKoFArqfktXz2wPGGOtQrlqYw2Axp0G9KmLglohIlZQOCAKAQAAEAcAnQEqiAANAD6JNJhHJSKioTVSuqigEQlnDbAFe7wvJVR0X+XGAGbuamOGeIhej10bG1D/MBZt0lgu2OqxGAAA/vr3/+h/2Ff/5pPHa+agwDuPK+T4/DVwjRnwjcYQY2ElHdVP0junJxdH6VzbkF5rjf5939DwE9nPMEdGc7gv8r25vLQjpT14i2L7f7nMPm0CeAAi3//vICHNiwk0KmcGZZ2J79kHw/He56timDqX3U1WH1Lf8GwAwANyRYM1r0f8mpJcMmWtIN0INiaUjqFNffrw5Hlimq7yaNB+ukM9rR4xtpPtDz1z0qdh2m8R7z79Af/+9pKNsLZ2LBCkEBtnzLTUQQQAAAA="
  },
  cat: {
    width: 68,
    bodyHeight: 72,
    pawsHeight: 6,
    body: "data:image/webp;base64,UklGRo4XAABXRUJQVlA4WAoAAAAQAAAAhwAAkAAAQUxQSCwHAAARoIba2jLXOQ8PAyG1XC5ed/fm1t391t3d3d3dUnd3d3cN9RkIlUAt1FIJIUNgeDjnR2zeL9+b3xExARjH5kPRsu3Rpx04N8zd3QxlakUwdzcM2/a6JHXOh+Hd3YpghTCYWxJzNwyde9U9Ln/47R6RQfV3Pt1x8FrzYqi5WxJzh6UzQxsA86a5A8CU9Y+89t3fNSwliRp2oPbACevMAABza5Y7gArMUgF7dD+/03yAWVMcwJTZN378r4aNiKCGZUQENbT/02t3mxeAWzPMgUX2u/alPQBLYqicPCip/6lNAB+bGbDxvX9KEiOCaiIZQUn674md5gRsbA5s/NiApDi3xSzNYlIEJT2yMHwsDsz+QBIjqKSMCEk/HFuBj8UxqUNSRFBbwlM4DmdIYlC928BtVIZFnpYYVCEZIXW2w2xUjvbvxKCk4ANpDC9riKSQToXbSGY48F8xVGCGBo8DbCRz7DGo0LDUV4AlgNXE4UTqRpiN4LhCChU8pKfbYMOZ4RwpNNKfbSkM0/pGIYbud/gwjnMUVOEZer9iNsSBy0VqtCukWSJGI4VemhsVAxwHK6jx2ND9cMAcbU8pqFFSa8Cb52gXNerQ5ysA7mgPUuOzof3hDsyqKTTq0H5pNhiLQgOXLQj4VwqNU/L3NmC+y+oKjeXwNFuOSZT+u3i+oxUat6HLsf+fElWsDcYmhtQf1PglG51SUIUyLENxLBJD457U2EOz08zb3wyJHF+kmkltmqatpzmlTK2fxr/LBcWlYClaf8qFqLXgzYPZF7mgGovBEjieUuTi9zkTXZaL0PswJDk4H3fD08wic3FaGsPcPWIWqI3TwPCyIgdU3xRYEsfFzELoUzMk2kLMwy3wNIbJPWIW9koFw7OK8qMGZsASuR2Yg9DrMCQ2LDYoZuBYeLq23zNAthfiz/KjuAIs3RKN8hM1C55umQxQXA6WrrU7B41l0sHwrqL8vmtJZ/AvxPLrai1Ca3cOuudMB/P3FeVX8wI4ri6/0EswpLOOHLxdSWdofZssO/KHeWGpYFhfYrmR2h+G9OYHBllmJI+DoYCOtRqltxe8GHcqVOrUU2bFOLD8rkBBLiq70BOFMJv8i1huVM80s3SOvUSVPLUXPJ3Z24qyC73fapbKsT6p0g/tBk93oyIDfL3VUhmeygHVMwWWyO3qPPw2LZnhgTz0rZjKsFhdLD+FLoencVyhUBYegCUx+OdkDqjOilkKmL2pSMQoRv3ffibqnQ+J8HKyokaDSvR5ayLHbSWRnKq2JDtazMOnLZbGsPCAmIHQFXAkWrAnC+Sh6Vo6c0B1z4ClgeF+RQ5+WSxdS4eYg76NLZlvO0CWHdV37JyGVJjvN2Wgf2Okq6zweQ5qa3gyGI4uv9D7QAFsrYZYctS1ZkiH+XrKjvqhrQhwO7n0WJ0TXgQ8VnaiOueFJ3NcrlDZUz+sAEvk2FKh8g/9OcMsjVW+Yw7UN3AvPIljY1E5rHf95LA0hzOyQP1USbWP8hC6Fo6UhuXIHFBdbWZJYF4Tc9BYBY60jnMU5Rd6FY7EhkUGyQzsaMngeJVRduRPLWYF2EmlFzoDjuRmlW6x3Mj/Jpulg+MsRbmFroWjgIZ562SZkYOLmBUBjg41yqyhh+EopNmkqlhe1J8LmhUDZgt2kWVF9qwBQzHNgXMVZRXqANwKYcCsV0WVNvnyqoAXwDHntVTJx42T4Mkc7TUxyi2k7rXgiRyz6wqVfqg+G57EsVZDoQyGOBuewLFUL6kskvUV4U1zTO5WKJPUbwvDm2OOuT9VKJuhrkXg1gQHlvtcoYyGfmsHfEyOaVfXFcoq1bh/GZiNzrFLj0RlllL9VJiNxnGuFFR2GdLD7jaSYw8FlWU2dC18BLMpvaQyzVA7fDjH5QplO/QSbBizSf+S+RJjCbMhjnMVynjoRjgAsyn/kTkj68vAAMfdCmU99D4MjjUYynxoR7jhbWWPrFUMK5LKPrUlcLEif8HHgI8nAtRPLVP+FScCjeXaqYkgtdMe4kQgdNapionB3edPFB6+aKLwwKkThRt3EicGxy4xKKremztqU68p1NedMdZ+F9U7BR1qaKAnY3q+pgafBmaJiv6cfTeg0DYwvK1Q5oM1N8cqEcEIkiwEYyhHH8FmFoNkRERD28LhOEsjBwtQpkGNeBscgOOW76ofd9a++mFQ6anf33zz/Q8+/+abarVaG/a7rz54+5uurlqtVv2mVq1Wa121Wq3aJyaj9Pt31U8/+PTzG90MwxoAQ2WJI/8lU3FVjNnQTMehilTU85u0OcZogBmG7sJIE/oY7mY2KsBsbIaFJaYJ3YmhZmZuI8AAGMy9tVdMQdbXMcfIZgDMAMAMNpIBZjgnEdk/n1XMDE12u1GRInQ0HAV13MhIEboRjoSGBQfI5lFa0YpjWygJG0uZpYDjFkXTyP4d3VBUs2kfi80LvQTDGAFWUDggPBAAAHBHAJ0BKogAkQA+iTqYSCUjIqEr1NvIoBEJZQDLnQ4MjPJ6YtvTztfo58gDrSPQA/QDrNvJZzWD+gefvx/xfdFv1GUTcv1b+Csx/tp38vN6+/87+DH8aP0f2A/5j/dv+z9wH1Af7X/s84X1r7Bn8u/sHWr/cD2Pv1tZg+c9XYEjtqyYlkERK5/M6UvY05M6f//lLYu93sa1n4ni85RmFhEJLh9/XGRj7jxNGChFsj7LSvX8JN/J5O+GEP2JDqMmJfC9fMkKEtqSRg32GWcUBaJjfhdodYckQB2epeJmdajyt/O3qji+FjsVNUNLBcc4muHTageqRJkKfBSGsUhWnfwDMYSbB9vIf1x1qpaagxb5CJvKALEBQQv/rfbmPnxrPrPz22E8RcVXQ9lNtmB3ITrFN++RaEm/scwz9xshJFM2JR4SpdT6wXz1NqCYhhBHANuujbVi2QxYC2J66Ijua86pZTyK7eps9hO6gBRqpAa5t75J7TihFhj8/BDMA7/X8Wn9IYUK7zMlTYKi/4+u0gujmOuoMaf4oLONpxRqMqmMbj0PsyaYEaw78AlHkw9PnqX05Tf1tYgs/q/B/eJqE3k6D2qw4TD1v3/4a1evirUvXi0WOscu5GUgaDXLTBoex/YrQbM3vaZdq8GJpKHITutdjHw9Tee9q1txgwnTmI+fbtPLM6MrfYBye1ntiOBpKySpmVR7xs6SL5f7MCPgSAC0HdGk/75I7uA1dtLGKsqtdDjYl7bNZSrv8llI8hQ+GOzYFcAA/u+HX9NhHY8O2iiyVcRu/OMEM9NcA2lJpeHDxUevM3MJ++Tl39LoCZ6D5g5d2EAm7ClwZHhC2X6iRVPlN/yKLjSakY2y103KTYastbRL78V3x6+ssngJjDbJl2ss7Ul0XTG9kdWUEspO/b6XS22GRUgxI20CGT/41otpb4K9yTHTHZ+H7p1GT+jwglLM+p1Iot+D6+9chm8YJKkO0pTqhxUcv8FbTX9WGjHV0iZgVG9AH20WhJHiq6bikK2zOV2ScEl3xng3wMNkckeayKKyJOpAAIZaMkjAEcWiWBCDKQ08L7jMb1jXRLNR5mhLsYcJ0iV1wG4sIQw6vpxbVZ7x83U/Y1jtGNlRI/Rmbtgh4lvl3CNvZDSDXwOWY5+mUDE/59zgCxI/r0vmmdlcJ+M0ltN/nDSGEs2Euu6XqfnBWZvrf50WjOjts4bbs8tf9A1w8vAses6VI8Eirp85e74tlNFL3Oe4lWzQN2NNmyfJFHPRzfYytj60ySC+i9C6JdmldkFXYZ3HBhUAzL8BdkJplOlTzLwZgtIXGtHbd9kbZz0WeL+EVz8IK35d1z4vBZ0O6v2TFvHKue60A5R4Wb4sxQ+EhBh5IOJ9uhQcVG8p6jWFsjb/OvDGUB4uz/E/o86bZZzcWfMo/4+BJ+ZpKqjlKgAjo+pSi5Uvfu6Vqxbkj8xYBB7m158M5QpO2/PP+XMLtrdUzP3I2Nl0b2/0DDjfNhC6bhCu2ynvk/A06JiPa0iasQSm2eB3F14i8Fl+Y18qwxJch8nT/Jaino6MImA4sjmI2IFjQ4BT1poq0iVhRMUBeG0HxLgeXy8qN/jzlccB85dtfIeoSEzkhNPWm/oaLNprvN82gFBy5uDJPjbLbnAo52zeoqYlilY51zq+zGnWM8SLh1HJyH8WPCS6meslU70YgB91cff2oGE/WVMAF1pSyuGiGeln607gzl7bwTWp2dv9yWoyvq9tdjT/0SpfDP70ituUM0eMZU8ma6Dqd/FzOc70T7CeHg2HDm+bHa8f4XNUGIxsdAg7KFZMzwKMK9oxzyfyVV2l3aZvc25FFunYhoQfl2T/6Wkzx6ybybsW7bHBHT+hT/2ouoMixZsokmxta3+6ds+LOFD/pN18pZXRCZmBXBthlNlnRbJqM4k0LcnL41w0xJEisBpzQCPWezS4snVUtbjLnEvXmqKmrmzjCeYhr1BU1IRYW4VJOwbnjXGeH8MeJdDIGKA0ORm9CBoHjm/4rgoElnFuAxQYzH9jWHnREgZRi605DiFBEel3KjxDeJxxuw7aTH8K81ZGN+hLFkOgeixunJ7Rc/x0E4RftkxIifwna7vGzmRPp6b5OKGsnwNc+JKF3ae18KMFyifldJOJfwGiv40QWQxRLpAtRHfdLjGDa1Hj330zb1nFmdxNYEIctK7LV5KPHEFBGt8YByvtCL/QmPnU9UTnfwapGMP+8A+e70XzI68+4sgS7iDYiPLU797DNmNqQE9uL2yFI9a6dwhu4Q5VOZo643G0Wr1H5j+dDhkvZ8/WfHhLafqjhjLVn1YUdmkMkaTuqgyH1NfyepuKJ9R+1tLw9Dq1geTnLx7/jeKDKlMBqeRbWEAZm03bK7FKXc47yDyBKEJkAyo7gJdoIimCXD8GjUTtjS28r7fxPv/FVKov/QQbq+o6PCKxg07wJte3EQtGo89lHkHMMe+OluTdKY+2Qxhwix2n3yK/R3MV8o/fU5RRoKlv3eeWnvLI6qwxtyrggNsS2M4gwrERFwdusTNYmEXNQzWjvtBW5AdxMKebeenpS37HjVgz82GSBIXqO08kPZjHe5cazi+WudfV6S6c16iXrk2Z3fhL7Lu3Apizls3HavL79UUtk+v4zNnBePdYZNZmSRTa8ZjU7uqC6B48m/Mv95edtIKjiP6guQYhjFcvGO2ITWRscnw7GmyxzMUHCLU1Uc+2MUbIyQv0fA8hP7mbkYgby8uH9o6EYeb3QyuA4c3TdSPCGDeZkH9oyxadw9OUNG6vZFnwKfJKS+Xd6/8S439ZuHx4u1h0pdBoouc6DMxVxxm7hE76e3IU2bfeLBzIgTHBXW9IqOy02KQp/4ptgVjEkmg+uOZcGGfAM3hwKkgC51m7mPEQnA/etx41XsjVQhg0eum24q/dEJHhTXI90SJl2nwDZM/6BtqW+Fb/pBPqZ9Feyv3V7jCu6pbWl8dLc0LpZzWXA3iAMRN+5XzDLy5npv+D+yIp+B8ykTyaNY5jTJv3D0W00VmhQzAejEICGUcN0t0uuZGhx/0tStRYNo2516zNhVQT4Zflj+0ijXFxcNStxT7mfoV5cLNGYjNSgg/kCSqGeUqpLxuwZHqeyGvVSJXyDVeIBm7zrSXE0pDGMOny2pGBwbkZkKCBhEItBImICNN4Eu+oWRK+6H/Enw5Jvux8URcDtTD3e/j3MQl0aJbpEcvHmx5yAz7/88WcyUUcdIWS4m3WX1yDoUvsHEpkMrIzJjdZazPnF3v3runSGoWzlQHF+F3txT/6MVmodccI5rGuz0ELLHBNANIiZw6R8I9XuRf1az6LxBz86c89HIVPTcQG/pAyIauKcoAGEY+7rkHylvvjbLFleEwlw9/VJwgeVkgabQlmjHAF4SfV/ds672Cj6EWzAakZbl7qHrmGO7wB68loQi+ki5gmnUdI2npAuLCJK7+ZBZcLk9STjo+eBbkMlUhP9XMuga6nJoa9UYztrfrbufTD58H1stOvXqyBJO2pB6vtQLZDu+inTQT1V7gGjWjQ0v2mdRtfA/r+XvdPzkVE3JKajsYL83v/SSXgIY4gvYkT+hasHP/jpB5ndvmoyU2vJqzwv9wP6yNb4AAZef9cph9srcZ9JyyumMfP3SxmmeZpwirjjKmB8lsbKbTKrzHPBAtj2eildKraZ2AsgPJ36K+9VAFXoF64cBmaK+DPpUC1Z/6i+2g2IqruZgufGDgCmV9NIRvQU79yB4qvnNipOqEkq5HwZCwiSZEFVGN8btAqOMNDrIan7WG1QOduVRQINgGHqlfO4hhjtlLVvBkVVPI53LOfs+q6TzVbhly1/W/CTFUqVJNR6sL1EeGrjP1M7m+taM/dcdyFgoPF4zgKy/9pqVaxcpH/W1i+COfsfUjVUv+AUdfTbJHOP/DUVSRGSFQwLqPrqOd+mJrTO8e1hlt7gYaIdoZU8ZZkeTiTck03KEE6j+wnHVgrA4afxVCLgHYg0+f326FFDt+zZu1K0jR2DQcl5izQdzqgbp+MSdf2gd7NWP2TtZvmla5Q7gCHoNSv7Nu+8AQwpOHy45VUVn43soh47ukMfwXK3cPeC1R4u5oLxP+xN2jDg7/IdkkHtIEZ8nEhnhThPH6XaMxPCHomK+SjVqMzGJqAzxnHHZdYmQFngjrARliyeB4nS0O0ZMv/LFdzkRUk8/ev//+v7LC/4iCUfz/qo7G5Y0kgaqbtPoy5/hWSEp0rE02wOJ5dxw1c4iDnN9Tv/kzzgEoziz9eJTy05smLY6O/Uhkd6YO9gQcDfadOFEFQCbJrVXmJ8qkGDkgCPBUxaPalsO5Y6xhcn6YIUUhbM0YyG7h9zQRn5ake7i90oEq3gqAh6kJaH4Y0iPAIKMvMtG5mgRRvvhuK0BR2Eyre007DS9upx4A0e8mZuSzgxri0y1Y7n16kOLseBt+bLjzi/DX9NpqigR0U8vfP8bk7nGCZ/Qn6y++aqjSg9qcff4LjriBQvlPQ+qB113PlgJcbmpvDaZmLt67ORhe0sAKdeNFrYVeLtXWIAcnbzPCP0NjdgaP3OBgpgag2/An3BatR6AwzjXVu40icyaiv8Uwx0HTaZd9zypkD4XtqPa5QYG8SYWpgL9bSFch36RFLGpGfRFFDgqhoC489XECqBWt54Y90OUgVzj48SbiqI6A+zEecaDjcxoeMVU57q4R8rTjMeX782Zr/6pbFQKLgnyj9VnsY/xgBN3NHcyRvmHKUdFvCgvGuiUp3VxbKnPIpx5Zg907RbqTRJxLEOmS48jobywdqlnOdhG91oFotQrwtOsFGHqYKPyW5xUKfXrIyhFHDDXkHuuizStZQG9tGhIjiPIALSH2zuPG2RPnQjX4sKVjm5seaOCe19cuR7KL3v61dC73eVPYZ77aVzgTJ4UVlU++J3LG/A5Xj+oQwdfc2jQuxgR28/MqrIuSRjXBjFp/3Nlq6vRHiiIwu2tCQVJdlT1iNeoiJqm9iPAJgDCwvhHLrG9HJ8QBiCJF0Foc0piQ+t7y8V2YmF78nP49KldVwmKOm5bj1J/9KD8dkoHHs1F6s5O3I+T4f1VXRV6WlQS+6poqQDI5wr5IjQGdm8UUMUUc1e0KKcR01Dq5Sk18nmbtEPJRFbd3S0cdHuLdFcrvl55tmk+PrVTykhpLXdGOk+qwawkTtnkzztgz2bbR/DYfr/ap/XvN5Vr4wl7PhSmOAB51no4XkJxhMNmpkqFqyL1WwLQBcT1UaYtlVBcccvAiaALsseCGYjETY1jrI98Rkcb+oFaX8z2GUFfDcV2yAj5S61IJ/pFkh/AUyS9URN6fBfeo4IHk8am3EX6Xd2JoT7PevGQ/ZEymiJAmiLp6atbqew71aM9+yJ5N0tMeKcreJEanGf8EN8NIMSqKhhUdxTQmof/2xP//vPCWP1B6gPEz+8CkkAEd3sbwb81yYOjRayjAyxuOU2wksjYEL/pKd+aFz81NV4nJ7EWWnbAOv9SJgUheALwwOk9jTx5cBiAA/5qpPqlGwgHiK/+y2nmQAAAA=",
    paws: "data:image/webp;base64,UklGRkQDAABXRUJQVlA4WAoAAAAQAAAAhwAADAAAQUxQSHQBAAARkGvb1rE9+5wTJ51tG61t23Z6p80N2LgCdxkpjSqdU9nG+zxn/0ze5/lvICImAP+50AOTBt5AtqQzaeAJ1G6CWgWAQMwav6On8PhjRD77GZO4f+0g9UWkWpkmh1ikKLgDGR+KIUXBg6iHhIrO393Lc3Kw5iNTWKTwP71FU8BwhEVpHr/MqycZtb7BWF7gVSiSqnT9E72sggdhyAgNbsVQWuRoWBoYjvFvSQXDYMsJ9TCFIZRU8BoUiVWbv+DfEIL/V2SxGoqsTY6Q/n8e41/+HSyWCoq+D1k9/Ft03hgLReaCqdfp/m8eSfLLAijSK5ptOn/iwifG6CQ9hBgKchlgyF6AJWQRPUav5oF8+ejBiX4w5Kio3uUsSbqzxq97oYY6aIadgTXGGCP5enXzRgAMeUo9MwVW3PtJ8s35Aw8u7OwJE9RJMQw78ez7rbu/SPLjsY4AYIqcVaEDxi+c2Q4QAIo6q0CL/mrDN+/av74HYCKCcgFWUDggqgEAAFAJAJ0BKogADQA+gTKXRyUjIiEx1m34oBAJYwC/CiAN48rsqvPtbXbuTtutoAOoAVz9XFCbO+y1rPyqoXW+DOLU2iPXVd68GN1nntSQorvmR/LAAP7+9l3f4fFGYrKLxV3QBJE/bg+wD13JXrTQ7W4sYDRyyxY2eWOE2d0pJBdX5aKMIWSXBURkQg0h/1657J+m2TvGPKuhtut6Rnuzc/Ldz/9TDCqxQRtTCfLogv+P+UJ41AURolhN6t9yaJVJgulHl9Zdkjh55XcxliI/knZZSE5aReZvHRWCj0E5xtgWsZPVoy9uP7p7T/9v+r6f/dtK/6sq4yzfvHlpHjXitS+Djtt9X1rR51ZRonoz7e2bdzit9qI5fPeA/MfaW1vMzxgFZnBHxDXTDuSR/bf6KEQWHaHDGnveN1WRkPzqj5hCi7kpr5VM7m5HE8NO6/H/P/x68ph0Af98NjUgXW4mBnL7YvVIcgFxjMHoG55qVq1BbZLmo1PZ33NbPyUC7xdYmGtf+PHNdWGqRTdN/Oqan3zE0Oj6Z2MXwf2mAqI0db86zMgfwgHHSjhgAA=="
  },
  fox: {
    width: 68,
    bodyHeight: 72,
    pawsHeight: 7,
    body: "data:image/webp;base64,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",
    paws: "data:image/webp;base64,UklGRkoDAABXRUJQVlA4WAoAAAAQAAAAhwAADQAAQUxQSH0BAAARkLNtm2k77+DEtpPStn9Aetvubdt20pmtWdquks7OzDdvsbVmzpU+IiYAhWsNeU3P+IJkPeN7vhzWFJnWOU4fz6Xj4nneaYy8RhWnLHCZ/v8hvFkdVuWUblTdZ5RIPiEvkSS8awiDrA16egkxxJHpMDgfI0gYBIvsLQ7TRwjkmxPp3PvFqJ6bYBFRq6afQsgs8O6ipki449LTLmQm4WMNrWPAYCddVo4XFGASAnCC/7JyXAGLOKqDcyGbIOyMCgoJ6wqm9TdKNiK/WikdBwar6SQnSCHx3nnhfBgkrjH4S3DOeykQvAtk8J7ToRFZabuTFOeEFCEZgjA3zIFF8hb9HHPFSwjBk6QPJBfCIL7C2Fck+ekZSRGSD6cs2TG+PZRKDxptJ+5dMu0G839eteUn+efRMBikoFF54Oz1dzqZYXf+kl8/XKqNcqyQa/Zde/Dzz/sD7YAxY/q3ttBI0wCAAoCuo0d0rFsR1lqrywm0NcYCqNimYy3AWOQaZAkAVlA4IKYBAADwBwCdASqIAA4APoU6lEclI6IhLjgOYKAQiWUNsAUfZxtXJldEb+gYt41mahJFPPABePeSHJDQPjjhr5zMF8RcZmt0P5gZOwAA/v8a3ZPYhl7nEtSfiR7LZKvgALCMrdqq3Tgu/pddDHrGv9bwP3BuQt/gVUn/hEU46tw9R+63GHgOVEMGTPhXHU3XZ7oOtAdsXPhckuOpS3/x037aqjrzt6+HKyPBAC8DBEnRUgAnZpBC/HO/kIyPY6fk7VhtvdnTbm1kB+028iEkvPlj58iPrC3QH+WRgndx+U8I12/VK3HSn/PSr0Tf//8eZr9QYLDK5JKpS3JPJ9ffYZOtN6ierm2JUglKRvo5XivPxdRm36EQt4k8BI3LhUyo4cj/DlqczVEfkDplskVkTWt2BfRMDjFw6qWYQT59KnlQew5C3OSmaycOePc418q3sDgCS5NRScVASoQUlL8r0vhpqhWGB0EKA46rhH9LvzCFhExEqhzutBCFMjln3Khgo+r6qDS0vD15q//9kT6SOHftxui/Is4d+f9gajac36HzwQ7ZUht1NloAAA=="
  },
  robot: {
    width: 68,
    bodyHeight: 68,
    pawsHeight: 6,
    body: "data:image/webp;base64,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",
    paws: "data:image/webp;base64,UklGRuwDAABXRUJQVlA4WAoAAAAQAAAAhwAADAAAQUxQSDsCAAARoPPatrFtV792TvLa1mfbtm3bqGyrstXZtm3b1Wvb78nOmsXj64mICZAUanOLBSStL6dl8ta+GDAHrpo2iRpLgllvOxtIzniZpP3Jgm3UZqi9pZQe2n4qbmEu+dcGqKs/abeY1OMLJ26SMX+W/zGYT1ZahMFMug+3MOO3U48SpZQS6nDRWh9hILnlKhLM8qE9Z2EwG51F45JL1sRgZg/q10r69jtIwLy1ioo6v0jPkGB+XSsxpM/quaBF+qwBy11rNidrug490dlihi4gwWbT3zAkj0hFXVm0Vk1jpva4YLnBLBr0lhOS53UeQHMALtMjJKRf7jEPg7m5z1SMs64VRV1b9CQJye36EUOyx8EkmB9Dx7z+7rnNOff1V46RvmiFI3chwYzXwyQkr6uoi6OMeMvGzOrztRPSt/SYZ2Mm9ws1PvqMx9jzet7hhPSXIxbZ2N+tEtFVKjqLBLPRqbTgaz1MxZ7cTyWiNKdEFPWZZFN5UF/TgmN2IaFyr4q6PGK3NKQv7LfExszos8oSauUFFTW+6AVqZd7YflMx9qweVzkhOSEaoNDzVKrv1aNU7FlDddwC+G7ViOZFrPojTN5fw+baVB7UHa4k7yrUhFhrCYZDYs1FZPJJFK1+4oE9FOqGoR77HzdCJT6iJgtW14Fg2DJKExQ6fDLzboiiw2fB3xspQpJC3TIkKULr/QmzDlGJ6yZ78okKNTM0eo81JYVWPeXIQQopSgl10yglpNCAY05ZXSFp9PajFepMAFZQOCCKAQAAEAgAnQEqiAANAD6JPpZIJSOiISq6rACgEQlnDbAFHakQd066BeLbIB7d6AH6gHn+rihLvfhRN57taeLk3+2O3+CkvQH39qploAD+/vZSIEgeuxl+eDV+x229Zc9YBLOXZ/VHXI8Fn/Oh7uacw/kVfE7MJh0muPe8DBl+quTdjX1werZK/mxIN++vr8f4uBHGiZFep2aNdC+ZzdW6hmH1hVD6a/NL8vf94TT35xv8bo/woMeUJc7r6bwBMm0wy/c0aNBDwTPSW8Df//m4NJ0N7Nn4cVOUacDue5fBivfM3qDVMl5wFhRabHXJ84cb318bhUACYh2Q1wmWFH4GOwAFN8Q7dwWIS1qauFxEm6t6HgYanyOMFfCcBWxeZKhqdb9/GtgHntwS9Gim+IrIcdvdd1n9DlaNFLUlH2lEuAwItTFploZRuYlbndPDfjR0FZNt9X1aaEMbe2MofkUs1+oZfbDQl4eGKjdjT5f/+b9pJVdQoO/HsEDXefD+f3W0jnDdVES3BD0GXogAAA=="
  }
}, ut = {
  accent: "#52a9ff",
  accentHover: "#75bbef",
  accentText: "#07111d",
  canvas: "rgba(15, 18, 23, 0.96)",
  surface: "#1d222b",
  surfaceHover: "#252b35",
  border: "rgba(255, 255, 255, 0.09)",
  text: "#f1f4f9",
  mutedText: "#b8c0ce",
  fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
}, ft = {
  position: "bottom-center",
  mascot: "panda",
  mascotSize: "md",
  draggable: !1,
  bottomOffset: 24,
  sideOffset: 16,
  panelWidth: 420,
  panelHeight: 560,
  borderRadius: 24,
  launcherLabel: "Ask Guide",
  assistantName: "",
  showSuggestions: !0,
  maxSuggestions: 3,
  suggestions: void 0,
  showLocaleControl: !0,
  showVoiceControl: !1,
  soundEnabled: !0,
  greeting: void 0,
  placeholder: void 0,
  theme: ut
}, wt = {
  sm: {
    scale: 52 / 68,
    boxClasses: "h-10 min-w-[96px] rounded-[12px] px-3 pt-0.5 text-[11.5px]",
    marginClass: "-mb-[2px]"
  },
  md: {
    scale: 1,
    boxClasses: "h-11 min-w-[112px] rounded-[14px] px-3.5 pt-0.5 text-[12.5px]",
    marginClass: "-mb-[3px]"
  },
  lg: {
    scale: 88 / 68,
    boxClasses: "h-12 min-w-[128px] rounded-[16px] px-4 pt-1 text-[13px]",
    marginClass: "-mb-[4px]"
  }
}, x = {
  chat: `
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" class="h-[18px] w-[18px] shrink-0" stroke="currentColor" stroke-width="1.8">
      <path d="M7.2 18.2 4 20l.9-3.7A7.5 7.5 0 1 1 7.2 18.2Z"></path>
      <path d="M8.5 11.8h.01M12 11.8h.01M15.5 11.8h.01" stroke-linecap="round" stroke-width="2.4"></path>
    </svg>`,
  minimize: `
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" class="h-[18px] w-[18px]" stroke="currentColor" stroke-width="1.8">
      <path d="m7 10 5 5 5-5" stroke-linecap="round" stroke-linejoin="round"></path>
    </svg>`,
  stop: `
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" class="h-[18px] w-[18px]" stroke="currentColor" stroke-width="1.8">
      <rect x="7.5" y="7.5" width="9" height="9" rx="1.5"></rect>
    </svg>`,
  send: `
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" class="h-[18px] w-[18px]" stroke="currentColor" stroke-width="2">
      <path d="M12 18V6m-5 5 5-5 5 5" stroke-linecap="round" stroke-linejoin="round"></path>
    </svg>`,
  volume: `
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" class="h-[18px] w-[18px]" stroke="currentColor" stroke-width="1.8">
      <path d="M11 5 6.5 9H3v6h3.5l4.5 4V5Z"></path>
      <path d="M15 9.5a4 4 0 0 1 0 5M17.5 7a7.5 7.5 0 0 1 0 10"></path>
    </svg>`,
  volumeOff: `
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" class="h-[18px] w-[18px]" stroke="currentColor" stroke-width="1.8">
      <path d="M11 5 6.5 9H3v6h3.5l4.5 4V5Z"></path>
      <path d="m16 10 5 5m0-5-5 5"></path>
    </svg>`,
  arrow: `
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" class="h-4 w-4" stroke="currentColor" stroke-width="1.8">
      <path d="M5 12h14m-5-5 5 5-5 5"></path>
    </svg>`,
  drag: `
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" class="h-[17px] w-[17px]" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 3v18"></path>
      <path d="M3 12h18"></path>
      <path d="m9.5 5.5 2.5-2.5 2.5 2.5"></path>
      <path d="m9.5 18.5 2.5 2.5 2.5-2.5"></path>
      <path d="m5.5 9.5-2.5 2.5 2.5 2.5"></path>
      <path d="m18.5 9.5 2.5 2.5-2.5 2.5"></path>
    </svg>`
}, k = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gk-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--gk-canvas)]", W = "bubble-assistant rounded-[20px] rounded-bl-md bg-[var(--gk-surface)] px-4 py-3 text-[13px] leading-[1.55] text-[var(--gk-text)] shadow-[0_1px_0_rgba(255,255,255,0.035)_inset]", m = (o) => o.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;"), J = (o) => m(o).replaceAll(`
`, "<br>"), q = (o, i, t, e) => Number.isFinite(o) ? Math.min(t, Math.max(i, o)) : e, mt = (o) => o === "bottom-center" || o === "bottom-left" || o === "bottom-right", bt = (o) => o === "panda" || o === "cat" || o === "fox" || o === "robot" || o === "none", vt = (o) => o === "sm" || o === "md" || o === "lg";
class xt extends HTMLElement {
  constructor() {
    super();
    p(this, "shadow");
    p(this, "isOpen", !1);
    p(this, "isSending", !1);
    p(this, "locale", "en");
    p(this, "ttsEnabled", !1);
    p(this, "manifest", null);
    p(this, "callbacks");
    p(this, "activeTourTitle", null);
    p(this, "options", ft);
    p(this, "transitionNonce", 0);
    p(this, "closeTimer", null);
    p(this, "audioContext", null);
    p(this, "dragOffset", { x: 0, y: 0 });
    p(this, "cleanupDragListeners", null);
    p(this, "handleWindowResize", () => {
      this.isOpen && this.clampAndApplyDragOffset(this.dragOffset.x, this.dragOffset.y);
    });
    this.shadow = this.attachShadow({ mode: "open" });
  }
  connectedCallback() {
    this.applyTheme(), this.render(), window.addEventListener("resize", this.handleWindowResize);
  }
  disconnectedCallback() {
    var t, e;
    window.removeEventListener("resize", this.handleWindowResize), (t = this.cleanupDragListeners) == null || t.call(this), this.cleanupDragListeners = null, this.closeTimer !== null && window.clearTimeout(this.closeTimer), this.closeTimer = null, (e = this.audioContext) == null || e.close().catch(() => {
    }), this.audioContext = null;
  }
  init(t, e, r, a) {
    this.manifest = t, this.locale = e, this.callbacks = r, this.setOptions(a || {});
  }
  setOptions(t) {
    const e = mt(t.position) ? t.position : this.options.position, r = bt(t.mascot) ? t.mascot : this.options.mascot, a = vt(t.mascotSize) ? t.mascotSize : this.options.mascotSize, s = typeof t.draggable == "boolean" ? t.draggable : this.options.draggable, n = typeof t.showSuggestions == "boolean" ? t.showSuggestions : this.options.showSuggestions, l = Array.isArray(t.suggestions) ? t.suggestions.filter(
      (d) => !!(d && typeof d.label == "string" && typeof d.query == "string" && d.label.trim() && d.query.trim())
    ) : this.options.suggestions;
    s || (this.dragOffset = { x: 0, y: 0 }), this.options = {
      ...this.options,
      ...t,
      position: e,
      mascot: r,
      mascotSize: a,
      draggable: s,
      showSuggestions: n,
      suggestions: l,
      bottomOffset: q(t.bottomOffset, 12, 96, this.options.bottomOffset),
      sideOffset: q(t.sideOffset, 12, 96, this.options.sideOffset),
      panelWidth: q(t.panelWidth, 320, 560, this.options.panelWidth),
      panelHeight: q(t.panelHeight, 420, 760, this.options.panelHeight),
      borderRadius: q(t.borderRadius, 12, 28, this.options.borderRadius),
      maxSuggestions: q(t.maxSuggestions, 0, 5, this.options.maxSuggestions),
      theme: {
        ...this.options.theme,
        ...t.theme
      }
    }, this.applyTheme(), this.render();
  }
  setLocale(t) {
    this.locale = t, this.render();
  }
  setManifest(t) {
    this.manifest = t, this.render();
  }
  setActiveTourProgress(t) {
    this.activeTourTitle = t, this.render();
  }
  open() {
    this.transitionNonce += 1, this.closeTimer !== null && window.clearTimeout(this.closeTimer), this.closeTimer = null, this.isOpen = !0, this.render();
    const t = this.shadow.querySelector(".chat-input");
    window.setTimeout(() => t == null ? void 0 : t.focus(), this.prefersReducedMotion() ? 0 : 180);
  }
  close() {
    if (!this.isOpen) return;
    const t = this.shadow.querySelector(".chat-panel"), e = ++this.transitionNonce, r = () => {
      e === this.transitionNonce && (this.closeTimer !== null && window.clearTimeout(this.closeTimer), this.closeTimer = null, this.isOpen = !1, this.render(), window.setTimeout(() => {
        var a;
        return (a = this.shadow.querySelector("#gk-launcher")) == null ? void 0 : a.focus();
      }, 0));
    };
    if (!t || this.prefersReducedMotion()) {
      r();
      return;
    }
    t.setAttribute("inert", ""), t.classList.remove("gk-panel-opening"), t.classList.add("gk-panel-closing"), t.addEventListener(
      "animationend",
      (a) => {
        a.target === t && r();
      },
      { once: !0 }
    ), this.closeTimer = window.setTimeout(r, 240);
  }
  toggle() {
    this.isOpen ? this.close() : this.open();
  }
  addAssistantMessage(t, e) {
    var c, u;
    const r = this.shadow.querySelector(".messages-area");
    if (!r) return;
    const a = document.createElement("div");
    a.className = "msg-row msg-assistant flex max-w-[92%] flex-col gap-2 self-start";
    const s = e != null && e.isError ? ' role="alert"' : "", n = e != null && e.isError ? " bg-red-950/45 text-red-100" : "";
    let l = `
      <div class="flex items-end gap-2">
        ${this.renderAssistantAvatar("message")}
        <div${s} class="${W} border border-white/[0.06]${n}">${J(t)}</div>
      </div>`;
    const d = Date.now() + Math.random().toString(36).substring(2, 7);
    if (e != null && e.tourPlan) {
      const h = e.tourPlan;
      l += `
        <div class="card-tour-stitch ml-9 rounded-2xl bg-[var(--gk-surface)] p-3">
          ${h.requires_login_first ? '<div class="mb-3 rounded-xl bg-amber-400/10 px-3 py-2 text-[11px] leading-4 text-amber-200"><strong class="font-medium">Sign-in required.</strong> The guide will begin with authentication.</div>' : ""}
          <p class="mb-3 text-[11px] leading-4 text-[var(--gk-muted)]">${h.steps.length} guided ${h.steps.length === 1 ? "step" : "steps"} ready</p>
          <button class="btn-start-tour ${k} inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--gk-accent)] px-4 text-xs font-medium text-[var(--gk-accent-text)] transition-[background-color,transform] hover:bg-[var(--gk-accent-hover)] active:translate-y-px" id="btn-start-tour-${d}" type="button">
            Start guided tour ${x.arrow}
          </button>
        </div>
      `;
    } else e != null && e.suggestedTourPlan && e.suggestedTourPlan.steps.length > 0 && (e.suggestedTourPlan, l += `
        <div class="card-tour-stitch ml-9 rounded-2xl bg-[var(--gk-surface)] p-3">
          <p class="mb-3 text-[11px] leading-4 text-[var(--gk-muted)]">A guided walkthrough is available for this feature.</p>
          <button class="btn-start-tour ${k} inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--gk-accent)] px-4 text-xs font-medium text-[var(--gk-accent-text)] transition-[background-color,transform] hover:bg-[var(--gk-accent-hover)] active:translate-y-px" id="btn-suggested-tour-${d}" type="button">
            Show me on screen ${x.arrow}
          </button>
        </div>
      `);
    a.innerHTML = l, r.appendChild(a), r.scrollTop = r.scrollHeight, this.ttsEnabled && !(e != null && e.isError) && this.speak(t), e != null && e.tourPlan ? (c = a.querySelector(`#btn-start-tour-${d}`)) == null || c.addEventListener("click", () => {
      var h;
      (h = this.callbacks) == null || h.onStartTour(e.tourPlan);
    }) : e != null && e.suggestedTourPlan && ((u = a.querySelector(`#btn-suggested-tour-${d}`)) == null || u.addEventListener("click", () => {
      var h;
      (h = this.callbacks) == null || h.onStartTour(e.suggestedTourPlan);
    }));
  }
  showTier4FallbackCard(t, e) {
    var u;
    this.open();
    const r = this.shadow.querySelector(".messages-area");
    if (!r) return;
    const a = t.content || {}, s = a[this.locale] || a.en || {}, n = s.title || t.guide_id || "Action required", l = s.description || `Continue on ${t.route_pattern}`, d = `btn-continue-step-${Date.now()}`, c = document.createElement("div");
    c.className = "msg-row msg-assistant ml-9 flex max-w-[82%] flex-col self-start", c.innerHTML = `
      <div class="rounded-2xl bg-amber-950/30 p-3.5">
        <p class="text-[11px] font-medium text-amber-300">Step ${t.execution_index} · Text guidance</p>
        <p class="mt-2 text-sm font-medium text-[var(--gk-text)]">${m(String(n))}</p>
        <p class="mt-1 text-xs leading-5 text-[var(--gk-muted)]">${m(String(l))}</p>
        <button class="btn-start-tour ${k} mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-amber-300 px-4 text-xs font-medium text-amber-950 transition-colors hover:bg-amber-200 active:translate-y-px" id="${d}" type="button">
          Continue ${x.arrow}
        </button>
      </div>
    `, r.appendChild(c), r.scrollTop = r.scrollHeight, this.ttsEnabled && this.speak(`${n}. ${l}`), (u = c.querySelector(`#${d}`)) == null || u.addEventListener("click", e);
  }
  applyTheme() {
    const t = {
      "--gk-accent": this.options.theme.accent,
      "--gk-accent-hover": this.options.theme.accentHover,
      "--gk-accent-text": this.options.theme.accentText,
      "--gk-canvas": this.options.theme.canvas,
      "--gk-surface": this.options.theme.surface,
      "--gk-surface-hover": this.options.theme.surfaceHover,
      "--gk-border": this.options.theme.border,
      "--gk-text": this.options.theme.text,
      "--gk-muted": this.options.theme.mutedText,
      "--gk-font-family": this.options.theme.fontFamily,
      "--gk-bottom-offset": `${this.options.bottomOffset}px`,
      "--gk-side-offset": `${this.options.sideOffset}px`,
      "--gk-panel-width": `${this.options.panelWidth}px`,
      "--gk-panel-max-width": `calc(100vw - ${this.options.sideOffset * 2}px)`,
      "--gk-panel-height": `${this.options.panelHeight}px`,
      "--gk-radius": `${this.options.borderRadius}px`
    };
    Object.entries(t).forEach(([e, r]) => this.style.setProperty(e, r));
  }
  prefersReducedMotion() {
    return typeof window > "u" || typeof window.matchMedia != "function" ? !0 : window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  playSendTick() {
    if (!this.options.soundEnabled || typeof window > "u") return;
    const t = window.AudioContext || window.webkitAudioContext;
    if (t)
      try {
        const e = this.audioContext || new t();
        this.audioContext = e;
        const r = () => {
          const a = e.currentTime, s = e.createOscillator(), n = e.createGain();
          s.type = "sine", s.frequency.setValueAtTime(760, a), s.frequency.exponentialRampToValueAtTime(1040, a + 0.05), n.gain.setValueAtTime(1e-4, a), n.gain.exponentialRampToValueAtTime(0.028, a + 6e-3), n.gain.exponentialRampToValueAtTime(1e-4, a + 0.06), s.connect(n), n.connect(e.destination), s.start(a), s.stop(a + 0.065), s.addEventListener("ended", () => {
            s.disconnect(), n.disconnect();
          });
        };
        e.state === "suspended" ? e.resume().then(r).catch(() => {
        }) : r();
      } catch {
      }
  }
  speak(t) {
    if (!(typeof window > "u" || !("speechSynthesis" in window)))
      try {
        window.speechSynthesis.cancel();
        const e = new SpeechSynthesisUtterance(t);
        e.lang = this.locale === "hi" ? "hi-IN" : this.locale, window.speechSynthesis.speak(e);
      } catch {
      }
  }
  getPositionClass() {
    return this.options.position === "bottom-left" ? "justify-start" : this.options.position === "bottom-right" ? "justify-end" : "justify-center";
  }
  renderAssistantAvatar(t) {
    const e = this.options.mascot !== "none" ? K[this.options.mascot] : null;
    return t === "header" ? e ? `<div class="header-mascot-avatar h-9 w-9 shrink-0 overflow-hidden rounded-full border border-[var(--gk-accent)]/40 bg-[#0d1320] shadow-[0_0_0_3px_rgba(82,169,255,0.1)]"><img src="${e.body}" alt="" width="36" height="38" draggable="false" aria-hidden="true" class="h-full w-full scale-[1.28] translate-y-[2px] object-cover object-top" /></div>` : `<div class="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--gk-accent)] text-[var(--gk-accent-text)] shadow-[0_0_0_4px_rgba(82,169,255,0.09)]">${x.chat}</div>` : t === "dock" ? e ? `<span class="h-8 w-8 shrink-0 overflow-hidden rounded-full border border-[var(--gk-accent)]/40 bg-[#0d1320]"><img src="${e.body}" alt="" width="32" height="34" draggable="false" aria-hidden="true" class="h-full w-full scale-[1.28] translate-y-[2px] object-cover object-top" /></span>` : `<span class="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--gk-accent)] text-[var(--gk-accent-text)]">${x.chat}</span>` : e ? `<span class="assistant-avatar h-7 w-7 shrink-0 overflow-hidden rounded-full border border-white/[0.12] bg-[#0d1320]" aria-hidden="true"><img src="${e.body}" alt="" width="28" height="30" draggable="false" class="h-full w-full scale-[1.28] translate-y-[2px] object-cover object-top" /></span>` : `<span class="assistant-avatar grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--gk-surface-hover)] text-[var(--gk-accent)]" aria-hidden="true">${x.chat}</span>`;
  }
  getProjectName() {
    var e, r;
    const t = (e = this.options.assistantName) == null ? void 0 : e.trim();
    return t || ((r = this.manifest) != null && r.project_slug ? this.manifest.project_slug.split("-").filter(Boolean).map((a) => a.charAt(0).toUpperCase() + a.slice(1)).join(" ") : "GuideKit");
  }
  getGreeting() {
    var t;
    return (t = this.options.greeting) != null && t.trim() ? this.options.greeting.trim() : this.locale === "hi" ? "नमस्ते। किसी सुविधा के बारे में पूछें या नीचे दिए गए गाइड में से चुनें।" : "Ask how to use this page, or choose a suggested guide below.";
  }
  getPlaceholder() {
    var e;
    if ((e = this.options.placeholder) != null && e.trim()) return this.options.placeholder.trim();
    const t = this.getProjectName();
    return this.locale === "hi" ? `${t} को संदेश भेजें…` : `Message ${t}…`;
  }
  stopTour() {
    var e;
    const t = this.activeTourTitle;
    (e = this.callbacks) == null || e.onStopTour(), this.activeTourTitle && (this.activeTourTitle = null, this.render()), this.isOpen && t && this.addAssistantMessage("Tour stopped. You can ask me anything else about this page.");
  }
  render() {
    var y, T, E, C, P, D, U, A, N;
    const t = this.getProjectName(), e = ((y = this.manifest) == null ? void 0 : y.supported_locales) || [this.locale], r = this.options.showLocaleControl && e.length > 1, s = this.options.showSuggestions ? this.options.suggestions && this.options.suggestions.length > 0 ? this.options.suggestions.slice(0, this.options.maxSuggestions) : (((T = this.manifest) == null ? void 0 : T.features) || []).slice(0, this.options.maxSuggestions).map((v) => {
      var H, V, F, Q, G;
      const S = ((V = (H = v.content) == null ? void 0 : H[this.locale]) == null ? void 0 : V.title) || ((Q = (F = v.content) == null ? void 0 : F.en) == null ? void 0 : Q.title) || v.slug, z = ((G = v.example_queries) == null ? void 0 : G[0]) || `How do I ${S}?`;
      return { label: S, query: z };
    }) : [], n = this.options.mascot !== "none" ? K[this.options.mascot] : null, l = wt[this.options.mascotSize], d = n ? Math.round(n.width * l.scale) : 0, c = n ? Math.round(n.bodyHeight * l.scale) : 0, u = n ? Math.max(5, Math.round(n.pawsHeight * l.scale)) : 0, h = this.options.draggable;
    if (this.shadow.innerHTML = `
      <style>${gt}</style>
      <div class="gk-root pointer-events-none fixed inset-x-0 z-[2147483640] flex ${this.getPositionClass()}">
        ${this.isOpen ? `
          <div class="chat-panel-shell pointer-events-none" style="transform: translate3d(${h ? this.dragOffset.x : 0}px, ${h ? this.dragOffset.y : 0}px, 0);">
          <section
            class="chat-panel gk-panel-opening pointer-events-auto flex h-[min(var(--gk-panel-height),calc(100dvh-32px))] flex-col overflow-hidden rounded-[var(--gk-radius)] border border-white/[0.1] bg-[var(--gk-canvas)] text-[var(--gk-text)] shadow-[0_28px_90px_rgba(0,0,0,0.68)] backdrop-blur-2xl"
            role="dialog"
            aria-modal="false"
            aria-label="${m(t)} assistant"
          >
            <header class="${h ? "gk-drag-header group/drag pt-2" : "pt-3.5"} flex shrink-0 flex-col border-b border-white/[0.07] px-4 pb-3" id="gk-drag-header">
              ${h ? '<div class="mb-1.5 flex justify-center" aria-hidden="true"><span class="h-1 w-9 rounded-full bg-white/[0.14] transition-colors group-hover/drag:bg-white/[0.32]"></span></div>' : ""}
              <div class="flex min-h-[46px] items-center justify-between gap-3">
              <div class="flex min-w-0 items-center gap-3">
                ${this.renderAssistantAvatar("header")}
                <div class="min-w-0">
                  <h2 class="truncate text-sm font-medium leading-5 text-[var(--gk-text)]">${m(t)}</h2>
                  <p class="flex items-center gap-1.5 text-[11px] leading-4 text-[var(--gk-muted)]"><span class="h-1.5 w-1.5 rounded-full bg-emerald-400"></span>${this.activeTourTitle ? "Guiding you now" : "Assistant"}</p>
                </div>
              </div>
              <div class="flex shrink-0 items-center gap-1">
                ${this.options.showVoiceControl ? `<button class="icon-btn ${k} grid h-11 w-11 place-items-center rounded-[14px] bg-transparent text-[var(--gk-muted)] transition-colors hover:bg-[var(--gk-surface-hover)] hover:text-[var(--gk-text)]" id="gk-toggle-tts" type="button" aria-label="${this.ttsEnabled ? "Turn voice off" : "Turn voice on"}" aria-pressed="${this.ttsEnabled}" title="${this.ttsEnabled ? "Turn voice off" : "Turn voice on"}">${this.ttsEnabled ? x.volume : x.volumeOff}</button>` : ""}
                ${r ? `<button class="icon-btn ${k} h-11 min-w-11 rounded-[14px] bg-transparent px-2 text-[11px] font-medium uppercase text-[var(--gk-muted)] transition-colors hover:bg-[var(--gk-surface-hover)] hover:text-[var(--gk-text)]" id="gk-toggle-locale" type="button" aria-label="Change language. Current: ${m(this.locale)}" title="Change language">${m(this.locale.slice(0, 3).toUpperCase())}</button>` : ""}
                ${h ? `<button class="drag-handle-btn ${k} grid h-11 w-11 place-items-center rounded-[14px] bg-transparent text-[var(--gk-muted)] transition-colors hover:bg-[var(--gk-surface-hover)] hover:text-[var(--gk-text)]" id="gk-drag-handle" type="button" aria-label="Move chat window" title="Drag to move (arrow keys to nudge, double-click to reset)">${x.drag}</button>` : ""}
                <button class="icon-btn ${k} grid h-11 w-11 place-items-center rounded-[14px] bg-transparent text-[var(--gk-muted)] transition-colors hover:bg-[var(--gk-surface-hover)] hover:text-[var(--gk-text)]" id="gk-minimize-chat" type="button" aria-label="Minimize assistant" title="Minimize assistant">${x.minimize}</button>
              </div>
              </div>
            </header>

            ${this.activeTourTitle ? `<div class="mx-4 mb-2 flex shrink-0 items-center justify-between gap-3 rounded-2xl bg-[var(--gk-surface)] px-3 py-2">
                    <div class="min-w-0">
                      <p class="text-[10px] font-medium uppercase tracking-[0.08em] text-[var(--gk-accent)]">Tour in progress</p>
                      <p class="truncate text-xs text-[var(--gk-text)]">${m(this.activeTourTitle)}</p>
                    </div>
                    <button class="${k} inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3 text-xs font-medium text-red-300 transition-colors hover:bg-red-400/10" id="gk-stop-tour" type="button">${x.stop}<span>Stop tour</span></button>
                  </div>` : ""}

            ${s.length > 0 ? `<div class="flex shrink-0 flex-wrap gap-1.5 border-b border-white/[0.06] px-4 py-2.5" aria-label="Suggested prompts">
                    ${s.map(
      (v) => `<button class="chip ${k} min-h-[34px] rounded-full border border-white/[0.08] bg-[var(--gk-surface)] px-3 py-1.5 text-[11.5px] font-medium leading-4 text-[var(--gk-muted)] transition-[background-color,border-color,color,transform] hover:border-[var(--gk-accent)]/40 hover:bg-[var(--gk-surface-hover)] hover:text-[var(--gk-text)] active:translate-y-px" type="button" data-query="${m(v.query)}">${m(v.label)}</button>`
    ).join("")}
                  </div>` : ""}

            <div class="messages-area gk-scrollbar flex flex-1 flex-col gap-4 overflow-y-auto px-4 py-3.5" id="gk-messages" aria-live="polite" aria-busy="false">
              <div class="msg-row msg-assistant flex max-w-[92%] self-start">
                <div class="flex items-end gap-2">
                  ${this.renderAssistantAvatar("message")}
                  <div class="${W} border border-white/[0.06]">${m(this.getGreeting())}</div>
                </div>
              </div>
            </div>

            <form class="chat-footer shrink-0 bg-[var(--gk-canvas)] p-3 pt-2 sm:p-4 sm:pt-2" id="gk-search-form">
              <label class="sr-only" for="gk-input">Message the assistant</label>
              <div class="composer flex min-h-14 items-center gap-2 rounded-[20px] bg-[var(--gk-surface)] p-1.5 pl-4 shadow-[0_1px_0_rgba(255,255,255,0.04)_inset] transition-[box-shadow,background-color] focus-within:bg-[var(--gk-surface-hover)] focus-within:shadow-[0_0_0_2px_var(--gk-accent)]">
                <input class="chat-input min-w-0 flex-1 border-0 bg-transparent py-2 text-[13px] leading-5 text-[var(--gk-text)] outline-none placeholder:text-[var(--gk-muted)]" id="gk-input" type="text" inputmode="text" enterkeyhint="send" autocomplete="off" placeholder="${m(this.getPlaceholder())}" />
                <button class="btn-send ${k} grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--gk-accent)] text-[var(--gk-accent-text)] transition-[background-color,transform] hover:bg-[var(--gk-accent-hover)] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-35" id="gk-send" type="submit" aria-label="Send message" title="Send message" disabled>${x.send}</button>
              </div>
            </form>
          </section>
          </div>
        ` : this.activeTourTitle ? `
                <div class="tour-dock gk-launcher-opening pointer-events-auto flex max-w-[min(360px,var(--gk-panel-max-width))] items-center gap-1 rounded-[20px] bg-[var(--gk-canvas)] p-1.5 text-[var(--gk-text)] shadow-[0_18px_55px_rgba(0,0,0,0.56)] backdrop-blur-2xl">
                  <button
                    class="${k} flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-[15px] px-3 text-left transition-[background-color,transform] hover:bg-[var(--gk-surface)] active:translate-y-px"
                    id="gk-launcher"
                    type="button"
                    aria-haspopup="dialog"
                    aria-label="Continue ${m(this.activeTourTitle)}"
                  >
                    ${this.renderAssistantAvatar("dock")}
                    <span class="min-w-0">
                      <span class="block text-[10px] font-medium uppercase tracking-[0.08em] text-[var(--gk-muted)]">Tour in progress</span>
                      <span class="launcher-text block truncate text-[13px] font-medium text-[var(--gk-text)]">${m(this.activeTourTitle)}</span>
                    </span>
                  </button>
                  <button class="${k} grid h-11 w-11 shrink-0 place-items-center rounded-[14px] text-[var(--gk-muted)] transition-colors hover:bg-red-400/10 hover:text-red-300" id="gk-stop-tour-compact" type="button" aria-label="Stop tour" title="Stop tour">${x.stop}</button>
                </div>
              ` : n ? `
                  <div class="launcher-mascot-wrap gk-launcher-opening pointer-events-auto relative inline-flex flex-col items-center transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0">
                    <img
                      src="${n.body}"
                      alt=""
                      width="${d}"
                      height="${c}"
                      draggable="false"
                      aria-hidden="true"
                      class="mascot-body pointer-events-none relative z-0 ${l.marginClass} block select-none drop-shadow-[0_8px_14px_rgba(0,0,0,0.45)]"
                      style="width:${d}px;height:${c}px;"
                    />
                    <div class="relative z-10 inline-flex">
                      <button
                        class="launcher-pill ${k} ${l.boxClasses} relative z-10 inline-flex items-center justify-center gap-1.5 border border-white/[0.14] bg-[var(--gk-canvas)] font-medium text-[var(--gk-text)] shadow-[0_14px_38px_rgba(0,0,0,0.56)] backdrop-blur-2xl transition-colors duration-150 hover:bg-[var(--gk-surface)]"
                        id="gk-launcher"
                        type="button"
                        aria-haspopup="dialog"
                        aria-label="${m(this.options.launcherLabel)}"
                        title="${m(this.options.launcherLabel)}"
                      >
                        <span class="grid shrink-0 place-items-center text-[var(--gk-accent)]">${x.chat}</span>
                        <span class="whitespace-nowrap">${m(this.options.launcherLabel)}</span>
                      </button>
                      <img
                        src="${n.paws}"
                        alt=""
                        width="${d}"
                        height="${u}"
                        draggable="false"
                        aria-hidden="true"
                        class="mascot-paws pointer-events-none absolute left-1/2 top-0 z-20 block -translate-x-1/2 select-none drop-shadow-[0_2px_3px_rgba(0,0,0,0.65)]"
                        style="width:${d}px;height:${u}px;"
                      />
                    </div>
                  </div>
                ` : `
                  <button
                    class="launcher-pill gk-launcher-opening ${k} pointer-events-auto grid h-12 w-12 place-items-center rounded-[16px] border border-white/[0.12] bg-[var(--gk-canvas)] text-[var(--gk-accent)] shadow-[0_16px_44px_rgba(0,0,0,0.52)] backdrop-blur-2xl transition-[transform,background-color] duration-150 hover:-translate-y-0.5 hover:bg-[var(--gk-surface)] active:translate-y-0"
                    id="gk-launcher"
                    type="button"
                    aria-haspopup="dialog"
                    aria-label="${m(this.options.launcherLabel)}"
                    title="${m(this.options.launcherLabel)}"
                  >
                    ${x.chat}
                  </button>
                `}
      </div>
    `, (E = this.cleanupDragListeners) == null || E.call(this), this.cleanupDragListeners = null, !this.isOpen) {
      (C = this.shadow.querySelector("#gk-launcher")) == null || C.addEventListener("click", () => this.open()), (P = this.shadow.querySelector("#gk-stop-tour-compact")) == null || P.addEventListener("click", () => this.stopTour());
      return;
    }
    h && this.attachDragControls();
    const f = this.shadow.querySelector(".chat-panel");
    f == null || f.addEventListener("keydown", (v) => {
      v.key === "Escape" && this.close();
    }), (D = this.shadow.querySelector("#gk-minimize-chat")) == null || D.addEventListener("click", () => this.close()), (U = this.shadow.querySelector("#gk-stop-tour")) == null || U.addEventListener("click", () => this.stopTour()), (A = this.shadow.querySelector("#gk-toggle-tts")) == null || A.addEventListener("click", () => {
      this.ttsEnabled = !this.ttsEnabled, this.render();
    }), (N = this.shadow.querySelector("#gk-toggle-locale")) == null || N.addEventListener("click", () => {
      var z;
      const v = e.indexOf(this.locale), S = e[(v + 1) % e.length] || e[0];
      this.locale = S, (z = this.callbacks) == null || z.onLocaleChange(S), this.render();
    }), this.shadow.querySelectorAll(".chip").forEach((v) => {
      v.addEventListener("click", () => {
        const S = v.dataset.query;
        S && this.handleSend(S);
      });
    });
    const g = this.shadow.querySelector("#gk-search-form"), w = this.shadow.querySelector("#gk-input"), b = this.shadow.querySelector("#gk-send");
    w == null || w.addEventListener("input", () => {
      b && (b.disabled = this.isSending || !w.value.trim());
    }), g == null || g.addEventListener("submit", (v) => {
      v.preventDefault();
      const S = w == null ? void 0 : w.value.trim();
      !w || !S || this.isSending || (w.value = "", b && (b.disabled = !0), this.handleSend(S));
    });
  }
  clampAndApplyDragOffset(t, e, r = !1) {
    const a = this.shadow.querySelector(".chat-panel-shell");
    if (!a) return;
    const s = a.getBoundingClientRect(), n = window.innerWidth || 1280, l = window.innerHeight || 800, d = 12;
    let c = t, u = e;
    if (s.width > 0 && s.height > 0) {
      const h = s.left - this.dragOffset.x, f = s.top - this.dragOffset.y, g = d - h, w = Math.max(g, n - d - s.width - h), b = d - f, y = Math.max(b, l - d - s.height - f);
      c = Math.round(Math.min(w, Math.max(g, t))), u = Math.round(Math.min(y, Math.max(b, e)));
    } else
      c = Math.round(t), u = Math.round(e);
    this.dragOffset = { x: c, y: u }, r && !this.prefersReducedMotion() && (a.classList.add("is-resetting"), window.setTimeout(() => a.classList.remove("is-resetting"), 220)), a.style.transform = `translate3d(${c}px, ${u}px, 0)`;
  }
  resetDragPosition() {
    this.clampAndApplyDragOffset(0, 0, !0);
  }
  attachDragControls() {
    const t = this.shadow.querySelector(".chat-panel-shell"), e = this.shadow.querySelector("#gk-drag-header"), r = this.shadow.querySelector("#gk-drag-handle");
    if (!t || !e) return;
    const a = (l) => {
      if (l.button !== void 0 && l.button !== 0) return;
      const d = l.target;
      if (d != null && d.closest("button:not(#gk-drag-handle), a, input, select")) return;
      l.preventDefault(), t.classList.remove("is-resetting"), t.classList.add("is-dragging");
      const c = l.clientX ?? 0, u = l.clientY ?? 0, h = { ...this.dragOffset }, f = (w) => {
        const b = (w.clientX ?? c) - c, y = (w.clientY ?? u) - u;
        this.clampAndApplyDragOffset(h.x + b, h.y + y);
      }, g = () => {
        t.classList.remove("is-dragging"), window.removeEventListener("pointermove", f), window.removeEventListener("pointerup", g), window.removeEventListener("pointercancel", g), this.cleanupDragListeners = null;
      };
      this.cleanupDragListeners = g, window.addEventListener("pointermove", f), window.addEventListener("pointerup", g), window.addEventListener("pointercancel", g);
    }, s = (l) => {
      const d = l.target;
      d != null && d.closest("button:not(#gk-drag-handle), a, input, select") || this.resetDragPosition();
    }, n = (l) => {
      const d = l.shiftKey ? 64 : 24;
      l.key === "ArrowLeft" ? (l.preventDefault(), this.clampAndApplyDragOffset(this.dragOffset.x - d, this.dragOffset.y)) : l.key === "ArrowRight" ? (l.preventDefault(), this.clampAndApplyDragOffset(this.dragOffset.x + d, this.dragOffset.y)) : l.key === "ArrowUp" ? (l.preventDefault(), this.clampAndApplyDragOffset(this.dragOffset.x, this.dragOffset.y - d)) : l.key === "ArrowDown" ? (l.preventDefault(), this.clampAndApplyDragOffset(this.dragOffset.x, this.dragOffset.y + d)) : (l.key === "Home" || l.key === "0") && (l.preventDefault(), this.resetDragPosition());
    };
    e.addEventListener("pointerdown", a), e.addEventListener("dblclick", s), r == null || r.addEventListener("keydown", n);
  }
  setComposerBusy(t) {
    const e = this.shadow.querySelector("#gk-input"), r = this.shadow.querySelector("#gk-send"), a = this.shadow.querySelector("#gk-messages");
    e && (e.disabled = t), r && (r.disabled = t || !(e != null && e.value.trim())), a == null || a.setAttribute("aria-busy", String(t));
  }
  async handleSend(t) {
    var s, n, l, d;
    const e = this.shadow.querySelector(".messages-area");
    if (!e || this.isSending) return;
    this.playSendTick(), this.isSending = !0, this.setComposerBusy(!0);
    const r = document.createElement("div");
    r.className = "msg-row msg-user flex max-w-[82%] flex-col self-end", r.innerHTML = `<div class="bubble-user rounded-[20px] rounded-br-md bg-[var(--gk-accent)] px-4 py-3 text-[13px] leading-[1.55] text-[var(--gk-accent-text)] shadow-[0_1px_0_rgba(255,255,255,0.15)_inset]">${J(t)}</div>`, e.appendChild(r);
    const a = document.createElement("div");
    a.className = "msg-row msg-assistant flex max-w-[92%] flex-col self-start", a.id = "gk-loader-row", a.innerHTML = `<div class="flex items-end gap-2">${this.renderAssistantAvatar("message")}<div class="min-w-[92px] rounded-[20px] rounded-bl-md border border-white/[0.06] bg-[var(--gk-surface)] px-4 py-3 text-[13px] leading-5 text-[var(--gk-muted)]" role="status">Thinking…</div></div>`, e.appendChild(a), e.scrollTop = e.scrollHeight;
    try {
      const c = await ((s = this.callbacks) == null ? void 0 : s.onSendMessage(t));
      a.remove(), c && (this.addAssistantMessage(c.reply, {
        tourPlan: c.tour_plan,
        suggestedTourPlan: c.suggested_tour_plan,
        isPrereq: (n = c.tour_plan) == null ? void 0 : n.requires_login_first
      }), c.tour_plan && c.tour_plan.steps.length > 0 && ((l = this.callbacks) == null || l.onStartTour(c.tour_plan)));
    } catch (c) {
      a.remove();
      const u = c instanceof Error ? c.message : "The guide is unavailable right now.";
      this.addAssistantMessage(`I could not connect. ${u}`, { isError: !0 });
    } finally {
      this.isSending = !1, this.setComposerBusy(!1), (d = this.shadow.querySelector("#gk-input")) == null || d.focus();
    }
  }
}
const M = "guidekit_active_tour", Y = "guidekit_visitor_id", X = "guidekit_session_id", _ = "guidekit_locale";
function kt() {
  if (typeof window > "u") return "vis_ssr";
  let o = localStorage.getItem(Y);
  return o || (o = "vis_" + Math.random().toString(36).substring(2, 10) + Date.now().toString(36), localStorage.setItem(Y, o)), o;
}
function yt() {
  if (!(typeof window > "u"))
    return sessionStorage.getItem(X) || void 0;
}
function At(o) {
  typeof window > "u" || sessionStorage.setItem(X, o);
}
function St(o = "en") {
  return typeof window > "u" ? o : localStorage.getItem(_) || o;
}
function Tt(o) {
  typeof window > "u" || localStorage.setItem(_, o);
}
function O() {
  if (typeof window > "u") return null;
  try {
    const o = sessionStorage.getItem(M);
    return o ? JSON.parse(o) : null;
  } catch {
    return null;
  }
}
function $(o) {
  if (!(typeof window > "u"))
    try {
      sessionStorage.setItem(M, JSON.stringify(o));
    } catch (i) {
      console.warn("[GuideKit] Failed to save active tour state:", i);
    }
}
function Z() {
  typeof window > "u" || sessionStorage.removeItem(M);
}
function Lt(o) {
  const i = O();
  return i ? (i.currentStepIndex = o, o >= i.tourPlan.steps.length && (i.status = "completed"), $(i), i) : null;
}
typeof customElements < "u" && !customElements.get("guidekit-widget") && customElements.define("guidekit-widget", xt);
class qt {
  constructor() {
    p(this, "config", { apiKey: "" });
    p(this, "apiClient");
    p(this, "telemetry");
    p(this, "driver");
    p(this, "widgetEl");
    p(this, "manifest", null);
    p(this, "visitorId", "vis_guest");
    p(this, "sessionId");
    p(this, "locale", "en");
    p(this, "isInitialized", !1);
    this.driver = new ot();
  }
  /**
   * Initialize SDK with explicit config or auto-discovered environment
   */
  async init(i) {
    var s;
    if (typeof window > "u") return;
    const t = this.discoverConfig(i);
    if (!t.apiKey) {
      console.warn(
        "[GuideKit] No API key provided or found. Set data-guidekit-key on the script tag or call GuideKit.init({ apiKey: '...' })"
      );
      return;
    }
    this.config = t, this.visitorId = kt(), this.sessionId = yt(), this.locale = t.locale || St("en"), this.apiClient = new it(
      this.config.apiKey,
      this.config.apiUrl,
      this.config.turnstileTokenProvider
    ), this.telemetry = new rt(this.apiClient, this.sessionId);
    const e = this.apiClient.getCachedManifest(), r = e ? JSON.stringify(e) : null;
    e && (this.manifest = e, this.mountWidget());
    try {
      const n = await this.apiClient.fetchManifest();
      n && (this.manifest = n);
    } catch (n) {
      console.warn("[GuideKit] Failed to load manifest:", n);
    } finally {
      if (!this.widgetEl)
        this.mountWidget();
      else if (this.manifest && JSON.stringify(this.manifest) !== r) {
        const n = (s = this.manifest.chat_settings) == null ? void 0 : s.widget;
        n && this.widgetEl.setOptions({
          ...n,
          ...this.config.widget || {}
        }), this.widgetEl.setManifest(this.manifest);
      }
    }
    this.bindRouteListeners(), this.isInitialized = !0;
    const a = O();
    a && a.status === "running" && this.resumeActiveTour(a);
  }
  /**
   * Auto-discover API key and settings from script tags or globals
   */
  discoverConfig(i) {
    var a;
    let t = (i == null ? void 0 : i.apiKey) || "", e = (i == null ? void 0 : i.apiUrl) || "", r = (i == null ? void 0 : i.locale) || "en";
    if (typeof document < "u") {
      const s = document.querySelector("script[data-guidekit-key]");
      if (s) {
        if (t = t || s.getAttribute("data-guidekit-key") || "", e = e || s.getAttribute("data-api-url") || "", !e && s.src)
          try {
            e = `${new URL(s.src, window.location.href).origin}/api/v1`;
          } catch {
          }
        r = s.getAttribute("data-locale") || r;
      }
    }
    if (typeof window < "u") {
      const s = window.GUIDEKIT_CONFIG;
      s && (t = t || s.apiKey, e = e || s.apiUrl || "", r = s.locale || r);
    }
    return e = e || "http://127.0.0.1:8000/api/v1", {
      apiKey: t,
      apiUrl: e,
      locale: r,
      debug: i == null ? void 0 : i.debug,
      widget: (i == null ? void 0 : i.widget) || (typeof window < "u" ? (a = window.GUIDEKIT_CONFIG) == null ? void 0 : a.widget : void 0),
      turnstileTokenProvider: i == null ? void 0 : i.turnstileTokenProvider
    };
  }
  mountWidget() {
    var e, r;
    if (typeof document > "u") return;
    let i = document.querySelector("guidekit-widget");
    i || (i = document.createElement("guidekit-widget"), document.body.appendChild(i));
    const t = {
      ...((r = (e = this.manifest) == null ? void 0 : e.chat_settings) == null ? void 0 : r.widget) || {},
      ...this.config.widget || {}
    };
    this.widgetEl = i, this.widgetEl.init(this.manifest, this.locale, {
      onSendMessage: (a) => this.sendMessage(a),
      onStartTour: (a) => this.startTour(a),
      onStopTour: () => this.endTour(),
      onLocaleChange: (a) => {
        this.locale = a, Tt(a);
      }
    }, t);
  }
  /** Update widget presentation without remounting the SDK. */
  configureWidget(i) {
    var t, e;
    this.config.widget = {
      ...this.config.widget,
      ...i,
      theme: {
        ...(t = this.config.widget) == null ? void 0 : t.theme,
        ...i.theme
      }
    }, (e = this.widgetEl) == null || e.setOptions(this.config.widget);
  }
  openWidget() {
    var i;
    (i = this.widgetEl) == null || i.open();
  }
  closeWidget() {
    var i;
    (i = this.widgetEl) == null || i.close();
  }
  bindRouteListeners() {
    if (typeof window > "u") return;
    const i = () => {
      const e = R();
      this.notifyRouteChange(e);
    };
    window.addEventListener("popstate", i), window.addEventListener("guidekit:route-change", i);
    const t = history.pushState;
    history.pushState = function(...e) {
      t.apply(this, e), i();
    };
  }
  /**
   * Start an interactive tour from a TourPlan
   */
  async startTour(i) {
    var e, r, a;
    if (!i || !i.steps || i.steps.length === 0) return;
    const t = {
      sessionId: this.sessionId,
      visitorId: this.visitorId,
      locale: this.locale,
      tourPlan: i,
      currentStepIndex: 0,
      status: "running"
    };
    $(t), (e = this.widgetEl) == null || e.setActiveTourProgress(i.target_feature_slug), (r = this.widgetEl) == null || r.close(), (a = this.telemetry) == null || a.trackTourEvent({
      event_type: "started"
    }), await this.executeCurrentTourStep(t);
  }
  async resumeActiveTour(i) {
    var t;
    (t = this.widgetEl) == null || t.setActiveTourProgress(i.tourPlan.target_feature_slug), await this.executeCurrentTourStep(i);
  }
  /**
   * Execute current step in active tour
   */
  async executeCurrentTourStep(i) {
    var d, c, u, h, f;
    const t = i.tourPlan.steps, e = i.currentStepIndex;
    if (e >= t.length) {
      this.completeTour(i);
      return;
    }
    const r = t[e], a = R(), s = r.route_pattern;
    if (!(s === "*" || s === a || a.startsWith(s))) {
      const g = document.querySelector(
        `[data-route="${s}"], a[href="${s}"], [data-route="${s.replace(/^\//, "")}"]`
      );
      if (g) {
        g.click(), setTimeout(() => {
          this.executeCurrentTourStep(i);
        }, 250);
        return;
      }
      (d = this.widgetEl) == null || d.open(), (c = this.widgetEl) == null || c.addAssistantMessage(
        `Step ${e + 1} requires visiting **${s}**. Please navigate there to continue the tour.`
      );
      return;
    }
    if (!this.apiClient || !this.telemetry) return;
    const l = await pt(r, this.apiClient, this.telemetry, this.locale);
    l.element ? (this.telemetry.trackTourEvent({
      step_id: r.step_id,
      event_type: "step_shown"
    }), (u = this.driver) == null || u.highlight(
      l.element,
      r,
      t.length,
      l.status,
      this.locale,
      {
        onNext: () => this.advanceStep(i, 1),
        onPrev: () => this.advanceStep(i, -1),
        onClose: () => this.endTour(i),
        onStepCompleted: () => {
          var g;
          (g = this.telemetry) == null || g.trackTourEvent({
            step_id: r.step_id,
            event_type: "step_completed"
          });
        }
      }
    )) : ((h = this.driver) == null || h.destroy(), (f = this.widgetEl) == null || f.showTier4FallbackCard(r, () => {
      this.advanceStep(i, 1);
    }));
  }
  advanceStep(i, t) {
    const e = i.currentStepIndex + t;
    if (!(e < 0))
      if (e >= i.tourPlan.steps.length)
        this.completeTour(i);
      else {
        const r = Lt(e);
        r && this.executeCurrentTourStep(r);
      }
  }
  completeTour(i) {
    var t, e, r, a;
    (t = this.driver) == null || t.destroy(), Z(), (e = this.widgetEl) == null || e.setActiveTourProgress(null), (r = this.widgetEl) == null || r.addAssistantMessage(
      `🎉 Tour completed! You've successfully finished '${i.tourPlan.target_feature_slug}'.`
    ), (a = this.telemetry) == null || a.trackTourEvent({
      event_type: "completed"
    });
  }
  endTour(i) {
    var t, e, r;
    (t = this.driver) == null || t.destroy(), Z(), (e = this.widgetEl) == null || e.setActiveTourProgress(null), (r = this.telemetry) == null || r.trackTourEvent({
      event_type: "exited"
    });
  }
  /**
   * Send user message to runtime chat router
   */
  async sendMessage(i) {
    var a, s;
    if (!this.apiClient) return;
    const t = R(), e = dt((a = this.manifest) == null ? void 0 : a.auth_detection_config), r = await this.apiClient.chat({
      visitorId: this.visitorId,
      sessionId: this.sessionId,
      message: i,
      locale: this.locale,
      currentPath: t,
      authState: e
    });
    return r.session_id && (this.sessionId = r.session_id, At(r.session_id), (s = this.telemetry) == null || s.setSessionId(r.session_id)), r;
  }
  /**
   * Notify SDK that route has changed
   */
  notifyRouteChange(i) {
    const t = O();
    t && t.status === "running" && this.executeCurrentTourStep(t);
  }
  getManifest() {
    return this.manifest;
  }
  getTourState() {
    return O();
  }
}
const I = new qt();
typeof window < "u" && (window.GuideKit = I, document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", () => {
  I.init();
}) : I.init());
export {
  I as GuideKit,
  qt as GuideKitSDK,
  I as default
};
