#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ENV_PATH, ROOT_DIR, loadEnv, upsertEnv } from './lib/env.mjs';
import { todayWib } from './lib/date.mjs';
import { fetchGraphJson as fetchApiJson } from './lib/http.mjs';
import { refreshToken, shouldRefreshToken } from './lib/token.mjs';

const GRAPH_V1 = 'https://graph.threads.net/v1.0';
const DATA_DIR = path.join(ROOT_DIR, 'data');
const POSTS_PATH = path.join(DATA_DIR, 'posts.json');
const SNAPSHOTS_PATH = path.join(DATA_DIR, 'snapshots.json');
const PROFILE_PATH = path.join(DATA_DIR, 'profile.json');

export class SetupRequiredError extends Error {
  constructor(message) {
    super(message);
    this.name = 'SetupRequiredError';
  }
}

function readJsonArray(filePath) {
  if (!fs.existsSync(filePath)) return [];
  const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  if (!Array.isArray(parsed)) {
    throw new Error(`${path.basename(filePath)} bukan array JSON. Sync dibatalkan agar isinya tidak tertimpa.`);
  }
  return parsed;
}

function atomicWriteJson(filePath, payload) {
  const json = `${JSON.stringify(payload, null, 2)}\n`;
  const tmpPath = `${filePath}.${process.pid}.tmp`;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(tmpPath, json, 'utf8');
  try {
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    if (err && (err.code === 'EPERM' || err.code === 'EXDEV')) {
      fs.writeFileSync(filePath, json, 'utf8');
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } else {
      throw err;
    }
  }
}

function parseInsightsArray(data) {
  // Only metrics the API actually returned; missing ones keep their previously saved value.
  const result = {};
  for (const item of data || []) {
    const val = item?.total_value?.value ?? item?.values?.[0]?.value;
    if (item?.name && val !== undefined && val !== null) {
      result[item.name] = Number(val) || 0;
    }
  }
  return result;
}

async function fetchPostInsights(mediaId, accessToken) {
  const base = `${GRAPH_V1}/${encodeURIComponent(mediaId)}/insights`;
  const primaryUrl = `${base}?metric=views,likes,replies,reposts,quotes,shares&access_token=${encodeURIComponent(accessToken)}`;

  try {
    const res = await fetchApiJson(primaryUrl);
    return parseInsightsArray(res.data);
  } catch (err) {
    if (err && err.status === 400) {
      const fallbackUrl = `${base}?metric=views,likes,replies,reposts,quotes&access_token=${encodeURIComponent(accessToken)}`;
      const res = await fetchApiJson(fallbackUrl);
      return parseInsightsArray(res.data);
    }
    throw err;
  }
}

async function mapWithConcurrency(items, concurrency, worker) {
  const results = new Array(items.length);
  let cursor = 0;

  async function runWorker() {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      results[idx] = await worker(items[idx], idx);
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, Math.max(1, items.length)) }, () =>
    runWorker()
  );
  await Promise.all(workers);
  return results;
}

function normalizeMediaType(apiMediaType) {
  if (
    apiMediaType === 'TEXT_POST' ||
    apiMediaType === 'IMAGE' ||
    apiMediaType === 'VIDEO' ||
    apiMediaType === 'CAROUSEL_ALBUM'
  ) {
    return apiMediaType;
  }
  return 'TEXT_POST';
}

async function fetchUserThreadsPaged(accessToken, limit) {
  const fields = 'id,media_type,permalink,text,timestamp,is_quote_post,shortcode';
  const pageSize = Math.min(limit, 50);
  let nextUrl = `${GRAPH_V1}/me/threads?fields=${encodeURIComponent(fields)}&limit=${pageSize}&access_token=${encodeURIComponent(accessToken)}`;
  const collected = [];

  while (nextUrl && collected.length < limit) {
    const page = await fetchApiJson(nextUrl);
    const items = Array.isArray(page.data) ? page.data : [];
    for (const item of items) {
      collected.push(item);
      if (collected.length >= limit) break;
    }
    nextUrl = collected.length < limit ? page.paging?.next || '' : '';
  }

  return collected;
}

