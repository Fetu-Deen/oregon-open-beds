# The state's workbook, and what we do with it

Based on the real file dated December 11, 2026. The pipeline is in `pipeline/`, and the tests run on a saved copy in `tests/fixtures/`.

## What's in the workbook

| | |
|---|---|
| Sheets | `Vacancy Report` (the data) and `Code Descriptions` (what the rating codes mean) |
| Layout | Row 1: publication date in cell B1, as text (`Updated: 12.11.26`). Row 2: headers. Rows 3 to 301: one home per row. No formulas, merged cells or hidden rows. |
| Homes | 299: 239 adult 24-hour, 43 adult foster care, 17 supported living |
| Columns | 32 |

Things to know:

- `Provider Type` has two spellings of the same type: `Adult 24-Hour Residential` and `Adult 24-hour Residential`.
- The `Accessiblity` header is misspelled in the state's file. We accept both spellings.
- Bed counts are real numbers. They are blank for 12 of the 17 supported living programs, and one says `N/A`.
- `Date last updated` is a real date for every home.
- City is blank for 6 homes. A few cities have capitals or commas (`HILLSBORO`, `Dallas,`).
- Languages are free text (`English`, `Some Spanish speaking staff`, `Afann Oromo, Arharic`).
- **There is no column for current residents.**
- B1 says December 11, but the file was last saved on December 15. We use the state's printed date.

## What we keep

| JSON field | State column | Rule |
|---|---|---|
| `providerName` | Provider Name | As written, without house numbers |
| `category` | Provider Type | `adult-24-hour`, `adult-foster-home` or `supported-living` |
| `county`, `city` | County Name, Site City | Capitals and stray commas fixed, and "County" dropped. Blank is `null`. |
| `availableBeds` | Current Vacancies | Whole number. Blank or `N/A` is `null`. |
| `licensedBeds` | Licensed Bed Capacity | Same |
| `currentResidents` | none | Always `null`. Licensed beds minus open beds would be a guess, because a bed can be held or out of use. |
| `supportRatings` | the five Expertise columns | 0, 1 or 2 from the state's code. `null` if not given. |
| `languages` | Languages Spoken | Languages we recognize, spelling fixed. `null` if none given. |
| `languagesReported` | Languages Spoken | The provider's own words |
| `gendersSupported` | Gender(s) Supported | `F`, `M`, `NB`, `T` |
| `accessibility` | Accessiblity | `A0`, `A1` or `A2` |
| `nurseOnStaff` | Nursing ON STAFF | true for "Yes", false for "No" or "None". Blank, `N/A` or "Not indicated" is `null`. |
| `updatedOn` | Date last updated | When the provider last updated its entry |
| `firstListedOn` | none | The state list where we first saw this home. `null` for homes that were there when tracking began. |
| `source.publishedOn` | cell B1 | The state's own date |
| `syncedAt` | none | When this data was saved |

Rating codes mean the same thing in all five areas: 0 is under two years of experience, 1 is at least two years, 2 is at least four.

**Left out on purpose:** email, zip code, house numbers and the free-text column, which has phone numbers in it. If a provider types an email or phone number into its name or languages, that is removed too. The site links to the state's file for contact details. The test workbook has the same details blanked.

## What stops an update

The last good JSON stays in place and the run fails if:

- the download fails, or isn't a complete Excel file
- the `Vacancy Report` sheet, the date or any column we use is missing
- the date is in the future, or older than the list on the site
- there are no homes
- more than 5% of a type's rows (and more than 3) have a problem
- a type grows or shrinks by more than 25% (and by more than 10 homes), or disappears
- a type's open beds change by more than 50% (and by more than 20 beds)
- the JSON on the site is damaged, because there is nothing to compare the new list with

These are fixed or skipped, and logged as warnings:

- a number, date, rating or code that can't be read becomes `null`
- a county that isn't one of Oregon's 36 is kept as written
- a row with no name or an unknown provider type is left out
- a home listed twice is kept once, using the newest update. Homes that differ only by house number are both kept.

The limits are at the top of `pipeline/validate.py`.

## About the sync date

`syncedAt` only changes when the data changes. The job checks every day, but saving a new time every day would mean a pointless commit and deploy every day. To see the latest check, look at the Actions tab.
