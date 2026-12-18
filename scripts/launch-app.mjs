#!/usr/bin/env node
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const APP_DIR = path.join(ROOT_DIR, 'app');
const APP_NODE_MODULES = path.join(APP_DIR, 'node_modules');
const VITE_BIN = path.join(APP_NODE_MODULES, 'vite', 'bin', 'vite.js');

const DEFAULT_PORT = 5173;

function parseNodeMajor() {
  const major = Number(String(process.versions.node || '0').split('.')[0]);
  return Number.isFinite(major) ? major : 0;
}

function openBrowser(url) {
  if (process.platform === 'win32') {
    const child = spawn('cmd', ['/c', 'start', '', url], {
      detached: true,
      stdio: 'ignore',
    });
    child.unref();
    return;
  }
  const opener = process.platform === 'darwin' ? 'open' : 'xdg-open';
  const child = spawn(opener, [url], {
    detached: true,
    stdio: 'ignore',
  });
  child.unref();
}

async function isThisStudioRunning(port) {
  try {
    const res = await fetch(`http://localhost:${port}/api/threads/status`, {
      signal: AbortSignal.timeout(1200),
    });
    if (!res.ok) return false;
    const json = await res.json();
    return Boolean(json && typeof json.configured === 'boolean');
  } catch {
    return false;
  }
}

function isPortFree(port) {
  return new Promise((resolve) => {
    const tester = net.createServer();
    tester.once('error', () => resolve(false));
    tester.once('listening', () => {
      tester.close(() => resolve(true));
    });
    tester.listen(port);
  });
}

async function pickAvailablePort(startPort = DEFAULT_PORT) {
  for (let p = startPort; p < startPort + 15; p += 1) {
    if (await isPortFree(p)) return p;
  }
  return startPort;
}

async function waitForServer(url, timeoutMs = 30000) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(1000) });
      if (res.ok) return true;
    } catch {
      // Server still booting
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

async function main() {
  const noOpen = process.argv.includes('--no-open');

  console.log('\n============================================================');
  console.log('  Threads Insight Studio Official API — Launcher');
  console.log('============================================================\n');

  if (parseNodeMajor() < 18) {
    console.error(`[Error] Node.js v${process.versions.node} terlalu lama (butuh >= v18, disarankan v20+ LTS).`);
    console.error('Unduh versi terbaru di https://nodejs.org/');
    process.exit(1);
  }

  if (!fs.existsSync(VITE_BIN)) {
    console.log('[1/2] Dependency belum terpasang. Menjalankan install otomatis...');
    const installRes = spawnSync('npm', ['--prefix', 'app', 'install'], {
      cwd: ROOT_DIR,
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
    if (installRes.status !== 0) {
      console.error('\n[Error] Gagal menginstall dependency dashboard.');
      process.exit(installRes.status || 1);
    }
  }

  // If dashboard is already running on default port, just open browser
  if (await isThisStudioRunning(DEFAULT_PORT)) {
    const url = `http://localhost:${DEFAULT_PORT}`;
    console.log(`[OK] Dashboard sudah berjalan di ${url}`);
    if (!noOpen) {
      console.log('Membuka browser...');
      openBrowser(url);
    }
    return;
  }

  const port = await pickAvailablePort(DEFAULT_PORT);
  const url = `http://localhost:${port}`;

  console.log(`Menyalakan server lokal di ${url} ...`);
  const viteProc = spawn(
    process.execPath,
    [VITE_BIN, '--port', String(port), '--strictPort'],
    {
      cwd: APP_DIR,
      stdio: 'inherit',
    }
  );

  let exited = false;
  viteProc.on('exit', (code) => {
    exited = true;
    process.exit(typeof code === 'number' ? code : 0);
  });

  const forwardStop = () => {
    if (!exited && !viteProc.killed) {
      viteProc.kill('SIGTERM');
    }
  };
  process.on('SIGINT', forwardStop);
  process.on('SIGTERM', forwardStop);

  const ready = await waitForServer(url, 30000);
  if (!ready || exited) {
    console.error('\n[Error] Server lokal gagal siap dalam 30 detik.');
    forwardStop();
    process.exit(1);
  }

  console.log('\n------------------------------------------------------------');
  console.log(`  Dashboard aktif di : ${url}`);
  console.log('  Biarkan jendela ini tetap terbuka selama memakai app.');
  console.log('  Tutup jendela ini (atau tekan Ctrl+C) untuk berhenti.');
  console.log('------------------------------------------------------------\n');

  if (!noOpen) {
    openBrowser(url);
  }
}

main().catch((err) => {
  console.error(`\n[Launcher Error] ${(err && err.message) || err}`);
  process.exit(1);
});
