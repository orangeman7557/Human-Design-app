import { describe, it, expect } from 'vitest';
import { classifySource, SOURCE_KEYS } from './analytics-sources.js';

describe('classifySource', () => {
  it('buckets referrer hosts', () => {
    expect(classifySource('www.google.es')).toBe('google');
    expect(classifySource('www.google.com.mx')).toBe('google');
    expect(classifySource('gemini.google.com')).toBe('gemini');
    expect(classifySource('chatgpt.com')).toBe('chatgpt');
    expect(classifySource('old.reddit.com')).toBe('reddit');
    expect(classifySource('t.co')).toBe('x');
    expect(classifySource('l.facebook.com')).toBe('facebook');
  });
  it('accepts utm_source values, bare or as URLs', () => {
    expect(classifySource('chatgpt.com')).toBe('chatgpt');
    expect(classifySource('reddit')).toBe('reddit');
    expect(classifySource('https://www.perplexity.ai/')).toBe('perplexity');
  });
  it('sends anything unknown, or a look-alike, to other', () => {
    expect(classifySource('example.org')).toBe('other');
    expect(classifySource('notgoogle.evil')).toBe('other');
    expect(classifySource('google.com.evil.net')).toBe('other');
    expect(classifySource('')).toBe('other');
  });
  it('only ever produces counter names the server accepts', () => {
    for (const v of ['www.bing.com', 'example.org', 'youtu.be']) {
      expect(SOURCE_KEYS).toContain('src.' + classifySource(v));
    }
  });
});
