import { describe, expect, it } from 'vitest';
import { aiAllowance, allowanceStatus, formatMegabytes, leftLabel, storageAllowance, formatClock } from './allowance';

describe('allowance model', () => {
  it.each([
    [{ used: 0, limit: 5 }, 'ok'],
    [{ used: 3, limit: 5 }, 'ok'],
    [{ used: 4, limit: 5 }, 'low'],
    [{ used: 5, limit: 5 }, 'out'],
    [{ used: 7, limit: 5 }, 'out'],
    [{ used: 0, limit: 0 }, 'out'],
  ])('rates %o as %s', (row, status) => expect(allowanceStatus(row)).toBe(status));

  it('reads an AI allowance from /plans/me, preferring the server’s remaining count', () => {
    expect(aiAllowance({ used: 4, limit: 5, remaining: 1, resets_at: '2026-12-09T10:00:00Z' })).toEqual({
      used: 4,
      limit: 5,
      left: 1,
      resetsAt: '2026-12-09T10:00:00Z',
      status: 'low',
    });
    expect(aiAllowance({ used: 2, limit: 15 })).toMatchObject({ left: 13, resetsAt: null, status: 'ok' });
    expect(aiAllowance(undefined)).toBeNull();
  });

  it('reads storage in megabytes and never refills it', () => {
    expect(storageAllowance({ usedMb: 95, totalMb: 100 })).toEqual({
      used: 95,
      limit: 100,
      left: 5,
      unit: 'MB',
      resetsAt: null,
      status: 'low',
    });
    expect(storageAllowance({ usedMb: 120, totalMb: 100 }).left).toBe(0);
  });

  it('phrases what is left', () => {
    expect(leftLabel(aiAllowance({ used: 2, limit: 5 }))).toBe('3 of 5 left');
    expect(leftLabel(storageAllowance({ usedMb: 49.72, totalMb: 1024 }))).toBe('974.3 MB free');
    expect(leftLabel(storageAllowance({ usedMb: 100, totalMb: 5120 }))).toBe('4.9 GB free');
    expect(formatMegabytes(100)).toBe('100 MB');
  });
});

describe('formatClock', () => {
  it('gives the local time, and says tomorrow when it is on the next day', () => {
    const now = new Date(2026, 11, 9, 23, 0).getTime();
    const today = new Date(2026, 11, 9, 23, 40).toISOString();
    const tomorrow = new Date(2026, 11, 10, 2, 8).toISOString();
    expect(formatClock(today, now)).not.toMatch(/tomorrow/);
    expect(formatClock(tomorrow, now)).toMatch(/^\S+( [AP]M)? tomorrow$/i);
    expect(formatClock('nonsense', now)).toBeNull();
  });
});
