/* Shared runtime: i18n, chrome, AI settings, storage, tiny markdown renderer. */
(function () {
  const LS_LANG = "prmthplan.lang";
  const LS_AI = "prmthplan.ai";
  const LS_RESULTS = "prmthplan.results";
  const LS_THEME = "prmthplan.theme";
  const MOON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>';
  const SUN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';

  function getLang() { return localStorage.getItem(LS_LANG) || "id"; }
  function setLang(lang) {
    localStorage.setItem(LS_LANG, lang);
    applyI18n();
    window.dispatchEvent(new CustomEvent("i18n:change", { detail: { lang } }));
  }
  function tr(key) {
    const entry = window.I18N[key];
    if (!entry) return key;
    const lang = getLang();
    return entry[lang] || entry.id;
  }
  function applyI18n() {
    document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = tr(el.dataset.i18n); });
    document.querySelectorAll("[data-i18n-ph]").forEach(el => { el.placeholder = tr(el.dataset.i18nPh); });
    document.querySelectorAll("[data-i18n-title]").forEach(el => { el.title = tr(el.dataset.i18nTitle); });
    document.documentElement.lang = getLang() === "id" ? "id" : "en";
    const btn = document.getElementById("lang-btn");
    if (btn) btn.textContent = getLang() === "id" ? "EN" : "ID";
  }

  const LINKS = [
    ["explore.html", "nav.explore"], ["andalai.html", "chat.title"], ["templates.html", "nav.templates"],
    ["showcase.html", "nav.showcase"], ["galeri.html", "nav.gallery"],
    ["tools.html", "nav.tools"]
  ];
  function renderHeader() {
    const host = document.getElementById("site-header");
    if (!host) return;
    const here = location.pathname.split("/").pop() || "index.html";
    host.innerHTML = `<div class="container">
      <a class="brand" href="index.html" aria-label="PRMTH Plan — home">
        <span class="brand-mark" aria-hidden="true">P</span>
        <span>prmthplan<small data-i18n="footer.by">PRMTH</small></span>
      </a>
      <button class="menu-btn" id="menu-btn" aria-label="${tr("header.menu")}" aria-expanded="false">☰</button>
      <nav class="nav" id="main-nav" aria-label="Main navigation">
        <a href="index.html" class="${here === "index.html" ? "active" : ""}" data-i18n="nav.home">Beranda</a>
        ${LINKS.map(([href, key]) => `<a href="${href}" class="${here === href ? "active" : ""}" data-i18n="${key}">${tr(key)}</a>`).join("")}
      </nav>
      <div class="header-actions">
        <button class="lang-btn" id="lang-btn" data-i18n-title="header.settings" title="Pengaturan AI" aria-label="Change language">EN</button>
        <button class="lang-btn" id="theme-btn" aria-label="Toggle dark mode" title="Toggle dark mode">${MOON}</button>
        <button class="icon-btn" id="settings-btn" aria-label="${tr("header.settings")}" title="${tr("header.settings")}">⚙</button>
      </div>
    </div>`;
    document.getElementById("menu-btn").addEventListener("click", () => {
      document.getElementById("main-nav").classList.toggle("open");
    });
  }
  function renderFooter() {
    const host = document.getElementById("site-footer");
    if (!host) return;
    host.innerHTML = `<div class="container">
      <div class="foot-links">
        ${LINKS.map(([href, key]) => `<a href="${href}" data-i18n="${key}">${tr(key)}</a>`).join("")}
      </div>
      <div class="foot">
        <span data-i18n="footer.product">Product by</span>
        <span class="avatar">P</span>
        <a href="https://github.com/" target="_blank" rel="noopener noreferrer" data-i18n="footer.by">PRMTH</a>
        <span>·</span>
        <a href="https://discord.com/invite/K66VSJnVTH" target="_blank" rel="noopener noreferrer">Discord</a>
      </div>
    </div>`;
  }

  let localAi = null;
  async function loadLocalAi() {
    try {
      const r = await fetch("config.local.json", { cache: "no-store" });
      if (r.ok) localAi = await r.json();
    } catch (e) { /* file tidak ada saat di-deploy → pakai pengaturan browser */ }
  }
  function applyTheme() {
    const saved = localStorage.getItem(LS_THEME);
    const dark = saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.classList.toggle("dark", dark);
    const btn = document.getElementById("theme-btn");
    if (btn) { btn.innerHTML = dark ? SUN : MOON; btn.setAttribute("aria-label", dark ? "Light mode" : "Dark mode"); btn.title = dark ? "Light mode" : "Dark mode"; }
  }
  function toggleTheme() {
    const isDark = document.documentElement.classList.contains("dark");
    localStorage.setItem(LS_THEME, isDark ? "light" : "dark");
    applyTheme();
  }
  function getAi() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(LS_AI) || "{}"); } catch (e) {}
    const cfg = Object.assign(
      { provider:"agnes", base:"https://api.agnes-ai.com/api/v1", key:"", model:"agnes-3.0-flash" },
      localAi || {}, saved
    );
    if (!saved.provider && !(localAi && localAi.provider)) {
      if (/20128/.test(cfg.base)) cfg.provider = "9router";
      else if (/agnes/.test(cfg.base)) cfg.provider = "agnes";
      else cfg.provider = "custom";
    }
    return cfg;
  }
  function saveAi(cfg) { localStorage.setItem(LS_AI, JSON.stringify(cfg)); }

  function openSettings() {
    const cfg = getAi();
    let dlg = document.getElementById("settings-dialog");
    if (!dlg) {
      dlg = document.createElement("dialog");
      dlg.id = "settings-dialog";
      dlg.innerHTML = `<div class="dialog-head"><h2 data-i18n="settings.title">Pengaturan 9Router</h2><button class="icon-btn" data-close aria-label="Close">×</button></div>
        <div class="dialog-body">
          <p class="hint" data-i18n="settings.hint">Default lokal: http://localhost:20128/v1</p>
          <div class="field"><label data-i18n="settings.provider">Provider</label>
            <select id="ai-provider">
              <option value="9router" data-i18n="settings.p.9router">9Router (lokal)</option>
              <option value="agnes" data-i18n="settings.p.agnes">Agnes AI</option>
              <option value="custom" data-i18n="settings.p.custom">Custom (OpenAI-compatible)</option>
            </select>
          </div>
          <div class="field"><label data-i18n="settings.base">Base URL</label><input id="ai-base" /></div>
          <div class="field"><label data-i18n="settings.key">API key</label><input id="ai-key" type="password" autocomplete="off" /></div>
          <div class="field"><label data-i18n="settings.model">Model</label><input id="ai-model" /></div>
          <p class="hint" data-i18n="settings.cors">Kalau browser menolak CORS, pakai proxy/tunnel atau jalankan lokal.</p>
          <p class="hint" id="ai-test-result" style="margin-top:10px"></p>
          <div class="field"><label data-i18n="settings.sync">Sync codebase</label><textarea id="ai-context" placeholder="Paste kode / PRD…"></textarea><p class="hint" data-i18n="settings.sync.hint">Tempel kode/PRD…</p></div>
        </div>
        <div class="dialog-foot"><button class="btn" id="ai-test" data-i18n="settings.test">Test koneksi</button><button class="btn" data-close data-i18n="common.cancel">Batal</button><button class="btn btn-primary" id="ai-save" data-i18n="settings.save">Simpan</button></div>`;
      document.body.appendChild(dlg);
      dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
      dlg.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => dlg.close()));
      const presets = {
        "9router": { base:"http://localhost:20128/v1", model:"prmth_pro" },
        "agnes":   { base:"https://api.agnes-ai.com/api/v1", model:"agnes-3.0-flash" }
      };
      dlg.querySelector("#ai-provider").addEventListener("change", e => {
        const p = presets[e.target.value];
        if (p) { dlg.querySelector("#ai-base").value = p.base; dlg.querySelector("#ai-model").value = p.model; }
      });
      dlg.querySelector("#ai-test").addEventListener("click", async () => {
        const out = dlg.querySelector("#ai-test-result");
        const base = dlg.querySelector("#ai-base").value.trim().replace(/\/$/, "");
        const key = dlg.querySelector("#ai-key").value.trim();
        out.textContent = tr("common.loading");
        try {
          const model = dlg.querySelector("#ai-model").value.trim();
          const r = await fetch(base + "/chat/completions", {
            method:"POST",
            headers:Object.assign({ "Content-Type":"application/json" }, key ? { Authorization:"Bearer " + key } : {}),
            body:JSON.stringify({ model, messages:[{ role:"user", content:"Balas persis: OK" }], stream:false })
          });
          const text = await r.text();
          if (!r.ok) throw new Error("HTTP " + r.status + " " + text.slice(0, 200));
          const d = JSON.parse(text);
          out.textContent = tr("settings.test.ok") + " " + String(d.choices?.[0]?.message?.content || "").slice(0, 60);
        } catch (e) { out.textContent = tr("settings.test.fail") + " " + e.message; }
      });
      dlg.querySelector("#ai-save").addEventListener("click", () => {
        saveAi({ provider:dlg.querySelector("#ai-provider").value, base:dlg.querySelector("#ai-base").value.trim().replace(/\/$/,""), key:dlg.querySelector("#ai-key").value.trim(), model:dlg.querySelector("#ai-model").value.trim() });
        localStorage.setItem("prmthplan.context", dlg.querySelector("#ai-context").value);
        dlg.close(); toast(tr("common.copied"));
      });
    }
    dlg.querySelector("#ai-provider").value = ["9router","agnes","custom"].includes(cfg.provider) ? cfg.provider : "custom";
    dlg.querySelector("#ai-base").value = cfg.base;
    dlg.querySelector("#ai-key").value = cfg.key;
    dlg.querySelector("#ai-model").value = cfg.model;
    dlg.querySelector("#ai-context").value = localStorage.getItem("prmthplan.context") || "";
    applyI18n(); dlg.showModal();
  }

  function toast(msg) {
    document.querySelectorAll(".toast").forEach(t => t.remove());
    const el = document.createElement("div");
    el.className = "toast"; el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  function getResults() {
    try { return JSON.parse(localStorage.getItem(LS_RESULTS) || "[]"); } catch { return []; }
  }
  function saveResult(item) {
    const all = getResults();
    const idx = all.findIndex(r => r.id === item.id);
    if (idx >= 0) all[idx] = item; else all.unshift(item);
    localStorage.setItem(LS_RESULTS, JSON.stringify(all.slice(0, 50)));
  }
  function findResult(id) {
    if (window.EXAMPLE_RESULT && id === window.EXAMPLE_RESULT.id) return window.EXAMPLE_RESULT;
    if (window.EXAMPLE_DESIGN && id === window.EXAMPLE_DESIGN.id) return window.EXAMPLE_DESIGN;
    return getResults().find(r => r.id === id) || null;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  }
  function inline(s) {
    return escapeHtml(s)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|\s)\*([^*]+)\*/g, "$1<em>$2</em>");
  }
  function markdown(src) {
    if (!src) return "";
    const lines = String(src).replace(/\r/g, "").split("\n");
    let out = "", i = 0, inUl = false, inOl = false, inCode = false, codeLang = "";
    const closeLists = () => { if (inUl) { out += "</ul>"; inUl = false; } if (inOl) { out += "</ol>"; inOl = false; } };
    while (i < lines.length) {
      const line = lines[i];
      if (line.startsWith("```")) {
        if (inCode) { out += "</code></pre>"; inCode = false; i++; continue; }
        closeLists(); codeLang = line.slice(3).trim(); inCode = true;
        out += `<pre><code class="lang-${escapeHtml(codeLang)}">`; i++; continue;
      }
      if (inCode) { out += escapeHtml(line) + "\n"; i++; continue; }
      const h = line.match(/^(#{1,4})\s+(.*)$/);
      if (h) { closeLists(); const n = h[1].length; out += `<h${n}>${inline(h[2])}</h${n}>`; i++; continue; }
      if (/^---+$/.test(line.trim())) { closeLists(); out += "<hr>"; i++; continue; }
      const ul = line.match(/^\s*[-*+]\s+(.*)$/);
      if (ul) { if (inOl) { out += "</ol>"; inOl = false; } if (!inUl) { out += "<ul>"; inUl = true; } out += `<li>${inline(ul[1])}</li>`; i++; continue; }
      const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
      if (ol) { if (inUl) { out += "</ul>"; inUl = false; } if (!inOl) { out += "<ol>"; inOl = true; } out += `<li>${inline(ol[1])}</li>`; i++; continue; }
      if (line.trim() === "") { closeLists(); i++; continue; }
      closeLists();
      out += `<p>${inline(line)}</p>`; i++;
    }
    closeLists(); if (inCode) out += "</code></pre>";
    return out;
  }

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch {
      const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta);
      ta.select(); const ok = document.execCommand("copy"); ta.remove(); return ok;
    }
  }

  function loadAnalytics() {
    const cfg = window.ANALYTICS || {};
    try {
      if (cfg.ga4) {
        const s = document.createElement("script"); s.async = 1; s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(cfg.ga4); document.head.appendChild(s);
        window.dataLayer = window.dataLayer || []; window.gtag = function () { window.dataLayer.push(arguments); };
        window.gtag("js", new Date()); window.gtag("config", cfg.ga4);
      }
      if (cfg.clarity) {
        (function (c, l, a, r, i, t, y) { c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); }; t = l.createElement(r); t.async = 1; t.src = "https://www.clarity.ms/tag/" + i; y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y); })(window, document, "clarity", "script", cfg.clarity);
      }
      if (cfg.datafast) {
        const s = document.createElement("script"); s.defer = 1; s.src = "https://datafa.st/js/script.js";
        s.setAttribute("data-website-id", cfg.datafast); s.setAttribute("data-domain", location.hostname); document.head.appendChild(s);
      }
    } catch (e) { /* analytics must never break the page */ }
  }

  window.App = { getLang, setLang, tr, applyI18n, renderHeader, renderFooter, getAi, saveAi, openSettings, toast, getResults, saveResult, findResult, markdown, copyText, loadAnalytics };
  document.addEventListener("DOMContentLoaded", () => {
    loadLocalAi();
    renderHeader(); renderFooter(); applyI18n(); applyTheme(); loadAnalytics();
    const langBtn = document.getElementById("lang-btn");
    if (langBtn) langBtn.addEventListener("click", () => setLang(getLang() === "id" ? "en" : "id"));
    const settingsBtn = document.getElementById("settings-btn");
    if (settingsBtn) settingsBtn.addEventListener("click", openSettings);
    const themeBtn = document.getElementById("theme-btn");
    if (themeBtn) themeBtn.addEventListener("click", toggleTheme);
  });
})();
