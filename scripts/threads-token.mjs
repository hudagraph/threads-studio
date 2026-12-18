#!/usr/bin/env node
import fs from 'node:fs';
import { ENV_PATH, loadEnv, maskSecret, upsertEnv } from './lib/env.mjs';
import { fetchGraphJson as fetchJson } from './lib/http.mjs';

const GRAPH_BASE = 'https://graph.threads.net';

function printMissingSetup(reason) {
  console.error(`\n[Threads Token] ${reason}`);
  console.error('\nLangkah cepat untuk menghubungkan akun Threads kamu:');
  console.error('  1. Salin .env.example menjadi .env (atau jalankan Copy-Item .env.example .env)');
  console.error('  2. Isi THREADS_APP_ID, THREADS_APP_SECRET, dan THREADS_ACCESS_TOKEN');
  console.error('  3. Ikuti panduan lengkap 5 langkah di: docs/meta-threads-api-setup.md\n');
}

async function verifyToken(env) {
  const token = String(env.THREADS_ACCESS_TOKEN || '').trim();
  if (!token) {
    printMissingSetup(
      fs.existsSync(ENV_PATH)
        ? 'THREADS_ACCESS_TOKEN masih kosong di .env.'
        : 'File .env belum ditemukan di root project.'
    );
    process.exit(1);
  }

  const url = `${GRAPH_BASE}/v1.0/me?fields=id,username,name&access_token=${encodeURIComponent(token)}`;
  const profile = await fetchJson(url);
  const userId = String(profile.id || '');
  const username = profile.username ? `@${profile.username}` : '(unknown)';

  console.log(`Terkoneksi ke Threads: ${username} (user_id: ${userId})`);
  console.log(`Token aktif: ${maskSecret(token)}`);

  if (userId && !String(env.THREADS_USER_ID || '').trim()) {
    upsertEnv({ THREADS_USER_ID: userId });
    console.log(`THREADS_USER_ID (${userId}) otomatis disimpan ke .env.`);
  }
}

async function exchangeLongLivedToken(env) {
  const token = String(env.THREADS_ACCESS_TOKEN || '').trim();
  const appSecret = String(env.THREADS_APP_SECRET || '').trim();

  if (!token) {
    printMissingSetup('THREADS_ACCESS_TOKEN harus diisi sebelum --exchange.');
    process.exit(1);
  }
  if (!appSecret) {
    printMissingSetup('THREADS_APP_SECRET wajib diisi di .env untuk menukar ke long-lived token (60 hari).');
    process.exit(1);
  }

  const params = new URLSearchParams({
    grant_type: 'th_exchange_token',
    client_secret: appSecret,
    access_token: token,
  });

  const data = await fetchJson(`${GRAPH_BASE}/access_token?${params.toString()}`);
  const nextToken = String(data.access_token || '').trim();
  const expiresInSec = Number(data.expires_in) || 60 * 24 * 60 * 60;
  const expiresAt = new Date(Date.now() + expiresInSec * 1000).toISOString();

  upsertEnv({
    THREADS_ACCESS_TOKEN: nextToken,
    THREADS_TOKEN_EXPIRES_AT: expiresAt,
  });

  console.log(`Berhasil upgrade ke long-lived token: ${maskSecret(nextToken)}`);
  console.log(`Berlaku hingga: ${expiresAt}`);
}

async function refreshLongLivedToken(env) {
  const token = String(env.THREADS_ACCESS_TOKEN || '').trim();
  if (!token) {
    printMissingSetup('THREADS_ACCESS_TOKEN masih kosong di .env.');
    process.exit(1);
  }

  const params = new URLSearchParams({
    grant_type: 'th_refresh_token',
    access_token: token,
  });

  const data = await fetchJson(`${GRAPH_BASE}/refresh_access_token?${params.toString()}`);
  const nextToken = String(data.access_token || '').trim();
  const expiresInSec = Number(data.expires_in) || 60 * 24 * 60 * 60;
  const expiresAt = new Date(Date.now() + expiresInSec * 1000).toISOString();

  upsertEnv({
    THREADS_ACCESS_TOKEN: nextToken,
    THREADS_TOKEN_EXPIRES_AT: expiresAt,
  });

  console.log(`Token berhasil di-refresh: ${maskSecret(nextToken)}`);
  console.log(`Berlaku hingga: ${expiresAt}`);
}

async function main() {
  const args = process.argv.slice(2);
  const env = loadEnv();

  try {
    if (args.includes('--exchange')) {
      await exchangeLongLivedToken(env);
    } else if (args.includes('--refresh')) {
      await refreshLongLivedToken(env);
    } else {
      await verifyToken(env);
    }
  } catch (err) {
    console.error(`\n[Threads Token Error] ${(err && err.message) || err}`);
    console.error('Pastikan token belum expired dan akun Threads kamu sudah accept invite Threads Tester.');
    process.exit(1);
  }
}

main();
