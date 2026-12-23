import json
import re
import zipfile
from collections import Counter

import openpyxl
import pytest

from pipeline import PipelineError
from pipeline.extract import COUNTIES, county, genders, has_nurse, languages, place, public_name, read_workbook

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


def test_every_home_is_in_a_real_county(sample):
    assert len(COUNTIES) == 36
    assert {home["county"] for home in sample.homes} <= set(COUNTIES.values())


@pytest.mark.parametrize("written, expected", [
    ("multnomah", "Multnomah"), ("Multnomah County", "Multnomah"), ("HOOD RIVER", "Hood River"), (" Clackamas, ", "Clackamas"),
    ("Multnohma", "Multnohma"), (None, None)])
def test_county_spellings(written, expected):
    assert county(written) == expected


@pytest.mark.parametrize("written, expected", [
    ("HILLSBORO", "Hillsboro"), ("Dallas,", "Dallas"), ("MCMINNVILLE", "McMinnville"), ("Oregon City", "Oregon City"), (" ", None)])
def test_city_spellings(written, expected):
    assert place(written) == expected


@pytest.mark.parametrize("written, expected", [
    ("Yes, RN", True), ("None on staff currently", False), ("None, but has CNA", False), ("No", False),
    ("Not indicated", None), ("N/A", None), (None, None)])
def test_nurse_is_only_a_no_when_the_home_said_no(written, expected):
    assert has_nurse(written) is expected


def test_genders():
    assert genders("F\nM\nNB") == ["F", "M", "NB"]
    assert genders("Not indicated") is None
    with pytest.raises(ValueError, match="none of F, M, NB or T"):
        genders("Anyone")


def test_contact_details_typed_into_other_fields_are_dropped():
    assert languages("English\nSpanish, call 503-555-0100 or (503) 555.0100") == (["English", "Spanish"], "English, Spanish, call or")
    assert languages("English owner@example.com")[1] == "English"
    assert public_name("Example Home 503-555-0100 - 12345 Oak") == "Example Home - Oak"


@pytest.mark.parametrize("written, expected", [
    ("Example Home - 928 179th", "Example Home - 179th"), ("Example Home 12345 SE Main", "Example Home SE Main"),
    ("Example Home 1234 E Main", "Example Home E Main"),
    ("Example 24/7 Care - NE 25th", "Example 24/7 Care - NE 25th"), ("Example INC #3 - Burnside 2", "Example INC #3 - Burnside 2")])
def test_house_numbers_are_dropped_and_street_names_stay(written, expected):
    assert public_name(written) == expected


def test_homes_that_differ_only_by_house_number_are_both_kept(edited):
    def two_neighbors(sheet):
        for row, name in ((3, "Example LLC - 123 Oak"), (4, "Example LLC - 125 Oak")):
            sheet.cell(row, column(sheet, "Provider Name")).value = name
            sheet.cell(row, column(sheet, "Provider Type")).value = "Adult Foster Care"
            sheet.cell(row, column(sheet, "Site City")).value = "Portland"
    result = read_workbook(edited(two_neighbors))
    assert [home["id"] for home in result.homes[:2]] == [
        "adult-foster-home-example-llc-oak-portland", "adult-foster-home-example-llc-oak-portland-2"]
    assert "123" not in json.dumps(result.homes[:2])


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


def test_unknown_codes_become_null_and_are_reported(edited):
    def change(sheet):
        sheet.cell(3, column(sheet, "Accessiblity")).value = "A9"
        sheet.cell(3, column(sheet, "Medical Expertise")).value = "M7"
    result = read_workbook(edited(change))
    assert result.homes[0]["accessibility"] is None and result.homes[0]["supportRatings"]["medical"] is None
    assert [message.split(": ", 1)[1] for _, message in result.problems] == [
        "Medical Expertise: 'M7' isn't a rating like M1", "Accessiblity: 'A9' isn't one of A0, A1, A2"]


def test_damaged_sheet_inside_a_real_excel_file(tmp_path):
    with zipfile.ZipFile(SAMPLE) as good, zipfile.ZipFile(tmp_path / "damaged.xlsx", "w") as damaged:
        for name in good.namelist():
            content = good.read(name)
            damaged.writestr(name, content[:len(content) // 2] if name == "xl/worksheets/sheet1.xml" else content)
    with pytest.raises(PipelineError, match="isn't a readable Excel workbook"):
        read_workbook(tmp_path / "damaged.xlsx")


def test_unknown_provider_type_is_left_out_and_reported(edited):
    def change(sheet):
        sheet.cell(3, column(sheet, "Provider Type")).value = "Host Home"
    result = read_workbook(edited(change))
    assert len(result.homes) == 298
    assert "unknown provider type 'Host Home'" in result.problems[0][1]
