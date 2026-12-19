'use client';

import { useState, useEffect, useCallback, useRef, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  RotateCw,
  Home,
  Plus,
  X,
  Lock,
  Search,
  Star,
  Bookmark,
  Sun,
  Moon,
  Globe,
  BookOpen,
  Layers,
  Compass,
} from 'lucide-react';
import type {
  BookmarkItem,
  BrowserTab,
  HistoryEntry,
  QuickSite,
  TabViewKind,
  WebEngineMode,
} from '@/types/browser';
import { DEFAULT_QUICK_SITES } from '@/data/sites';
import {
  getDisplayTitle,
  isSafeHttpUrl,
  parseAddressInput,
  routeUrlToTarget,
} from '@/utils/url';
import { SiteMark } from '@/components/SiteMark';
import { HomeView } from '@/components/HomeView';
import { YouTubeView } from '@/components/YouTubeView';
import { SearchView } from '@/components/SearchView';
import { ReaderView } from '@/components/ReaderView';
import { WebFrameView } from '@/components/WebFrameView';
import { AddSiteModal } from '@/components/AddSiteModal';
import { BrowserSidebar } from '@/components/BrowserSidebar';

const STORAGE_KEYS = {
  theme: 'orbit_theme_v1',
  customSites: 'orbit_custom_sites_v1',
  bookmarks: 'orbit_bookmarks_v1',
  history: 'orbit_history_v1',
};

function createHomeTab(id = 'tab-initial'): BrowserTab {
  return {
    id,
    title: 'New Tab',
    kind: 'home',
    url: 'orbit://home',
    engineMode: 'proxy',
    isLoading: false,
    reloadKey: 0,
    history: [
      {
        kind: 'home',
        url: 'orbit://home',
        title: 'New Tab',
        timestamp: 0,
      },
    ],
    historyIndex: 0,
  };
}

