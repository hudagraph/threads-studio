import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Layers,
  Menu,
  Plug,
  RefreshCw,
  Search,
  Settings,
  User,
  X,
} from 'lucide-react';
import type {
  AccountProfile,
  AccountSnapshot,
  IdeaItem,
  PostRecord,
  StudioSettings,
  WorkspaceData,
} from './types/threads';
import {
  DEFAULT_PROFILE,
  DEFAULT_STUDIO_SETTINGS,
  getAccountProfile,
  getStudioSettings,
  getThreadsApiStatus,
  loadDemoHeroState,
  loadWorkspace,
  saveCollection,
  saveDemoHeroState,
  saveStudioSettings,
  triggerThreadsSync,
  uploadCustomHeroImage,
  type ThreadsSyncStatus,
} from './services/storage';
import { formatCompact, todayWib } from './utils/analytics';
import { Sidebar, type ActiveTab } from './components/Sidebar';
import { OverviewTab } from './components/OverviewTab';
import { ContentAuditTab } from './components/ContentAuditTab';
import { GrowthTab } from './components/GrowthTab';
import { IdeasTab } from './components/IdeasTab';
import { PostDetailModal } from './components/PostDetailModal';
import { ApiStatusModal } from './components/ApiStatusModal';
import { SettingsModal } from './components/SettingsModal';
import { DEMO_PROFILE, DEMO_WORKSPACE } from './data/demoWorkspace';
import { resolveHeroPresetSrc } from './data/heroPresets';

const EMPTY_WORKSPACE: WorkspaceData = {
  posts: [],
  snapshots: [],
  ideas: [],
};

