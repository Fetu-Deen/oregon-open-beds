import type { Category, Gender, Home, SupportArea } from './types';

export const CATEGORIES: Record<Category, string> = {
  'adult-24-hour': '24-hour group homes',
  'adult-foster-home': 'Adult foster homes',
  'supported-living': 'Supported living',
};

/** Short enough for all three to share one row on a phone. */
export const SHORT_CATEGORIES: Record<Category, string> = {
  'adult-24-hour': '24-hour homes',
  'adult-foster-home': 'Foster homes',
  'supported-living': 'Supported living',
};

export const AREAS: Record<SupportArea, string> = {
  behavior: 'Behavior',
  mentalHealth: 'Mental health',
  medical: 'Medical',
  memoryCare: 'Memory care',
  recovery: 'Substance use recovery',
};

export const GENDERS: Record<Gender, string> = { F: 'women', M: 'men', NB: 'nonbinary people', T: 'transgender people' };

export const ACCESS = { A0: 'More than two steps', A1: 'Two steps or fewer', A2: 'Fully accessible' };

export interface Filters {
  text: string;
  gender: Gender | '';
  language: string;
  area: SupportArea | '';
  accessible: boolean;
  sort: 'updated' | 'beds' | 'city';
}

export const NO_FILTERS: Filters = { text: '', gender: '', language: '', area: '', accessible: false, sort: 'updated' };

/** Homes of one type that have room, or didn't say. Types are never mixed. */
export const withRoom = (homes: Home[], category: Category) =>
  homes.filter((home) => home.category === category && home.availableBeds !== 0);

/** Adds up the beds that were reported. `silent` is how many homes didn't give a number. */
export function openBeds(homes: Home[]) {
  const silent = homes.filter((home) => home.availableBeds === null).length;
  const beds = homes.reduce((sum, home) => sum + (home.availableBeds ?? 0), 0);
  return { beds, silent, noneReported: homes.length > 0 && silent === homes.length };
}

/** "7+" means at least 7, because some homes didn't give a number. */
export function bedCount(homes: Home[]) {
  const { beds, silent, noneReported } = openBeds(homes);
  return noneReported ? 'Ask' : `${beds}${silent ? '+' : ''}`;
}

export const bedsText = (home: Home) =>
  home.availableBeds === null ? 'Ask how many beds' : many(home.availableBeds, 'open bed', 'open beds');

/** The line above the results. */
export function countText(homes: Home[]) {
  if (homes.length === 0) return { main: 'No homes match.' };
  const { beds, silent, noneReported } = openBeds(homes);
  if (noneReported) return { main: `${many(homes.length, 'home', 'homes')}.`, note: homes.length === 1 ? 'It didn’t say how many beds are open.' : 'None said how many beds are open.' };
  return {
    main: `${silent ? 'At least ' : ''}${many(beds, 'open bed', 'open beds')} in ${many(homes.length, 'home', 'homes')}.`,
    note: silent ? `${many(silent, 'home didn’t', 'homes didn’t')} say how many.` : undefined,
  };
}

/** The provider's own words, even for a language we don't have a filter for. Some homes write "none" to mean blank. */
export const languagesText = (home: Home) =>
  /^(none|n\/?a|not indicated)?$/i.test(home.languagesReported ?? '') ? null : home.languagesReported;

export const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

/** The county in a link: #washington, #Hood%20River and #hood-river all work. */
export function countyFromHash(hash: string) {
  try {
    return slug(decodeURIComponent(hash.slice(1)));
  } catch {
    return ''; // a stray % that isn't a code
  }
}

/** The three counties with the most open beds get their own button, biggest number first. The rest share one. */
export function mainCounties(homes: Home[]): string[] {
  const counties = countiesIn(homes).map((name) => {
    const here = inCounty(homes, slug(name), []);
    return { name, beds: openBeds(here).beds, homes: here.length };
  });
  return counties.sort((a, b) => b.beds - a.beds || b.homes - a.homes).slice(0, 3).map(({ name }) => name);
}

/** Each main county keeps one color everywhere. The rest share the fourth. */
export const tone = (county: string | null, main: string[]) => {
  const place = main.indexOf(county ?? '');
  return place < 0 ? 3 : place;
};

export const countiesIn = (homes: Home[]) =>
  [...new Set(homes.flatMap((home) => home.county ?? []))].sort();

export const inCounty = (homes: Home[], county: string, main: string[]) =>
  homes.filter((home) => !county || (county === 'other' ? !main.includes(home.county ?? '') : slug(home.county ?? '') === county));

export const languagesIn = (homes: Home[]) => [...new Set(homes.flatMap((home) => home.languages ?? []))].sort();

/**
 * Leaves only letters, numbers and single spaces, so "Faith LLC" finds "Faith, LLC", "H&M" finds "H & M",
 * and the curly ’ that iPhones type finds a straight '.
 */
const plain = (text: string) =>
  text.normalize('NFD').replace(/\p{M}|['’‘`]|\s*&\s*/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function search(homes: Home[], filters: Filters): Home[] {
  const words = plain(filters.text).split(' ');
  const matches = (home: Home) => {
    const text = plain(`${home.providerName}, ${home.city ?? ''}, ${home.county ? `${home.county} County` : ''}`);
    return words.every((word) => text.includes(word));
  };
  const found = homes.filter((home) =>
    matches(home) &&
    (!filters.gender || home.gendersSupported?.includes(filters.gender)) &&
    (!filters.language || home.languages?.includes(filters.language)) &&
    (!filters.area || (home.supportRatings[filters.area] ?? 0) >= 1) &&
    (!filters.accessible || home.accessibility === 'A2'));
  const order: Record<Filters['sort'], (a: Home, b: Home) => number> = {
    updated: (a, b) => (b.updatedOn ?? '').localeCompare(a.updatedOn ?? ''),
    beds: (a, b) => (b.availableBeds ?? -1) - (a.availableBeds ?? -1),
    city: (a, b) => (a.city ?? 'zz').localeCompare(b.city ?? 'zz'),
  };
  return found.sort((a, b) => order[filters.sort](a, b) || a.providerName.localeCompare(b.providerName));
}

/** "2026-12-11" is a calendar day, so read it as noon to stay on that day in every time zone. */
const toDate = (day: string) => new Date(`${day}T12:00:00`);

/** The sync time is a moment, so show the day it was in Oregon. */
export const oregonDate = (moment: string) =>
  new Date(moment).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/Los_Angeles' });

export const shortDate = (day: string) =>
  toDate(day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

/** The day the home last reported. "Updated" could be mistaken for the date of the state's list or of our last sync. */
export const reportedText = (home: Home) => (home.updatedOn ? `Reported ${shortDate(home.updatedOn)}` : 'No report date');

export const daysSince = (day: string) => Math.floor((Date.now() - toDate(day).getTime()) / 86_400_000);

export const many = (count: number, one: string, more: string) => `${count.toLocaleString('en-US')} ${count === 1 ? one : more}`;
