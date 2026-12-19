import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';
import {
  BROWSER_USER_AGENT,
  assertSafePublicUrl,
  makeProxyUrl,
  resolveToAbsolute,
  safeFetch,
} from '@/lib/proxy';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface ReaderBlock {
  type: 'h1' | 'h2' | 'h3' | 'p' | 'li' | 'quote' | 'code';
  text: string;
}

interface ReaderLink {
  text: string;
  url: string;
}

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get('url') || '';
  if (!rawUrl) {
    return NextResponse.json({ error: 'Missing url parameter' }, { status: 400 });
  }

  try {
    const safeUrl = await assertSafePublicUrl(rawUrl);
    const { response: upstream, finalUrl } = await safeFetch(safeUrl.toString(), {
      headers: {
        'User-Agent': BROWSER_USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });

    const html = await upstream.text();
    const $ = cheerio.load(html);

    const title =
      $('meta[property="og:title"]').attr('content')?.trim() ||
      $('title').first().text().trim() ||
      new URL(finalUrl).hostname;
    const description =
      $('meta[property="og:description"]').attr('content')?.trim() ||
      $('meta[name="description"]').attr('content')?.trim() ||
      '';
    const siteName =
      $('meta[property="og:site_name"]').attr('content')?.trim() ||
      new URL(finalUrl).hostname.replace(/^www\./, '');
    const rawOgImage = $('meta[property="og:image"]').attr('content')?.trim();
    const imageResolved = rawOgImage ? resolveToAbsolute(rawOgImage, finalUrl) : null;
    const image =
      imageResolved && imageResolved !== '__BLOCKED__' ? makeProxyUrl(imageResolved) : null;

    const links: ReaderLink[] = [];
    const seenUrls = new Set<string>();
    $('a[href]').each((_, el) => {
      if (links.length >= 24) return;
      const text = $(el).text().replace(/\s+/g, ' ').trim();
      const rawHref = $(el).attr('href');
      if (!rawHref || text.length < 2 || text.length > 90) return;
      const resolved = resolveToAbsolute(rawHref, finalUrl);
      if (!resolved || resolved === '__BLOCKED__' || resolved === finalUrl) return;
      if (seenUrls.has(resolved)) return;
      seenUrls.add(resolved);
      links.push({ text, url: resolved });
    });

    $(
      'script, style, noscript, svg, iframe, form, button, nav, footer, header, aside, [aria-hidden="true"]'
    ).remove();

    const root = $('main').length
      ? $('main').first()
      : $('article').length
        ? $('article').first()
        : $('body');
    const blocks: ReaderBlock[] = [];
    const seenText = new Set<string>();

    root.find('h1, h2, h3, p, li, blockquote, pre').each((_, el) => {
      if (blocks.length >= 80) return;
      const tag = el.tagName?.toLowerCase() || '';
      const text = $(el).text().replace(/\s+/g, ' ').trim();
      if (text.length < (tag.startsWith('h') ? 2 : 20)) return;
      if (seenText.has(text)) return;
      seenText.add(text);

      if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
        blocks.push({ type: tag, text });
      } else if (tag === 'li') {
        blocks.push({ type: 'li', text });
      } else if (tag === 'blockquote') {
        blocks.push({ type: 'quote', text });
      } else if (tag === 'pre') {
        blocks.push({ type: 'code', text: text.slice(0, 600) });
      } else {
        blocks.push({ type: 'p', text });
      }
    });

    return NextResponse.json({
      url: finalUrl,
      title,
      siteName,
      description,
      image,
      blocks,
      links,
      status: upstream.status,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to extract readable content';
    return NextResponse.json({ error: message, url: rawUrl }, { status: 502 });
  }
}
