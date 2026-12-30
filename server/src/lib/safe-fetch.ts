import dns from 'node:dns';
import net from 'node:net';
import { TextDecoder } from 'node:util';
import ipaddr from 'ipaddr.js';
import { Agent, request } from 'undici';

/**
 * SSRF-safe HTTP GET for user-supplied URLs.
 *
 * Defenses:
 * - http(s) only, ports 80/443 only, no credentials in the URL
 * - every resolved IP must be public unicast (blocks loopback, private, link-local
 *   incl. 169.254.169.254 cloud metadata, CGNAT, IPv4-mapped/NAT64 tricks, ...)
 * - the check runs inside the socket's DNS lookup, so the IP we validate is the IP
 *   we connect to (no DNS-rebinding window)
 * - redirects followed manually (max 5), each hop re-validated
 * - total timeout and response size cap
 */

export class UnsafeUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsafeUrlError';
  }
}

const MAX_REDIRECTS = 5;
const ALLOWED_PORTS = new Set(['', '80', '443']);
const USER_AGENT = 'Mozilla/5.0 (compatible; KeeepBot/0.1; link preview)';

export function isPublicIp(address: string): boolean {
  if (!ipaddr.isValid(address)) return false;
  return ipaddr.process(address).range() === 'unicast'; // process() unwraps ::ffff:a.b.c.d
}

/** Validates the URL itself (scheme, port, credentials, literal IPs). Returns a parsed URL. */
export function assertSafeUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new UnsafeUrlError('Invalid URL');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new UnsafeUrlError('Only http(s) URLs');
  if (url.username || url.password) throw new UnsafeUrlError('Credentials in URL not allowed');
  if (!ALLOWED_PORTS.has(url.port)) throw new UnsafeUrlError('Port not allowed');

  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.internal') || host.endsWith('.local')) {
    throw new UnsafeUrlError('Host not allowed');
  }
  // IP literals skip DNS lookup entirely, so check them here.
  if (net.isIP(host) && !isPublicIp(host)) throw new UnsafeUrlError('Address not allowed');
  return url;
}

const safeLookup: net.LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, '', 0);
    const list = addresses as unknown as dns.LookupAddress[];
    if (list.length === 0 || list.some((a) => !isPublicIp(a.address))) {
      // Reject the whole host if ANY address is non-public.
      return callback(new UnsafeUrlError(`Blocked address for ${hostname}`) as NodeJS.ErrnoException, '', 0);
    }
    if (options.all) return callback(null, list);
    const [first] = list;
    callback(null, first!.address, first!.family);
  });
};

const agent = new Agent({
  connect: { lookup: safeLookup, timeout: 5_000 },
  headersTimeout: 5_000,
  bodyTimeout: 5_000,
  connections: 50,
});

export interface SafeResponse {
  finalUrl: string;
  status: number;
  contentType: string;
  /** Reads the body as text. Stops early (and closes the socket) when `stop` returns true. */
  readText(stop?: (textSoFar: string) => boolean): Promise<string>;
}

export async function safeGet(
  rawUrl: string,
  { accept = 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5', maxBytes = 1_000_000, timeoutMs = 8_000 } = {},
): Promise<SafeResponse> {
  const signal = AbortSignal.timeout(timeoutMs); // shared across all redirect hops
  let url = assertSafeUrl(rawUrl);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res = await request(url, {
      dispatcher: agent,
      method: 'GET',
      signal,
      headers: { 'user-agent': USER_AGENT, accept, 'accept-language': 'en,fr;q=0.8' },
    });

    if (res.statusCode >= 300 && res.statusCode < 400) {
      const location = res.headers.location;
      await res.body.dump();
      if (!location) throw new Error('Redirect without location');
      url = assertSafeUrl(new URL(String(location), url).toString());
      continue;
    }

    const contentType = String(res.headers['content-type'] ?? '').toLowerCase();
    const finalUrl = url.toString();

    return {
      finalUrl,
      status: res.statusCode,
      contentType,
      async readText(stop) {
        const charset = /charset=([^;]+)/.exec(contentType)?.[1]?.trim().replace(/"/g, '') ?? 'utf-8';
        let decoder: TextDecoder;
        try {
          decoder = new TextDecoder(charset);
        } catch {
          decoder = new TextDecoder('utf-8');
        }
        let text = '';
        let bytes = 0;
        try {
          for await (const chunk of res.body) {
            bytes += (chunk as Buffer).length;
            text += decoder.decode(chunk as Buffer, { stream: true });
            if (bytes >= maxBytes || stop?.(text)) break;
          }
        } finally {
          res.body.destroy(); // close the socket even when we stop early
        }
        return text;
      },
    };
  }
  throw new UnsafeUrlError('Too many redirects');
}
