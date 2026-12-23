import { Search, SlidersHorizontal } from 'lucide-react';
import { useRef, useState } from 'react';
import { AREAS, CATEGORIES, NO_FILTERS, SHORT_CATEGORIES, bedCount, countiesIn, inCounty, languagesIn, many, slug, type Filters } from './homes';
import type { Category, Home, SupportArea } from './types';

const GENDER_CHOICES = { F: 'A woman', M: 'A man', NB: 'A nonbinary person', T: 'A transgender person' };
const SORTS = { updated: 'Newest report', beds: 'Most open beds', city: 'City' };

export function FilterBar({ homes, category, filters, found, county, onCategory, onChange, onCounty, onReset }: {
  homes: Home[]; category: Category; filters: Filters; found: number; county: string;
  onCategory: (category: Category) => void; onChange: (filters: Filters) => void;
  onCounty: (county: string) => void; onReset: () => void;
}) {
  const [open, setOpen] = useState(false); // small screens only; wide screens always show every filter
  const toggle = useRef<HTMLButtonElement>(null);
  const set = (change: Partial<Filters>) => onChange({ ...filters, ...change });
  const close = () => { setOpen(false); toggle.current?.focus(); };

  const countyName = county === 'other' ? 'Other counties' : countiesIn(homes).find((name) => slug(name) === county);

  const active = [
    countyName && { label: countyName, clear: () => onCounty('') },
    filters.gender && { label: `Home for: ${GENDER_CHOICES[filters.gender].toLowerCase()}`, clear: () => set({ gender: '' }) },
    filters.area && { label: AREAS[filters.area], clear: () => set({ area: '' }) },
    filters.language && { label: filters.language, clear: () => set({ language: '' }) },
    filters.accessible && { label: 'Fully accessible', clear: () => set({ accessible: false }) },
    filters.sort !== NO_FILTERS.sort && { label: `Sort: ${SORTS[filters.sort].toLowerCase()}`, clear: () => set({ sort: NO_FILTERS.sort }) },
  ].filter((chip) => !!chip);
  // The badge counts what is set inside the panel.
  const inPanel = [county, filters.gender, filters.area, filters.language, filters.accessible].filter(Boolean).length;

  return (
    <form
      className={open ? 'filters open' : 'filters'} role="search"
      onSubmit={(event) => { event.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); }}
      onKeyDown={(event) => { if (event.key === 'Escape' && open) close(); }}
    >
      <div className="tabs" role="group" aria-label="Type of home">
        {(Object.keys(CATEGORIES) as Category[]).map((id) => (
          <button key={id} type="button" aria-pressed={id === category} onClick={() => onCategory(id)}>
            <span className="wide">{CATEGORIES[id]}</span><span className="narrow">{SHORT_CATEGORIES[id]}</span>
          </button>
        ))}
      </div>
      <label className="text"><span>City or home name</span>
        <Search aria-hidden="true" />
        <input type="search" placeholder="City or home name" enterKeyHint="search" value={filters.text} autoComplete="off" onChange={(event) => set({ text: event.target.value })} />
      </label>
      <button ref={toggle} type="button" className="more" aria-expanded={open} aria-controls="filter-panel" onClick={() => setOpen(!open)}>
        <SlidersHorizontal aria-hidden="true" />Filters{inPanel > 0 && <b>{inPanel}</b>}
      </button>
      <div className="panel" id="filter-panel">
        <label><span>County</span>
          <select value={county} onChange={(event) => onCounty(event.target.value)}>
            <option value="">All counties</option>
            {countiesIn(homes).map((name) => <option key={name} value={slug(name)}>{name} ({bedCount(inCounty(homes, slug(name), []))})</option>)}
            {county === 'other' && <option value="other">Other counties</option>}
          </select>
        </label>
        <label><span>Home for</span>
          <select value={filters.gender} onChange={(event) => set({ gender: event.target.value as Filters['gender'] })}>
            <option value="">Any adult</option>
            {Object.entries(GENDER_CHOICES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label><span>Experience with</span>
          <select value={filters.area} onChange={(event) => set({ area: event.target.value as Filters['area'] })}>
            <option value="">Any support need</option>
            {(Object.keys(AREAS) as SupportArea[]).map((area) => <option key={area} value={area}>{AREAS[area]}</option>)}
          </select>
        </label>
        <label><span>Language</span>
          <select value={filters.language} onChange={(event) => set({ language: event.target.value })}>
            <option value="">Any language</option>
            {languagesIn(homes).map((language) => <option key={language}>{language}</option>)}
          </select>
        </label>
        <label><span>Sort by</span>
          <select value={filters.sort} onChange={(event) => set({ sort: event.target.value as Filters['sort'] })}>
            {Object.entries(SORTS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="tick">
          <input type="checkbox" checked={filters.accessible} onChange={(event) => set({ accessible: event.target.checked })} />
          Fully accessible homes only
        </label>
        <button type="button" className="solid done" onClick={close}>Show {many(found, 'home', 'homes')}</button>
      </div>
      {(active.length > 0 || filters.text) && (
        <div className="active">
          {active.map(({ label, clear }) => (
            <button key={label} type="button" className="chip" aria-label={`Remove filter: ${label}`} onClick={clear}>{label}<span aria-hidden="true">×</span></button>
          ))}
          <button type="button" className="reset" onClick={onReset}>Reset filters</button>
        </div>
      )}
    </form>
  );
}
