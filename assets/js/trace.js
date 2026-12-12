/* Page Trace: prepare sherlock commands, parse pasted terminal output, store locally. */
(function () {
  const LS = "prmthplan.traces";
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  const uid = () => (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, "").slice(0, 12) : String(Date.now()));
  let traces = [], current = null;
  const ICON_TRASH = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 7h16M9 7V5h6v2m-8 0 1 13h8l1-13"/></svg>';

  function load() {
    try { traces = JSON.parse(localStorage.getItem(LS) || "[]"); } catch { traces = []; }
    const id = new URLSearchParams(location.search).get("t");
    current = traces.find(t => t.id === id) || traces[0] || null;
  }
  function save() { localStorage.setItem(LS, JSON.stringify(traces.slice(0, 40))); }

  function parseOutput(raw) {
    const text = String(raw || "").trim();
    if (!text) return [];
    let parsed = null;
    if (/^[\[{]/.test(text)) { try { parsed = JSON.parse(text); } catch (e) {} }
    if (Array.isArray(parsed)) {
      return parsed.map(o => ({
        site: o.site || o.name || o.platform || "-",
        url: o.url || o.link || "",
        status: o.status === "found" || o.url ? "found" : "none",
        note: o.note || o.message || ""
      }));
    }
    const out = [];
    text.split(/\r?\n/).forEach(line => {
      const m = line.match(/^\[([+\-])\]\s*([^:]+):\s*(.+)$/);
      if (m) out.push({ site:m[2].trim(), url:m[1] === "+" ? m[3].trim() : "", status:m[1] === "+" ? "found" : "none", note:"" });
    });
    if (!out.length && /https?:\/\//.test(text)) {
      text.split(/\r?\n/).forEach(line => {
        const u = line.match(/https?:\/\/[^\s)\]]+/);
        if (u) out.push({ site:"link", url:u[0], status:"found", note:"" });
      });
    }
    return out;
  }

  function buildCommand(target, opts) {
    const flags = [];
    if (opts.print) flags.push("--print-found");
    if (opts.browser) flags.push("--browser");
    flags.push("--timeout 10");
    return `sherlock ${target} ${flags.join(" ")}`;
  }

  function renderWorkspace() {
    const host = $("#trace-workspace");
    if (!host) return;
    if (!current) {
      host.innerHTML = `<div class="empty" data-i18n="trace.workspace.empty">Belum ada trace. Isi formulir di samping, lalu tempel hasil terminal di sini.</div>`;
      App.applyI18n(); return;
    }
    const found = current.findings.filter(f => f.status === "found").length;
    const statusKey = current.status === "done" ? (found ? "trace.status.done" : "trace.status.emptyResult") : "trace.status.ready";
    host.innerHTML = `<div class="trace-detail">
      <div class="trace-detail-head">
        <div>
          <h3>${esc(current.label || current.target)}</h3>
          <p class="meta">${esc(current.target)} · ${new Date(current.createdAt).toLocaleString(App.getLang() === "id" ? "id-ID" : "en-US")}</p>
        </div>
        <span class="status-chip" data-status="${esc(current.status)}">${esc(App.tr(statusKey))}</span>
      </div>
      ${current.notes ? `<p class="trace-notes">${esc(current.notes)}</p>` : ""}
      <div class="trace-cmd inline">
        <code>${esc(current.command)}</code>
        <button class="btn" id="detail-copy" data-i18n="trace.copy">Salin</button>
      </div>
      <div class="field" style="margin-top:14px">
        <label for="paste-output" data-i18n="trace.paste">Tempel hasil terminal</label>
        <textarea id="paste-output" rows="4" placeholder="[+] Facebook: https://…"></textarea>
      </div>
      <button class="btn btn-primary" id="parse-output" data-i18n="trace.saveResult">Simpan hasil</button>
      ${current.findings.length ? `<div class="trace-table-wrap">
        <table class="trace-table">
          <thead><tr><th data-i18n="trace.col.source">Sumber</th><th data-i18n="trace.col.status">Status</th><th data-i18n="trace.col.detail">Detail</th></tr></thead>
          <tbody>${current.findings.map(f => `<tr>
            <td>${esc(f.site)}</td>
            <td><span class="status-chip small" data-status="${esc(f.status)}">${esc(App.tr(f.status === "found" ? "trace.found" : "trace.notFound"))}</span></td>
            <td>${f.url ? `<a href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">${esc(f.url)}</a>` : esc(f.note || "—")}</td>
          </tr>`).join("")}</tbody>
        </table>
      </div>` : `<p class="hint" style="margin-top:14px" data-i18n="trace.noFindings">Belum ada temuan. Tempel output sherlock di atas lalu simpan.</p>`}
    </div>`;
    $("#detail-copy")?.addEventListener("click", async () => {
      App.toast((await App.copyText(current.command)) ? App.tr("common.copied") : App.tr("trace.copyFail"));
    });
    $("#parse-output")?.addEventListener("click", () => {
      const raw = $("#paste-output").value;
      current.findings = parseOutput(raw);
      current.status = "done";
      save(); renderWorkspace(); renderList();
      App.toast(App.tr("trace.saved"));
    });
    App.applyI18n();
  }

  function renderList() {
    const host = $("#trace-list");
    if (!host) return;
    if (!traces.length) { host.innerHTML = `<p class="empty" data-i18n="trace.history.empty">Belum ada trace tersimpan.</p>`; App.applyI18n(); return; }
    host.innerHTML = traces.map(t => {
      const found = t.findings.filter(f => f.status === "found").length;
      return `<article class="file-card trace-card ${current?.id === t.id ? "active" : ""}">
        <div class="body">
          <h3>${esc(t.label || t.target)}</h3>
          <p class="meta">${esc(t.target)} · ${new Date(t.createdAt).toLocaleDateString(App.getLang() === "id" ? "id-ID" : "en-US")}</p>
          <p class="meta">${esc(App.tr(t.status === "done" ? (found ? "trace.foundCount" : "trace.notFound") : "trace.status.ready").replace("{n}", found))}</p>
          <div class="row" style="margin-top:12px">
            <button class="btn" data-open="${t.id}" data-i18n="trace.open">Buka</button>
            <button class="icon-btn" data-del="${t.id}" aria-label="${App.tr("trace.delete")}" title="${App.tr("trace.delete")}">${ICON_TRASH}</button>
          </div>
        </div>
      </article>`;
    }).join("");
    host.querySelectorAll("[data-open]").forEach(b => b.addEventListener("click", () => {
      current = traces.find(t => t.id === b.dataset.open) || null;
      history.replaceState({}, "", location.pathname + "?t=" + current.id);
      renderWorkspace(); renderList();
    }));
    host.querySelectorAll("[data-del]").forEach(b => b.addEventListener("click", () => {
      if (!confirm(App.tr("trace.confirmDelete"))) return;
      traces = traces.filter(t => t.id !== b.dataset.del);
      if (current?.id === b.dataset.del) current = traces[0] || null;
      save(); renderWorkspace(); renderList();
    }));
    App.applyI18n();
  }

  document.addEventListener("DOMContentLoaded", () => {
    if (!$("#trace-form")) return;
    load(); renderWorkspace(); renderList();
    $("#trace-form").addEventListener("submit", e => {
      e.preventDefault();
      const target = $("#trace-target").value.trim();
      if (!target) return;
      const cmd = buildCommand(target, { print:$("#opt-print").checked, browser:$("#opt-browser").checked });
      current = {
        id:uid(), target,
        label:$("#trace-label").value.trim(),
        notes:$("#trace-notes").value.trim(),
        command:cmd, createdAt:new Date().toISOString(),
        status:"ready", findings:[]
      };
      traces.unshift(current); save();
      history.replaceState({}, "", location.pathname + "?t=" + current.id);
      $("#trace-cmd").hidden = false;
      $("#cmd-text").textContent = cmd;
      $("#trace-form").reset();
      renderWorkspace(); renderList();
    });
    $("#cmd-copy").addEventListener("click", async () => {
      App.toast((await App.copyText($("#cmd-text").textContent)) ? App.tr("common.copied") : App.tr("trace.copyFail"));
    });
    if (current) {
      $("#trace-cmd").hidden = false;
      $("#cmd-text").textContent = current.command;
    }
    window.addEventListener("i18n:change", () => { renderWorkspace(); renderList(); });
  });
})();
