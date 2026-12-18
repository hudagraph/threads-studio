import { ExternalLink, Lightbulb, X } from 'lucide-react';
import type { PostRecord } from '../types/threads';
import {
  computePostRates,
  formatDateShort,
  formatNumber,
  formatPercent,
  getFormatLabel,
  getWibTimeSlot,
} from '../utils/analytics';

interface PostDetailModalProps {
  post: PostRecord;
  onClose: () => void;
  onUseAsIdea: (post: PostRecord) => void;
}

export function PostDetailModal({ post, onClose, onUseAsIdea }: PostDetailModalProps) {
  const rates = computePostRates(post);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-[26px] border border-zinc-200 bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-zinc-100 pb-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base font-extrabold text-[#111111]">Detail Performa Post</span>
            <span className="rounded-full bg-[#f4f4f6] px-2.5 py-0.5 text-[11px] font-semibold text-zinc-700">
              {getFormatLabel(post.mediaType)}
            </span>
            <span className="text-xs text-zinc-400">
              {formatDateShort(post.publishedAt)} · {getWibTimeSlot(post.publishedAt)}
            </span>
          </div>

          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-zinc-400 transition hover:bg-[#f4f4f6] hover:text-[#111111]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Full Post Text */}
        <div className="mb-4 rounded-2xl bg-[#f5f5f7] p-4">
          <p className="whitespace-pre-line text-sm leading-relaxed text-[#111111]">{post.text}</p>
        </div>

        {/* 6-Tile Metrics Strip */}
        <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <MetricTile label="Views" value={formatNumber(post.metrics.views)} />
          <MetricTile label="Engagement Rate" value={formatPercent(rates.engagementRate)} />
          <MetricTile label="Likes" value={formatNumber(post.metrics.likes)} />
          <MetricTile
            label="Replies"
            value={`${formatNumber(post.metrics.replies)} (${formatPercent(rates.replyRate)})`}
          />
          <MetricTile
            label="Repost + Quote"
            value={formatNumber(post.metrics.reposts + post.metrics.quotes)}
          />
          <MetricTile label="Shares" value={formatNumber(post.metrics.shares)} />
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-4">
          <button
            type="button"
            onClick={() => {
              onUseAsIdea(post);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#111111] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-zinc-800"
          >
            <Lightbulb className="h-3.5 w-3.5" /> Jadikan Inspirasi di Bank Ide
          </button>

          {post.permalink && (
            <a
              href={post.permalink}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-xs font-semibold text-[#111111] transition hover:bg-[#f5f5f7]"
            >
              Buka di Threads <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

function MetricTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-[#f5f5f7] px-3.5 py-2.5">
      <div className="text-[11px] font-medium text-zinc-500">{label}</div>
      <div className="mt-0.5 text-sm font-extrabold text-[#111111]">{value}</div>
    </div>
  );
}
