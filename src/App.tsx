import { useEffect, useMemo, useState } from 'react';
import { FilterBar } from './FilterBar';
import { Footer } from './Footer';
import { Guide } from './Guide';
import { Hero } from './Hero';
import { HomeCard } from './HomeCard';
import { HomeDialog } from './HomeDialog';
import { NO_FILTERS, daysSince, inCounty, mainCounties, many, openBeds, search, slug, withRoom, type Filters } from './homes';
import { Nav } from './Nav';
import { Types } from './Types';
import type { Category, Dataset, Home } from './types';
import { useDataset } from './useDataset';

const LATE_AFTER_DAYS = 30; // the state normally posts a new list about every two weeks
const PAGE_SIZE = 20;

const countyFromLink = () => window.location.hash.slice(1).toLowerCase();

export function App() {
  const [load, tryAgain] = useDataset();
  const [category, setCategory] = useState<Category>('adult-24-hour');
  const [county, setCounty] = useState(countyFromLink);
  const [filters, setFilters] = useState(NO_FILTERS);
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
  // Each type has its own languages and homes, so the filters start over.
  const pickCategory = (next: Category) => {
    if (next === category) return;
    setCategory(next);
    setFilters(NO_FILTERS);
  };

  return (
    <>
      <Nav />
      <Hero
        data={data} homes={homes} category={category} county={known} text={filters.text}
        onText={(text) => setFilters({ ...filters, text })} onCounty={pickCounty}
      />
      <main>
        <Types all={data?.homes ?? []} category={category} onCategory={pickCategory} />
        <section className="results band" id="homes">
          <div className="in">
            <p className="eyebrow">Open beds</p>
            <h2>Homes with room</h2>
            {load.status === 'loading' && <p className="message" role="status">Loading the list…</p>}
            {load.status === 'error' && (
              <div className="message" role="alert">
                <p>The list didn’t load. Check your connection and try again, or use the state’s own list linked below.</p>
                <button type="button" className="solid" onClick={tryAgain}>Try again</button>
              </div>
            )}
            {data && (
              <Results
                data={data} homes={homes} category={category} county={known} filters={filters}
                onCategory={pickCategory} onCounty={pickCounty} onFilters={setFilters}
              />
            )}
          </div>
        </section>
        <Guide />
      </main>
      <Footer />
    </>
  );
}

function Results({ data, homes, category, county, filters, onCategory, onCounty, onFilters }: {
  data: Dataset; homes: Home[]; category: Category; county: string; filters: Filters;
  onCategory: (category: Category) => void; onCounty: (county: string) => void; onFilters: (filters: Filters) => void;
}) {
  const main = useMemo(() => mainCounties(homes), [homes]);
  const found = useMemo(() => search(inCounty(homes, county, main), filters), [homes, county, main, filters]);
  const [shown, setShown] = useState(PAGE_SIZE);
  const [opened, setOpened] = useState<Home | null>(null);
  useEffect(() => setShown(PAGE_SIZE), [found]);

  const { beds, silent } = openBeds(found);
  const age = daysSince(data.source.publishedOn);
  const left = found.length - shown;
  const reset = () => { onFilters(NO_FILTERS); onCounty(''); };

  return (
    <>
      <p className="notice">
        <strong>Confirm before you plan.</strong> Homes report openings themselves, and the state doesn’t check them.
        {age > LATE_AFTER_DAYS && ` This list is also ${age} days old. The state usually posts a new one about every two weeks.`}
      </p>
      <FilterBar
        homes={homes} category={category} filters={filters} found={found.length} county={county}
        onCategory={onCategory} onChange={onFilters} onCounty={onCounty} onReset={reset}
      />
      {homes.length === 0 ? (
        <p className="message">No homes of this type are on the state’s list right now. Try another type.</p>
      ) : (
        <p className="count" aria-live="polite">
          {silent > 0 && 'At least '}{many(beds, 'open bed', 'open beds')} in {many(found.length, 'home', 'homes')}.
          {silent > 0 && <span> {many(silent, 'home didn’t', 'homes didn’t')} say how many.</span>}
        </p>
      )}
      {found.length > 0 && (
        <ul className="cards">
          {found.slice(0, shown).map((home) => (
            <HomeCard key={home.id} home={home} main={main} isNew={home.firstListedOn === data.source.publishedOn} onOpen={() => setOpened(home)} />
          ))}
        </ul>
      )}
      {left > 0 && (
        <button type="button" className="outline show-more" onClick={() => setShown(shown + PAGE_SIZE)}>
          Show {Math.min(left, PAGE_SIZE)} more <span>of {left} left</span>
        </button>
      )}
      {homes.length > 0 && found.length === 0 && (
        <div className="message">
          <p>No homes match. Try another county, or clear your search.</p>
          <button type="button" className="solid" onClick={reset}>Clear search</button>
        </div>
      )}
      {opened && <HomeDialog home={opened} main={main} onClose={() => setOpened(null)} />}
    </>
  );
}
