import type { IdeaItem, PostRecord } from '../types/threads';
import {
  IDEA_MAX_CHARS,
  computePostRates,
  formatCompact,
  formatPercent,
  getFormatLabel,
  getLengthBucket,
  getQuestionBucket,
  getWibTimeSlot,
  groupByDimension,
} from './analytics';

export type ImportFormatDetected = 'structured-md' | 'json' | 'markdown-fallback' | 'empty';

export interface ParsedIdeaCandidate {
  tempId: string;
  text: string;
  replies: string[];
  isDuplicate: boolean;
}

export interface ParseImportResult {
  formatDetected: ImportFormatDetected;
  items: ParsedIdeaCandidate[];
}

export function buildAiIdeasPrompt(
  posts: PostRecord[],
  count: number,
  focusTopic = ''
): string {
  const topPosts = [...posts]
    .sort((a, b) => (b.metrics.views || 0) - (a.metrics.views || 0))
    .slice(0, 3);

  const topFormat = groupByDimension(posts, (p) => getFormatLabel(p.mediaType))[0];
  const topTime = groupByDimension(posts, (p) => getWibTimeSlot(p.publishedAt))[0];
  const topLen = groupByDimension(posts, (p) => getLengthBucket(p.text))[0];
  const topQuestion = groupByDimension(posts, (p) => getQuestionBucket(p.text))[0];

  const topPostsBlock =
    topPosts.length > 0
      ? topPosts
          .map((post, idx) => {
            const rates = computePostRates(post);
            const cleanText = post.text.replace(/\s+/g, ' ').trim();
            return `${idx + 1}. [${formatCompact(post.metrics.views)} views · ${post.metrics.shares} shares · ER ${formatPercent(rates.engagementRate)} · ${getFormatLabel(post.mediaType)}]\n   "${cleanText}"`;
          })
          .join('\n')
      : '- (Belum ada data post tersinkron — buat ide general untuk kreator/builder di Threads.)';

  const patternLines: string[] = [];
  if (topFormat) patternLines.push(`- Format terkuat: ${topFormat.label} (avg ${formatCompact(topFormat.avgViews)} views)`);
  if (topTime) patternLines.push(`- Jam terbaik (WIB): ${topTime.label}`);
  if (topLen) patternLines.push(`- Panjang teks terbaik: ${topLen.label}`);
  if (topQuestion) patternLines.push(`- Pola pancingan diskusi terbaik: ${topQuestion.label}`);

  const topicLine = focusTopic.trim()
    ? `\nFokus topik tambahan minggu ini: "${focusTopic.trim()}".`
    : '';

  return [
    `Kamu adalah Content Strategist khusus Threads. Buatkan ${count} ide konten Threads baru yang segar, memancing diskusi atau share, dan relevan dengan gaya akun ini.${topicLine}`,
    '',
    '### Konteks Top 3 Post Performa Terbaik Akun:',
    topPostsBlock,
    '',
    ...(patternLines.length > 0 ? ['### Pola Menang Akun:', ...patternLines, ''] : []),
    '### Aturan Penulisan Wajib:',
    `- Hasilkan TEPAT ${count} ide dengan sudut pandang bervariasi (pengalaman nyata, opini tajam, checklist ringkas, dan pertanyaan diskusi).`,
    '- Jangan mengulang atau memparafrase mentah-mentah post lama di atas — buat sudut pandang/seri lanjutannya.',
    '- Gaya bahasa: santai, lugas, natural seperti ngobrol dengan sesama praktisi/kreator. Hindari klise motivasi atau bahasa kaku.',
    '- BATAS KARAKTER KETAT: Setiap isi POST wajib di bawah 270 karakter (termasuk spasi, baris baru, dan emoji).',
    '- Setiap REPLY (opsional, maksimal 1-2 reply per ide) juga wajib di bawah 270 karakter.',
    '',
    '### ATURAN FORMAT OUTPUT (PENTING):',
    'Bungkus SELURUH jawabanmu di dalam SATU markdown code block (```markdown ... ```) tanpa teks pengantar atau penutup di dalam code block. Gunakan persis struktur blok berikut agar bisa langsung di-import:',
    '',
    '```markdown',
    '=== IDE ===',
    'POST:',
    'Baris hook utama maksimal 270 karakter.',
    '',
    'Paragraf kedua + pertanyaan pancingan?',
    'REPLY:',
    'Tambahan konteks/tips lanjutan maksimal 270 karakter (hapus baris REPLY jika tidak perlu).',
    '',
    '=== IDE ===',
    'POST:',
    'Isi ide berikutnya...',
    '```',
  ].join('\n');
}

