'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { WebEngineMode } from '../types/browser';
import { isSafeHttpUrl } from '../utils/url';

interface WebFrameViewProps {
  url: string;
  engineMode: WebEngineMode;
  reloadKey: number;
  onLoadingChange: (loading: boolean) => void;
  onNavigateRequest: (url: string, newTab: boolean) => void;
  onMetaUpdate: (payload: { url?: string; title?: string; favicon?: string | null }) => void;
  onFallbackAction: (action: 'reader' | 'direct' | 'retry', url: string) => void;
}

export function WebFrameView({
  url,
  engineMode,
  reloadKey,
  onLoadingChange,
  onNavigateRequest,
  onMetaUpdate,
  onFallbackAction,
}: WebFrameViewProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [frameLoading, setFrameLoading] = useState(true);
  const callbacksRef = useRef({
    onLoadingChange,
    onNavigateRequest,
    onMetaUpdate,
    onFallbackAction,
  });

  useEffect(() => {
    callbacksRef.current = {
      onLoadingChange,
      onNavigateRequest,
      onMetaUpdate,
      onFallbackAction,
    };
  });

  const iframeSrc =
    engineMode === 'proxy'
      ? `/api/proxy?url=${encodeURIComponent(url)}&_rk=${reloadKey}`
      : url;

  useEffect(() => {
    setFrameLoading(true);
    callbacksRef.current.onLoadingChange(true);
    const timeout = setTimeout(() => {
      setFrameLoading(false);
      callbacksRef.current.onLoadingChange(false);
    }, 10000);
    return () => clearTimeout(timeout);
  }, [url, engineMode, reloadKey]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const iframeWin = iframeRef.current?.contentWindow;
      if (!iframeWin || event.source !== iframeWin) return;

      const data = event.data;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'ORBIT_NAVIGATE' && typeof data.url === 'string') {
        if (isSafeHttpUrl(data.url)) {
          callbacksRef.current.onNavigateRequest(data.url, Boolean(data.newTab));
        }
      } else if (data.type === 'ORBIT_META') {
        callbacksRef.current.onMetaUpdate({
          url: typeof data.url === 'string' && isSafeHttpUrl(data.url) ? data.url : undefined,
          title: typeof data.title === 'string' ? data.title : undefined,
          favicon: typeof data.favicon === 'string' ? data.favicon : null,
        });
      } else if (data.type === 'ORBIT_URL_CHANGE') {
        callbacksRef.current.onMetaUpdate({
          url: typeof data.url === 'string' && isSafeHttpUrl(data.url) ? data.url : undefined,
          title: typeof data.title === 'string' ? data.title : undefined,
        });
      } else if (data.type === 'ORBIT_FALLBACK_ACTION' && typeof data.url === 'string') {
        if (
          (data.action === 'reader' || data.action === 'direct' || data.action === 'retry') &&
          isSafeHttpUrl(data.url)
        ) {
          callbacksRef.current.onFallbackAction(data.action, data.url);
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  return (
    <div className="relative w-full h-full bg-white dark:bg-slate-950">
      {frameLoading && (
        <div className="absolute top-0 left-0 right-0 z-10 pointer-events-none">
          <div className="h-0.5 w-full bg-blue-600/20 overflow-hidden">
            <div className="h-full w-1/3 bg-blue-600 animate-[pulse_1s_ease-in-out_infinite]" />
          </div>
          <div className="flex items-center justify-end p-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 shadow-sm">
              <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
              Loading inside tab...
            </div>
          </div>
        </div>
      )}

      <iframe
        ref={iframeRef}
        key={`${engineMode}-${reloadKey}-${url}`}
        src={iframeSrc}
        title={url}
        sandbox={
          engineMode === 'proxy'
            ? 'allow-scripts allow-forms allow-downloads allow-presentation'
            : 'allow-scripts allow-same-origin allow-forms allow-presentation allow-popups'
        }
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture; clipboard-write"
        referrerPolicy="no-referrer"
        onLoad={() => {
          setFrameLoading(false);
          onLoadingChange(false);
        }}
        className="w-full h-full border-0 bg-white"
      />
    </div>
  );
}
