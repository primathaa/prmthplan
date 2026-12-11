/* Home page: composer, 9Router call, gallery. */
(function () {
  let mode = "plan";
  let attachments = []; // { name, text }

  const $ = s => document.querySelector(s);
  const textarea = $("#message");
  const send = $("#send");
  const errorBox = $("#ai-error");

  function updateSend() { send.disabled = !textarea.value.trim(); }
  function renderAttachments() {
    const host = $("#attachments");
    host.innerHTML = attachments.map((a, i) => `<span class="chip">📎 ${a.name}<button data-rm="${i}" aria-label="Remove">×</button></span>`).join("");
    host.querySelectorAll("[data-rm]").forEach(b => b.addEventListener("click", () => { attachments.splice(+b.dataset.rm, 1); renderAttachments(); }));
  }
  function addAttachment(name, text) { attachments.push({ name, text: String(text || "").slice(0, 12000) }); renderAttachments(); }

  function systemPrompt() {
    const lang = App.getLang() === "id" ? "Bahasa Indonesia" : "English";
    const base = `Kamu adalah asisten produk & desain senior untuk ${lang} user. Jawab SELALU dalam ${lang}, gunakan Markdown rapi, jangan basa-basi, jangan mengulang pertanyaan user.\n` +
      `Brand palette: #F5EEDD (background), #84B3CE (accent), #16587B (primary). Font: Antropik.\n`;
    if (mode === "plan") return base + `Ikuti alur kerja skill @prompt-engineer: pahami requirements, rancang prompt/solusi yang jelas, uji dengan kasus & edge case, iterasi, lalu dokumentasikan. Terapkan pada rencana produk ini.\nBuat PRD lengkap dengan bagian: # Judul, ## Ringkasan, ## Fitur Utama (daftar bernomor), ## Alur Pengguna, ## Tech Stack, ## Task untuk Coding Agent (daftar langkah konkret), ## Desain Halaman (ringkas). Fokus pada hal yang bisa langsung dikerjakan coding agent.`;
    return base + `Ikuti skill @ui-ux-pro-max (pola UI, aksesibilitas, tipografi, layout responsif, kontras) dan @antislop-ui (hindari gradien generik, glassmorphism berlebih, emoji sebagai ikon, bentuk AI templat; gunakan aksen satu titik, state nyata, empty/loading/error yang jelas). Terapkan keduanya pada desain ini.\nBuat spesifikasi desain UI/UX dengan bagian: # Judul Desain, ## Layout, ## Komponen (daftar), ## Warna & Tipografi, ## Responsive (desktop/tablet/HP), ## Catatan Implementasi. Jelaskan dalam istilah desain yang actionable.`;
  }
  function buildMessages() {
    const ctx = localStorage.getItem("prmthplan.context") || "";
    const att = attachments.map(a => `--- lampiran: ${a.name} ---\n${a.text}`).join("\n\n");
    const user = [textarea.value.trim(), ctx ? `Konteks codebase/PRD yang sudah ada:\n${ctx}` : "", att].filter(Boolean).join("\n\n");
    return [{ role:"system", content: systemPrompt() }, { role:"user", content: user }];
  }

  async function callAi() {
    const cfg = App.getAi();
    send.disabled = true; send.innerHTML = `<span class="spinner"></span>`;
    errorBox.classList.add("hidden");
    try {
      const res = await fetch(cfg.base.replace(/\/$/, "") + "/chat/completions", {
        method: "POST",
        headers: Object.assign({ "Content-Type":"application/json" }, cfg.key ? { Authorization:"Bearer " + cfg.key } : {}),
        body: JSON.stringify({ model:cfg.model, messages:buildMessages(), temperature:0.4, stream:false })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
      const data = await res.json();
      let content = data.choices?.[0]?.message?.content || "";
      if (Array.isArray(content)) content = content.map(p => typeof p === "string" ? p : (p.text || "")).join("\n");
      if (!content.trim()) throw new Error("Respons AI kosong");
      const title = (content.match(/^#\s+(.+)$/m) || [])[1] || textarea.value.trim().slice(0, 56);
      const item = { id:(crypto.randomUUID ? crypto.randomUUID().replace(/-/g,"").slice(0,12) : String(Date.now())), mode, title, content, createdAt:new Date().toISOString() };
      App.saveResult(item);
      location.href = "result.html?id=" + encodeURIComponent(item.id);
    } catch (err) {
      errorBox.textContent = App.tr("common.error") + " " + err.message;
      errorBox.classList.remove("hidden");
      send.disabled = false; send.textContent = "↑";
    }
  }

  function renderGallery() {
    const host = $("#my-results");
    if (!host) return;
    const all = App.getResults();
    host.innerHTML = all.length
      ? `<div class="grid">${all.slice(0,6).map(r => `<a class="file-card" href="result.html?id=${r.id}">
          <div class="body"><span class="tags"><span>${r.mode === "design" ? App.tr("mode.design") : App.tr("mode.plan")}</span></span>
          <h3>${r.title || "Untitled"}</h3><p class="meta">${new Date(r.createdAt).toLocaleDateString()}</p></div></a>`).join("")}</div>`
      : `<div class="empty"><p data-i18n="home.mine.empty">Belum ada hasil.</p><a class="btn btn-primary" href="#composer">Bikin plan</a></div>`;
    App.applyI18n();
  }

  function openTemplatePicker() {
    let dlg = $("#template-dialog");
    if (!dlg) {
      dlg = document.createElement("dialog");
      dlg.id = "template-dialog";
      dlg.innerHTML = `<div class="dialog-head"><h2 data-i18n="templates.title">Template</h2><button class="icon-btn" data-close aria-label="Close">×</button></div>
        <div class="dialog-body" id="template-list"></div>
        <div class="dialog-foot"><button class="btn" data-close data-i18n="common.close">Tutup</button></div>`;
      document.body.appendChild(dlg);
      dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
      dlg.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => dlg.close()));
    }
    dlg.querySelector("#template-list").innerHTML = window.TEMPLATES.map(t =>
      `<div class="row" style="justify-content:space-between;border-bottom:1px solid var(--line);padding:10px 0">
        <div><strong>${t.name}</strong><div class="meta">${App.tr(t.descKey).slice(0,90)}…</div></div>
        <button class="btn btn-primary" data-use="${t.slug}" data-i18n="templates.use">Pakai template</button></div>`).join("");
    dlg.querySelectorAll("[data-use]").forEach(b => b.addEventListener("click", () => {
      const t = window.TEMPLATES.find(x => x.slug === b.dataset.use);
      addAttachment(t.name + ".md", `# ${t.name}\n${App.tr(t.descKey)}\nTech: ${(t.tags||[]).join(", ")}\nRepo: ${t.github || "template lokal"}`);
      dlg.close(); App.toast(t.name);
    }));
    App.applyI18n(); dlg.showModal();
  }

  document.addEventListener("DOMContentLoaded", () => {
    if (!textarea) return;
    updateSend();
    textarea.addEventListener("input", updateSend);
    textarea.addEventListener("keydown", e => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && textarea.value.trim()) callAi(); });
    send.addEventListener("click", callAi);

    document.querySelectorAll(".tab").forEach(tab => tab.addEventListener("click", () => {
      mode = tab.dataset.mode;
      document.querySelectorAll(".tab").forEach(t => t.setAttribute("aria-selected", String(t === tab)));
    }));
    $(".examples").addEventListener("click", e => { const b = e.target.closest("[data-prompt]"); if (b) { textarea.value = b.dataset.prompt; updateSend(); textarea.focus(); } });
    $("#attach-btn").addEventListener("click", () => $("#file-input").click());
    $("#file-input").addEventListener("change", async e => {
      for (const f of e.target.files) {
        const text = /\.(png|jpe?g|webp|gif)$/i.test(f.name) ? `[gambar: ${f.name}]` : await f.text().catch(() => "");
        addAttachment(f.name, text);
      }
      e.target.value = "";
    });
    $("#template-btn").addEventListener("click", openTemplatePicker);
    $("#sync-btn").addEventListener("click", App.openSettings);
    $("#example-link").setAttribute("href", "result.html?id=" + window.EXAMPLE_RESULT.id);
    const tpl = new URLSearchParams(location.search).get("template");
    if (tpl) {
      const t = window.TEMPLATES.find(x => x.slug === tpl);
      if (t) { addAttachment(t.name + ".md", `# ${t.name}\n${App.tr(t.descKey)}\nTech: ${(t.tags||[]).join(", ")}\nRepo: ${t.github || "template lokal"}`); textarea.value = `Bikin aplikasi berdasarkan template ${t.name}. Lanjutkan dengan fitur yang saya butuhkan.`; updateSend(); }
      history.replaceState({}, "", location.pathname);
    }
    window.addEventListener("i18n:change", renderGallery);
    renderGallery();
  });
})();
