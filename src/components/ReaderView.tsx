'use client';

import { useEffect, useRef, useState } from 'react';
import { Globe, AlertCircle, RefreshCw, ArrowUpRight } from 'lucide-react';
import type { ReaderData } from '../types/browser';

interface ReaderViewProps {
  url: string;
  reloadKey: number;
  onMetaUpdate: (title: string) => void;
  onOpenUrl: (url: string, newTab?: boolean, mode?: 'web' | 'reader') => void;
}

export function ReaderView({
  url,
  reloadKey,
  onMetaUpdate,
  onOpenUrl,
}: ReaderViewProps) {
  const [data, setData] = useState<ReaderData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const onMetaUpdateRef = useRef(onMetaUpdate);

  useEffect(() => {
    onMetaUpdateRef.current = onMetaUpdate;
  });

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const resp = await fetch(`/api/reader?url=${encodeURIComponent(url)}`);
        const json = await resp.json();
        if (!resp.ok) {
          throw new Error(json.error || 'Could not load reader view');
        }
        if (active) {
          setData(json as ReaderData);
          if (json.title) onMetaUpdateRef.current(json.title);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to parse webpage');
          setData(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [url, reloadKey]);

  return (
    <div className="h-full overflow-y-auto orbit-scroll bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-8 border-b border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Reader View · Clean distraction-free layout
          </div>
          <button
            type="button"
            onClick={() => onOpenUrl(url, false, 'web')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" aria-hidden="true" />
            Switch to Live Proxy
          </button>
        </div>

        {loading && (
          <div className="max-w-2xl space-y-4 animate-pulse">
            <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded w-3/4" />
            <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-1/3" />
            <div className="h-56 bg-slate-200 dark:bg-slate-800 rounded-xl w-full my-6" />
            <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-full" />
            <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-5/6" />
            <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-2/3" />
          </div>
        )}

        {!loading && error && (
          <div className="max-w-lg mx-auto my-12 p-6 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
            <AlertCircle className="w-6 h-6 text-amber-500 mx-auto mb-2" aria-hidden="true" />
            <p className="text-sm text-slate-700 dark:text-slate-300 mb-4">{error}</p>
            <button
              type="button"
              onClick={() => onOpenUrl(url, false, 'web')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Open in Proxy View
            </button>
          </div>
        )}

        {!loading && data && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <article className="lg:col-span-8 max-w-[68ch]">
              <div className="text-xs font-medium text-blue-600 dark:text-blue-400 mb-2">
                {data.siteName}
              </div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white leading-tight mb-3">
                {data.title}
              </h1>
              {data.description && (
                <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed mb-6">
                  {data.description}
                </p>
              )}

              {data.image && (
                <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 mb-6 bg-slate-100 dark:bg-slate-900">
                  <img
                    src={data.image}
                    alt={data.title}
                    referrerPolicy="no-referrer"
                    className="w-full max-h-96 object-cover"
                  />
                </div>
              )}

              <div className="space-y-4">
                {data.blocks.map((block, i) => {
                  if (block.type === 'h1' || block.type === 'h2') {
                    return (
                      <h2
                        key={i}
                        className="text-xl font-semibold text-slate-900 dark:text-white pt-4"
                      >
                        {block.text}
                      </h2>
                    );
                  }
                  if (block.type === 'h3') {
                    return (
                      <h3
                        key={i}
                        className="text-base font-semibold text-slate-900 dark:text-white pt-2"
                      >
                        {block.text}
                      </h3>
                    );
                  }
                  if (block.type === 'quote') {
                    return (
                      <blockquote
                        key={i}
                        className="py-3 px-4 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 italic text-sm text-slate-700 dark:text-slate-300"
                      >
                        {block.text}
                      </blockquote>
                    );
                  }
                  if (block.type === 'code') {
                    return (
                      <pre
                        key={i}
                        className="p-4 rounded-lg bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto"
                      >
                        <code>{block.text}</code>
                      </pre>
                    );
                  }
                  if (block.type === 'li') {
                    return (
                      <li
                        key={i}
                        className="text-[15px] text-slate-700 dark:text-slate-300 leading-relaxed ml-5 list-disc"
                      >
                        {block.text}
                      </li>
                    );
                  }
                  return (
                    <p
                      key={i}
                      className="text-[15px] text-slate-700 dark:text-slate-300 leading-relaxed"
                    >
                      {block.text}
                    </p>
                  );
                })}
                {data.blocks.length === 0 && (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    No long-form article text was detected on this page. Use the links panel or switch to Live Proxy mode to interact with the full site.
                  </p>
                )}
              </div>
            </article>

            {/* In-app clickable links discovered on this page */}
            <aside className="lg:col-span-4">
              <div className="sticky top-6">
                <h2 className="text-xs font-semibold text-slate-900 dark:text-white mb-3">
                  Links on this page
                </h2>
                <div className="divide-y divide-slate-200/80 dark:divide-slate-800 border-t border-b border-slate-200/80 dark:border-slate-800">
                  {data.links.map((link, idx) => (
                    <button
                      key={`${link.url}-${idx}`}
                      type="button"
                      onClick={() => onOpenUrl(link.url, false, 'reader')}
                      className="w-full py-2.5 px-1 flex items-center justify-between gap-2 text-left text-xs text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                    >
                      <span className="truncate">{link.text}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 shrink-0 opacity-60" aria-hidden="true" />
                    </button>
                  ))}
                  {data.links.length === 0 && (
                    <div className="py-4 text-xs text-slate-500 dark:text-slate-400">
                      No navigation links detected.
                    </div>
                  )}
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
