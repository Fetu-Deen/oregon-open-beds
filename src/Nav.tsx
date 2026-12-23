import { BedDouble, Search } from 'lucide-react';
import { goTo } from './links';

export function Logo() {
  return (
    <span className="logo">
      <span className="mark"><BedDouble aria-hidden="true" /></span>
      <span><b>open<i>beds</i></b><small>Oregon</small></span>
    </span>
  );
}

export function Nav() {
  return (
    <nav className="band" aria-label="Main">
      <div className="in">
        <button type="button" className="home-link" aria-label="Open Beds Oregon, back to top" onClick={() => goTo('top')}><Logo /></button>
        <div className="links">
          <button type="button" onClick={() => goTo('types')}>Types of homes</button>
          <button type="button" onClick={() => goTo('how')}>How it works</button>
        </div>
        <button type="button" className="solid" onClick={() => goTo('homes')}><Search aria-hidden="true" />Find a home</button>
      </div>
    </nav>
  );
}