function makeUniqueTabId(): string {
  return `tab-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function safeReadStorage<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined') return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function OrbitBrowser() {
  const [hydrated, setHydrated] = useState(false);
  const [dark, setDark] = useState(false);
  const [tabs, setTabs] = useState<BrowserTab[]>(() => [createHomeTab('tab-initial')]);
  const [activeTabId, setActiveTabId] = useState<string>('tab-initial');
  const [addressInput, setAddressInput] = useState('');
  const [customSites, setCustomSites] = useState<QuickSite[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [globalHistory, setGlobalHistory] = useState<HistoryEntry[]>([]);

  const [addSiteOpen, setAddSiteOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<'bookmarks' | 'history'>('bookmarks');
  const addressRef = useRef<HTMLInputElement | null>(null);

  // Hydrate saved state safely on client mount (avoids Next.js SSR mismatch)
  useEffect(() => {
    try {
      const savedTheme = window.localStorage.getItem(STORAGE_KEYS.theme);
      if (savedTheme === 'dark') {
        setDark(true);
        document.documentElement.classList.add('dark');
      }
    } catch {
      // ignore storage restrictions inside sandboxed iframes
    }
    setCustomSites(safeReadStorage<QuickSite[]>(STORAGE_KEYS.customSites, []));
    setBookmarks(safeReadStorage<BookmarkItem[]>(STORAGE_KEYS.bookmarks, []));
    setGlobalHistory(safeReadStorage<HistoryEntry[]>(STORAGE_KEYS.history, []));
    setHydrated(true);
  }, []);

  // Sync Tailwind v4 class-based dark mode after hydration
  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    if (dark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, dark ? 'dark' : 'light');
    } catch {
      // ignore storage restrictions inside sandboxed iframes
    }
  }, [dark, hydrated]);

  // Persist user data after hydration
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEYS.customSites, JSON.stringify(customSites));
    } catch {
      // ignore storage quota errors
    }
  }, [customSites, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEYS.bookmarks, JSON.stringify(bookmarks));
    } catch {
      // ignore
    }
  }, [bookmarks, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.history,
        JSON.stringify(globalHistory.slice(0, 60))
      );
    } catch {
      // ignore
    }
  }, [globalHistory, hydrated]);

  const resolvedActiveId = tabs.some((t) => t.id === activeTabId)
    ? activeTabId
    : tabs[0]?.id || '';
  const activeTab = tabs.find((t) => t.id === resolvedActiveId) || tabs[0];

  const allSites = [...DEFAULT_QUICK_SITES, ...customSites];
  const pinnedBarSites = allSites.filter((s) => s.isPinnedBar);

  useEffect(() => {
    if (!activeTab) return;
    if (activeTab.kind === 'home') {
      setAddressInput('');
    } else if (activeTab.kind === 'search' && activeTab.query) {
      setAddressInput(activeTab.query);
    } else {
      setAddressInput(activeTab.url);
    }
  }, [activeTab?.id, activeTab?.url, activeTab?.kind, activeTab?.query]);

  const pushGlobalHistory = useCallback((entry: HistoryEntry) => {
    if (entry.kind === 'home') return;
    setGlobalHistory((prev) => {
      const deduped = prev.filter((item) => item.url !== entry.url);
      return [entry, ...deduped].slice(0, 60);
    });
  }, []);

  const navigateTab = useCallback(
    (
      tabId: string,
      entry: {
        kind: TabViewKind;
        url: string;
        title: string;
        query?: string;
        videoId?: string;
        engineMode?: WebEngineMode;
      },
      recordHistory = true
    ) => {
      const historyItem: HistoryEntry = {
        kind: entry.kind,
        url: entry.url,
        title: entry.title,
        query: entry.query,
        videoId: entry.videoId,
        engineMode: entry.engineMode || 'proxy',
        timestamp: Date.now(),
      };

      setTabs((prev) =>
        prev.map((tab) => {
          if (tab.id !== tabId) return tab;
          const nextHistory = recordHistory
            ? [...tab.history.slice(0, tab.historyIndex + 1), historyItem]
            : tab.history;
          return {
            ...tab,
            kind: entry.kind,
            url: entry.url,
            title: entry.title,
            query: entry.query,
            videoId: entry.videoId,
            engineMode: entry.engineMode || tab.engineMode || 'proxy',
            isLoading: entry.kind === 'web' || entry.kind === 'reader',
            reloadKey: tab.reloadKey + 1,
            history: nextHistory,
            historyIndex: recordHistory ? nextHistory.length - 1 : tab.historyIndex,
          };
        })
      );

      if (recordHistory) {
        pushGlobalHistory(historyItem);
      }
    },
    [pushGlobalHistory]
  );

  const openInNewTab = useCallback(
    (entry: {
      kind: TabViewKind;
      url: string;
      title: string;
      query?: string;
      videoId?: string;
      engineMode?: WebEngineMode;
    }) => {
      const newTab = createHomeTab(makeUniqueTabId());
      const historyItem: HistoryEntry = {
        kind: entry.kind,
        url: entry.url,
        title: entry.title,
        query: entry.query,
        videoId: entry.videoId,
        engineMode: entry.engineMode || 'proxy',
        timestamp: Date.now(),
      };
      const initialized: BrowserTab = {
        ...newTab,
        kind: entry.kind,
        url: entry.url,
        title: entry.title,
        query: entry.query,
        videoId: entry.videoId,
        engineMode: entry.engineMode || 'proxy',
        history: [historyItem],
        historyIndex: 0,
      };
      setTabs((prev) => [...prev, initialized]);
      setActiveTabId(initialized.id);
      if (entry.kind !== 'home') {
        pushGlobalHistory(historyItem);
      }
    },
    [pushGlobalHistory]
  );

  const handleOpenNewBlankTab = useCallback(() => {
    const newTab = createHomeTab(makeUniqueTabId());
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newTab.id);
    setTimeout(() => addressRef.current?.focus(), 60);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        addressRef.current?.focus();
        addressRef.current?.select();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 't') {
        e.preventDefault();
        handleOpenNewBlankTab();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleOpenNewBlankTab]);

  const handleCloseTab = (tabId: string) => {
    setTabs((prev) => {
      if (prev.length === 1) {
        const fresh = createHomeTab(makeUniqueTabId());
        setActiveTabId(fresh.id);
        return [fresh];
      }
      const idx = prev.findIndex((t) => t.id === tabId);
      const next = prev.filter((t) => t.id !== tabId);
      if (tabId === resolvedActiveId) {
        const fallback = next[Math.max(0, idx - 1)] || next[0];
        setActiveTabId(fallback.id);
      }
      return next;
    });
  };

  const handleAddressSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!activeTab) return;
    const target = parseAddressInput(addressInput);
    navigateTab(activeTab.id, { ...target, engineMode: activeTab.engineMode });
  };

  const handleOpenQuickSite = useCallback(
    (site: QuickSite, newTab = false) => {
      const target = {
        kind: site.preferredView,
        url: site.url,
        title: site.name,
        query: '',
        engineMode: 'proxy' as WebEngineMode,
      };
      if (newTab || !activeTab) {
        openInNewTab(target);
      } else {
        navigateTab(activeTab.id, target);
      }
    },
    [activeTab, navigateTab, openInNewTab]
  );

  const handleOpenUrlRouted = useCallback(
    (tabId: string, rawUrl: string, newTab = false, preferredKind?: TabViewKind) => {
      if (!isSafeHttpUrl(rawUrl)) return;
      const target = routeUrlToTarget(rawUrl, preferredKind);
      if (newTab) {
        openInNewTab({ ...target, engineMode: 'proxy' });
      } else {
        navigateTab(tabId, { ...target, engineMode: 'proxy' });
      }
    },
    [navigateTab, openInNewTab]
  );

  const handleBack = () => {
    if (!activeTab || activeTab.historyIndex <= 0) return;
    const nextIdx = activeTab.historyIndex - 1;
    const entry = activeTab.history[nextIdx];
    setTabs((prev) =>
      prev.map((t) =>
        t.id === activeTab.id
          ? {
              ...t,
              kind: entry.kind,
              url: entry.url,
              title: entry.title,
              query: entry.query,
              videoId: entry.videoId,
              engineMode: entry.engineMode || 'proxy',
              historyIndex: nextIdx,
              reloadKey: t.reloadKey + 1,
            }
          : t
      )
    );
  };

  const handleForward = () => {
    if (!activeTab || activeTab.historyIndex >= activeTab.history.length - 1) return;
    const nextIdx = activeTab.historyIndex + 1;
    const entry = activeTab.history[nextIdx];
    setTabs((prev) =>
      prev.map((t) =>
        t.id === activeTab.id
          ? {
              ...t,
              kind: entry.kind,
              url: entry.url,
              title: entry.title,
              query: entry.query,
              videoId: entry.videoId,
              engineMode: entry.engineMode || 'proxy',
              historyIndex: nextIdx,
              reloadKey: t.reloadKey + 1,
            }
          : t
      )
    );
  };

  const handleReload = () => {
    if (!activeTab) return;
    setTabs((prev) =>
      prev.map((t) =>
        t.id === activeTab.id ? { ...t, reloadKey: t.reloadKey + 1, isLoading: true } : t
      )
    );
  };

  const handleHome = () => {
    if (!activeTab) return;
    navigateTab(activeTab.id, {
      kind: 'home',
      url: 'orbit://home',
      title: 'New Tab',
    });
  };

  const toggleBookmark = useCallback(
    (title: string, url: string, preferredView: TabViewKind = 'web') => {
      if (!isSafeHttpUrl(url)) return;
      setBookmarks((prev) => {
        const exists = prev.some((b) => b.url === url);
        if (exists) {
          return prev.filter((b) => b.url !== url);
        }
        return [
          {
            id: `bm-${Date.now()}`,
            title: title || getDisplayTitle(url),
            url,
            preferredView,
            createdAt: Date.now(),
          },
          ...prev,
        ];
      });
    },
    []
  );

  const isCurrentBookmarked =
    activeTab &&
    activeTab.kind !== 'home' &&
    bookmarks.some((b) => b.url === activeTab.url);

  const canGoBack = activeTab ? activeTab.historyIndex > 0 : false;
  const canGoForward = activeTab
    ? activeTab.historyIndex < activeTab.history.length - 1
    : false;

  const switchWebMode = (mode: 'proxy' | 'reader' | 'direct') => {
    if (!activeTab || activeTab.kind === 'home') return;
    if (mode === 'reader') {
      navigateTab(activeTab.id, {
        kind: 'reader',
        url: activeTab.url,
        title: activeTab.title,
      });
    } else {
      navigateTab(activeTab.id, {
        kind: 'web',
        url: activeTab.url,
        title: activeTab.title,
        engineMode: mode,
      });
    }
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Row 1: Tab Strip */}
      <div className="flex items-center gap-2 px-2.5 pt-2 bg-slate-200/80 dark:bg-slate-900 border-b border-slate-300/70 dark:border-slate-800 shrink-0 select-none">
        <div className="flex items-center gap-1.5 pl-1 pr-2 pb-1.5 shrink-0">
          <Compass className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <span className="text-xs font-bold tracking-tight text-slate-900 dark:text-white hidden sm:inline whitespace-nowrap">
            Orbit
          </span>
        </div>

        <div
          className="flex-1 flex items-end gap-1 overflow-x-auto no-scrollbar min-w-0"
          role="tablist"
          aria-label="Open browser tabs"
        >
          {tabs.map((tab) => {
            const isActive = tab.id === resolvedActiveId;
            return (
              <div
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                className={`group flex items-center gap-2 h-9 px-3 rounded-t-lg max-w-[210px] min-w-[115px] transition-colors shrink-0 border-t border-l border-r cursor-pointer ${
                  isActive
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white border-slate-300/80 dark:border-slate-800 -mb-px pb-px'
                    : 'bg-slate-300/45 dark:bg-slate-800/50 text-slate-600 dark:text-slate-400 border-transparent hover:bg-slate-100/70 dark:hover:bg-slate-800'
                }`}
                onClick={() => setActiveTabId(tab.id)}
              >
                <span className="shrink-0 flex items-center">
                  {tab.kind === 'home' ? (
                    <Layers className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                  ) : tab.kind === 'youtube' ? (
                    <SiteMark id="youtube" name="YouTube" size="sm" />
                  ) : tab.kind === 'search' ? (
                    <SiteMark id="google" name="Google" size="sm" />
                  ) : (
                    <SiteMark name={tab.title} size="sm" />
                  )}
                </span>
                <span className="text-xs font-medium truncate flex-1">{tab.title}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCloseTab(tab.id);
                  }}
                  aria-label={`Close ${tab.title}`}
                  className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white opacity-70 group-hover:opacity-100 transition-opacity cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}

          <button
            type="button"
            onClick={handleOpenNewBlankTab}
            aria-label="Open new tab"
            title="New tab (Ctrl+T)"
            className="h-8 w-8 mb-1 inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-300/60 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1 pb-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setSidebarTab('bookmarks');
              setSidebarOpen(true);
            }}
            aria-label="Open bookmarks and history"
            title="Bookmarks & History"
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-300/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Bookmark className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setDark((d) => !d)}
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={dark ? 'Light mode' : 'Dark mode'}
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-300/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Row 2: Navigation Controls & Address Bar */}
      <div className="flex items-center gap-2 px-3 py-2 bg-white dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={handleBack}
            disabled={!canGoBack}
            aria-label="Back"
            title="Back"
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleForward}
            disabled={!canGoForward}
            aria-label="Forward"
            title="Forward"
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleReload}
            aria-label="Reload"
            title="Reload tab"
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <RotateCw
              className={`w-3.5 h-3.5 ${activeTab?.isLoading ? 'animate-spin' : ''}`}
            />
          </button>
          <button
            type="button"
            onClick={handleHome}
            aria-label="Home"
            title="New Tab Home"
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleAddressSubmit} className="flex-1 flex items-center relative min-w-0">
          <span
            className="absolute left-3 text-slate-400 dark:text-slate-500 pointer-events-none"
            aria-hidden="true"
          >
            {activeTab?.kind === 'home' || activeTab?.kind === 'search' ? (
              <Search className="w-3.5 h-3.5" />
            ) : (
              <Lock className="w-3.5 h-3.5" />
            )}
          </span>
          <input
            ref={addressRef}
            type="text"
            value={addressInput}
            onChange={(e) => setAddressInput(e.target.value)}
            onFocus={(e) => e.currentTarget.select()}
            placeholder="Search or enter website URL (e.g. youtube.com, vercel.com)"
            className="w-full h-9 pl-9 pr-10 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs sm:text-[13px] font-mono text-slate-900 dark:text-slate-100 placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 transition-colors"
            aria-label="Address bar"
          />
          {activeTab && activeTab.kind !== 'home' && isSafeHttpUrl(activeTab.url) && (
            <button
              type="button"
              onClick={() => toggleBookmark(activeTab.title, activeTab.url, activeTab.kind)}
              aria-label={isCurrentBookmarked ? 'Remove bookmark' : 'Bookmark this page'}
              title={isCurrentBookmarked ? 'Saved in bookmarks' : 'Bookmark this page'}
              className="absolute right-2 p-1 rounded-md text-slate-400 hover:text-amber-500 transition-colors cursor-pointer"
            >
              <Star
                className={`w-4 h-4 ${
                  isCurrentBookmarked ? 'fill-amber-400 text-amber-400' : ''
                }`}
              />
            </button>
          )}
        </form>

        {activeTab && (activeTab.kind === 'web' || activeTab.kind === 'reader') && (
          <div
            className="hidden md:flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shrink-0"
            role="group"
            aria-label="Page rendering mode"
          >
            <button
              type="button"
              onClick={() => switchWebMode('proxy')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab.kind === 'web' && activeTab.engineMode === 'proxy'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Globe className="w-3 h-3" aria-hidden="true" />
              Proxy
            </button>
            <button
              type="button"
              onClick={() => switchWebMode('reader')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab.kind === 'reader'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <BookOpen className="w-3 h-3" aria-hidden="true" />
              Reader
            </button>
            <button
              type="button"
              onClick={() => switchWebMode('direct')}
              className={`px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab.kind === 'web' && activeTab.engineMode === 'direct'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Direct
            </button>
          </div>
        )}
      </div>

      {/* Row 3: Quick Bookmarks / Sites Bar */}
      <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 overflow-x-auto no-scrollbar shrink-0">
        {pinnedBarSites.map((site) => {
          const isCurrent =
            activeTab && activeTab.kind !== 'home' && activeTab.url.startsWith(site.url);
          return (
            <button
              key={site.id}
              type="button"
              onClick={(e) => handleOpenQuickSite(site, e.metaKey || e.ctrlKey)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isCurrent
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 border border-transparent'
              }`}
              title={`Open ${site.name} inside Orbit`}
            >
              <SiteMark
                id={site.id}
                name={site.name}
                shortCode={site.shortCode}
                accent={site.accent}
                size="sm"
              />
              <span>{site.name}</span>
            </button>
          );
        })}

        <span
          className="w-px h-4 bg-slate-300 dark:bg-slate-700 mx-1 shrink-0"
          aria-hidden="true"
        />

        <button
          type="button"
          onClick={() => setAddSiteOpen(true)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          Add Site
        </button>

        {activeTab && (activeTab.kind === 'web' || activeTab.kind === 'reader') && (
          <div
            className="md:hidden ml-auto flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800 shrink-0"
            role="group"
            aria-label="Mobile page rendering mode"
          >
            <button
              type="button"
              onClick={() => switchWebMode('proxy')}
              className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                activeTab.kind === 'web' && activeTab.engineMode === 'proxy'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Proxy
            </button>
            <button
              type="button"
              onClick={() => switchWebMode('reader')}
              className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                activeTab.kind === 'reader'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Reader
            </button>
            <button
              type="button"
              onClick={() => switchWebMode('direct')}
              className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                activeTab.kind === 'web' && activeTab.engineMode === 'direct'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Direct
            </button>
          </div>
        )}
      </div>

      {/* Main Browser Viewport */}
      <main className="flex-1 relative min-h-0 overflow-hidden bg-slate-50 dark:bg-slate-950">
        {tabs.map((tab) => {
          const isActive = tab.id === resolvedActiveId;
          return (
            <div
              key={tab.id}
              className="w-full h-full"
              style={{ display: isActive ? 'block' : 'none' }}
            >
              {tab.kind === 'home' && (
                <HomeView
                  sites={allSites}
                  recentHistory={globalHistory}
                  onNavigateInput={(raw) => {
                    const target = parseAddressInput(raw);
                    navigateTab(tab.id, { ...target, engineMode: 'proxy' });
                  }}
                  onOpenSite={(site, newTab) => handleOpenQuickSite(site, newTab)}
                  onOpenHistory={(entry) =>
                    navigateTab(tab.id, {
                      kind: entry.kind,
                      url: entry.url,
                      title: entry.title,
                      query: entry.query,
                      videoId: entry.videoId,
                      engineMode: entry.engineMode || 'proxy',
                    })
                  }
                  onRequestAddSite={() => setAddSiteOpen(true)}
                  onRemoveCustomSite={(siteId) =>
                    setCustomSites((prev) => prev.filter((s) => s.id !== siteId))
                  }
                />
              )}

              {tab.kind === 'youtube' && (
                <YouTubeView
                  initialQuery={tab.query}
                  initialVideoId={tab.videoId}
                  reloadKey={tab.reloadKey}
                  onVideoChange={(videoId, title) => {
                    const url = `https://www.youtube.com/watch?v=${videoId}`;
                    const historyItem: HistoryEntry = {
                      kind: 'youtube',
                      url,
                      title,
                      videoId,
                      query: tab.query,
                      engineMode: 'proxy',
                      timestamp: Date.now(),
                    };
                    setTabs((prev) =>
                      prev.map((t) => {
                        if (t.id !== tab.id) return t;
                        const nextHistory = [
                          ...t.history.slice(0, t.historyIndex + 1),
                          historyItem,
                        ];
                        return {
                          ...t,
                          url,
                          title,
                          videoId,
                          history: nextHistory,
                          historyIndex: nextHistory.length - 1,
                        };
                      })
                    );
                    pushGlobalHistory(historyItem);
                  }}
                  onQueryChange={(q) => {
                    setTabs((prev) =>
                      prev.map((t) =>
                        t.id === tab.id
                          ? {
                              ...t,
                              query: q,
                              url: `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
                              title: `${q} — YouTube`,
                            }
                          : t
                      )
                    );
                  }}
                  onOpenWebProxy={(url, newTab) =>
                    handleOpenUrlRouted(tab.id, url, Boolean(newTab), 'web')
                  }
                  onBookmark={(title, url) => toggleBookmark(title, url, 'youtube')}
                />
              )}

              {tab.kind === 'search' && (
                <SearchView
                  initialQuery={tab.query}
                  reloadKey={tab.reloadKey}
                  onQueryChange={(q) => {
                    setTabs((prev) =>
                      prev.map((t) =>
                        t.id === tab.id
                          ? {
                              ...t,
                              query: q,
                              url: `https://www.google.com/search?q=${encodeURIComponent(q)}`,
                              title: `${q} — Search`,
                            }
                          : t
                      )
                    );
                  }}
                  onOpenUrl={(url, newTab, mode) =>
                    handleOpenUrlRouted(tab.id, url, Boolean(newTab), mode)
                  }
                  onSearchYouTube={(q) =>
                    navigateTab(tab.id, {
                      kind: 'youtube',
                      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
                      title: `${q} — YouTube`,
                      query: q,
                    })
                  }
                />
              )}

              {tab.kind === 'reader' && (
                <ReaderView
                  url={tab.url}
                  reloadKey={tab.reloadKey}
                  onMetaUpdate={(title) => {
                    setTabs((prev) =>
                      prev.map((t) => (t.id === tab.id ? { ...t, title } : t))
                    );
                  }}
                  onOpenUrl={(url, newTab, mode) =>
                    handleOpenUrlRouted(tab.id, url, Boolean(newTab), mode)
                  }
                />
              )}

              {tab.kind === 'web' && (
                <WebFrameView
                  url={tab.url}
                  engineMode={tab.engineMode}
                  reloadKey={tab.reloadKey}
                  onLoadingChange={(loading) => {
                    setTabs((prev) =>
                      prev.map((t) =>
                        t.id === tab.id ? { ...t, isLoading: loading } : t
                      )
                    );
                  }}
                  onNavigateRequest={(url, newTab) =>
                    handleOpenUrlRouted(tab.id, url, newTab)
                  }
                  onMetaUpdate={({ url, title, favicon }) => {
                    setTabs((prev) =>
                      prev.map((t) =>
                        t.id === tab.id
                          ? {
                              ...t,
                              title: title ? title.slice(0, 60) : t.title,
                              url: url || t.url,
                              favicon: favicon !== undefined ? favicon : t.favicon,
                            }
                          : t
                      )
                    );
                  }}
                  onFallbackAction={(action, url) => {
                    if (action === 'reader') {
                      navigateTab(tab.id, {
                        kind: 'reader',
                        url,
                        title: tab.title,
                      });
                    } else if (action === 'direct') {
                      navigateTab(tab.id, {
                        kind: 'web',
                        url,
                        title: tab.title,
                        engineMode: 'direct',
                      });
                    } else {
                      handleReload();
                    }
                  }}
                />
              )}
            </div>
          );
        })}
      </main>

      <AddSiteModal
        open={addSiteOpen}
        onClose={() => setAddSiteOpen(false)}
        onAdd={(site) => setCustomSites((prev) => [...prev, site])}
      />

      <BrowserSidebar
        open={sidebarOpen}
        initialTab={sidebarTab}
        bookmarks={bookmarks}
        history={globalHistory}
        onClose={() => setSidebarOpen(false)}
        onOpenUrl={(url, newTab, kind) => {
          if (!activeTab) return;
          handleOpenUrlRouted(activeTab.id, url, newTab, kind);
        }}
        onRemoveBookmark={(id) =>
          setBookmarks((prev) => prev.filter((b) => b.id !== id))
        }
        onClearHistory={() => setGlobalHistory([])}
      />
    </div>
  );
}
