import { ArrowUpRight, Clock, MapPin, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { ACCESS, AREAS, GENDERS, bedsText, languagesText, many, reportedText, tone } from './homes';
import { COUNTY_OFFICES, FILE } from './links';
import type { Home, SupportArea } from './types';

// What the state's rating codes mean, from the "Code Descriptions" sheet.
const YEARS = ['Under 2 years', '2 or more years', '4 or more years'];
const NOT_REPORTED = 'Not reported';

const list = new Intl.ListFormat('en-US');

export function HomeDialog({ home, main, onClose }: { home: Home; main: string[]; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false); // selecting text and letting go outside shouldn't close it
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close(); // closing also puts the focus back on the card
  }, []);
  const { gendersSupported: genders } = home;

  return (
    <dialog
      ref={dialog} aria-labelledby="home-name" onClose={onClose}
      onPointerDown={(event) => { pressedOutside.current = event.target === dialog.current; }}
      onClick={(event) => { if (event.target === dialog.current && pressedOutside.current) onClose(); }}
    >
      <div className="sheet">
        <button type="button" className="close" aria-label="Close" onClick={onClose}><X aria-hidden="true" /></button>
        <span className={`badge tone-${tone(home.county, main)}`}>{home.county ? `${home.county} County` : 'County not reported'}</span>
        <h2 id="home-name">{home.providerName}</h2>
        <p className="meta">
          <span><MapPin aria-hidden="true" />{home.city ?? 'City not reported'}</span>
          <span><Clock aria-hidden="true" />{reportedText(home)}</span>
        </p>
        <p className="room"><b>{bedsText(home)}</b>{home.licensedBeds !== null && <span>Licensed for {many(home.licensedBeds, 'bed', 'beds')}</span>}</p>
        <h3>About the home</h3>
        <dl>
          <Fact label="Home for" value={genders ? capital(list.format(genders.map((gender) => GENDERS[gender]))) : undefined} />
          <Fact label="Languages" value={languagesText(home) ?? undefined} />
          <Fact label="Access" value={home.accessibility ? ACCESS[home.accessibility] : undefined} />
          <Fact label="Nurse on staff" value={home.nurseOnStaff === null ? undefined : home.nurseOnStaff ? 'Yes' : 'No'} />
        </dl>
        <h3>Experience</h3>
        <dl>
          {(Object.keys(AREAS) as SupportArea[]).map((area) => (
            <Fact key={area} label={AREAS[area]} value={YEARS[home.supportRatings[area] ?? -1]} />
          ))}
        </dl>
        <div className="next">
          <p><strong>Want to ask about this home?</strong> Start with the person’s service coordinator or personal agent. If you don’t have one, <a href={COUNTY_OFFICES}>contact your county’s disability program</a>.</p>
          <a className="solid" href={FILE}>Contact details in the state’s list<ArrowUpRight aria-hidden="true" /></a>
        </div>
      </div>
    </dialog>
  );
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function Fact({ label, value }: { label: string; value: string | undefined }) {
  return <div><dt>{label}</dt><dd className={value ? undefined : 'missing'}>{value ?? NOT_REPORTED}</dd></div>;
}
