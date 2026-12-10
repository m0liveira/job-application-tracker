import { describe, expect, it } from 'vitest';
import { daysBetween, isISODate, isoWeekKey, lastNWeekKeys, todayISO } from '../src/dates';

describe('dates', () => {
  it('todayISO uses local time', () => {
    expect(todayISO(new Date(2026, 11, 10, 23, 30))).toBe('2026-12-10');
  });
  it('daysBetween', () => {
    expect(daysBetween('2026-11-10', '2026-11-20')).toBe(10);
  });
  it('isISODate accepts only real YYYY-MM-DD dates', () => {
    expect(isISODate('2026-12-10')).toBe(true);
    expect(isISODate('2028-02-29')).toBe(true);
    for (const s of ['10/12/2026', '', '2026-1-5', '2026-02-30', '2026-13-01', ' 2026-12-10', '2026-12-10T00:00', 'x']) {
      expect(isISODate(s)).toBe(false);
    }
  });
  it('daysBetween is 0, never NaN, when either side is not an ISO date', () => {
    expect(daysBetween('10/12/2026', '2026-11-20')).toBe(0);
    expect(daysBetween('2026-11-20', '')).toBe(0);
  });
  it('isoWeekKey', () => {
    expect(isoWeekKey('2026-11-01')).toBe('2026-W44');
    expect(isoWeekKey('2026-12-10')).toBe('2026-W50');
    expect(isoWeekKey('2027-01-01')).toBe('2026-W53');
  });
  it('lastNWeekKeys', () => {
    const weeks = lastNWeekKeys(12, '2026-12-10');
    expect(weeks).toHaveLength(12);
    expect(weeks[0]).toBe('2026-W39');
    expect(weeks[11]).toBe('2026-W50');
  });
});
