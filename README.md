# Oregon Open Beds

[![Sync vacancy data](https://github.com/Fetu-Deen/oregon-open-beds/actions/workflows/sync.yml/badge.svg)](https://github.com/Fetu-Deen/oregon-open-beds/actions/workflows/sync.yml)

A searchable directory of Oregon residential homes for adults with intellectual and developmental disabilities that report an open bed. It is built from the state's public vacancy report and updates automatically.

**Live site: [oregon-open-beds.vercel.app](https://oregon-open-beds.vercel.app)**

![The directory on a desktop screen, with open beds by county, search filters and the list of homes](docs/images/desktop.png)

## Overview

The Oregon Department of Human Services (ODHS) publishes a residential vacancy report twice a month as a spreadsheet with 32 columns. The information is valuable, but hard to search, especially on a phone.

Oregon Open Beds turns that report into a simple site for families, providers and service coordinators.

## Features

- **Search and filters** for name, county, city, language, support experience, accessibility and who the home serves
- **Separate totals** for 24-hour homes, adult foster homes and supported living
- **Automatic updates** from a daily check of the state's report
- **Clear sourcing**, with the state's publication date and the last sync date on every visit
- **No guesswork:** information a provider didn't report is shown as missing, never estimated
- **Works on any screen**, with light and dark themes

| Browse by county | Open a home for details |
|:---:|:---:|
| <img src="docs/images/phone.png" width="300" alt="The directory on a phone, showing open beds in Washington County"> | <img src="docs/images/phone-details.png" width="300" alt="A home's details on a phone, including support experience and licensed beds"> |

## How it works

| Stage | What happens | Tool |
|---|---|---|
| Collect | Downloads the official Excel report every day | GitHub Actions |
| Extract | Reads the workbook and normalizes each record | Python, openpyxl |
| Validate | Checks structure, dates, numbers, duplicates and sudden changes in homes or open beds | Python, pytest |
| Store | Commits a JSON dataset only when the data has changed | Git |
| Present | Displays the dataset | React, TypeScript, Vite |
| Deploy | Publishes each new commit | Vercel |

There is no backend or database. The dataset is a versioned file, so Git keeps a history of every list.

## Data quality

New data must pass every check before it replaces what is on the site. If the download fails, a column goes missing, the list is older than the current one or the number of homes or open beds changes sharply, the update stops and the last valid dataset stays in place.

Automated tests cover extraction, validation and failure handling. They run on a saved copy of a real report, with contact details removed, before every sync. Browser tests cover search, filters, home details, loading errors and seven screen sizes, and compare every total on the page with a separate count of the dataset.

The full extraction rules are in [docs/data.md](docs/data.md).

## Getting started

Requires Node.js 22.12 or later and Python 3.13.

**Website**

```bash
npm install
npm run dev

npx playwright install chromium   # once, for the tests
npm test                          # builds the site and tests it in a browser
```

**Data pipeline**

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r pipeline/requirements.txt

python -m pytest          # run the tests
python -m pipeline.sync   # download and process the latest report
```

## Project structure

```
.github/workflows/   Daily sync
docs/                Data rules, operations guide and screenshots
pipeline/            Download, extraction and validation
public/data/         Generated dataset
src/                 React application
tests/               Pipeline tests and sample workbook
tests/web/           Website tests
```

Deployment and troubleshooting are covered in [docs/operations.md](docs/operations.md).

## Data source and disclaimer

This is an independent community resource. It is not affiliated with, endorsed by, or operated by ODHS.

All listings come from the publicly available [ODHS residential vacancy report](https://www.oregon.gov/odhs/providers-partners/idd/Pages/residential-services-providers.aspx). Vacancies are reported by providers and may not reflect current availability. Listings are not endorsements or recommendations. Please confirm availability, licensing and suitability with the provider and a case manager or service coordinator.

Emails, phone numbers, zip codes and house numbers are left out of the dataset. The site loads nothing from other companies, so visits aren't shared with anyone but its host.

## License

The code is available under the [MIT License](LICENSE). The license does not cover the vacancy data, which comes from ODHS.

## Author

Built by [Fetudin Mohammed](https://github.com/Fetu-Deen) ([LinkedIn](https://www.linkedin.com/in/fetudeen)).
