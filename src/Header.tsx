import { CATEGORIES, SHORT_CATEGORIES, inCounty, mainCounties, oregonDate, openBeds, shortDate, slug } from './homes';
import type { Category, Dataset, Home } from './types';

/** "7+" means at least 7, because some homes didn't give a number. */
function plateText(homes: Home[]) {
  const { beds, silent, noneReported } = openBeds(homes);
  return noneReported ? 'Ask' : `${beds}${silent ? '+' : ''}`;
}

export function Header({ data, homes, category, county, onCategory, onCounty }: {
  data: Dataset | null; homes: Home[]; category: Category; county: string;
  onCategory: (category: Category) => void; onCounty: (county: string) => void;
}) {
  const main = mainCounties(homes);
  const plates = [
    { id: '', label: <>open beds in all counties</> },
    ...main.map((name) => ({ id: slug(name), label: <>{name}</> })),
    { id: 'other', label: <>Other<span className="wide"> counties</span></> },
  ];
  return (
    <header className="band">
      <div className="in">
        <div>
          <h1>Oregon homes with open beds</h1>
          <p className="about">Homes for adults with intellectual and developmental disabilities that report room.</p>
          {data && (
            <p className="dates">
              <span>State list: {shortDate(data.source.publishedOn)}</span>
              <span>Last synced: {oregonDate(data.syncedAt)}</span>
            </p>
          )}
        </div>
        <div>
          <div className="types" role="group" aria-label="Type of home">
            {(Object.keys(CATEGORIES) as Category[]).map((id) => (
              <button key={id} type="button" aria-pressed={id === category} onClick={() => onCategory(id)}>
                <span className="wide">{CATEGORIES[id]}</span><span className="narrow">{SHORT_CATEGORIES[id]}</span>
              </button>
            ))}
          </div>
          {homes.length > 0 && (
            <div className="plates" role="group" aria-label="County">
              {plates.map(({ id, label }) => (
                <button key={id} type="button" aria-pressed={id === county} onClick={() => onCounty(id)}>
                  <b>{plateText(inCounty(homes, id, main))}</b>{label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
