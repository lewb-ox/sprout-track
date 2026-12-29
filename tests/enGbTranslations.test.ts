import { describe, expect, it } from 'vitest';
import en from '@/src/localization/translations/en.json';
import enGb from '@/src/localization/translations/en-gb.json';
import { generate, OVERRIDES } from '../scripts/generate-en-gb.js';

const source = en as Record<string, string>;
const british = enGb as Record<string, string>;

describe('UK English translations', () => {
  it('en-gb.json is up to date with en.json (run: node scripts/generate-en-gb.js)', () => {
    expect(british).toEqual(generate(source));
  });

  it('has no overrides for keys that upstream removed', () => {
    expect(Object.keys(OVERRIDES).filter((key) => !(key in source))).toEqual([]);
  });

  it('leaves no US baby vocabulary or spelling behind', () => {
    const us =
      /\b(diapers?|poopy|poops?|pacifiers?|crib|stroller|bassinet|mom|mommy|pediatric\w*|color\w*|favorit\w*|gray|trash|catalog|license|\w*liters|\w*meters)\b/i;
    expect(Object.values(british).filter((value) => us.test(value))).toEqual([]);
  });

  it('keeps capitalisation and placeholders', () => {
    expect(british['Diaper']).toBe('Nappy');
    expect(british['Wet Diapers']).toBe('Wet Nappies');
    expect(british['Dirty diapers/day']).toBe('Dirty nappies/day');
    expect(british['notification.diaper.wet.body']).toBe(
      '{babyName} had a wet nappy change{byActor}'
    );
  });
});
