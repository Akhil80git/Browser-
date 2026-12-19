'use client';

import { useState, useEffect } from 'react';
import { X, Trash2, Bookmark, Clock, SquarePlus } from 'lucide-react';
import type { BookmarkItem, HistoryEntry } from '../types/browser';
import { SiteMark } from './SiteMark';
import { formatDomain } from '../utils/url';

interface BrowserSidebarProps {
  open: boolean;
  initialTab: 'bookmarks' | 'history';
  bookmarks: BookmarkItem[];
  history: HistoryEntry[];
  onClose: () => void;
  onOpenUrl: (url: string, newTab: boolean, kind?: BookmarkItem['preferredView']) => void;
  onRemoveBookmark: (id: string) => void;
  onClearHistory: () => void;
}

export function BrowserSidebar({
  open,
  initialTab,
  bookmarks,
  history,
  onClose,
  onOpenUrl,
  onRemoveBookmark,
  onClearHistory,
}: BrowserSidebarProps) {
  const [panelTab, setPanelTab] = useState<'bookmarks' | 'history'>(initialTab);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    setPanelTab(initialTab);
  }, [initialTab, open]);

  if (!open) return null;

  const q = filter.trim().toLowerCase();
  const filteredBookmarks = q
    ? bookmarks.filter(
        (b) => b.title.toLowerCase().includes(q) || b.url.toLowerCase().includes(q)
      )
    : bookmarks;
  const filteredHistory = q
    ? history.filter(
        (h) => h.title.toLowerCase().includes(q) || h.url.toLowerCase().includes(q)
      )
    : history;

  return (
    <aside
      className="fixed inset-y-0 right-0 z-40 w-full max-w-sm bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col shadow-xl"
      aria-label="Browser Library"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setPanelTab('bookmarks')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              panelTab === 'bookmarks'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
            Bookmarks
          </button>
          <button
            type="button"
            onClick={() => setPanelTab('history')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              panelTab === 'history'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            History
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close panel"
          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
        <input
          type="text"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder={`Filter ${panelTab}...`}
          className="flex-1 h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
        />
        {panelTab === 'history' && history.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="px-2.5 py-2 rounded-lg text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Clear
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto orbit-scroll px-3 py-2">
        {panelTab === 'bookmarks' ? (
          filteredBookmarks.length === 0 ? (
            <div className="py-12 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
              No bookmarks saved yet. Click the star icon in the address bar on any page to save it here.
            </div>
          ) : (
            <div className="space-y-1">
              {filteredBookmarks.map((bm) => (
                <div
                  key={bm.id}
                  className="group flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onOpenUrl(bm.url, false, bm.preferredView);
                      onClose();
                    }}
                    className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
                  >
                    <SiteMark name={bm.title} size="sm" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                        {bm.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono">
                        {formatDomain(bm.url)}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenUrl(bm.url, true, bm.preferredView)}
                    title="Open in new tab"
                    className="p-1.5 rounded-md text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <SquarePlus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveBookmark(bm.id)}
                    title="Remove bookmark"
                    className="p-1.5 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )
        ) : filteredHistory.length === 0 ? (
          <div className="py-12 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
            Browsing history will appear here as you open websites.
          </div>
        ) : (
          <div className="space-y-1">
            {filteredHistory.map((item, idx) => (
              <div
                key={`${item.url}-${item.timestamp}-${idx}`}
                className="group flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => {
                    onOpenUrl(item.url, false, item.kind);
                    onClose();
                  }}
                  className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
                >
                  <SiteMark name={item.title} size="sm" />
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono">
                      {formatDomain(item.url)}
                    </div>
                  </div>
                </button>
                <span className="text-[10px] text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0 tabular-nums">
                  {new Date(item.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
