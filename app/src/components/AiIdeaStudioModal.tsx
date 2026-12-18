import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  FileText,
  Scissors,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { IdeaItem, PostRecord } from '../types/threads';
import { IDEA_MAX_CHARS } from '../utils/analytics';
import {
  buildAiIdeasPrompt,
  parseImportedIdeas,
  splitOverlongPostToReply,
  type ParsedIdeaCandidate,
} from '../utils/ideaImport';

interface AiIdeaStudioModalProps {
  posts: PostRecord[];
  existingIdeas: IdeaItem[];
  onImportIdeas: (newIdeas: IdeaItem[]) => void;
  onClose: () => void;
}

const COUNT_OPTIONS = [3, 5, 10, 15, 20] as const;

export function AiIdeaStudioModal({
  posts,
  existingIdeas,
  onImportIdeas,
  onClose,
}: AiIdeaStudioModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<'prompt' | 'import'>('prompt');
  const [ideaCount, setIdeaCount] = useState<number>(10);
  const [focusTopic, setFocusTopic] = useState('');
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const [rawImport, setRawImport] = useState('');
  const [candidates, setCandidates] = useState<ParsedIdeaCandidate[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [detectedFormat, setDetectedFormat] = useState<string>('empty');
  const [fileError, setFileError] = useState('');

  const generatedPrompt = useMemo(
    () => buildAiIdeasPrompt(posts, ideaCount, focusTopic),
    [posts, ideaCount, focusTopic]
  );

  function applyRawInput(nextRaw: string) {
    setRawImport(nextRaw);
    setFileError('');
    const parsed = parseImportedIdeas(nextRaw, existingIdeas);
    setDetectedFormat(parsed.formatDetected);
    setCandidates(parsed.items);

    const nextSelected = new Set<string>();
    for (const item of parsed.items) {
      const over =
        item.text.trim().length >= IDEA_MAX_CHARS ||
        item.replies.some((r) => r.trim().length >= IDEA_MAX_CHARS);
      if (!over && !item.isDuplicate) {
        nextSelected.add(item.tempId);
      }
    }
    setSelectedIds(nextSelected);
  }

  async function handleCopyPrompt() {
    try {
      await navigator.clipboard.writeText(generatedPrompt);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 1800);
    } catch {
      // Ignore clipboard permission denial
    }
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setFileError('Ukuran file maksimal 1MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      applyRawInput(text);
    };
    reader.onerror = () => {
      setFileError('Gagal membaca file.');
    };
    reader.readAsText(file, 'utf8');
  }

  function isCandidateOverLimit(item: ParsedIdeaCandidate): boolean {
    return (
      item.text.trim().length >= IDEA_MAX_CHARS ||
      item.replies.some((r) => r.trim().length >= IDEA_MAX_CHARS)
    );
  }

  function toggleSelect(tempId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(tempId)) {
        next.delete(tempId);
      } else {
        next.add(tempId);
      }
      return next;
    });
  }

  function selectAllValid() {
    const next = new Set<string>();
    for (const item of candidates) {
      if (item.text.trim() && !isCandidateOverLimit(item)) {
        next.add(item.tempId);
      }
    }
    setSelectedIds(next);
  }

  function clearSelection() {
    setSelectedIds(new Set());
  }

  function updateCandidateText(tempId: string, nextText: string) {
    setCandidates((prev) =>
      prev.map((item) => (item.tempId === tempId ? { ...item, text: nextText } : item))
    );
  }

  function updateCandidateReply(tempId: string, replyIdx: number, nextReply: string) {
    setCandidates((prev) =>
      prev.map((item) => {
        if (item.tempId !== tempId) return item;
        const nextReplies = item.replies.map((r, i) => (i === replyIdx ? nextReply : r));
        return { ...item, replies: nextReplies };
      })
    );
  }

  function handleSplitCandidate(tempId: string) {
    setCandidates((prev) =>
      prev.map((item) => {
        if (item.tempId !== tempId) return item;
        const split = splitOverlongPostToReply(item.text, item.replies);
        return { ...item, text: split.text, replies: split.replies };
      })
    );
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.add(tempId);
      return next;
    });
  }

  const readyToSaveItems = candidates.filter(
    (item) => selectedIds.has(item.tempId) && item.text.trim() && !isCandidateOverLimit(item)
  );
  const overLimitCount = candidates.filter((item) => isCandidateOverLimit(item)).length;
  const duplicateCount = candidates.filter((item) => item.isDuplicate).length;

  function handleConfirmImport() {
    if (readyToSaveItems.length === 0) return;
    const baseTime = Date.now();
    const created: IdeaItem[] = readyToSaveItems.map((item, idx) => {
      const ts = new Date(baseTime + idx).toISOString();
      return {
        id: `idea_${baseTime.toString(36)}_${idx}`,
        text: item.text.trim(),
        replies: item.replies.map((r) => r.trim()).filter(Boolean),
        createdAt: ts,
        updatedAt: ts,
      };
    });
    onImportIdeas(created);
    onClose();
  }

  const formatLabel =
    detectedFormat === 'structured-md'
      ? 'Blok .md Terstruktur'
      : detectedFormat === 'json'
        ? 'JSON Batch'
        : detectedFormat === 'markdown-fallback'
          ? 'Markdown Bebas'
          : 'Menunggu input';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3 backdrop-blur-xs sm:p-5">
      <div className="flex h-[90vh] max-h-[860px] w-full max-w-6xl flex-col overflow-hidden rounded-[26px] border border-zinc-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-zinc-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#111111] text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#111111]">
                AI Ide Studio (Prompt &amp; Bulk Import)
              </h2>
              <p className="text-xs text-zinc-500">
                Generate ide di ChatGPT, Claude, atau Gemini milikmu — lalu paste langsung atau
                import file <code className="font-semibold text-[#111111]">.md / .json</code>.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-full bg-[#f5f5f7] p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setStep('prompt')}
                className={`rounded-full px-3.5 py-1.5 transition ${
                  step === 'prompt'
                    ? 'bg-[#111111] text-white'
                    : 'text-zinc-600 hover:text-[#111111]'
                }`}
              >
                1. Copy Prompt AI
              </button>
              <button
                type="button"
                onClick={() => setStep('import')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition ${
                  step === 'import'
                    ? 'bg-[#111111] text-white'
                    : 'text-zinc-600 hover:text-[#111111]'
                }`}
              >
                <span>2. Paste / Import (.md / .json)</span>
                {candidates.length > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      step === 'import' ? 'bg-white text-[#111111]' : 'bg-[#111111] text-white'
                    }`}
                  >
                    {candidates.length}
                  </span>
                )}
              </button>
            </div>

            <button
              onClick={onClose}
              title="Tutup"
              className="rounded-full p-2 text-zinc-400 transition hover:bg-[#f5f5f7] hover:text-[#111111]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body (2-column spacious workspace on desktop) */}
        <div className="min-h-0 flex-1 overflow-y-auto p-6 lg:overflow-hidden">
          {step === 'prompt' ? (
            <div className="grid grid-cols-1 gap-6 lg:h-full lg:grid-cols-12">
              {/* Left Config */}
              <div className="flex flex-col justify-between gap-5 rounded-[22px] bg-[#f5f5f7] p-5 lg:col-span-4">
                <div className="space-y-5">
                  <div>
                    <label className="mb-2 block text-xs font-extrabold text-[#111111]">
                      Jumlah Ide Sekaligus
                    </label>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-3">
                      {COUNT_OPTIONS.map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => setIdeaCount(cnt)}
                          className={`rounded-xl py-2 text-xs font-bold transition ${
                            ideaCount === cnt
                              ? 'bg-[#111111] text-white shadow-2xs'
                              : 'bg-white text-zinc-600 hover:text-[#111111]'
                          }`}
                        >
                          {cnt} Ide
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-extrabold text-[#111111]">
                      Fokus Topik Minggu Ini (Opsional)
                    </label>
                    <textarea
                      rows={3}
                      value={focusTopic}
                      onChange={(e) => setFocusTopic(e.target.value)}
                      placeholder="Mis. workflow AI harian, cerita gagal deploy, tips optimasi performa..."
                      className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-xs leading-relaxed text-[#111111] placeholder:text-zinc-400 focus:border-[#111111] focus:outline-none"
                    />
                  </div>

                  <div className="rounded-xl bg-white p-3.5 text-[11px] leading-relaxed text-zinc-600">
                    <div className="mb-1 font-bold text-[#111111]">Kenapa format .md blok?</div>
                    Aman untuk post multi-paragraf, emoji, dan tanda kutip. Jika memilih{' '}
                    <strong>15–20 ide</strong> dan balasan AI kepotong di tengah, ide yang sudah
                    tertulis tetap langsung masuk di langkah import.
                  </div>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      void handleCopyPrompt();
                      setStep('import');
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#111111] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-zinc-800"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy Prompt &amp; Lanjut Paste &rarr;
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyPrompt()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-bold text-[#111111] transition hover:bg-zinc-100"
                  >
                    {copiedPrompt ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedPrompt ? 'Prompt Tersalin!' : 'Copy Prompt Saja'}
                  </button>
                </div>
              </div>

              {/* Right Prompt Preview */}
              <div className="flex min-h-0 flex-col lg:col-span-8 lg:h-full">
                <div className="mb-2 flex shrink-0 items-center justify-between text-xs">
                  <span className="font-extrabold text-[#111111]">
                    Prompt Otomatis (Top 3 Post &amp; Pola Menang Akun Disertakan)
                  </span>
                  <span className="rounded-full bg-[#f5f5f7] px-2.5 py-0.5 text-[11px] font-semibold text-zinc-500">
                    Siap tempel ke ChatGPT / Claude / Gemini
                  </span>
                </div>
                <pre className="min-h-[280px] flex-1 overflow-y-auto rounded-[22px] border border-zinc-200 bg-[#f5f5f7] p-5 font-mono text-xs leading-relaxed whitespace-pre-wrap text-zinc-800">
                  {generatedPrompt}
                </pre>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:h-full lg:grid-cols-12">
              {/* Left Input Column */}
              <div className="flex min-h-0 flex-col gap-3 lg:col-span-5 lg:h-full">
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-extrabold text-[#111111]">Tempel Hasil AI</span>
                    <span className="rounded-full bg-[#f5f5f7] px-2.5 py-0.5 text-[11px] font-semibold text-zinc-600">
                      {formatLabel}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".md,.markdown,.txt,.json,text/markdown,text/plain,application/json"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#111111] transition hover:bg-[#f5f5f7]"
                    >
                      <Upload className="h-3.5 w-3.5" /> Import .md / .json
                    </button>
                    {rawImport && (
                      <button
                        type="button"
                        onClick={() => applyRawInput('')}
                        className="rounded-xl px-2.5 py-1.5 text-xs font-semibold text-zinc-500 hover:text-[#111111]"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                {fileError && (
                  <div className="shrink-0 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {fileError}
                  </div>
                )}

                <textarea
                  value={rawImport}
                  onChange={(e) => applyRawInput(e.target.value)}
                  placeholder={`Paste langsung balasan ChatGPT / Claude / Gemini di sini...\n\nMendukung:\n• Blok === IDE === (dari prompt langkah 1)\n• File / teks Markdown (--- atau ###)\n• JSON array ([{ "text": "...", "replies": [...] }])`}
                  className="min-h-[240px] flex-1 resize-none rounded-[22px] border border-zinc-200 bg-[#f5f5f7] p-4 font-mono text-xs leading-relaxed text-[#111111] placeholder:text-zinc-400 focus:border-[#111111] focus:bg-white focus:outline-none"
                />
              </div>

              {/* Right Preview Column */}
              <div className="flex min-h-0 flex-col rounded-[22px] bg-[#f5f5f7] p-4 lg:col-span-7 lg:h-full">
                {rawImport.trim() && candidates.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center text-xs text-amber-900">
                    <AlertTriangle className="h-5 w-5 text-amber-600" />
                    <div className="font-bold">Belum ada blok ide yang terdeteksi</div>
                    <p className="max-w-md leading-relaxed text-amber-800">
                      Pastikan ada pemisah <code className="font-semibold">=== IDE ===</code>, garis{' '}
                      <code className="font-semibold">---</code>, heading{' '}
                      <code className="font-semibold">###</code>, atau format JSON array.
                    </p>
                  </div>
                ) : candidates.length > 0 ? (
                  <>
                    <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2 font-bold text-[#111111]">
                        <span>{candidates.length} ide terdeteksi</span>
                        <span className="text-zinc-400">·</span>
                        <span className="text-emerald-700">{readyToSaveItems.length} dipilih</span>
                        {overLimitCount > 0 && (
                          <>
                            <span className="text-zinc-400">·</span>
                            <span className="text-red-600">{overLimitCount} &ge; 300 kar</span>
                          </>
                        )}
                        {duplicateCount > 0 && (
                          <>
                            <span className="text-zinc-400">·</span>
                            <span className="text-amber-700">{duplicateCount} sudah ada</span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-[11px]">
                        <button
                          type="button"
                          onClick={selectAllValid}
                          className="rounded-lg bg-white px-2.5 py-1 font-semibold text-[#111111] shadow-2xs hover:bg-zinc-100"
                        >
                          Pilih Semua Valid
                        </button>
                        <button
                          type="button"
                          onClick={clearSelection}
                          className="rounded-lg px-2 py-1 font-semibold text-zinc-500 hover:text-[#111111]"
                        >
                          Batal Pilih
                        </button>
                      </div>
                    </div>

                    <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
                      {candidates.map((item, idx) => {
                        const chars = item.text.trim().length;
                        const mainOver = chars >= IDEA_MAX_CHARS;
                        const replyOver = item.replies.some(
                          (r) => r.trim().length >= IDEA_MAX_CHARS
                        );
                        const over = mainOver || replyOver;
                        const checked = selectedIds.has(item.tempId);

                        return (
                          <div
                            key={item.tempId}
                            className={`rounded-2xl border bg-white p-4 transition ${
                              over
                                ? 'border-red-300'
                                : checked
                                  ? 'border-[#111111]'
                                  : 'border-zinc-200 opacity-75'
                            }`}
                          >
                            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                              <label className="flex cursor-pointer items-center gap-2 text-xs font-extrabold text-[#111111]">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={over}
                                  onChange={() => toggleSelect(item.tempId)}
                                  className="h-4 w-4 accent-[#111111]"
                                />
                                <span>Ide #{idx + 1}</span>
                                {item.isDuplicate && (
                                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                    Sudah ada
                                  </span>
                                )}
                              </label>

                              <div className="flex items-center gap-2">
                                {mainOver && (
                                  <button
                                    type="button"
                                    onClick={() => handleSplitCandidate(item.tempId)}
                                    className="inline-flex items-center gap-1 rounded-lg bg-[#111111] px-2.5 py-1 text-[10px] font-bold text-white hover:bg-zinc-800"
                                  >
                                    <Scissors className="h-3 w-3" /> Pecah ke Reply
                                  </button>
                                )}
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    over
                                      ? 'bg-red-100 text-red-700'
                                      : chars >= 270
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-zinc-100 text-zinc-600'
                                  }`}
                                >
                                  {chars}/{IDEA_MAX_CHARS} kar
                                </span>
                              </div>
                            </div>

                            <textarea
                              rows={4}
                              value={item.text}
                              onChange={(e) => updateCandidateText(item.tempId, e.target.value)}
                              className="w-full rounded-xl border border-zinc-200 bg-[#f5f5f7] p-3 text-xs leading-relaxed text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                            />

                            {item.replies.length > 0 && (
                              <div className="mt-2.5 space-y-1.5 border-l-2 border-zinc-200 pl-3 text-[11px] text-zinc-600">
                                {item.replies.map((rep, rIdx) => {
                                  const rChars = rep.trim().length;
                                  const rOver = rChars >= IDEA_MAX_CHARS;
                                  return rOver ? (
                                    <div key={rIdx} className="space-y-1">
                                      <div className="flex items-center justify-between text-[10px] font-bold text-red-600">
                                        <span>Reply {rIdx + 1} terlalu panjang</span>
                                        <span>
                                          {rChars}/{IDEA_MAX_CHARS} kar
                                        </span>
                                      </div>
                                      <textarea
                                        rows={2}
                                        value={rep}
                                        onChange={(e) =>
                                          updateCandidateReply(item.tempId, rIdx, e.target.value)
                                        }
                                        className="w-full rounded-lg border border-red-300 bg-red-50/40 p-2 text-[11px] text-[#111111] focus:border-red-500 focus:outline-none"
                                      />
                                    </div>
                                  ) : (
                                    <p key={rIdx}>
                                      <strong className="text-[#111111]">Reply {rIdx + 1}:</strong>{' '}
                                      {rep}{' '}
                                      <span className="font-semibold text-zinc-400">
                                        ({rChars} kar)
                                      </span>
                                    </p>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-zinc-300 bg-white/80 p-8 text-center text-xs text-zinc-500">
                    <FileText className="h-6 w-6 text-zinc-400" />
                    <div className="font-bold text-[#111111]">Preview Batch Ide</div>
                    <p className="max-w-sm leading-relaxed">
                      Tempel hasil generate AI di kolom sebelah kiri atau upload file{' '}
                      <code>.md</code> / <code>.json</code> untuk meninjau semua ide sebelum disimpan.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-zinc-100 bg-white px-6 py-3.5">
          <span className="text-[11px] text-zinc-400">
            Validasi ketat &lt; {IDEA_MAX_CHARS} kar per post tetap terjaga.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-zinc-500 hover:text-[#111111]"
            >
              Tutup
            </button>
            {step === 'import' && (
              <button
                type="button"
                onClick={handleConfirmImport}
                disabled={readyToSaveItems.length === 0}
                className="rounded-xl bg-[#111111] px-4 py-2 text-xs font-bold text-white transition hover:bg-zinc-800 disabled:opacity-45"
              >
                Masukkan {readyToSaveItems.length} Ide ke Bank Ide
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
