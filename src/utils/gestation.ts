/**
 * Gestational age at birth, stored as total days (34 weeks 3 days = 241), and
 * the growth age derived from it.
 *
 * Follows the current RCPCH Digital Growth Charts convention: when gestation is
 * known, growth age is counted from the due date (40 weeks) at every age and for
 * every gestation, not only for babies born before 37 weeks.
 * https://growth.rcpch.ac.uk/clinician/date-age-calculations/
 */
import { calculateGrowthAgeMonths, type GrowthStandard } from './growthStandard';

export const TERM_GESTATION_DAYS = 40 * 7;
export const MIN_GESTATION_WEEKS = 22;
export const MAX_GESTATION_WEEKS = 44;
/** Month length used by the WHO tables, which are published by day of age. */
export const DAYS_PER_MONTH = 30.4375;

const MIN_GESTATION_DAYS = MIN_GESTATION_WEEKS * 7;
const MAX_GESTATION_DAYS = MAX_GESTATION_WEEKS * 7 + 6;
const DAY_MS = 86_400_000;

/** API validation: null/undefined clear or skip the field. */
export function isValidGestationDays(value: unknown): value is number | null | undefined {
  return value === null || value === undefined || (
    typeof value === 'number'
    && Number.isInteger(value)
    && value >= MIN_GESTATION_DAYS
    && value <= MAX_GESTATION_DAYS
  );
}

/** Combine the form's two inputs. A blank weeks field means "not recorded". */
export function gestationDaysFromInputs(weeks: string, days: string): number | null {
  if (weeks.trim() === '') return null;
  return Number(weeks) * 7 + Number(days || 0);
}

export function gestationInputsFromDays(total: number | null | undefined): { weeks: string; days: string } {
  if (total === null || total === undefined) return { weeks: '', days: '0' };
  return { weeks: String(Math.floor(total / 7)), days: String(total % 7) };
}

/** Days to take off the actual age. Negative when born after 40 weeks. */
export function gestationCorrectionDays(gestationDays: number | null | undefined): number {
  return gestationDays === null || gestationDays === undefined
    ? 0
    : TERM_GESTATION_DAYS - gestationDays;
}

const dateFormatters = new Map<string, Intl.DateTimeFormat>();

/** An IANA time zone name this runtime knows, such as Europe/London. */
export function isValidTimeZone(value: unknown): value is string {
  if (typeof value !== 'string' || value === '') return false;
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/**
 * The calendar date a moment falls on in a time zone, as UTC midnight, so that
 * two of them always differ by whole days whatever the clocks did in between.
 */
export function calendarDate(moment: Date, timeZone: string): Date {
  let formatter = dateFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    });
    dateFormatters.set(timeZone, formatter);
  }
  const parts = formatter.formatToParts(moment);
  const get = (type: string) => Number(parts.find(part => part.type === type)?.value);
  return new Date(Date.UTC(get('year'), get('month') - 1, get('day')));
}

/**
 * Age in months to use on a growth chart. Can be negative: a preterm baby
 * measured before the due date has not reached corrected age zero yet.
 *
 * Without a recorded gestation, CDC and WHO ages are exactly what
 * calculateGrowthAgeMonths returns.
 *
 * `timeZone` is the family's: birth dates are saved as local midnight, so the
 * birth and measurement dates can only be read correctly there.
 */
export function growthAgeMonths(
  birthDateInput: Date | string,
  targetDateInput: Date | string,
  gestationDays: number | null | undefined,
  timeZone: string,
  standard?: GrowthStandard,
): number {
  const birth = new Date(birthDateInput);
  const target = new Date(targetDateInput);
  if (Number.isNaN(birth.getTime()) || Number.isNaN(target.getTime())) return 0;

  const correctionDays = gestationCorrectionDays(gestationDays);
  if (correctionDays === 0 && standard !== 'UK_WHO') {
    return calculateGrowthAgeMonths(birth, target);
  }

  const birthDay = calendarDate(birth, timeZone);
  const targetDay = calendarDate(target, timeZone);
  const elapsedDays = Math.round((targetDay.getTime() - birthDay.getTime()) / DAY_MS);
  const correctedDays = Math.max(0, elapsedDays) - correctionDays;
  if (standard === 'UK_WHO' || correctedDays < 0) return correctedDays / DAYS_PER_MONTH;

  return calculateGrowthAgeMonths(
    new Date(birthDay.getTime() + correctionDays * DAY_MS),
    targetDay,
  );
}
