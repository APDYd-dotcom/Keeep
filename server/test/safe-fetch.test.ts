import { describe, expect, it } from 'vitest';
import { assertSafeUrl, isPublicIp, safeGet, UnsafeUrlError } from '../src/lib/safe-fetch.js';

const isBlocked = (err: unknown) =>
  err instanceof UnsafeUrlError || (err as { cause?: unknown })?.cause instanceof UnsafeUrlError;

describe('isPublicIp', () => {
  it.each(['8.8.8.8', '2606:4700::1'])('%s is public', (ip) => expect(isPublicIp(ip)).toBe(true));
  it.each([
    '127.0.0.1', '10.0.0.1', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0',
    '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '64:ff9b::7f00:1', 'not-an-ip',
  ])('%s is not public', (ip) => expect(isPublicIp(ip)).toBe(false));
});

describe('assertSafeUrl', () => {
  it.each([
    'http://127.0.0.1/', 'http://[::1]/', 'http://2130706433/', 'http://0x7f.0.0.1/', 'http://017700000001/',
    'http://[::ffff:7f00:1]/', 'http://169.254.169.254/latest/meta-data/', 'http://localhost/', 'http://api.localhost/',
    'http://metadata.google.internal/', 'https://example.com:22/', 'http://user:pass@example.com/',
    'file:///etc/passwd', 'ftp://example.com/', 'gopher://127.0.0.1:6379/_INFO', 'not a url',
  ])('rejects %s', (url) => {
    expect(() => assertSafeUrl(url)).toThrow(UnsafeUrlError);
  });

  it('accepts normal public URLs', () => {
    expect(assertSafeUrl('https://github.com/vuejs/core').hostname).toBe('github.com');
  });
});

describe('safeGet DNS checks (no internet needed)', () => {
  it('blocks hostnames that resolve to private addresses', async () => {
    // "db" resolves to the Postgres container inside Compose; localhost-style names always resolve locally.
    for (const url of ['http://db/', 'http://ip6-localhost/']) {
      const err = await safeGet(url, { timeoutMs: 3000 }).catch((e) => e);
      // Either blocked by our lookup, or the name doesn't exist on this machine: never a response.
      expect(err).toBeInstanceOf(Error);
      if (!/ENOTFOUND|EAI_AGAIN/.test(String(err?.cause?.code ?? err?.code))) expect(isBlocked(err)).toBe(true);
    }
  });
});

// Real network tests: RUN_NETWORK_TESTS=1 npm test
describe.runIf(process.env.RUN_NETWORK_TESTS === '1')('safeGet against the internet', () => {
  it('blocks a public redirect to a private address', async () => {
    const err = await safeGet(
      `https://postman-echo.com/redirect-to?url=${encodeURIComponent('http://169.254.169.254/latest/meta-data/')}`,
    ).catch((e) => e);
    expect(isBlocked(err)).toBe(true);
  });

  it('blocks a public hostname that resolves to loopback', async () => {
    expect(isBlocked(await safeGet('http://localtest.me/').catch((e) => e))).toBe(true);
  });

  it('follows normal redirects', async () => {
    const res = await safeGet('http://github.com/vuejs/core');
    expect(res.finalUrl).toBe('https://github.com/vuejs/core');
  });
});
