import { useMemo, useState } from 'react';
import { Eye, Plus, Share2, Trash2, TrendingUp, Users } from 'lucide-react';
import type { AccountSnapshot, WorkspaceData } from '../types/threads';
import {
  formatCompact,
  formatDateShort,
  formatNumber,
  summarizeWorkspace,
} from '../utils/analytics';

interface GrowthTabProps {
  data: WorkspaceData;
  onAddSnapshot: (snap: AccountSnapshot) => void;
  onDeleteSnapshot: (id: string) => void;
}

export function GrowthTab({ data, onAddSnapshot, onDeleteSnapshot }: GrowthTabProps) {
  const summary = useMemo(() => summarizeWorkspace(data), [data]);
  const sortedSnapshots = useMemo(
    () => [...data.snapshots].sort((a, b) => a.date.localeCompare(b.date)),
    [data.snapshots]
  );

  const [chartMode, setChartMode] = useState<'followers' | 'views7d'>('followers');
  const [viewsRange, setViewsRange] = useState<7 | 30 | 90>(7);
  const [showManualForm, setShowManualForm] = useState(false);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [followers, setFollowers] = useState(summary.latestFollowers || 0);
  const [views7d, setViews7d] = useState(summary.latestViews7d || 0);

  function handleQuickAdd(e: React.FormEvent) {
    e.preventDefault();
    onAddSnapshot({
      id: `snap_${date.replace(/-/g, '')}_${Date.now().toString(36)}`,
      date,
      followers: Math.max(0, followers),
      views7d: Math.max(0, views7d),
      notes: 'Manual snapshot',
    });
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-extrabold tracking-tight text-[#111111]">
          Growth &amp; Jangkauan Akun
        </h2>
        <p className="text-xs text-zinc-500">
          Setiap kali klik <strong>Sync Threads</strong>, snapshot harian otomatis tercatat di sini.
        </p>
      </div>

      {/* 3 Clean KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-[20px] bg-[#f5f5f7] p-5">
          <div className="mb-1 flex items-center justify-between text-xs font-semibold text-zinc-500">
            <span>Followers Terkini</span>
            <Users className="h-4 w-4 text-[#111111]" />
          </div>
          <div className="text-3xl font-extrabold text-[#111111]">
            {summary.latestFollowers !== null ? formatNumber(summary.latestFollowers) : '—'}
          </div>
          <p className="mt-1 text-[11px] text-zinc-500">
            {sortedSnapshots.length >= 2
              ? `${summary.followerDelta >= 0 ? '+' : ''}${formatNumber(summary.followerDelta)} sejak ${sortedSnapshots[0].date}`
              : 'Butuh min. 2 tanggal snapshot untuk delta'}
          </p>
        </div>

        <div className="rounded-[20px] bg-[#f5f5f7] p-5">
          <div className="mb-1 flex items-center justify-between text-xs font-semibold text-zinc-500">
            <span>Views {viewsRange} Hari (Akun)</span>
            <div className="flex items-center gap-1">
              <div className="flex items-center gap-0.5 rounded-full bg-white p-0.5 shadow-2xs">
                {([7, 30, 90] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setViewsRange(r)}
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
                      viewsRange === r
                        ? 'bg-[#111111] text-white'
                        : 'text-zinc-500 hover:text-[#111111]'
                    }`}
                  >
                    {r}h
                  </button>
                ))}
              </div>
              <Eye className="ml-1 h-4 w-4 text-[#111111]" />
            </div>
          </div>
          <div className="text-3xl font-extrabold text-[#111111]">
            {formatNumber(
              viewsRange === 7
                ? summary.latestViews7d || summary.totalViews
                : viewsRange === 30
                  ? summary.latestViews30d || summary.totalViews
                  : summary.latestViews90d || summary.totalViews
            )}
          </div>
          <p className="mt-1 text-[11px] text-zinc-500">
            Total dari {summary.totalPosts} post: {formatNumber(summary.totalViews)} views
          </p>
        </div>

        <div className="rounded-[20px] bg-[#111111] p-5 text-white">
          <div className="mb-1 flex items-center justify-between text-xs font-semibold text-zinc-300">
            <span>Interaksi &amp; Shares</span>
            <Share2 className="h-4 w-4 text-white" />
          </div>
          <div className="text-3xl font-extrabold text-white">
            {formatNumber(summary.totalInteractions + summary.totalShares)}
          </div>
          <p className="mt-1 text-[11px] text-zinc-300">
            {formatNumber(summary.totalInteractions)} interaksi · {formatNumber(summary.totalShares)}{' '}
            shares
          </p>
        </div>
      </div>

      {/* Growth Curve + Snapshot List */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        <div className="rounded-[22px] border border-zinc-200/80 bg-white p-5 lg:col-span-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#111111]" />
              <h3 className="text-base font-extrabold text-[#111111]">Kurva Pertumbuhan</h3>
            </div>
            <div className="flex gap-1.5 text-xs">
              <button
                onClick={() => setChartMode('followers')}
                className={`rounded-full px-3 py-1 font-semibold ${
                  chartMode === 'followers'
                    ? 'bg-[#111111] text-white'
                    : 'bg-[#f5f5f7] text-zinc-600'
                }`}
              >
                Followers
              </button>
              <button
                onClick={() => setChartMode('views7d')}
                className={`rounded-full px-3 py-1 font-semibold ${
                  chartMode === 'views7d'
                    ? 'bg-[#111111] text-white'
                    : 'bg-[#f5f5f7] text-zinc-600'
                }`}
              >
                Views 7 Hari
              </button>
            </div>
          </div>

          {sortedSnapshots.length < 2 ? (
            <div className="flex h-52 flex-col items-center justify-center rounded-2xl bg-[#f5f5f7] px-4 text-center text-xs text-zinc-500">
              <p className="font-semibold text-zinc-700">
                Saat ini tersimpan {sortedSnapshots.length} snapshot (
                {sortedSnapshots[0]
                  ? `${formatNumber(sortedSnapshots[0].followers)} followers · ${formatNumber(sortedSnapshots[0].views7d)} views 7h pada ${formatDateShort(sortedSnapshots[0].date)}`
                  : 'belum ada data'}
                ).
              </p>
              <p className="mt-1 text-zinc-400">
                Kurva otomatis muncul setelah ada minimal 2 snapshot di tanggal berbeda (otomatis
                tiap kali Sync Threads di hari lain).
              </p>
            </div>
          ) : (
            <GrowthSplineChart snapshots={sortedSnapshots} mode={chartMode} />
          )}
        </div>

        <div className="flex flex-col justify-between gap-4 rounded-[22px] bg-[#f5f5f7] p-5 lg:col-span-2">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#111111]">Riwayat Snapshot</h3>
              <button
                type="button"
                onClick={() => setShowManualForm((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#111111] shadow-2xs hover:bg-zinc-100"
              >
                <Plus className="h-3 w-3" /> {showManualForm ? 'Tutup' : 'Manual'}
              </button>
            </div>
            <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
              {sortedSnapshots.length === 0 ? (
                <p className="text-xs text-zinc-500">Belum ada snapshot tersimpan.</p>
              ) : (
                [...sortedSnapshots].reverse().map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-2xl bg-white px-3.5 py-2.5 text-xs shadow-2xs"
                  >
                    <div>
                      <div className="font-bold text-[#111111]">
                        {formatDateShort(s.date)} · {formatNumber(s.followers)} followers
                      </div>
                      <div className="text-[11px] text-zinc-500">
                        Views 7h: {formatNumber(s.views7d)}
                      </div>
                    </div>
                    <button
                      onClick={() => onDeleteSnapshot(s.id)}
                      className="rounded-lg p-1.5 text-zinc-400 hover:text-red-600"
                      title="Hapus snapshot"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {showManualForm && (
            <form onSubmit={handleQuickAdd} className="border-t border-zinc-200/80 pt-3 text-xs">
              <div className="mb-2 font-bold text-[#111111]">Catat Snapshot Manual</div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="rounded-xl border border-zinc-200 bg-white px-2 py-1.5 text-[11px] text-[#111111]"
                />
                <input
                  type="number"
                  min={0}
                  value={followers}
                  onChange={(e) => setFollowers(Number(e.target.value) || 0)}
                  placeholder="Followers"
                  className="rounded-xl border border-zinc-200 bg-white px-2 py-1.5 text-[11px] text-[#111111]"
                />
                <input
                  type="number"
                  min={0}
                  value={views7d}
                  onChange={(e) => setViews7d(Number(e.target.value) || 0)}
                  placeholder="Views 7h"
                  className="rounded-xl border border-zinc-200 bg-white px-2 py-1.5 text-[11px] text-[#111111]"
                />
              </div>
              <button
                type="submit"
                className="mt-2 inline-flex w-full items-center justify-center gap-1 rounded-xl bg-[#111111] py-2 font-semibold text-white transition hover:bg-zinc-800"
              >
                <Plus className="h-3.5 w-3.5" /> Simpan Snapshot
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

function GrowthSplineChart({
  snapshots,
  mode,
}: {
  snapshots: AccountSnapshot[];
  mode: 'followers' | 'views7d';
}) {
  const width = 540;
  const height = 200;
  const padX = 34;
  const padY = 30;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const vals = snapshots.map((s) => (mode === 'followers' ? s.followers : s.views7d));
  const minVal = Math.min(...vals);
  const maxVal = Math.max(...vals);
  const range = Math.max(10, maxVal - minVal);

  const points = snapshots.map((s, idx) => {
    const val = vals[idx];
    const x = padX + (idx / Math.max(1, snapshots.length - 1)) * plotW;
    const y = padY + plotH - ((val - minVal) / range) * plotH;
    return { x, y, val, date: s.date.slice(5), id: s.id };
  });

  let pathD = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const midX = (p0.x + p1.x) / 2;
    pathD += ` C ${midX} ${p0.y}, ${midX} ${p1.y}, ${p1.x} ${p1.y}`;
  }

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-52 w-full">
      {[0, 0.5, 1].map((step) => {
        const y = padY + plotH - step * plotH;
        return <line key={step} x1={padX} x2={width - padX} y1={y} y2={y} stroke="#ededf0" />;
      })}

      <path d={pathD} fill="none" stroke="#111111" strokeWidth={2.4} strokeLinecap="round" />

      {points.map((p) => (
        <g key={p.id}>
          <circle cx={p.x} cy={p.y} r={4.2} fill="#111111" stroke="#ffffff" strokeWidth={2}>
            <title>{`${p.date}: ${formatNumber(p.val)}`}</title>
          </circle>
          <text x={p.x} y={height - 4} textAnchor="middle" className="fill-zinc-400 text-[10px]">
            {p.date}
          </text>
          <text
            x={p.x}
            y={p.y - 10}
            textAnchor="middle"
            className="fill-[#111111] text-[10px] font-bold"
          >
            {formatCompact(p.val)}
          </text>
        </g>
      ))}
    </svg>
  );
}
