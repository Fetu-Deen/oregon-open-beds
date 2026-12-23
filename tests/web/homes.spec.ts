import { expect, test } from '@playwright/test';
import {
  NO_FILTERS, bedCount, countText, countyFromHash, inCounty, languagesText, mainCounties, openBeds, oregonDate, reportedText, search, withRoom,
} from '../../src/homes';
import type { Filters } from '../../src/homes';
import { HOMES, home } from './sample';

const group = withRoom(HOMES, 'adult-24-hour');
const names = (filters: Partial<Filters>, homes = group) => search(homes, { ...NO_FILTERS, ...filters }).map((found) => found.providerName);

test.describe('totals', () => {
  test('types are never mixed, and full homes are left out', () => {
    expect(group).toHaveLength(5);
    expect(bedCount(group)).toBe('11');
    expect(bedCount(withRoom(HOMES, 'adult-foster-home'))).toBe('7');
  });

  test('a home that did not say is counted as unknown, not as zero', () => {
    const living = withRoom(HOMES, 'supported-living');
    expect(openBeds(living)).toEqual({ beds: 7, silent: 1, noneReported: false });
    expect(bedCount(living)).toBe('7+');
    expect(bedCount(living.filter((one) => one.availableBeds === null))).toBe('Ask');
  });

  test('the counties add up to the total', () => {
    const main = mainCounties(group);
    const parts = [...main.map((name) => name.toLowerCase()), 'other'].map((county) => openBeds(inCounty(group, county, main)).beds);
    expect(parts.reduce((sum, beds) => sum + beds, 0)).toBe(11);
  });

  test('main counties go from the most open beds to the fewest', () => {
    expect(mainCounties(group)).toEqual(['Multnomah', 'Clackamas', 'Washington']);
  });

  test('the count line fits every case', () => {
    const silent = home({ availableBeds: null });
    expect(countText(group).main).toBe('11 open beds in 5 homes.');
    expect(countText([home()]).main).toBe('1 open bed in 1 home.');
    expect(countText([home(), silent])).toEqual({ main: 'At least 1 open bed in 2 homes.', note: '1 home didn’t say how many.' });
    expect(countText([silent, silent])).toEqual({ main: '2 homes.', note: 'None said how many beds are open.' });
    expect(countText([])).toEqual({ main: 'No homes match.' });
  });
});

test.describe('search', () => {
  for (const [typed, found] of [
    ['faith', 'Faith, LLC - Oak'], ['FAITH LLC', 'Faith, LLC - Oak'], ['portland faith', 'Faith, LLC - Oak'], ['fai', 'Faith, LLC - Oak'],
    ["abel's", "Abel's Home"], ['Abel’s', "Abel's Home"], ['H&M', 'H & M Care'], ['h & m', 'H & M Care'],
    ['  Beaverton ', 'H & M Care'], ['Washington County', 'H & M Care'],
  ] as const) {
    test(`"${typed}" finds ${found}`, () => expect(names({ text: typed })).toEqual([found]));
  }

  test('an empty search shows everything, and nonsense shows nothing', () => {
    expect(names({ text: '   ' })).toHaveLength(5);
    expect(names({ text: ',' })).toHaveLength(5);
    expect(names({ text: 'zzz' })).toEqual([]);
  });
});

test.describe('filters and sorting', () => {
  test('each filter works alone', () => {
    expect(names({ gender: 'F' })).not.toContain("Abel's Home");
    expect(names({ language: 'Amharic' })).toEqual(['Faith, LLC - Oak']);
    expect(names({ accessible: true })).toEqual(['Faith, LLC - Oak']);
    expect(names({ area: 'mentalHealth' })).toHaveLength(5);
    expect(names({ area: 'medical' })).toEqual([]); // under two years doesn't count as experience
    expect(names({ area: 'memoryCare' })).toEqual([]); // not reported doesn't count either
  });

  test('together, a home must pass every filter', () => {
    const all = { gender: 'F', language: 'English', area: 'behavior', accessible: true, text: 'portland' } as const;
    expect(names(all)).toEqual(['Faith, LLC - Oak']);
    expect(names({ ...all, text: 'gresham' })).toEqual([]);
  });

  test('sorting reorders without losing or repeating a home', () => {
    const everyone = [...group].map((one) => one.providerName).sort();
    for (const sort of ['updated', 'beds', 'city'] as const) expect(names({ sort }).sort()).toEqual(everyone);
    expect(names({ sort: 'updated' })[0]).toBe('Faith, LLC - Oak');
    expect(names({ sort: 'beds' }).slice(0, 2)).toEqual(['Clackamas One', 'Faith, LLC - Oak']);
    expect(names({ sort: 'city' }).at(-1)).toBe('Clackamas One'); // no city goes last
  });

  test('missing information never matches a filter or breaks a sort', () => {
    const blank = home({ providerName: 'Blank', county: null, city: null, languages: null, languagesReported: null, gendersSupported: null, accessibility: null, updatedOn: null, availableBeds: null });
    expect(names({ gender: 'F' }, [blank])).toEqual([]);
    expect(names({ language: 'English' }, [blank])).toEqual([]);
    for (const sort of ['updated', 'beds', 'city'] as const) expect(names({ sort }, [blank, home()]).at(-1)).toBe('Blank');
    expect(names({ text: 'null' }, [blank])).toEqual([]);
  });
});

test('links to a county work however the name is written', () => {
  for (const hash of ['#hood-river', '#Hood%20River', '#Hood River', '#HOOD-RIVER']) expect(countyFromHash(hash)).toBe('hood-river');
  expect(countyFromHash('')).toBe('');
  expect(countyFromHash('#%')).toBe('');
});

test('reported details are shown as written, and blanks stay blank', () => {
  expect(languagesText(home({ languages: null, languagesReported: 'Romanian' }))).toBe('Romanian');
  for (const blank of [null, 'none', 'None', 'N/A']) expect(languagesText(home({ languages: null, languagesReported: blank }))).toBeNull();
  expect(reportedText(home())).toBe('Reported Dec 1, 2026');
  expect(reportedText(home({ updatedOn: null }))).toBe('No report date');
  expect(oregonDate('2026-12-22T05:44:19Z')).toBe('Dec 21, 2026');
});
