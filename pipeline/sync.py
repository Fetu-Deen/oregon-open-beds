"""Update public/data/vacancies.json from the state's spreadsheet.

    python -m pipeline.sync                        download the latest file
    python -m pipeline.sync --file report.xlsx     use a file you downloaded yourself
    python -m pipeline.sync --accept-count-change  allow a big jump or drop in the number of homes

If any step fails, the JSON file is left exactly as it was and the exit code is 1.
"""
import argparse
import datetime as dt
import json
import logging
import os
import tempfile
from collections import Counter
from pathlib import Path

from . import PipelineError
from .download import FILE_URL, PAGE_URL, download
from .extract import read_workbook
from .validate import check, find_problems, remove_duplicates

OUTPUT = Path(__file__).parent.parent / "public" / "data" / "vacancies.json"

log = logging.getLogger("sync")


def load_previous(path: Path) -> dict | None:
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else None


def build_dataset(published_on: str, homes: list[dict], previous: dict | None) -> dict:
    """Add the date each home first showed up. Homes from before tracking started get None."""
    first_seen = {home["id"]: home["firstListedOn"] for home in previous["homes"]} if previous else {}
    start = published_on if previous else None
    homes = [{**home, "firstListedOn": first_seen.get(home["id"], start)} for home in homes]
    homes.sort(key=lambda home: (home["category"], home["county"] or "", home["city"] or "", home["id"]))
    return {
        "schemaVersion": 1,
        "source": {"name": "Oregon Department of Human Services, Residential Provider Vacancy Report",
                   "pageUrl": PAGE_URL, "fileUrl": FILE_URL, "publishedOn": published_on},
        "syncedAt": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "homes": homes,
    }


def same_data(new: dict, old: dict | None) -> bool:
    """Compare everything except the sync time, so an unchanged list never causes a commit."""
    return old is not None and all(new[key] == old[key] for key in ("schemaVersion", "source", "homes"))


def save(dataset: dict, path: Path) -> None:
    """Write one home per line, so Git shows exactly which homes changed. Swap the file in only when complete."""
    head = json.dumps({key: value for key, value in dataset.items() if key != "homes"}, ensure_ascii=False, indent=2)
    homes = ",\n".join("    " + json.dumps(home, ensure_ascii=False) for home in dataset["homes"])
    path.parent.mkdir(parents=True, exist_ok=True)
    unfinished = path.with_suffix(".tmp")
    unfinished.write_text(f'{head[:-2]},\n  "homes": [\n{homes}\n  ]\n}}\n', encoding="utf-8")
    json.loads(unfinished.read_text(encoding="utf-8"))
    unfinished.replace(path)


def sync(workbook: Path, output: Path, accept_count_change: bool = False) -> str:
    extract = read_workbook(workbook)
    homes, duplicates = remove_duplicates(extract.homes)
    problems = extract.problems + duplicates + find_problems(homes)
    for _, message in problems:
        log.warning(message)

    previous = load_previous(output)
    check(homes, problems, previous["homes"] if previous else [], accept_count_change)

    dataset = build_dataset(extract.published_on, homes, previous)
    counts = ", ".join(f"{count} {category}" for category, count in sorted(Counter(h["category"] for h in homes).items()))
    if same_data(dataset, previous):
        return f"No new data. The state's list is still the one from {extract.published_on} ({counts})."
    save(dataset, output)
    return f"Saved the state's list from {extract.published_on} ({counts}). {len(problems)} warnings."


def tell_github(message: str, failed: bool) -> None:
    """Show the result on the run's page in GitHub Actions."""
    if failed and os.getenv("GITHUB_ACTIONS"):
        print(f"::error title=Vacancy sync failed::{message}")
    if summary := os.getenv("GITHUB_STEP_SUMMARY"):
        with open(summary, "a", encoding="utf-8") as file:
            file.write(f"{'❌ ' if failed else '✅ '}{message}\n")


def main(arguments: list[str] | None = None, output: Path = OUTPUT) -> int:
    parser = argparse.ArgumentParser(description="Update the vacancy data from the state's spreadsheet.")
    parser.add_argument("--file", type=Path, help="use this workbook instead of downloading one")
    parser.add_argument("--accept-count-change", action="store_true", help="allow a big change in the number of homes")
    options = parser.parse_args(arguments)
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")

    try:
        with tempfile.TemporaryDirectory() as folder:
            workbook = options.file or Path(folder) / "vacancy-report.xlsx"
            if not options.file:
                download(workbook)
            message = sync(workbook, output, options.accept_count_change)
    except PipelineError as error:
        message = f"{str(error).rstrip('.')}. The site keeps the last good list."
        log.error(message)
        tell_github(message, failed=True)
        return 1
    log.info(message)
    tell_github(message, failed=False)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
