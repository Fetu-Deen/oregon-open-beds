import { ArrowUpRight, HeartHandshake, House, KeyRound } from 'lucide-react';
import { CATEGORIES, bedCount, withRoom } from './homes';
import { goTo } from './links';
import type { Category, Home } from './types';

const ABOUT: Record<Category, { text: string; Icon: typeof House }> = {
  'adult-24-hour': { text: 'A shared home with staff day and night.', Icon: House },
  'adult-foster-home': { text: 'Care in a small family-style home.', Icon: HeartHandshake },
  'supported-living': { text: 'Support in a person’s own place.', Icon: KeyRound },
};

export function Types({ all, category, onCategory }: {
  all: Home[]; category: Category; onCategory: (category: Category) => void;
}) {
  return (
    <section className="band" id="types">
      <div className="in">
        <p className="eyebrow">Types of homes</p>
        <h2>What are you looking for?</h2>
        <p className="lead">Pick a type to see its open beds.</p>
        <div className="types">
          {(Object.keys(CATEGORIES) as Category[]).map((id, index) => {
            const { text, Icon } = ABOUT[id];
            return (
              <button key={id} type="button" aria-pressed={id === category} onClick={() => { onCategory(id); goTo('homes'); }}>
                <span className={`tile tone-${index}`}><Icon aria-hidden="true" /></span>
                <ArrowUpRight className="corner" aria-hidden="true" />
                <strong>{CATEGORIES[id]}</strong>
                <span className="text">{text}</span>
                <span className="beds"><b>{all.length > 0 ? bedCount(withRoom(all, id)) : '–'}</b> open beds</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
