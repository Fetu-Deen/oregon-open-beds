"""Decide whether new data is good enough to replace what's on the site."""
import datetime as dt
from collections import Counter

from . import PipelineError
from .extract import COUNTIES

MAX_BAD_ROWS = 0.05      # stop if more than 5% of a category's rows have a problem...
FEW_BAD_ROWS = 3         # ...unless it's only a few rows
MAX_COUNT_CHANGE = 0.25  # stop if a category grows or shrinks by more than 25%...
SMALL_CHANGE = 10        # ...unless it's only a handful of homes
MAX_BED_CHANGE = 0.5     # stop if a category's open beds change by more than 50%...
SMALL_BED_CHANGE = 20    # ...unless it's only a few beds

LICENSED = ("adult-24-hour", "adult-foster-home")  # these should always report their beds


def remove_duplicates(homes: list[dict]) -> tuple[list[dict], list[tuple[str, str]]]:
    """Keep one entry per home. If two disagree, the most recently updated one wins."""
    kept, problems = {}, []
    for home in homes:
        twin = kept.get(home["id"])
        if twin is None:
            kept[home["id"]] = home
            continue
        same = "the same" if twin == home else "different"
        problems.append((home["category"], f"{home['providerName']}: listed twice with {same} details"))
        if (home["updatedOn"] or "") > (twin["updatedOn"] or ""):
            kept[home["id"]] = home
    return list(kept.values()), problems


def find_problems(homes: list[dict]) -> list[tuple[str, str]]:
    problems = []
    for home in homes:
        name, available, licensed = home["providerName"], home["availableBeds"], home["licensedBeds"]
        if not home["county"]:
            problems.append((home["category"], f"{name}: county is missing"))
        elif home["county"] not in COUNTIES.values():
            problems.append((home["category"], f"{name}: '{home['county']}' isn't an Oregon county"))
        if home["category"] in LICENSED and available is None:
            problems.append((home["category"], f"{name}: number of open beds is missing"))
        if available is not None and licensed is not None and available > licensed:
            problems.append((home["category"], f"{name}: {available} open beds but only {licensed} licensed"))
    return problems


def check_date(published_on: str, previous: str | None, today: dt.date, accept_older_list=False) -> None:
    """Raise PipelineError if the state's date is a typo, or if the file is older than what's on the site."""
    if published_on > (today + dt.timedelta(days=1)).isoformat():
        raise PipelineError(f"The state's publication date is in the future: {published_on}")
    if previous and published_on < previous and not accept_older_list:
        raise PipelineError(f"The state's file is from {published_on}, but the site already has the list from {previous}")


def open_beds(homes) -> Counter:
    beds = Counter()
    for home in homes:
        beds[home["category"]] += home["availableBeds"] or 0
    return beds


def check(homes, problems, previous_homes, accept_count_change=False) -> None:
    """Raise PipelineError if the new data looks wrong."""
    now = Counter(home["category"] for home in homes)
    before = Counter(home["category"] for home in previous_homes)
    bad = Counter(category for category, _ in problems)
    reasons = []

    for category, count in bad.items():
        total = now[category] if category else len(homes)
        if count > FEW_BAD_ROWS and count > total * MAX_BAD_ROWS:
            reasons.append(f"{count} problems in {total} rows ({category or 'unknown type'})")

    if not accept_count_change:
        for category, old in before.items():
            change = abs(now[category] - old)
            if now[category] == 0 or (change > SMALL_CHANGE and change > old * MAX_COUNT_CHANGE):
                reasons.append(f"{category} went from {old} homes to {now[category]}")
        beds = open_beds(homes)
        for category, old in open_beds(previous_homes).items():
            change = abs(beds[category] - old)
            if change > SMALL_BED_CHANGE and change > old * MAX_BED_CHANGE:
                reasons.append(f"{category} went from {old} open beds to {beds[category]}")

    if reasons:
        raise PipelineError("The new list looks wrong: " + "; ".join(reasons))
