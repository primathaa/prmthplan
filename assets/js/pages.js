/* Template listing + detail rendering from data.js */
(function () {
  function art(t) {
    return t.cover ? `<img src="${t.cover}" alt="${t.name}">` : `<div class="card-art"><svg viewBox="0 0 300 130" aria-hidden="true"><rect x="34" y="22" width="232" height="86" rx="12" fill="#16587B"/><rect x="52" y="44" width="90" height="9" rx="4" fill="#F5EEDD"/><rect x="52" y="64" width="140" height="7" rx="3" fill="#84B3CE"/><rect x="52" y="80" width="110" height="7" rx="3" fill="#F5EEDD" opacity=".55"/></svg></div>`;
  }
  function card(t) {
    const price = t.price === "Gratis" ? App.tr("templates.free") : t.price;
    return `<article class="file-card">
      ${art(t)}
      <div class="body"><div class="tags">${(t.tags||[]).map(x=>`<span>${x}</span>`).join("")}</div>
        <h3 style="margin-top:10px"><a href="template.html?slug=${t.slug}">${t.name}</a></h3>
        <p>${App.tr(t.descKey)}</p>
        ${t.suitable ? `<p class="meta">${App.tr("template.suitable")}: ${t.suitable}</p>` : ""}
        <div class="row"><span class="price">${price}</span>${t.normal ? `<span class="muted"><del>${t.normal}</del> · ${App.tr("templates.disc")}</span>` : ""}</div>
        <div class="row">
          <a class="btn btn-primary" href="index.html?template=${t.slug}" data-i18n="templates.use">Pakai template</a>
          <a class="btn" href="template.html?slug=${t.slug}" data-i18n="templates.detail">Lihat detail</a>
          ${t.github ? `<a class="link" href="${t.github}" target="_blank" rel="noopener noreferrer" data-i18n="templates.github">Lihat di GitHub</a>` : ""}
        </div>
      </div></article>`;
  }
  document.addEventListener("DOMContentLoaded", () => {
    const grid = document.getElementById("template-grid");
    if (grid) { grid.innerHTML = window.TEMPLATES.map(card).join(""); App.applyI18n(); }
    const detail = document.getElementById("template-detail");
    if (detail) {
      const slug = new URLSearchParams(location.search).get("slug");
      const t = window.TEMPLATES.find(x => x.slug === slug);
      if (!t) { detail.innerHTML = `<div class="empty" data-i18n="result.notfound">Hasil tidak ditemukan.</div>`; App.applyI18n(); return; }
      document.title = `${t.name} — PRMTH Plan`;
      detail.innerHTML = `<div class="row" style="justify-content:space-between"><a class="link" href="templates.html" data-i18n="template.suitable">Semua template</a><span class="meta">v0.1.2</span></div>
        <h1 style="margin:18px 0 8px">${t.name}</h1>
        <div class="row"><strong class="price">${t.price}</strong>${t.normal ? `<span class="muted"><del>${t.normal}</del></span>` : ""}</div>
        <p style="max-width:700px">${App.tr(t.descKey)}</p>
        <div class="tags">${(t.tags||[]).map(x=>`<span>${x}</span>`).join("")}</div>
        <p class="meta" style="margin-top:20px" data-i18n="template.license">Bayar sekali, lisensi per akun, proyek tak terbatas.</p>
        <div class="row">
          <a class="btn btn-primary" href="index.html?template=${t.slug}" data-i18n="template.start">Bikin plan dari template ini</a>
          ${t.github ? `<a class="btn" href="${t.github}" target="_blank" rel="noopener noreferrer" data-i18n="templates.github">Lihat di GitHub</a>` : ""}
        </div>
        <section style="margin-top:36px"><h2 data-i18n="template.includes">Sudah ada di template</h2><p class="muted" data-i18n="template.includes.sub">Fitur ini langsung jalan begitu proyek dibuat.</p>
          <ul class="list" style="margin-top:14px">${t.features.length ? t.features.map(k=>`<li><span>✓</span><span>${App.tr(k)}</span></li>`).join("") : `<li><span data-i18n="template.feat.none">Belum ada daftar fitur.</span></li>`}</ul>
        </section>
        ${t.cover ? `<section style="margin-top:36px"><h2 data-i18n="template.cover">Sampul</h2><img src="${t.cover}" alt="Sampul ${t.name}" style="margin-top:14px;border-radius:14px;border:1px solid var(--line)"></section>` : ""}
        ${t.shots.length ? `<section style="margin-top:36px"><div class="grid">${t.shots.map(s=>`<img src="assets/images/${s}" alt="${t.name} screenshot" style="border-radius:12px;border:1px solid var(--line)">`).join("")}</div></section>` : ""}`;
      App.applyI18n();
    }
  });
})();
