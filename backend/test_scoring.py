# test_scoring.py
# Tests for the scoring and optimization logic from Day 5-6.
# Run with: python -m pytest

from typing import get_type_hints

import pytest
from pydantic import TypeAdapter, ValidationError

from main import (
    OptimizeRequest,
    UserCreate,
    recommend,
    budget_match,
    interest_match,
    location_match,
    duration_match,
    score_program,
    housing_fit_score,
    optimize_selection,
)


# --- budget_match ---
# Tests the affordability scoring: 0 if over budget, otherwise higher score
# the cheaper the program is relative to the budget.

def test_budget_match_within_budget():
    # cost is exactly half the budget -> should score 0.5
    assert budget_match(1000, 2000) == 0.5

def test_budget_match_slightly_over_budget():
    # a small overage now receives partial credit instead of a hard zero
    result = budget_match(2200, 2000)
    assert abs(result - 0.2) < 0.0001
    # abs(result - 0.2) checks how far off the actual result is from 0.2,
    # and we accept anything within a tiny tolerance (0.0001) as "correct" —
    # this is the standard way to compare floats in any language, not just Python

def test_budget_match_slightly_over_budget_gets_partial_credit():
    # 10% over budget -> should get SOME credit now, not a hard zero
    result = budget_match(2200, 2000)
    assert result > 0
    assert result < 0.3

def test_budget_match_heavily_over_budget():
    # large overages still fall to zero
    assert budget_match(3000, 2000) == 0.0

def test_budget_match_exact_budget():
    # cost equals budget exactly -> uses the whole thing, score should be 0
    assert budget_match(2000, 2000) == 0.0


# --- interest_match ---
# Tests how much a program's tags overlap with the user's stated interests.

def test_interest_match_full_overlap():
    # every user interest is present in the program's tags -> perfect score
    assert interest_match(["stem", "research"], ["stem"]) == 1.0

def test_interest_match_no_overlap():
    # no shared tags at all -> zero
    assert interest_match(["business"], ["stem"]) == 0.0

def test_interest_match_no_preference_stated():
    # user gave no interests at all -> neutral score, not a penalty
    assert interest_match(["stem"], []) == 0.5


# --- location_match ---
# Tests the binary yes/no location check.

def test_location_match_in_preferred_areas():
    assert location_match("Sinchon", ["Sinchon", "Gwanak"]) == 1.0

def test_location_match_not_in_preferred_areas():
    assert location_match("Anam", ["Sinchon", "Gwanak"]) == 0.0

def test_location_match_no_preference_stated():
    # no preferred areas given -> neutral, not penalized
    assert location_match("Anam", []) == 0.5


# --- duration_match ---
# Tests how close a program's length is to what the user wants.

def test_duration_match_exact():
    # exact match -> perfect score
    assert duration_match(6, 6) == 1.0

def test_duration_match_never_goes_negative():
    # wildly mismatched duration should floor at 0, never go negative
    result = duration_match(24, 1)
    assert result >= 0


# --- optimize_selection ---
# Integration-style tests: check the optimizer's actual guarantees,
# not just individual math functions in isolation.

def test_optimizer_never_exceeds_budget():
    programs = [
        {"id": 1, "name": "A", "cost": 1000000, "duration_months": 6, "location": "Sinchon", "tags": ["stem"]},
        {"id": 2, "name": "B", "cost": 2000000, "duration_months": 6, "location": "Gwanak", "tags": ["business"]},
    ]
    housing = [
        {"id": 1, "type": "Goshiwon", "monthly_cost": 400000, "location": "Sinchon"},
        {"id": 2, "type": "Studio", "monthly_cost": 1000000, "location": "Gangnam"},
    ]
    user = {
        "budget": 5000000, "total_budget": 5000000, "duration_months": 6,
        "interests": ["stem"], "preferred_areas": ["Sinchon"],
    }

    results = optimize_selection(user, programs, housing)

    assert len(results) > 0  # at least one affordable combo should exist
    for combo in results:
        assert combo["total_cost"] <= user["total_budget"]  # EVERY returned combo must respect budget

def test_optimizer_returns_empty_when_nothing_fits():
    programs = [{"id": 1, "name": "A", "cost": 5000000, "duration_months": 6, "location": "Sinchon", "tags": ["stem"]}]
    housing = [{"id": 1, "type": "Studio", "monthly_cost": 2000000, "location": "Gangnam"}]
    user = {
        "budget": 100, "total_budget": 100, "duration_months": 6,
        "interests": [], "preferred_areas": [],
    }

    results = optimize_selection(user, programs, housing)
    assert results == []

def test_optimizer_returns_at_most_top_n():
    # with only 2 programs x 2 housing = 4 combos, requesting top 3 should return at most 3, not error
    programs = [
        {"id": 1, "name": "A", "cost": 500000, "duration_months": 6, "location": "Sinchon", "tags": ["stem"]},
        {"id": 2, "name": "B", "cost": 600000, "duration_months": 6, "location": "Gwanak", "tags": ["business"]},
    ]
    housing = [
        {"id": 1, "type": "Goshiwon", "monthly_cost": 300000, "location": "Sinchon"},
        {"id": 2, "type": "Studio", "monthly_cost": 400000, "location": "Gangnam"},
    ]
    user = {
        "budget": 5000000, "total_budget": 5000000, "duration_months": 6,
        "interests": [], "preferred_areas": [],
    }

    results = optimize_selection(user, programs, housing)
    assert len(results) <= 3
    # confirm results are actually sorted highest-score-first
    scores = [c["score"] for c in results]
    assert scores == sorted(scores, reverse=True)


# --- input limits ---
# The scoring divides by budget and duration, so 0 or less must be rejected up front.

@pytest.mark.parametrize("bad", [0, -1])
@pytest.mark.parametrize("model, budget_field", [(OptimizeRequest, "total_budget"), (UserCreate, "budget")])
@pytest.mark.parametrize("bad_field", ["budget", "duration"])
def test_request_bodies_reject_zero_and_negative(model, budget_field, bad_field, bad):
    values = {budget_field: 1000, "duration_months": 6}
    model(**values)  # valid values are accepted
    values[budget_field if bad_field == "budget" else "duration_months"] = bad
    with pytest.raises(ValidationError):
        model(**values)

@pytest.mark.parametrize("bad", [0, -1])
@pytest.mark.parametrize("param", ["budget", "duration_months"])
def test_recommend_params_reject_zero_and_negative(param, bad):
    allowed = TypeAdapter(get_type_hints(recommend, include_extras=True)[param])
    assert allowed.validate_python(6) == 6
    with pytest.raises(ValidationError):
        allowed.validate_python(bad)
