import { describe, expect, it } from 'vitest';
import { growthAgeMonths } from '@/src/utils/gestation';
import {
  buildGrowthReferenceChartPoints,
  resolveGrowthReference,
  type GrowthReferenceMeasurement,
} from '@/src/utils/growthReferences';
import { calculateGrowthAgeMonths, effectiveGrowthStandard, isValidGrowthStandard } from '@/src/utils/growthStandard';
import { createUkWhoSegments, percentileLinesFor } from '@/src/utils/ukWhoGrowth';

const weeksAndDays = (months: number) => {
  const days = Math.round(months * 30.4375);
  return `${Math.trunc(days / 7)}+${days % 7}`;
};

const resolve = (measurement: GrowthReferenceMeasurement, sex: number, ageMonths: number) =>
  resolveGrowthReference(createUkWhoSegments(measurement, sex), 'UK_WHO', measurement, ageMonths);

function zScore(
  measurement: GrowthReferenceMeasurement,
  sex: number,
  ageMonths: number,
  value: number,
) {
  const { l, m, s } = resolve(measurement, sex, ageMonths)!.row;
  return (Math.pow(value / m, l) - 1) / (l * s);
}

describe('growthAgeMonths by standard', () => {
  const birth = '2025-02-03T00:00:00.000Z';

  it('leaves CDC and WHO ages untouched when gestation is not recorded', () => {
    const target = '2025-08-20T00:00:00.000Z';
    for (const standard of ['CDC', 'WHO'] as const) {
      expect(growthAgeMonths(birth, target, null, 'Europe/London', standard)).toBe(calculateGrowthAgeMonths(birth, target));
    }
  });

  it('counts from the due date when gestation is recorded', () => {
    // 34+3 is 39 days early: 200 days old is 161 days corrected.
    const target = '2025-08-22T00:00:00.000Z';
    expect(weeksAndDays(growthAgeMonths(birth, target, null, 'Europe/London', 'UK_WHO'))).toBe('28+4');
    expect(weeksAndDays(growthAgeMonths(birth, target, 241, 'Europe/London', 'UK_WHO'))).toBe('23+0');
    expect(growthAgeMonths(birth, target, 241, 'Europe/London', 'WHO'))
      .toBe(calculateGrowthAgeMonths('2025-03-14T00:00:00.000Z', target));
  });

  it('is negative before the due date for every standard', () => {
    for (const standard of ['CDC', 'WHO', 'UK_WHO'] as const) {
      expect(growthAgeMonths(birth, birth, 241, 'Europe/London', standard)).toBeCloseTo(-39 / 30.4375, 10);
    }
  });

  it('adds days for a baby born after 40 weeks, and keeps correcting past 2 years', () => {
    const at3Years = '2028-02-03T00:00:00.000Z'; // 1095 days
    expect(growthAgeMonths(birth, at3Years, 287, 'Europe/London', 'UK_WHO') * 30.4375).toBeCloseTo(1102, 6);
    expect(growthAgeMonths(birth, at3Years, 241, 'Europe/London', 'UK_WHO') * 30.4375).toBeCloseTo(1056, 6);
  });

  it('counts whole days across a clock change', () => {
    // Local midnight in the UK is 23:00 UTC the day before during summer time.
    const summer = '2025-06-09T23:00:00.000Z'; // 10 June
    const winter = '2025-12-10T00:00:00.000Z';
    const nextSummer = '2026-06-09T23:00:00.000Z';
    expect(growthAgeMonths(summer, winter, null, 'Europe/London', 'UK_WHO') * 30.4375).toBeCloseTo(183, 6);
    expect(growthAgeMonths(winter, nextSummer, null, 'Europe/London', 'UK_WHO') * 30.4375).toBeCloseTo(182, 6);
  });

  it('keeps a measurement taken after 23:00 on its own day', () => {
    const age = (target: string) => growthAgeMonths(birth, target, null, 'Europe/London', 'UK_WHO');
    // Day 13 is too early for a percentile, however late in the evening it is.
    expect(age('2025-02-16T23:30:00.000Z') * 30.4375).toBeCloseTo(13, 6);
    expect(resolve('weight', 1, age('2025-02-16T23:30:00.000Z'))).toBeNull();
    expect(resolve('weight', 1, age('2025-02-17T00:00:00.000Z'))).not.toBeNull();
    // Day 730 still uses length; height starts the next day.
    expect(resolve('length', 1, age('2027-02-03T23:30:00.000Z'))?.segment.id).toBe('uk-who-length');
    expect(resolve('length', 1, age('2027-02-04T00:00:00.000Z'))?.segment.id).toBe('uk-who-height');
  });
});

