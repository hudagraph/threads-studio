import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '../data');
const PUBLIC_DIR = path.resolve(__dirname, 'public');
const SETTINGS_PATH = path.join(DATA_DIR, 'settings.json');
const CUSTOM_HERO_FILES = [
  'hero-custom.jpg',
  'hero-custom.png',
  'hero-custom.webp',
  'hero-custom.svg',
];

const COLLECTION_FILES: Record<string, string> = {
  posts: 'posts.json',
  snapshots: 'snapshots.json',
  ideas: 'ideas.json',
};

const MAX_BODY_BYTES = 5 * 1024 * 1024;

function atomicWriteJson(filePath: string, payload: unknown): void {
  const json = `${JSON.stringify(payload, null, 2)}\n`;
  const tmpPath = `${filePath}.${process.pid}.tmp`;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(tmpPath, json, 'utf8');
  try {
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'EPERM' || code === 'EXDEV') {
      fs.writeFileSync(filePath, json, 'utf8');
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } else {
      throw err;
    }
  }
}

function findCustomHeroName(): string | undefined {
  return CUSTOM_HERO_FILES.find((filename) => fs.existsSync(path.join(PUBLIC_DIR, filename)));
}

function readSettingsFile(): { heroType: 'custom' | 'preset'; heroPresetId: string } {
  const hasCustom = Boolean(findCustomHeroName());
  const defaults = {
    heroType: hasCustom ? ('custom' as const) : ('preset' as const),
    heroPresetId: 'cat-reach',
  };
  if (!fs.existsSync(SETTINGS_PATH)) return defaults;
  try {
    const parsed = JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf8')) as Record<string, unknown>;
    const heroType = parsed.heroType === 'custom' && hasCustom ? 'custom' : 'preset';
    const heroPresetId =
      typeof parsed.heroPresetId === 'string' && parsed.heroPresetId.trim()
        ? parsed.heroPresetId.trim()
        : 'cat-reach';
    return { heroType, heroPresetId };
  } catch {
    return defaults;
  }
}

function readJsonBody(
  req: IncomingMessage,
  res: ServerResponse,
  onParsed: (parsed: unknown) => void
): void {
  let totalBytes = 0;
  const chunks: Buffer[] = [];

  req.on('data', (chunk: Buffer) => {
    totalBytes += chunk.length;
    if (totalBytes > MAX_BODY_BYTES) {
      res.statusCode = 413;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'Payload exceeds 5MB limit' }));
      req.destroy();
      return;
    }
    chunks.push(chunk);
  });

  req.on('end', () => {
    if (res.writableEnded) return;
    try {
      const rawBody = Buffer.concat(chunks).toString('utf8');
      const parsed = JSON.parse(rawBody);
      onParsed(parsed);
    } catch (err) {
      res.statusCode = 400;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: `Invalid JSON: ${(err as Error).message}` }));
    }
  });
}

/** Browsers send Origin on cross-site writes; only the dashboard itself may call the local API. */
function isForeignOrigin(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin) return req.headers['sec-fetch-site'] === 'cross-site';
  try {
    return new URL(origin).host !== req.headers.host;
  } catch {
    return true;
  }
}

function isReadableCollection(filePath: string): boolean {
  if (!fs.existsSync(filePath)) return true;
  try {
    return Array.isArray(JSON.parse(fs.readFileSync(filePath, 'utf8')));
  } catch {
    return false;
  }
}

