const PAGE = 'https://www.oregon.gov/odhs/providers-partners/idd/Pages/residential-services-providers.aspx';
const FILE = 'https://www.oregon.gov/odhs/providers-partners/idd/Documents/vacancy-report.xlsx';
const COUNTY_OFFICES = 'https://www.oregon.gov/odhs/idd/Pages/cddp.aspx';

export function Footer() {
  return (
    <footer className="band">
      <div className="in">
        <section>
          <h2>Asking about a bed</h2>
          <p>Start with the person’s service coordinator or personal agent. They send referrals to homes. If you don’t have one, <a href={COUNTY_OFFICES}>contact your county’s disability program</a>.</p>
        </section>
        <section>
          <h2>What to keep in mind</h2>
          <p>Homes describe themselves and don’t have to report, so some beds here may be taken and some homes with room aren’t listed. The years of experience are each home’s own rating.</p>
        </section>
        <section>
          <h2>Where it comes from</h2>
          <p>The Oregon Department of Human Services posts a <a href={PAGE}>vacancy report</a> twice a month. Its <a href={FILE}>spreadsheet</a> has contact details for each home.</p>
        </section>
        <section className="disclaimer">
          <h2>Data source and disclaimer</h2>
          <div>
            <p>This website is an independent community information resource. It is not affiliated with, endorsed by, or operated by the Oregon Department of Human Services (ODHS).</p>
            <p>Provider names, residential home information, reported vacancies, and other provider details are sourced from publicly available ODHS residential vacancy reports.</p>
            <p>Vacancy information is provider-reported and may not reflect current availability. Listings are provided for informational purposes only and are not endorsements, recommendations, or guarantees of service quality or suitability.</p>
            <p>Please contact providers directly and work with the appropriate case manager or service coordinator to verify availability, licensing, services, and placement suitability.</p>
            <p>For the most current information, consult the <a href={PAGE}>original ODHS source</a>.</p>
          </div>
        </section>
        <p className="by">Built by <a href="https://github.com/Fetu-Deen">Fetu-Deen</a>.</p>
      </div>
    </footer>
  );
}
