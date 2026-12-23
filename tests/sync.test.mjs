import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { makeSandbox } from './helpers.mjs';

const DAY = 24 * 60 * 60 * 1000;
const metric = (name, value) => ({ name, total_value: { value } });
const oldMetrics = { views: 5000, likes: 100, replies: 9, reposts: 3, quotes: 1, shares: 4 };
const savedPost = {
  id: 'p1', publishedAt: '2026-01-01T00:00:00+0000', permalink: 'x', text: 'halo', mediaType: 'TEXT_POST', metrics: oldMetrics,
};

/** Runs a sync against a fake Meta API. A handler returning undefined means HTTP 400. */
async function runSync(t, sandbox, { insights, account, refresh, now } = {}) {
  sandbox.exists('.env') || sandbox.write('.env', 'THREADS_ACCESS_TOKEN=old\nTHREADS_USER_ID=1\n');
  const tokens = [];
  t.mock.method(globalThis, 'fetch', async (input) => {
    const url = new URL(input);
    tokens.push(url.searchParams.get('access_token'));
    const metrics = url.searchParams.get('metric');
    let body;
    if (url.pathname.endsWith('/refresh_access_token')) body = refresh?.();
    else if (url.pathname.endsWith('/me')) body = { id: '1', username: 'tes' };
    else if (url.pathname.endsWith('/me/threads'))
      body = { data: ['p1', 'p2'].map((id) => ({ id, media_type: 'TEXT_POST', text: id, timestamp: '2026-01-01T00:00:00+0000', permalink: id === 'p1' ? 'x' : 'y' })) };
    else if (url.pathname.endsWith('/threads_insights')) body = account?.(metrics);
    else body = insights?.(metrics);
    return body
      ? new Response(JSON.stringify(body))
      : new Response(JSON.stringify({ error: { message: 'gagal' } }), { status: 400 });
  });
  if (now) t.mock.timers.enable({ apis: ['Date'], now });
  const mod = await import(pathToFileURL(path.join(sandbox.dir, 'scripts/sync-threads.mjs')).href);
  return { result: await mod.syncThreadsData(), tokens };
}

const goodAccount = (m) => ({ data: m.split(',').map((name) => metric(name, 10)) });

test('failed insights keep saved metrics and do not add empty posts', async (t) => {
  const s = makeSandbox(t);
  s.write('data/posts.json', [savedPost]);
  const { result } = await runSync(t, s, { account: goodAccount });
  assert.equal(result.failed, 2);
  assert.deepEqual(s.json('data/posts.json'), [savedPost]);
});

test('a metric missing from the response keeps its saved value, a real 0 is stored', async (t) => {
  const s = makeSandbox(t);
  s.write('data/posts.json', [savedPost]);
  await runSync(t, s, {
    account: goodAccount,
    insights: (m) => (m.includes('shares') ? undefined : { data: [metric('views', 6000), metric('likes', 0)] }),
  });
  const post = s.json('data/posts.json').find((p) => p.id === 'p1');
  assert.deepEqual(post.metrics, { ...oldMetrics, views: 6000, likes: 0 });
});

test('failed account stats never record a fake 0', async (t) => {
  const s = makeSandbox(t);
  const old = [{ id: 'a', date: '2026-01-01', followers: 50, views7d: 700 }];
  s.write('data/snapshots.json', old);
  const none = await runSync(t, s, {});
  assert.equal(none.result.snapshotSaved, false);
  assert.deepEqual(s.json('data/snapshots.json'), old);

  t.mock.restoreAll();
  await runSync(t, s, { account: (m) => (m === 'followers_count' ? goodAccount(m) : undefined) });
  const latest = s.json('data/snapshots.json').at(-1);
  assert.equal(latest.followers, 10);
  assert.equal(latest.views7d, 700);
  assert.equal('views30d' in latest, false);
});

test('snapshot date follows WIB', async (t) => {
  const s = makeSandbox(t);
  await runSync(t, s, { account: goodAccount, now: Date.parse('2026-03-01T18:00:00Z') }); // 01:00 WIB, 2 March
  assert.deepEqual(s.json('data/snapshots.json').map((x) => x.date), ['2026-03-02']);
});

test('token is extended when close to expiry, and a failed refresh is harmless', async (t) => {
  const env = (days) => `THREADS_ACCESS_TOKEN=old\nTHREADS_USER_ID=1\nTHREADS_TOKEN_EXPIRES_AT=${new Date(Date.now() + days * DAY).toISOString()}\n`;
  const refresh = () => ({ access_token: 'fresh', expires_in: 5184000 });
  for (const [days, response, expected] of [[10, refresh, 'fresh'], [10, () => ({}), 'old'], [50, refresh, 'old'], [-1, refresh, 'old']]) {
    const s = makeSandbox(t);
    s.write('.env', env(days));
    const { result, tokens } = await runSync(t, s, { account: goodAccount, refresh: response });
    assert.equal(result.tokenRefreshed, expected === 'fresh');
    assert.equal(tokens.at(-1), expected);
    assert.match(s.read('.env'), new RegExp(`THREADS_ACCESS_TOKEN=${expected}\\n`));
    t.mock.restoreAll();
  }
});

test('audit report escapes pipes in post text', (t) => {
  const s = makeSandbox(t);
  s.write('data/posts.json', [{ ...savedPost, text: 'a | b' }]);
  const run = spawnSync(process.execPath, [path.join(s.dir, 'scripts/generate-audit.mjs')]);
  assert.equal(run.status, 0);
  assert.ok(s.read('reports/audit-latest.md').includes('| a \\| b |'));
});
