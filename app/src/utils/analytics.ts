import type {
  AnalyticsSummary,
  GroupBreakdown,
  MediaType,
  PostRates,
  PostRecord,
  WorkspaceData,
} from '../types/threads';

export const IDEA_MAX_CHARS = 300;

export function safeDiv(numerator: number, denominator: number): number {
  if (!denominator || denominator <= 0 || !Number.isFinite(denominator)) {
    return 0;
  }
  return numerator / denominator;
}

export function computePostRates(post: PostRecord): PostRates {
  const m = post.metrics;
  const views = Math.max(0, Number(m.views) || 0);
  const likes = Math.max(0, Number(m.likes) || 0);
  const replies = Math.max(0, Number(m.replies) || 0);
  const reposts = Math.max(0, Number(m.reposts) || 0);
  const quotes = Math.max(0, Number(m.quotes) || 0);
  const shares = Math.max(0, Number(m.shares) || 0);
  const interactions = likes + replies + reposts + quotes;

  return {
    interactions,
    engagementRate: safeDiv(interactions, views) * 100,
    replyRate: safeDiv(replies, views) * 100,
    repostRate: safeDiv(reposts + quotes, views) * 100,
    shareRate: safeDiv(shares, views) * 100,
  };
}

export function summarizeWorkspace(data: WorkspaceData): AnalyticsSummary {
  const { posts, snapshots } = data;
  const totalPosts = posts.length;
  const totalViews = posts.reduce((sum, p) => sum + (p.metrics.views || 0), 0);
  const totalShares = posts.reduce((sum, p) => sum + (p.metrics.shares || 0), 0);
  const totalInteractions = posts.reduce((sum, p) => sum + computePostRates(p).interactions, 0);

  const avgViews = safeDiv(totalViews, totalPosts);
  const weightedEr = safeDiv(totalInteractions, totalViews) * 100;
  const avgEr = safeDiv(
    posts.reduce((sum, p) => sum + computePostRates(p).engagementRate, 0),
    totalPosts
  );
  const avgReplyRate = safeDiv(
    posts.reduce((sum, p) => sum + computePostRates(p).replyRate, 0),
    totalPosts
  );
  const avgRepostRate = safeDiv(
    posts.reduce((sum, p) => sum + computePostRates(p).repostRate, 0),
    totalPosts
  );

  const sortedSnaps = [...snapshots].sort((a, b) => a.date.localeCompare(b.date));
  const latestSnap = sortedSnaps[sortedSnaps.length - 1];
  const latestFollowers = latestSnap ? latestSnap.followers : null;
  const latestViews7d = latestSnap ? latestSnap.views7d : 0;

  const nowMs = Date.now();
  const sumPostsInDays = (days: number) =>
    posts
      .filter((p) => {
        const ts = new Date(p.publishedAt).getTime();
        return Number.isFinite(ts) && nowMs - ts <= days * 24 * 60 * 60 * 1000;
      })
      .reduce((sum, p) => sum + (p.metrics.views || 0), 0);

  const latestViews30d =
    latestSnap?.views30d && latestSnap.views30d > 0
      ? latestSnap.views30d
      : Math.max(latestViews7d, sumPostsInDays(30));

  const latestViews90d =
    latestSnap?.views90d && latestSnap.views90d > 0
      ? latestSnap.views90d
      : Math.max(latestViews30d, sumPostsInDays(90));

  const followerDelta =
    sortedSnaps.length >= 2
      ? latestSnap.followers - sortedSnaps[0].followers
      : 0;

  return {
    totalPosts,
    totalViews,
    avgViews,
    weightedEr,
    avgEr,
    avgReplyRate,
    avgRepostRate,
    totalInteractions,
    totalShares,
    latestFollowers,
    followerDelta,
    latestViews7d,
    latestViews30d,
    latestViews90d,
  };
}

export function groupByDimension(
  posts: PostRecord[],
  extractor: (post: PostRecord) => string
): GroupBreakdown[] {
  const buckets = new Map<string, PostRecord[]>();

  for (const post of posts) {
    const label = extractor(post) || 'Lainnya';
    const list = buckets.get(label);
    if (list) {
      list.push(post);
    } else {
      buckets.set(label, [post]);
    }
  }

  const results: GroupBreakdown[] = [];
  for (const [label, items] of buckets.entries()) {
    const count = items.length;
    const totalViews = items.reduce((sum, p) => sum + (p.metrics.views || 0), 0);
    const avgViews = safeDiv(totalViews, count);
    const avgEr = safeDiv(
      items.reduce((sum, p) => sum + computePostRates(p).engagementRate, 0),
      count
    );
    const avgReplyRate = safeDiv(
      items.reduce((sum, p) => sum + computePostRates(p).replyRate, 0),
      count
    );
    results.push({ label, count, totalViews, avgViews, avgEr, avgReplyRate });
  }

  return results.sort((a, b) => b.avgViews - a.avgViews || b.avgEr - a.avgEr);
}

export function getFormatLabel(mediaType: MediaType): string {
  switch (mediaType) {
    case 'IMAGE':
      return 'Gambar';
    case 'VIDEO':
      return 'Video';
    case 'CAROUSEL_ALBUM':
      return 'Carousel';
    default:
      return 'Teks';
  }
}

/** Calendar date (YYYY-MM-DD) in WIB, same basis as the synced snapshots. */
export function todayWib(): string {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function getWibTimeSlot(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return 'Tidak diketahui';
  const wib = new Date(d.getTime() + 7 * 60 * 60 * 1000);
  const h = wib.getUTCHours();
  if (h >= 5 && h < 11) return 'Pagi (05–10 WIB)';
  if (h >= 11 && h < 15) return 'Siang (11–14 WIB)';
  if (h >= 15 && h < 18) return 'Sore (15–17 WIB)';
  if (h >= 18 && h < 22) return 'Malam (18–21 WIB)';
  return 'Larut (22–04 WIB)';
}

export function getLengthBucket(text: string): string {
  const len = String(text || '').trim().length;
  if (len < 120) return 'Singkat (<120 kar)';
  if (len <= 280) return 'Sedang (120–280 kar)';
  return 'Panjang (>280 kar)';
}

export function getQuestionBucket(text: string): string {
  return String(text || '').includes('?')
    ? 'Ada Pertanyaan (?)'
    : 'Pernyataan Biasa';
}

export function formatNumber(val: number): string {
  return Math.round(val).toLocaleString('id-ID');
}

export function formatCompact(val: number): string {
  const n = Number(val) || 0;
  if (Math.abs(n) >= 1_000_000) {
    return `${(n / 1_000_000).toFixed(1).replace('.', ',')}m`;
  }
  if (Math.abs(n) >= 1_000) {
    return `${(n / 1_000).toFixed(1).replace('.', ',')}k`;
  }
  return String(Math.round(n));
}

export function formatPercent(val: number): string {
  return `${val.toFixed(2)}%`;
}

export function formatDateShort(isoOrDate: string): string {
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return isoOrDate;
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}
