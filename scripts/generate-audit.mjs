#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const DATA_DIR = path.join(ROOT_DIR, 'data');
const REPORT_PATH = path.join(ROOT_DIR, 'reports', 'audit-latest.md');

function readJsonArray(filename) {
  const fullPath = path.join(DATA_DIR, filename);
  if (!fs.existsSync(fullPath)) return [];
  const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  return Array.isArray(parsed) ? parsed : [];
}

function readProfile() {
  const fullPath = path.join(DATA_DIR, 'profile.json');
  if (!fs.existsSync(fullPath)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function safeDiv(num, den) {
  if (!den || den <= 0) return 0;
  return num / den;
}

function computeRates(post) {
  const m = post.metrics || {};
  const views = Number(m.views) || 0;
  const likes = Number(m.likes) || 0;
  const replies = Number(m.replies) || 0;
  const reposts = Number(m.reposts) || 0;
  const quotes = Number(m.quotes) || 0;
  const shares = Number(m.shares) || 0;
  const interactions = likes + replies + reposts + quotes;

  return {
    views,
    shares,
    interactions,
    engagementRate: safeDiv(interactions, views) * 100,
    replyRate: safeDiv(replies, views) * 100,
  };
}

function formatPct(val) {
  return `${val.toFixed(2)}%`;
}

function formatNum(val) {
  return Math.round(val).toLocaleString('id-ID');
}

function getWibSlot(isoDate) {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Tidak diketahui';
  const wibDate = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const h = wibDate.getUTCHours();
  if (h >= 5 && h < 11) return 'Pagi (05–10 WIB)';
  if (h >= 11 && h < 15) return 'Siang (11–14 WIB)';
  if (h >= 15 && h < 18) return 'Sore (15–17 WIB)';
  if (h >= 18 && h < 22) return 'Malam (18–21 WIB)';
  return 'Larut (22–04 WIB)';
}

function getLengthBucket(text) {
  const len = String(text || '').trim().length;
  if (len < 120) return 'Singkat (<120 kar)';
  if (len <= 280) return 'Sedang (120–280 kar)';
  return 'Panjang (>280 kar)';
}

function getQuestionBucket(text) {
  return String(text || '').includes('?') ? 'Mengandung Pertanyaan (?)' : 'Pernyataan Biasa';
}

function groupPosts(posts, keyFn) {
  const map = new Map();
  for (const post of posts) {
    const key = keyFn(post) || 'Lainnya';
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(post);
  }

  const rows = [];
  for (const [label, items] of map.entries()) {
    const count = items.length;
    const totalViews = items.reduce((acc, p) => acc + (p.metrics?.views || 0), 0);
    const avgViews = safeDiv(totalViews, count);
    const avgEr = safeDiv(
      items.reduce((acc, p) => acc + computeRates(p).engagementRate, 0),
      count
    );
    const avgReplyRate = safeDiv(
      items.reduce((acc, p) => acc + computeRates(p).replyRate, 0),
      count
    );
    rows.push({ label, count, totalViews, avgViews, avgEr, avgReplyRate });
  }

  rows.sort((a, b) => b.avgViews - a.avgViews || b.avgEr - a.avgEr);
  return rows;
}

function renderBreakdownTable(title, rows) {
  const lines = [
    `### ${title}`,
    '',
    '| Kategori | Post | Total Views | Avg Views | Avg ER % | Avg Reply Rate % |',
    '| :--- | :---: | :---: | :---: | :---: | :---: |',
  ];
  for (const r of rows) {
    lines.push(
      `| ${r.label} | ${r.count} | ${formatNum(r.totalViews)} | ${formatNum(r.avgViews)} | ${formatPct(r.avgEr)} | ${formatPct(r.avgReplyRate)} |`
    );
  }
  lines.push('');
  return lines.join('\n');
}

function truncateText(str, max = 60) {
  const clean = String(str || '').replace(/\s+/g, ' ').trim();
  const short = clean.length <= max ? clean : `${clean.slice(0, max - 1)}…`;
  return short.replace(/\\/g, '\\\\').replace(/\|/g, '\\|'); // Keep Markdown table cells intact
}

function main() {
  const posts = readJsonArray('posts.json').filter((p) => !p.isSample);
  const snapshots = readJsonArray('snapshots.json').filter((s) => !s.isSample);
  const profile = readProfile();
  const accountLabel = profile?.username ? `@${profile.username}` : 'Akun Threads';
  const generatedAt = new Date().toISOString();

  if (posts.length === 0) {
    fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true });
    fs.writeFileSync(
      REPORT_PATH,
      `# Laporan Audit Threads — ${accountLabel}\n\n- **Generated at:** ${generatedAt}\n- Belum ada data post. Jalankan \`npm run sync\` terlebih dahulu.\n`,
      'utf8'
    );
    console.log('Belum ada data post di data/posts.json.');
    return;
  }

  const totalViews = posts.reduce((acc, p) => acc + (p.metrics?.views || 0), 0);
  const totalShares = posts.reduce((acc, p) => acc + (p.metrics?.shares || 0), 0);
  const totalInteractions = posts.reduce((acc, p) => acc + computeRates(p).interactions, 0);
  const avgViews = safeDiv(totalViews, posts.length);
  const weightedEr = safeDiv(totalInteractions, totalViews) * 100;
  const avgEr = safeDiv(
    posts.reduce((acc, p) => acc + computeRates(p).engagementRate, 0),
    posts.length
  );
  const avgReplyRate = safeDiv(
    posts.reduce((acc, p) => acc + computeRates(p).replyRate, 0),
    posts.length
  );

  const byViews = [...posts].sort((a, b) => (b.metrics?.views || 0) - (a.metrics?.views || 0));
  const meaningfulPosts = posts.filter((p) => (p.metrics?.views || 0) >= 50);
  const erPool = meaningfulPosts.length > 0 ? meaningfulPosts : posts;
  const byEr = [...erPool].sort(
    (a, b) => computeRates(b).engagementRate - computeRates(a).engagementRate
  );
  const byShares = [...posts].sort((a, b) => (b.metrics?.shares || 0) - (a.metrics?.shares || 0));

  const sortedSnapshots = [...snapshots].sort((a, b) => a.date.localeCompare(b.date));
  const latestSnap = sortedSnapshots[sortedSnapshots.length - 1];
  const firstSnap = sortedSnapshots[0];
  const followerDelta =
    sortedSnapshots.length >= 2 ? latestSnap.followers - firstSnap.followers : 0;

  const lines = [
    `# Laporan Audit Otomatis Threads — ${accountLabel}`,
    '',
    `- **Generated at:** ${generatedAt}`,
    `- **Total Post Dianalisis:** ${posts.length}`,
    '',
    '---',
    '',
    '## 1. Ringkasan KPI Utama',
    '',
    '| Metrik | Nilai |',
    '| :--- | :--- |',
    `| Total Views | ${formatNum(totalViews)} |`,
    `| Rata-rata Views / Post | ${formatNum(avgViews)} |`,
    `| Weighted Engagement Rate | ${formatPct(weightedEr)} |`,
    `| Average ER / Post | ${formatPct(avgEr)} |`,
    `| Average Reply Rate | ${formatPct(avgReplyRate)} |`,
    `| Total Interaksi (Likes + Replies + Reposts + Quotes) | ${formatNum(totalInteractions)} |`,
    `| Total Shares | ${formatNum(totalShares)} |`,
    `| Follower Terkini | ${latestSnap ? `${formatNum(latestSnap.followers)} (${followerDelta >= 0 ? '+' : ''}${formatNum(followerDelta)} sejak ${firstSnap.date})` : 'Belum ada snapshot'} |`,
    '',
    '---',
    '',
    '## 2. Top 5 Post (Berdasarkan Views)',
    '',
    '| Tanggal | Format | Views | Likes | Replies | Reposts | Shares | Cuplikan |',
    '| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |',
  ];

  for (const post of byViews.slice(0, 5)) {
    const m = post.metrics || {};
    lines.push(
      `| ${String(post.publishedAt || '').slice(0, 10)} | ${post.mediaType} | ${formatNum(m.views || 0)} | ${formatNum(m.likes || 0)} | ${formatNum(m.replies || 0)} | ${formatNum(m.reposts || 0)} | ${formatNum(m.shares || 0)} | ${truncateText(post.text)} |`
    );
  }

  lines.push(
    '',
    '## 3. Top 5 Post (Berdasarkan Engagement Rate, min. 50 views)',
    '',
    '| Tanggal | Format | Views | ER % | Reply Rate % | Cuplikan |',
    '| :--- | :--- | :---: | :---: | :---: | :--- |'
  );
  for (const post of byEr.slice(0, 5)) {
    const r = computeRates(post);
    lines.push(
      `| ${String(post.publishedAt || '').slice(0, 10)} | ${post.mediaType} | ${formatNum(r.views)} | ${formatPct(r.engagementRate)} | ${formatPct(r.replyRate)} | ${truncateText(post.text)} |`
    );
  }

  if (byShares[0] && (byShares[0].metrics?.shares || 0) > 0) {
    lines.push(
      '',
      '## 4. Top Post Paling Banyak Di-Share',
      '',
      '| Tanggal | Format | Shares | Views | Cuplikan |',
      '| :--- | :--- | :---: | :---: | :--- |'
    );
    for (const post of byShares.filter((p) => (p.metrics?.shares || 0) > 0).slice(0, 5)) {
      lines.push(
        `| ${String(post.publishedAt || '').slice(0, 10)} | ${post.mediaType} | ${formatNum(post.metrics?.shares || 0)} | ${formatNum(post.metrics?.views || 0)} | ${truncateText(post.text)} |`
      );
    }
  }

  lines.push('', '---', '', '## 5. Breakdown Otomatis (Tanpa Tag Manual)', '');
  lines.push(renderBreakdownTable('Performa per Format Media', groupPosts(posts, (p) => p.mediaType)));
  lines.push(renderBreakdownTable('Performa per Slot Jam Posting (WIB)', groupPosts(posts, (p) => getWibSlot(p.publishedAt))));
  lines.push(renderBreakdownTable('Performa per Panjang Teks', groupPosts(posts, (p) => getLengthBucket(p.text))));
  lines.push(renderBreakdownTable('Pancingan Diskusi (? vs Pernyataan)', groupPosts(posts, (p) => getQuestionBucket(p.text))));

  fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true });
  fs.writeFileSync(REPORT_PATH, `${lines.join('\n')}\n`, 'utf8');
  console.log(`Laporan audit otomatis dibuat: reports/audit-latest.md (${posts.length} post)`);
}

main();
