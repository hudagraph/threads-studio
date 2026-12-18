import { useEffect, useMemo, useState } from 'react';
import { ArrowDownUp, ExternalLink, X } from 'lucide-react';
import type { GroupBreakdown, MediaType, PostRecord } from '../types/threads';
import {
  computePostRates,
  formatDateShort,
  formatNumber,
  formatPercent,
  getFormatLabel,
  getLengthBucket,
  getQuestionBucket,
  getWibTimeSlot,
  groupByDimension,
} from '../utils/analytics';

interface ContentAuditTabProps {
  posts: PostRecord[];
  searchQuery?: string;
  onClearSearch?: () => void;
  onSelectPost: (post: PostRecord) => void;
}

type SortKey = 'publishedAt' | 'views' | 'engagementRate' | 'replyRate' | 'shares';

const AUDIT_PAGE_SIZE = 20;

export function ContentAuditTab({
  posts,
  searchQuery = '',
  onClearSearch,
  onSelectPost,
}: ContentAuditTabProps) {
  const [mediaFilter, setMediaFilter] = useState<'ALL' | MediaType>('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('views');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, mediaFilter, sortKey, sortAsc]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts
      .filter((p) => {
        if (q && !p.text.toLowerCase().includes(q)) return false;
        if (mediaFilter !== 'ALL' && p.mediaType !== mediaFilter) return false;
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortKey === 'publishedAt') {
          cmp = new Date(a.publishedAt).getTime() - new Date(b.publishedAt).getTime();
        } else if (sortKey === 'views') {
          cmp = (a.metrics.views || 0) - (b.metrics.views || 0);
        } else if (sortKey === 'shares') {
          cmp = (a.metrics.shares || 0) - (b.metrics.shares || 0);
        } else if (sortKey === 'replyRate') {
          cmp = computePostRates(a).replyRate - computePostRates(b).replyRate;
        } else {
          cmp = computePostRates(a).engagementRate - computePostRates(b).engagementRate;
        }
        return sortAsc ? cmp : -cmp;
      });
  }, [posts, searchQuery, mediaFilter, sortKey, sortAsc]);

  const byFormat = useMemo(
    () => groupByDimension(filteredPosts, (p) => getFormatLabel(p.mediaType)),
    [filteredPosts]
  );
  const byTime = useMemo(
    () => groupByDimension(filteredPosts, (p) => getWibTimeSlot(p.publishedAt)),
    [filteredPosts]
  );
  const byLength = useMemo(
    () => groupByDimension(filteredPosts, (p) => getLengthBucket(p.text)),
    [filteredPosts]
  );
  const byQuestion = useMemo(
    () => groupByDimension(filteredPosts, (p) => getQuestionBucket(p.text)),
    [filteredPosts]
  );

  const totalPages = Math.max(1, Math.ceil(filteredPosts.length / AUDIT_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedPosts = useMemo(
    () =>
      filteredPosts.slice(
        (safePage - 1) * AUDIT_PAGE_SIZE,
        safePage * AUDIT_PAGE_SIZE
      ),
    [filteredPosts, safePage]
  );

  function toggleSort(nextKey: SortKey) {
    if (sortKey === nextKey) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(nextKey);
      setSortAsc(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-[#111111]">
            Audit Performa Otomatis
          </h2>
          <p className="text-xs text-zinc-500">
            Seluruh breakdown dihitung otomatis dari data asli API Threads — tanpa perlu tag manual.
          </p>
        </div>
        <span className="rounded-full bg-[#f5f5f7] px-3 py-1.5 text-xs font-semibold text-[#111111]">
          {filteredPosts.length} dari {posts.length} post
        </span>
      </div>

      {/* 4 Automated Breakdown Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <BreakdownCard title="Performa per Format Media" rows={byFormat} />
        <BreakdownCard title="Performa per Jam Posting (WIB)" rows={byTime} />
        <BreakdownCard title="Performa per Panjang Teks" rows={byLength} />
        <BreakdownCard title="Pancingan Diskusi (? vs Pernyataan)" rows={byQuestion} />
      </div>

      {/* Format Filter & Post Table (uses single global search in header) */}
      <div className="rounded-[22px] border border-zinc-200/80 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5 text-xs">
            {(
              [
                ['ALL', 'Semua'],
                ['IMAGE', 'Gambar'],
                ['CAROUSEL_ALBUM', 'Carousel'],
                ['VIDEO', 'Video'],
                ['TEXT_POST', 'Teks'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setMediaFilter(key)}
                className={`rounded-full px-3 py-1.5 font-semibold transition ${
                  mediaFilter === key
                    ? 'bg-[#111111] text-white'
                    : 'bg-[#f5f5f7] text-zinc-600 hover:text-[#111111]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {searchQuery.trim() && (
            <div className="inline-flex items-center gap-2 rounded-full bg-[#f5f5f7] px-3 py-1 text-xs font-semibold text-[#111111]">
              <span>Cari: &quot;{searchQuery.trim()}&quot;</span>
              {onClearSearch && (
                <button
                  onClick={onClearSearch}
                  title="Hapus pencarian"
                  className="rounded-full p-0.5 text-zinc-400 hover:text-[#111111]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-200 text-zinc-500">
                <th className="py-2.5 pr-3 font-semibold">
                  <button
                    onClick={() => toggleSort('publishedAt')}
                    className="inline-flex items-center gap-1 hover:text-[#111111]"
                  >
                    Tanggal <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-2.5 pr-3 font-semibold">Isi Post</th>
                <th className="py-2.5 pr-3 font-semibold">Format</th>
                <th className="py-2.5 pr-3 text-right font-semibold">
                  <button
                    onClick={() => toggleSort('views')}
                    className="inline-flex items-center gap-1 hover:text-[#111111]"
                  >
                    Views <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-2.5 pr-3 text-right font-semibold">
                  <button
                    onClick={() => toggleSort('engagementRate')}
                    className="inline-flex items-center gap-1 hover:text-[#111111]"
                  >
                    ER % <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-2.5 pr-3 text-right font-semibold">
                  <button
                    onClick={() => toggleSort('replyRate')}
                    className="inline-flex items-center gap-1 hover:text-[#111111]"
                  >
                    Reply % <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-2.5 pr-3 text-right font-semibold">
                  <button
                    onClick={() => toggleSort('shares')}
                    className="inline-flex items-center gap-1 hover:text-[#111111]"
                  >
                    Shares <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-2.5 text-right font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {paginatedPosts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-zinc-500">
                    <div>Tidak ada post yang cocok dengan filter saat ini.</div>
                    {(mediaFilter !== 'ALL' || searchQuery.trim()) && (
                      <button
                        type="button"
                        onClick={() => {
                          setMediaFilter('ALL');
                          onClearSearch?.();
                        }}
                        className="mt-3 rounded-xl border border-zinc-200 bg-[#f5f5f7] px-3.5 py-1.5 text-xs font-semibold text-[#111111] transition hover:bg-zinc-200"
                      >
                        Reset Filter
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                paginatedPosts.map((post) => {
                  const rates = computePostRates(post);
                  return (
                    <tr key={post.id} className="align-top transition hover:bg-[#f5f5f7]/70">
                      <td className="py-3.5 pr-3 whitespace-nowrap text-zinc-600">
                        <div>{formatDateShort(post.publishedAt)}</div>
                        <div className="text-[10px] text-zinc-500">
                          {getWibTimeSlot(post.publishedAt).split(' ')[0]}
                        </div>
                      </td>
                      <td className="max-w-md py-3.5 pr-3">
                        <p className="line-clamp-2 font-medium text-[#111111]">{post.text}</p>
                        <div className="mt-1 text-[10px] text-zinc-500">
                          {post.metrics.likes} likes · {post.metrics.replies} replies ·{' '}
                          {post.metrics.reposts} reposts
                        </div>
                      </td>
                      <td className="py-3.5 pr-3 whitespace-nowrap">
                        <span className="rounded-full bg-[#f4f4f6] px-2.5 py-0.5 text-[11px] font-semibold text-zinc-700">
                          {getFormatLabel(post.mediaType)}
                        </span>
                      </td>
                      <td className="py-3.5 pr-3 text-right font-bold text-[#111111]">
                        {formatNumber(post.metrics.views)}
                      </td>
                      <td className="py-3.5 pr-3 text-right font-extrabold text-[#111111]">
                        {formatPercent(rates.engagementRate)}
                      </td>
                      <td className="py-3.5 pr-3 text-right text-zinc-600">
                        {formatPercent(rates.replyRate)}
                      </td>
                      <td className="py-3.5 pr-3 text-right font-semibold text-zinc-700">
                        {formatNumber(post.metrics.shares)}
                      </td>
                      <td className="py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => onSelectPost(post)}
                            className="rounded-lg bg-[#111111] px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-zinc-800"
                          >
                            Detail
                          </button>
                          {post.permalink && (
                            <a
                              href={post.permalink}
                              target="_blank"
                              rel="noreferrer"
                              title="Buka di Threads"
                              className="rounded-lg border border-zinc-200 bg-white p-1.5 text-zinc-500 hover:border-zinc-400 hover:text-[#111111]"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3 text-xs">
            <span className="text-zinc-500">
              Halaman {safePage} dari {totalPages} ({filteredPosts.length} post)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-xl border border-zinc-200 bg-white px-3 py-1.5 font-semibold text-[#111111] transition hover:bg-[#f5f5f7] disabled:opacity-40"
              >
                &larr; Sebelumnya
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-xl border border-zinc-200 bg-white px-3 py-1.5 font-semibold text-[#111111] transition hover:bg-[#f5f5f7] disabled:opacity-40"
              >
                Berikutnya &rarr;
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function BreakdownCard({ title, rows }: { title: string; rows: GroupBreakdown[] }) {
  const maxAvgViews = Math.max(1, ...rows.map((r) => r.avgViews));

  return (
    <div className="rounded-[22px] bg-[#f5f5f7] p-5">
      <h3 className="mb-3.5 text-xs font-extrabold tracking-wide text-[#111111] uppercase">
        {title}
      </h3>
      {rows.length === 0 ? (
        <p className="py-4 text-xs text-zinc-500">Belum ada data pada filter ini.</p>
      ) : (
        <div className="space-y-3">
          {rows.map((r) => {
            const pctWidth = Math.min(100, (r.avgViews / maxAvgViews) * 100);
            return (
              <div key={r.label}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-bold text-[#111111]">
                    {r.label}{' '}
                    <span className="font-medium text-zinc-500">({r.count} post)</span>
                  </span>
                  <span className="font-medium text-zinc-600">
                    {formatNumber(r.avgViews)} avg views · ER {formatPercent(r.avgEr)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200/80">
                  <div
                    className="h-full rounded-full bg-[#111111] transition-all"
                    style={{ width: `${pctWidth}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
