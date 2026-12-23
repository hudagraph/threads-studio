import type { AccountProfile, StudioSettings, WorkspaceData } from '../types/threads';
import { mergePending } from '../utils/mergePending';

export type CollectionKey = keyof WorkspaceData;
export type StorageMode = 'local-files' | 'browser-localstorage';

const LOCAL_STORAGE_PREFIX = 'threads_insight_studio_v1_';
const DEMO_SETTINGS_KEY = `${LOCAL_STORAGE_PREFIX}demo_settings`;
const DEMO_CUSTOM_HERO_KEY = `${LOCAL_STORAGE_PREFIX}demo_custom_hero`;

export const DEFAULT_STUDIO_SETTINGS: StudioSettings = {
  heroType: 'preset',
  heroPresetId: 'cat-reach',
};

export const DEFAULT_PROFILE: AccountProfile = {
  id: '',
  username: '',
  name: '',
  profilePictureUrl: '',
  customHeroUrl: null,
  syncedAt: '',
};

function readLocalFallback<T>(key: CollectionKey): T[] {
  try {
    const raw = window.localStorage.getItem(`${LOCAL_STORAGE_PREFIX}${key}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeLocalFallback(key: CollectionKey, items: unknown[]): void {
  try {
    window.localStorage.setItem(`${LOCAL_STORAGE_PREFIX}${key}`, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

type Row<K extends CollectionKey> = WorkspaceData[K][number];

/** Edits that never reached the file on disk, kept until the local server accepts them. */
interface PendingEdits<T> {
  baseIds: string[];
  items: T[];
}

const pendingKey = (key: CollectionKey) => `${LOCAL_STORAGE_PREFIX}pending_${key}`;

function readPending<T>(key: CollectionKey): PendingEdits<T> | null {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(pendingKey(key)) || 'null');
    return Array.isArray(parsed?.items) && Array.isArray(parsed?.baseIds) ? parsed : null;
  } catch {
    return null;
  }
}

function writePending<T>(key: CollectionKey, pending: PendingEdits<T>): boolean {
  try {
    window.localStorage.setItem(pendingKey(key), JSON.stringify(pending));
    return true;
  } catch {
    return false;
  }
}

function clearPending(key: CollectionKey): void {
  try {
    window.localStorage.removeItem(pendingKey(key));
  } catch {
    // Storage unavailable: nothing was stored either
  }
}

async function getRows<K extends CollectionKey>(key: K): Promise<Row<K>[]> {
  const res = await fetch(`/api/data/${key}`, { cache: 'no-store' });
  if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
  const data = await res.json();
  if (!Array.isArray(data)) throw new Error('Invalid array payload');
  return data;
}

async function putRows(key: CollectionKey, items: unknown[]): Promise<void> {
  const res = await fetch(`/api/data/${key}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(items),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error || `HTTP ${res.status}`);
  }
}

/** Collections whose in-memory copy came from disk, so writing them back in full is safe. */
const loadedFromDisk = new Set<CollectionKey>();

/** Reads the file and folds in any pending edits, writing the result back. */
async function reconcile<K extends CollectionKey>(key: K): Promise<Row<K>[]> {
  const disk = await getRows(key);
  const pending = readPending<Row<K>>(key);
  let rows = disk;
  if (pending) {
    rows = mergePending(disk, pending.items, pending.baseIds);
    await putRows(key, rows);
    clearPending(key);
  }
  loadedFromDisk.add(key);
  writeLocalFallback(key, rows);
  return rows;
}

async function fetchCollection<K extends CollectionKey>(
  key: K
): Promise<{ items: Row<K>[]; fromApi: boolean }> {
  try {
    return { items: await reconcile(key), fromApi: true };
  } catch (err) {
    loadedFromDisk.delete(key);
    const pending = readPending<Row<K>>(key);
    if (pending) return { items: pending.items, fromApi: false };
    const items = readLocalFallback<Row<K>>(key);
    if ((err as { status?: number }).status === 500 && items.length > 0) {
      // The file itself is damaged: keep the last good copy so it can be restored to disk
      writePending(key, { baseIds: items.map((item) => item.id), items });
    }
    return { items, fromApi: false };
  }
}

export async function loadWorkspace(): Promise<{
  data: WorkspaceData;
  storageMode: StorageMode;
  /** Files that could not be read although the local server responds */
  unreadable: CollectionKey[];
}> {
  const [postsRes, snapshotsRes, ideasRes] = await Promise.all([
    fetchCollection('posts'),
    fetchCollection('snapshots'),
    fetchCollection('ideas'),
  ]);
  const results = { posts: postsRes, snapshots: snapshotsRes, ideas: ideasRes };
  const failedKeys = (Object.keys(results) as CollectionKey[]).filter(
    (key) => !results[key].fromApi
  );
  const anyApi = failedKeys.length < 3;

  return {
    data: {
      posts: postsRes.items,
      snapshots: snapshotsRes.items,
      ideas: ideasRes.items,
    },
    storageMode: anyApi ? 'local-files' : 'browser-localstorage',
    unreadable: anyApi ? failedKeys : [],
  };
}

export interface SaveResult<K extends CollectionKey> {
  mode: StorageMode;
  /** Set when edits were merged with newer data on disk; replaces the in-memory copy */
  merged?: WorkspaceData[K];
  error?: string;
}

const saveQueues = new Map<CollectionKey, Promise<unknown>>();

