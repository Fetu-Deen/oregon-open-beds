import { useEffect, useMemo, useState } from 'react';
import { FilterBar } from './FilterBar';
import { Footer } from './Footer';
import { Header } from './Header';
import { HomeRow } from './HomeRow';
import { NO_FILTERS, daysSince, inCounty, languagesIn, mainCounties, many, openBeds, search, slug, withRoom } from './homes';
import type { Category, Dataset } from './types';
import { useDataset } from './useDataset';

const LATE_AFTER_DAYS = 30; // the state normally posts a new list about every two weeks

const countyFromLink = () => window.location.hash.slice(1).toLowerCase();

export function App() {
  const [load, tryAgain] = useDataset();
  const [category, setCategory] = useState<Category>('adult-24-hour');
  const [county, setCounty] = useState(countyFromLink);
  const data = load.status === 'ready' ? load.data : null;
  const homes = useMemo(() => (data ? withRoom(data.homes, category) : []), [data, category]);
  // Ignore a county that isn't in this list, such as a mistyped link.
  const known = county === 'other' || homes.some((home) => slug(home.county ?? '') === county) ? county : '';

  useEffect(() => {
    const follow = () => setCounty(countyFromLink());
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);

  const pickCounty = (next: string) => {
    setCounty(next);
    window.history.replaceState(null, '', next ? `#${next}` : window.location.pathname + window.location.search);
  };

  return (
    <>
      <Header data={data} homes={homes} category={category} county={known} onCategory={setCategory} onCounty={pickCounty} />
      <main className="band">
        <div className="in">
          {load.status === 'loading' && <p className="message" role="status">Loading the list…</p>}
          {load.status === 'error' && (
            <div className="message" role="alert">
              <p>The list didn’t load. Check your connection and try again, or use the state’s own list linked below.</p>
              <button type="button" className="solid" onClick={tryAgain}>Try again</button>
            </div>
          )}
          {data && <Results key={category} data={data} homes={homes} county={known} onClearCounty={() => pickCounty('')} />}
        </div>
      </main>
      <Footer />
    </>
  );
}

function Results({ data, homes, county, onClearCounty }: {
  data: Dataset; homes: ReturnType<typeof withRoom>; county: string; onClearCounty: () => void;
}) {
  const [filters, setFilters] = useState(NO_FILTERS);
  const found = useMemo(() => search(inCounty(homes, county, mainCounties(homes)), filters), [homes, county, filters]);
  const { beds, silent } = openBeds(found);
  const age = daysSince(data.source.publishedOn);
  const countyName = county === 'other' ? 'Other counties' : homes.find((home) => slug(home.county ?? '') === county)?.county;
  const reset = () => { setFilters(NO_FILTERS); onClearCounty(); };

  if (homes.length === 0) {
    return <p className="message">No homes of this type are on the state’s list right now. Try another type.</p>;
  }
  return (
    <>
      <p className="notice">
        <strong>Confirm before you plan.</strong> Homes report openings themselves, and the state doesn’t check them.
        {age > LATE_AFTER_DAYS && ` This list is also ${age} days old. The state usually posts a new one about every two weeks.`}
      </p>
      <FilterBar
        filters={filters} languages={languagesIn(homes)} found={found.length} county={county ? countyName ?? '' : ''}
        onChange={setFilters} onClearCounty={onClearCounty} onReset={reset}
      />
      <p className="count" aria-live="polite">
        {silent > 0 && 'At least '}{many(beds, 'open bed', 'open beds')} in {many(found.length, 'home', 'homes')}.
        {silent > 0 && <span> {many(silent, 'home didn’t', 'homes didn’t')} say how many.</span>}
      </p>
      {found.length > 0 ? (
        <ul className="homes">
          {found.map((home) => <HomeRow key={home.id} home={home} isNew={home.firstListedOn === data.source.publishedOn} />)}
        </ul>
      ) : (
        <div className="message">
          <p>No homes match. Try another county, or clear your search.</p>
          <button type="button" className="solid" onClick={reset}>Clear search</button>
        </div>
      )}
    </>
  );
}
