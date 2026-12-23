import type { Dataset, Home } from '../../src/types';

/** A made-up home. Tests change only the fields they care about. */
export const home = (change: Partial<Home> = {}): Home => ({
  id: change.providerName ?? 'example', providerName: 'Example Home', category: 'adult-24-hour', county: 'Multnomah', city: 'Portland',
  availableBeds: 1, licensedBeds: 3, currentResidents: null,
  supportRatings: { behavior: 2, mentalHealth: 1, medical: 0, memoryCare: null, recovery: 0 },
  languages: ['English'], languagesReported: 'English', gendersSupported: ['F', 'M'], accessibility: 'A1', nurseOnStaff: false,
  updatedOn: '2026-12-01', firstListedOn: null, ...change,
});

export const HOMES: Home[] = [
  home({ providerName: 'Faith, LLC - Oak', availableBeds: 3, languages: ['English', 'Amharic'], languagesReported: 'English, Amharic', accessibility: 'A2', updatedOn: '2026-12-09' }),
  home({ providerName: "Abel's Home", city: 'Gresham', gendersSupported: ['M'], updatedOn: '2026-07-01' }),
  home({ providerName: 'H & M Care', county: 'Washington', city: 'Beaverton', availableBeds: 2 }),
  home({ providerName: 'River House', county: 'Hood River', city: 'Hood River', firstListedOn: '2026-12-11' }),
  home({ providerName: 'Clackamas One', county: 'Clackamas', city: null, availableBeds: 4 }),
  home({ providerName: 'Full House', availableBeds: 0 }),
  home({ providerName: 'Foster Oak', category: 'adult-foster-home', city: 'Gresham', availableBeds: 5, nurseOnStaff: true }),
  home({ providerName: 'Foster Elm', category: 'adult-foster-home', county: 'Washington', city: 'Beaverton', availableBeds: 2 }),
  home({ providerName: 'Quiet Living', category: 'supported-living', county: 'Clackamas', city: null, availableBeds: null, licensedBeds: null }),
  home({ providerName: 'Open Living', category: 'supported-living', availableBeds: 7, languages: null, languagesReported: 'Romanian', accessibility: null, nurseOnStaff: null, gendersSupported: null, updatedOn: null }),
];

export const DATASET: Dataset = {
  schemaVersion: 1,
  source: { name: 'Sample', pageUrl: '', fileUrl: '', publishedOn: '2026-12-11' },
  syncedAt: '2026-12-22T05:44:19Z', // still December 21 in Oregon
  homes: HOMES,
};
