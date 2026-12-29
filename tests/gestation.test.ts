import { describe, expect, it } from 'vitest';
import {
  gestationDaysFromInputs,
  gestationInputsFromDays,
  growthAgeMonths,
  isValidGestationDays,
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

describe('growthAgeMonths', () => {
  const birth = '2025-02-03T00:00:00.000Z';

  it('is unchanged when gestation is not recorded, or was exactly 40 weeks', () => {
    const target = '2025-08-20T00:00:00.000Z';
    for (const gestation of [null, undefined, 280]) {
      expect(growthAgeMonths(birth, target, gestation)).toBe(calculateGrowthAgeMonths(birth, target));
    }
  });

  it('counts from the due date when gestation is recorded', () => {
    // 34+3 is 39 days early, so the due date was 14 March.
    for (const target of ['2025-08-22T00:00:00.000Z', '2028-02-03T00:00:00.000Z']) {
      expect(growthAgeMonths(birth, target, 241))
        .toBe(calculateGrowthAgeMonths('2025-03-14T00:00:00.000Z', target));
    }
  });

  it('adds days for a baby born after 40 weeks', () => {
    const target = '2025-08-22T00:00:00.000Z';
    expect(growthAgeMonths(birth, target, 287))
      .toBe(calculateGrowthAgeMonths('2025-01-27T00:00:00.000Z', target));
  });

  it('is negative before the due date', () => {
    expect(growthAgeMonths(birth, birth, 241)).toBeCloseTo(-39 / 30.4375, 10);
  });
});