/** Saves run one at a time per collection so an older save can never land last. */
export function saveCollection<K extends CollectionKey>(
  key: K,
  items: WorkspaceData[K]
): Promise<SaveResult<K>> {
  const run = (saveQueues.get(key) ?? Promise.resolve()).then(() => saveNow(key, items));
  saveQueues.set(key, run);
  return run;
}

async function saveNow<K extends CollectionKey>(
  key: K,
  items: WorkspaceData[K]
): Promise<SaveResult<K>> {
  const previous = readPending<Row<K>>(key);
  const baseIds = previous?.baseIds ?? readLocalFallback<Row<K>>(key).map((item) => item.id);
  const safeToOverwrite = loadedFromDisk.has(key) && !previous;
  const stored = writePending<Row<K>>(key, { baseIds, items: items as Row<K>[] });

  try {
    if (safeToOverwrite) {
      await putRows(key, items);
      clearPending(key);
      writeLocalFallback(key, items);
      return { mode: 'local-files' };
    }
    if (!stored) throw new Error('data di file belum terbaca');
    const merged = (await reconcile(key)) as WorkspaceData[K];
    return { mode: 'local-files', merged };
  } catch (err) {
    const reason = (err as Error).message;
    return {
      mode: 'browser-localstorage',
      error: stored ? reason : `${reason}; penyimpanan browser juga gagal, segera Export JSON`,
    };
  }
}

export interface ThreadsSyncStatus {
  configured: boolean;
  hasAppSecret: boolean;
  userId: string;
  tokenExpiresAt: string;
}

export interface ThreadsSyncResult {
  ok: boolean;
  username: string;
  userId: string;
  fetched: number;
  added: number;
  updated: number;
  skipped: number;
  failed: number;
  snapshotSaved: boolean;
  tokenRefreshed: boolean;
  totalPosts: number;
  followersCount: number | null;
  views7d: number | null;
  views30d: number | null;
  views90d: number | null;
}

export async function getAccountProfile(): Promise<AccountProfile> {
  try {
    const res = await fetch('/api/profile', { cache: 'no-store' });
    if (!res.ok) return DEFAULT_PROFILE;
    const data = (await res.json()) as Partial<AccountProfile>;
    return {
      ...DEFAULT_PROFILE,
      ...data,
    };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export async function getThreadsApiStatus(): Promise<ThreadsSyncStatus | null> {
  try {
    const res = await fetch('/api/threads/status', { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()) as ThreadsSyncStatus;
  } catch {
    return null;
  }
}

export async function triggerThreadsSync(): Promise<ThreadsSyncResult> {
  const res = await fetch('/api/threads/sync', { method: 'POST' });
  const data = (await res.json()) as ThreadsSyncResult & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Sync gagal (HTTP ${res.status})`);
  }
  return data;
}

export async function getStudioSettings(): Promise<StudioSettings> {
  try {
    const res = await fetch('/api/settings', { cache: 'no-store' });
    if (!res.ok) return DEFAULT_STUDIO_SETTINGS;
    const parsed = (await res.json()) as Partial<StudioSettings>;
    return {
      heroType: parsed.heroType === 'custom' ? 'custom' : 'preset',
      heroPresetId: parsed.heroPresetId || DEFAULT_STUDIO_SETTINGS.heroPresetId,
    };
  } catch {
    return DEFAULT_STUDIO_SETTINGS;
  }
}

export async function saveStudioSettings(settings: StudioSettings): Promise<StudioSettings> {
  const res = await fetch('/api/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings),
  });
  const data = (await res.json()) as StudioSettings & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Gagal menyimpan pengaturan (HTTP ${res.status})`);
  }
  return data;
}

export async function uploadCustomHeroImage(
  dataUrl: string
): Promise<{ customHeroUrl: string; settings: StudioSettings }> {
  const res = await fetch('/api/hero-upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dataUrl }),
  });
  const data = (await res.json()) as {
    ok?: boolean;
    customHeroUrl?: string;
    settings?: StudioSettings;
    error?: string;
  };
  if (!res.ok || !data.customHeroUrl) {
    throw new Error(data.error || 'Gagal mengunggah gambar ilustrasi.');
  }
  return {
    customHeroUrl: data.customHeroUrl,
    settings: data.settings || { heroType: 'custom', heroPresetId: 'cat-reach' },
  };
}

export function loadDemoHeroState(): {
  settings: StudioSettings;
  customHeroUrl: string | null;
} {
  try {
    const rawSettings = window.localStorage.getItem(DEMO_SETTINGS_KEY);
    const customHeroUrl = window.localStorage.getItem(DEMO_CUSTOM_HERO_KEY);
    const parsed = rawSettings ? (JSON.parse(rawSettings) as Partial<StudioSettings>) : {};
    const heroType = parsed.heroType === 'custom' && customHeroUrl ? 'custom' : 'preset';
    return {
      settings: {
        heroType,
        heroPresetId: parsed.heroPresetId || DEFAULT_STUDIO_SETTINGS.heroPresetId,
      },
      customHeroUrl: customHeroUrl || null,
    };
  } catch {
    return { settings: DEFAULT_STUDIO_SETTINGS, customHeroUrl: null };
  }
}

export function saveDemoHeroState(
  settings: StudioSettings,
  customHeroUrl: string | null
): void {
  try {
    window.localStorage.setItem(DEMO_SETTINGS_KEY, JSON.stringify(settings));
    if (customHeroUrl) {
      window.localStorage.setItem(DEMO_CUSTOM_HERO_KEY, customHeroUrl);
    } else {
      window.localStorage.removeItem(DEMO_CUSTOM_HERO_KEY);
    }
  } catch {
    // Ignore localStorage quota issues
  }
}
