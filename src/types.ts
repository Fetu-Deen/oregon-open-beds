export type Category = 'adult-24-hour' | 'adult-foster-home' | 'supported-living';
export type SupportArea = 'behavior' | 'mentalHealth' | 'medical' | 'memoryCare' | 'recovery';
export type Gender = 'F' | 'M' | 'NB' | 'T';

/** One home, as written by pipeline/extract.py. null means the state's file didn't say. */
export interface Home {
  id: string;
  providerName: string;
  category: Category;
  county: string | null;
  city: string | null;
  availableBeds: number | null;
  licensedBeds: number | null;
  currentResidents: number | null;
  supportRatings: Record<SupportArea, 0 | 1 | 2 | null>;
  languages: string[] | null;
  languagesReported: string | null;
  gendersSupported: Gender[] | null;
  accessibility: 'A0' | 'A1' | 'A2' | null;
  nurseOnStaff: boolean | null;
  updatedOn: string | null;
  firstListedOn: string | null;
}

export interface Dataset {
  schemaVersion: number;
  source: { name: string; pageUrl: string; fileUrl: string; publishedOn: string };
  syncedAt: string;
  homes: Home[];
}
