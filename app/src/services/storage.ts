import type { AccountProfile, StudioSettings, WorkspaceData } from '../types/threads';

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

async function fetchCollection<T>(key: CollectionKey): Promise<{ items: T[]; fromApi: boolean }> {
  try {
    const res = await fetch(`/api/data/${key}`, { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    if (!Array.isArray(data)) {
      throw new Error('Invalid array payload');
    }
    writeLocalFallback(key, data);
    return { items: data as T[], fromApi: true };
  } catch {
    return { items: readLocalFallback<T>(key), fromApi: false };
  }
}

export async function loadWorkspace(): Promise<{
  data: WorkspaceData;
  storageMode: StorageMode;
}> {
  const [postsRes, snapshotsRes, ideasRes] = await Promise.all([
    fetchCollection<WorkspaceData['posts'][number]>('posts'),
    fetchCollection<WorkspaceData['snapshots'][number]>('snapshots'),
    fetchCollection<WorkspaceData['ideas'][number]>('ideas'),
  ]);

  const anyApi = postsRes.fromApi || snapshotsRes.fromApi || ideasRes.fromApi;

  return {
    data: {
      posts: postsRes.items,
      snapshots: snapshotsRes.items,
      ideas: ideasRes.items,
    },
    storageMode: anyApi ? 'local-files' : 'browser-localstorage',
  };
}

export async function saveCollection<K extends CollectionKey>(
  key: K,
  items: WorkspaceData[K]
): Promise<StorageMode> {
  writeLocalFallback(key, items);
  try {
    const res = await fetch(`/api/data/${key}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(items),
    });
    if (!res.ok) {
      return 'browser-localstorage';
    }
    return 'local-files';
  } catch {
    return 'browser-localstorage';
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
  totalPosts: number;
  followersCount: number | null;
  views7d: number;
  views30d?: number;
  views90d?: number;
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