async function fetchViewsRange(userId, accessToken, startSec, endSec) {
  const url = `${GRAPH_V1}/${encodeURIComponent(userId)}/threads_insights?metric=views&since=${startSec}&until=${endSec}&access_token=${encodeURIComponent(accessToken)}`;
  const res = await fetchApiJson(url);
  const node = (res.data || []).find((d) => d.name === 'views');
  if (!node) throw new Error('Metrik views tidak tersedia');
  const val =
    node?.total_value?.value ??
    (Array.isArray(node?.values)
      ? node.values.reduce((acc, v) => acc + (Number(v.value) || 0), 0)
      : 0);
  return Number(val) || 0;
}

async function fetchViews90d(userId, accessToken, nowSec) {
  const daySec = 24 * 60 * 60;
  try {
    return await fetchViewsRange(userId, accessToken, nowSec - 90 * daySec, nowSec);
  } catch {
    // Fallback: sum 3 slices of 30 days if API caps single query window
    const slices = [
      [nowSec - 90 * daySec, nowSec - 60 * daySec],
      [nowSec - 60 * daySec, nowSec - 30 * daySec],
      [nowSec - 30 * daySec, nowSec],
    ];
    // A partial sum would look like a real drop, so any failed slice fails the whole metric
    let total = 0;
    for (const [s, e] of slices) {
      total += await fetchViewsRange(userId, accessToken, s, e);
    }
    return total;
  }
}

async function fetchAccountSnapshotMetrics(userId, accessToken) {
  const nowSec = Math.floor(Date.now() / 1000);
  const daySec = 24 * 60 * 60;

  // null = could not be fetched (distinct from a real 0)
  let views7d = null;
  let views30d = null;
  let views90d = null;
  let linkClicks = null;
  let followersCount = null;

  try {
    const url = `${GRAPH_V1}/${encodeURIComponent(userId)}/threads_insights?metric=views,clicks&since=${nowSec - 7 * daySec}&until=${nowSec}&access_token=${encodeURIComponent(accessToken)}`;
    const res = await fetchApiJson(url);
    for (const item of res.data || []) {
      const val =
        item?.total_value?.value ??
        (Array.isArray(item?.values)
          ? item.values.reduce((acc, v) => acc + (Number(v.value) || 0), 0)
          : 0);
      if (item.name === 'views') views7d = Number(val) || 0;
      if (item.name === 'clicks') linkClicks = Number(val) || 0;
    }
  } catch {
    // Non-fatal
  }

  if (views7d === null) {
    try {
      views7d = await fetchViewsRange(userId, accessToken, nowSec - 7 * daySec, nowSec);
    } catch {
      // Non-fatal
    }
  }

  try {
    views30d = await fetchViewsRange(userId, accessToken, nowSec - 30 * daySec, nowSec);
  } catch {
    // Non-fatal
  }

  try {
    views90d = await fetchViews90d(userId, accessToken, nowSec);
    if (views30d !== null && views90d < views30d) views90d = views30d;
  } catch {
    // Non-fatal
  }

  try {
    const folUrl = `${GRAPH_V1}/${encodeURIComponent(userId)}/threads_insights?metric=followers_count&access_token=${encodeURIComponent(accessToken)}`;
    const folRes = await fetchApiJson(folUrl);
    const node = (folRes.data || []).find((d) => d.name === 'followers_count');
    const val = node?.total_value?.value ?? node?.values?.[0]?.value;
    if (val !== undefined && val !== null) {
      followersCount = Number(val);
    }
  } catch {
    // Non-fatal
  }

  return { views7d, views30d, views90d, linkClicks, followersCount };
}

