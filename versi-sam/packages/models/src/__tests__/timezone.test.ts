import { describe, expect, it } from 'vitest';
import { formatJakartaTime, getJakartaDateString } from '../timezone.js';

describe('Asia/Jakarta timezone helpers', () => {
  it('converts UTC timestamp crossing midnight to Asia/Jakarta date (+7h)', () => {
    // 2026-12-06 18:30 UTC == 2026-12-07 01:30 WIB
    const utcTimestamp = '2026-12-06T18:30:00.000Z';
    expect(getJakartaDateString(utcTimestamp)).toBe('2026-12-07');
    expect(formatJakartaTime(utcTimestamp)).toBe('01.30');
  });

  it('formats afternoon UTC timestamp accurately in WIB', () => {
    // 2026-12-06 06:15 UTC == 2026-12-06 13:15 WIB
    const utcTimestamp = '2026-12-06T06:15:00.000Z';
    expect(getJakartaDateString(utcTimestamp)).toBe('2026-12-06');
    expect(formatJakartaTime(utcTimestamp)).toBe('13.15');
  });

  it('throws on invalid date input', () => {
    expect(() => getJakartaDateString('not-a-date')).toThrow('Invalid date input');
    expect(() => formatJakartaTime('not-a-date')).toThrow('Invalid date input');
  });
});
