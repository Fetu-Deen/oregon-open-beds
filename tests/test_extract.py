import json
import re
from collections import Counter

import openpyxl
import pytest

from pipeline import PipelineError
from pipeline.extract import read_workbook

from .conftest import SAMPLE, column


@pytest.fixture(scope="module")
def sample():
    return read_workbook(SAMPLE)


def find(extract, start):
    return next(home for home in extract.homes if home["providerName"].startswith(start))


def test_reads_every_home_and_keeps_types_apart(sample):
    assert Counter(home["category"] for home in sample.homes) == {
        "adult-24-hour": 239, "adult-foster-home": 43, "supported-living": 17}
    assert sample.problems == []


def test_uses_the_states_own_publication_date(sample):
    assert sample.published_on == "2026-12-11"


def test_one_home_matches_the_workbook(sample):
    assert find(sample, "Ababa Residential Service LLC") == {
        "id": "adult-24-hour-ababa-residential-service-llc-ne-25th-gresham",
        "providerName": "Ababa Residential Service LLC - NE 25th",
        "category": "adult-24-hour",
        "county": "Multnomah",
        "city": "Gresham",
        "availableBeds": 3,
        "licensedBeds": 3,
        "currentResidents": None,
        "supportRatings": {"medical": 2, "behavior": 1, "memoryCare": 1, "mentalHealth": 1, "recovery": 0},
        "languages": ["English"],
        "languagesReported": "English",
        "gendersSupported": ["F", "M", "NB", "T"],
        "accessibility": "A2",
        "nurseOnStaff": False,
        "updatedOn": "2026-09-18",
    }


def test_missing_values_stay_missing(sample):
    prairie = find(sample, "Community Services Inc.- Prairie Terrace")  # beds blank, capacity "N/A"
    assert prairie["availableBeds"] is None and prairie["licensedBeds"] is None
    assert find(sample, "Dungarvin OR LLC - Linn Co")["city"] is None
    assert all(home["currentResidents"] is None for home in sample.homes)


def test_languages_are_normalized_but_the_original_is_kept(sample):
    home = find(sample, "Harena Care - 179th")  # written as "Afann Oromo, Arharic"
    assert home["languages"] == ["English", "Amharic", "Oromo"]
    assert home["languagesReported"] == "English, Afann Oromo, Arharic"


def test_no_contact_details_or_house_numbers(sample):
    everything = json.dumps(sample.homes)
    assert "@" not in everything
    assert not re.search(r"\d{3}[-. ]\d{3}[-. ]\d{4}", everything)
    assert find(sample, "Chirri Care")["providerName"] == "Chirri Care, LLC - 179th"


def test_finds_columns_by_name_when_they_move(edited, sample):
    moved = read_workbook(edited(lambda sheet: sheet.insert_cols(2)))
    assert moved.homes == sample.homes


@pytest.mark.parametrize("header", ["Current Vacancies", "Provider Type", "County Name"])
def test_missing_column_stops_and_is_named(edited, header):
    path = edited(lambda sheet: sheet.delete_cols(column(sheet, header)))
    with pytest.raises(PipelineError, match=f"Missing columns: {header}"):
        read_workbook(path)


def test_missing_sheet(tmp_path):
    workbook = openpyxl.load_workbook(SAMPLE)
    workbook["Vacancy Report"].title = "Sheet1"
    workbook.save(tmp_path / "renamed.xlsx")
    with pytest.raises(PipelineError, match="No 'Vacancy Report' sheet"):
        read_workbook(tmp_path / "renamed.xlsx")


def test_empty_workbook(tmp_path):
    workbook = openpyxl.Workbook()
    workbook.active.title = "Vacancy Report"
    workbook.save(tmp_path / "empty.xlsx")
    with pytest.raises(PipelineError, match="empty"):
        read_workbook(tmp_path / "empty.xlsx")


def test_headers_but_no_homes(edited):
    path = edited(lambda sheet: sheet.delete_rows(3, sheet.max_row))
    with pytest.raises(PipelineError, match="no homes"):
        read_workbook(path)


def test_missing_publication_date(edited):
    def blank(sheet):
        sheet["B1"] = None
    with pytest.raises(PipelineError, match="publication date"):
        read_workbook(edited(blank))


@pytest.mark.parametrize("bad", ["three", "-1", "2.5", "1 or 2"])
def test_invalid_number_becomes_null_and_is_reported(edited, bad):
    def change(sheet):
        sheet.cell(3, column(sheet, "Current Vacancies")).value = bad
    result = read_workbook(edited(change))
    assert result.homes[0]["availableBeds"] is None
    assert result.problems == [("adult-foster-home", f"Row 3 (A+ Care - Freeman Rd): Current Vacancies: '{bad}' isn't a whole number")]


def test_unknown_provider_type_is_left_out_and_reported(edited):
    def change(sheet):
        sheet.cell(3, column(sheet, "Provider Type")).value = "Host Home"
    result = read_workbook(edited(change))
    assert len(result.homes) == 298
    assert "unknown provider type 'Host Home'" in result.problems[0][1]
