import { ArrowRight, CalendarDays, ChevronRight, Search } from 'lucide-react';
import { CATEGORIES, bedCount, inCounty, mainCounties, many, openBeds, oregonDate, shortDate, slug, tone } from './homes';
import { goTo } from './links';
import type { Category, Dataset, Home } from './types';

/** Some homes on the list leave their open beds blank, so only say "with room" when every one gave a number. */
const homesText = (homes: Home[]) =>
  `${many(homes.length, 'home', 'homes')} ${openBeds(homes).silent > 0 ? 'on the list' : 'with room'}`;

/** While the list loads, hidden text of about the same size holds its place, so nothing jumps. */
export function Hero({ data, loading, homes, category, county, text, onText, onCounty, onAll }: {
  data: Dataset | null; loading: boolean; homes: Home[]; category: Category; county: string; text: string;
  onText: (text: string) => void; onCounty: (county: string) => void; onAll: () => void;
}) {
  const main = mainCounties(homes);
  const rows = [
    ...main.map((name) => ({ id: slug(name), label: `${name} County`, tone: tone(name, main) })),
    { id: 'other', label: 'Other counties', tone: 3 },
  ].map((row) => ({ ...row, homes: inCounty(homes, row.id, main) })).filter((row) => row.homes.length > 0);
  const pick = (id: string) => { onCounty(id); goTo('homes'); };

  return (
    <header className="hero band" id="top">
      <div className="in">
        <div className="pitch">
          <p className="eyebrow">From the state’s public list</p>
          <h1>Oregon homes with <em>open beds.</em></h1>
          <p className="about">Homes for adults with intellectual and developmental disabilities that report room.</p>
          <div className="actions">
            <button type="button" className="solid light" onClick={() => { onAll(); goTo('homes'); }}>See all homes<ArrowRight aria-hidden="true" /></button>
            <button type="button" className="outline" onClick={() => goTo('how')}>How it works</button>
          </div>
          {(data || loading) && (
            <p className={data ? 'dates' : 'dates wait'}>
              <CalendarDays aria-hidden="true" />
              <span>State list: {data ? shortDate(data.source.publishedOn) : 'Jan 11, 1111'}</span>
              <span>Last synced: {data ? oregonDate(data.syncedAt) : 'Jan 11, 1111'}</span>
            </p>
          )}
        </div>
        <div className="board">
          <p className="total" aria-live="polite">
            <b className={loading ? 'wait' : undefined}>{loading ? '000' : homes.length > 0 ? bedCount(homes) : '–'}</b>
            <span>open beds<small>{CATEGORIES[category]}, all counties</small></span>
          </p>
          <form role="search" aria-label="Quick search" onSubmit={(event) => {
            event.preventDefault();
            (document.activeElement as HTMLElement | null)?.blur();
            goTo('homes');
          }}>
            <Search aria-hidden="true" />
            <input type="search" aria-label="City or home name" placeholder="City or home name" enterKeyHint="search" autoComplete="off" value={text} onChange={(event) => onText(event.target.value)} />
            <button type="submit" className="solid" aria-label="Search"><Search aria-hidden="true" /><span>Search</span></button>
          </form>
          <ul>
            {loading && [0, 1, 2, 3].map((row) => (
              <li key={row} aria-hidden="true">
                <div><b className={`tile tone-${row}`} /><span className="wait">County<small>000 homes</small></span></div>
              </li>
            ))}
            {rows.map((row) => (
              <li key={row.id}>
                <button type="button" aria-pressed={row.id === county} onClick={() => pick(row.id)}>
                  <b className={`tile tone-${row.tone}`}>{bedCount(row.homes)}</b>
                  <span>{row.label}<small>{homesText(row.homes)}</small></span>
                  <ChevronRight aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </header>
  );
}
