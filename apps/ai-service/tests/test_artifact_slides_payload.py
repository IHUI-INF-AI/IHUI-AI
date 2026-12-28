from __future__ import annotations


def test_slides_accepts_bare_array_and_wraps_deck() -> None:
    from app.tools.artifact_tools import _normalize_payload

    err, normalized = _normalize_payload(
        "slides",
        '[{"title":"封面","bullets":["年度成绩"]}]',
    )
    assert err is None
    assert normalized == '{"slides":[{"title":"封面","bullets":["年度成绩"]}]}'


def test_slides_repairs_common_json_noise() -> None:
    from app.tools.artifact_tools import _normalize_payload

    err, normalized = _normalize_payload(
        "slides",
        '```json\n{"slides":[{"title":"封面","bullets":["年度成绩"],}{"title":"计划","bullets":"明年计划"}]}\n```',
    )
    assert err is None
    assert normalized is not None
    assert '"title":"计划"' in normalized
    assert '"bullets":["明年计划"]' in normalized


def test_slides_accepts_python_literal_like_object() -> None:
    from app.tools.artifact_tools import _normalize_payload

    err, normalized = _normalize_payload(
        "slides",
        "{'slides': [{'title': '封面', 'bullets': ['成绩']}]}",
    )
    assert err is None
    assert normalized is not None
    assert '"title":"封面"' in normalized