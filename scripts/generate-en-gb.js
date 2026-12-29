#!/usr/bin/env node

/**
 * Generate src/localization/translations/en-gb.json (UK English) from en.json.
 *
 * en-gb.json is a build product: do not edit it by hand. It is derived from
 * en.json so that new or reworded upstream strings are picked up by re-running
 * this script, rather than by merging a hand-maintained copy.
 *
 * - RULES are whole-word swaps applied to every string.
 * - OVERRIDES replace a whole string, by key, where a word swap is not enough.
 *
 * Usage:
 *   node scripts/generate-en-gb.js
 */

const fs = require('fs');
const path = require('path');

const TRANSLATIONS_DIR = path.join(__dirname, '../src/localization/translations');
const SOURCE_FILE = path.join(TRANSLATIONS_DIR, 'en.json');
const OUTPUT_FILE = path.join(TRANSLATIONS_DIR, 'en-gb.json');

/** [US pattern, UK replacement]. Matched case-insensitively on word boundaries. */
const RULES = [
  // Baby vocabulary
  ['poopy diapers', 'dirty nappies'],
  ['poopy diaper', 'dirty nappy'],
  ['diapers', 'nappies'],
  ['diaper', 'nappy'],
  ['poops', 'poos'],
  ['poop', 'poo'],
  ['pacifiers', 'dummies'],
  ['pacifier', 'dummy'],
  ['crib', 'cot'],
  ['bassinet', 'moses basket'],
  ['stroller', 'pushchair'],
  ['mommy', 'mummy'],
  ['mom', 'mum'],
  ['pediatricians', 'health visitors'],
  ['pediatrician', 'health visitor'],

  // Spelling
  ['colors', 'colours'],
  ['colored', 'coloured'],
  ['recolor', 'recolour'],
  ['color', 'colour'],
  ['gray', 'grey'],
  ['favorites', 'favourites'],
  ['favorited', 'favourited'],
  ['favorite', 'favourite'],
  ['customize', 'customise'],
  ['uncategorized', 'uncategorised'],
  ['unrecognized', 'unrecognised'],
  ['catalog', 'catalogue'],
  ['license', 'licence'],
  ['centimeters', 'centimetres'],
  ['milliliters', 'millilitres'],
  ['liters', 'litres'],
];

const OVERRIDES = {
  Trash: 'Bin',
  'Trash is empty': 'Bin is empty',
  'Move to Trash?': 'Move to Bin?',
  'Deleted photos move to Trash and auto-delete after 30 days.':
    'Deleted photos move to the Bin and auto-delete after 30 days.',
  'Parents Room': "Parents' Room",
  'Rice Cereal': 'Baby Rice',
  'Nursing Session': 'Breastfeeding Session',
  'Timers for naps, nursing, and pumping sessions':
    'Timers for naps, breastfeeding, and pumping sessions',
  'Pediatrician, grandma, sitter…': 'Health visitor, grandma, babysitter…',
  'The pediatrician, grandma, the sitter — the numbers you dig for at 2 am.':
    'The health visitor, grandma, the babysitter — the numbers you dig for at 2 am.',
  'Cheaper than one canister of formula.': 'Cheaper than one tin of formula.',
};

function matchCase(source, replacement) {
  if (source.length > 1 && source === source.toUpperCase()) return replacement.toUpperCase();
  const words = source.split(' ');
  // "Poopy Diapers" / "Bassinet" -> title case, "Poopy diapers" -> sentence case
  const isTitle = words.every((word) => /^[A-Z]/.test(word));
  const capitalise = (word) => word.charAt(0).toUpperCase() + word.slice(1);
  if (isTitle) return replacement.split(' ').map(capitalise).join(' ');
  return /^[A-Z]/.test(source) ? capitalise(replacement) : replacement;
}

const COMPILED_RULES = RULES.map(([from, to]) => [new RegExp(`\\b${from}\\b`, 'gi'), to]);

function toBritish(key, value) {
  if (Object.prototype.hasOwnProperty.call(OVERRIDES, key)) return OVERRIDES[key];
  // Leave {placeholders} untouched
  return value
    .split(/(\{[^}]*\})/)
    .map((part) =>
      part.startsWith('{')
        ? part
        : COMPILED_RULES.reduce(
            (text, [pattern, to]) => text.replace(pattern, (match) => matchCase(match, to)),
            part
          )
    )
    .join('');
}

function generate(source) {
  return Object.fromEntries(
    Object.entries(source).map(([key, value]) => [key, toBritish(key, value)])
  );
}

function main() {
  const source = JSON.parse(fs.readFileSync(SOURCE_FILE, 'utf8'));

  const stale = Object.keys(OVERRIDES).filter((key) => !(key in source));
  if (stale.length > 0) {
    console.warn('Overrides whose key is no longer in en.json:');
    for (const key of stale) console.warn(`  - "${key}"`);
  }

  const output = generate(source);
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(output, null, 2) + '\n', 'utf8');

  const changed = Object.keys(source).filter((key) => source[key] !== output[key]).length;
  console.log(`Wrote en-gb.json: ${Object.keys(output).length} keys, ${changed} differ from en.json.`);
}

if (require.main === module) main();

module.exports = { generate, OVERRIDES };