function normalizeSignature(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

function unwrapOuterCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const fullFence = /^```[a-zA-Z0-9_-]*\r?\n([\s\S]*?)\r?\n```\s*$/m;
  const match = fullFence.exec(trimmed);
  if (match && trimmed.startsWith('```') && trimmed.endsWith('```')) {
    return match[1].trim();
  }
  const innerFence = /```(?:markdown|md|json)?\r?\n([\s\S]*?)\r?\n```/i.exec(trimmed);
  if (innerFence && (innerFence[1].includes('=== IDE') || innerFence[1].trim().startsWith('['))) {
    return innerFence[1].trim();
  }
  return trimmed;
}

function tryParseJsonIdeas(text: string): Array<{ text: string; replies: string[] }> | null {
  let candidate = text.trim();
  if (!candidate.startsWith('[') && !candidate.startsWith('{')) {
    const firstBracket = candidate.indexOf('[');
    const lastBracket = candidate.lastIndexOf(']');
    if (firstBracket >= 0 && lastBracket > firstBracket) {
      candidate = candidate.slice(firstBracket, lastBracket + 1);
    } else {
      return null;
    }
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(candidate);
  } catch {
    return null;
  }

  const arr = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as Record<string, unknown>).ideas)
      ? ((parsed as Record<string, unknown>).ideas as unknown[])
      : null;

  if (!arr) return null;

  const results: Array<{ text: string; replies: string[] }> = [];
  for (const item of arr) {
    if (typeof item === 'string') {
      const clean = item.trim();
      if (clean) results.push({ text: clean, replies: [] });
      continue;
    }
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const mainText = String(obj.text ?? obj.post ?? obj.hook ?? obj.content ?? '').trim();
    if (!mainText) continue;

    let replies: string[] = [];
    if (Array.isArray(obj.replies)) {
      replies = obj.replies.map((r) => String(r || '').trim()).filter(Boolean);
    } else if (typeof obj.reply === 'string' && obj.reply.trim()) {
      replies = [obj.reply.trim()];
    }
    results.push({ text: mainText, replies });
  }

  // e.g. a stray "[1]" inside prose is valid JSON but holds no ideas
  return results.length > 0 ? results : null;
}

/** Matches a "POST:" / "**REPLY 2:**" marker, or the bare word alone on its line. */
function markerRe(word: string): RegExp {
  return new RegExp(
    `^[ \\t]*(?:[-*][ \\t]+)?(?:\\*\\*)?${word}(?:\\*\\*)?[ \\t]*(?::(?:\\*\\*)?|(?=\\r?$))`,
    'im'
  );
}

const POST_MARKER = markerRe('POST');
const REPLY_MARKER = markerRe('REPLY(?:[ \\t]*#?\\d+)?');

function parseStructuredBlock(block: string): { text: string; replies: string[] } | null {
  const cleaned = block.trim();
  if (!cleaned) return null;

  // Ordinary sentences such as "Posting tiap hari" or "Reply di bawah ya" are not markers
  const withoutPostPrefix = cleaned.replace(POST_MARKER, '');
  const parts = withoutPostPrefix.split(REPLY_MARKER);
  const mainText = (parts[0] || '').trim();
  if (!mainText) return null;

  const replies = parts
    .slice(1)
    .map((p) => p.trim())
    .filter(Boolean);

  return { text: mainText, replies };
}

function parseStructuredIdeas(text: string): Array<{ text: string; replies: string[] }> | null {
  if (!/^===\s*IDE\b[^=\r\n]*===\s*$/im.test(text)) {
    return null;
  }

  const rawBlocks = text.split(/^===\s*IDE\b[^=\r\n]*===\s*$/gim);
  const results: Array<{ text: string; replies: string[] }> = [];

  for (let i = 0; i < rawBlocks.length; i += 1) {
    const chunk = rawBlocks[i].trim();
    if (!chunk) continue;
    // Skip conversational AI preamble before the first === IDE === delimiter unless it contains POST:
    if (i === 0 && !POST_MARKER.test(chunk)) {
      continue;
    }
    const parsed = parseStructuredBlock(chunk);
    if (parsed) results.push(parsed);
  }

  return results.length > 0 ? results : null;
}

