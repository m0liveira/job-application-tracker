import { describe, expect, it } from 'vitest';
import { daysBetween, isoWeekKey, lastNWeekKeys, todayISO } from '../src/dates';

describe('dates', () => {
  it('todayISO uses local time', () => {
    expect(todayISO(new Date(2026, 11, 10, 23, 30))).toBe('2026-12-10');
  });
  it('daysBetween', () => {
    expect(daysBetween('2026-11-10', '2026-11-20')).toBe(10);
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
