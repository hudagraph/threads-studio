#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import process from 'node:process';
import { ENV_PATH, ROOT_DIR, loadEnv, maskSecret, upsertEnv } from './lib/env.mjs';

const APP_DIR = path.join(ROOT_DIR, 'app');
const APP_NODE_MODULES = path.join(APP_DIR, 'node_modules');
const ENV_TXT_PATH = path.join(ROOT_DIR, '.env.txt');

function parseNodeMajor() {
  const major = Number(String(process.versions.node || '0').split('.')[0]);
  return Number.isFinite(major) ? major : 0;
}

function cleanInput(raw) {
  const trimmed = String(raw || '').trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function runCommand(command, args, cwd = ROOT_DIR) {
  const res = spawnSync(command, args, {
    cwd,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  return typeof res.status === 'number' ? res.status : 1;
}

function printHeader(title) {
  console.log('\n============================================================');
  console.log(`  ${title}`);
  console.log('============================================================\n');
}

function runCheckMode() {
  printHeader('Threads Insight Studio — Diagnosa Lingkungan (--check)');

  const nodeMajor = parseNodeMajor();
  const nodeOk = nodeMajor >= 18;
  const depsOk = fs.existsSync(APP_NODE_MODULES);
  const envExists = fs.existsSync(ENV_PATH);
  const envTxtExists = fs.existsSync(ENV_TXT_PATH);
  const env = loadEnv();

  const appId = String(env.THREADS_APP_ID || '').trim();
  const appSecret = String(env.THREADS_APP_SECRET || '').trim();
  const accessToken = String(env.THREADS_ACCESS_TOKEN || '').trim();
  const userId = String(env.THREADS_USER_ID || '').trim();
  const expiresAt = String(env.THREADS_TOKEN_EXPIRES_AT || '').trim();

  console.log(`1. Node.js        : v${process.versions.node} ${nodeOk ? '(OK)' : '(PERLU >= 18, disarankan 20+ LTS)'}`);
  console.log(`2. Dependencies   : ${depsOk ? 'app/node_modules terpasang (OK)' : 'Belum terinstall (jalankan: npm run setup)'}`);
  console.log(`3. File .env      : ${envExists ? 'Ditemukan (OK)' : 'Belum ada (.env belum dibuat)'}`);

  if (!envExists && envTxtExists) {
    console.log('   [PERINGATAN] Ditemukan file ".env.txt"! Windows sering menyembunyikan ekstensi .txt.');
    console.log('                Jalankan "npm run setup" agar dibuatkan file .env yang benar otomatis.');
  }

  console.log('4. Kredensial Meta Threads API (ter-masking):');
  console.log(`   - THREADS_APP_ID       : ${appId ? maskSecret(appId) : '(kosong)'}`);
  console.log(`   - THREADS_APP_SECRET   : ${appSecret ? maskSecret(appSecret) : '(kosong)'}`);
  console.log(`   - THREADS_ACCESS_TOKEN : ${accessToken ? maskSecret(accessToken) : '(kosong)'}`);
  console.log(`   - THREADS_USER_ID      : ${userId || '(belum diisi — otomatis saat verify/sync)'}`);
  if (expiresAt) {
    console.log(`   - Token Expired At     : ${expiresAt.slice(0, 10)}`);
  }

  console.log('\nRingkasan:');
  if (!nodeOk) {
    console.log('- Update Node.js ke versi LTS terbaru dari https://nodejs.org/');
    process.exit(1);
  }
  if (!depsOk) {
    console.log('- Jalankan "npm run setup" untuk install dependency & setup awal.');
    process.exit(0);
  }
  if (!accessToken) {
    console.log('- Siap dibuka dalam Mode Demo! Jalankan "npm run dev" lalu klik "Coba Data Demo".');
    console.log('- Atau jalankan "npm run setup" untuk memasukkan token Meta Threads API akunmu.');
    process.exit(0);
  }

  console.log('- Semua siap! Jalankan "npm run dev" lalu buka http://localhost:5173');
  process.exit(0);
}

async function runInteractiveWizard() {
  printHeader('Threads Insight Studio Official API — Setup Wizard');

  const nodeMajor = parseNodeMajor();
  if (nodeMajor < 18) {
    console.error(`[Error] Node.js kamu versi ${process.versions.node}.`);
    console.error('Silakan install Node.js 20+ LTS dari https://nodejs.org/ lalu ulangi perintah ini.\n');
    process.exit(1);
  }
  console.log(`[OK] Node.js v${process.versions.node} siap.`);

  if (!fs.existsSync(APP_NODE_MODULES)) {
    console.log('\n[1/4] Menginstall dependency dashboard di folder app/ (sekitar 20-60 detik)...');
    const code = runCommand('npm', ['--prefix', 'app', 'install']);
    if (code !== 0) {
      console.error('\n[Error] Gagal menginstall dependency di app/. Pastikan koneksi internet lancar lalu coba lagi.\n');
      process.exit(code);
    }
    console.log('[OK] Dependency dashboard berhasil terinstall.');
  } else {
    console.log('[OK] Dependency dashboard (app/node_modules) sudah terpasang.');
  }

  if (!fs.existsSync(ENV_PATH) && fs.existsSync(ENV_TXT_PATH)) {
    console.log('\n[Catatan] Terdeteksi file ".env.txt" di folder project.');
    console.log('Wizard ini akan membuat file ".env" asli secara otomatis supaya aman terbaca.\n');
  }

  const existing = loadEnv();
  const hasTokenAlready = Boolean(String(existing.THREADS_ACCESS_TOKEN || '').trim());

  console.log('\n[2/4] Konfigurasi Kredensial Meta Threads API (.env)');
  console.log('Tidak perlu buka atau edit file .env manual — langsung tempel (paste) 3 data dari Meta di bawah ini.');
  console.log('Cara paste di terminal: tekan Ctrl+V (atau klik kanan di Windows Terminal/PowerShell), lalu tekan ENTER.');
  console.log('Tips: Tekan ENTER langsung jika ingin membiarkan nilai lama atau lewati dulu untuk Mode Demo.\n');

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  let enteredAppId = '';
  let enteredAppSecret = '';
  let enteredToken = '';

  try {
    const appIdHint = existing.THREADS_APP_ID ? ` [saat ini: ${maskSecret(existing.THREADS_APP_ID)}]` : '';
    enteredAppId = cleanInput(
      await rl.question(`1) Paste ID aplikasi Threads (THREADS_APP_ID)${appIdHint}: `)
    );

    const secretHint = existing.THREADS_APP_SECRET
      ? ` [saat ini: ${maskSecret(existing.THREADS_APP_SECRET)}]`
      : '';
    enteredAppSecret = cleanInput(
      await rl.question(`2) Paste Rahasia aplikasi Threads (THREADS_APP_SECRET)${secretHint}: `)
    );

    const tokenHint = existing.THREADS_ACCESS_TOKEN
      ? ` [saat ini: ${maskSecret(existing.THREADS_ACCESS_TOKEN)}]`
      : '';
    enteredToken = cleanInput(
      await rl.question(`3) Paste Token Akses THAA... (THREADS_ACCESS_TOKEN)${tokenHint}: `)
    );
  } finally {
    rl.close();
  }

  const updates = {};
  if (enteredAppId) updates.THREADS_APP_ID = enteredAppId;
  if (enteredAppSecret) updates.THREADS_APP_SECRET = enteredAppSecret;
  if (enteredToken) {
    updates.THREADS_ACCESS_TOKEN = enteredToken;
    updates.THREADS_TOKEN_EXPIRES_AT = ''; // Expiry of the previous token no longer applies
  }

  if (Object.keys(updates).length > 0) {
    upsertEnv(updates);
    console.log('\n[OK] Kredensial berhasil disimpan ke file .env (aman di .gitignore).');
  }

  const afterEnv = loadEnv();
  const finalToken = String(afterEnv.THREADS_ACCESS_TOKEN || '').trim();
  const finalSecret = String(afterEnv.THREADS_APP_SECRET || '').trim();
  const finalExpires = String(afterEnv.THREADS_TOKEN_EXPIRES_AT || '').trim();

  if (!finalToken) {
    printHeader('Siap Dicoba dalam Mode Demo!');
    console.log('Token Meta belum diisi, tapi dashboard sudah siap dijalankan.');
    console.log('Langkah berikutnya:');
    console.log('  1. Jalankan: npm run dev');
    console.log('  2. Buka http://localhost:5173 di browser');
    console.log('  3. Klik tombol "Coba Data Demo" untuk melihat fitur dashboard');
    console.log('\nKapan saja sudah siap pakai akunmu sendiri, ikuti docs/meta-threads-api-setup.md');
    console.log('lalu jalankan kembali: npm run setup\n');
    process.exit(0);
  }

  console.log('\n[3/4] Memverifikasi koneksi ke akun Threads...');
  const verifyCode = runCommand('node', ['scripts/threads-token.mjs', '--verify']);
  if (verifyCode !== 0) {
    console.error('\n[Gagal Verifikasi] Pastikan:');
    console.error('  1. Token tidak expired & disalin penuh tanpa spasi.');
    console.error('  2. Akun Threads kamu sudah klik ACCEPT di Settings -> Account -> Website permissions -> Invitations.');
    console.error('Lihat detail langkah 3 di: docs/meta-threads-api-setup.md\n');
    process.exit(1);
  }

  if (finalSecret && (enteredToken || !finalExpires)) {
    console.log('\n[Opsional] Mengupgrade token ke long-lived token (berlaku 60 hari)...');
    const exchangeCode = runCommand('node', ['scripts/threads-token.mjs', '--exchange']);
    if (exchangeCode !== 0) {
      console.log('[Info] Upgrade ke 60 hari dilewati (kemungkinan token sudah long-lived atau secret perlu dicek). Lanjut tarik data...');
    }
  } else if (!finalSecret && !hasTokenAlready) {
    console.log('\n[Info] THREADS_APP_SECRET kosong — token short-lived hanya aktif ~1 jam. Isi secret nanti jika ingin upgrade 60 hari.');
  }

  console.log('\n[4/4] Menarik data post & metrik pertama dari Threads API...');
  const syncCode = runCommand('node', ['scripts/sync-threads.mjs']);
  if (syncCode !== 0) {
    console.error('\n[Gagal Sync] Cek pesan error di atas atau lihat docs/meta-threads-api-setup.md\n');
    process.exit(syncCode);
  }

  printHeader('Setup Selesai! Semua Siap Dipakai');
  console.log('Jalankan perintah berikut untuk membuka dashboard di browser:');
  console.log('  npm run dev\n');
  console.log('Lalu buka: http://localhost:5173\n');
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--check')) {
    runCheckMode();
    return;
  }
  await runInteractiveWizard();
}

main().catch((err) => {
  console.error(`\n[Setup Wizard Error] ${(err && err.message) || err}\n`);
  process.exit(1);
});
