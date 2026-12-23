import { PAGE } from './links';
import { Logo } from './Nav';

export function Footer() {
  return (
    <footer className="band">
      <div className="in">
        <div>
          <Logo />
          <p className="by">Built by <a href="https://github.com/Fetu-Deen">Fetu-Deen</a>.</p>
        </div>
        <section>
          <h2>Data source and disclaimer</h2>
          <p>This website is an independent community information resource. It is not affiliated with, endorsed by, or operated by the Oregon Department of Human Services (ODHS).</p>
          <p>Provider names, residential home information, reported vacancies, and other provider details are sourced from publicly available ODHS residential vacancy reports.</p>
          <p>Vacancy information is provider-reported and may not reflect current availability. Listings are provided for informational purposes only and are not endorsements, recommendations, or guarantees of service quality or suitability.</p>
          <p>Please contact providers directly and work with the appropriate case manager or service coordinator to verify availability, licensing, services, and placement suitability.</p>
          <p>For the most current information, consult the <a href={PAGE}>original ODHS source</a>.</p>
        </section>
      </div>
    </footer>
  );
}
