# Panduan Setup Meta Threads API Resmi (5 Langkah, Tanpa App Review)

> **Ringkasan Cepat untuk Pemula**
> - **Estimasi waktu:** ~10 menit (cukup sekali di awal)
> - **Biaya:** 100% gratis, tanpa kartu kredit
> - **Tanpa App Review:** Meta mengizinkan akses penuh untuk akun sendiri lewat mode **Development + Threads Tester**
> - **Privasi:** Token & data insight hanya tersimpan lokal di `.env` dan folder `data/` di laptopmu sendiri

---

## Langkah 1 — Buat App & Aktifkan Use Case Threads API

1. Buka [Meta for Developers](https://developers.facebook.com/) dan login dengan akun Facebook/Meta kamu.
2. Klik **My Apps** -> **Create App**.
3. Isi nama app (mis. `Threads Insight Studio`) dan email kontak -> klik **Next**.
4. Pada pilihan **Use cases**, pilih **Access the Threads API** -> klik **Next** -> **Create App**.

---

## Langkah 2 — Aktifkan Permissions yang Dibutuhkan

Di sidebar kiri App Dashboard, buka **Use cases -> Customize** (di bagian *Access the Threads API*), lalu aktifkan permission berikut:

- `threads_basic` *(wajib, aktif default — membaca profil & daftar post)*
- `threads_manage_insights` *(wajib — menarik views, likes, replies, reposts, quotes, shares & followers)*
- `threads_manage_replies` *(opsional)*

---

## Langkah 3 — Daftarkan Akunmu sebagai Threads Tester & Accept Invite

1. Di App Dashboard, buka **App roles -> Roles** (atau bagian *Add or Remove Threads Testers* di pengaturan Threads API).
2. Klik **Add People**, pilih role **Threads Tester**, lalu masukkan username akun Threads kamu (`username_kamu` tanpa `@`).
3. Buka **aplikasi HP atau web Threads** dalam keadaan login sebagai `@username_kamu`:
   - **Bahasa Inggris:** **Settings -> Account -> Website permissions -> Invitations** -> klik **Accept** pada undangan app `Threads Insight Studio`.
   - **Bahasa Indonesia:** **Pengaturan -> Akun -> Izin Situs Web -> Undangan** -> klik **Terima (Accept)** pada undangan app `Threads Insight Studio`.

> **Wajib!** Tanpa menekan **Accept** di langkah ini, generate token akan gagal atau tidak bisa membaca post akunmu.

---

## Langkah 4 — Generate Token dari Dashboard Meta

1. Kembali ke Meta App Dashboard -> **Use cases -> Customize (Access the Threads API)** -> buka menu **Settings** atau **User Token Generator**.
2. Catat **Threads App ID** dan **Threads App Secret** (di tab *Settings* Threads API atau *App settings -> Basic*).
3. Di **User Token Generator**, klik **Generate Token** untuk akun `@username_kamu`, centang permission yang diminta, lalu salin token panjang yang muncul.

---

## Langkah 5 — Jalankan Setup Wizard (Direkomendasikan untuk Pemula)

Cukup jalankan **1 perintah** ini di terminal dari folder root project:

```bash
npm run setup
```

Wizard interaktif akan otomatis:
1. Memastikan dependency di folder `app/` sudah terinstall.
2. Memintamu menempelkan 3 data tadi **langsung di layar terminal** (tidak perlu buka/buat file `.env` manual — cukup paste pakai `Ctrl+V` atau klik kanan di terminal lalu tekan **Enter** pada tiap baris pertanyaan):
   - `1) Paste ID aplikasi Threads (THREADS_APP_ID)`
   - `2) Paste Rahasia aplikasi Threads (THREADS_APP_SECRET)`
   - `3) Paste Token Akses THAA... (THREADS_ACCESS_TOKEN)`
3. Menyimpan file `.env` yang benar (menghindari jebakan `.env.txt` di Windows), memverifikasi koneksi akun, meng-upgrade token menjadi long-lived (**60 hari**), dan menarik 30 post + metrik pertamamu.

Setelah selesai, jalankan:
```bash
npm run dev
```
Lalu buka `http://localhost:5173`. Di kanan atas ada tombol **Sync Threads** untuk tarik data terbaru 1-klik kapan saja.

---

### Jalur Manual / Perintah Lanjutan (Opsional)

Jika kamu lebih suka membuat `.env` secara manual atau perlu diagnosa/refresh token:

1. Salin `.env.example` menjadi `.env`:
   ```powershell
   # Windows PowerShell
   Copy-Item .env.example .env
   ```
   ```bash
   # macOS / Linux / Git Bash
   cp .env.example .env
   ```
2. Isi `THREADS_APP_ID`, `THREADS_APP_SECRET`, dan `THREADS_ACCESS_TOKEN` di `.env` (biarkan `THREADS_USER_ID` dan `THREADS_TOKEN_EXPIRES_AT` kosong).
3. Perintah terminal yang tersedia:
   ```bash
   # Cek diagnosa Node.js, node_modules, dan status .env (aman, token disensor)
   npm run setup -- --check

   # Cek koneksi akun & simpan THREADS_USER_ID otomatis
   npm run threads:token -- --verify

   # Upgrade token ke long-lived token (60 hari)
   npm run threads:token -- --exchange

   # Perpanjang token manual (biasanya otomatis saat sync jika sisa <= 30 hari)
   npm run threads:token -- --refresh

   # Tarik post, profil & snapshot terbaru dari terminal
   npm run sync
   ```

---

## Troubleshooting Pemula

| Error / Gejala | Penyebab Umum | Solusi |
| :--- | :--- | :--- |
| `'node' / 'npm' is not recognized` atau `command not found` | Node.js belum terinstall atau terminal perlu dibuka ulang | Install **Node.js LTS** dari [nodejs.org](https://nodejs.org/), lalu tutup & buka ulang terminal |
| `.env` tidak terbaca di Windows | File tersimpan sebagai `.env.txt` dari Notepad/Explorer | Jalankan `npm run setup` untuk membuat `.env` asli otomatis (hapus `.env.txt` jika ada) |
| `OAuthException` / user belum authorize | Undangan Threads Tester belum di-accept di akun Threads kamu | Ulangi Langkah 3 poin 3 (**Website permissions -> Invitations -> Accept**) |
| Token expired dalam 1 jam | `THREADS_APP_SECRET` belum diisi / belum di-exchange | Isi secret lalu jalankan `npm run setup` atau `npm run threads:token -- --exchange` |
| Port `5173` sudah dipakai aplikasi lain | Ada dev server lain berjalan di port yang sama | Jalankan dengan port lain: `npm run dev -- --port 5174` |
| `followers_count` kosong di snapshot | Batas minimum/scope user insights belum terpenuhi | Normal untuk beberapa akun baru/test; metrik per-post (`views`, `likes`, `replies`, `reposts`, `quotes`) tetap tersinkron |
| Sebagian post terskip saat sync | Tipe post adalah `REPOST_FACADE` (repost murni milik orang lain) | Sengaja di-skip karena Meta API tidak menyediakan insight milik post orang lain |