export async function syncThreadsData(options = {}) {
  const limit = Math.min(100, Math.max(1, Number(options.limit) || 30));
  const dryRun = Boolean(options.dryRun);

  const env = loadEnv();
  let accessToken = String(env.THREADS_ACCESS_TOKEN || '').trim();
  if (!accessToken) {
    throw new SetupRequiredError(
      fs.existsSync(ENV_PATH)
        ? 'THREADS_ACCESS_TOKEN masih kosong di .env. Isi token dulu sesuai panduan docs/meta-threads-api-setup.md.'
        : 'File .env belum dibuat. Salin .env.example ke .env dan isi kredensial Meta Threads API.'
    );
  }

  // 0. Extend the long-lived token before it expires
  let tokenRefreshed = false;
  if (!dryRun && shouldRefreshToken(env.THREADS_TOKEN_EXPIRES_AT)) {
    try {
      accessToken = (await refreshToken(accessToken)).token;
      tokenRefreshed = true;
    } catch {
      // Non-fatal: the current token is still valid, the next sync tries again
    }
  }

  // 1. Verify profile & user_id
  const meUrl = `${GRAPH_V1}/me?fields=id,username,name,threads_profile_picture_url&access_token=${encodeURIComponent(accessToken)}`;
  const me = await fetchApiJson(meUrl);
  const userId = String(me.id || env.THREADS_USER_ID || '').trim();
  const rawUsername = String(me.username || '').trim();
  const username = rawUsername ? `@${rawUsername}` : '(unknown)';
  const profilePayload = {
    id: userId,
    username: rawUsername,
    name: String(me.name || '').trim(),
    profilePictureUrl: String(me.threads_profile_picture_url || '').trim(),
    syncedAt: new Date().toISOString(),
  };

  if (!dryRun && userId && !String(env.THREADS_USER_ID || '').trim()) {
    upsertEnv({ THREADS_USER_ID: userId });
  }

  // 2. Fetch posts & insights
  const rawNodes = await fetchUserThreadsPaged(accessToken, limit);
  let skipped = 0;
  let failed = 0;

  const enrichedNodes = await mapWithConcurrency(rawNodes, 4, async (node) => {
    if (node.media_type === 'REPOST_FACADE') {
      skipped += 1;
      return { node, insights: null };
    }
    try {
      const insights = await fetchPostInsights(String(node.id), accessToken);
      return { node, insights };
    } catch {
      // Leave the saved post untouched; the next sync picks it up again
      failed += 1;
      return { node, insights: null };
    }
  });

  // 3. Merge into data/posts.json (clean API schema without manual tag clutter)
  const existingPosts = readJsonArray(POSTS_PATH).filter((p) => !p.isSample);
  const workingPosts = existingPosts.map((p) => ({
    id: String(p.id),
    publishedAt: p.publishedAt,
    permalink: p.permalink || '',
    text: p.text || '',
    mediaType: normalizeMediaType(p.mediaType),
    metrics: {
      views: Number(p.metrics?.views) || 0,
      likes: Number(p.metrics?.likes) || 0,
      replies: Number(p.metrics?.replies) || 0,
      reposts: Number(p.metrics?.reposts) || 0,
      quotes: Number(p.metrics?.quotes) || 0,
      shares: Number(p.metrics?.shares) || 0,
    },
  }));

  let added = 0;
  let updated = 0;

  for (const { node, insights } of enrichedNodes) {
    if (!insights) continue;
    const nodeId = String(node.id);
    const permalink = node.permalink || '';
    const existingIdx = workingPosts.findIndex(
      (p) => p.id === nodeId || (permalink && p.permalink && p.permalink === permalink)
    );
    const existing = existingIdx >= 0 ? workingPosts[existingIdx] : undefined;

    const mergedPost = {
      id: nodeId,
      publishedAt: node.timestamp || existing?.publishedAt || new Date().toISOString(),
      permalink: permalink || existing?.permalink || '',
      text: node.text ?? existing?.text ?? '',
      mediaType: normalizeMediaType(node.media_type),
      metrics: {
        views: insights.views ?? existing?.metrics?.views ?? 0,
        likes: insights.likes ?? existing?.metrics?.likes ?? 0,
        replies: insights.replies ?? existing?.metrics?.replies ?? 0,
        reposts: insights.reposts ?? existing?.metrics?.reposts ?? 0,
        quotes: insights.quotes ?? existing?.metrics?.quotes ?? 0,
        shares: insights.shares ?? existing?.metrics?.shares ?? 0,
      },
    };

    if (existingIdx >= 0) {
      workingPosts[existingIdx] = mergedPost;
      updated += 1;
    } else {
      workingPosts.push(mergedPost);
      added += 1;
    }
  }

  workingPosts.sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );

  // 4. Account-level snapshot
  const accountStats = userId
    ? await fetchAccountSnapshotMetrics(userId, accessToken)
    : { views7d: null, views30d: null, views90d: null, linkClicks: null, followersCount: null };

  const workingSnapshots = readJsonArray(SNAPSHOTS_PATH).filter((s) => !s.isSample);
  const today = todayWib();

  const snapIdx = workingSnapshots.findIndex((s) => s.date === today);
  const sameDay = snapIdx >= 0 ? workingSnapshots[snapIdx] : undefined;
  const previous =
    sameDay ??
    workingSnapshots
      .filter((s) => s.date < today)
      .sort((a, b) => a.date.localeCompare(b.date))
      .at(-1);
  // Metrics that failed fall back to the last known value instead of being recorded as 0
  const followers = accountStats.followersCount ?? previous?.followers ?? null;
  const views7d = accountStats.views7d ?? previous?.views7d ?? null;
  const gotFreshStats = accountStats.followersCount !== null || accountStats.views7d !== null;
  const carriedOver = accountStats.followersCount === null || accountStats.views7d === null;
  const snapshotSaved = gotFreshStats && followers !== null && views7d !== null;

  if (snapshotSaved) {
    const nextSnap = {
      id: sameDay?.id ?? `snap_${today.replace(/-/g, '')}`,
      date: today,
      followers,
      views7d,
      views30d: accountStats.views30d ?? sameDay?.views30d,
      views90d: accountStats.views90d ?? sameDay?.views90d,
      linkClicks: accountStats.linkClicks ?? sameDay?.linkClicks,
      notes: carriedOver
        ? 'Auto-synced via Meta Threads API (sebagian angka dari snapshot sebelumnya)'
        : 'Auto-synced via Meta Threads API',
    };

    if (snapIdx >= 0) {
      workingSnapshots[snapIdx] = nextSnap;
    } else {
      workingSnapshots.push(nextSnap);
    }
    workingSnapshots.sort((a, b) => a.date.localeCompare(b.date));
  }

  if (!dryRun) {
    atomicWriteJson(PROFILE_PATH, profilePayload);
    atomicWriteJson(POSTS_PATH, workingPosts);
    if (snapshotSaved) {
      atomicWriteJson(SNAPSHOTS_PATH, workingSnapshots);
    }
  }

  return {
    ok: true,
    dryRun,
    username,
    userId,
    fetched: rawNodes.length,
    added,
    updated,
    skipped,
    failed,
    snapshotSaved,
    tokenRefreshed,
    totalPosts: workingPosts.length,
    followersCount: accountStats.followersCount,
    views7d: accountStats.views7d,
    views30d: accountStats.views30d,
    views90d: accountStats.views90d,
  };
}

