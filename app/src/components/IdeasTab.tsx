import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Lightbulb,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { IdeaItem, PostRecord } from '../types/threads';
import {
  IDEA_MAX_CHARS,
  formatCompact,
  formatDateShort,
} from '../utils/analytics';
import { AiIdeaStudioModal } from './AiIdeaStudioModal';

interface IdeasTabProps {
  posts: PostRecord[];
  ideas: IdeaItem[];
  prefillText?: string;
  onClearPrefill?: () => void;
  onAddIdea: (idea: IdeaItem) => void;
  onImportIdeas: (newIdeas: IdeaItem[]) => void;
  onUpdateIdea: (idea: IdeaItem) => void;
  onDeleteIdea: (id: string) => void;
}

const IDEAS_PAGE_SIZE = 12;

export function IdeasTab({
  posts,
  ideas,
  prefillText = '',
  onClearPrefill,
  onAddIdea,
  onImportIdeas,
  onUpdateIdea,
  onDeleteIdea,
}: IdeasTabProps) {
  const [newText, setNewText] = useState('');
  const [newReplies, setNewReplies] = useState<string[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyError, setCopyError] = useState('');
  const [showAiStudio, setShowAiStudio] = useState(false);
  const [page, setPage] = useState(1);

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [editReplies, setEditReplies] = useState<string[]>([]);

  // Sync incoming prefill when user clicks "Jadikan Inspirasi di Bank Ide"
  useEffect(() => {
    if (prefillText) {
      appendToDraft(prefillText);
      onClearPrefill?.();
    }
  }, [prefillText, onClearPrefill]);

  // Never replace a draft that is still being written
  function appendToDraft(text: string) {
    setNewText((prev) => (prev.trim() ? `${prev.trimEnd()}\n\n${text}` : text));
  }

  const topPosts = useMemo(
    () =>
      [...posts]
        .sort((a, b) => (b.metrics.views || 0) - (a.metrics.views || 0))
        .slice(0, 3),
    [posts]
  );

  const newChars = newText.trim().length;
  const newOverLimit =
    newChars >= IDEA_MAX_CHARS ||
    newReplies.some((r) => r.trim().length >= IDEA_MAX_CHARS);

  const editChars = editText.trim().length;
  const editOverLimit =
    editChars >= IDEA_MAX_CHARS ||
    editReplies.some((r) => r.trim().length >= IDEA_MAX_CHARS);

  function handleSaveNew(e: React.FormEvent) {
    e.preventDefault();
    if (!newText.trim() || newOverLimit) return;
    const now = new Date().toISOString();
    onAddIdea({
      id: `idea_${Date.now().toString(36)}`,
      text: newText.trim(),
      replies: newReplies.map((r) => r.trim()).filter(Boolean),
      createdAt: now,
      updatedAt: now,
    });
    setNewText('');
    setNewReplies([]);
  }

  function startEdit(item: IdeaItem) {
    setEditingId(item.id);
    setEditText(item.text);
    setEditReplies([...(item.replies || [])]);
  }

  function saveEdit(item: IdeaItem) {
    if (!editText.trim() || editOverLimit) return;
    onUpdateIdea({
      ...item,
      text: editText.trim(),
      replies: editReplies.map((r) => r.trim()).filter(Boolean),
      updatedAt: new Date().toISOString(),
    });
    setEditingId(null);
  }

  async function handleCopyIdea(item: IdeaItem) {
    const parts = [item.text.trim(), ...(item.replies || []).map((r) => r.trim())].filter(Boolean);
    if (parts.length === 0) return;
    setCopyError('');
    try {
      await navigator.clipboard.writeText(parts.join('\n\n---\n\n'));
      setCopiedId(item.id);
      setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1500);
    } catch {
      setCopyError('Izin clipboard ditolak browser. Buka mode Edit untuk menyalin teks secara manual.');
    }
  }

  const totalPages = Math.max(1, Math.ceil(ideas.length / IDEAS_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedIdeas = ideas.slice(
    (safePage - 1) * IDEAS_PAGE_SIZE,
    safePage * IDEAS_PAGE_SIZE
  );

  function usePostAsTemplate(post: PostRecord) {
    const firstLine = post.text.split('\n')[0]?.trim() || post.text.slice(0, 90);
    appendToDraft(`[Ide lanjutan dari post ${formatCompact(post.metrics.views)} views]\n${firstLine}\n\n`);
  }

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* LEFT: Quick Idea Input + Top Posts Inspiration */}
      <div className="space-y-5 xl:col-span-5">
        <form
          onSubmit={handleSaveNew}
          className="rounded-[22px] border border-zinc-200/80 bg-white p-5"
        >
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-[#111111]" />
              <h2 className="text-sm font-extrabold text-[#111111]">Catat Ide Baru</h2>
            </div>
            <CharPill chars={newChars} />
          </div>

          <div className="space-y-3 text-xs">
            <textarea
              rows={5}
              required
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              placeholder="Tulis hook & isi post singkat (< 300 karakter)..."
              className={`w-full rounded-2xl border p-3.5 text-sm leading-relaxed text-[#111111] placeholder:text-zinc-400 focus:outline-none ${
                newChars >= IDEA_MAX_CHARS
                  ? 'border-red-300 bg-red-50/40 focus:border-red-500'
                  : 'border-zinc-200 bg-[#f5f5f7] focus:border-[#111111] focus:bg-white'
              }`}
            />

            {newReplies.map((rep, idx) => (
              <div key={idx} className="rounded-xl bg-[#f5f5f7] p-2.5">
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-zinc-600">Reply #{idx + 1}</span>
                  <div className="flex items-center gap-2">
                    <CharPill chars={rep.trim().length} />
                    <button
                      type="button"
                      onClick={() =>
                        setNewReplies((prev) => prev.filter((_, rIdx) => rIdx !== idx))
                      }
                      className="text-zinc-400 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={rep}
                  onChange={(e) => {
                    const val = e.target.value;
                    setNewReplies((prev) => prev.map((old, rIdx) => (rIdx === idx ? val : old)));
                  }}
                  placeholder={`Isi reply #${idx + 1} (opsional)...`}
                  className={`w-full rounded-xl border bg-white p-2 text-xs text-[#111111] focus:outline-none ${
                    rep.trim().length >= IDEA_MAX_CHARS
                      ? 'border-red-400 focus:border-red-500'
                      : 'border-zinc-200 focus:border-[#111111]'
                  }`}
                />
              </div>
            ))}

            {newOverLimit && (
              <p className="text-[11px] font-semibold text-red-600">
                Maksimal di bawah {IDEA_MAX_CHARS} karakter agar ringkas — persingkat atau pindahkan
                sebagian ke Reply.
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => setNewReplies((prev) => [...prev, ''])}
                className="inline-flex items-center gap-1 rounded-xl bg-[#f5f5f7] px-3 py-2 font-semibold text-[#111111] transition hover:bg-zinc-200"
              >
                <Plus className="h-3.5 w-3.5" /> Tambah Reply
              </button>

              <button
                type="submit"
                disabled={!newText.trim() || newOverLimit}
                className="rounded-xl bg-[#111111] px-4 py-2 font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-45"
              >
                Simpan ke Bank Ide
              </button>
            </div>
          </div>
        </form>

        {/* Top Posts Inspiration */}
        <div className="rounded-[22px] bg-[#f5f5f7] p-5">
          <div className="mb-2 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#111111]" />
            <h3 className="text-sm font-extrabold text-[#111111]">
              Inspirasi dari Top 3 Post Kamu
            </h3>
          </div>
          <p className="mb-3 text-xs text-zinc-500">
            Post dengan jangkauan tertinggi — cocok dibuatkan seri lanjutan atau sudut pandang baru.
          </p>

          <div className="space-y-2.5">
            {topPosts.length === 0 ? (
              <p className="text-xs text-zinc-400">Belum ada post tersinkron.</p>
            ) : (
              topPosts.map((post) => (
                <div key={post.id} className="rounded-2xl bg-white p-3.5 shadow-2xs">
                  <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-zinc-500">
                    <span>{formatDateShort(post.publishedAt)}</span>
                    <span className="text-[#111111]">
                      {formatCompact(post.metrics.views)} views · {post.metrics.shares} shares
                    </span>
                  </div>
                  <p className="mb-2.5 line-clamp-2 text-xs font-medium text-[#111111]">
                    {post.text}
                  </p>
                  <button
                    type="button"
                    onClick={() => usePostAsTemplate(post)}
                    className="rounded-xl bg-[#f5f5f7] px-3 py-1.5 text-[11px] font-bold text-[#111111] transition hover:bg-[#111111] hover:text-white"
                  >
                    + Buat Ide Lanjutan
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* RIGHT: Saved Ideas List */}
      <div className="rounded-[22px] bg-[#f5f5f7] p-5 xl:col-span-7">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-[#111111]" />
            <div>
              <h2 className="text-base font-extrabold text-[#111111]">
                Bank Ide Siap Copy ({ideas.length})
              </h2>
              <p className="text-xs text-zinc-500">
                Klik <strong>Copy</strong> lalu tempel di web/app Threads sambil lampirkan gambar
                atau video dari laptop.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAiStudio(true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#111111] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-zinc-800"
          >
            <Sparkles className="h-3.5 w-3.5" />
            AI Ide Studio (.md / .json)
          </button>
        </div>

        {copyError && (
          <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900">
            {copyError}
          </div>
        )}

        <div className="space-y-3">
          {ideas.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-300 bg-white py-12 text-center text-xs text-zinc-500">
              Bank Ide masih kosong. Tulis ide pertama kamu di kolom kiri.
            </div>
          ) : (
            paginatedIdeas.map((item) => {
              const isEditing = editingId === item.id;

              if (isEditing) {
                return (
                  <div key={item.id} className="rounded-2xl border border-[#111111] bg-white p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-extrabold text-[#111111]">Edit Ide</span>
                      <CharPill chars={editChars} />
                    </div>
                    <textarea
                      rows={5}
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      className={`w-full rounded-xl border p-3 text-sm leading-relaxed text-[#111111] focus:outline-none ${
                        editChars >= IDEA_MAX_CHARS
                          ? 'border-red-400 bg-red-50/40 focus:border-red-500'
                          : 'border-zinc-200 bg-[#f5f5f7] focus:border-[#111111] focus:bg-white'
                      }`}
                    />

                    <div className="mt-3 space-y-2">
                      {editReplies.map((rep, idx) => (
                        <div key={idx} className="rounded-xl bg-[#f5f5f7] p-2.5">
                          <div className="mb-1 flex items-center justify-between text-[11px]">
                            <span className="font-bold text-zinc-600">Reply #{idx + 1}</span>
                            <div className="flex items-center gap-2">
                              <CharPill chars={rep.trim().length} />
                              <button
                                type="button"
                                onClick={() =>
                                  setEditReplies((prev) => prev.filter((_, rIdx) => rIdx !== idx))
                                }
                                className="text-zinc-400 hover:text-red-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                          <textarea
                            rows={2}
                            value={rep}
                            onChange={(e) => {
                              const val = e.target.value;
                              setEditReplies((prev) =>
                                prev.map((old, rIdx) => (rIdx === idx ? val : old))
                              );
                            }}
                            className={`w-full rounded-xl border bg-white p-2 text-xs text-[#111111] ${
                              rep.trim().length >= IDEA_MAX_CHARS
                                ? 'border-red-400'
                                : 'border-zinc-200'
                            }`}
                          />
                        </div>
                      ))}
                    </div>

                    {editOverLimit && (
                      <p className="mt-2 text-[11px] font-semibold text-red-600">
                        Maksimal di bawah {IDEA_MAX_CHARS} karakter agar ringkas — persingkat atau
                        pindahkan ke Reply.
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setEditReplies((prev) => [...prev, ''])}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#f5f5f7] px-3 py-1.5 text-xs font-semibold text-[#111111]"
                      >
                        <Plus className="h-3 w-3" /> Tambah Reply
                      </button>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-xl px-3 py-1.5 text-xs font-semibold text-zinc-500 hover:text-[#111111]"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          onClick={() => saveEdit(item)}
                          disabled={!editText.trim() || editOverLimit}
                          className="rounded-xl bg-[#111111] px-4 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-45"
                        >
                          Simpan
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={item.id}
                  className="rounded-2xl bg-white p-4 shadow-2xs transition hover:shadow-xs"
                >
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <CharPill chars={item.text.trim().length} />
                      <span className="text-[11px] text-zinc-400">
                        {formatDateShort(item.updatedAt || item.createdAt)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleCopyIdea(item)}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#111111] px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-zinc-800"
                      >
                        {copiedId === item.id ? (
                          <Check className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        {copiedId === item.id ? 'Tersalin!' : 'Copy'}
                      </button>
                      <button
                        onClick={() => startEdit(item)}
                        className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#111111] transition hover:bg-[#f5f5f7]"
                      >
                        <Pencil className="h-3 w-3" /> Edit
                      </button>
                      <button
                        onClick={() => onDeleteIdea(item.id)}
                        title="Hapus ide"
                        className="rounded-lg border border-zinc-200 p-1.5 text-zinc-400 hover:border-red-300 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="whitespace-pre-line text-sm leading-relaxed text-[#111111]">
                    {item.text}
                  </p>

                  {item.replies && item.replies.length > 0 && (
                    <div className="mt-3 space-y-1.5 border-l-2 border-zinc-200 pl-3">
                      {item.replies.map((rep, idx) => (
                        <p key={idx} className="text-xs text-zinc-600">
                          <span className="font-bold text-[#111111]">Reply {idx + 1}:</span> {rep}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {totalPages > 1 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200/70 pt-3 text-xs">
            <span className="text-zinc-500">
              Halaman {safePage} dari {totalPages} ({ideas.length} ide)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-xl border border-zinc-200 bg-white px-3 py-1.5 font-semibold text-[#111111] transition hover:bg-zinc-100 disabled:opacity-40"
              >
                &larr; Sebelumnya
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-xl border border-zinc-200 bg-white px-3 py-1.5 font-semibold text-[#111111] transition hover:bg-zinc-100 disabled:opacity-40"
              >
                Berikutnya &rarr;
              </button>
            </div>
          </div>
        )}
      </div>

      {showAiStudio && (
        <AiIdeaStudioModal
          posts={posts}
          existingIdeas={ideas}
          onImportIdeas={onImportIdeas}
          onClose={() => setShowAiStudio(false)}
        />
      )}
    </div>
  );
}

function CharPill({ chars }: { chars: number }) {
  const over = chars >= IDEA_MAX_CHARS;
  const warn = !over && chars >= 270;
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
        over
          ? 'bg-red-100 text-red-700'
          : warn
            ? 'bg-amber-100 text-amber-800'
            : 'bg-zinc-100 text-zinc-600'
      }`}
    >
      {chars}/{IDEA_MAX_CHARS} kar
    </span>
  );
}
