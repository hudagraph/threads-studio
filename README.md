# Threads Insight Studio Official API

Dashboard analitik Threads **local-first**, cepat, dan **100% otomatis** berbasis **Meta Threads Graph API v1.0** — dirancang untuk memantau performa konten, audit pola tanpa tagging manual, melacak pertumbuhan akun, dan menyusun Bank Ide ringkas siap salin.

> **100% Gratis · Tanpa Meta App Review · Lokal di Laptopmu · Ramah Pemula**
> Open-Source Community Edition · Built by [@hudagraph](https://www.threads.com/@hudagraph) · [Panduan Visual & Showcase (Web)](https://hudagraph.github.io/threads-studio/)

---

## Fitur Utama

- **Setup Wizard 1 Perintah (`npm run setup`) & Mode Demo Instan**
  - Pemula cukup jalankan satu perintah untuk install dependency, isi `.env` tanpa takut salah format (anti `.env.txt` di Windows), verifikasi koneksi, dan sync awal.
  - Mau intip tampilan dashboard dulu sebelum bikin token Meta? Klik **Coba Data Demo** langsung di layar utama.
- **1-Click Official API Sync (`Meta Threads Graph API v1.0`)**
  - Tarik post terbaru beserta metrik asli (`views`, `likes`, `replies`, `reposts`, `quotes`, `shares`) dan snapshot akun (`followers_count`, views **7 / 30 / 90 hari**, `clicks`) langsung dari browser atau CLI.
  - Tidak perlu Meta App Review untuk akun pribadi — cukup pakai mode **Development + Threads Tester**.
- **Overview 1 Layar Desktop**
  - Ringkasan KPI, *Views* (`7h | 30h | 90h`), grafik tren *Smooth Bezier* (*Views / ER %*), daftar post terfilter (*Terbaru / Views / ER / Shares*), serta kartu otomatis *Pola Terbaik Saat Ini*.
- **Audit Performa 100% Otomatis (Nol Tag Manual)**
  - Breakdown performa otomatis berdasarkan **Format Media** (`IMAGE`, `VIDEO`, `CAROUSEL_ALBUM`, `TEXT_POST`), **Slot Jam Posting (WIB)**, **Panjang Teks**, dan **Pancingan Pertanyaan (`?` vs Pernyataan)**.
- **Growth Tracker**
  - Kurva pertumbuhan followers & views dari tiap snapshot sinkronisasi harian, lengkap dengan input snapshot manual untuk backfill data historis.
- **Bank Ide Minimalis (`< 300` Karakter)**
  - Catat hook utama + reply berantai dengan validasi ringkas `< 300` karakter, edit inline, inspirasi otomatis dari Top 3 Post, dan tombol **Copy** 1-klik untuk langsung diunggah bersama media lokal di aplikasi/web Threads.
- **Laporan Audit Markdown**
  - Generate ringkasan audit portabel ke `reports/audit-latest.md` lewat `npm run audit`.

---

## Panduan Mulai dari Nol (Ramah Pemula)

Tidak perlu pengalaman coding mendalam atau server berbayar. Cukup ikuti 4 langkah ini di laptop/PC kamu:

### Langkah 0 — Install Node.js
1. Unduh dan install **Node.js versi LTS** (disarankan **v20+**) dari [https://nodejs.org/](https://nodejs.org/).
2. Pastikan sudah terpasang dengan membuka Terminal / PowerShell lalu ketik:
   ```bash
   node -v
   ```
   Jika muncul angka versi (mis. `v20.x.x` atau `v22.x.x`), berarti siap lanjut.

### Langkah 1 — Unduh Project (Pilih Salah Satu Cara)

- **Cara A (Tanpa Git — Paling Mudah):**
  1. Di halaman GitHub repo ini, klik tombol hijau **Code** → **Download ZIP**.
  2. Ekstrak file `.zip` tersebut ke folder pilihanmu (mis. `Documents/threads`).
  3. Buka terminal di folder hasil ekstrak:
     - **Windows:** buka folder di File Explorer → klik kanan di area kosong → **Open in Terminal** *(atau klik address bar, ketik `powershell`, lalu tekan Enter)*.
     - **macOS:** buka **Terminal**, ketik `cd ` lalu seret folder hasil ekstrak ke jendela Terminal, tekan Enter.
- **Cara B (Dengan Git):**
  ```bash
  git clone https://github.com/hudagraph/threads-studio.git
  cd threads-studio
  ```

### Langkah 2 — Jalankan Setup Wizard (1 Perintah)
Dari dalam folder root project, jalankan:
```bash
npm run setup
```
Kamu **tidak perlu membuka atau mengedit file `.env` secara manual**. Wizard ini otomatis akan:
1. Menginstall semua dependency dashboard di folder `app/`.
2. Menanyakan 3 data dari [docs/meta-threads-api-setup.md](docs/meta-threads-api-setup.md) satu per satu **langsung di layar terminal** (cukup **paste** pakai `Ctrl+V` / klik kanan lalu tekan **Enter**):
   - `1) Paste ID aplikasi Threads (THREADS_APP_ID)`
   - `2) Paste Rahasia aplikasi Threads (THREADS_APP_SECRET)`
   - `3) Paste Token Akses THAA... (THREADS_ACCESS_TOKEN)`
3. Menyimpan file `.env` yang valid, memverifikasi akun, meng-upgrade token menjadi awet **60 hari**, dan menarik 30 post pertamamu.

> **Ingin coba lihat dashboard dulu sebelum daftar Meta Developers?**
> Saat `npm run setup` menanyakan ID/Token, langsung tekan **Enter** untuk melewati — lalu lanjut ke Langkah 3 dan klik tombol **Coba Data Demo** di layar Overview! Kamu bisa jalankan `npm run setup` lagi kapan saja saat sudah siap menghubungkan akunmu sendiri.

### Langkah 3 — Jalankan Dashboard Lokal
- **Cara Paling Praktis (Tanpa Ketik Perintah):**
  - **Windows:** cukup **double-click `Start-Threads-Studio.bat`** di folder project (bisa juga dibuatkan shortcut ke Desktop). Server otomatis menyala dan browser langsung terbuka ke dashboard!
  - **macOS:** **double-click `Start-Threads-Studio.command`**.
- **Atau lewat Terminal:**
  ```bash
  npm start        # nyalakan server & otomatis buka browser
  # atau: npm run dev
  ```
- Klik **Sync Threads** di kanan atas kapan saja untuk menarik metrik terbaru.
- Klik **Export JSON** di kiri bawah sidebar untuk backup lokal.
- Kapan saja ingin mengecek kesehatan setup, jalankan `npm run setup -- --check`.

---

## (Opsional) Pasang Foto / Ilustrasi Custom di Hero Card

Secara default, fresh clone akan menampilkan ilustrasi monokrom bawaan di kartu sambutan Overview. Jika ingin memakai foto/ilustrasi monokrom pribadimu sendiri (tinggi ideal 300px, latar putih/transparan), cukup simpan file bernama:
```text
app/public/hero-custom.jpg   # atau .png / .webp / .svg
```
File `app/public/hero-custom.*` otomatis terdeteksi oleh dashboard dan sudah masuk `.gitignore`.

## (Opsional) Generate Laporan Markdown

```bash
npm run audit
```
Hasil laporan tersimpan di `reports/audit-latest.md`.

---

## FAQ Pemula

- **Apakah ini 100% gratis?**
  Ya. Aplikasi berjalan 100% lokal di laptopmu dan memakai **Meta Threads Graph API v1.0** gratis dalam mode *Development + Threads Tester* (tanpa kartu kredit & tanpa biaya hosting).
- **Apakah token dan data pribadiku aman?**
  Aman. File `.env` hanya dibaca di terminal/server lokal Node.js dan tidak pernah dikirim ke bundle browser. Semua file pribadimu (`.env`, `data/*.json`, `reports/*.md`, `app/public/hero-custom.*`) otomatis diabaikan oleh `.gitignore`.
- **Apakah harus paham coding?**
  Tidak. Selama Node.js terpasang, kamu hanya perlu menjalankan `npm run setup` sekali lalu `npm run dev` setiap kali ingin membuka dashboard.
- **Kenapa token perlu di-refresh tiap 60 hari?**
  Itu aturan keamanan standar dari Meta. Tapi kamu tidak perlu mengurusnya manual: token otomatis diperpanjang setiap kali **Sync Threads** saat sisa masa berlakunya 30 hari atau kurang (tanggalnya terlihat di tombol **API** di header). Kalau token sempat kedaluwarsa karena lama tidak sync, buat token baru lalu jalankan `npm run setup` lagi.
- **Kalau gagal atau bingung saat setup, harus cek apa?**
  Jalankan `npm run setup -- --check` di terminal dan lihat tabel solusi di bagian bawah [docs/meta-threads-api-setup.md](docs/meta-threads-api-setup.md).

---

## Tech Stack & Struktur Folder

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4 (`@tailwindcss/vite`), Lucide Icons
- **Local Sync & API Bridge:** Vite Dev Middleware + Node.js ESM native `fetch` (zero external runtime dependency)
- **Storage:** File JSON lokal di `data/` (gitignored)

```text
threads/
├── app/                         # Dashboard React + TypeScript + Vite + Tailwind v4
│   ├── public/                  # Opsional: taruh hero-custom.jpg/.png (di-gitignore)
│   └── src/
├── data/                        # Penyimpanan data lokal (gitignored)
│   ├── profile.json             # Profil akun Threads tersinkron otomatis
│   ├── posts.json               # Post & metrik asli hasil Sync Meta Threads API
│   ├── snapshots.json           # Riwayat follower & views 7/30/90 hari
│   └── ideas.json               # Draf ide konten + reply berantai
├── docs/
│   └── meta-threads-api-setup.md # Panduan lengkap 5 langkah koneksi Meta Threads API
├── reports/                     # Output laporan markdown (audit-latest.md, gitignored)
├── scripts/
│   ├── setup-wizard.mjs         # Wizard setup interaktif pemula (npm run setup)
│   ├── sync-threads.mjs         # Tarik post, insights, profil & snapshot akun
│   ├── threads-token.mjs        # Verifikasi, upgrade (60 hari) & refresh token
│   └── generate-audit.mjs       # Generate laporan audit otomatis
├── tests/                       # Tes otomatis (npm test)
├── strategy/                    # Template catatan brand, pilar konten & hook library
├── .env.example                 # Template konfigurasi kredensial Meta Threads API
└── package.json
```

---

## Kontribusi

Versi ini sengaja dibuat ramping dan open-source agar bisa jadi pondasi untuk mulai serius ngonten maupun dikembangkan bareng komunitas. Pull request dan issue untuk perbaikan bug, ide visualisasi baru, atau peningkatan CLI sangat terbuka!

---

## Lisensi

Dirilis di bawah lisensi [MIT](LICENSE) — Copyright (c) 2026 Huda (HUDAGRAPH).
Built by [@hudagraph](https://www.threads.com/@hudagraph).