function parseCliArgs(argv) {
  const dryRun = argv.includes('--dry-run');
  let limit = 30;
  const limitIdx = argv.indexOf('--limit');
  if (limitIdx >= 0 && argv[limitIdx + 1]) {
    limit = Number(argv[limitIdx + 1]) || 30;
  }
  return { dryRun, limit };
}

async function runCli() {
  const opts = parseCliArgs(process.argv.slice(2));
  try {
    const result = await syncThreadsData(opts);
    console.log(`\n[Sync Threads] Akun ${result.username} (ID: ${result.userId})`);
    console.log(
      `Ditarik: ${result.fetched} item | Baru: ${result.added} | Update: ${result.updated} | Skip repost facade: ${result.skipped}`
    );
    if (result.failed > 0) {
      console.warn(`[Peringatan] Metrik ${result.failed} post gagal ditarik. Angka lama dipertahankan, coba sync lagi nanti.`);
    }
    if (result.snapshotSaved) {
      console.log(`Snapshot hari ini: ${result.followersCount ?? '(gagal ditarik)'} followers | 7d views: ${result.views7d ?? '(gagal ditarik)'}`);
    } else {
      console.warn('[Peringatan] Statistik akun gagal ditarik, snapshot hari ini tidak disimpan.');
    }
    if (result.tokenRefreshed) {
      console.log('Token otomatis diperpanjang.');
    }
    if (result.dryRun) {
      console.log('[DRY RUN] Tidak ada perubahan yang ditulis ke data/*.json.');
    } else {
      console.log(`Total post tersimpan di data/posts.json: ${result.totalPosts}`);
    }
  } catch (err) {
    if (err instanceof SetupRequiredError) {
      console.error(`\n[Setup Diperlukan] ${err.message}`);
      console.error('Lihat panduan lengkap 5 langkah di: docs/meta-threads-api-setup.md\n');
      process.exit(1);
    }
    console.error(`\n[Sync Threads Error] ${(err && err.message) || err}\n`);
    process.exit(1);
  }
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  runCli();
}
