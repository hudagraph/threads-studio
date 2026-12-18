import { useState } from 'react';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Download,
  Home,
  Lightbulb,
  Minus,
  Plus,
  TrendingUp,
  X,
} from 'lucide-react';

export type ActiveTab = 'overview' | 'audit' | 'growth' | 'ideas';

interface SidebarProps {
  activeTab: ActiveTab;
  collapsed: boolean;
  mobileOpen: boolean;
  postsCount: number;
  ideasCount: number;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onSelectTab: (tab: ActiveTab) => void;
  onExportBackup: () => void;
}

export function Sidebar({
  activeTab,
  collapsed,
  mobileOpen,
  postsCount,
  ideasCount,
  onToggleCollapse,
  onCloseMobile,
  onSelectTab,
  onExportBackup,
}: SidebarProps) {
  const [threadsExpanded, setThreadsExpanded] = useState(true);
  const isThreadsSubActive =
    activeTab === 'audit' || activeTab === 'growth' || activeTab === 'ideas';

  const content = (
    <div className="flex h-full flex-col justify-between p-3">
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-0.5">
        {/* Brand Header */}
        <div
          className={`flex items-center ${
            collapsed ? 'justify-center' : 'justify-between px-2'
          } pt-0.5`}
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[#111111]">
              <SparkStarLogo />
            </div>
            {!collapsed && (
              <span className="text-[16px] font-extrabold tracking-tight text-[#111111]">
                Menu
              </span>
            )}
          </div>

          <button
            onClick={onToggleCollapse}
            title={collapsed ? 'Perlebar sidebar' : 'Ciutkan sidebar'}
            className="hidden h-7 w-7 items-center justify-center rounded-full border border-zinc-200/90 bg-white text-zinc-600 transition hover:text-[#111111] lg:inline-flex"
          >
            {collapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronLeft className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            onClick={onCloseMobile}
            title="Tutup menu"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white text-zinc-600 lg:hidden"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Main Navigation */}
        <nav className="space-y-1">
          <button
            onClick={() => {
              onSelectTab('overview');
              onCloseMobile();
            }}
            title="Overview"
            className={`flex w-full items-center transition ${
              collapsed ? 'justify-center py-2' : 'gap-3 px-3.5 py-2'
            } rounded-full text-[13px] font-semibold ${
              activeTab === 'overview'
                ? collapsed
                  ? 'bg-white text-[#111111] shadow-xs'
                  : 'bg-[#111111] text-white shadow-xs'
                : 'text-zinc-600 hover:bg-white/70 hover:text-[#111111]'
            }`}
          >
            <Home className="h-4 w-4 shrink-0" strokeWidth={1.9} />
            {!collapsed && <span>Overview</span>}
          </button>

          {/* Threads Group */}
          <div className="pt-0.5">
            <button
              onClick={() => {
                if (collapsed) {
                  onSelectTab('audit');
                } else {
                  setThreadsExpanded((prev) => !prev);
                }
              }}
              title="Threads"
              className={`flex w-full items-center rounded-full text-[13px] font-semibold transition ${
                collapsed ? 'justify-center py-2' : 'justify-between px-3.5 py-2'
              } ${
                isThreadsSubActive
                  ? collapsed
                    ? 'bg-white text-[#111111] shadow-xs'
                    : 'bg-[#111111] text-white shadow-xs'
                  : 'text-zinc-700 hover:bg-white/70 hover:text-[#111111]'
              }`}
            >
              <span className="flex items-center gap-3">
                <BarChart3 className="h-4 w-4 shrink-0" strokeWidth={1.9} />
                {!collapsed && <span>Threads</span>}
              </span>
              {!collapsed &&
                (threadsExpanded ? (
                  <Minus className="h-3.5 w-3.5 opacity-80" />
                ) : (
                  <Plus className="h-3.5 w-3.5 opacity-80" />
                ))}
            </button>

            {collapsed && (
              <div className="my-2 flex justify-center">
                <div className="h-12 w-px bg-zinc-300" />
              </div>
            )}

            {!collapsed && threadsExpanded && (
              <div className="mt-2 ml-5 space-y-1 border-l border-zinc-300/90 pl-3">
                <SubNavButton
                  active={activeTab === 'audit'}
                  icon={<BarChart3 className="h-3.5 w-3.5 shrink-0" />}
                  label="Audit Performa"
                  badge={postsCount}
                  onClick={() => {
                    onSelectTab('audit');
                    onCloseMobile();
                  }}
                />
                <SubNavButton
                  active={activeTab === 'growth'}
                  icon={<TrendingUp className="h-3.5 w-3.5 shrink-0" />}
                  label="Growth"
                  onClick={() => {
                    onSelectTab('growth');
                    onCloseMobile();
                  }}
                />
                <SubNavButton
                  active={activeTab === 'ideas'}
                  icon={<Lightbulb className="h-3.5 w-3.5 shrink-0" />}
                  label="Bank Ide"
                  badge={ideasCount}
                  darkBadge
                  onClick={() => {
                    onSelectTab('ideas');
                    onCloseMobile();
                  }}
                />
              </div>
            )}

            {collapsed && (
              <div className="space-y-1.5">
                <button
                  onClick={() => onSelectTab('growth')}
                  title="Growth"
                  className={`flex w-full justify-center rounded-full py-2 transition ${
                    activeTab === 'growth'
                      ? 'bg-[#111111] text-white'
                      : 'text-zinc-600 hover:bg-white/70'
                  }`}
                >
                  <TrendingUp className="h-4 w-4" strokeWidth={1.9} />
                </button>
                <button
                  onClick={() => onSelectTab('ideas')}
                  title="Bank Ide"
                  className={`flex w-full justify-center rounded-full py-2 transition ${
                    activeTab === 'ideas'
                      ? 'bg-[#111111] text-white'
                      : 'text-zinc-600 hover:bg-white/70'
                  }`}
                >
                  <Lightbulb className="h-4 w-4" strokeWidth={1.9} />
                </button>
              </div>
            )}
          </div>
        </nav>
      </div>

      {/* Bottom Actions */}
      <div className="shrink-0 space-y-1 border-t border-zinc-200/80 pt-2.5">
        <button
          onClick={onExportBackup}
          title="Export Backup JSON"
          className={`flex w-full items-center rounded-full text-xs font-semibold text-zinc-700 transition hover:bg-white/80 hover:text-[#111111] ${
            collapsed ? 'justify-center py-2' : 'gap-2.5 px-3.5 py-2'
          }`}
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          {!collapsed && <span>Export JSON</span>}
        </button>
        {!collapsed && (
          <a
            href="https://www.threads.com/@hudagraph"
            target="_blank"
            rel="noreferrer"
            className="block px-3.5 pt-1 text-[10px] font-medium text-zinc-400 transition hover:text-[#111111]"
          >
            Built by @hudagraph
          </a>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden shrink-0 flex-col rounded-[26px] border border-white/80 bg-[#f4f4f6] shadow-[0_8px_30px_rgba(0,0,0,0.04)] transition-all duration-200 lg:flex lg:h-full lg:overflow-hidden ${
          collapsed ? 'w-[76px]' : 'w-[244px]'
        }`}
      >
        {content}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/35 backdrop-blur-xs" onClick={onCloseMobile} />
          <aside className="relative z-10 h-full w-[264px] overflow-y-auto bg-[#f4f4f6] shadow-2xl">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}

function SubNavButton({
  active,
  icon,
  label,
  badge,
  darkBadge,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  badge?: number;
  darkBadge?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center justify-between rounded-full px-3 py-1.5 text-xs transition ${
        active
          ? 'bg-white font-semibold text-[#111111] shadow-xs'
          : 'text-zinc-600 hover:bg-white/60 hover:text-[#111111]'
      }`}
    >
      <span className="flex items-center gap-2.5 truncate">
        {icon}
        <span className="truncate">{label}</span>
      </span>
      {typeof badge === 'number' && badge > 0 && (
        <span
          className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold ${
            darkBadge ? 'bg-[#111111] text-white' : 'bg-zinc-200/80 text-zinc-700'
          }`}
        >
          {badge}
        </span>
      )}
    </button>
  );
}

function SparkStarLogo() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 fill-[#111111]" aria-hidden="true">
      <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" />
    </svg>
  );
}
