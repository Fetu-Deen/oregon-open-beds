export const PAGE = 'https://www.oregon.gov/odhs/providers-partners/idd/Pages/residential-services-providers.aspx';
export const FILE = 'https://www.oregon.gov/odhs/providers-partners/idd/Documents/vacancy-report.xlsx';
export const COUNTY_OFFICES = 'https://www.oregon.gov/odhs/idd/Pages/cddp.aspx';

/** Scrolls to a section. The address after # is taken by the county links, so sections don't use it. */
export function goTo(id: string) {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById(id)?.scrollIntoView({ behavior: still ? 'auto' : 'smooth' });
}
