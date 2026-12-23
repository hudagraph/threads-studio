import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTs } from './helpers.mjs';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
const ids = (rows) => rows.map((r) => r.id);

/** Fake browser storage plus a local API whose availability the test controls. */
function fakeBrowser(t) {
  const store = new Map();
  const api = { state: 'up', ideas: [] };
  const original = { window: globalThis.window, fetch: globalThis.fetch };
  globalThis.window = {
    localStorage: {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, v),
      removeItem: (k) => store.delete(k),
    },
  };
  globalThis.fetch = async (url, init) => {
    if (api.state === 'down') throw new TypeError('fetch failed');
    if (!String(url).endsWith('/ideas')) return json([]);
    if (init?.method !== 'PUT') return api.state === 'corrupt' ? json({ error: 'rusak' }, 500) : json(api.ideas);
    if (api.state === 'corrupt') return json({ error: 'rusak' }, 409);
    api.ideas = JSON.parse(init.body);
    return json({ ok: true });
  };
  t.after(() => Object.assign(globalThis, original));
  return api;
}

test('offline edits survive a reload and merge with the file', async (t) => {
  const storage = await loadTs(t, '/src/services/storage.ts');
  const api = fakeBrowser(t);
  api.ideas = [{ id: 'a' }, { id: 'b' }];
  await storage.loadWorkspace();

  api.state = 'down';
  const saved = await storage.saveCollection('ideas', [{ id: 'new' }, { id: 'a', updatedAt: '2026-01-02' }]);
  assert.equal(saved.mode, 'browser-localstorage');

  api.state = 'up';
  api.ideas.push({ id: 'added-on-disk' });
  const { data } = await storage.loadWorkspace();
  assert.deepEqual(ids(data.ideas), ['new', 'a', 'added-on-disk']);
  assert.equal(data.ideas[1].updatedAt, '2026-01-02');
  assert.deepEqual(api.ideas, data.ideas);
});

test('a damaged file is reported and restored from the last good copy', async (t) => {
  const storage = await loadTs(t, '/src/services/storage.ts');
  const api = fakeBrowser(t);
  api.ideas = [{ id: 'a' }, { id: 'b' }];
  await storage.loadWorkspace();

  api.state = 'corrupt';
  const damaged = await storage.loadWorkspace();
  assert.deepEqual(damaged.unreadable, ['ideas']);
  assert.deepEqual(ids(damaged.data.ideas), ['a', 'b']);
  const saved = await storage.saveCollection('ideas', [{ id: 'c' }, ...damaged.data.ideas]);
  assert.equal(saved.mode, 'browser-localstorage');

  api.state = 'up';
  api.ideas = []; // The user moved the damaged file away
  const { data } = await storage.loadWorkspace();
  assert.deepEqual(ids(data.ideas), ['c', 'a', 'b']);
});

test('saving after a failed load keeps items that are only on disk', async (t) => {
  const storage = await loadTs(t, '/src/services/storage.ts');
  const api = fakeBrowser(t);
  api.ideas = [{ id: 'a' }];
  api.state = 'down';
  await storage.loadWorkspace();
  api.state = 'up';
  const saved = await storage.saveCollection('ideas', [{ id: 'new' }]);
  assert.deepEqual(ids(saved.merged), ['new', 'a']);
  assert.deepEqual(ids(api.ideas), ['new', 'a']);
});
