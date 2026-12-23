import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { FilterBar } from './FilterBar';
import { Footer } from './Footer';
import { Guide } from './Guide';
import { Hero } from './Hero';
import { HomeCard } from './HomeCard';
import { HomeDialog } from './HomeDialog';
import { NO_FILTERS, countText, countyFromHash, daysSince, inCounty, languagesIn, mainCounties, search, withRoom, type Filters } from './homes';
import { Nav } from './Nav';
import { Types } from './Types';
import type { Category, Dataset, Home } from './types';
import { useDataset } from './useDataset';

const LATE_AFTER_DAYS = 30; // the state normally posts a new list about every two weeks
const PAGE_SIZE = 20;

const countyFromLink = () => countyFromHash(window.location.hash);
const hasCounty = (homes: Home[], county: string) => inCounty(homes, county, mainCounties(homes)).length > 0;

export function App() {
  const [load, tryAgain] = useDataset();
  const [category, setCategory] = useState<Category>('adult-24-hour');
  const [county, setCounty] = useState(countyFromLink);
  const [filters, setFilters] = useState(NO_FILTERS);
  const data = load.status === 'ready' ? load.data : null;
  const homes = useMemo(() => (data ? withRoom(data.homes, category) : []), [data, category]);
  // Ignore a county that isn't in this list, such as a mistyped link.
  const known = county && hasCounty(homes, county) ? county : '';

  useEffect(() => {
    const follow = () => setCounty(countyFromLink());
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);

  const pickCounty = (next: string) => {
    setCounty(next);
    window.history.replaceState(null, '', next ? `#${next}` : window.location.pathname + window.location.search);
  };
  const reset = () => { setFilters(NO_FILTERS); pickCounty(''); };
  // Keeps the search and filters, except a county or language that the new type doesn't have.
  const switchCategory = (next: Category) => {
    const list = data ? withRoom(data.homes, next) : [];
    setCategory(next);
    if (!languagesIn(list).includes(filters.language)) setFilters({ ...filters, language: '' });
    if (county && !hasCounty(list, county)) pickCounty('');
  };

  return (
    <>
      <Nav />
      <Hero
        data={data} loading={load.status === 'loading'} homes={homes} category={category} county={known} text={filters.text}
        onText={(text) => setFilters({ ...filters, text })} onCounty={pickCounty} onAll={reset}
      />
      <main>
        <Types all={data?.homes ?? []} category={category} onCategory={(next) => { setCategory(next); reset(); }} />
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
                onCategory={switchCategory} onCounty={pickCounty} onFilters={setFilters} onReset={reset}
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

function Results({ data, homes, category, county, filters, onCategory, onCounty, onFilters, onReset }: {
  data: Dataset; homes: Home[]; category: Category; county: string; filters: Filters;
  onCategory: (category: Category) => void; onCounty: (county: string) => void;
  onFilters: (filters: Filters) => void; onReset: () => void;
}) {
  const main = useMemo(() => mainCounties(homes), [homes]);
  const found = useMemo(() => search(inCounty(homes, county, main), filters), [homes, county, main, filters]);
  const [shown, setShown] = useState(PAGE_SIZE);
  const [opened, setOpened] = useState<Home | null>(null);
  useEffect(() => setShown(PAGE_SIZE), [found]);
  const cards = useRef<HTMLUListElement>(null);

  const showMore = (event: MouseEvent) => {
    setShown(shown + PAGE_SIZE);
    // A click with no pointer is the keyboard. Go to the first new home, because this button moves or disappears.
    if (event.detail === 0) requestAnimationFrame(() => cards.current?.children[shown]?.querySelector('button')?.focus());
  };

  const count = countText(found);
  const age = daysSince(data.source.publishedOn);
  const left = found.length - shown;

  return (
    <>
      <p className="notice">
        <strong>Confirm before you plan.</strong> Homes report openings themselves, and the state doesn’t check them.
        {age > LATE_AFTER_DAYS && ` This list is also ${age} days old. The state usually posts a new one about every two weeks.`}
      </p>
      <FilterBar
        homes={homes} category={category} filters={filters} found={found.length} county={county}
        onCategory={onCategory} onChange={onFilters} onCounty={onCounty} onReset={onReset}
      />
      {homes.length === 0 ? (
        <p className="message">No homes of this type are on the state’s list right now. Try another type.</p>
      ) : (
        <p className="count" aria-live="polite">
          {count.main}{count.note && <span> {count.note}</span>}
        </p>
      )}
      {found.length > 0 && (
        <ul className="cards" ref={cards}>
          {found.slice(0, shown).map((home) => (
            <HomeCard key={home.id} home={home} main={main} isNew={home.firstListedOn === data.source.publishedOn} onOpen={() => setOpened(home)} />
          ))}
        </ul>
      )}
      {left > 0 && (
        <button type="button" className="outline show-more" onClick={showMore}>
          Show {Math.min(left, PAGE_SIZE)} more <span>of {left} left</span>
        </button>
      )}
      {homes.length > 0 && found.length === 0 && (
        <div className="message">
          <p>Try another city, county or type of home, or start over.</p>
          <button type="button" className="solid" onClick={onReset}>Clear search and filters</button>
        </div>
      )}
      {opened && <HomeDialog home={opened} main={main} onClose={() => setOpened(null)} />}
    </>
  );
}
