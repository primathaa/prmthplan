/* Incerai: multi-model chat workspace for PRMTH Plan. */
(function () {
  const LS_CHATS = "prmthplan.chats";
  const LS_PICK = "prmthplan.chatModels";
  const DEFAULTS = ["prmth_pro", "prmth_plus", "prmth_ultra"];
  const AGNES_DEFAULTS = ["agnes-3.0-flash", "agnes-2.5-pro", "agnes-2.5-flash"];
  const SKILLS = [
    ["", "chat.skill.none"], ["summary", "chat.skill.summary"], ["translate", "chat.skill.translate"],
    ["prd", "chat.skill.prd"], ["debug", "chat.skill.debug"], ["code", "chat.skill.code"]
  ];
  const SYSTEM = {
    summary: "Ringkas teks berikut dengan jelas dan padat. Gunakan poin-poin penting. Jawab dalam bahasa yang sama dengan input.",
    translate: "Terjemahkan teks user ke Bahasa Inggris yang natural. Berikan hanya terjemahannya.",
    prd: "Buat PRD ringkas: Ringkasan, Fitur Utama, Tech Stack, Task untuk Coding Agent. Gunakan Markdown.",
    debug: "Bantu debug kode/user. Jelaskan masalah, berikan perbaikan, dan kode yang sudah diperbaiki. Gunakan Markdown.",
    code: "Tulis kode yang diminta, lengkap dan siap pakai. Gunakan Markdown dengan blok kode."
  };
  const ICON_CHAT = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9 9 0 0 1-4-.9L3 21l1.9-5a8.4 8.4 0 0 1-.9-4 8.4 8.4 0 0 1 8.4-9h.5a8.4 8.4 0 0 1 8.1 8.5Z"/></svg>';
  const ICON_COPY = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/></svg>';
  const ICON_RETRY = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2 6"/><path d="M20 4v7h-7"/></svg>';

  const $ = s => document.querySelector(s);
  let chats = [], current = null, models = [], picked = [], modelsLoading = false, modelsError = "";
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  const uid = () => (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, "").slice(0, 12) : String(Date.now()));
  const defaultModels = () => App.getAi().provider === "agnes" ? AGNES_DEFAULTS : DEFAULTS;

  function load() {
    try { chats = JSON.parse(localStorage.getItem(LS_CHATS) || "[]"); } catch { chats = []; }
    try { picked = JSON.parse(localStorage.getItem(LS_PICK) || "null") || []; } catch { picked = []; }
    const id = new URLSearchParams(location.search).get("c");
    current = chats.find(c => c.id === id) || chats[0] || null;
  }
  function save() { localStorage.setItem(LS_CHATS, JSON.stringify(chats.slice(0, 40))); }
  function savePick() { localStorage.setItem(LS_PICK, JSON.stringify(picked)); }
  function activeModels() {
    if (!picked.length) picked = defaultModels().filter(m => !models.length || models.includes(m));
    return picked.slice(0, 3);
  }
  function syncEmpty() {
    document.body.classList.toggle("is-empty", !current || !current.messages.length);
  }

  function renderSidebar() {
    const host = $("#chat-history");
    if (!host) return;
    const groups = {};
    chats.forEach(c => {
      const day = new Date(c.createdAt).toLocaleDateString(App.getLang() === "id" ? "id-ID" : "en-US", { weekday:"long", day:"numeric", month:"short" });
      (groups[day] ||= []).push(c);
    });
    host.innerHTML = Object.keys(groups).length
      ? Object.entries(groups).map(([day, list]) => `<div class="chat-group"><span class="chat-side-label">${esc(day)}</span>${list.map(c =>
          `<div class="chat-item ${c.id === current?.id ? "active" : ""}" data-chat="${c.id}" role="button" tabindex="0">
             <span class="chat-item-icon">${ICON_CHAT}</span><span class="grow">${esc(c.title)}</span><button class="del" data-del="${c.id}" aria-label="${App.tr("chat.clear")}">×</button>
           </div>`).join("")}</div>`).join("")
      : `<p class="meta" style="padding:6px 10px" data-i18n="chat.noHistory">Belum ada riwayat chat.</p>`;
    host.querySelectorAll("[data-chat]").forEach(el => el.addEventListener("click", e => {
      if (e.target.closest("[data-del]")) return;
      openChat(el.dataset.chat);
    }));
    host.querySelectorAll("[data-chat]").forEach(el => el.addEventListener("keydown", e => {
      if ((e.key === "Enter" || e.key === " ") && !e.target.closest("[data-del]")) { e.preventDefault(); openChat(el.dataset.chat); }
    }));
    host.querySelectorAll("[data-del]").forEach(b => b.addEventListener("click", e => {
      e.stopPropagation(); chats = chats.filter(c => c.id !== b.dataset.del);
      if (current?.id === b.dataset.del) current = chats[0] || null;
      save(); renderSidebar(); renderMessages(); syncEmpty();
    }));
    App.applyI18n();
  }
  function openChat(id) {
    current = chats.find(c => c.id === id) || null;
    history.replaceState({}, "", location.pathname + (current ? "?c=" + current.id : ""));
    $("#chat-sidebar")?.classList.remove("open");
    renderSidebar(); renderMessages(); syncEmpty();
  }
  function newChat() {
    current = { id:uid(), title:App.tr("chat.new"), createdAt:new Date().toISOString(), messages:[] };
    chats.unshift(current); save();
    history.replaceState({}, "", location.pathname + "?c=" + current.id);
    $("#chat-sidebar")?.classList.remove("open");
    renderSidebar(); renderMessages(); syncEmpty(); $("#chat-input")?.focus();
  }

  function renderMessages() {
    const host = $("#chat-scroll");
    if (!host) return;
    if (!current || !current.messages.length) {
      host.innerHTML = `<div class="chat-welcome">
        <img class="welcome-mark" src="assets/images/incerai-logo.png" alt="" aria-hidden="true">
        <h1 data-i18n="chat.welcome">Mau ngobrol dengan model apa hari ini?</h1>
        <p data-i18n="chat.welcome.sub">Pilih model di atas, lalu kirim pertanyaan. Jawaban tiap model tampil berdampingan.</p>
        <div class="chat-examples">
          ${["chat.example.a","chat.example.b","chat.example.c"].map(k=>`<button class="chip" data-ask="${k}" data-i18n="${k}">${App.tr(k)}</button>`).join("")}
        </div></div>`;
      host.querySelectorAll("[data-ask]").forEach(b => b.addEventListener("click", () => {
        $("#chat-input").value = App.tr(b.dataset.ask); $("#chat-input").dispatchEvent(new Event("input")); $("#chat-input").focus();
      }));
      App.applyI18n(); syncEmpty(); return;
    }
    let html = "";
    current.messages.forEach((m, mi) => {
      if (m.role === "user") html += `<div class="chat-msg"><div class="chat-user"><div class="bubble">${esc(m.content)}</div><div class="who">${esc(App.tr("chat.you")).slice(0,1)}</div></div></div>`;
      if (m.role === "answers") {
        html += `<div class="chat-msg"><div class="chat-answers" style="--cols:${Math.min(m.items.length,3)}">${m.items.map((a, ai) =>
          `<article class="answer-card" data-model="${esc(a.model)}">
             <div class="answer-head">
               <span class="name">${esc(a.model)}</span>
               ${a.pending ? `<span class="spin"><span class="spinner"></span>${esc(App.tr("chat.think"))}</span>`
                 : `<span class="status ${a.error ? "is-error" : "is-ok"}">${a.error ? esc(App.tr("chat.failed")) : esc(App.tr("chat.done"))}</span>`}
               ${!a.pending && !a.error ? `<button class="icon-btn tiny" data-copy="${mi}:${ai}" title="${App.tr("chat.copy")}" aria-label="${App.tr("chat.copy")}">${ICON_COPY}</button>` : ""}
               ${!a.pending && a.error ? `<button class="icon-btn tiny" data-retry="${mi}:${ai}" title="${App.tr("chat.retry")}" aria-label="${App.tr("chat.retry")}">${ICON_RETRY}</button>` : ""}
             </div>
             <div class="answer-body">${a.pending ? `<div class="skeleton" style="height:80px"></div>`
               : a.error ? `<p class="answer-err">${esc(a.error)}</p>` : App.markdown(a.content)}</div>
           </article>`).join("")}</div></div>`;
      }
    });
    host.innerHTML = html;
    host.querySelectorAll("[data-copy]").forEach(b => b.addEventListener("click", async () => {
      const [mi, ai] = b.dataset.copy.split(":").map(Number);
      const text = current.messages[mi]?.items?.[ai]?.content || "";
      App.toast((await App.copyText(text)) ? App.tr("common.copied") : App.tr("chat.copyFail"));
    }));
    host.querySelectorAll("[data-retry]").forEach(b => b.addEventListener("click", () => retry(b.dataset.retry)));
    host.scrollTop = host.scrollHeight;
    syncEmpty();
  }

  function renderModelBar() {
    const host = $("#model-bar");
    if (!host) return;
    if (modelsLoading) { host.innerHTML = `<span class="meta">${esc(App.tr("chat.loadingModels"))}</span>`; return; }
    if (modelsError) { host.innerHTML = `<span class="meta error-text">${esc(modelsError)}</span>`; return; }
    host.innerHTML = activeModels().map(m => `<span class="chip">${esc(m)}</span>`).join("");
  }
  function renderTopModels() {
    const host = $("#top-models");
    if (host) host.textContent = activeModels().join(" · ");
  }

  async function loadModels() {
    modelsLoading = true; modelsError = ""; renderModelBar();
    const cfg = App.getAi();
    try {
      const r = await fetch(cfg.base.replace(/\/$/, "") + "/models", { headers: cfg.key ? { Authorization:"Bearer " + cfg.key } : {} });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const d = await r.json();
      models = (d.data || []).map(m => m.id).filter(Boolean);
      if (!models.length) modelsError = App.tr("chat.noModels");
    } catch (e) {
      models = [];
      modelsError = /fetch/i.test(e.message) ? App.tr("chat.modelsFetchFail") : App.tr("chat.noModels");
    }
    modelsLoading = false;
    if (!picked.length) picked = defaultModels().filter(m => !models.length || models.includes(m));
    renderModelBar(); renderTopModels();
  }

  function buildHistory(model) {
    const out = [];
    current.messages.slice(-10).forEach(m => {
      if (m.role === "user") out.push({ role:"user", content:m.content });
      if (m.role === "answers") {
        const a = m.items.find(i => i.model === model && !i.error && i.content);
        if (a) out.push({ role:"assistant", content:a.content });
      }
    });
    return out;
  }
  function friendlyError(e, status) {
    const raw = e?.message || String(e);
    if (/401|login expired/i.test(raw) || status === 401) return App.tr("chat.err401");
    if (/403/i.test(raw) || status === 403) return App.tr("chat.err403");
    if (/fetch/i.test(raw)) return App.tr("chat.errFetch");
    if (/empty/i.test(raw)) return App.tr("chat.errEmpty");
    return raw.slice(0, 160);
  }
  async function askModel(model, messages, skill) {
    const cfg = App.getAi();
    const sys = SYSTEM[skill] || "Jawab dengan jelas, ringkas, dan berguna. Gunakan Markdown bila sesuai.";
    const res = await fetch(cfg.base.replace(/\/$/, "") + "/chat/completions", {
      method:"POST",
      headers:Object.assign({ "Content-Type":"application/json" }, cfg.key ? { Authorization:"Bearer " + cfg.key } : {}),
      body:JSON.stringify({ model, messages:[{ role:"system", content:sys }, ...messages], temperature:0.4, stream:false })
    });
    if (!res.ok) {
      const body = (await res.text()).slice(0, 200);
      throw new Error(friendlyError({ message: "HTTP " + res.status + " " + body }, res.status));
    }
    const d = await res.json();
    let c = d.choices?.[0]?.message?.content || "";
    if (Array.isArray(c)) c = c.map(p => typeof p === "string" ? p : (p.text || "")).join("\n");
    if (!c.trim()) throw new Error(App.tr("chat.errEmpty"));
    return c;
  }
  async function send() {
    const input = $("#chat-input");
    const text = input.value.trim();
    if (!text || !activeModels().length) return;
    input.value = ""; resize(input);
    if (!current) newChat();
    if (current.messages.length === 0) current.title = text.slice(0, 42);
    current.messages.push({ role:"user", content:text });
    const modelsNow = activeModels();
    const group = { role:"answers", items:modelsNow.map(m => ({ model:m, prompt:text, skill:$("#skill-select").value, pending:true, content:"", error:"" })) };
    current.messages.push(group); save(); renderSidebar(); renderMessages();
    await Promise.all(group.items.map(async item => {
      try { item.content = await askModel(item.model, buildHistory(item.model), item.skill); }
      catch (e) { item.error = friendlyError(e); }
      item.pending = false;
      save(); renderMessages();
    }));
  }
  async function retry(key) {
    const [mi, ai] = key.split(":").map(Number);
    const group = current?.messages?.[mi];
    const item = group?.items?.[ai];
    if (!item) return;
    item.pending = true; item.error = ""; renderMessages();
    try { item.content = await askModel(item.model, buildHistory(item.model), item.skill); }
    catch (e) { item.error = friendlyError(e); }
    item.pending = false; save(); renderMessages();
  }
  function resize(el) { el.style.height = "auto"; el.style.height = Math.min(el.scrollHeight, 160) + "px"; }

  document.addEventListener("DOMContentLoaded", () => {
    if (!$("#chat-scroll")) return;
    load(); renderSidebar(); renderMessages(); loadModels();
    $("#new-chat").addEventListener("click", newChat);
    $("#providers-btn").addEventListener("click", () => App.openProviders());
    $("#chat-side-toggle").addEventListener("click", () => $("#chat-sidebar").classList.toggle("open"));
    $("#skill-select").innerHTML = SKILLS.map(([v,k]) => `<option value="${v}" data-i18n="${k}">${App.tr(k)}</option>`).join("");
    App.applyI18n();
    const input = $("#chat-input");
    input.addEventListener("input", () => resize(input));
    input.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } });
    $("#chat-send").addEventListener("click", send);
    $("#clear-all").addEventListener("click", () => {
      if (confirm(App.tr("chat.deleteAll"))) {
        chats = []; current = null; save();
        history.replaceState({}, "", location.pathname);
        renderSidebar(); renderMessages(); syncEmpty();
      }
    });
    window.addEventListener("i18n:change", () => {
      renderSidebar(); renderMessages(); loadModels();
      $("#skill-select").querySelectorAll("[data-i18n]").forEach(el => el.textContent = App.tr(el.dataset.i18n));
    });
    window.addEventListener("providers:saved", () => { picked = []; savePick(); loadModels(); });
  });
})();
