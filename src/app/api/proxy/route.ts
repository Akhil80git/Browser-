import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';
import {
  BROWSER_USER_AGENT,
  MAX_BUFFER_BYTES,
  assertSafePublicUrl,
  buildInjectedInterceptor,
  makeProxyUrl,
  renderProxyFallbackHtml,
  resolveToAbsolute,
  rewriteCssUrls,
  rewriteSrcset,
  safeFetch,
} from '@/lib/proxy';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get('url') || '';
  if (!rawUrl) {
    return NextResponse.json({ error: 'Missing url parameter' }, { status: 400 });
  }

  let validatedUrl: URL;
  try {
    validatedUrl = await assertSafePublicUrl(rawUrl);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid URL';
    return new NextResponse(renderProxyFallbackHtml(rawUrl, 'Address Blocked', msg), {
      status: 400,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Referrer-Policy': 'no-referrer',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  try {
    const headers: Record<string, string> = {
      'User-Agent': BROWSER_USER_AGENT,
      Accept:
        request.headers.get('accept') ||
        'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
      'Cache-Control': 'no-cache',
    };
    const range = request.headers.get('range');
    if (range) {
      headers.Range = range;
    }

    const { response: upstream, finalUrl } = await safeFetch(validatedUrl.toString(), {
      method: 'GET',
      headers,
    });

    const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
    const lowerCt = contentType.toLowerCase();

    const baseHeaders = new Headers();
    baseHeaders.set('Referrer-Policy', 'no-referrer');
    baseHeaders.set('X-Content-Type-Options', 'nosniff');

    const isHtml = lowerCt.includes('text/html') || lowerCt.includes('application/xhtml+xml');
    const isCss = lowerCt.includes('text/css');
    const isMedia =
      lowerCt.includes('video/') ||
      lowerCt.includes('audio/') ||
      lowerCt.includes('application/octet-stream');

    if (isHtml && (upstream.status === 401 || upstream.status === 403 || upstream.status === 429)) {
      const host = new URL(finalUrl).hostname;
      baseHeaders.set('Content-Type', 'text/html; charset=utf-8');
      return new NextResponse(
        renderProxyFallbackHtml(
          finalUrl,
          `${host} requested browser verification`,
          `This website returned HTTP ${upstream.status} when loaded through the proxy. Many login dashboards and protected portals restrict server requests. You can switch to Reader View or try Direct Frame.`
        ),
        { status: 200, headers: baseHeaders }
      );
    }

    if (isHtml) {
      const htmlText = await upstream.text();
      if (Buffer.byteLength(htmlText, 'utf8') > MAX_BUFFER_BYTES) {
        baseHeaders.set('Content-Type', 'text/html; charset=utf-8');
        return new NextResponse(
          renderProxyFallbackHtml(
            finalUrl,
            'Page is too large for proxy mode',
            'The page exceeded the inline proxy size limit. Try opening it in Reader View for a clean, lightweight layout.'
          ),
          { status: 200, headers: baseHeaders }
        );
      }

      const $ = cheerio.load(htmlText);

      $('meta[http-equiv]').each((_, el) => {
        const he = ($(el).attr('http-equiv') || '').toLowerCase();
        if (
          he === 'content-security-policy' ||
          he === 'content-security-policy-report-only' ||
          he === 'x-frame-options' ||
          he === 'refresh'
        ) {
          $(el).remove();
        }
      });
      $('base').remove();

      $('a[href], area[href]').each((_, el) => {
        const rawHref = $(el).attr('href');
        if (!rawHref) return;
        const resolved = resolveToAbsolute(rawHref, finalUrl);
        if (resolved === '__BLOCKED__') {
          $(el).removeAttr('href');
          return;
        }
        if (resolved) {
          $(el).attr('href', makeProxyUrl(resolved));
          $(el).attr('data-orbit-href', resolved);
        }
      });

      $('form').each((_, el) => {
        const rawAction = $(el).attr('action');
        const resolved = rawAction ? resolveToAbsolute(rawAction, finalUrl) : finalUrl;
        if (resolved && resolved !== '__BLOCKED__') {
          $(el).attr('data-orbit-action', resolved);
          $(el).attr('action', makeProxyUrl(resolved));
        }
      });

      const urlAttrs: Array<{ sel: string; attr: string }> = [
        { sel: 'img[src]', attr: 'src' },
        { sel: 'script[src]', attr: 'src' },
        { sel: 'link[href]', attr: 'href' },
        { sel: 'source[src]', attr: 'src' },
        { sel: 'video[src]', attr: 'src' },
        { sel: 'video[poster]', attr: 'poster' },
        { sel: 'audio[src]', attr: 'src' },
        { sel: 'embed[src]', attr: 'src' },
        { sel: 'object[data]', attr: 'data' },
        { sel: 'iframe[src]', attr: 'src' },
      ];

      for (const { sel, attr } of urlAttrs) {
        $(sel).each((_, el) => {
          const val = $(el).attr(attr);
          if (!val) return;
          const resolved = resolveToAbsolute(val, finalUrl);
          if (resolved === '__BLOCKED__') {
            $(el).removeAttr(attr);
            return;
          }
          if (resolved) {
            $(el).attr(attr, makeProxyUrl(resolved));
          }
          if (attr === 'src' || attr === 'href') {
            $(el).removeAttr('integrity');
            $(el).removeAttr('crossorigin');
          }
        });
      }

      $('[srcset]').each((_, el) => {
        const val = $(el).attr('srcset');
        if (val) $(el).attr('srcset', rewriteSrcset(val, finalUrl));
      });

      $('img[data-src]').each((_, el) => {
        const dataSrc = $(el).attr('data-src');
        if (!dataSrc) return;
        const resolved = resolveToAbsolute(dataSrc, finalUrl);
        if (resolved && resolved !== '__BLOCKED__') {
          $(el).attr('data-src', makeProxyUrl(resolved));
          if (!$(el).attr('src')) {
            $(el).attr('src', makeProxyUrl(resolved));
          }
        }
      });

      $('style').each((_, el) => {
        const css = $(el).html();
        if (css) $(el).html(rewriteCssUrls(css, finalUrl));
      });
      $('[style]').each((_, el) => {
        const css = $(el).attr('style');
        if (css && css.includes('url(')) {
          $(el).attr('style', rewriteCssUrls(css, finalUrl));
        }
      });

      const interceptor = buildInjectedInterceptor(finalUrl);
      if ($('head').length > 0) {
        $('head').prepend(interceptor);
      } else {
        $.root().prepend(interceptor);
      }

      baseHeaders.set('Content-Type', 'text/html; charset=utf-8');
      return new NextResponse($.html(), {
        status: upstream.status >= 400 ? 200 : upstream.status,
        headers: baseHeaders,
      });
    }

    if (isCss) {
      const cssText = await upstream.text();
      baseHeaders.set('Content-Type', 'text/css; charset=utf-8');
      baseHeaders.set('Cache-Control', 'public, max-age=300');
      return new NextResponse(rewriteCssUrls(cssText, finalUrl), {
        status: upstream.status,
        headers: baseHeaders,
      });
    }

    if (isMedia && upstream.body) {
      baseHeaders.set('Content-Type', contentType);
      const acceptRanges = upstream.headers.get('accept-ranges');
      const contentRange = upstream.headers.get('content-range');
      const contentLength = upstream.headers.get('content-length');
      if (acceptRanges) baseHeaders.set('Accept-Ranges', acceptRanges);
      if (contentRange) baseHeaders.set('Content-Range', contentRange);
      if (contentLength) baseHeaders.set('Content-Length', contentLength);
      return new NextResponse(upstream.body, {
        status: upstream.status,
        headers: baseHeaders,
      });
    }

    const arrayBuf = await upstream.arrayBuffer();
    if (arrayBuf.byteLength > MAX_BUFFER_BYTES) {
      return new NextResponse('Asset exceeds proxy limit', { status: 413, headers: baseHeaders });
    }
    baseHeaders.set('Content-Type', contentType);
    if (lowerCt.includes('image/') || lowerCt.includes('font/') || lowerCt.includes('javascript')) {
      baseHeaders.set('Cache-Control', 'public, max-age=300');
    }
    return new NextResponse(arrayBuf, {
      status: upstream.status,
      headers: baseHeaders,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to load website';
    return new NextResponse(
      renderProxyFallbackHtml(
        validatedUrl.toString(),
        'Could not connect via proxy',
        `${message}. You can switch to Reader View or retry loading the page.`
      ),
      {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Referrer-Policy': 'no-referrer',
          'X-Content-Type-Options': 'nosniff',
        },
      }
    );
  }
}
