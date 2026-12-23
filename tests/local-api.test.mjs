import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { importVite, makeSandbox } from './helpers.mjs';

test('local API', async (t) => {
  const s = makeSandbox(t, { withApp: true });
  const { createServer } = await importVite();
  const server = await createServer({
    root: path.join(s.dir, 'app'),
    configFile: path.join(s.dir, 'app/vite.config.ts'),
    cacheDir: path.join(s.dir, 'cache'),
    logLevel: 'error',
    server: { host: '127.0.0.1', port: 5390, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  await server.listen();
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  const put = (body, headers = {}) => fetch(`${base}/api/data/ideas`, { method: 'PUT', body: JSON.stringify(body), headers });

  try {
    await t.test('returns every row unless a limit is given', async () => {
      s.write('data/ideas.json', Array.from({ length: 750 }, (_, i) => ({ id: `i${i}` })));
      assert.equal((await (await fetch(`${base}/api/data/ideas`)).json()).length, 750);
      assert.equal((await (await fetch(`${base}/api/data/ideas?limit=5&offset=748`)).json()).length, 2);
    });

    await t.test('refuses to overwrite a damaged file', async () => {
      for (const damaged of ['[{bad', '{}']) {
        s.write('data/ideas.json', damaged);
        assert.equal((await fetch(`${base}/api/data/ideas`)).status, 500);
        assert.equal((await put([{ id: 'x' }])).status, 409);
        assert.equal(s.read('data/ideas.json'), damaged);
      }
    });

    await t.test('rejects other sites, accepts the dashboard itself', async () => {
      s.write('data/ideas.json', []);
      for (const origin of ['https://evil.example', 'http://127.0.0.1:1', 'null']) {
        for (const url of ['/api/hero-upload', '/api/threads/sync']) {
          const res = await fetch(base + url, { method: 'POST', headers: { Origin: origin }, body: '{}' });
          assert.equal(res.status, 403, `${origin} ${url}`);
        }
      }
      assert.equal((await put([{ id: 'x' }], { Origin: base })).status, 200);
      assert.deepEqual(s.json('data/ideas.json'), [{ id: 'x' }]);
    });

    await t.test('unknown collections are 404', async () => {
      assert.equal((await fetch(`${base}/api/data/constructor`)).status, 404);
    });
  } finally {
    await server.close();
  }
});
