'use client';

import { useState, useEffect, useCallback, type FormEvent } from 'react';
import {
  Search,
  SquarePlus,
  BookOpen,
  Play,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import type { WebSearchResult } from '../types/browser';
import { SiteMark } from './SiteMark';

interface SearchViewProps {
  initialQuery?: string;
  reloadKey: number;
  onQueryChange: (q: string) => void;
  onOpenUrl: (url: string, newTab?: boolean, mode?: 'web' | 'reader') => void;
  onSearchYouTube: (q: string) => void;
}

const SUGGESTED_SEARCHES = [
  'Render cloud hosting docs',
  'Vercel React deployment guide',
  'Netlify deploy from GitHub',
  'YouTube music coding playlist',
];

export function SearchView({
  initialQuery = '',
  reloadKey,
  onQueryChange,
  onOpenUrl,
  onSearchYouTube,
}: SearchViewProps) {
  const [input, setInput] = useState(initialQuery);
  const [activeQuery, setActiveQuery] = useState(initialQuery);
  const [results, setResults] = useState<WebSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSearch = useCallback(async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) {
      setResults([]);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Search failed');
      }
      setResults(Array.isArray(data.results) ? data.results : []);
      if (!data.results?.length) {
        setError('No web results matched your query. Try different keywords.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach web search');
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setInput(initialQuery);
    setActiveQuery(initialQuery);
    if (initialQuery.trim()) {
      runSearch(initialQuery);
    }
  }, [initialQuery, reloadKey, runSearch]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    setActiveQuery(trimmed);
    onQueryChange(trimmed);
    runSearch(trimmed);
  };

  return (
    <div className="h-full overflow-y-auto orbit-scroll bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <div className="max-w-4xl mx-auto px-5 sm:px-8 py-8">
        {/* Search header */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5 shrink-0">
            <SiteMark id="google" name="Google" size="md" />
            <span className="text-base font-semibold text-slate-900 dark:text-white whitespace-nowrap">
              Web Search
            </span>
          </div>

          <form onSubmit={handleSubmit} className="flex-1 flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Search any topic or website..."
                className="w-full h-10 pl-10 pr-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
              />
            </div>
            <button
              type="submit"
              className="h-10 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Search
            </button>
          </form>
        </div>

        {/* Empty state before searching */}
        {!activeQuery && !loading && (
          <div className="py-12">
            <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">
              Popular searches
            </h2>
            <div className="flex flex-wrap gap-2">
              {SUGGESTED_SEARCHES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setInput(s);
                    setActiveQuery(s);
                    onQueryChange(s);
                    runSearch(s);
                  }}
                  className="px-3.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-blue-500 transition-colors cursor-pointer"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Active query actions */}
        {activeQuery && (
          <div className="flex flex-wrap items-center justify-between gap-3 py-4 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Results for <strong className="text-slate-800 dark:text-slate-200">{activeQuery}</strong>
              {results.length > 0 && ` · ${results.length} links`}
            </span>
            <button
              type="button"
              onClick={() => onSearchYouTube(activeQuery)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-red-400 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
            >
              <Play className="w-3 h-3 fill-current" aria-hidden="true" />
              Search on YouTube
            </button>
          </div>
        )}

        {/* Loading skeleton */}
        {loading && (
          <div className="space-y-6 py-4">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="animate-pulse">
                <div className="h-3 bg-slate-200 dark:bg-slate-800 rounded w-1/3 mb-2" />
                <div className="h-5 bg-slate-200 dark:bg-slate-800 rounded w-2/3 mb-2" />
                <div className="h-3.5 bg-slate-200 dark:bg-slate-800 rounded w-full" />
              </div>
            ))}
          </div>
        )}

        {/* Error state */}
        {!loading && error && (
          <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center my-4">
            <AlertCircle className="w-5 h-5 text-amber-500 mx-auto mb-2" aria-hidden="true" />
            <p className="text-sm text-slate-700 dark:text-slate-300 mb-4">{error}</p>
            <button
              type="button"
              onClick={() => runSearch(activeQuery)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Try Again
            </button>
          </div>
        )}

        {/* Search results */}
        {!loading && results.length > 0 && (
          <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
            {results.map((item, idx) => (
              <article key={`${item.url}-${idx}`} className="py-5">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono mb-1">
                  <span className="truncate">{item.displayUrl}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenUrl(item.url, false, 'web')}
                  className="text-left text-base sm:text-lg font-semibold text-blue-700 dark:text-blue-400 hover:underline leading-snug cursor-pointer"
                >
                  {item.title}
                </button>
                {item.snippet && (
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
                    {item.snippet}
                  </p>
                )}
                <div className="mt-2.5 flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                  <button
                    type="button"
                    onClick={() => onOpenUrl(item.url, true, 'web')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    <SquarePlus className="w-3.5 h-3.5" aria-hidden="true" />
                    New tab
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenUrl(item.url, false, 'reader')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    Reader view
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
