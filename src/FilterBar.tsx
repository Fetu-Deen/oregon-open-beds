import { useState } from 'react';
import { AREAS, type Filters } from './homes';
import type { SupportArea } from './types';

export function FilterBar({ filters, languages, onChange }: {
  filters: Filters; languages: string[]; onChange: (filters: Filters) => void;
}) {
  const [showAll, setShowAll] = useState(false); // phones only; wider screens always show every filter
  const set = (change: Partial<Filters>) => onChange({ ...filters, ...change });
  return (
    <form className={showAll ? 'filters all' : 'filters'} role="search" onSubmit={(event) => event.preventDefault()}>
      <label className="text">City or home name
        <input type="search" value={filters.text} autoComplete="off" onChange={(event) => set({ text: event.target.value })} />
      </label>
      <button type="button" className="more" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
        {showAll ? 'Fewer filters' : 'More filters'}
      </button>
      <label>Home for
        <select value={filters.gender} onChange={(event) => set({ gender: event.target.value as Filters['gender'] })}>
          <option value="">Any adult</option>
          <option value="F">A woman</option>
          <option value="M">A man</option>
          <option value="NB">A nonbinary person</option>
          <option value="T">A transgender person</option>
        </select>
      </label>
      <label>Experience with
        <select value={filters.area} onChange={(event) => set({ area: event.target.value as Filters['area'] })}>
          <option value="">Any support need</option>
          {(Object.keys(AREAS) as SupportArea[]).map((area) => <option key={area} value={area}>{AREAS[area]}</option>)}
        </select>
      </label>
      <label>Language
        <select value={filters.language} onChange={(event) => set({ language: event.target.value })}>
          <option value="">Any language</option>
          {languages.map((language) => <option key={language}>{language}</option>)}
        </select>
      </label>
      <label>Sort by
        <select value={filters.sort} onChange={(event) => set({ sort: event.target.value as Filters['sort'] })}>
          <option value="updated">Newest update</option>
          <option value="beds">Most open beds</option>
          <option value="city">City</option>
        </select>
      </label>
      <label className="tick">
        <input type="checkbox" checked={filters.accessible} onChange={(event) => set({ accessible: event.target.checked })} />
        Fully accessible homes only
      </label>
    </form>
  );
}
