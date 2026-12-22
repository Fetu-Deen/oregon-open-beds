import { AREAS, GENDERS, many, shortDate } from './homes';
import type { Home, SupportArea } from './types';

// What the state's rating codes mean, from the "Code Descriptions" sheet.
const YEARS = ['Under 2 years', '2 or more years', '4 or more years'];
const ACCESS = { A0: 'More than two steps', A1: 'Two steps or fewer', A2: 'Fully accessible' };
const NOT_REPORTED = 'Not reported';

const list = new Intl.ListFormat('en-US');

export function HomeRow({ home, isNew }: { home: Home; isNew: boolean }) {
  const { availableBeds: beds, gendersSupported: genders } = home;
  const place = [home.city, home.county && `${home.county} County`].filter(Boolean).join(', ');
  return (
    <li>
      <p className="number">{beds === null ? <><b className="ask">Ask</b>no count</> : <><b>{beds}</b>open</>}</p>
      <div className="home">
        <h2>{home.providerName}{isNew && <mark>New</mark>}</h2>
        <p className="place">{place || NOT_REPORTED}</p>
        <p className="updated">{home.updatedOn ? `Updated ${shortDate(home.updatedOn)}` : 'No update date'}</p>
        <details>
          <summary>Details</summary>
          <dl>
            {(Object.keys(AREAS) as SupportArea[]).map((area) => (
              <Fact key={area} label={`${AREAS[area]} experience`} value={YEARS[home.supportRatings[area] ?? -1]} />
            ))}
            <Fact label="Licensed for" value={home.licensedBeds === null ? undefined : many(home.licensedBeds, 'bed', 'beds')} />
            <Fact label="Home for" value={genders ? capital(list.format(genders.map((gender) => GENDERS[gender]))) : undefined} />
            <Fact label="Languages" value={home.languages ? home.languagesReported ?? undefined : undefined} />
            <Fact label="Access" value={home.accessibility ? ACCESS[home.accessibility] : undefined} />
            <Fact label="Nurse on staff" value={home.nurseOnStaff === null ? undefined : home.nurseOnStaff ? 'Yes' : 'No'} />
          </dl>
        </details>
      </div>
    </li>
  );
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function Fact({ label, value }: { label: string; value: string | undefined }) {
  return <div><dt>{label}</dt><dd className={value ? undefined : 'missing'}>{value ?? NOT_REPORTED}</dd></div>;
}
