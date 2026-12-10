/* Result page: renders a stored/generated plan from localStorage. */
(function () {
  document.addEventListener("DOMContentLoaded", () => {
    const id = new URLSearchParams(location.search).get("id") || "";
    const item = App.findResult(id);
    const host = document.getElementById("result-root");
    if (!host) return;
    if (!item) {
      host.innerHTML = `<div class="empty"><h2 data-i18n="result.notfound">Hasil tidak ditemukan.</h2><p><a class="btn btn-primary" href="index.html" data-i18n="result.new">Bikin baru</a></p></div>`;
      App.applyI18n(); return;
    }
    document.title = `${item.title} — PRMTH Plan`;
    host.innerHTML = `<div class="result-head">
        <div class="grow"><span class="tags"><span>${item.mode === "design" ? App.tr("result.design") : App.tr("result.title")}</span></span>
          <h1>${item.title || "Untitled"}</h1>
          <p class="meta">${new Date(item.createdAt).toLocaleString()} · <span data-i18n="result.saved">Tersimpan otomatis di perangkat ini.</span></p></div>
        <button class="btn" id="copy-text" data-i18n="result.copy">Salin teks</button>
        <button class="btn" id="copy-link" data-i18n="result.share">Salin tautan</button>
        <a class="btn btn-primary" href="index.html" data-i18n="result.new">Bikin baru</a>
      </div>
      <article class="markdown" id="markdown">${App.markdown(item.content)}</article>`;
    App.applyI18n();
    document.getElementById("copy-text").addEventListener("click", async () => {
      const ok = await App.copyText(item.content); App.toast(ok ? App.tr("common.copied") : "Copy failed");
    });
    document.getElementById("copy-link").addEventListener("click", async () => {
      const ok = await App.copyText(location.href); App.toast(ok ? App.tr("common.copied") : "Copy failed");
    });
  });
})();
