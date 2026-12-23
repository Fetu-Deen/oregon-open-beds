# Operations guide

## Deployment

The site runs on Vercel and deploys on every commit to `main`.

To set up a new Vercel project, import the repo and choose the **Vite** app at the root (`./`). Vercel also detects the `pipeline` folder as a Python app. Do not import it, because it only runs on GitHub Actions. No environment variables are needed.

Keep the repo public. Vercel's free plan is stricter about who can deploy from private repos.

## Daily sync

The [workflow](../.github/workflows/sync.yml) runs every morning. To run it by hand, open Actions, **Sync vacancy data**, then **Run workflow**.

A run with no new data makes no commit. The sync date on the site changes only when the data does.

## When a run fails

The site keeps the last valid dataset. The reason for the failure is at the top of the run's page.

| Problem | What to do |
|---|---|
| The download is blocked or fails | Download the report yourself, run `python -m pipeline.sync --file vacancy-report.xlsx`, then commit and push |
| The number of homes or open beds changed sharply | Check the state's report. If the change is real, run the workflow by hand and tick "Accept a big jump or drop" |
| The list is older than the one on the site | Usually a typo in the state's file, and the next list fixes it. If the older list is right, download it and run `python -m pipeline.sync --file vacancy-report.xlsx --accept-older-list` |
| `vacancies.json` is damaged | Restore the last good version from Git |
| A column is missing | The state changed the file. Update the header names in `pipeline/extract.py` |

## Linking to a county

Add the county's name to the address, such as `https://oregon-open-beds.vercel.app/#washington` or `/#hood-river`.
