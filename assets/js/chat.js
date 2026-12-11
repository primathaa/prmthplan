/* AndalAI clone: multi-model chat with side-by-side answers via 9Router. */
(function () {
  const LS_CHATS = "prmthplan.chats";
  const LS_PICK = "prmthplan.chatModels";
  const DEFAULTS = ["prmth_pro", "prmth_plus", "prmth_ultra"];
  const AGNES_DEFAULTS = ["agnes-3.0-flash", "agnes-2.5-pro", "agnes-2.5-flash"];
  const defaultModels = () => App.getAi().provider === "agnes" ? AGNES_DEFAULTS : DEFAULTS;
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
  const $ = s => document.querySelector(s);
  let chats = [], current = null, models = [], picked = [], modelsLoading = false;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  const uid = () => (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, "").slice(0, 12) : String(Date.now()));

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
             <span>💬</span><span class="grow">${esc(c.title)}</span><button class="del" data-del="${c.id}" aria-label="${App.tr("chat.clear")}">×</button>
           </div>`).join("")}</div>`).join("")
      : `<p class="meta" style="padding:6px 10px" data-i18n="chat.noHistory">Belum ada riwayat chat.</p>`;
    host.querySelectorAll("[data-chat]").forEach(el => el.addEventListener("click", e => {
      if (e.target.closest("[data-del]")) return;
      openChat(el.dataset.chat);
    }));
    host.querySelectorAll("[data-del]").forEach(b => b.addEventListener("click", e => {
      e.stopPropagation(); chats = chats.filter(c => c.id !== b.dataset.del);
      if (current?.id === b.dataset.del) current = chats[0] || null;
      save(); renderSidebar(); renderMessages();
    }));
    App.applyI18n();
  }
  function openChat(id) {
    current = chats.find(c => c.id === id) || null;
    history.replaceState({}, "", location.pathname + (current ? "?c=" + current.id : ""));
    $("#chat-sidebar")?.classList.remove("open");
    renderSidebar(); renderMessages();
  }
  function newChat() {
    current = { id:uid(), title:App.tr("chat.new"), createdAt:new Date().toISOString(), messages:[] };
    chats.unshift(current); save();
    history.replaceState({}, "", location.pathname + "?c=" + current.id);
    $("#chat-sidebar")?.classList.remove("open");
    renderSidebar(); renderMessages(); $("#chat-input")?.focus();
  }

  function renderMessages() {
    const host = $("#chat-scroll");
    if (!host) return;
    if (!current || !current.messages.length) {
      host.innerHTML = `<div class="chat-welcome">
        <h1 data-i18n="chat.welcome">Mau ngobrol dengan model apa hari ini?</h1>
        <p data-i18n="chat.welcome.sub">Pilih model di atas, lalu kirim pertanyaan. Jawaban tiap model tampil berdampingan.</p>
        <div class="chat-examples">
          ${["chat.example.a","chat.example.b","chat.example.c"].map(k=>`<button class="chip" data-ask="${k}" data-i18n="${k}">${App.tr(k)}</button>`).join("")}
        </div></div>`;
      host.querySelectorAll("[data-ask]").forEach(b => b.addEventListener("click", () => {
        $("#chat-input").value = App.tr(b.dataset.ask); $("#chat-input").dispatchEvent(new Event("input")); $("#chat-input").focus();
      }));
      App.applyI18n(); return;
    }
    let html = "";
    current.messages.forEach(m => {
      if (m.role === "user") html += `<div class="chat-msg"><div class="chat-user"><div class="bubble">${esc(m.content)}</div><div class="who">${esc(App.tr("chat.you")).slice(0,1)}</div></div></div>`;
      if (m.role === "answers") {
        html += `<div class="chat-msg"><div class="chat-answers" style="--cols:${Math.min(m.items.length,3)}">${m.items.map(a =>
          `<article class="answer-card"><div class="answer-head"><span class="name">${esc(a.model)}</span>
             ${a.pending ? `<span class="spin"><span class="spinner"></span>${esc(App.tr("chat.think"))}</span>` : `<span class="status">${a.error ? "error" : "ok"}</span>`}
             ${!a.pending && !a.error ? `<button class="icon-btn copy" data-copy="${esc(a.model)}" title="${App.tr("chat.copy")}" style="min-width:32px;min-height:32px">⧉</button>` : ""}
           </div><div class="answer-body">${a.pending ? `<div class="skeleton" style="height:80px"></div>` : a.error ? `<p class="answer-err">${esc(App.tr("chat.error"))} ${esc(a.error)}</p>` : App.markdown(a.content)}</div></article>`).join("")}</div></div>`;
      }
    });
    host.innerHTML = html;
    host.querySelectorAll("[data-copy]").forEach(b => b.addEventListener("click", async () => {
      const card = b.closest(".answer-card");
      const text = card.querySelector(".answer-body").innerText;
      App.toast((await App.copyText(text)) ? App.tr("common.copied") : "Copy failed");
    }));
    host.scrollTop = host.scrollHeight;
  }

  function renderModelBar() {
    const host = $("#model-bar");
    if (!host) return;
    host.innerHTML = modelsLoading ? `<span class="meta">${esc(App.tr("chat.loadingModels"))}</span>` : activeModels().map(m =>
      `<span class="chip">${esc(m)}</span>`).join("");
  }
  function renderTopModels() {
    const host = $("#top-models");
    if (host) host.textContent = activeModels().join(" · ");
  }

  async function loadModels() {
    modelsLoading = true; renderModelBar();
    const cfg = App.getAi();
    try {
      const r = await fetch(cfg.base.replace(/\/$/, "") + "/models", { headers: cfg.key ? { Authorization:"Bearer " + cfg.key } : {} });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const d = await r.json();
      models = (d.data || []).map(m => m.id).filter(Boolean);
    } catch { models = []; }
    modelsLoading = false;
    if (!picked.length) picked = defaultModels().filter(m => !models.length || models.includes(m));
    renderModelBar(); renderTopModels();
  }

  function openModelPicker() {
    let dlg = $("#model-dialog");
    if (!dlg) {
      dlg = document.createElement("dialog"); dlg.id = "model-dialog";
      dlg.innerHTML = `<div class="dialog-head"><h2 data-i18n="chat.modelPick">Pilih model</h2><button class="icon-btn" data-close aria-label="Close">×</button></div>
        <div class="dialog-body"><p class="hint" data-i18n="chat.modelHint">Pilih 1–3 model untuk dibandingkan.</p><div class="model-list" id="model-list"></div></div>
        <div class="dialog-foot"><button class="btn" data-close data-i18n="common.cancel">Batal</button><button class="btn btn-primary" id="model-save" data-i18n="settings.save">Simpan</button></div>`;
      document.body.appendChild(dlg);
      dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
      dlg.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => dlg.close()));
      dlg.querySelector("#model-save").addEventListener("click", () => {
        const sel = [...dlg.querySelectorAll("input:checked")].map(i => i.value).slice(0, 3);
        if (sel.length) { picked = sel; savePick(); renderModelBar(); renderTopModels(); }
        dlg.close();
      });
    }
    const list = models.length ? models : defaultModels();
    const sel = new Set(activeModels());
    dlg.querySelector("#model-list").innerHTML = list.map(m =>
      `<label class="model-opt"><input type="checkbox" value="${esc(m)}" ${sel.has(m) ? "checked" : ""}><span>${esc(m)}</span></label>`).join("");
    App.applyI18n(); dlg.showModal();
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
  async function askModel(model, messages, skill) {
    const cfg = App.getAi();
    const sys = SYSTEM[skill] || "Jawab dengan jelas, ringkas, dan berguna. Gunakan Markdown bila sesuai.";
    const res = await fetch(cfg.base.replace(/\/$/, "") + "/chat/completions", {
      method:"POST",
      headers:Object.assign({ "Content-Type":"application/json" }, cfg.key ? { Authorization:"Bearer " + cfg.key } : {}),
      body:JSON.stringify({ model, messages:[{ role:"system", content:sys }, ...messages], temperature:0.4, stream:false })
    });
    if (!res.ok) throw new Error("HTTP " + res.status + " " + (await res.text()).slice(0, 120));
    const d = await res.json();
    let c = d.choices?.[0]?.message?.content || "";
    if (Array.isArray(c)) c = c.map(p => typeof p === "string" ? p : (p.text || "")).join("\n");
    if (!c.trim()) throw new Error("Respons kosong");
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
    const group = { role:"answers", items:modelsNow.map(m => ({ model:m, pending:true, content:"", error:"" })) };
    current.messages.push(group); save(); renderSidebar(); renderMessages();
    const skill = $("#skill-select").value;
    const history = buildHistory(group.items[0].model);
    await Promise.all(group.items.map(async item => {
      try { item.content = await askModel(item.model, history, skill); }
      catch (e) { item.error = e.message; }
      item.pending = false;
      save(); renderMessages();
    }));
  }
  function resize(el) { el.style.height = "auto"; el.style.height = Math.min(el.scrollHeight, 160) + "px"; }

  document.addEventListener("DOMContentLoaded", () => {
    if (!$("#chat-scroll")) return;
    load(); renderSidebar(); renderMessages(); loadModels();
    $("#new-chat").addEventListener("click", newChat);
    $("#pick-model").addEventListener("click", openModelPicker);
    $("#chat-side-toggle").addEventListener("click", () => $("#chat-sidebar").classList.toggle("open"));
    $("#skill-select").innerHTML = SKILLS.map(([v,k]) => `<option value="${v}" data-i18n="${k}">${App.tr(k)}</option>`).join("");
    App.applyI18n();
    const input = $("#chat-input");
    input.addEventListener("input", () => resize(input));
    input.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } });
    $("#chat-send").addEventListener("click", send);
    $("#clear-all").addEventListener("click", () => { if (confirm(App.tr("chat.deleteAll"))) { chats = []; current = null; save(); renderSidebar(); renderMessages(); history.replaceState({}, "", location.pathname); } });
    window.addEventListener("i18n:change", () => { renderSidebar(); renderMessages(); $("#skill-select").querySelectorAll("[data-i18n]").forEach(el => el.textContent = App.tr(el.dataset.i18n)); });
  });
})();
