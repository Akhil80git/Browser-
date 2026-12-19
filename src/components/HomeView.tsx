'use client';

import { useState, type FormEvent } from 'react';
import {
  Search,
  Plus,
  Trash2,
  Clock,
  ArrowUpRight,
  SquarePlus,
} from 'lucide-react';
import type { HistoryEntry, QuickSite, SiteCategory } from '../types/browser';
import { SITE_CATEGORIES } from '../data/sites';
import { SiteMark } from './SiteMark';
import { formatDomain } from '../utils/url';

interface HomeViewProps {
  sites: QuickSite[];
  recentHistory: HistoryEntry[];
  onNavigateInput: (input: string) => void;
  onOpenSite: (site: QuickSite, newTab?: boolean) => void;
  onOpenHistory: (entry: HistoryEntry) => void;
  onRequestAddSite: () => void;
  onRemoveCustomSite: (siteId: string) => void;
}

export function HomeView({
  sites,
  recentHistory,
  onNavigateInput,
  onOpenSite,
  onOpenHistory,
  onRequestAddSite,
  onRemoveCustomSite,
}: HomeViewProps) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<'all' | SiteCategory>('all');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    onNavigateInput(query.trim());
  };

  const filteredSites =
    activeCategory === 'all'
      ? sites
      : sites.filter((s) => s.category === activeCategory);

  return (
    <div className="h-full overflow-y-auto orbit-scroll bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
        {/* Hero Search Entry */}
        <div className="max-w-2xl mx-auto text-center mb-12">
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white mb-3 [text-wrap:balance]">
            Orbit Browser
          </h1>
          <p className="text-[15px] text-slate-600 dark:text-slate-400 mb-7 leading-relaxed">
            Open YouTube, Google, Render, Vercel, Netlify, and any website directly inside your own tabs without leaving this window.
          </p>

          <form onSubmit={handleSubmit} className="relative flex items-center">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-4 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search the web or enter a URL (e.g. youtube.com, render.com)"
              className="w-full h-12 pl-11 pr-24 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 transition-colors"
              autoFocus
            />
            <button
              type="submit"
              className="absolute right-1.5 h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open
            </button>
          </form>
        </div>

        {/* Quick Sites Section */}
        <section aria-labelledby="quick-sites-heading" className="mb-12">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <div className="flex items-center gap-3">
              <h2
                id="quick-sites-heading"
                className="text-base font-semibold text-slate-900 dark:text-white"
              >
                Quick Launch Sites
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {filteredSites.length} sites
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-x-auto no-scrollbar"
                role="tablist"
                aria-label="Filter sites by category"
              >
                {SITE_CATEGORIES.map((cat) => {
                  const isActive = activeCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveCategory(cat.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onRequestAddSite}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add Site
              </button>
            </div>
          </div>

          {filteredSites.length === 0 ? (
            <div className="py-12 px-6 text-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
                No custom sites saved yet. Add your favorite websites to launch them inside Orbit Browser.
              </p>
              <button
                type="button"
                onClick={onRequestAddSite}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add Your First Site
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredSites.map((site) => (
                <div
                  key={site.id}
                  className="group relative flex flex-col justify-between p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-500/60 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onOpenSite(site, false)}
                    className="text-left w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-lg cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <SiteMark
                          id={site.id}
                          name={site.name}
                          shortCode={site.shortCode}
                          accent={site.accent}
                          size="lg"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {site.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate font-mono">
                            {formatDomain(site.url)}
                          </div>
                        </div>
                      </div>
                      <ArrowUpRight
                        className="w-4 h-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                      {site.description}
                    </p>
                  </button>

                  <div className="flex items-center justify-between gap-2 pt-3 mt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      {site.preferredView === 'youtube'
                        ? 'In-tab player'
                        : site.preferredView === 'search'
                          ? 'In-tab search'
                          : 'Proxy browse'}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenSite(site, true)}
                        title={`Open ${site.name} in new tab`}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <SquarePlus className="w-3.5 h-3.5" aria-hidden="true" />
                        New tab
                      </button>
                      {site.isCustom && (
                        <button
                          type="button"
                          onClick={() => onRemoveCustomSite(site.id)}
                          title={`Remove ${site.name}`}
                          className="p-1 rounded-md hover:bg-red-50 dark:hover:bg-red-950/50 text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent History */}
        {recentHistory.length > 0 && (
          <section aria-labelledby="recent-history-heading">
            <div className="flex items-center gap-2 mb-3">
              <Clock className="w-4 h-4 text-slate-400" aria-hidden="true" />
              <h2
                id="recent-history-heading"
                className="text-sm font-semibold text-slate-900 dark:text-white"
              >
                Recently Visited
              </h2>
            </div>
            <div className="divide-y divide-slate-200/80 dark:divide-slate-800 border-t border-b border-slate-200/80 dark:border-slate-800">
              {recentHistory.slice(0, 6).map((item, idx) => (
                <button
                  key={`${item.url}-${idx}`}
                  type="button"
                  onClick={() => onOpenHistory(item)}
                  className="w-full flex items-center justify-between gap-4 py-2.5 px-2 text-left hover:bg-white/70 dark:hover:bg-slate-900/70 transition-colors cursor-pointer"
                >
                  <div className="min-w-0 flex items-center gap-3">
                    <SiteMark name={item.title} size="sm" />
                    <span className="text-sm text-slate-800 dark:text-slate-200 truncate font-medium">
                      {item.title}
                    </span>
                    <span className="hidden sm:inline text-xs text-slate-400 dark:text-slate-500 truncate font-mono">
                      {formatDomain(item.url)}
                    </span>
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0 tabular-nums">
                    {new Date(item.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