export function App() {
  const [data, setData] = useState<WorkspaceData>(EMPTY_WORKSPACE);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [globalSearch, setGlobalSearch] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showApiModal, setShowApiModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [selectedPost, setSelectedPost] = useState<PostRecord | null>(null);
  const [ideaPrefill, setIdeaPrefill] = useState('');
  const [threadsStatus, setThreadsStatus] = useState<ThreadsSyncStatus | null>(null);
  const [profile, setProfile] = useState<AccountProfile>(DEFAULT_PROFILE);
  const [studioSettings, setStudioSettings] = useState<StudioSettings>(DEFAULT_STUDIO_SETTINGS);
  const [demoMode, setDemoMode] = useState(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('demo') === '1'
  );
  const [demoData, setDemoData] = useState<WorkspaceData>(DEMO_WORKSPACE);
  const [demoHeroState, setDemoHeroState] = useState(() => loadDemoHeroState());
  const [syncing, setSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [storageMode, setStorageMode] = useState<'local-files' | 'browser-localstorage'>('local-files');
  const [isOffline, setIsOffline] = useState(
    () => typeof navigator !== 'undefined' && navigator.onLine === false
  );

  useEffect(() => {
    const onOffline = () => setIsOffline(true);
    const onOnline = () => setIsOffline(false);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([loadWorkspace(), getAccountProfile(), getStudioSettings()]).then(
      ([res, prof, settingsRes]) => {
        if (!active) return;
        setData(res.data);
        setStorageMode(res.storageMode);
        setProfile(prof);
        setStudioSettings(settingsRes);
        if (res.unreadable.length > 0) {
          setSyncNotice({
            type: 'err',
            text: `Gagal membaca ${res.unreadable.map((key) => `data/${key}.json`).join(', ')}. Yang tampil adalah salinan terakhir di browser, dan file aslinya tidak akan ditimpa.`,
          });
        }
        setLoading(false);
        if (res.storageMode === 'local-files') {
          void getThreadsApiStatus().then((st) => {
            if (active && st) setThreadsStatus(st);
          });
        }
      }
    );
    return () => {
      active = false;
    };
  }, []);

  const activeData = demoMode ? demoData : data;
  const activeProfile = demoMode ? DEMO_PROFILE : profile;
  const activeSettings = demoMode ? demoHeroState.settings : studioSettings;
  const activeCustomHeroUrl = demoMode ? demoHeroState.customHeroUrl : profile.customHeroUrl;
  const resolvedHeroUrl =
    activeSettings.heroType === 'custom' && activeCustomHeroUrl
      ? activeCustomHeroUrl
      : resolveHeroPresetSrc(activeSettings.heroPresetId);

  async function handleSelectPreset(presetId: string) {
    if (demoMode) {
      const nextSettings: StudioSettings = { heroType: 'preset', heroPresetId: presetId };
      setDemoHeroState((prev) => {
        saveDemoHeroState(nextSettings, prev.customHeroUrl);
        return { settings: nextSettings, customHeroUrl: prev.customHeroUrl };
      });
      return;
    }
    const nextSettings: StudioSettings = { heroType: 'preset', heroPresetId: presetId };
    setStudioSettings(nextSettings);
    const saved = await saveStudioSettings(nextSettings);
    setStudioSettings(saved);
  }

  async function handleSelectCustomHero() {
    if (!activeCustomHeroUrl) return;
    if (demoMode) {
      const nextSettings: StudioSettings = {
        ...demoHeroState.settings,
        heroType: 'custom',
      };
      setDemoHeroState((prev) => {
        saveDemoHeroState(nextSettings, prev.customHeroUrl);
        return { settings: nextSettings, customHeroUrl: prev.customHeroUrl };
      });
      return;
    }
    const nextSettings: StudioSettings = { ...studioSettings, heroType: 'custom' };
    setStudioSettings(nextSettings);
    const saved = await saveStudioSettings(nextSettings);
    setStudioSettings(saved);
  }

  async function handleUploadCustomHero(dataUrl: string) {
    if (demoMode) {
      const nextSettings: StudioSettings = {
        ...demoHeroState.settings,
        heroType: 'custom',
      };
      saveDemoHeroState(nextSettings, dataUrl);
      setDemoHeroState({ settings: nextSettings, customHeroUrl: dataUrl });
      return;
    }
    const result = await uploadCustomHeroImage(dataUrl);
    setProfile((prev) => ({ ...prev, customHeroUrl: result.customHeroUrl }));
    setStudioSettings(result.settings);
  }

  async function persistCollection<K extends keyof WorkspaceData>(
    key: K,
    nextItems: WorkspaceData[K]
  ) {
    if (demoMode) {
      setDemoData((prev) => ({ ...prev, [key]: nextItems }));
      return;
    }
    setData((prev) => ({ ...prev, [key]: nextItems }));
    const saved = await saveCollection(key, nextItems);
    if (saved.merged) {
      const merged = saved.merged;
      // Skip if the user edited again meanwhile; that newer save is already queued
      setData((prev) => (prev[key] === nextItems ? { ...prev, [key]: merged } : prev));
    }
    if (storageMode === 'local-files' && saved.mode === 'browser-localstorage') {
      setSyncNotice({
        type: 'err',
        text: `Perubahan baru tersimpan sementara di browser, belum ke file (${saved.error}). Akan disimpan otomatis setelah server lokal normal dan halaman dimuat ulang.`,
      });
    }
  }

  function handleEnableDemo() {
    setDemoData(DEMO_WORKSPACE);
    setDemoMode(true);
    setSyncNotice(null);
    setActiveTab('overview');
  }

  function handleExitDemo() {
    setDemoMode(false);
  }

  async function handleSyncThreads() {
    if (!threadsStatus?.configured) {
      setShowApiModal(true);
      return;
    }
    setSyncing(true);
    setSyncNotice(null);
    try {
      const result = await triggerThreadsSync();
      const [refreshed, prof, st] = await Promise.all([
        loadWorkspace(),
        getAccountProfile(),
        getThreadsApiStatus(),
      ]);
      setData(refreshed.data);
      setProfile(prof);
      setDemoMode(false);
      if (st) setThreadsStatus(st);
      const problems = [
        result.failed > 0 ? `metrik ${result.failed} post gagal ditarik (angka lama dipertahankan)` : '',
        result.snapshotSaved ? '' : 'statistik akun gagal ditarik (snapshot hari ini tidak disimpan)',
      ].filter(Boolean);
      const summaryText = `Sync ${result.username}: ${result.fetched} item ditarik (${result.added} baru, ${result.updated} update)`;
      setSyncNotice(
        problems.length > 0
          ? { type: 'err', text: `${summaryText}, tapi ${problems.join(' dan ')}. Coba sync lagi nanti.` }
          : { type: 'ok', text: `${summaryText}.` }
      );
    } catch (err) {
      setSyncNotice({
        type: 'err',
        text: (err as Error).message || 'Sync Threads API gagal.',
      });
    } finally {
      setSyncing(false);
    }
  }

  function handleExportBackup() {
    const blob = new Blob([JSON.stringify(activeData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProfile.username || 'threads'}-insight-backup-${todayWib()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleAddSnapshot(snap: AccountSnapshot) {
    const next = [...activeData.snapshots, snap].sort((a, b) => a.date.localeCompare(b.date));
    void persistCollection('snapshots', next);
  }

  function handleDeleteSnapshot(id: string) {
    void persistCollection(
      'snapshots',
      activeData.snapshots.filter((s) => s.id !== id)
    );
  }

  function handleAddIdea(idea: IdeaItem) {
    void persistCollection('ideas', [idea, ...activeData.ideas]);
  }

  function handleImportIdeas(newIdeas: IdeaItem[]) {
    if (newIdeas.length === 0) return;
    void persistCollection('ideas', [...newIdeas, ...activeData.ideas]);
  }

  function handleUpdateIdea(updated: IdeaItem) {
    void persistCollection(
      'ideas',
      activeData.ideas.map((item) => (item.id === updated.id ? updated : item))
    );
  }

  function handleDeleteIdea(id: string) {
    void persistCollection(
      'ideas',
      activeData.ideas.filter((item) => item.id !== id)
    );
  }

  function handleUsePostAsIdea(post: PostRecord) {
    const firstLine = post.text.split('\n')[0]?.trim() || post.text.slice(0, 90);
    setIdeaPrefill(
      `[Ide lanjutan dari post ${formatCompact(post.metrics.views)} views]\n${firstLine}\n\n`
    );
    setActiveTab('ideas');
  }

  const handleLabel = activeProfile.username ? `@${activeProfile.username}` : 'Threads';
  const profileHref =
    activeProfile.username && !demoMode
      ? `https://www.threads.com/@${activeProfile.username}`
      : 'https://www.threads.com/';
  const avatarSrc = activeProfile.customHeroUrl || activeProfile.profilePictureUrl || '';

  return (
    <div className="min-h-screen bg-[#e9ebef] p-3 text-[#111111] sm:p-4 lg:h-screen lg:overflow-hidden lg:p-4">
      <div className="mx-auto flex max-w-[1440px] gap-4 lg:h-full lg:gap-4">
        <Sidebar
          activeTab={activeTab}
          collapsed={sidebarCollapsed}
          mobileOpen={mobileMenuOpen}
          postsCount={activeData.posts.length}
          ideasCount={activeData.ideas.length}
          onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onSelectTab={(tab) => setActiveTab(tab)}
          onExportBackup={handleExportBackup}
        />

        {/* Floating Pure-White Main Panel */}
        <div className="flex min-w-0 flex-1 flex-col rounded-[26px] bg-white p-4 shadow-[0_12px_40px_rgba(0,0,0,0.05)] sm:p-5 lg:h-full lg:overflow-hidden">
          <header className="mb-3.5 flex shrink-0 flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-1 items-center gap-3">
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#f5f5f7] text-[#111111] lg:hidden"
                title="Buka menu"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="relative w-full max-w-sm">
                <Search className="pointer-events-none absolute top-2 left-3.5 h-4 w-4 text-zinc-400" />
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(e) => {
                    const val = e.target.value;
                    setGlobalSearch(val);
                    if (val.trim() && activeTab !== 'audit') {
                      setActiveTab('audit');
                    }
                  }}
                  placeholder="Cari post atau kata kunci..."
                  className="w-full rounded-xl bg-[#f5f5f7] py-1.5 pr-8 pl-10 text-xs font-medium text-[#111111] placeholder:text-zinc-400 focus:ring-2 focus:ring-[#111111]/15 focus:outline-none"
                />
                {globalSearch && (
                  <button
                    onClick={() => setGlobalSearch('')}
                    title="Reset pencarian"
                    className="absolute top-1.5 right-2 rounded-full p-0.5 text-zinc-400 hover:text-[#111111]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setShowSettingsModal(true)}
                title="Pengaturan Ilustrasi Hero"
                className="inline-flex items-center justify-center rounded-xl border border-zinc-200 bg-white p-1.5 text-[#111111] transition hover:bg-[#f5f5f7]"
              >
                <Settings className="h-3.5 w-3.5" />
              </button>

              <button
                onClick={() => setShowApiModal(true)}
                title="Status Koneksi Meta Threads API"
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#111111] transition hover:bg-[#f5f5f7]"
              >
                <span className="relative flex items-center">
                  <Plug className="h-3.5 w-3.5" />
                  {threadsStatus?.configured && (
                    <span className="ml-1.5 h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  )}
                </span>
                <span>API</span>
              </button>

              <button
                onClick={handleSyncThreads}
                disabled={syncing}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#111111] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                {syncing ? 'Syncing...' : 'Sync Threads'}
              </button>

              <a
                href={profileHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#f5f5f7] px-3 py-1.5 text-xs font-bold text-[#111111] transition hover:bg-zinc-200/70"
              >
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt={handleLabel}
                    className="h-6 w-6 rounded-full border border-zinc-200 bg-white object-cover object-top"
                  />
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border border-zinc-200 bg-white">
                    <User className="h-3.5 w-3.5 text-zinc-600" />
                  </span>
                )}
                <span className="hidden md:inline">{handleLabel}</span>
                <ExternalLink className="h-3 w-3 text-zinc-400" />
              </a>
            </div>
          </header>

          {isOffline && (
            <div className="mb-3 flex shrink-0 items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-900">
              <span>
                Koneksi internet terputus — data lokal tetap bisa dibaca, namun tombol Sync Threads
                membutuhkan koneksi internet.
              </span>
            </div>
          )}

          {demoMode && (
            <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-200 bg-[#f5f5f7] px-4 py-2 text-xs">
              <div className="text-zinc-700">
                <strong className="text-[#111111]">Mode Demo Aktif</strong> — data contoh ini hanya
                preview di browser (tidak tersimpan ke file). Jalankan{' '}
                <code className="rounded bg-white px-1.5 py-0.5 font-semibold text-[#111111]">
                  npm run setup
                </code>{' '}
                untuk akunmu.
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowApiModal(true)}
                  className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#111111] transition hover:bg-zinc-100"
                >
                  Panduan Setup
                </button>
                <button
                  type="button"
                  onClick={handleExitDemo}
                  className="rounded-lg bg-[#111111] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-zinc-800"
                >
                  Keluar Demo
                </button>
              </div>
            </div>
          )}

          {syncNotice && (
            <div
              className={`mb-3 flex shrink-0 items-center justify-between gap-3 rounded-2xl border px-4 py-2 text-xs ${
                syncNotice.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-red-200 bg-red-50 text-red-800'
              }`}
            >
              <div className="flex items-center gap-2 font-medium">
                {syncNotice.type === 'ok' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
                )}
                <span>{syncNotice.text}</span>
              </div>
              <button
                onClick={() => setSyncNotice(null)}
                className="rounded-lg p-1 opacity-60 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {loading ? (
            <div className="flex flex-1 items-center justify-center gap-2 text-sm font-medium text-zinc-500">
              <Layers className="h-4 w-4 animate-pulse text-[#111111]" />
              Memuat Threads Insight Studio...
            </div>
          ) : (
            <div className="min-h-0 flex-1">
              {activeTab === 'overview' && (
                <div className="lg:h-full lg:overflow-hidden">
                  <OverviewTab
                    data={activeData}
                    profile={activeProfile}
                    heroUrl={resolvedHeroUrl}
                    apiConfigured={Boolean(threadsStatus?.configured)}
                    onEnableDemo={handleEnableDemo}
                    onOpenApiModal={() => setShowApiModal(true)}
                    onNavigateTab={(tab) => setActiveTab(tab)}
                    onSelectPost={(post) => setSelectedPost(post)}
                  />
                </div>
              )}
              {activeTab === 'audit' && (
                <div className="lg:h-full lg:overflow-y-auto lg:pr-1">
                  <ContentAuditTab
                    posts={activeData.posts}
                    searchQuery={globalSearch}
                    onClearSearch={() => setGlobalSearch('')}
                    onSelectPost={(post) => setSelectedPost(post)}
                  />
                </div>
              )}
              {activeTab === 'growth' && (
                <div className="lg:h-full lg:overflow-y-auto lg:pr-1">
                  <GrowthTab
                    data={activeData}
                    onAddSnapshot={handleAddSnapshot}
                    onDeleteSnapshot={handleDeleteSnapshot}
                  />
                </div>
              )}
              {/* Stays mounted so unsaved drafts survive switching tabs */}
              <div
                className={
                  activeTab === 'ideas' ? 'lg:h-full lg:overflow-y-auto lg:pr-1' : 'hidden'
                }
              >
                <IdeasTab
                  posts={activeData.posts}
                  ideas={activeData.ideas}
                  prefillText={ideaPrefill}
                  onClearPrefill={() => setIdeaPrefill('')}
                  onAddIdea={handleAddIdea}
                  onImportIdeas={handleImportIdeas}
                  onUpdateIdea={handleUpdateIdea}
                  onDeleteIdea={handleDeleteIdea}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {showSettingsModal && (
        <SettingsModal
          demoMode={demoMode}
          accountLabel={handleLabel}
          settings={activeSettings}
          customHeroUrl={activeCustomHeroUrl}
          onSelectPreset={handleSelectPreset}
          onSelectCustom={handleSelectCustomHero}
          onUploadCustom={handleUploadCustomHero}
          onClose={() => setShowSettingsModal(false)}
        />
      )}

      {showApiModal && (
        <ApiStatusModal
          threadsStatus={threadsStatus}
          syncing={syncing}
          canTryDemo={!demoMode}
          onEnableDemo={handleEnableDemo}
          onTriggerSync={handleSyncThreads}
          onClose={() => setShowApiModal(false)}
        />
      )}

      {selectedPost && (
        <PostDetailModal
          post={selectedPost}
          onClose={() => setSelectedPost(null)}
          onUseAsIdea={handleUsePostAsIdea}
        />
      )}
    </div>
  );
}

export default App;