function parseMarkdownFallback(text: string): Array<{ text: string; replies: string[] }> {
  let chunks: string[] = [];

  if (/^\s*---\s*$/m.test(text)) {
    chunks = text.split(/^\s*---\s*$/m);
  } else if (/^#{1,4}\s+/m.test(text)) {
    chunks = text.split(/(?=^#{1,4}\s+)/m);
  } else {
    chunks = text.split(/\n{2,}(?=\d+\.\s+)/);
  }

  const results: Array<{ text: string; replies: string[] }> = [];
  for (const rawChunk of chunks) {
    let chunk = rawChunk.trim();
    if (!chunk) continue;

    // Strip generic markdown heading line like "### Ide 1: Judul..."
    const lines = chunk.split(/\r?\n/);
    if (/^#{1,4}\s+/.test(lines[0])) {
      const headingContent = lines[0].replace(/^#{1,4}\s+/, '').trim();
      const bodyAfterHeading = lines.slice(1).join('\n').trim();
      if (bodyAfterHeading) {
        chunk = bodyAfterHeading;
      } else {
        chunk = headingContent;
      }
    } else if (/^\d+\.\s+/.test(lines[0])) {
      chunk = chunk.replace(/^\d+\.\s+/, '').trim();
    }

    const parsed = parseStructuredBlock(chunk);
    if (parsed) results.push(parsed);
  }

  return results;
}

export function parseImportedIdeas(
  rawInput: string,
  existingIdeas: IdeaItem[]
): ParseImportResult {
  const unwrapped = unwrapOuterCodeFence(rawInput);
  if (!unwrapped) {
    return { formatDetected: 'empty', items: [] };
  }

  const existingSigs = new Set(existingIdeas.map((i) => normalizeSignature(i.text)));
  const makeCandidates = (
    rows: Array<{ text: string; replies: string[] }>,
    formatDetected: ImportFormatDetected
  ): ParseImportResult => ({
    formatDetected,
    items: rows.map((row, idx) => ({
      tempId: `imp_${Date.now().toString(36)}_${idx}`,
      text: row.text,
      replies: row.replies,
      isDuplicate: existingSigs.has(normalizeSignature(row.text)),
    })),
  });

  const structuredParsed = parseStructuredIdeas(unwrapped);
  if (structuredParsed) {
    return makeCandidates(structuredParsed, 'structured-md');
  }

  const jsonParsed = tryParseJsonIdeas(unwrapped);
  if (jsonParsed) {
    return makeCandidates(jsonParsed, 'json');
  }

  const mdFallback = parseMarkdownFallback(unwrapped);
  return makeCandidates(mdFallback, mdFallback.length > 0 ? 'markdown-fallback' : 'empty');
}

export function splitOverlongPostToReply(
  text: string,
  existingReplies: string[]
): { text: string; replies: string[] } {
  const clean = text.trim();
  const safeMax = IDEA_MAX_CHARS - 20; // 280 chars (< 300 hard guard)
  if (clean.length < IDEA_MAX_CHARS) {
    return { text: clean, replies: existingReplies };
  }

  const windowSlice = clean.slice(0, safeMax + 1);
  let splitAt = -1;

  // 1. Prefer paragraph break
  const paraIdx = windowSlice.lastIndexOf('\n\n');
  if (paraIdx >= 80) splitAt = paraIdx;

  // 2. Else newline
  if (splitAt < 0) {
    const lineIdx = windowSlice.lastIndexOf('\n');
    if (lineIdx >= 80) splitAt = lineIdx;
  }

  // 3. Else sentence end
  if (splitAt < 0) {
    const sentenceMatches = [...windowSlice.matchAll(/[.!?]\s+/g)];
    for (let i = sentenceMatches.length - 1; i >= 0; i -= 1) {
      const m = sentenceMatches[i];
      if (typeof m.index === 'number' && m.index >= 80) {
        splitAt = m.index + 1;
        break;
      }
    }
  }

  // 4. Else word boundary
  if (splitAt < 0) {
    const spaceIdx = windowSlice.lastIndexOf(' ');
    splitAt = spaceIdx >= 60 ? spaceIdx : safeMax;
  }

  const head = clean.slice(0, splitAt).trim();
  const tail = clean.slice(splitAt).trim();
  const nextReplies = tail ? [tail, ...existingReplies] : existingReplies;
  return { text: head, replies: nextReplies };
}
