import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ROOT_DIR = path.resolve(__dirname, '..', '..');
export const ENV_PATH = path.join(ROOT_DIR, '.env');
export const ENV_EXAMPLE_PATH = path.join(ROOT_DIR, '.env.example');

function stripQuotes(value) {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

export function loadEnv() {
  const merged = { ...process.env };
  if (!fs.existsSync(ENV_PATH)) {
    return merged;
  }

  const raw = fs.readFileSync(ENV_PATH, 'utf8');
  const lines = raw.split(/\r?\n/);

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;

    const key = trimmed.slice(0, eqIdx).trim();
    const val = stripQuotes(trimmed.slice(eqIdx + 1));
    if (val !== '' || !(key in merged)) {
      merged[key] = val;
    }
  }

  return merged;
}

function formatEnvValue(val) {
  const str = String(val ?? '');
  if (/[\s#'"]/.test(str)) {
    return `"${str.replace(/"/g, '\\"')}"`;
  }
  return str;
}

function atomicWriteText(filePath, content) {
  const tmpPath = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, content, 'utf8');
  try {
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    if (err && (err.code === 'EPERM' || err.code === 'EXDEV')) {
      fs.writeFileSync(filePath, content, 'utf8');
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } else {
      throw err;
    }
  }
}

export function upsertEnv(updates) {
  let content = '';
  if (fs.existsSync(ENV_PATH)) {
    content = fs.readFileSync(ENV_PATH, 'utf8');
  } else if (fs.existsSync(ENV_EXAMPLE_PATH)) {
    content = fs.readFileSync(ENV_EXAMPLE_PATH, 'utf8');
  }

  const lines = content ? content.split(/\r?\n/) : [];
  const pending = new Map(Object.entries(updates));
  const nextLines = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx > 0) {
        const key = trimmed.slice(0, eqIdx).trim();
        if (pending.has(key)) {
          const nextVal = pending.get(key);
          nextLines.push(`${key}=${formatEnvValue(nextVal)}`);
          pending.delete(key);
          continue;
        }
      }
    }
    nextLines.push(line);
  }

  if (pending.size > 0) {
    if (nextLines.length > 0 && nextLines[nextLines.length - 1] !== '') {
      nextLines.push('');
    }
    for (const [key, val] of pending.entries()) {
      nextLines.push(`${key}=${formatEnvValue(val)}`);
    }
  }

  const finalContent = `${nextLines.join('\n').replace(/\n+$/, '')}\n`;
  atomicWriteText(ENV_PATH, finalContent);
}

export function maskSecret(val) {
  const str = String(val || '').trim();
  if (!str) return '(kosong)';
  if (str.length <= 8) return `${str.slice(0, 2)}***`;
  return `${str.slice(0, 4)}...${str.slice(-4)}`;
}
