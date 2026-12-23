"""Read the state's workbook and return clean records.

Nothing is guessed. A blank, or a value that can't be read, becomes None.
docs/data.md explains every rule here.
"""
import datetime as dt
import re
from dataclasses import dataclass, field
from pathlib import Path

import openpyxl

from . import PipelineError

SHEET = "Vacancy Report"

# Our field, then the state's header. Columns are found by name, so they can move around.
COLUMNS = {
    "name": ["Provider Name"],
    "category": ["Provider Type"],
    "updated": ["Date last updated"],
    "city": ["Site City"],
    "county": ["County Name"],
    "genders": ["Gender(s) Supported"],
    "accessibility": ["Accessiblity", "Accessibility"],  # the state's file has the typo
    "available": ["Current Vacancies"],
    "licensed": ["Licensed Bed Capacity"],
    "nurse": ["Nursing ON STAFF"],
    "medical": ["Medical Expertise"],
    "behavior": ["Behavior Expertise"],
    "memoryCare": ["Memory Care Expertise"],
    "mentalHealth": ["Mental Health Expertise"],
    "recovery": ["Recovery Expertise"],
    "languages": ["Languages Spoken"],
}

CATEGORIES = {
    "adult 24-hour residential": "adult-24-hour",
    "adult foster care": "adult-foster-home",
    "supported living": "supported-living",
}

# Every county in Oregon, so a misspelled one is noticed instead of quietly getting its own total.
COUNTIES = {name.lower(): name for name in (
    "Baker", "Benton", "Clackamas", "Clatsop", "Columbia", "Coos", "Crook", "Curry", "Deschutes", "Douglas", "Gilliam",
    "Grant", "Harney", "Hood River", "Jackson", "Jefferson", "Josephine", "Klamath", "Lake", "Lane", "Lincoln", "Linn",
    "Malheur", "Marion", "Morrow", "Multnomah", "Polk", "Sherman", "Tillamook", "Umatilla", "Union", "Wallowa", "Wasco",
    "Washington", "Wheeler", "Yamhill")}

ACCESS_CODES = ("A0", "A1", "A2")

RATING_CODES = {"medical": "M", "behavior": "B", "memoryCare": "DM", "mentalHealth": "MH", "recovery": "DA"}

# Spellings seen in the state's file. Anything else stays in languagesReported only.
LANGUAGES = {
    "English": r"english", "Amharic": r"amharic|arharic", "Oromo": r"orom\w*", "Tigrinya": r"tigr(?:inya|igna)",
    "Spanish": r"spanish", "ASL": r"asl", "Swahili": r"swahili", "Arabic": r"arabic", "Somali": r"somali",
    "Tagalog": r"tagalog", "Visayan": r"visayan", "Cebuano": r"cebuano", "Xhosa": r"xhosa",
}

NOT_GIVEN = {"none", "n/a", "na", "not indicated"}


@dataclass
class Extract:
    published_on: str
    homes: list[dict] = field(default_factory=list)
    problems: list[tuple[str | None, str]] = field(default_factory=list)  # (category, what's wrong)


def clean(value) -> str | None:
    """Trim a cell and squash line breaks and odd spaces. Blank becomes None."""
    text = re.sub(r"\s+", " ", str("" if value is None else value).replace("\ufeff", "")).strip()
    return text or None


def given(value) -> str | None:
    """Like clean, but 'N/A', 'None' and 'Not indicated' also become None."""
    text = clean(value)
    return None if text is None or text.lower() in NOT_GIVEN else text


def whole_number(value) -> int | None:
    text = given(value)
    if text is None:
        return None
    if not re.fullmatch(r"\d+(\.0)?", text):
        raise ValueError(f"'{text}' isn't a whole number")
    return int(float(text))


def iso_date(value) -> str | None:
    if isinstance(value, dt.datetime):
        return value.date().isoformat()
    text = given(value)
    if text is None:
        return None
    for layout in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d", "%m/%d/%Y", "%m/%d/%y"):
        try:
            return dt.datetime.strptime(text, layout).date().isoformat()
        except ValueError:
            pass
    raise ValueError(f"'{text}' isn't a date")


def rating(value, code: str) -> int | None:
    text = given(value)
    if text is None:
        return None
    match = re.fullmatch(rf"{code}([012])", text, re.IGNORECASE)
    if not match:
        raise ValueError(f"'{text}' isn't a rating like {code}1")
    return int(match[1])


def access_code(value) -> str | None:
    text = given(value)
    if text is None:
        return None
    if text.upper() not in ACCESS_CODES:
        raise ValueError(f"'{text}' isn't one of {', '.join(ACCESS_CODES)}")
    return text.upper()


def genders(value) -> list[str] | None:
    text = given(value)
    if text is None:
        return None
    found = re.findall(r"\b(?:F|M|NB|T)\b", text.upper())
    if not found:
        raise ValueError(f"'{text}' has none of F, M, NB or T")
    return found


def has_nurse(value) -> bool | None:
    """'Yes, RN' is True. 'None on staff currently' and 'None, but has CNA' are False."""
    text = (clean(value) or "").lower()
    if text in NOT_GIVEN - {"none"} or not text:
        return None
    if re.match(r"yes\b", text):
        return True
    if re.match(r"(?:no|none)\b", text):
        return False
    raise ValueError(f"'{text}' isn't a yes or a no")


def place(value) -> str | None:
    """'HILLSBORO' and 'Dallas,' become 'Hillsboro' and 'Dallas'."""
    text = (clean(value) or "").strip(" ,")
    if text.isupper():
        text = re.sub(r"\bMc([a-z])", lambda match: f"Mc{match[1].upper()}", text.title())
    return text or None


