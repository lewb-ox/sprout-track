/**
 * UK-WHO growth charts, 2 weeks to 4 years.
 *
 * In this age range the UK charts are the WHO 2006 standard drawn with the UK's
 * nine centile lines. There are no centiles before 2 weeks of (corrected) age:
 * that part of the printed chart uses UK 1990 data, which needs a licence.
 */
import type {
  GrowthReferenceMeasurement,
  GrowthReferenceRow,
  GrowthReferenceSegment,
} from './growthReferences';
import type { GrowthStandard } from './growthStandard';
import { DAYS_PER_MONTH } from './gestation';
import {
  UK_WHO_HEAD,
  UK_WHO_HEIGHT,
  UK_WHO_LENGTH,
  UK_WHO_WEIGHT,
  type UkWhoLmsRow,
  type UkWhoLmsTable,
} from './ukWhoReferenceData';

/** Length (lying) changes to height (standing) at 2 years. */
const HEIGHT_FROM_MONTHS = 24;

/** Value at a given z-score (the inverse LMS transformation). */
function valueAtZ(l: number, m: number, s: number, z: number): number {
  return l === 0 ? m * Math.exp(s * z) : m * Math.pow(1 + l * s * z, 1 / l);
}

function toRow([day, l, m, s]: UkWhoLmsRow): GrowthReferenceRow {
  const at = (z: number) => valueAtZ(l, m, s, z);
  // UK centile lines are spaced exactly two thirds of a standard deviation apart.
  const uk = (spaces: number) => at((spaces * 2) / 3);
  return {
    ageMonths: day / DAYS_PER_MONTH,
    l,
    m,
    s,
    p3: at(-1.880794),
    p5: at(-1.644854),
    p10: at(-1.281552),
    p25: uk(-1),
    p50: m,
    p75: uk(1),
    p90: at(1.281552),
    p95: at(1.644854),
    p97: at(1.880794),
    p0_4: uk(-4),
    p2: uk(-3),
    p9: uk(-2),
    p91: uk(2),
    p98: uk(3),
    p99_6: uk(4),
  };
}

export function createUkWhoSegments(
  measurement: GrowthReferenceMeasurement,
  sex: number, // 1 = Male, 2 = Female
): GrowthReferenceSegment[] {
  const rows = (table: UkWhoLmsTable) => (sex === 2 ? table.female : table.male).map(toRow);
  const segment = (
    id: string,
    table: UkWhoLmsTable,
    from = 0,
    to: number | null = null,
  ): GrowthReferenceSegment => ({
    id,
    standard: 'UK_WHO',
    measurement,
    effectiveFromMonths: from,
    effectiveToMonths: to,
    breakAfter: to !== null,
    rows: rows(table),
  });

  switch (measurement) {
    case 'weight':
      return [segment('uk-who-weight', UK_WHO_WEIGHT)];
    case 'head_circumference':
      return [segment('uk-who-head-circumference', UK_WHO_HEAD)];
    case 'length':
      return [
        segment('uk-who-length', UK_WHO_LENGTH, 0, HEIGHT_FROM_MONTHS),
        segment('uk-who-height', UK_WHO_HEIGHT, HEIGHT_FROM_MONTHS),
      ];
  }
}

export interface PercentileLine {
  dataKey:
    | 'p0_4' | 'p2' | 'p3' | 'p9' | 'p10' | 'p25' | 'p50'
    | 'p75' | 'p90' | 'p91' | 'p97' | 'p98' | 'p99_6';
  name: string;
  stroke: string;
  width: number;
  dash?: string;
}

const STANDARD_LINES: readonly PercentileLine[] = [
  { dataKey: 'p3', name: '3rd', stroke: '#94a3b8', width: 1, dash: '2 2' },
  { dataKey: 'p10', name: '10th', stroke: '#64748b', width: 1, dash: '4 2' },
  { dataKey: 'p25', name: '25th', stroke: '#475569', width: 1.5 },
  { dataKey: 'p50', name: '50th', stroke: '#14b8a6', width: 2 },
  { dataKey: 'p75', name: '75th', stroke: '#475569', width: 1.5 },
  { dataKey: 'p90', name: '90th', stroke: '#64748b', width: 1, dash: '4 2' },
  { dataKey: 'p97', name: '97th', stroke: '#94a3b8', width: 1, dash: '2 2' },
];

const UK_WHO_LINES: readonly PercentileLine[] = [
  { dataKey: 'p0_4', name: '0.4th', stroke: '#94a3b8', width: 1, dash: '2 2' },
  { dataKey: 'p2', name: '2nd', stroke: '#94a3b8', width: 1 },
  { dataKey: 'p9', name: '9th', stroke: '#64748b', width: 1, dash: '4 2' },
  { dataKey: 'p25', name: '25th', stroke: '#475569', width: 1.5 },
  { dataKey: 'p50', name: '50th', stroke: '#14b8a6', width: 2 },
  { dataKey: 'p75', name: '75th', stroke: '#475569', width: 1.5 },
  { dataKey: 'p91', name: '91st', stroke: '#64748b', width: 1, dash: '4 2' },
  { dataKey: 'p98', name: '98th', stroke: '#94a3b8', width: 1 },
  { dataKey: 'p99_6', name: '99.6th', stroke: '#94a3b8', width: 1, dash: '2 2' },
];

/** The percentile lines each chart draws, lowest first. */
export function percentileLinesFor(standard: GrowthStandard): readonly PercentileLine[] {
  return standard === 'UK_WHO' ? UK_WHO_LINES : STANDARD_LINES;
}
