import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NODE_MODULES = path.join(ROOT, 'app', 'node_modules');

export async function importVite() {
  return import(pathToFileURL(path.join(NODE_MODULES, 'vite', 'dist', 'node', 'index.js')).href);
}

/** Throwaway project copy, so tests can never touch the real .env or data/. */
export function makeSandbox(t, { withApp = false } = {}) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'threads-studio-')));
  fs.cpSync(path.join(ROOT, 'scripts'), path.join(dir, 'scripts'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'data'));
  const link = path.join(dir, 'app', 'node_modules');
  if (withApp) {
    fs.mkdirSync(path.join(dir, 'app'));
    fs.copyFileSync(path.join(ROOT, 'app/vite.config.ts'), path.join(dir, 'app/vite.config.ts'));
    fs.symlinkSync(NODE_MODULES, link, 'junction');
  }
  t.after(() => {
    if (withApp) fs.unlinkSync(link); // Remove the link first so cleanup cannot follow it
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return {
    dir,
    write: (name, value) => fs.writeFileSync(path.join(dir, name), typeof value === 'string' ? value : JSON.stringify(value)),
    read: (name) => fs.readFileSync(path.join(dir, name), 'utf8'),
    json: (name) => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')),
    exists: (name) => fs.existsSync(path.join(dir, name)),
  };
}

/** Loads a TypeScript module from app/src. */
export async function loadTs(t, file) {
  const { createServer } = await importVite();
  const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), 'threads-studio-cache-'));
  const server = await createServer({
    root: path.join(ROOT, 'app'),
    configFile: false,
    cacheDir,
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    appType: 'custom',
  });
  t.after(async () => {
    await server.close();
    fs.rmSync(cacheDir, { recursive: true, force: true });
  });
  return server.ssrLoadModule(file);
}