function localDataSyncPlugin(): Plugin {
  return {
    name: 'threads-studio-local-data-sync',
    configureServer(server) {
      server.middlewares.use('/api', (req, res, next) => {
        if (!isForeignOrigin(req)) {
          next();
          return;
        }
        res.statusCode = 403;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Permintaan dari situs lain ditolak.' }));
      });

      server.middlewares.use('/api/profile', (req, res, next) => {
        if (req.method !== 'GET') {
          next();
          return;
        }
        const profilePath = path.join(DATA_DIR, 'profile.json');
        let stored: Record<string, unknown> = {};
        if (fs.existsSync(profilePath)) {
          try {
            const parsed = JSON.parse(fs.readFileSync(profilePath, 'utf8'));
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
              stored = parsed as Record<string, unknown>;
            }
          } catch {
            // Fall back to empty defaults if profile.json is malformed
          }
        }

        const customHeroName = findCustomHeroName();

        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            id: typeof stored.id === 'string' ? stored.id : '',
            username: typeof stored.username === 'string' ? stored.username : '',
            name: typeof stored.name === 'string' ? stored.name : '',
            profilePictureUrl:
              typeof stored.profilePictureUrl === 'string' ? stored.profilePictureUrl : '',
            customHeroUrl: customHeroName ? `/${customHeroName}` : null,
            syncedAt: typeof stored.syncedAt === 'string' ? stored.syncedAt : '',
          })
        );
      });

      server.middlewares.use('/api/settings', (req, res, next) => {
        if (req.method === 'GET') {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(readSettingsFile()));
          return;
        }
        if (req.method === 'PUT') {
          readJsonBody(req, res, (parsed) => {
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Invalid settings object' }));
              return;
            }
            const body = parsed as Record<string, unknown>;
            const current = readSettingsFile();
            const rawPreset =
              typeof body.heroPresetId === 'string' ? body.heroPresetId.trim() : '';
            const nextSettings = {
              heroType: body.heroType === 'custom' ? ('custom' as const) : ('preset' as const),
              heroPresetId:
                rawPreset && /^[a-z0-9-]+$/i.test(rawPreset) && rawPreset.length <= 40
                  ? rawPreset
                  : current.heroPresetId,
            };
            atomicWriteJson(SETTINGS_PATH, nextSettings);
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(nextSettings));
          });
          return;
        }
        next();
      });

      server.middlewares.use('/api/hero-upload', (req, res, next) => {
        if (req.method !== 'POST') {
          next();
          return;
        }
        readJsonBody(req, res, (parsed) => {
          const dataUrl =
            parsed && typeof parsed === 'object' && !Array.isArray(parsed)
              ? String((parsed as Record<string, unknown>).dataUrl || '')
              : '';
          const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(
            dataUrl.trim()
          );
          if (!match) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Format gambar tidak valid (gunakan PNG/JPG/WEBP).' }));
            return;
          }
          const rawExt = match[1].toLowerCase();
          const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
          const buf = Buffer.from(match[2], 'base64');
          if (buf.length === 0 || buf.length > MAX_BODY_BYTES) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Ukuran gambar harus di bawah 5MB.' }));
            return;
          }

          fs.mkdirSync(PUBLIC_DIR, { recursive: true });
          for (const filename of CUSTOM_HERO_FILES) {
            const oldPath = path.join(PUBLIC_DIR, filename);
            if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
          }

          const targetName = `hero-custom.${ext}`;
          fs.writeFileSync(path.join(PUBLIC_DIR, targetName), buf);

          const current = readSettingsFile();
          const nextSettings = {
            heroType: 'custom' as const,
            heroPresetId: current.heroPresetId,
          };
          atomicWriteJson(SETTINGS_PATH, nextSettings);

          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              ok: true,
              customHeroUrl: `/${targetName}?v=${Date.now()}`,
              settings: nextSettings,
            })
          );
        });
      });

      server.middlewares.use('/api/data', (req, res, next) => {
        const method = req.method || 'GET';
        const rawPath = (req.url || '/').split('?')[0].replace(/^\/+/, '');
        const collection = rawPath.split('/')[0];

        if (!collection || !Object.hasOwn(COLLECTION_FILES, collection)) {
          res.statusCode = 404;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: `Unknown collection: ${collection || 'empty'}` }));
          return;
        }

        const targetPath = path.join(DATA_DIR, COLLECTION_FILES[collection]);

        if (method === 'GET') {
          try {
            if (!fs.existsSync(targetPath)) {
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json');
              res.setHeader('X-Total-Count', '0');
              res.end('[]');
              return;
            }
            const parsed = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
            if (!Array.isArray(parsed)) {
              throw new Error(`${COLLECTION_FILES[collection]} bukan array JSON`);
            }
            const rows = parsed;
            const queryIdx = (req.url || '').indexOf('?');
            const params = new URLSearchParams(
              queryIdx >= 0 ? (req.url || '').slice(queryIdx + 1) : ''
            );
            const rawOffset = Number(params.get('offset') || 0);
            // No limit = all rows: the dashboard writes back the full collection it loaded
            const rawLimit = params.has('limit') ? Number(params.get('limit')) : rows.length;
            const offset = Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.floor(rawOffset) : 0;
            const limit =
              Number.isFinite(rawLimit) && rawLimit > 0 ? Math.floor(rawLimit) : rows.length;
            const sliced = rows.slice(offset, offset + limit);

            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.setHeader('X-Total-Count', String(rows.length));
            res.end(JSON.stringify(sliced));
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: (err as Error).message }));
          }
          return;
        }

        if (method === 'PUT') {
          readJsonBody(req, res, (parsed) => {
            if (!Array.isArray(parsed)) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Request body must be a JSON array' }));
              return;
            }
            if (!isReadableCollection(targetPath)) {
              res.statusCode = 409;
              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  error: `data/${COLLECTION_FILES[collection]} rusak dan tidak ditimpa. Perbaiki atau pindahkan file itu dulu.`,
                })
              );
              return;
            }
            atomicWriteJson(targetPath, parsed);
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: true, count: parsed.length }));
          });
          return;
        }

        next();
      });

      server.middlewares.use('/api/threads/status', async (req, res, next) => {
        if (req.method !== 'GET') {
          next();
          return;
        }
        try {
          const envModUrl = pathToFileURL(path.resolve(__dirname, '../scripts/lib/env.mjs')).href;
          const { loadEnv } = (await import(envModUrl)) as {
            loadEnv: () => Record<string, string | undefined>;
          };
          const env = loadEnv();
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              configured: Boolean((env.THREADS_ACCESS_TOKEN || '').trim()),
              hasAppSecret: Boolean((env.THREADS_APP_SECRET || '').trim()),
              userId: (env.THREADS_USER_ID || '').trim(),
              tokenExpiresAt: (env.THREADS_TOKEN_EXPIRES_AT || '').trim(),
            })
          );
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: (err as Error).message }));
        }
      });

      server.middlewares.use('/api/threads/sync', async (req, res, next) => {
        if (req.method !== 'POST') {
          next();
          return;
        }
        try {
          const syncModUrl = pathToFileURL(
            path.resolve(__dirname, '../scripts/sync-threads.mjs')
          ).href;
          const { syncThreadsData } = (await import(syncModUrl)) as {
            syncThreadsData: (opts?: { limit?: number }) => Promise<unknown>;
          };
          const summary = await syncThreadsData({ limit: 30 });
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(summary));
        } catch (err) {
          const errorObj = err as Error & { name?: string };
          res.statusCode = errorObj.name === 'SetupRequiredError' ? 400 : 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: errorObj.message }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localDataSyncPlugin()],
  server: {
    port: 5173,
  },
});
