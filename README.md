# PRMTH Plan

Web pribadi (tanpa login) untuk bikin PRD & desain pakai AI lewat **9Router** (endpoint OpenAI-compatible). Konten halaman disalin dari ngodingpakeai.com lalu di-rebrand ke **prmthplan**, dengan palet biru `#F5EEDD / #84B3CE / #16587B` dan font Antropik dari `font/antropik`.

## Fitur
- Composer **Plan** / **Desain** → call 9Router → hasil disimpan di `localStorage`, halaman `result.html?id=…`
- Lampirkan file (`.md`, `.txt`, `.html`, `.svg`, gambar) dan template sebagai konteks
- "Sync codebase" (tempel kode/PRD lama) lewat tombol ⚙ / pengaturan AI
- Halaman: beranda, jelajahi, AndalAI, template + detail, showcase, galeri, AI tools (semua gratis — tanpa halaman harga/coaching/konsultasi/bantuan)
- Toggle bahasa **ID / EN** dan toggle **dark mode** di header
- Mode Plan memakai alur kerja `@prompt-engineer`; mode Desain memakai panduan `@ui-ux-pro-max` + `@antislop-ui`
- Contoh hasil bawaan: `result.html?id=603c03f19cec` dan `result.html?id=contoh-desain`
- Template berbayar (Saas Template) & screenshot iconya sudah disalin ke `assets/images`

## AndalAI (`andalai.html`)
Clone dari andalai.id: chat multi-model dengan jawaban berdampingan.
- Model diambil langsung dari `GET /v1/models` 9Router; default: `prmth_pro`, `prmth_plus`, `prmth_ultra` (bisa diganti lewat tombol **Pilih model**, maks. 3 model).
- Satu pertanyaan dikirim paralel ke semua model terpilih lewat `/v1/chat/completions` (`stream:false`).
- Riwayat chat, skill prompt (ringkas/terjemahkan/PRD/debug/kode), dan hapus riwayat tersimpan di browser.
- Memakai kunci & Base URL yang sama dari `config.local.json` / tombol ⚙.

## Menjalankan lokal
```sh
cd /home/primatha/youragen/buatwebpakeai
python3 -m http.server 8080
```
Buka `http://localhost:8080`.

## Mengatur 9Router
Untuk pemakaian lokal, kunci & model sudah diisi di `config.local.json` (file ini **sengaja tidak masuk git / tidak di-deploy**). App membacanya otomatis saat halaman dibuka lewat `http.server`.

Klik tombol **⚙** di header untuk mengubah/manual override:
- **Base URL**: `http://localhost:20128/v1` (default, 9Router jalan lokal)
- **API key**: kosongkan kalau 9Router lokal, isi kalau pakai tunnel/cloud
- **Model**: misal `claude-sonnet-4-5`, `gpt-5`, `gemini-2.5-flash` (tersedia di 9Router-mu)
- Kunci & konteks hanya disimpan di browser perangkat ini (localStorage), tidak dikirim ke server lain.

Saat di-deploy ke GitHub Pages, browser tidak bisa mengakses `localhost`, jadi isi Base URL dengan **tunnel / Cloudflare edge URL** 9Router-mu.

## Pakai API Agnes langsung (tanpa 9Router)
Di web yang sudah di-deploy (atau lokal), buka tombol **⚙**:
1. **Provider**: pilih **Agnes AI** (base URL `https://api.agnes-ai.com/api/v1` & model terisi otomatis)
2. **API key**: tempel key Agnes (`sk-…`)
3. **Model**: sesuaikan kalau perlu, misal `agnes-3.0-flash`
4. Klik **Simpan**

Kunci tersimpan di `localStorage` browser perangkat itu, tidak masuk repo dan tidak ikut ke GitHub. Mode AndalAI memakai model Agnes sebagai default saat provider = Agnes.

Endpoint `api.agnes-ai.com` sudah mengizinkan CORS dari `primathaa.github.io`. Kalau **Test koneksi** balas `401 Login expired`, berarti key Agnes-nya sudah kedaluwarsa atau bukan API key yang valid. Buat key baru di dashboard Agnes. Kalau tetap `Failed to fetch`, cek Console browser.

## Deploy GitHub Pages
1. Buat repo kosong di GitHub, lalu:
   ```sh
   git init
   git add .
   git commit -m "Initial PRMTH Plan"
   git branch -M main
   git remote add origin https://github.com/<USER>/<REPO>.git
   git push -u origin main
   ```
2. Di repo → **Settings → Pages → Source: GitHub Actions**. Workflow `.github/workflows/deploy.yml` akan deploy otomatis tiap push ke `main`.

## Analytics (opsional)
Isi ID di `assets/js/config.js`:
- `ga4`: `G-XXXXXXXXXX`
- `clarity`: ID tag Microsoft Clarity
- `datafast`: `dfid_xxxx`

Kosongkan untuk mematikan. Jangan pakai ID analytics milik situs asli.

## Catatan
- Tidak ada backend / database / login — semua hasil tersimpan di browser masing-masing. Tautan `result.html?id=…` hanya terbaca di perangkat yang sama.
- Butuh bantuan dark mode? CSS sudah siap token, tinggal tambah `prefers-color-scheme` bila diperlukan.
