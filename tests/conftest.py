"""Shared test helpers. Every test starts from a saved copy of the state's real workbook, never a live download."""
from pathlib import Path

import openpyxl
import pytest

SAMPLE = Path(__file__).parent / "fixtures" / "vacancy-report-2026-12-11.xlsx"
SHEET = "Vacancy Report"


@pytest.fixture
def edited(tmp_path):
    """Copy the sample, change it, and return the path: edited(lambda sheet: ...)"""
    def make(change, name="edited.xlsx"):
        workbook = openpyxl.load_workbook(SAMPLE)
        change(workbook[SHEET])
        path = tmp_path / name
        workbook.save(path)
        return path
    return make


def column(sheet, header):
    """Column number for one of the state's headers."""
    return next(cell.column for cell in sheet[2] if " ".join(str(cell.value).split()) == header)
