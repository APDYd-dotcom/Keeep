import { describe, expect, it } from 'vitest';
import { detectSource, hashUrl, normalizeUrl, titleFromUrl } from '../src/utils/url.js';

describe('normalizeUrl', () => {
  it.each([
    ['https://www.GitHub.com/vuejs/core/?utm_source=x#readme', 'https://github.com/vuejs/core'],
    ['http://github.com/vuejs/core', 'https://github.com/vuejs/core'],
    ['https://youtu.be/abc123?si=xyz', 'https://youtube.com/watch?v=abc123'],
    ['https://m.youtube.com/watch?t=42s&v=abc123&feature=share', 'https://youtube.com/watch?v=abc123'],
    ['https://example.com/?b=2&a=1&fbclid=zz', 'https://example.com?a=1&b=2'],
  ])('%s -> %s', (input, expected) => {
    expect(normalizeUrl(input)).toBe(expected);
  });

  it('hashes equivalent URLs identically', () => {
    expect(hashUrl('https://www.github.com/vuejs/core/')).toBe(hashUrl('http://github.com/vuejs/core?utm_medium=x'));
    expect(hashUrl('https://github.com/vuejs/core')).not.toBe(hashUrl('https://github.com/vuejs/router'));
  });
});

describe('detectSource / titleFromUrl', () => {
  it('maps known domains and falls back to the host', () => {
    expect(detectSource('https://www.youtube.com/watch?v=1')).toBe('youtube');
    expect(detectSource('https://gist.github.com/x')).toBe('github');
    expect(detectSource('https://blog.example.com/post')).toBe('blog.example.com');
  });
  it('builds a readable title', () => {
    expect(titleFromUrl('https://www.github.com/vuejs/core/')).toBe('github.com/vuejs/core');
  });
});