def county(value) -> str | None:
    """'multnomah' and 'Multnomah County' are both Multnomah. validate.py reports any name that isn't a county."""
    text = re.sub(r"\s+county$", "", place(value) or "", flags=re.I)
    return COUNTIES.get(text.lower(), text) or None


def without_contacts(text: str) -> str:
    """Drop emails and phone numbers, in case a provider types one into a field we publish."""
    text = re.sub(r"\S+@\S+|(?:\+?1[-. ]?)?\(?\d{3}\)?[-. ]?\d{3}[-. ]?\d{4}\b", "", text)
    return re.sub(r"\s+", " ", text).strip()


def public_name(value) -> str | None:
    """The provider's name without contact details or house numbers, because people live at these addresses."""
    text = without_contacts(clean(value) or "")
    return re.sub(r"(?<=[-–—] )\d{3,5} (?=\S)|\b\d{3,5} (?=(?:[NS][EW]?|[EW]) )", "", text) or None


def languages(value) -> tuple[list[str] | None, str | None]:
    """The languages we recognize, and what the provider wrote."""
    lines = re.sub(r"\s*\n\s*", ", ", str("" if value is None else value).strip())
    reported = without_contacts(clean(lines) or "") or None
    found = [name for name, spelling in LANGUAGES.items() if re.search(rf"\b(?:{spelling})\b", reported or "", re.I)]
    return found or None, reported


def make_id(*parts: str | None) -> str:
    return re.sub(r"[^a-z0-9]+", "-", " ".join(part for part in parts if part).lower()).strip("-")


def published_date(first_row) -> str:
    """The state writes the date above the headers, like 'Updated: 12.11.26'."""
    match = re.search(r"updated\D*(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})", " ".join(filter(None, map(clean, first_row))), re.I)
    if not match:
        raise PipelineError("The state's publication date is missing from the top of the sheet.")
    month, day, year = map(int, match.groups())
    try:
        return dt.date(year if year > 99 else 2000 + year, month, day).isoformat()
    except ValueError as error:
        raise PipelineError(f"The state's publication date can't be read: {match[0]}") from error


def find_columns(header_row) -> dict[str, int]:
    headers = {(clean(cell) or "").lower(): position for position, cell in enumerate(header_row)}
    found, missing = {}, []
    for name, spellings in COLUMNS.items():
        position = next((headers[s.lower()] for s in spellings if s.lower() in headers), None)
        if position is None:
            missing.append(spellings[0])
        else:
            found[name] = position
    if missing:
        raise PipelineError(f"Missing columns: {', '.join(missing)}")
    return found


def read_home(cells: dict, category: str, report) -> dict:
    """Build one record. `report` is called with a message for every value that can't be read."""
    def read(convert, column, *extra):
        try:
            return convert(cells[column], *extra)
        except ValueError as error:
            report(f"{COLUMNS[column][0]}: {without_contacts(str(error))}")
            return None

    name = public_name(cells["name"])
    city = place(cells["city"])
    known, reported = languages(cells["languages"])
    return {
        "id": make_id(category, name, city),
        "providerName": name,
        "category": category,
        "county": county(cells["county"]),
        "city": city,
        "availableBeds": read(whole_number, "available"),
        "licensedBeds": read(whole_number, "licensed"),
        "currentResidents": None,  # the state's file doesn't report this
        "supportRatings": {area: read(rating, area, code) for area, code in RATING_CODES.items()},
        "languages": known,
        "languagesReported": reported,
        "gendersSupported": read(genders, "genders"),
        "accessibility": read(access_code, "accessibility"),
        "nurseOnStaff": read(has_nurse, "nurse"),
        "updatedOn": read(iso_date, "updated"),
    }


def read_workbook(path: Path) -> Extract:
    try:
        workbook = openpyxl.load_workbook(path, data_only=True)
    except Exception as error:  # openpyxl has no error of its own for a damaged file, so it can raise almost anything
        raise PipelineError(f"The file isn't a readable Excel workbook: {error}") from error
    if SHEET not in workbook.sheetnames:
        raise PipelineError(f"No '{SHEET}' sheet. Sheets found: {', '.join(workbook.sheetnames)}")

    rows = list(workbook[SHEET].iter_rows(values_only=True))
    if len(rows) < 2:
        raise PipelineError("The workbook is empty.")
    columns = find_columns(rows[1])
    result = Extract(published_on=published_date(rows[0]))
    names: dict[str, list[str]] = {}  # the full names behind each id

    for number, row in enumerate(rows[2:], start=3):
        cells = {name: row[position] for name, position in columns.items()}
        if not any(clean(cell) for cell in cells.values()):
            continue  # blank line
        category = CATEGORIES.get((clean(cells["category"]) or "").lower())
        where = f"Row {number} ({public_name(cells['name']) or 'no name'})"
        if not public_name(cells["name"]):
            result.problems.append((category, f"{where}: provider name is missing, so it was left out"))
        elif not category:
            result.problems.append((None, f"{where}: unknown provider type '{clean(cells['category'])}', so it was left out"))
        else:
            home = read_home(cells, category, lambda message: result.problems.append((category, f"{where}: {message}")))
            # Two homes can differ only by the house number we drop. They aren't duplicates, so number their ids.
            same_id = names.setdefault(home["id"], [])
            if (full_name := clean(cells["name"]).lower()) not in same_id:
                same_id.append(full_name)
            if place_in_line := same_id.index(full_name):
                home["id"] += f"-{place_in_line + 1}"
            result.homes.append(home)

    if not result.homes:
        raise PipelineError("The sheet has headers but no homes.")
    return result
