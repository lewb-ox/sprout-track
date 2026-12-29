import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { SUGGESTED_CONTACT_ROLES } from '@/src/constants/contactRoles';

const DIR = path.join(__dirname, '../src/localization/translations');
const files = fs.readdirSync(DIR).filter((file) => file.endsWith('.json'));
const read = (file: string): Record<string, string> =>
  JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8'));

describe('suggested contact roles', () => {
  it.each(files)('%s has a distinct name for every role', (file) => {
    const names = SUGGESTED_CONTACT_ROLES.map((role) => read(file)[role]);
    expect(names.every((name) => name?.trim())).toBe(true);
    expect(new Set(names).size).toBe(names.length);
  });

  it('offers Paediatrician and Health visitor separately in UK English', () => {
    const names = SUGGESTED_CONTACT_ROLES.map((role) => read('en-gb.json')[role]);
    expect(names).toEqual(['Paediatrician', 'Health visitor', 'Nursery nurse', 'Perinatal nurse']);
  });
});