describe('UK-WHO standard', () => {
  it('is selectable up to 4 years, then falls back to CDC', () => {
    expect(isValidGrowthStandard('UK_WHO')).toBe(true);
    expect(effectiveGrowthStandard('UK_WHO', 30)).toBe('UK_WHO');
    expect(effectiveGrowthStandard('UK_WHO', 48)).toBe('UK_WHO');
    expect(effectiveGrowthStandard('UK_WHO', 48.1)).toBe('CDC');
  });

  it('gives no percentile before 2 weeks of corrected age', () => {
    expect(resolve('weight', 1, -1)).toBeNull();
    expect(resolve('weight', 1, 13 / 30.4375)).toBeNull();
    expect(resolve('weight', 1, 14 / 30.4375)).not.toBeNull();
  });

  // Reference z-scores calculated separately with RCPCH's rcpchgrowth package.
  it.each([
    ['weight', 1, 20, 5.12, 1.8070],
    ['weight', 1, 388, 9.79, -0.0264],
    ['weight', 1, 794, 12.4, -0.1134],
    ['weight', 1, 1413, 19.06, 1.3267],
    ['weight', 2, 35, 5.93, 2.3422],
    ['weight', 2, 430, 9.58, 0.1415],
    ['weight', 2, 745, 13.09, 0.9727],
    ['weight', 2, 1449, 15.66, -0.1548],
    ['length', 1, 46, 55.58, -0.5805],
    ['length', 1, 399, 78.99, 0.8005],
    ['length', 1, 825, 93.19, 1.0757],
    ['length', 1, 1402, 111.68, 2.2930],
    ['length', 2, 15, 53.89, 1.1748],
    ['length', 2, 383, 81.0, 2.4085],
    ['length', 2, 716, 91.61, 1.7550],
    ['length', 2, 1413, 112.16, 2.4433],
    ['head_circumference', 1, 20, 37.71, 1.0929],
    ['head_circumference', 1, 288, 42.7, -1.9774],
    ['head_circumference', 1, 737, 45.69, -1.9002],
    ['head_circumference', 1, 1400, 47.25, -1.9616],
    ['head_circumference', 2, 60, 40.45, 1.8494],
    ['head_circumference', 2, 512, 49.65, 2.6299],
    ['head_circumference', 2, 799, 48.79, 0.9314],
    ['head_circumference', 2, 1423, 49.81, 0.3870],
  ] as [GrowthReferenceMeasurement, number, number, number, number][])(
    'matches RCPCH: %s, sex %i, day %i, value %d',
    (measurement, sex, day, value, expected) => {
      expect(Math.abs(zScore(measurement, sex, day / 30.4375, value) - expected)).toBeLessThan(0.01);
    },
  );

  // Read off the printed RCPCH/DH "Boys 0-4 years" chart, to the nearest gridline or so.
  it.each([
    ['weight', 364, { p0_4: 7.1, p50: 9.6, p99_6: 12.8 }, 0.15],
    ['weight', 1461, { p0_4: 11.7, p50: 16.3, p99_6: 23.1 }, 0.15],
    ['length', 364, { p0_4: 69.4, p50: 75.7, p99_6: 82 }, 0.4],
    ['length', 1461, { p0_4: 92.2, p50: 103.3, p99_6: 114.5 }, 0.5],
    ['head_circumference', 364, { p0_4: 42.6, p50: 46, p99_6: 49.5 }, 0.2],
  ] as const)('matches the printed boys chart: %s at day %i', (measurement, day, lines, tolerance) => {
    const { row } = resolve(measurement, 1, day / 30.4375)!;
    for (const [key, value] of Object.entries(lines)) {
      expect(Math.abs(row[key as keyof typeof lines]! - value), key).toBeLessThanOrEqual(tolerance);
    }
  });

  it('switches from length to height at 2 years', () => {
    expect(resolve('length', 1, 730 / 30.4375)?.segment.id).toBe('uk-who-length');
    expect(resolve('length', 1, 731 / 30.4375)?.segment.id).toBe('uk-who-height');
  });

  it('puts the nine UK centile lines and pre-term measurements on the chart', () => {
    const points = buildGrowthReferenceChartPoints({
      segments: createUkWhoSegments('weight', 2),
      standard: 'UK_WHO',
      measurement: 'weight',
      maxReferenceAgeMonths: 6,
      measurements: [{ ageMonths: -1.2, value: 2.1 }],
    });
    expect(points[0]).toEqual({ ageMonths: -1.2, measurement: 2.1 });
    const lines = percentileLinesFor('UK_WHO');
    expect(lines.map(line => line.name)).toEqual([
      '0.4th', '2nd', '9th', '25th', '50th', '75th', '91st', '98th', '99.6th',
    ]);
    const values = lines.map(line => points[1][line.dataKey]!);
    expect(values.every(Number.isFinite)).toBe(true);
    expect([...values].sort((a, b) => a - b)).toEqual(values);
  });
});
