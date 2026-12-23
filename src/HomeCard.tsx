import { ArrowRight, Clock, MapPin } from 'lucide-react';
import { bedsText, shortDate, tone } from './homes';
import type { Home } from './types';

const STEPS = { A0: 'More than two steps to get in or around.', A1: 'Two steps or fewer to get in and around.', A2: 'Fully accessible.' };

/** One or two plain sentences from what the home reported. */
function summary(home: Home) {
  const parts = [
    home.languages && home.languagesReported && `Languages: ${home.languagesReported}.`,
    home.accessibility && STEPS[home.accessibility],
    home.nurseOnStaff && 'Nurse on staff.',
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' ') : 'This home reported few details.';
}

export function HomeCard({ home, main, isNew, onOpen }: { home: Home; main: string[]; isNew: boolean; onOpen: () => void }) {
  return (
    <li className="card">
      <p className="top">
        <span className={`badge tone-${tone(home.county, main)}`}>{home.county ? `${home.county} County` : 'County not reported'}</span>
        {isNew && <mark>New</mark>}
      </p>
      <h3>{home.providerName}</h3>
      <p className="summary">{summary(home)}</p>
      <p className="meta">
        <span><MapPin aria-hidden="true" />{home.city ?? 'City not reported'}</span>
        <span><Clock aria-hidden="true" />{home.updatedOn ? `Updated ${shortDate(home.updatedOn)}` : 'No update date'}</span>
      </p>
      <p className="bottom">
        <b>{bedsText(home)}</b>
        <button type="button" aria-label={`View details: ${home.providerName}`} onClick={onOpen}>View details<ArrowRight aria-hidden="true" /></button>
      </p>
    </li>
  );
}
