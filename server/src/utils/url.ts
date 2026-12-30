import { createHash } from 'node:crypto';

// Query params that never change what a page is.
const TRACKING_PARAM = /^(utm_.+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|si|ref|ref_src|ref_url|_hsenc|_hsmi|spm|share_id)$/i;
// Extra per-site params to ignore (e.g. YouTube timestamps: same video).
const SITE_PARAMS: Record<string, RegExp> = {
  'youtube.com': /^(t|feature|pp|ab_channel|start)$/i,
  'tiktok.com': /^(is_from_webapp|sender_device|web_id|_r|_t)$/i,
};

/**
 * Canonical form used ONLY for duplicate detection (the user's URL is stored as typed):
 * https, lowercase host without "www.", no hash, no tracking params, sorted query,
 * no trailing slash, youtu.be -> youtube.com/watch?v=.
 */
export function normalizeUrl(raw: string): string {
  const u = new URL(raw.trim());
  let host = u.hostname.toLowerCase().replace(/^www\.|^m\./, '');

  if (host === 'youtu.be') {
    const id = u.pathname.slice(1);
    host = 'youtube.com';
    u.pathname = '/watch';
    u.searchParams.set('v', id);
  }

  const siteParams = SITE_PARAMS[host];
  const params = [...u.searchParams]
    .filter(([key]) => !TRACKING_PARAM.test(key) && !siteParams?.test(key))
    .sort(([a], [b]) => a.localeCompare(b));

  const path = u.pathname.length > 1 ? u.pathname.replace(/\/+$/, '') : '';
  const query = params.length ? `?${new URLSearchParams(params)}` : '';
  return `https://${host}${u.port ? `:${u.port}` : ''}${path}${query}`;
}

export function hashUrl(raw: string): string {
  return createHash('sha256').update(normalizeUrl(raw)).digest('hex');
}

const KNOWN_SOURCES: [RegExp, string][] = [
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'],
  [/(^|\.)github\.com$/, 'github'],
  [/(^|\.)gist\.github\.com$/, 'github'],
  [/(^|\.)tiktok\.com$/, 'tiktok'],
  [/(^|\.)(twitter\.com|x\.com)$/, 'x'],
  [/(^|\.)reddit\.com$/, 'reddit'],
  [/(^|\.)medium\.com$/, 'medium'],
  [/(^|\.)dev\.to$/, 'devto'],
  [/(^|\.)stackoverflow\.com$/, 'stackoverflow'],
  [/(^|\.)linkedin\.com$/, 'linkedin'],
  [/(^|\.)npmjs\.com$/, 'npm'],
  [/(^|\.)developer\.mozilla\.org$/, 'mdn'],
];

/** "youtube", "github", ... or the bare domain for anything else. */
export function detectSource(raw: string): string {
  const host = new URL(raw).hostname.toLowerCase().replace(/^www\./, '');
  return KNOWN_SOURCES.find(([re]) => re.test(host))?.[1] ?? host;
}

/** Readable fallback title from a URL: "github.com/vuejs/core". */
export function titleFromUrl(raw: string): string {
  const u = new URL(raw);
  const path = decodeURIComponent(u.pathname).replace(/\/+$/, '');
  return `${u.hostname.replace(/^www\./, '')}${path}`.slice(0, 300);
}
