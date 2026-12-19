import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';
import { BROWSER_USER_AGENT, safeFetch } from '@/lib/proxy';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface SearchResultItem {
  title: string;
  url: string;
  displayUrl: string;
  snippet: string;
}

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get('q') || '').trim();
  if (!q) {
    return NextResponse.json({ error: 'Search query is required', results: [] }, { status: 400 });
  }

  try {
    const ddgUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`;
    const { response: upstream } = await safeFetch(ddgUrl, {
      headers: {
        'User-Agent': BROWSER_USER_AGENT,
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    const html = await upstream.text();
    const $ = cheerio.load(html);
    const results: SearchResultItem[] = [];

    $('.result').each((_, el) => {
      if (results.length >= 16) return;
      const anchor = $(el).find('.result__a').first();
      const title = anchor.text().replace(/\s+/g, ' ').trim();
      let href = anchor.attr('href') || '';
      if (!title || !href) return;

      try {
        if (href.startsWith('//')) href = `https:${href}`;
        const parsed = new URL(href, 'https://duckduckgo.com');
        const uddg = parsed.searchParams.get('uddg');
        if (uddg && /^https?:\/\//i.test(uddg)) {
          href = uddg;
        }
      } catch {
        return;
      }

      if (!/^https?:\/\//i.test(href)) return;
      const snippet = $(el).find('.result__snippet').first().text().replace(/\s+/g, ' ').trim();
      let displayUrl = href;
      try {
        const u = new URL(href);
        displayUrl = `${u.hostname.replace(/^www\./, '')}${u.pathname === '/' ? '' : u.pathname}`;
      } catch {
        // keep href
      }

      results.push({ title, url: href, displayUrl, snippet });
    });

    return NextResponse.json({ query: q, results });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Search request failed';
    return NextResponse.json({ query: q, error: message, results: [] }, { status: 502 });
  }
}
