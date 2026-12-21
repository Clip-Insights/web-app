import { describe, expect, it } from 'vitest';
import { formatTokens, formatVideoLength } from './videoLength';

describe('formatVideoLength', () => {
  it.each([
    [8000, 'Videos up to about 40 min'],
    [16000, 'Videos up to about 1 h 20 min'],
    [12000, 'Videos up to about 1 h'],
    [32000, 'Videos up to about 2 h 40 min'],
    [8900, 'Videos up to about 40 min'],
    [9100, 'Videos up to about 50 min'],
    [500, 'Videos up to about 10 min'],
    [0, 'No AI summaries'],
    [null, 'No AI summaries'],
  ])('%s tokens reads "%s"', (tokens, expected) => {
    // The length uses non-breaking spaces so it never wraps mid-value.
    expect(formatVideoLength(tokens).replace(/\u00a0/g, ' ')).toBe(expected);
    expect(formatVideoLength(tokens)).not.toMatch(/\d (h|min)/);
  });
});

describe('formatTokens', () => {
  it('groups thousands', () => {
    expect(formatTokens(16000)).toBe('16,000 tokens');
  });
});
