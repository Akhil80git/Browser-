import dns from 'dns/promises';
import net from 'net';

export const MAX_REDIRECTS = 6;
export const FETCH_TIMEOUT_MS = 18000;
export const MAX_BUFFER_BYTES = 12 * 1024 * 1024; // 12 MB safety limit

export const BROWSER_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function isPrivateOrReservedIPv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 192 && b === 0 && parts[2] === 0) return true;
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmark
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function isPrivateOrReservedIP(rawIp: string): boolean {
  const ip = rawIp.toLowerCase().replace(/^\[|\]$/g, '').split('%')[0];
  if (net.isIPv4(ip)) {
    return isPrivateOrReservedIPv4(ip);
  }
  if (net.isIPv6(ip)) {
    if (ip === '::' || ip === '::1') return true;
    if (ip.startsWith('::ffff:')) {
      const mapped = ip.slice(7);
      if (net.isIPv4(mapped)) return isPrivateOrReservedIPv4(mapped);
      return true;
    }
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // ULA
    if (
      ip.startsWith('fe8') ||
      ip.startsWith('fe9') ||
      ip.startsWith('fea') ||
      ip.startsWith('feb')
    ) {
      return true; // link-local fe80::/10
    }
    if (ip.startsWith('ff')) return true; // multicast
    return false;
  }
  return true;
}

export async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  if (!rawUrl || typeof rawUrl !== 'string' || rawUrl.length > 4096) {
    throw new Error('Invalid URL parameter');
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Malformed URL');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only HTTP and HTTPS URLs are permitted');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs containing credentials are not permitted');
  }
  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname === 'metadata.google.internal'
  ) {
    throw new Error('Requests to local or internal hosts are blocked');
  }
  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIP(hostname)) {
      throw new Error('Requests to private or reserved IP addresses are blocked');
    }
    return parsed;
  }
  const records = await dns.lookup(hostname, { all: true, verbatim: true });
  if (!records.length) {
    throw new Error('Unable to resolve hostname');
  }
  for (const record of records) {
    if (isPrivateOrReservedIP(record.address)) {
      throw new Error('Resolved address is private or reserved');
    }
  }
  return parsed;
}

export async function safeFetch(
  initialUrl: string,
  init: RequestInit = {},
  timeoutMs = FETCH_TIMEOUT_MS
): Promise<{ response: Response; finalUrl: string }> {
  let currentUrl = (await assertSafePublicUrl(initialUrl)).toString();

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(currentUrl, {
        ...init,
        redirect: 'manual',
        signal: controller.signal,
        cache: 'no-store',
      });

      const status = response.status;
      if ([301, 302, 303, 307, 308].includes(status)) {
        const location = response.headers.get('location');
        if (!location) {
          return { response, finalUrl: currentUrl };
        }
        const nextUrl = new URL(location, currentUrl).toString();
        currentUrl = (await assertSafePublicUrl(nextUrl)).toString();
        if (status === 303 && init.method && init.method !== 'GET' && init.method !== 'HEAD') {
          init = { ...init, method: 'GET', body: undefined };
        }
        continue;
      }

      return { response, finalUrl: currentUrl };
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error('Too many redirects');
}

export function makeProxyUrl(absUrl: string): string {
  return `/api/proxy?url=${encodeURIComponent(absUrl)}`;
}

export function resolveToAbsolute(raw: string, baseUrl: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^(data:|blob:|mailto:|tel:|sms:|about:|chrome:|#)/i.test(trimmed)) {
    return null;
  }
  if (/^(javascript:|vbscript:)/i.test(trimmed)) {
    return '__BLOCKED__';
  }
  try {
    const u = new URL(trimmed, baseUrl);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return u.toString();
  } catch {
    return null;
  }
}

