import { KeyRound, RefreshCw, X } from 'lucide-react';
import type { ThreadsSyncStatus } from '../services/storage';

interface ApiStatusModalProps {
  threadsStatus: ThreadsSyncStatus | null;
  syncing: boolean;
  canTryDemo?: boolean;
  onEnableDemo?: () => void;
  onTriggerSync: () => void;
  onClose: () => void;
}

export function ApiStatusModal({
  threadsStatus,
  syncing,
  canTryDemo = false,
  onEnableDemo,
  onTriggerSync,
  onClose,
}: ApiStatusModalProps) {
  const configured = Boolean(threadsStatus?.configured);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-[26px] border border-zinc-200 bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-zinc-100 pb-3">
          <h2 className="text-base font-extrabold text-[#111111]">Koneksi Meta Threads API</h2>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-zinc-400 transition hover:bg-[#f5f5f7] hover:text-[#111111]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 text-xs leading-relaxed text-zinc-600">
          <div
            className={`flex items-start justify-between gap-3 rounded-2xl border p-4 ${
              configured
                ? 'border-emerald-200 bg-emerald-50/80'
                : 'border-amber-200 bg-amber-50/80'
            }`}
          >
            <div className="flex items-start gap-2.5">
              <KeyRound
                className={`mt-0.5 h-4 w-4 shrink-0 ${
                  configured ? 'text-emerald-700' : 'text-amber-700'
                }`}
              />
              <div>
                <div
                  className={`font-bold ${configured ? 'text-emerald-900' : 'text-amber-900'}`}
                >
                  {configured
                    ? `Terkoneksi (.env aktif${threadsStatus?.userId ? ` · ID ${threadsStatus.userId}` : ''})`
                    : 'Belum Dikonfigurasi (.env)'}
                </div>
                <p className="mt-1 text-zinc-600">
                  {configured
                    ? threadsStatus?.tokenExpiresAt
                      ? `Token berlaku hingga ${threadsStatus.tokenExpiresAt.slice(0, 10)}, diperpanjang otomatis saat Sync.`
                      : 'Siap menarik post, insights (views, likes, replies, reposts, quotes, shares) & snapshot follower.'
                    : 'Cara termudah untuk pemula: jalankan "npm run setup" di terminal — wizard akan menuntunmu mengisi .env tanpa salah format, lalu otomatis menarik data pertama.'}
                </p>
              </div>
            </div>

            {configured ? (
              <button
                onClick={() => {
                  onTriggerSync();
                  onClose();
                }}
                disabled={syncing}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#111111] px-3.5 py-2 font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                Sync
              </button>
            ) : (
              canTryDemo &&
              onEnableDemo && (
                <button
                  type="button"
                  onClick={() => {
                    onEnableDemo();
                    onClose();
                  }}
                  className="shrink-0 rounded-xl bg-[#111111] px-3.5 py-2 font-semibold text-white transition hover:bg-zinc-800"
                >
                  Coba Data Demo Dulu
                </button>
              )
            )}
          </div>

          <div className="rounded-2xl bg-[#f5f5f7] p-4">
            <div className="mb-1.5 font-bold text-[#111111]">Command Terminal Berguna</div>
            <ul className="space-y-1 text-zinc-600">
              <li>
                <code className="font-semibold text-[#111111]">npm run setup</code> — setup wizard
                interaktif untuk pemula (otomatis install, isi <code>.env</code> &amp; sync awal)
              </li>
              <li>
                <code className="font-semibold text-[#111111]">npm run sync</code> — tarik post &amp;
                metrik terbaru ke <code className="text-[#111111]">data/posts.json</code>
              </li>
              <li>
                <code className="font-semibold text-[#111111]">
                  npm run threads:token -- --verify
                </code>{' '}
                — cek status koneksi akun
              </li>
              <li>
                <code className="font-semibold text-[#111111]">
                  npm run threads:token -- --refresh
                </code>{' '}
                — perpanjang token manual (biasanya sudah otomatis saat Sync)
              </li>
            </ul>
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500">
              <span>
                Panduan lengkap ada di{' '}
                <code className="font-semibold text-[#111111]">docs/meta-threads-api-setup.md</code>.
              </span>
              {configured && canTryDemo && onEnableDemo && (
                <button
                  type="button"
                  onClick={() => {
                    onEnableDemo();
                    onClose();
                  }}
                  className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#111111] transition hover:bg-zinc-100"
                >
                  Preview Mode Demo
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
