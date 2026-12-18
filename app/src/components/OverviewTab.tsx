import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Eye,
  FileText,
  Film,
  Flame,
  Image as ImageIcon,
  Layers,
  MessageCircle,
} from 'lucide-react';
import type { AccountProfile, MediaType, PostRecord, WorkspaceData } from '../types/threads';
import {
  computePostRates,
  formatCompact,
  formatDateShort,
  formatNumber,
  formatPercent,
  getFormatLabel,
  getLengthBucket,
  getWibTimeSlot,
  groupByDimension,
  summarizeWorkspace,
} from '../utils/analytics';
import type { ActiveTab } from './Sidebar';

interface OverviewTabProps {
  data: WorkspaceData;
  profile: AccountProfile;
  heroUrl: string;
  apiConfigured?: boolean;
  onEnableDemo?: () => void;
  onOpenApiModal?: () => void;
  onNavigateTab: (tab: ActiveTab) => void;
  onSelectPost: (post: PostRecord) => void;
}

type PostListFilter = 'recent' | 'views' | 'er' | 'shares';
type ChartMetric = 'views' | 'er';

export function OverviewTab({
  data,
  profile,
  heroUrl,
  apiConfigured = false,
  onEnableDemo,
  onOpenApiModal,
  onNavigateTab,
  onSelectPost,
}: OverviewTabProps) {
  const summary = useMemo(() => summarizeWorkspace(data), [data]);
  const [listFilter, setListFilter] = useState<PostListFilter>('recent');
  const [chartMetric, setChartMetric] = useState<ChartMetric>('views');
  const [chartCount, setChartCount] = useState<7 | 12>(7);
  const [viewsRange, setViewsRange] = useState<7 | 30 | 90>(7);

  const displayedPosts = useMemo(() => {
    const base = [...data.posts];
    if (listFilter === 'views') {
      base.sort((a, b) => (b.metrics.views || 0) - (a.metrics.views || 0));
    } else if (listFilter === 'er') {
      base.sort(
        (a, b) => computePostRates(b).engagementRate - computePostRates(a).engagementRate
      );
    } else if (listFilter === 'shares') {
      base.sort((a, b) => (b.metrics.shares || 0) - (a.metrics.shares || 0));
    } else {
      base.sort(
        (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      );
    }
    return base.slice(0, 5);
  }, [data.posts, listFilter]);

  const chartPosts = useMemo(
    () =>
      [...data.posts]
        .sort((a, b) => new Date(a.publishedAt).getTime() - new Date(b.publishedAt).getTime())
        .slice(-chartCount),
    [data.posts, chartCount]
  );

  const autoHighlights = useMemo(() => {
    const topFormat = groupByDimension(data.posts, (p) => getFormatLabel(p.mediaType))[0];
    const topTime = groupByDimension(data.posts, (p) => getWibTimeSlot(p.publishedAt))[0];
    const topLen = groupByDimension(data.posts, (p) => getLengthBucket(p.text))[0];
    return { topFormat, topTime, topLen };
  }, [data.posts]);

  const reachValue =
    viewsRange === 7
      ? summary.latestViews7d || summary.totalViews
      : viewsRange === 30
        ? summary.latestViews30d || summary.totalViews
        : summary.latestViews90d || summary.totalViews;

  const displayName =
    profile.name?.trim() || (profile.username ? `@${profile.username}` : 'Creator');
  const handleLabel = profile.username ? `@${profile.username}` : 'Akun Threads';

  return (
    <div className="grid grid-cols-1 gap-4 lg:h-full xl:grid-cols-12">
      {/* LEFT COLUMN: Hero (300px portrait) + Post List */}
      <div className="flex min-h-0 flex-col gap-4 xl:col-span-7 lg:h-full">
        {/* Hero Greeting Card with 300px Portrait / Illustration */}
        <div className="relative flex shrink-0 flex-col justify-between rounded-[22px] bg-[#f5f5f7] px-6 py-5 sm:mt-7 sm:min-h-[276px] sm:flex-row sm:items-end">
          <div className="z-10 max-w-sm space-y-2 self-center sm:py-2">
            <h2 className="text-2xl font-extrabold tracking-tight text-[#111111] sm:text-[32px]">
              Halo {displayName}!
            </h2>
            <p className="text-xs font-medium text-zinc-500 sm:text-[13px]">
              <span className="font-bold text-[#111111]">{handleLabel}</span> ·{' '}
              {summary.totalPosts} post tersinkron · Avg ER {formatPercent(summary.avgEr)}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-2 text-[11px]">
              <span className="rounded-full bg-white px-3 py-1 font-bold text-[#111111] shadow-2xs">
                Total Views: {formatNumber(summary.totalViews)}
              </span>
              <span className="rounded-full bg-white px-3 py-1 font-bold text-[#111111] shadow-2xs">
                Shares: {formatNumber(summary.totalShares)}
              </span>
              <span className="rounded-full bg-white px-3 py-1 font-bold text-[#111111] shadow-2xs">
                Reply Rate: {formatPercent(summary.avgReplyRate)}
              </span>
            </div>
          </div>

          <div className="mt-3 flex justify-end sm:mt-0 sm:shrink-0">
            <img
              src={heroUrl}
              alt={displayName}
              className="pointer-events-none -mb-5 h-[220px] w-auto object-contain object-bottom mix-blend-multiply select-none sm:-mt-10 sm:h-[300px]"
            />
          </div>
        </div>

        {/* Post List Section */}
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-extrabold tracking-tight text-[#111111]">
              Postingan Threads
            </h3>
            <button
              onClick={() => onNavigateTab('audit')}
              className="text-xs font-semibold text-zinc-500 transition hover:text-[#111111]"
            >
              Audit semua ({data.posts.length}) &rarr;
            </button>
          </div>

          <div className="mb-2.5 flex shrink-0 flex-wrap items-center gap-4 text-xs font-bold">
            {(
              [
                ['recent', 'Terbaru'],
                ['views', 'Views Tertinggi'],
                ['er', 'ER Tertinggi'],
                ['shares', 'Shares Tertinggi'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setListFilter(key)}
                className={`transition ${
                  listFilter === key ? 'text-[#111111]' : 'text-zinc-400 hover:text-zinc-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {displayedPosts.length === 0 ? (
            <div className="flex flex-1 flex-col justify-between gap-3 rounded-[18px] border border-dashed border-zinc-300 bg-[#f5f5f7]/80 p-4">
              <div>
                <div className="text-xs font-extrabold text-[#111111]">
                  Mulai dalam 3 Langkah (Gratis &amp; Lokal di Laptopmu)
                </div>
                <ol className="mt-2 space-y-1 text-[11px] leading-relaxed text-zinc-600">
                  <li>
                    <span className="font-bold text-[#111111]">1.</span> Buat App gratis di Meta
                    Developers &amp; accept undangan <strong>Threads Tester</strong> (lihat{' '}
                    <code className="font-semibold text-[#111111]">
                      docs/meta-threads-api-setup.md
                    </code>
                    ).
                  </li>
                  <li>
                    <span className="font-bold text-[#111111]">2.</span> Jalankan{' '}
                    <code className="rounded bg-white px-1.5 py-0.5 font-semibold text-[#111111]">
                      npm run setup
                    </code>{' '}
                    di terminal — wizard otomatis isi <code className="text-[#111111]">.env</code>{' '}
                    &amp; tarik data pertamamu.
                  </li>
                  <li>
                    <span className="font-bold text-[#111111]">3.</span>{' '}
                    {apiConfigured
                      ? 'Token sudah aktif! Klik tombol Sync Threads di kanan atas untuk menarik post.'
                      : 'Setelah terhubung, klik Sync Threads kapan saja untuk memperbarui insight.'}
                  </li>
                </ol>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {onEnableDemo && (
                  <button
                    type="button"
                    onClick={onEnableDemo}
                    className="rounded-xl bg-[#111111] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800"
                  >
                    Coba Data Demo
                  </button>
                )}
                {onOpenApiModal && (
                  <button
                    type="button"
                    onClick={onOpenApiModal}
                    className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#111111] transition hover:bg-zinc-100"
                  >
                    Panduan Setup API
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-0.5">
              {displayedPosts.map((post) => {
                const rates = computePostRates(post);
                const headline = post.text.split('\n')[0]?.trim() || post.text;
                return (
                  <div
                    key={post.id}
                    className="flex flex-wrap items-center justify-between gap-2.5 rounded-[16px] bg-[#f5f5f7] px-3.5 py-2.5 transition hover:bg-[#eceef1]"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#111111] shadow-2xs">
                        <MediaIcon type={post.mediaType} />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-[#111111]">
                          {headline}
                        </div>
                        <div className="truncate text-[11px] text-zinc-500">
                          {getFormatLabel(post.mediaType)} · {formatDateShort(post.publishedAt)}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-3.5 text-xs font-semibold text-[#111111]">
                      <span className="inline-flex items-center gap-1 text-zinc-700" title="Views">
                        <Eye className="h-3.5 w-3.5 text-zinc-500" />
                        {formatCompact(post.metrics.views)}
                      </span>
                      <span
                        className="inline-flex items-center gap-1 text-zinc-700"
                        title="Engagement Rate"
                      >
                        <Flame className="h-3.5 w-3.5 text-zinc-500" />
                        {rates.engagementRate.toFixed(1).replace('.', ',')}%
                      </span>
                      <span
                        className="hidden items-center gap-1 text-zinc-700 sm:inline-flex"
                        title="Replies"
                      >
                        <MessageCircle className="h-3.5 w-3.5 text-zinc-500" />
                        {post.metrics.replies}
                      </span>
                      <button
                        onClick={() => onSelectPost(post)}
                        className="rounded-xl bg-[#111111] px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-zinc-800"
                      >
                        Detail
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT COLUMN: Big Stats + Smooth Bezier Chart + Insight Otomatis */}
      <div className="flex min-h-0 flex-col gap-3.5 xl:col-span-5 lg:h-full">
        {/* 2 Big Monochrome Stat Cards */}
        <div className="grid shrink-0 grid-cols-2 gap-3.5">
          <div className="flex items-center gap-3 rounded-[20px] bg-[#f5f5f7] px-4 py-3.5">
            <span className="text-3xl font-extrabold tracking-tight text-[#111111] sm:text-[34px]">
              {summary.latestFollowers !== null ? formatCompact(summary.latestFollowers) : '—'}
            </span>
            <div className="text-xs leading-tight font-medium text-zinc-500">
              <div>Followers</div>
              <div className="font-semibold text-zinc-700">{handleLabel}</div>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-[20px] bg-[#f5f5f7] px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-zinc-500">
                Views {viewsRange} Hari
              </span>
              <div className="flex items-center gap-0.5 rounded-full bg-white p-0.5 shadow-2xs">
                {([7, 30, 90] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setViewsRange(r)}
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold transition ${
                      viewsRange === r
                        ? 'bg-[#111111] text-white'
                        : 'text-zinc-500 hover:text-[#111111]'
                    }`}
                  >
                    {r}h
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold tracking-tight text-[#111111] sm:text-[34px]">
                {formatCompact(reachValue)}
              </span>
              <span className="text-[11px] font-medium text-zinc-500">akun</span>
            </div>
          </div>
        </div>

        {/* Statistik Kamu */}
        <div className="flex min-h-0 flex-1 flex-col rounded-[20px] border border-zinc-100 bg-white p-4 shadow-[0_4px_20px_rgba(0,0,0,0.03)]">
          <div className="mb-1.5 flex shrink-0 items-center justify-between gap-2">
            <h3 className="text-base font-extrabold tracking-tight text-[#111111]">
              Statistik Kamu
            </h3>
            <select
              value={chartCount}
              onChange={(e) => setChartCount(Number(e.target.value) as 7 | 12)}
              className="rounded-xl bg-[#f5f5f7] px-2.5 py-1 text-[11px] font-semibold text-[#111111] focus:outline-none"
            >
              <option value={7}>7 Post Terakhir</option>
              <option value={12}>12 Post Terakhir</option>
            </select>
          </div>

          <div className="mb-2 flex shrink-0 items-center gap-4 text-xs font-bold">
            <button
              onClick={() => setChartMetric('views')}
              className={chartMetric === 'views' ? 'text-[#111111]' : 'text-zinc-400 hover:text-zinc-700'}
            >
              Views / Reach
            </button>
            <button
              onClick={() => setChartMetric('er')}
              className={chartMetric === 'er' ? 'text-[#111111]' : 'text-zinc-400 hover:text-zinc-700'}
            >
              Engagement Rate
            </button>
          </div>

          <div className="min-h-0 flex-1">
            {chartPosts.length === 0 ? (
              <div className="flex h-full min-h-[150px] items-center justify-center rounded-2xl bg-[#f5f5f7] text-xs text-zinc-500">
                Belum ada post untuk divisualisasikan.
              </div>
            ) : (
              <SmoothSplineChart posts={chartPosts} metric={chartMetric} />
            )}
          </div>
        </div>

        {/* Insight Otomatis Summary Card */}
        <div className="shrink-0 rounded-[20px] bg-[#f5f5f7] p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <h3 className="text-sm font-extrabold tracking-tight text-[#111111]">
              Pola Terbaik Saat Ini
            </h3>
            <button
              onClick={() => onNavigateTab('audit')}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#111111] hover:underline"
            >
              Detail Audit <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2 text-[11px]">
            <InsightMiniTile
              label="Format"
              value={autoHighlights.topFormat?.label || '—'}
              sub={
                autoHighlights.topFormat
                  ? `${formatCompact(autoHighlights.topFormat.avgViews)} avg`
                  : ''
              }
            />
            <InsightMiniTile
              label="Jam WIB"
              value={autoHighlights.topTime?.label.split(' ')[0] || '—'}
              sub={
                autoHighlights.topTime
                  ? `${formatCompact(autoHighlights.topTime.avgViews)} avg`
                  : ''
              }
            />
            <InsightMiniTile
              label="Panjang Teks"
              value={autoHighlights.topLen?.label.split(' ')[0] || '—'}
              sub={
                autoHighlights.topLen
                  ? `${formatCompact(autoHighlights.topLen.avgViews)} avg`
                  : ''
              }
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function InsightMiniTile({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-xl bg-white px-3 py-2 shadow-2xs">
      <div className="text-[10px] font-medium text-zinc-400">{label}</div>
      <div className="truncate font-extrabold text-[#111111]">{value}</div>
      {sub && <div className="text-[10px] font-semibold text-zinc-500">{sub}</div>}
    </div>
  );
}

function MediaIcon({ type }: { type: MediaType }) {
  if (type === 'IMAGE') return <ImageIcon className="h-4 w-4" strokeWidth={2} />;
  if (type === 'VIDEO') return <Film className="h-4 w-4" strokeWidth={2} />;
  if (type === 'CAROUSEL_ALBUM') return <Layers className="h-4 w-4" strokeWidth={2} />;
  return <FileText className="h-4 w-4" strokeWidth={2} />;
}

function SmoothSplineChart({
  posts,
  metric,
}: {
  posts: PostRecord[];
  metric: ChartMetric;
}) {
  const width = 460;
  const height = 190;
  const padLeft = 24;
  const padRight = 24;
  const padTop = 34;
  const padBottom = 24;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const rawValues = posts.map((p) =>
    metric === 'views' ? p.metrics.views || 0 : computePostRates(p).engagementRate
  );
  const maxVal = Math.max(metric === 'views' ? 10 : 1, ...rawValues);

  const points = posts.map((p, i) => {
    const val = rawValues[i];
    const x =
      posts.length === 1
        ? padLeft + plotW / 2
        : padLeft + (i / (posts.length - 1)) * plotW;
    const y = padTop + plotH - (val / maxVal) * plotH;
    const label = p.publishedAt.slice(5, 10).replace('-', '/');
    const formattedVal =
      metric === 'views' ? formatCompact(val) : `${val.toFixed(1).replace('.', ',')}%`;
    return { x, y, val, label, formattedVal, id: p.id };
  });

  let pathD = '';
  if (points.length === 1) {
    pathD = `M ${points[0].x} ${points[0].y}`;
  } else {
    pathD = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i += 1) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const midX = (p0.x + p1.x) / 2;
      pathD += ` C ${midX} ${p0.y}, ${midX} ${p1.y}, ${p1.x} ${p1.y}`;
    }
  }

  return (
    <div className="h-full w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="xMidYMid meet"
        className="h-full max-h-[240px] min-h-[160px] w-full min-w-[320px]"
      >
        <defs>
          <filter id="pillShadow" x="-20%" y="-20%" width="140%" height="160%">
            <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#000000" floodOpacity="0.09" />
          </filter>
        </defs>

        {[0, 0.33, 0.66, 1].map((step) => {
          const y = padTop + plotH - step * plotH;
          return (
            <line
              key={step}
              x1={padLeft}
              x2={width - padRight}
              y1={y}
              y2={y}
              stroke="#ededf0"
              strokeWidth={1}
            />
          );
        })}

        {points.length > 1 && (
          <path
            d={pathD}
            fill="none"
            stroke="#111111"
            strokeWidth={2.3}
            strokeLinecap="round"
          />
        )}

        {points.map((pt, idx) => {
          const showLabel =
            points.length <= 8 ||
            idx === 0 ||
            idx === points.length - 1 ||
            pt.val === maxVal ||
            idx % 2 === 0;
          const badgeW = Math.max(34, pt.formattedVal.length * 7 + 12);
          const badgeY = Math.max(4, pt.y - 26);

          return (
            <g key={pt.id}>
              {showLabel && (
                <g filter="url(#pillShadow)">
                  <rect
                    x={pt.x - badgeW / 2}
                    y={badgeY}
                    width={badgeW}
                    height={19}
                    rx={6.5}
                    fill="#ffffff"
                  />
                  <text
                    x={pt.x}
                    y={badgeY + 12.5}
                    textAnchor="middle"
                    className="fill-[#111111] text-[10px] font-bold"
                  >
                    {pt.formattedVal}
                  </text>
                </g>
              )}

              <circle
                cx={pt.x}
                cy={pt.y}
                r={4}
                fill="#111111"
                stroke="#ffffff"
                strokeWidth={2}
              >
                <title>{`${pt.label}: ${pt.formattedVal}`}</title>
              </circle>

              <text
                x={pt.x}
                y={height - 5}
                textAnchor="middle"
                className="fill-zinc-400 text-[10px] font-medium"
              >
                {pt.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
