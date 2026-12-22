import copy

import pytest

from pipeline import PipelineError
from pipeline.extract import read_workbook
from pipeline.validate import check, find_problems, remove_duplicates

from .conftest import SAMPLE

HOMES = read_workbook(SAMPLE).homes


@pytest.fixture
def homes():
    return copy.deepcopy(HOMES)


def test_the_real_list_passes(homes):
    assert remove_duplicates(homes) == (homes, [])
    assert find_problems(homes) == []
    check(homes, [], previous_homes=homes)


def test_exact_duplicate_is_dropped_and_reported(homes):
    kept, problems = remove_duplicates(homes + [copy.deepcopy(homes[0])])
    assert kept == homes
    assert "listed twice with the same details" in problems[0][1]


def test_when_two_entries_disagree_the_newest_update_wins(homes):
    older = {**homes[0], "availableBeds": 0, "updatedOn": "2020-01-01"}
    newer = {**homes[0], "availableBeds": 1, "updatedOn": "2030-01-01"}
    assert remove_duplicates([homes[0], older])[0] == [homes[0]]
    kept, problems = remove_duplicates([homes[0], newer])
    assert kept == [newer]
    assert "listed twice with different details" in problems[0][1]


def test_missing_critical_fields_are_reported(homes):
    homes = [home for home in homes if home["category"] == "adult-24-hour"][:3]
    homes[0]["county"] = None
    homes[1]["availableBeds"] = None
    homes[2].update(availableBeds=5, licensedBeds=3)
    messages = [message for _, message in find_problems(homes)]
    assert [message.split(": ")[1] for message in messages] == [
        "county is missing", "number of open beds is missing", "5 open beds but only 3 licensed"]


def test_a_few_typos_do_not_block_an_update(homes):
    check(homes, [("adult-24-hour", "typo")] * 3 + [("supported-living", "typo")] * 3, homes)


def test_many_bad_rows_stop_the_update(homes):
    with pytest.raises(PipelineError, match="13 problems in 239 rows"):
        check(homes, [("adult-24-hour", "bad row")] * 13, homes)


def test_a_big_drop_stops_the_update(homes):
    shorter = [home for home in homes if home["category"] != "adult-24-hour"] + homes[:100]
    with pytest.raises(PipelineError, match="adult-24-hour went from 239 homes to"):
        check(shorter, [], homes)


def test_a_big_jump_stops_the_update(homes):
    fewer = [home for home in homes if home["category"] != "adult-24-hour"] + homes[:100]
    with pytest.raises(PipelineError, match="adult-24-hour went from"):
        check(homes, [], fewer)


def test_a_category_that_disappears_stops_the_update(homes):
    with pytest.raises(PipelineError, match="supported-living went from 17 homes to 0"):
        check([home for home in homes if home["category"] != "supported-living"], [], homes)


def test_a_big_change_can_be_accepted_by_hand(homes):
    check(homes[:50], [], homes, accept_count_change=True)


def test_normal_ups_and_downs_pass(homes):
    check(homes[15:], [], homes)
    check(homes, [], homes[15:])
