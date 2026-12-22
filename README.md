# Oregon open beds

A simple site that shows which Oregon homes for adults with developmental disabilities report an open bed. It reads the state's public vacancy report and updates itself.

**Python** reads and checks the state's spreadsheet. **GitHub Actions** runs it every day. **JSON** holds the result. **React + TypeScript** shows it. **Vercel** hosts it. There is no server or database.

## How an update happens

1. Every morning, GitHub Actions runs the tests, then downloads the state's spreadsheet.
2. The pipeline reads and checks it. If anything looks wrong, it stops and the site keeps the last good list.
3. If the data changed, `public/data/vacancies.json` is committed.
4. Vercel sees the commit and deploys the site.

What the spreadsheet looks like and every rule we apply: [docs/data.md](docs/data.md).

## Put it online

1. On Vercel, choose Add New, Project, and import this repo. Keep the default settings (it detects Vite).
2. On GitHub, open Actions, **Sync vacancy data**, and press **Run workflow**. This is the first live download.

Keep the repo public. Vercel's free plan is stricter about who can deploy from private repos.

You can link straight to a county by adding its name to the address, like `#washington`.

## Work on it

```bash
# the site
npm install
npm run dev

# the pipeline
python3 -m venv .venv && source .venv/bin/activate
pip install -r pipeline/requirements.txt
python -m pytest
python -m pipeline.sync
```

## When a run fails

GitHub emails you, and the reason is at the top of the run's page.

- **The state's site blocked the download:** download the file yourself, then run `python -m pipeline.sync --file vacancy-report.xlsx`, commit and push.
- **The number of homes changed a lot:** check the state's file. If the change is real, run the workflow by hand and tick "Accept a big jump or drop".
- **A column is missing:** the state changed the file. Update the header names in `pipeline/extract.py`.
