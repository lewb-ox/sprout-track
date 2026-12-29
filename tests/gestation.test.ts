import { describe, expect, it } from 'vitest';
import {
  calendarDate,
  gestationDaysFromInputs,
  gestationInputsFromDays,
  growthAgeMonths,
  isValidGestationDays,
  isValidTimeZone,
} from '@/src/utils/gestation';
import { calculateGrowthAgeMonths } from '@/src/utils/growthStandard';

describe('gestation helpers', () => {
  it('stores weeks and days as total days and back', () => {
    expect(gestationDaysFromInputs('34', '3')).toBe(241);
    expect(gestationInputsFromDays(241)).toEqual({ weeks: '34', days: '3' });
    expect(gestationDaysFromInputs('', '3')).toBeNull();
    expect(gestationInputsFromDays(null)).toEqual({ weeks: '', days: '0' });
  });

  it('accepts whole days from 22+0 to 44+6, or nothing', () => {
    for (const ok of [null, undefined, 154, 241, 314]) expect(isValidGestationDays(ok)).toBe(true);
    for (const bad of [153, 315, 240.5, NaN, '241']) expect(isValidGestationDays(bad)).toBe(false);
  });
});

describe('calendar dates', () => {
  it('uses the date in the given time zone', () => {
    const moment = new Date('2025-06-09T23:30:00.000Z'); // 00:30 on 10 June in the UK
    expect(calendarDate(moment, 'Europe/London').toISOString()).toBe('2025-06-10T00:00:00.000Z');
    expect(calendarDate(moment, 'UTC').toISOString()).toBe('2025-06-09T00:00:00.000Z');
    expect(calendarDate(moment, 'America/New_York').toISOString()).toBe('2025-06-09T00:00:00.000Z');
  });

  it('recognises time zone names', () => {
    expect(isValidTimeZone('Europe/London')).toBe(true);
    for (const bad of ['', 'Nowhere/Land', null, undefined]) expect(isValidTimeZone(bad)).toBe(false);
  });
});

describe('growthAgeMonths', () => {
  const birth = '2025-02-03T00:00:00.000Z';

  it('is unchanged when gestation is not recorded, or was exactly 40 weeks', () => {
    const target = '2025-08-20T00:00:00.000Z';
    for (const gestation of [null, undefined, 280]) {
      expect(growthAgeMonths(birth, target, gestation, 'UTC')).toBe(calculateGrowthAgeMonths(birth, target));
    }
  });

  it('counts from the due date when gestation is recorded', () => {
    // 34+3 is 39 days early, so the due date was 14 March.
    for (const target of ['2025-08-22T00:00:00.000Z', '2028-02-03T00:00:00.000Z']) {
      expect(growthAgeMonths(birth, target, 241, 'UTC'))
        .toBe(calculateGrowthAgeMonths('2025-03-14T00:00:00.000Z', target));
    }
  });

  it('adds days for a baby born after 40 weeks', () => {
    const target = '2025-08-22T00:00:00.000Z';
    expect(growthAgeMonths(birth, target, 287, 'UTC'))
      .toBe(calculateGrowthAgeMonths('2025-01-27T00:00:00.000Z', target));
  });

  it('is negative before the due date', () => {
    expect(growthAgeMonths(birth, birth, 241, 'UTC')).toBeCloseTo(-39 / 30.4375, 10);
  });

  it('changes at local midnight, not an hour before', () => {
    // Born 3 Feb at 34+3; 13 March is day 38, the day before the due date.
    const age = (target: string) => Math.round(growthAgeMonths(birth, target, 241, 'Europe/London') * 30.4375);
    expect(age('2025-03-12T23:30:00.000Z')).toBe(-2);
    expect(age('2025-03-13T00:00:00.000Z')).toBe(-1);
    expect(age('2025-03-13T23:59:00.000Z')).toBe(-1);
    expect(age('2025-03-14T00:00:00.000Z')).toBe(0);
  });

  it('counts whole days across clock changes', () => {
    // A UK birth on 10 June is saved as 23:00 UTC on 9 June.
    const summerBirth = '2025-06-09T23:00:00.000Z';
    const expected = calculateGrowthAgeMonths('2025-07-19T00:00:00.000Z', '2025-12-10T00:00:00.000Z');
    for (const target of ['2025-12-10T00:00:00.000Z', '2025-12-10T23:30:00.000Z']) {
      expect(growthAgeMonths(summerBirth, target, 241, 'Europe/London')).toBe(expected);
    }
  });
});