export function rewriteCssUrls(css: string, baseUrl: string): string {
  let out = css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (match, quote, rawUrl) => {
    const resolved = resolveToAbsolute(rawUrl, baseUrl);
    if (!resolved || resolved === '__BLOCKED__') return match;
    return `url(${quote}${makeProxyUrl(resolved)}${quote})`;
  });
  out = out.replace(/@import\s+(?:url\()?(['"]?)([^'")\s;]+)\1\)?/gi, (match, _quote, rawUrl) => {
    const resolved = resolveToAbsolute(rawUrl, baseUrl);
    if (!resolved || resolved === '__BLOCKED__') return match;
    return `@import "${makeProxyUrl(resolved)}"`;
  });
  return out;
}

export function rewriteSrcset(srcset: string, baseUrl: string): string {
  return srcset
    .split(',')
    .map((entry) => {
      const trimmed = entry.trim();
      if (!trimmed) return trimmed;
      const parts = trimmed.split(/\s+/);
      const urlPart = parts[0];
      const descriptor = parts.slice(1).join(' ');
      const resolved = resolveToAbsolute(urlPart, baseUrl);
      if (!resolved || resolved === '__BLOCKED__') return trimmed;
      return descriptor ? `${makeProxyUrl(resolved)} ${descriptor}` : makeProxyUrl(resolved);
    })
    .join(', ');
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function buildInjectedInterceptor(finalUrl: string): string {
  const safeJsonUrl = JSON.stringify(finalUrl).replace(/</g, '\\u003c');
  return `<script data-orbit-interceptor="true">
(function () {
  var BASE_URL = ${safeJsonUrl};

  function makeMemoryStorage() {
    var store = {};
    return {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
      setItem: function (k, v) { store[String(k)] = String(v); },
      removeItem: function (k) { delete store[String(k)]; },
      clear: function () { store = {}; },
      key: function (i) { return Object.keys(store)[i] || null; },
      get length() { return Object.keys(store).length; }
    };
  }
  try { window.localStorage.getItem('__orbit_t'); } catch (_) {
    try { Object.defineProperty(window, 'localStorage', { value: makeMemoryStorage(), configurable: true }); } catch (__) {}
  }
  try { window.sessionStorage.getItem('__orbit_t'); } catch (_) {
    try { Object.defineProperty(window, 'sessionStorage', { value: makeMemoryStorage(), configurable: true }); } catch (__) {}
  }

  function unwrapTargetUrl(raw) {
    if (!raw || typeof raw !== 'string') return null;
    var t = raw.trim();
    if (!t || /^(#|javascript:|vbscript:|data:|blob:|mailto:|tel:)/i.test(t)) return null;
    try {
      if (t.indexOf('/api/proxy?url=') !== -1) {
        var idx = t.indexOf('/api/proxy?url=');
        var qs = t.slice(idx + '/api/proxy?url='.length).split('#')[0].split('&')[0];
        var decoded = decodeURIComponent(qs);
        if (/^https?:\\/\\//i.test(decoded)) return decoded;
      }
      var abs = new URL(t, BASE_URL);
      if (abs.protocol === 'http:' || abs.protocol === 'https:') return abs.toString();
    } catch (_) {}
    return null;
  }

  function notifyParent(type, payload) {
    try {
      window.parent.postMessage(Object.assign({ type: type }, payload), '*');
    } catch (_) {}
  }

  function reportMeta() {
    var iconEl = document.querySelector('link[rel*="icon"]');
    var iconHref = iconEl ? unwrapTargetUrl(iconEl.getAttribute('href') || '') : null;
    notifyParent('ORBIT_META', {
      url: BASE_URL,
      title: document.title || BASE_URL,
      favicon: iconHref || null
    });
  }

  var origOpen = window.open;
  window.open = function (url) {
    var target = unwrapTargetUrl(typeof url === 'string' ? url : (url && url.toString ? url.toString() : ''));
    if (target) {
      notifyParent('ORBIT_NAVIGATE', { url: target, newTab: true });
      return null;
    }
    return origOpen ? origOpen.apply(window, arguments) : null;
  };

  ['pushState', 'replaceState'].forEach(function (fnName) {
    var orig = window.history && window.history[fnName];
    if (!orig) return;
    window.history[fnName] = function (state, title, url) {
      if (url) {
        var next = unwrapTargetUrl(String(url));
        if (next) {
          BASE_URL = next;
          notifyParent('ORBIT_URL_CHANGE', { url: next, title: document.title || next });
        }
      }
      try { return orig.call(window.history, state, title); } catch (_) {}
    };
  });

  document.addEventListener('click', function (e) {
    var el = e.target;
    while (el && el.tagName !== 'A' && el.tagName !== 'AREA') {
      el = el.parentElement;
    }
    if (!el) return;
    var rawHref = el.getAttribute('href') || el.getAttribute('data-orbit-href');
    if (!rawHref) return;
    if (rawHref.startsWith('#')) return;
    var target = unwrapTargetUrl(rawHref);
    if (!target) return;
    e.preventDefault();
    e.stopPropagation();
    var wantsNewTab = e.metaKey || e.ctrlKey || e.button === 1 || el.getAttribute('target') === '_blank';
    notifyParent('ORBIT_NAVIGATE', { url: target, newTab: Boolean(wantsNewTab) });
  }, true);

  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (!form || form.tagName !== 'FORM') return;
    var method = (form.getAttribute('method') || 'GET').toUpperCase();
    var rawAction = form.getAttribute('action') || form.getAttribute('data-orbit-action') || BASE_URL;
    var target = unwrapTargetUrl(rawAction) || BASE_URL;
    if (method === 'GET') {
      e.preventDefault();
      try {
        var dest = new URL(target);
        var fd = new FormData(form);
        fd.forEach(function (v, k) {
          dest.searchParams.set(k, String(v));
        });
        notifyParent('ORBIT_NAVIGATE', { url: dest.toString(), newTab: false });
      } catch (_) {}
    }
  }, true);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', reportMeta);
  } else {
    reportMeta();
  }
  window.addEventListener('load', reportMeta);
  setTimeout(reportMeta, 600);
})();
</script>`;
}

export function renderProxyFallbackHtml(targetUrl: string, title: string, reason: string): string {
  const safeUrl = escapeHtmlAttr(targetUrl);
  const safeTitle = escapeHtmlAttr(title);
  const safeReason = escapeHtmlAttr(reason);
  const encodedJsonUrl = JSON.stringify(targetUrl).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${safeTitle}</title>
<style>
  body {
    margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
    background: #0f172a; color: #e2e8f0;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    padding: 24px; box-sizing: border-box;
  }
  .card {
    max-width: 520px; width: 100%; background: #1e293b; border: 1px solid rgba(148,163,184,0.2);
    border-radius: 16px; padding: 28px; box-sizing: border-box;
  }
  h1 { margin: 0 0 8px; font-size: 20px; font-weight: 600; color: #f8fafc; }
  p { margin: 0 0 18px; font-size: 14px; line-height: 1.6; color: #94a3b8; }
  .url {
    font-family: ui-monospace, SFMono-Regular, monospace; font-size: 12px; color: #cbd5e1;
    background: rgba(15,23,42,0.7); padding: 10px 12px; border-radius: 10px;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-bottom: 20px;
  }
  .actions { display: flex; flex-wrap: wrap; gap: 10px; }
  button {
    cursor: pointer; border: 1px solid rgba(148,163,184,0.25); border-radius: 10px;
    padding: 10px 16px; font-size: 13px; font-weight: 600; background: #0f172a; color: #f8fafc;
  }
  button.primary { background: #2563eb; border-color: #2563eb; color: #fff; }
  button:hover { opacity: 0.92; }
</style>
</head>
<body>
  <div class="card">
    <h1>${safeTitle}</h1>
    <p>${safeReason}</p>
    <div class="url" title="${safeUrl}">${safeUrl}</div>
    <div class="actions">
      <button class="primary" id="btn-reader">Open Reader View</button>
      <button id="btn-direct">Try Direct Frame</button>
      <button id="btn-retry">Retry Proxy</button>
    </div>
  </div>
  <script>
    var TARGET = ${encodedJsonUrl};
    function send(action) {
      try { window.parent.postMessage({ type: 'ORBIT_FALLBACK_ACTION', action: action, url: TARGET }, '*'); } catch (_) {}
    }
    document.getElementById('btn-reader').addEventListener('click', function () { send('reader'); });
    document.getElementById('btn-direct').addEventListener('click', function () { send('direct'); });
    document.getElementById('btn-retry').addEventListener('click', function () { send('retry'); });
  </script>
</body>
</html>`;
}
