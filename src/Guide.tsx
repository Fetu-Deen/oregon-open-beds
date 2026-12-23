import { ArrowUpRight, MessageCircle, Phone, Search } from 'lucide-react';
import { COUNTY_OFFICES, FILE, PAGE } from './links';

export function Guide() {
  return (
    <>
      <section className="how band" id="how">
        <div className="in">
          <div>
            <p className="eyebrow">How it works</p>
            <h2>Find a bed. <em>Then ask.</em></h2>
            <p className="lead">Homes describe themselves and don’t have to report. Some beds here may be taken, and some homes with room aren’t listed.</p>
          </div>
          <ol>
            <li><b>01</b><div><h3>Search</h3><p>Pick a county, then search by city, language or support need.</p></div><Search aria-hidden="true" /></li>
            <li><b>02</b><div><h3>Talk to the service coordinator</h3><p>The person’s service coordinator or personal agent sends referrals to homes. If you don’t have one, <a href={COUNTY_OFFICES}>contact your county’s disability program</a>.</p></div><MessageCircle aria-hidden="true" /></li>
            <li><b>03</b><div><h3>Confirm with the home</h3><p>Ask if the bed is still open. The years of experience are each home’s own rating.</p></div><Phone aria-hidden="true" /></li>
          </ol>
        </div>
      </section>
      <section className="state band">
        <div className="in">
          <div>
            <p className="eyebrow">Where it comes from</p>
            <h2>Need a home’s contact details?</h2>
            <p className="lead">They are in the state’s spreadsheet. The Oregon Department of Human Services posts this <a href={PAGE}>vacancy report</a> twice a month.</p>
          </div>
          <a className="solid light" href={FILE}>Open the state’s list<ArrowUpRight aria-hidden="true" /></a>
        </div>
      </section>
    </>
  );
}
