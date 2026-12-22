import io
import json
import urllib.error

import pytest

from pipeline import download as downloader
from pipeline import sync

from .conftest import SAMPLE, column


@pytest.fixture
def output(tmp_path):
    return tmp_path / "data" / "vacancies.json"


@pytest.fixture
def published(output):
    """A good list is already on the site."""
    assert sync.main(["--file", str(SAMPLE)], output) == 0
    return output


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def test_saves_the_dataset(published):
    data = load(published)
    assert data["source"]["publishedOn"] == "2026-12-11"
    assert data["syncedAt"].endswith("Z")
    assert len(data["homes"]) == 299
    assert len({home["id"] for home in data["homes"]}) == 299


def test_same_list_changes_nothing(published):
    before = published.read_bytes()
    assert sync.main(["--file", str(SAMPLE)], published) == 0
    assert published.read_bytes() == before


def test_new_list_is_saved_and_new_homes_are_dated(published, edited):
    def next_list(sheet):
        sheet["B1"] = "Updated: 12.26.26"
        sheet.cell(3, column(sheet, "Provider Name")).value = "Renamed for this test"
        sheet.cell(4, column(sheet, "Current Vacancies")).value = 2
    assert sync.main(["--file", str(edited(next_list))], published) == 0
    data = load(published)
    assert data["source"]["publishedOn"] == "2026-12-26"
    assert [home["providerName"] for home in data["homes"] if home["firstListedOn"] == "2026-12-26"] == ["Renamed for this test"]
    assert next(home for home in data["homes"] if home["providerName"].startswith("Ababa"))["availableBeds"] == 2


def rename_column(sheet):
    sheet.cell(2, column(sheet, "Current Vacancies")).value = "Openings"


def lose_most_rows(sheet):
    sheet.delete_rows(50, sheet.max_row)


def scramble_numbers(sheet):
    for row in range(3, 60):
        sheet.cell(row, column(sheet, "Current Vacancies")).value = "see website"


@pytest.mark.parametrize("damage", [rename_column, lose_most_rows, scramble_numbers])
def test_bad_workbook_never_replaces_good_data(published, edited, damage, caplog):
    before = published.read_bytes()
    assert sync.main(["--file", str(edited(damage))], published) == 1
    assert published.read_bytes() == before
    assert "The site keeps the last good list." in caplog.text


def test_file_that_is_not_excel(published, tmp_path):
    before = published.read_bytes()
    (tmp_path / "page.xlsx").write_text("<html>Access denied</html>")
    assert sync.main(["--file", str(tmp_path / "page.xlsx")], published) == 1
    assert published.read_bytes() == before


def test_big_change_goes_through_when_accepted(published, edited):
    path = str(edited(lose_most_rows))
    assert sync.main(["--file", path, "--accept-count-change"], published) == 0
    assert len(load(published)["homes"]) == 47


def fake_site(monkeypatch, answer):
    def respond(request, timeout):
        if isinstance(answer, Exception):
            raise answer
        return io.BytesIO(answer)
    monkeypatch.setattr(downloader.urllib.request, "urlopen", respond)
    monkeypatch.setattr(downloader.time, "sleep", lambda seconds: None)


def test_download_works(output, monkeypatch):
    fake_site(monkeypatch, SAMPLE.read_bytes())
    assert sync.main([], output) == 0
    assert len(load(output)["homes"]) == 299


@pytest.mark.parametrize("answer", [
    urllib.error.HTTPError("url", 403, "Forbidden", {}, None),
    urllib.error.URLError("no connection"),
    b"<html>Please wait</html>" * 1000,
    SAMPLE.read_bytes()[:5000],
], ids=["blocked", "offline", "web page instead of a file", "cut off"])
def test_failed_download_keeps_the_last_good_list(published, monkeypatch, answer):
    before = published.read_bytes()
    fake_site(monkeypatch, answer)
    assert sync.main([], published) == 1
    assert published.read_bytes() == before


def test_failures_are_shown_on_github(published, tmp_path, monkeypatch, capsys):
    monkeypatch.setenv("GITHUB_ACTIONS", "true")
    monkeypatch.setenv("GITHUB_STEP_SUMMARY", str(tmp_path / "summary.md"))
    (tmp_path / "page.xlsx").write_text("not a workbook")
    sync.main(["--file", str(tmp_path / "page.xlsx")], published)
    assert "::error title=Vacancy sync failed::" in capsys.readouterr().out
    assert "❌" in (tmp_path / "summary.md").read_text(encoding="utf-8")
