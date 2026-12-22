"""Decide whether new data is good enough to replace what's on the site."""
from collections import Counter

from . import PipelineError

MAX_BAD_ROWS = 0.05      # stop if more than 5% of a category's rows have a problem...
FEW_BAD_ROWS = 3         # ...unless it's only a few rows
MAX_COUNT_CHANGE = 0.25  # stop if a category grows or shrinks by more than 25%...
SMALL_CHANGE = 10        # ...unless it's only a handful of homes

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
        if home["category"] in LICENSED and available is None:
            problems.append((home["category"], f"{name}: number of open beds is missing"))
        if available is not None and licensed is not None and available > licensed:
            problems.append((home["category"], f"{name}: {available} open beds but only {licensed} licensed"))
    return problems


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
            change = now[category] - old
            if abs(change) > SMALL_CHANGE and abs(change) > old * MAX_COUNT_CHANGE:
                reasons.append(f"{category} went from {old} homes to {now[category]}")

    if reasons:
        raise PipelineError("The new list looks wrong: " + "; ".join(reasons))
