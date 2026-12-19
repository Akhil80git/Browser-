import { NextRequest, NextResponse } from 'next/server';
import { BROWSER_USER_AGENT, safeFetch } from '@/lib/proxy';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface YouTubeVideoItem {
  id: string;
  title: string;
  channel: string;
  views: string;
  duration: string;
  published: string;
  thumbnail: string;
}

function extractTextFromYtRuns(node: unknown): string {
  if (!node || typeof node !== 'object') return '';
  const n = node as { simpleText?: string; runs?: Array<{ text?: string }> };
  if (typeof n.simpleText === 'string') return n.simpleText;
  if (Array.isArray(n.runs)) {
    return n.runs.map((r) => (typeof r?.text === 'string' ? r.text : '')).join('');
  }
  return '';
}

function collectVideoRenderers(
  node: unknown,
  out: YouTubeVideoItem[],
  seen: Set<string>,
  limit = 24
): void {
  if (!node || typeof node !== 'object' || out.length >= limit) return;
  if (Array.isArray(node)) {
    for (const item of node) {
      collectVideoRenderers(item, out, seen, limit);
      if (out.length >= limit) return;
    }
    return;
  }
  const obj = node as Record<string, unknown>;
  if (obj.videoRenderer && typeof obj.videoRenderer === 'object') {
    const v = obj.videoRenderer as Record<string, unknown>;
    const id = typeof v.videoId === 'string' ? v.videoId : '';
    if (id && /^[a-zA-Z0-9_-]{11}$/.test(id) && !seen.has(id)) {
      const title = extractTextFromYtRuns(v.title);
      const channel =
        extractTextFromYtRuns(v.ownerText) ||
        extractTextFromYtRuns(v.shortBylineText) ||
        'YouTube Channel';
      const views =
        extractTextFromYtRuns(v.shortViewCountText) ||
        extractTextFromYtRuns(v.viewCountText) ||
        '';
      const duration = extractTextFromYtRuns(v.lengthText) || 'Live';
      const published = extractTextFromYtRuns(v.publishedTimeText) || '';
      if (title) {
        seen.add(id);
        out.push({
          id,
          title,
          channel,
          views,
          duration,
          published,
          thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        });
      }
    }
  }
  for (const key of Object.keys(obj)) {
    collectVideoRenderers(obj[key], out, seen, limit);
    if (out.length >= limit) return;
  }
}

export async function GET(request: NextRequest) {
  const rawQuery = (request.nextUrl.searchParams.get('q') || '').trim();
  const query = rawQuery || 'trending web development music india tech';

  try {
    const ytUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=en&gl=US`;
    const { response: upstream } = await safeFetch(ytUrl, {
      headers: {
        'User-Agent': BROWSER_USER_AGENT,
        'Accept-Language': 'en-US,en;q=0.9',
        Accept: 'text/html,application/xhtml+xml',
      },
    });

    const html = await upstream.text();
    const videos: YouTubeVideoItem[] = [];
    const seen = new Set<string>();

    const match = html.match(/var\s+ytInitialData\s*=\s*(\{[\s\S]*?\});\s*<\/script>/);
    if (match && match[1]) {
      try {
        const initialData = JSON.parse(match[1]);
        collectVideoRenderers(initialData, videos, seen, 24);
      } catch {
        // fallback below
      }
    }

    if (videos.length === 0) {
      const marker = 'var ytInitialData = ';
      const start = html.indexOf(marker);
      if (start !== -1) {
        const jsonStart = start + marker.length;
        const end = html.indexOf(';</script>', jsonStart);
        if (end !== -1) {
          try {
            const parsed = JSON.parse(html.slice(jsonStart, end));
            collectVideoRenderers(parsed, videos, seen, 24);
          } catch {
            // ignore
          }
        }
      }
    }

    return NextResponse.json({ query, videos });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to fetch YouTube results';
    return NextResponse.json({ query, error: message, videos: [] }, { status: 502 });
  }
}
