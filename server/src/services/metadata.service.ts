import { Parser } from 'htmlparser2';
import { safeGet, UnsafeUrlError } from '../lib/safe-fetch.js';
import { suggestTags } from '../utils/tag-suggestions.js';
import { TtlCache } from '../utils/ttl-cache.js';
import { detectSource, normalizeUrl, titleFromUrl } from '../utils/url.js';

export interface LinkMetadata {
  /** false = couldn't fetch; the other fields are URL-derived fallbacks. */
  fetched: boolean;
  url: string;
  title: string | null;
  description: string | null;
  thumbnailUrl: string | null;
  siteName: string | null;
  source: string;
  suggestedTags: string[];
}

const cache = new TtlCache<LinkMetadata>(60 * 60 * 1000, 1000);

// oEmbed is more reliable than HTML for these (YouTube serves EU consent pages to bots).
const OEMBED: [RegExp, (url: string) => string][] = [
  [/^(www\.|m\.)?(youtube\.com|youtu\.be)$/, (u) => `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(u)}`],
  [/^(www\.)?tiktok\.com$/, (u) => `https://www.tiktok.com/oembed?url=${encodeURIComponent(u)}`],
  [/^(www\.)?vimeo\.com$/, (u) => `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(u)}`],
];

const clean = (v: string | null | undefined, max: number) => {
  const s = v?.replace(/\s+/g, ' ').trim();
  if (!s) return null;
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
};

function absoluteHttpUrl(value: string | null | undefined, base: string): string | null {
  if (!value) return null;
  try {
    const u = new URL(value.trim(), base);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString().slice(0, 2048) : null;
  } catch {
    return null;
  }
}

function fallback(url: string): LinkMetadata {
  const source = detectSource(url);
  return {
    fetched: false,
    url,
    title: titleFromUrl(url),
    description: null,
    thumbnailUrl: null,
    siteName: null,
    source,
    suggestedTags: suggestTags(source, url),
  };
}

async function fromOEmbed(url: string, endpoint: string): Promise<Partial<LinkMetadata>> {
  const res = await safeGet(endpoint, { accept: 'application/json', maxBytes: 64_000 });
  if (res.status !== 200) throw new Error(`oEmbed ${res.status}`);
  const data = JSON.parse(await res.readText()) as {
    title?: string;
    author_name?: string;
    provider_name?: string;
    thumbnail_url?: string;
  };
  return {
    title: clean(data.title, 300),
    description: data.author_name ? `By ${clean(data.author_name, 200)}` : null,
    thumbnailUrl: absoluteHttpUrl(data.thumbnail_url, url),
    siteName: clean(data.provider_name, 100),
  };
}

async function fromHtml(url: string): Promise<Partial<LinkMetadata> & { finalUrl: string }> {
  const res = await safeGet(url);
  if (res.status >= 400) throw new Error(`HTTP ${res.status}`);

  const fileName = () => decodeURIComponent(new URL(res.finalUrl).pathname.split('/').pop() ?? '') || null;
  if (res.contentType.startsWith('image/')) {
    return { finalUrl: res.finalUrl, title: fileName(), thumbnailUrl: res.finalUrl };
  }
  if (!res.contentType.includes('html')) {
    return { finalUrl: res.finalUrl, title: fileName() };
  }

  const meta: Record<string, string> = {};
  let title = '';
  let inTitle = false;
  let done = false;

  const parser = new Parser(
    {
      onopentag(name, attrs) {
        if (name === 'title') inTitle = true;
        else if (name === 'meta') {
          const key = (attrs.property ?? attrs.name ?? attrs.itemprop ?? '').toLowerCase();
          if (key && attrs.content && !(key in meta)) meta[key] = attrs.content;
        } else if (name === 'body') done = true;
      },
      ontext(text) {
        if (inTitle) title += text;
      },
      onclosetag(name) {
        if (name === 'title') inTitle = false;
        if (name === 'head') done = true;
      },
    },
    { decodeEntities: true, lowerCaseTags: true, lowerCaseAttributeNames: true },
  );

  // Only <head> matters: stop reading as soon as it's parsed.
  let fed = 0;
  await res.readText((soFar) => {
    parser.write(soFar.slice(fed));
    fed = soFar.length;
    return done;
  });
  parser.end();

  return {
    finalUrl: res.finalUrl,
    title: clean(meta['og:title'] ?? meta['twitter:title'] ?? title, 300),
    description: clean(meta['og:description'] ?? meta['twitter:description'] ?? meta.description, 500),
    thumbnailUrl: absoluteHttpUrl(
      meta['og:image:secure_url'] ?? meta['og:image'] ?? meta['twitter:image'] ?? meta['twitter:image:src'],
      res.finalUrl,
    ),
    siteName: clean(meta['og:site_name'], 100),
  };
}

/**
 * Never throws for fetch problems: returns `fetched: false` with URL-derived fallbacks.
 * Failures are deliberately indistinguishable (blocked vs refused vs timeout) so the
 * endpoint can't be used to map internal networks.
 */
export async function getLinkMetadata(url: string): Promise<LinkMetadata> {
  const key = normalizeUrl(url);
  const cached = cache.get(key);
  if (cached) return { ...cached, url };

  const base = fallback(url);
  try {
    const host = new URL(url).hostname.toLowerCase();
    const oembed = OEMBED.find(([re]) => re.test(host));
    const data = oembed ? await fromOEmbed(url, oembed[1](url)) : await fromHtml(url);

    const result: LinkMetadata = {
      ...base,
      fetched: true,
      title: data.title ?? base.title,
      description: data.description ?? null,
      thumbnailUrl: data.thumbnailUrl ?? null,
      siteName: data.siteName ?? null,
      suggestedTags: suggestTags(base.source, data.title, data.description, url),
    };
    cache.set(key, result);
    return result;
  } catch (err) {
    if (!(err instanceof UnsafeUrlError)) {
      console.warn(`[metadata] ${new URL(url).hostname}: ${(err as Error).message}`);
    }
    return base;
  }
}
