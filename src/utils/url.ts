import type { TabViewKind } from '../types/browser';

export function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function extractYouTubeVideoId(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    if (host === 'youtu.be') {
      const id = u.pathname.split('/').filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') {
        const v = u.searchParams.get('v');
        return v && /^[a-zA-Z0-9_-]{11}$/.test(v) ? v : null;
      }
      const match = u.pathname.match(/^\/(embed|shorts|live|v)\/([a-zA-Z0-9_-]{11})/);
      if (match && match[2]) return match[2];
    }
  } catch {
    return null;
  }
  return null;
}

export function extractYouTubeQuery(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    if (host === 'youtube.com') {
      const q = u.searchParams.get('search_query');
      if (q) return q;
    }
  } catch {
    return null;
  }
  return null;
}

export function isYouTubeDomain(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    return host === 'youtube.com' || host === 'youtu.be' || host === 'youtube-nocookie.com';
  } catch {
    return false;
  }
}

export function isGoogleSearchHome(rawUrl: string): { isGoogle: boolean; query?: string } {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'google.com' || host === 'google.co.in') {
      const q = u.searchParams.get('q') || undefined;
      if (u.pathname === '/' || u.pathname === '/search' || u.pathname === '/webhp') {
        return { isGoogle: true, query: q };
      }
    }
  } catch {
    return { isGoogle: false };
  }
  return { isGoogle: false };
}

export function formatDomain(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    return u.hostname.replace(/^www\./, '');
  } catch {
    return rawUrl;
  }
}

export function getDisplayTitle(rawUrl: string, fallback?: string): string {
  if (fallback && fallback.trim()) return fallback.trim();
  const domain = formatDomain(rawUrl);
  if (!domain) return 'New Tab';
  const clean = domain.split('.')[0];
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

export interface ParsedNavigationTarget {
  kind: TabViewKind;
  url: string;
  title: string;
  query?: string;
  videoId?: string;
}

export function parseAddressInput(rawInput: string): ParsedNavigationTarget {
  const input = rawInput.trim();
  if (!input) {
    return { kind: 'home', url: 'orbit://home', title: 'New Tab' };
  }

  if (input === 'orbit://home') {
    return { kind: 'home', url: 'orbit://home', title: 'New Tab' };
  }
  if (input === 'orbit://youtube') {
    return { kind: 'youtube', url: 'https://www.youtube.com', title: 'YouTube' };
  }
  if (input === 'orbit://search' || input === 'orbit://google') {
    return { kind: 'search', url: 'https://www.google.com', title: 'Google Search', query: '' };
  }

  // Check if input looks like a URL
  const hasProtocol = /^https?:\/\//i.test(input);
  const looksLikeDomain =
    !input.includes(' ') &&
    /^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+(\/.*)?$/.test(input);

  if (hasProtocol || looksLikeDomain) {
    const normalized = hasProtocol ? input : `https://${input}`;
    if (!isSafeHttpUrl(normalized)) {
      return { kind: 'search', url: 'https://www.google.com', title: `Search: ${input}`, query: input };
    }
    return routeUrlToTarget(normalized);
  }

  // Otherwise treat as a web search query
  return {
    kind: 'search',
    url: `https://www.google.com/search?q=${encodeURIComponent(input)}`,
    title: `${input} — Search`,
    query: input,
  };
}

export function routeUrlToTarget(rawUrl: string, preferredKind?: TabViewKind): ParsedNavigationTarget {
  if (!isSafeHttpUrl(rawUrl)) {
    return { kind: 'home', url: 'orbit://home', title: 'New Tab' };
  }

  if (preferredKind === 'reader') {
    return {
      kind: 'reader',
      url: rawUrl,
      title: getDisplayTitle(rawUrl),
    };
  }

  // Route YouTube links to the built-in in-app YouTube browser & player so the external app never launches
  if (preferredKind !== 'web' && isYouTubeDomain(rawUrl)) {
    const videoId = extractYouTubeVideoId(rawUrl);
    if (videoId) {
      return {
        kind: 'youtube',
        url: `https://www.youtube.com/watch?v=${videoId}`,
        title: 'YouTube Player',
        videoId,
      };
    }
    const ytQuery = extractYouTubeQuery(rawUrl);
    return {
      kind: 'youtube',
      url: rawUrl,
      title: ytQuery ? `${ytQuery} — YouTube` : 'YouTube',
      query: ytQuery || '',
    };
  }

  // Route Google Search home/queries to our in-app Search view so there is no X-Frame-Options error
  if (preferredKind !== 'web') {
    const googleCheck = isGoogleSearchHome(rawUrl);
    if (googleCheck.isGoogle) {
      return {
        kind: 'search',
        url: rawUrl,
        title: googleCheck.query ? `${googleCheck.query} — Search` : 'Google Search',
        query: googleCheck.query || '',
      };
    }
  }

  return {
    kind: 'web',
    url: rawUrl,
    title: getDisplayTitle(rawUrl),
  };
}
