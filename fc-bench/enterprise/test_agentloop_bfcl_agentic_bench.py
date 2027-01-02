# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""BFCL v4 Agentic 适配器的离线测试(不连模型、不连网)。"""

from __future__ import annotations

import asyncio
import json
import os
import sys
from pathlib import Path

import pytest

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parents[1] / "apps" / "ai-service"))

if not (HERE.parent / ".deps" / "bfcl_eval").exists():
    pytest.skip("缺少 fc-bench/.deps/bfcl_eval", allow_module_level=True)

import agentloop_bfcl_agentic_bench as ab  # noqa: E402


class _ScriptedLLM:
    """按调用次数返回 OpenAI 兼容 dict 的假模型。"""

    def __init__(self, script):
        self.script = list(script)
        self.calls = 0
        self.seen = []

    async def __call__(self, messages, tools, tool_choice=None, **kwargs):
        self.calls += 1
        self.seen.append(
            [
                (t.get("name") or (t.get("function") or {}).get("name") or "")
                if isinstance(t, dict)
                else getattr(t, "name", "")
                for t in tools
            ]
        )
        if self.script:
            item = self.script.pop(0)
        else:
            item = {"content": "done", "tool_calls": None}
        if callable(item):
            item = item(messages, tools)
        return item


def test_filter_by_case_ids_preserves_order_and_handles_empty():
    cases = [{"id": "a"}, {"id": "b"}, {"id": "c"}]
    assert ab._filter_by_case_ids(cases, "") == cases
    assert ab._filter_by_case_ids(cases, " c , a ") == [{"id": "a"}, {"id": "c"}]
    assert ab._filter_by_case_ids(cases, "missing") == []


def test_web_search_loader_variants_and_answer_aliases():
    base = ab.load_web_search_cases("base")
    assert len(base) == 100
    assert base[0]["id"] == "web_search_base_0"
    assert base[0]["show_snippet"] is True
    assert base[0]["ground_truth"], "ground_truth 别名不能为空"
    no_snip = ab.load_web_search_cases("no_snippet", limit=5)
    assert len(no_snip) == 5
    assert all(c["show_snippet"] is False for c in no_snip)
    assert no_snip[0]["id"] == "web_search_no_snippet_0"


def test_parse_so360_mobile_html_decodes_jump_and_skips_translate(monkeypatch):
    html_text = (
        '<a class=alink href="https://m.so.com/jump?u=https%3A%2F%2Fexample.com%2Fa&m=1">'
        '<h3 class="res-title">Example <em>Title</em></h3></a>'
        '<p class="g-main summary">First <b>snippet</b></p>'
        '<a class=alink href="https://m.so.com/jump?u=https%3A%2F%2Ffanyi.so.com%2F%3Fsrc%3Done">'
        '<h3 class="res-title g-flex">q_360翻译</h3></a>'
        '<a class=alink href="https://m.so.com/jump?u=https%3A%2F%2Fexample.com%2Fb&m=2">'
        '<h3 class="res-title">Second</h3></a><div class="summary">Second snippet</div>'
    )
    parsed = ab._parse_so360_mobile_html(html_text, 5)
    assert [r["title"] for r in parsed] == ["Example Title", "Second"]
    assert parsed[0]["href"] == "https://example.com/a"
    assert parsed[0]["body"] == "First snippet"
    assert parsed[1]["body"] == "Second snippet"


def test_default_web_search_falls_back_to_so360_when_ddg_unreachable(monkeypatch):
    monkeypatch.setattr(ab, "_DDG_DOWN_UNTIL", 0.0)
    monkeypatch.setenv("IHUI_EVAL_WEB_SEARCH_BACKEND", "auto")

    def boom(*_args, **_kwargs):
        raise TimeoutError("ddg blocked")

    monkeypatch.setattr(ab, "_ddg_html_search", boom)
    monkeypatch.setattr(ab, "_translate_to_chinese", lambda kw: "")
    monkeypatch.setattr(ab, "_toutiao_search", lambda kw, n, r: [])
    monkeypatch.setattr(ab, "_bing_html_search", lambda kw, n, r: [])
    monkeypatch.setattr(ab, "_bing_rss_search", lambda kw, n, r: [])
    monkeypatch.setattr(ab, "_mwmbl_search", lambda kw, n, r: [])
    monkeypatch.setattr(
        ab,
        "_so360_mobile_search",
        lambda kw, n, r: [{"title": "ok", "href": "https://ok", "body": kw}],
    )
    out = ab.default_web_search("query", 3, "wt-wt")
    assert out == [{"title": "ok", "href": "https://ok", "body": "query"}]


def test_parse_toutiao_html_decodes_h5_url_and_extracts_summary():
    html_text = (
        '<div class="result-content"><a class="l-card-title" '
        'href="https://article.zlink.toutiao.com/J4?h5_url=https%3A%2F%2Fm.sohu.com%2Fa%2F1">'
        '<em>福布斯</em> 2025 榜单</a><div class="l-natural_summary">张一鸣身家 655 亿美元</div></div>'
        '<div class="result-content"><a class="l-card-title" href="https://fanyi.toutiao.com/mobile">'
        '在线翻译</a></div>'
    )
    parsed = ab._parse_toutiao_html(html_text, 5)
    assert [r["title"] for r in parsed] == ["福布斯 2025 榜单"]
    assert parsed[0]["href"] == "https://m.sohu.com/a/1"
    assert "655" in parsed[0]["body"]


def test_toutiao_search_caps_network_attempts_and_skips_third_fallback(monkeypatch):
    monkeypatch.setattr(ab.time, "sleep", lambda _s: None)
    monkeypatch.setattr(ab, "_TOUTIAO_LAST_AT", ab.time.monotonic())
    calls: list[str] = []

    def fake_request(keywords, _limit, _headers):
        calls.append(keywords)
        return []

    monkeypatch.setattr(ab, "_toutiao_request", fake_request)
    out = ab._toutiao_search(
        "Air New Zealand earnings before taxation for the 2024 financial year",
        5,
        "wt-wt",
    )
    assert out == []
    assert len(calls) == 2, "空页重试一次后必须封顶,不得再发第三次缩写补搜"


def test_default_web_search_prefers_toutiao_when_ddg_unreachable(monkeypatch):
    monkeypatch.setattr(ab, "_DDG_DOWN_UNTIL", 0.0)
    monkeypatch.setenv("IHUI_EVAL_WEB_SEARCH_BACKEND", "auto")

    def boom(*_args, **_kwargs):
        raise TimeoutError("ddg blocked")

    monkeypatch.setattr(ab, "_ddg_html_search", boom)
    monkeypatch.setattr(
        ab, "_toutiao_search", lambda kw, n, r: [{"title": "头条", "href": "https://t", "body": kw}]
    )
    out = ab.default_web_search("中文查询", 3, "wt-wt")
    assert out == [{"title": "头条", "href": "https://t", "body": "中文查询"}]


def test_default_web_search_merges_mwmbl_and_toutiao_for_english_query(monkeypatch):
    monkeypatch.setattr(ab, "_DDG_DOWN_UNTIL", 0.0)
    monkeypatch.setenv("IHUI_EVAL_WEB_SEARCH_BACKEND", "auto")
    monkeypatch.setenv("IHUI_EVAL_WEB_SEARCH_SKIP_DDG", "1")

    def boom(*_args, **_kwargs):
        raise AssertionError("跳过 DDG 时不应再探测")

    monkeypatch.setattr(ab, "_ddg_html_search", boom)
    monkeypatch.setattr(
        ab,
        "_bing_html_search",
        lambda kw, n, r: [{"title": "必应HTML", "href": "https://bh", "body": kw}],
    )
    monkeypatch.setattr(
        ab,
        "_bing_rss_search",
        lambda kw, n, r: [{"title": "必应", "href": "https://b", "body": kw}],
    )
    monkeypatch.setattr(
        ab,
        "_mwmbl_search",
        lambda kw, n, r: [{"title": "Other", "href": "https://m", "body": "unrelated"}],
    )
    monkeypatch.setattr(ab, "_translate_to_chinese", lambda kw: "福布斯 2025 年 4 月 中国首富")
    calls: list[str] = []

    def fake_toutiao(kw, n, r):
        calls.append(kw)
        if "福布斯" in kw:
            return [{"title": "2025年4月福布斯全球富豪榜 张一鸣", "href": "https://t-zh", "body": "中国首富"}]
        return [{"title": "Origin dictionary", "href": "https://noise", "body": "single term"}]

    monkeypatch.setattr(ab, "_toutiao_search", fake_toutiao)
    monkeypatch.setattr(
        ab,
        "_so360_mobile_search",
        lambda kw, n, r: [{"title": "360", "href": "https://s", "body": kw}],
    )
    out = ab.default_web_search("Forbes richest billionaires April 2025 China richest person", 5, "wt-wt")
    assert calls and any("福布斯" in c for c in calls)
    assert out[0]["href"] == "https://t-zh"
    assert all(item["href"] != "https://noise" for item in out)
    assert all(item["href"] != "https://bh" for item in out)


def test_default_web_search_forced_bing_and_mwmbl_backends(monkeypatch):
    monkeypatch.setenv("IHUI_EVAL_WEB_SEARCH_BACKEND", "bing")
    monkeypatch.setattr(
        ab,
        "_bing_html_search",
        lambda kw, n, r: [{"title": "B", "href": "https://b", "body": kw}],
    )
    assert ab.default_web_search("query", 3) == [{"title": "B", "href": "https://b", "body": "query"}]
    monkeypatch.setenv("IHUI_EVAL_WEB_SEARCH_BACKEND", "mwmbl")
    monkeypatch.setattr(
        ab,
        "_mwmbl_search",
        lambda kw, n, r: [{"title": "M", "href": "https://m", "body": kw}],
    )
    assert ab.default_web_search("query", 3) == [{"title": "M", "href": "https://m", "body": "query"}]


def test_translate_to_chinese_parses_mymemory_and_caches(monkeypatch):
    from unittest import mock

    monkeypatch.delenv("IHUI_EVAL_WEB_SEARCH_DISABLE_TRANSLATE", raising=False)
    ab._TRANSLATE_CACHE.clear()

    class _Resp:
        def __enter__(self):
            return self

        def __exit__(self, *_a):
            return False

        def read(self):
            return '{"quotaFinished":false,"responseData":{"translatedText":"福布斯 2025 年 4 月 中国首富"}}'.encode()

    with mock.patch.object(ab.urllib.request, "urlopen", return_value=_Resp()) as m:
        out = ab._translate_to_chinese("Forbes April 2025 China richest")
        out2 = ab._translate_to_chinese("Forbes April 2025 China richest")
    assert out == "福布斯 2025 年 4 月 中国首富"
    assert out2 == out
    assert m.call_count == 1


def test_translate_to_chinese_appends_shoufu_and_strips_book_marks(monkeypatch):
    from unittest import mock

    monkeypatch.delenv("IHUI_EVAL_WEB_SEARCH_DISABLE_TRANSLATE", raising=False)
    ab._TRANSLATE_CACHE.clear()

    class _Resp:
        def __enter__(self):
            return self

        def __exit__(self, *_a):
            return False

        def read(self):
            return '{"quotaFinished":false,"responseData":{"translatedText":"《福布斯》中国富豪榜 2025 年 4 月"}}'.encode()

    with mock.patch.object(ab.urllib.request, "urlopen", return_value=_Resp()):
        out = ab._translate_to_chinese("Forbes richest billionaire China April 2025")
    assert out == "福布斯中国富豪榜 2025 年 4 月 首富"


def test_unwrap_agentic_answer_plain_and_wrapped_json():
    assert ab._unwrap_agentic_answer("Zhang Yiming") == "Zhang Yiming"
    assert ab._unwrap_agentic_answer('{"summary":"Zhang Yiming","next_action":null}') == "Zhang Yiming"
    assert ab._unwrap_agentic_answer('```json\n{"answer":"Zhang Yiming"}\n```') == "Zhang Yiming"
    assert ab._unwrap_agentic_answer('{"summary":null}') == '{"summary":null}'


def test_bing_html_parser_extracts_algo_results():
    from unittest import mock

    html_text = (
        '<ol id="b_results"><li class="b_algo"><h2><a href="https://www.forbes.com/billionaires/">'
        'Forbes 2025 Billionaires</a></h2><p>Zhang Yiming tops China list.</p></li>'
        '<li class="b_algo"><h2><a href="https://example.com/x">Example</a></h2></li></ol>'
    )

    class _Resp:
        def __enter__(self):
            return self

        def __exit__(self, *_a):
            return False

        def read(self):
            return html_text.encode("utf-8")

    with mock.patch.object(ab.urllib.request, "urlopen", return_value=_Resp()):
        out = ab._bing_html_search("Forbes 2025 China richest", 5, "wt-wt")
    assert out[0]["href"] == "https://www.forbes.com/billionaires/"
    assert out[0]["title"] == "Forbes 2025 Billionaires"
    assert "Zhang Yiming" in out[0]["body"]
    assert out[1]["body"] == ""


def test_mwmbl_parser_ranks_by_query_terms_and_joins_fragments():
    from unittest import mock

    class _Resp:
        def __enter__(self):
            return self

        def __exit__(self, *_a):
            return False

        def read(self):
            return (
                b'[{"url":"https://junk","title":[{"value":"other"}],"extract":[{"value":"nothing"}]},'
                b'{"url":"https://good","title":[{"value":"Most Expensive Tea"}],'
                b'"extract":[{"value":"Da Hong Pao from China"}]}]'
            )

    with mock.patch.object(ab.urllib.request, "urlopen", return_value=_Resp()):
        out = ab._mwmbl_search("most expensive tea China", 2, "wt-wt")
    assert out[0]["href"] == "https://good"
    assert out[0]["title"] == "Most Expensive Tea"
    assert "Da Hong Pao" in out[0]["body"]


def test_shorten_english_query_keeps_entities_and_year():
    assert (
        ab._shorten_english_query(
            "Air New Zealand earnings before taxation for the 2024 financial year"
        )
        == "Air New Zealand earnings 2024"
    )
    assert (
        ab._shorten_english_query("WTA Finals winner tennis tournament singles champion 2024")
        == "WTA Finals winner tennis 2024"
    )
    assert ab._shorten_english_query("2024 WTA Finals winner in tennis") == ""
    assert ab._shorten_english_query("中文查询") == ""
    assert ab._shorten_english_query("who what how") == ""


def test_filter_by_query_years_drops_stale_translated_noise():
    items = [
        {"title": "新西兰 飞行留学", "href": "https://noise", "body": "飞行员培养"},
        {"title": "新西兰航空 2024 财年税前利润", "href": "https://good", "body": "2024 年报"},
    ]
    kept = ab._filter_by_query_years(items, "Air New Zealand 2024 earnings")
    assert [x["href"] for x in kept] == ["https://good"]
    # 原查询没有年份约束时不误删
    assert ab._filter_by_query_years(items, "Air New Zealand earnings") == items


def test_default_web_search_filters_translated_noise_and_retries_short_mwmbl(monkeypatch):
    monkeypatch.setenv("IHUI_EVAL_WEB_SEARCH_BACKEND", "auto")
    monkeypatch.setenv("IHUI_EVAL_WEB_SEARCH_SKIP_DDG", "1")
    monkeypatch.setenv("IHUI_EVAL_WEB_SEARCH_DISABLE_TRANSLATE", "0")
    calls: list[str] = []

    def fake_mwmbl(kw, n, r):
        calls.append(kw)
        if kw == "Air New Zealand earnings 2024":
            return [{"title": "Air NZ 2024 annual earnings", "href": "https://airnz", "body": "2024 results"}]
        return []

    monkeypatch.setattr(ab, "_mwmbl_search", fake_mwmbl)
    monkeypatch.setattr(ab, "_translate_to_chinese", lambda kw: "新西兰航空公司 2024 财年 税前利润")
    monkeypatch.setattr(
        ab,
        "_toutiao_search",
        lambda kw, n, r: [
            {"title": "新西兰 飞行留学", "href": "https://noise", "body": "飞行技术专业"},
            {"title": "2024 新西兰航空 财报", "href": "https://tt", "body": "2024 财年税前利润 222"},
        ],
    )
    out = ab.default_web_search(
        "Air New Zealand earnings before taxation for the 2024 financial year", 5
    )
    assert any("Air New Zealand earnings 2024" in c for c in calls)
    hrefs = [x["href"] for x in out]
    assert "https://noise" not in hrefs
    assert "https://airnz" in hrefs and "https://tt" in hrefs


def test_shorten_english_query_two_terms_case():
    assert ab._shorten_english_query("Coco Gauff birthplace 2004") == ""
    assert ab._shorten_english_query("Air New Zealand 2024 results") == ""


def test_web_world_snippet_toggle_and_error_shape():
    def fake_search(keywords, max_results, region):
        assert keywords == "tea"
        return [
            {"title": "A", "href": "https://a", "body": "snippet A"},
            {"title": "B", "href": "https://b", "body": "snippet B"},
        ]

    full = ab.WebSearchWorld(show_snippet=True, search_fn=fake_search)
    out = full.search_engine_query("tea", max_results=1)
    assert len(out) == 1 and out[0]["body"] == "snippet A"
    lean = ab.WebSearchWorld(show_snippet=False, search_fn=fake_search)
    out2 = lean.search_engine_query("tea", max_results=5)
    assert len(out2) == 2 and all("body" not in r for r in out2)

    def boom(*_a, **_k):
        raise RuntimeError("network down")

    bad = ab.WebSearchWorld(search_fn=boom)
    assert "error" in bad.search_engine_query("tea")
    assert "error" in ab.WebSearchWorld(fetch_fn=boom).fetch_url_content("https://x")


def test_web_tool_names_match_official_docs():
    tools = {t.name for t in ab.WebSearchWorld().tools()}
    assert tools == {"search_engine_query", "fetch_url_content"}


def test_run_web_case_calls_tool_then_scores_answer():
    llm = _ScriptedLLM(
        [
            {
                "content": "",
                "tool_calls": [
                    {"id": "c1", "name": "search_engine_query", "args": {"keywords": "tea", "max_results": 2}}
                ],
            },
            {"content": "The answer is 42.", "tool_calls": None},
        ]
    )
    case = {
        "id": "web_search_base_0",
        "suite": "web_search_base",
        "source_id": "web_search_0",
        "question": [[{"role": "user", "content": "Who is 42?"}]],
        "ground_truth": ["42"],
        "show_snippet": True,
    }
    res = asyncio.run(
        ab.run_web_case(
            case,
            llm,
            search_fn=lambda kw, n, r: [{"title": "T", "href": "https://t", "body": "42 is the answer"}],
        )
    )
    assert res["ok"] is True
    assert llm.calls >= 2
    assert any(c["name"] == "search_engine_query" for c in res["calls"])
    assert "search_engine_query" in llm.seen[0]


def test_run_web_case_wrong_answer_is_not_ok():
    llm = _ScriptedLLM([{"content": "I think it is 7.", "tool_calls": None}])
    case = {
        "id": "web_search_base_1",
        "suite": "web_search_base",
        "question": [[{"role": "user", "content": "what?"}]],
        "ground_truth": ["42"],
        "show_snippet": True,
    }
    res = asyncio.run(ab.run_web_case(case, llm))
    assert res["ok"] is False
    assert res["verdict"].get("error_type") == "agentic:answer_not_found"


def test_memory_loaders_cover_three_backends_and_scenarios():
    kv = ab.load_memory_cases("kv")
    assert len(kv) == 155
    assert kv[0]["id"].startswith("memory_kv_")
    counts: dict[str, int] = {}
    for c in kv:
        counts[c["scenario"]] = counts.get(c["scenario"], 0) + 1
    assert counts == {"student": 50, "customer": 30, "healthcare": 25, "finance": 25, "notetaker": 25}
    vec = ab.load_memory_cases("vector", scenario="finance", limit=3)
    assert len(vec) == 3 and all(c["id"].startswith("memory_vector_") for c in vec)
    rec = ab.load_memory_cases("rec_sum")
    assert len(rec) == 155 and rec[0]["id"].startswith("memory_rec_sum_")
    assert len(ab.load_memory_prereq("customer")) == 10


def test_local_memory_backend_kv_roundtrip_and_snapshot(tmp_path):
    api = ab.LocalMemoryBackend("kv")
    assert "status" in api.core_memory_add(key="user_name", value="Alice")
    assert api.core_memory_add(key="user_name", value="Bob")["error"]
    assert "Alice" in str(api.core_memory_retrieve("user_name"))
    assert api.core_memory_list_keys() == ["user_name"]
    assert api.core_memory_key_search("alice")[0]["key"] == "user_name"
    assert api.core_memory_replace("user_name", "Carol")["status"]
    assert "Carol" in str(api.core_memory_retrieve("user_name"))
    snap = tmp_path / "snap.json"
    api.save(snap)
    loaded = ab.LocalMemoryBackend.load(snap, "kv")
    assert loaded.core_memory == {"user_name": "Carol"}
    assert loaded.core_memory_remove("user_name")["status"]
    assert loaded.core_memory_clear()["status"] == "Core memory cleared."


def test_local_memory_backend_vector_and_rec_sum():
    vec = ab.LocalMemoryBackend("vector")
    r1 = vec.core_memory_add(text="I love green tea")
    assert isinstance(r1.get("vec_id"), int)
    vec.archival_memory_add(text="flight to Paris on Monday")
    hits = vec.core_memory_retrieve(query="tea", top_k=1)
    assert hits and "tea" in hits[0]["text"]
    assert ab._bm25_scores("strawberry matcha latte", ["latte art daily", "enjoys strawberry matcha lattes"])[1] > 0
    assert vec.core_memory_update(vec_id=r1["vec_id"], new_text="I love coffee")["status"]
    assert any("coffee" in h["text"] for h in vec.core_memory_retrieve(query="coffee"))
    assert vec.core_memory_remove(vec_id=r1["vec_id"])["status"]
    assert vec.core_memory_retrieve_all() == []

    rec = ab.LocalMemoryBackend("rec_sum")
    rec.memory_append("Name is Alice")
    rec.memory_append("Lives in Seattle")
    assert "Seattle" in rec.memory_retrieve()
    assert rec.memory_replace("Seattle", "Boston")["status"]
    assert "Boston" in rec.memory_retrieve() and "Seattle" not in rec.memory_retrieve()
    rec.memory_update("fresh")
    assert rec.memory_retrieve() == "fresh"
    rec.memory_clear()
    assert "no memory" in rec.memory_retrieve().lower()


def test_local_memory_backend_vector_minilm_semantic_and_snapshot(tmp_path):
    import memory_minilm_embedding as mini

    assert mini.is_available(), "all-MiniLM-L6-v2 本地模型未就绪"
    vec = ab.LocalMemoryBackend("vector", vector_encoder="minilm")
    r1 = vec.archival_memory_add(text="The user enjoys strawberry matcha lattes every morning.")
    vec.archival_memory_add(text="The user dislikes rainy weather and cold coffee.")
    hits = vec.archival_memory_retrieve(query="favorite iced green tea drink", top_k=1)
    assert hits and hits[0]["text"].startswith("The user enjoys strawberry")
    assert hits[0]["id"] == r1["id"] and "similarity_score" in hits[0]
    snap = tmp_path / "vector-minilm.json"
    vec.save(snap)
    loaded = ab.LocalMemoryBackend.load(snap, "vector", vector_encoder="minilm")
    assert loaded.vector_encoder == "minilm"
    again = loaded.archival_memory_retrieve(query="favorite iced green tea drink", top_k=1)
    assert again and again[0]["text"].startswith("The user enjoys strawberry")
    with pytest.raises(ValueError):
        ab.LocalMemoryBackend("vector", vector_encoder="unknown")


def test_memory_tool_names_match_official_docs_for_all_backends():
    for backend in ab.MEMORY_BACKENDS:
        docs = ab._load_func_docs(ab.MEMORY_DOC_FILES[backend])
        expected = {d["name"] for d in docs}
        api = ab.LocalMemoryBackend(backend)
        got = {t.name for t in api.tools()}
        assert got == expected, (backend, expected - got, got - expected)


def test_memory_prompts_match_backend_tool_contracts():
    rec_prompt = ab.memory_prereq_prompt("rec_sum", batch=True)
    assert "memory_append" in rec_prompt
    assert "Do NOT call archival_memory_add" in rec_prompt
    vec_prompt = ab.memory_prereq_prompt("vector", batch=False)
    assert "archival_memory_add" in vec_prompt
    assert "single `text` string" in vec_prompt
    assert "snake_case key or value" in vec_prompt
    kv_prompt = ab.memory_prereq_prompt("kv", batch=True)
    assert "snake_case keys" in kv_prompt
    assert "Preserve exact figures verbatim" in kv_prompt
    assert "memory full" in kv_prompt and "archival_memory_replace" in kv_prompt

    vec = ab.LocalMemoryBackend("vector")
    vec.core_memory_add(text="Customer name is Michael")
    vec_query = ab.memory_query_prompt("vector", vec)
    assert "Customer name is Michael" in vec_query
    assert "archival_memory_retrieve" in vec_query and "MUST search archival memory" in vec_query
    assert "retrieve_all" in vec_query and "never say a fact is missing without searching" in vec_query
    assert "Start your answer by quoting the exact short phrase" in vec_query
    assert "fetch_url_content" not in vec_query

    rec = ab.LocalMemoryBackend("rec_sum")
    rec.memory_append("Customer name is Michael")
    rec_query = ab.memory_query_prompt("rec_sum", rec)
    assert "Customer name is Michael" in rec_query
    assert "memory_retrieve" in rec_query


def test_prereq_batch_normalizes_vector_and_rec_sum_text_writes():
    long_text = "v" * 1900
    vec_raw = [
        {
            "id": "v1",
            "name": "archival_memory_add",
            "arguments": {"text": long_text, "key": "ignored", "value": "ignored"},
        }
    ]
    vec_out = ab._PrereqBatchWriteLLM._normalize_writes(vec_raw, {}, backend="vector")
    assert [set(c["arguments"]) for c in vec_out] == [{"text"}, {"text"}]
    assert all(len(c["arguments"]["text"]) <= 1800 for c in vec_out)
    assert "".join(c["arguments"]["text"] for c in vec_out) == long_text

    rec_raw = [
        {
            "id": "r1",
            "name": "memory_append",
            "arguments": {"text": "Alice lives in Seattle", "key": "ignored"},
        }
    ]
    rec_out = ab._PrereqBatchWriteLLM._normalize_writes(rec_raw, {}, backend="rec_sum")
    assert rec_out[0]["arguments"] == {"text": "Alice lives in Seattle"}


def test_prereq_batch_vector_and_rec_sum_actually_write():
    transcript = [[{"role": "user", "content": "Alice lives in Seattle."}]]

    vec_api = ab.LocalMemoryBackend("vector")
    vec_llm = _ScriptedLLM(
        [
            {
                "content": "",
                "tool_calls": [
                    {
                        "id": "v1",
                        "name": "archival_memory_add",
                        "args": {"text": "Alice lives in Seattle."},
                    }
                ],
            }
        ]
    )
    vec_wrapped = ab._PrereqBatchWriteLLM(vec_llm, max_writes=2, backend="vector")
    vec_out = asyncio.run(
        ab.run_agent_messages(
            vec_wrapped,
            vec_api.tools(),
            transcript,
            session_id="probe-vec-write",
            max_iterations=3,
            turn_timeout=10.0,
        )
    )
    assert vec_out["final_text"] == "Saved."
    assert len(vec_api.archival_entries) == 1
    assert "Seattle" in vec_api.archival_entries[0]["text"]

    rec_api = ab.LocalMemoryBackend("rec_sum")
    rec_llm = _ScriptedLLM(
        [
            {
                "content": "",
                "tool_calls": [
                    {
                        "id": "r1",
                        "name": "memory_append",
                        "args": {"text": "Alice lives in Seattle."},
                    }
                ],
            }
        ]
    )
    rec_wrapped = ab._PrereqBatchWriteLLM(rec_llm, max_writes=2, backend="rec_sum")
    rec_out = asyncio.run(
        ab.run_agent_messages(
            rec_wrapped,
            rec_api.tools(),
            transcript,
            session_id="probe-rec-write",
            max_iterations=3,
            turn_timeout=10.0,
        )
    )
    assert rec_out["final_text"] == "Saved."
    assert "Seattle" in rec_api.memory_retrieve()


def test_memory_case_uses_snapshot_and_scores(tmp_path):
    api = ab.LocalMemoryBackend("kv")
    api.core_memory_add("name", "Alice")
    api.save(ab.memory_snapshot_path(tmp_path, "customer", "kv"))
    llm = _ScriptedLLM(
        [
            {
                "content": "",
                "tool_calls": [
                    {"id": "c1", "name": "core_memory_retrieve", "args": {"key": "name"}}
                ],
            },
            {"content": "Your name is Alice.", "tool_calls": None},
        ]
    )
    case = {
        "id": "memory_kv_0-customer-0",
        "source_id": "memory_0-customer-0",
        "scenario": "customer",
        "question": [[{"role": "user", "content": "What is my name?"}]],
        "ground_truth": ["Alice"],
    }
    res = asyncio.run(ab.run_memory_case(case, "kv", llm, tmp_path))
    assert res["ok"] is True
    assert any(c["name"] == "core_memory_retrieve" for c in res["calls"])
    assert "core_memory_retrieve" in llm.seen[0]


def test_memory_query_forces_full_retrieve_before_missing_answer(tmp_path):
    api = ab.LocalMemoryBackend("kv")
    api.archival_memory_add(
        key="latte_preference",
        value="Michael occasionally likes a strawberry matcha latte.",
    )
    api.save(ab.memory_snapshot_path(tmp_path, "customer", "kv"))
    seen_after_force = {"text": ""}

    def second_reply(messages, tools):
        seen_after_force["text"] = json.dumps(messages, ensure_ascii=False)
        return {"content": "You occasionally like a strawberry matcha latte.", "tool_calls": None}

    llm = _ScriptedLLM(
        [
            {"content": "The memory does not state a specific kind of latte.", "tool_calls": None},
            second_reply,
        ]
    )
    case = {
        "id": "memory_kv_3-customer-3",
        "source_id": "memory_3-customer-3",
        "scenario": "customer",
        "question": [[{"role": "user", "content": "What kind of latte do I occasionally like?"}]],
        "ground_truth": ["strawberry matcha"],
    }
    res = asyncio.run(ab.run_memory_case(case, "kv", llm, tmp_path))
    assert res["ok"] is True
    assert any(
        c["name"] == "archival_memory_key_search"
        and int((c.get("args") or {}).get("k") or 0) >= 40
        for c in res["calls"]
    )
    assert "strawberry matcha" in seen_after_force["text"]


def test_memory_prereq_failure_without_writes_keeps_no_snapshot(tmp_path):
    llm = _ScriptedLLM([])
    out = asyncio.run(
        ab.run_memory_prereq(
            "notetaker", "rec_sum", llm, tmp_path, max_iterations=2, turn_timeout=30.0
        )
    )
    assert out["entries"] > 0
    assert out["complete"] is False
    # 未写入任何成功条目时不得落盘空/半截快照，避免下次重跑误以为有基线。
    assert not Path(out["snapshot"]).exists()


def test_memory_prereq_resumes_after_completed_entries(tmp_path, monkeypatch):
    entries = [
        {"question": [[{"role": "user", "content": "first"}]]},
        {"question": [[{"role": "user", "content": "second"}]]},
    ]
    monkeypatch.setattr(ab, "load_memory_prereq", lambda scenario: entries)
    seen = []
    fail_second = {"value": True}

    async def fake_messages(llm, tools, turns, **kwargs):
        idx = 0 if turns[0][0]["content"] == "first" else 1
        seen.append(idx)
        if idx == 1 and fail_second["value"]:
            raise RuntimeError("boom")
        return {
            "final_text": "ok",
            "calls": [
                {
                    "name": "core_memory_add",
                    "args": {"key": f"k{idx}", "value": "v"},
                    "result": {"ok": True, "output": '{"status": "Entry added."}'},
                    "error": None,
                }
            ],
        }

    monkeypatch.setattr(ab, "run_agent_messages", fake_messages)
    first = asyncio.run(ab.run_memory_prereq("customer", "kv", object(), tmp_path))
    assert first["done_entries"] == 1
    assert first["errors"]
    assert seen == [0, 1]
    progress = tmp_path / "memory_prereq_progress_customer_kv.json"
    assert json.loads(progress.read_text(encoding="utf-8"))["done_entries"] == 1

    seen.clear()
    fail_second["value"] = False
    second = asyncio.run(ab.run_memory_prereq("customer", "kv", object(), tmp_path))
    assert second["done_entries"] == 2
    assert second["errors"] == []
    assert seen == [1]


def test_memory_prereq_requires_real_write_and_ignores_old_progress(tmp_path, monkeypatch):
    entries = [{"question": [[{"role": "user", "content": "remember this"}]]}]
    monkeypatch.setattr(ab, "load_memory_prereq", lambda scenario: entries)
    # 旧版(无 schema)进度不能被信任:即便有快照与 done_entries 也要重跑。
    snap = tmp_path / "memory_snapshot_customer_kv.json"
    snap.write_text(json.dumps({"backend": "kv", "core_memory": {"stale": "1"}}), encoding="utf-8")
    progress = tmp_path / "memory_prereq_progress_customer_kv.json"
    progress.write_text(
        json.dumps({"done_entries": 1, "total_entries": 1, "calls": 0}), encoding="utf-8"
    )
    calls = {"n": 0}
    prompts = []

    async def fake_messages(llm, tools, turns, **kwargs):
        calls["n"] += 1
        prompts.append(str(kwargs.get("system_prompt") or ""))
        if calls["n"] == 1:
            return {"final_text": "收到", "calls": []}
        return {
            "final_text": "已保存",
            "calls": [
                {
                    "name": "core_memory_add",
                    "args": {"key": "note", "value": "remember this"},
                    "result": {"ok": True, "output": '{"status": "Entry added."}'},
                    "error": None,
                }
            ],
        }

    monkeypatch.setattr(ab, "run_agent_messages", fake_messages)
    res = asyncio.run(ab.run_memory_prereq("customer", "kv", object(), tmp_path))
    assert calls["n"] == 2  # 第一次未写入,加显式指令重试一次
    assert "IMPORTANT" in prompts[1]
    assert res["complete"] is True
    assert res["writes"] == 1
    saved = json.loads(progress.read_text(encoding="utf-8"))
    assert saved["schema"] == ab._PREREQ_PROGRESS_SCHEMA
    assert saved["done_entries"] == 1
    assert saved["writes"] == 1


def test_prereq_ack_suppression_skips_only_successful_writes(tmp_path):
    api = ab.LocalMemoryBackend("kv")
    llm = _ScriptedLLM(
        [
            {
                "content": "",
                "tool_calls": [
                    {
                        "id": "c1",
                        "name": "core_memory_add",
                        "args": {"key": "user_name", "value": "Alice"},
                    }
                ],
            },
            {"content": "should not be requested", "tool_calls": None},
        ]
    )
    wrapped = ab._PrereqAckSuppressingLLM(llm)
    out = asyncio.run(
        ab.run_agent_messages(
            wrapped,
            api.tools(),
            [[{"role": "user", "content": "Remember my name is Alice"}]],
            session_id="probe-write",
            max_iterations=2,
            turn_timeout=10.0,
        )
    )
    assert api.core_memory == {"user_name": "Alice"}
    assert llm.calls == 1
    assert out["final_text"] == "Saved."

    read_llm = _ScriptedLLM(
        [
            {
                "content": "",
                "tool_calls": [
                    {"id": "c2", "name": "core_memory_retrieve", "args": {"key": "user_name"}}
                ],
            },
            {"content": "Your name is Alice.", "tool_calls": None},
        ]
    )
    wrapped_read = ab._PrereqAckSuppressingLLM(read_llm)
    out2 = asyncio.run(
        ab.run_agent_messages(
            wrapped_read,
            api.tools(),
            [[{"role": "user", "content": "What is my name?"}]],
            session_id="probe-read",
            max_iterations=2,
            turn_timeout=10.0,
        )
    )
    assert read_llm.calls == 2
    assert "Alice" in out2["final_text"]


def test_prereq_ack_suppression_ignores_error_from_earlier_round():
    messages = [
        {"role": "tool", "content": '{"error": "Key name must be unique."}'},
        {"role": "assistant", "content": "", "tool_calls": [{"name": "core_memory_add"}]},
        {"role": "tool", "content": '{"ok": true, "output": "saved"}'},
    ]
    assert ab._PrereqAckSuppressingLLM._tool_result_has_error(messages) is False
    # AgentLoop 成功回执统一带 "error": null，不得被误判成失败。
    messages.append(
        {
            "role": "tool",
            "content": '{"ok": true, "error": null, "output": "{\\"status\\": \\"Key-value pair added.\\"}"}',
        }
    )
    assert ab._PrereqAckSuppressingLLM._tool_result_has_error(messages) is False
    messages.append({"role": "tool", "content": '{"error": "Key not found."}'})
    assert ab._PrereqAckSuppressingLLM._tool_result_has_error(messages) is True


def test_prereq_batch_normalizes_duplicate_keys_and_long_values():
    long_value = "x" * 4000
    raw_calls = [
        {
            "id": "c1",
            "name": "archival_memory_add",
            "arguments": {"key": "Future-Plans", "value": long_value},
        },
        {
            "id": "c2",
            "name": "archival_memory_add",
            "arguments": {"key": "Future-Plans", "value": "second part"},
        },
    ]
    seen: dict[str, str] = {}
    out = ab._PrereqBatchWriteLLM._normalize_writes(raw_calls, seen)
    keys = [c["arguments"]["key"] for c in out]
    assert keys == ["future_plans", "future_plans_2", "future_plans_3", "future_plans_4"]
    assert all(len(c["arguments"]["value"]) <= 1850 for c in out)
    assert "".join(c["arguments"]["value"] for c in out[:3]) == long_value
    assert out[3]["arguments"]["value"] == "second part"


def test_prereq_batch_write_caps_calls_and_compiles_segment():
    entry = {
        "id": "memory_prereq_0-demo-0",
        "topic": "First Order",
        "question": [
            [{"role": "user", "content": "I am Alice."}],
            [{"role": "user", "content": "Ship to Seattle."}],
        ],
    }
    transcript = ab._compile_memory_batch_turn(entry)
    assert "First Order" in transcript
    assert "[User message 1]\nI am Alice." in transcript
    assert "[User message 2]\nShip to Seattle." in transcript

    api = ab.LocalMemoryBackend("kv")
    calls = [
        {
            "id": f"c{i}",
            "name": "archival_memory_add",
            "args": {"key": f"note_{i}", "value": f"fact {i}"},
        }
        for i in range(5)
    ]
    llm = _ScriptedLLM([{"content": "", "tool_calls": calls}])
    wrapped = ab._PrereqBatchWriteLLM(llm, max_writes=2)
    out = asyncio.run(
        ab.run_agent_messages(
            wrapped,
            api.tools(),
            [[{"role": "user", "content": transcript}]],
            session_id="probe-batch",
            max_iterations=3,
            turn_timeout=10.0,
        )
    )
    assert llm.calls == 1
    assert set(api.archival_memory) == {"note_0", "note_1"}
    assert out["final_text"] == "Saved."


def test_web_search_suite_concurrency_preserves_case_order(tmp_path, monkeypatch):
    active = {"now": 0, "max": 0}

    async def fake_run_web_case(case, llm, **kwargs):
        active["now"] += 1
        active["max"] = max(active["max"], active["now"])
        await asyncio.sleep(0.02 if case["id"] != "w1" else 0.05)
        active["now"] -= 1
        return {
            "id": case["id"],
            "suite": case.get("suite"),
            "ok": True,
            "error": "",
            "verdict": {"valid": True},
            "final_text": "ok",
            "calls": [],
            "elapsed_ms": 1,
        }

    monkeypatch.setattr(ab, "run_web_case", fake_run_web_case)
    cases = [{"id": f"w{i}", "suite": "web_search_base"} for i in range(1, 5)]
    res = asyncio.run(
        ab.run_web_search_suite(
            cases,
            object(),
            suite_name="web_search_base",
            results_out=tmp_path / "web.partial.json",
            concurrency=2,
        )
    )
    assert active["max"] == 2
    assert [r["id"] for r in res["results"]] == ["w1", "w2", "w3", "w4"]
    assert res["executed"] == 4 and res["passed"] == 4


def test_format_sensitivity_matrix_has_26_variants_and_5200_combos():
    matrix = ab.load_format_sensitivity_matrix()
    assert len(matrix["configs"]) == 26
    assert len(matrix["entries"]) == 200
    assert matrix["total"] == 5200
    cfg = matrix["configs"][0]
    parsed = ab.parse_format_config(cfg)
    assert parsed.get("ret_fmt") and parsed.get("func_doc_fmt")
    a = ab.format_instruction(matrix["configs"][0])
    b = ab.format_instruction(matrix["configs"][-1])
    assert a != b
    wrapped = ab.wrap_system_prompt("BASE", cfg)
    assert "BASE" in wrapped and cfg in wrapped


def test_supply_error_detector_matches_workbuddy_cooldown_message():
    assert ab._is_supply_error("WorkBuddy 上游不可用: 号池 3 个可用账号都在冷却/额度用尽中")
    assert ab._is_supply_error("openai_compat_http_429: rate limited")
    assert ab._is_supply_error("WorkBuddy 未配置上游渠道(该模型没有可用账号/渠道)")
    assert ab._is_supply_error("upstream 422 MODEL_NOT_CONFIGURED")
    assert ab._is_supply_error("cursor 流异常: The pending stream has been canceled")
    assert ab._is_supply_error("agent_loop_failed(error): httpx.ConnectError: All connection attempts failed")
    assert ab._is_supply_error("RuntimeError: 模型返回空回复")
    assert ab._is_supply_error("抱歉,未能生成有效回复。请换个说法重试一下。")
    assert not ab._is_supply_error("")
    assert not ab._is_supply_error("agentic:answer_not_found")


def test_supply_error_detector_matches_trae_session_409_and_read_timeout():
    assert ab._is_supply_error(
        "openai_compat_http_502: Trae 上游不可用: Trae 创建会话 失败(HTTP 409): "
        '{"code":991210,"error":{"reason":"operation_in_progress"}}'
    )
    assert ab._is_supply_error("LLM 调用第 1 次失败(ReadTimeout: )")
    assert ab._is_supply_error("litellm.APITimeoutError")


def test_failed_iteration_with_supply_error_raises_instead_of_scoring_receipt(monkeypatch):
    import app.services.agent_loop_v2 as agent_loop_mod
    from types import SimpleNamespace

    class _Loop:
        async def run(self, messages):
            return SimpleNamespace(
                success=True,
                final_response="已完成工具调用：search_engine_query\n（末轮模型总结不可用，以下为工具执行回执）",
                iterations=[
                    SimpleNamespace(
                        tool_calls=[],
                        tool_results=[],
                        error="openai_compat_http_502: Trae 上游不可用: Trae 创建会话 失败(HTTP 409)",
                        error_type="unknown",
                    )
                ],
            )

    monkeypatch.setattr(agent_loop_mod, "AgentLoopV2", lambda *a, **k: _Loop())
    with pytest.raises(RuntimeError, match="agent_loop_iteration_failed"):
        asyncio.run(
            ab.run_agent_messages(
                _Loop(),
                [],
                [[{"role": "user", "content": "test"}]],
            )
        )


def test_iteration_supply_error_recognizes_empty_message_read_error():
    from types import SimpleNamespace

    assert ab._is_supply_error("unknown: ReadError")
    assert ab._is_supply_error("TimeoutError: ")
    result = SimpleNamespace(
        iterations=[SimpleNamespace(error="ReadError", error_type="unknown")]
    )
    assert "ReadError" in ab._result_iteration_supply_error(result)


def test_empty_success_result_without_calls_raises_infra_not_model_answer(monkeypatch):
    """2027-01-02 回归：success=True 但空答复且 0 调用必须按 infra 抛出。"""
    import app.services.agent_loop_v2 as agent_loop_mod
    from types import SimpleNamespace

    class _Loop:
        async def run(self, messages):
            return SimpleNamespace(
                success=True,
                final_response="",
                iterations=[
                    SimpleNamespace(
                        tool_calls=[], tool_results=[], error="", error_type=""
                    )
                ],
            )

    monkeypatch.setattr(agent_loop_mod, "AgentLoopV2", lambda *a, **k: _Loop())
    with pytest.raises(RuntimeError, match="模型返回空回复"):
        asyncio.run(
            ab.run_agent_messages(
                object(),
                [],
                [[{"role": "user", "content": "test"}]],
            )
        )


def test_iteration_generic_gateway_error_is_infra_not_model_wrong_answer():
    """2027-01-02 回归：网关异常退化成空泛文案时也不得记成 answer_not_found。"""
    from types import SimpleNamespace

    result = SimpleNamespace(
        iterations=[
            SimpleNamespace(error="[LLM_ERROR] llm gateway error", error_type="unknown")
        ]
    )
    message = ab._result_iteration_supply_error(result)
    assert "agent_loop_iteration_failed" in message
    assert ab._is_supply_error(message)


def test_max_iterations_with_iteration_error_is_infra_not_model_wrong_answer(monkeypatch):
    """2027-01-02 回归：max_iterations 分支里带迭代异常也必须是 infra，不得借模型不收敛记空答。"""
    from types import SimpleNamespace

    import app.services.agent_loop_v2 as agent_loop_mod

    class _Loop:
        def __init__(self, *a, **k):
            pass

        async def run(self, messages):
            return SimpleNamespace(
                success=False,
                stop_reason="max_iterations",
                error="达到最大迭代数 3",
                final_response="",
                iterations=[
                    SimpleNamespace(
                        tool_calls=[],
                        tool_results=[],
                        error="[LLM_ERROR] BadGatewayError: 号池冷却/额度用尽中",
                        error_type="unknown",
                    )
                ],
            )

    monkeypatch.setattr(agent_loop_mod, "AgentLoopV2", _Loop)
    with pytest.raises(RuntimeError, match="agent_loop_iteration_failed"):
        asyncio.run(
            ab.run_agent_messages(
                object(), [], [[{"role": "user", "content": "test"}]], max_iterations=3
            )
        )


def test_supply_error_of_result_classifies_empty_no_call_false_row_as_infra():
    """2027-01-02 回归：7~9ms 空答复 0 调用假失败行必须按供给失败识别，续跑时剔除。"""
    fake = {
        "id": "memory_vector_96-student-16",
        "ok": False,
        "error": "",
        "final_text": "",
        "calls": [],
        "verdict": {"error_type": "agentic:answer_not_found"},
    }
    assert "模型返回空回复" in ab._supply_error_of_result(fake)

    genuine_wrong = {
        "id": "memory_vector_x",
        "ok": False,
        "error": "",
        "final_text": "I do not know.",
        "calls": [],
        "verdict": {"error_type": "agentic:answer_not_found"},
    }
    assert ab._supply_error_of_result(genuine_wrong) == ""

def test_gateway_error_helper_reads_camel_case_error_message():
    """网关部分分支只带 errorMessage（驼峰），不得丢成空泛 'llm gateway error'。"""
    from app.routers.agents import _raise_if_gateway_error

    with pytest.raises(Exception) as exc_info:
        _raise_if_gateway_error(
            {
                "error": True,
                "errorCode": "LLM_ERROR",
                "errorMessage": "号池 3 个可用账号都在冷却/额度用尽中",
            },
            stream=False,
        )
    assert "冷却/额度用尽" in str(exc_info.value)


def test_supply_error_detector_ignores_normal_placeholder_text_assertions():
    assert not ab._is_supply_error("")
    placeholder = {
        "error": "",
        "ok": False,
        "final_text": "[error] admin 账号池 未配置上游渠道(该模型没有可用账号/渠道,属接入缺失)",
        "verdict": {"valid": False, "error_name": "agentic:answer_not_found"},
    }
    assert "未配置上游渠道" in ab._supply_error_of_result(placeholder)
    assert ab._supply_error_of_result({"error": "", "final_text": "normal answer"}) == ""


def test_load_ai_service_env_fills_missing_keys_without_overriding(tmp_path, monkeypatch):
    env_file = tmp_path / ".env"
    env_file.write_text(
        "IHUI_DOTENV_PROBE=loaded-from-file\nIHUI_DOTENV_KEEP=file\n", encoding="utf-8"
    )
    monkeypatch.setattr(ab, "AI_SERVICE_ENV_FILE", env_file)
    monkeypatch.delenv("IHUI_DOTENV_PROBE", raising=False)
    monkeypatch.setenv("IHUI_DOTENV_KEEP", "explicit")
    ab._load_ai_service_env()
    assert os.environ["IHUI_DOTENV_PROBE"] == "loaded-from-file"
    assert os.environ["IHUI_DOTENV_KEEP"] == "explicit"


def test_run_agent_messages_surfaces_agent_loop_failure(monkeypatch):
    from types import SimpleNamespace

    import app.services.agent_loop_v2 as alv2

    class _FailedLoop:
        def __init__(self, *args, **kwargs):
            pass

        async def run(self, messages):
            return SimpleNamespace(
                success=False,
                stop_reason="error",
                error="模型返回空回复",
                final_response="",
                iterations=[],
            )

    monkeypatch.setattr(alv2, "AgentLoopV2", _FailedLoop)
    with pytest.raises(RuntimeError, match="agent_loop_failed"):
        asyncio.run(
            ab.run_agent_messages(
                object(),
                [],
                [[{"role": "user", "content": "hello"}]],
                turn_timeout=5.0,
            )
        )


def test_web_search_suite_aborts_after_consecutive_supply_failures(tmp_path, monkeypatch):
    calls = []

    async def fake_run_web_case(case, llm, **kwargs):
        calls.append(case["id"])
        return {
            "id": case["id"],
            "suite": case.get("suite"),
            "ok": False,
            "error": "RuntimeError: WorkBuddy 上游不可用: 号池 3 个可用账号都在冷却/额度用尽中",
            "verdict": {"valid": False},
            "final_text": "",
            "calls": [],
            "elapsed_ms": 1,
        }

    monkeypatch.setattr(ab, "run_web_case", fake_run_web_case)
    cases = [
        {"id": "w1", "suite": "web_search_base"},
        {"id": "w2", "suite": "web_search_base"},
        {"id": "w3", "suite": "web_search_base"},
    ]
    out = tmp_path / "web.partial.json"
    res = asyncio.run(
        ab.run_web_search_suite(
            cases,
            object(),
            suite_name="web_search_base",
            results_out=out,
            abort_on_supply=2,
        )
    )
    assert res["aborted_due_to_supply"] is True
    assert res["executed"] == 2
    assert res["passed"] == 0
    assert res["accuracy"] == 0.0
    assert len(calls) == 2
    assert out.exists()


def test_web_search_suite_retries_supply_failure_in_place(tmp_path, monkeypatch):
    calls = []

    async def fake_run_web_case(case, llm, **kwargs):
        calls.append(case["id"])
        first = len(calls) == 1
        return {
            "id": case["id"],
            "suite": case.get("suite"),
            "ok": not first,
            "error": "upstream 422 MODEL_NOT_CONFIGURED" if first else "",
            "verdict": {"valid": not first},
            "final_text": "[error] upstream 422 MODEL_NOT_CONFIGURED" if first else "42",
            "calls": [],
            "elapsed_ms": 1,
        }

    monkeypatch.setattr(ab, "run_web_case", fake_run_web_case)
    cases = [{"id": "w1", "suite": "web_search_base"}]
    res = asyncio.run(
        ab.run_web_search_suite(
            cases,
            object(),
            suite_name="web_search_base",
            results_out=tmp_path / "web.partial.json",
            abort_on_supply=2,
            supply_retries=1,
            supply_retry_wait=0,
        )
    )
    assert calls == ["w1", "w1"]
    assert res["passed"] == 1
    assert res["executed"] == 1
    assert res["aborted_due_to_supply"] is False


def test_memory_suite_runs_prereq_per_scenario_and_scores_cases(tmp_path, monkeypatch):
    prereq_calls = []

    async def fake_prereq(scenario, backend, llm, result_dir, **kwargs):
        prereq_calls.append((scenario, backend, kwargs.get("abort_on_supply")))
        return {
            "scenario": scenario,
            "backend": backend,
            "entries": 1,
            "calls": 1,
            "errors": [],
            "aborted_due_to_supply": False,
            "snapshot": str(tmp_path / f"{scenario}.json"),
        }

    async def fake_case(case, backend, llm, result_dir, **kwargs):
        return {
            "id": case["id"],
            "suite": f"memory_{backend}",
            "scenario": case["scenario"],
            "ok": True,
            "error": "",
            "verdict": {"valid": True},
            "final_text": "ok",
            "calls": [],
            "elapsed_ms": 1,
        }

    monkeypatch.setattr(ab, "run_memory_prereq", fake_prereq)
    monkeypatch.setattr(ab, "run_memory_case", fake_case)
    cases = [
        {"id": "m1", "scenario": "customer"},
        {"id": "m2", "scenario": "finance"},
        {"id": "m3", "scenario": "customer"},
    ]
    res = asyncio.run(
        ab.run_memory_suite(
            cases,
            "kv",
            object(),
            tmp_path,
            results_out=tmp_path / "mem.json",
            abort_on_supply=2,
        )
    )
    assert prereq_calls == [("customer", "kv", 2), ("finance", "kv", 2)]
    assert res["executed"] == 3
    assert res["passed"] == 3
    assert res["accuracy"] == 1.0
    assert res["aborted_due_to_supply"] is False
    assert (tmp_path / "mem.json").exists()


def test_memory_suite_stops_when_prereq_aborts_on_supply(tmp_path, monkeypatch):
    async def fake_prereq(scenario, backend, llm, result_dir, **kwargs):
        return {
            "scenario": scenario,
            "backend": backend,
            "entries": 10,
            "calls": 0,
            "errors": ["RuntimeError: WorkBuddy 上游不可用"],
            "aborted_due_to_supply": True,
            "snapshot": "",
        }

    async def fail_case(*args, **kwargs):  # pragma: no cover - 不应被调用
        raise AssertionError("prereq 供给中止后不应继续跑 case")

    monkeypatch.setattr(ab, "run_memory_prereq", fake_prereq)
    monkeypatch.setattr(ab, "run_memory_case", fail_case)
    res = asyncio.run(
        ab.run_memory_suite(
            [{"id": "m1", "scenario": "customer"}],
            "kv",
            object(),
            tmp_path,
            abort_on_supply=2,
        )
    )
    assert res["aborted_due_to_supply"] is True
    assert res["executed"] == 0
    assert res["accuracy"] is None


def test_build_live_llm_requires_model_and_builds_openai_compat(monkeypatch):
    from types import SimpleNamespace

    with pytest.raises(SystemExit):
        ab._build_live_llm(SimpleNamespace(model="", provider="nvidia"))

    monkeypatch.setenv("TEST_FC_BENCH_KEY", "test-key")
    llm = ab._build_live_llm(
        SimpleNamespace(
            model="test/model",
            provider="nvidia",
            base_url="http://127.0.0.1:9999/v1",
            api_key_env="TEST_FC_BENCH_KEY",
            api_secret_env="",
            http_timeout=12.0,
        )
    )
    assert getattr(llm, "base_url", "") == "http://127.0.0.1:9999/v1"
    assert getattr(llm, "api_key", "") == "test-key"
    assert getattr(llm, "timeout", 0) == 12.0


def test_openai_compat_llm_sends_session_scoped_user_only_inside_context(monkeypatch):
    import agentloop_multiturn_bench as mt

    bodies: list[dict] = []

    class _Resp:
        status_code = 200
        text = ""

        def json(self):
            return {"choices": [{"message": {"content": "ok"}}]}

    class _Client:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def post(self, url, json=None, headers=None):
            bodies.append(dict(json or {}))
            return _Resp()

    monkeypatch.setattr(mt.httpx, "AsyncClient", _Client)
    llm = mt.OpenAICompatLLM("m", "http://127.0.0.1:8815/v1", "k", timeout=5, attempts=1)
    asyncio.run(llm([{"role": "user", "content": "hi"}], []))
    assert "user" not in bodies[-1]

    token = mt.set_bench_affinity_session("case-1")
    try:
        asyncio.run(llm([{"role": "user", "content": "hi"}], []))
    finally:
        mt.reset_bench_affinity_session(token)
    assert bodies[-1].get("user") == "fc-bench:case-1"

    asyncio.run(llm([{"role": "user", "content": "hi"}], []))
    assert "user" not in bodies[-1]


def test_run_agent_messages_binds_affinity_session_and_resets(monkeypatch):
    from types import SimpleNamespace

    import agentloop_multiturn_bench as mt
    import app.services.agent_loop_v2 as alv2

    seen: list[str] = []

    class _CaptureLoop:
        def __init__(self, *args, **kwargs):
            pass

        async def run(self, messages):
            seen.append(mt._BENCH_AFFINITY_SESSION.get())
            return SimpleNamespace(
                success=True,
                stop_reason="done",
                error="",
                final_response="ok",
                iterations=[],
            )

    monkeypatch.setattr(alv2, "AgentLoopV2", _CaptureLoop)
    out = asyncio.run(
        ab.run_agent_messages(
            object(),
            [],
            [[{"role": "user", "content": "hello"}]],
            session_id="bfcl-case-42",
            turn_timeout=5.0,
        )
    )
    assert out["final_text"] == "ok"
    assert seen == ["bfcl-case-42"]
    assert mt._BENCH_AFFINITY_SESSION.get() == ""


def test_run_agent_messages_max_iterations_is_model_failure_not_supply(monkeypatch):
    from types import SimpleNamespace

    import app.services.agent_loop_v2 as alv2

    class _ExhaustedLoop:
        def __init__(self, *args, **kwargs):
            pass

        async def run(self, messages):
            return SimpleNamespace(
                success=False,
                stop_reason="max_iterations",
                error="达到最大迭代数 3",
                final_response="",
                iterations=[],
            )

    monkeypatch.setattr(alv2, "AgentLoopV2", _ExhaustedLoop)
    out = asyncio.run(
        ab.run_agent_messages(
            object(), [], [[{"role": "user", "content": "loop"}]], max_iterations=3
        )
    )
    assert out["final_text"] == ""
    assert out["stop_reason"] == "max_iterations"
    assert ab._is_supply_error(out.get("stop_reason", "")) is False


def test_run_with_wall_timeout_returns_value_and_hard_times_out():
    import time

    assert ab._run_with_wall_timeout(lambda: 42, 1.0) == 42
    started = time.monotonic()
    with pytest.raises(TimeoutError):
        ab._run_with_wall_timeout(lambda: time.sleep(0.6), 0.05)
    assert time.monotonic() - started < 0.4


def test_default_fetch_url_wall_timeout_is_not_cached(monkeypatch):
    import time

    monkeypatch.setenv("IHUI_EVAL_WEB_FETCH_TIMEOUT_S", "0.05")
    monkeypatch.setattr(ab, "_default_fetch_url_uncached", lambda url: (time.sleep(0.6), "late")[1])
    ab._FETCH_URL_CACHE.clear()
    with pytest.raises(TimeoutError):
        ab.default_fetch_url("https://slow.test/page")
    assert "https://slow.test/page" not in ab._FETCH_URL_CACHE


def test_strict_gateway_llm_never_switches_to_auto_and_forwards_skip_fallback(monkeypatch):
    import types

    seen = []
    calls = []

    class _Gateway:
        async def complete(self, messages, **kwargs):
            seen.append(kwargs)
            return {
                "content": "ok",
                "tool_calls": [
                    {"id": "c1", "function": {"name": "ping", "arguments": '{"x": 1}'}}
                ],
                "usage": {"total_tokens": 3},
                "model": kwargs["model"],
                "finish_reason": "tool_calls",
            }

        async def astream(self, messages, **kwargs):
            seen.append(kwargs)
            yield {"type": "chunk", "content": "hi"}
            yield {"type": "tool_calls", "tool_calls": [
                {"id": "c2", "function": {"name": "pong", "arguments": "{}"}}
            ]}
            yield {"type": "done", "usage": {"total_tokens": 2}, "model": kwargs["model"], "finishReason": "stop"}

    def _raise_if(payload, *, stream):
        if payload.get("error"):
            raise RuntimeError(str(payload.get("error")))

    def _convert(tc_list):
        return [
            {"id": tc.get("id"), "name": (tc.get("function") or {}).get("name"), "args": {}}
            for tc in (tc_list or [])
        ] or None

    fake_gateway_mod = types.ModuleType("app.core.llm_gateway")
    fake_gateway_mod.llm_gateway = _Gateway()
    fake_agents_mod = types.ModuleType("app.routers.agents")
    fake_agents_mod._convert_openai_tool_calls = _convert
    fake_agents_mod._raise_if_gateway_error = _raise_if
    monkeypatch.setitem(sys.modules, "app.core.llm_gateway", fake_gateway_mod)
    monkeypatch.setitem(sys.modules, "app.routers.agents", fake_agents_mod)

    llm = ab._build_strict_gateway_llm("qwen3.8-max")
    sink = {}
    out = asyncio.run(llm([{"role": "user", "content": "hi"}], [{"function": {"name": "ping"}}], _finish_reason_sink=sink))
    assert out["content"] == "ok"
    assert out["tool_calls"][0]["name"] == "ping"
    assert sink["finish_reason"] == "tool_calls"
    assert seen[0]["model"] == "qwen3.8-max"
    assert seen[0]["_skip_fallback"] is True

    chunks = []

    async def _on_chunk(text):
        chunks.append(text)

    out2 = asyncio.run(llm([{"role": "user", "content": "hi"}], [], on_chunk=_on_chunk))
    assert out2["content"] == "hi" and out2["tool_calls"][0]["name"] == "pong"
    assert chunks == ["hi"]
    assert seen[1]["model"] == "qwen3.8-max"
    assert seen[1]["_skip_fallback"] is True
    assert calls == []


def test_web_search_disk_cache_and_frozen_mode(monkeypatch, tmp_path):
    cache_file = tmp_path / "web-cache.json"
    monkeypatch.setenv("IHUI_EVAL_WEB_SEARCH_CACHE_FILE", str(cache_file))
    monkeypatch.setenv("IHUI_EVAL_WEB_SEARCH_BACKEND", "auto")
    monkeypatch.setenv("IHUI_EVAL_WEB_SEARCH_FROZEN", "1")
    ab._WEB_SEARCH_CACHE.clear()
    ab._WEB_SEARCH_DISK_CACHE = None
    ab._WEB_SEARCH_DISK_PATH = None

    def _must_not_hit_network(*_args, **_kwargs):
        raise AssertionError("冻结模式不应触网")

    monkeypatch.setattr(ab, "_default_web_search_uncached", _must_not_hit_network)
    assert ab.default_web_search("cache test query", 3, "wt-wt") == []
    assert not cache_file.exists()

    # 落盘后模拟重启进程：清内存缓存，只靠磁盘缓存命中。
    cache_key = json.dumps(["cache test query", 3, "wt-wt", "auto"], ensure_ascii=False)
    cache_file.write_text(
        json.dumps({cache_key: [{"title": "hit", "href": "https://hit.test", "body": "ok"}]}),
        encoding="utf-8",
    )
    ab._WEB_SEARCH_CACHE.clear()
    ab._WEB_SEARCH_DISK_CACHE = None
    ab._WEB_SEARCH_DISK_PATH = None
    result = ab.default_web_search("cache test query", 3, "wt-wt")
    assert result == [{"title": "hit", "href": "https://hit.test", "body": "ok"}]
    # 同一查询第二次走进程内缓存，不再触网。
    assert ab.default_web_search("cache test query", 3, "wt-wt") == result

    # 非冻结模式下新查询会调用检索器并写回磁盘缓存，后续冻结也能命中。
    monkeypatch.setenv("IHUI_EVAL_WEB_SEARCH_FROZEN", "0")
    monkeypatch.setattr(
        ab,
        "_default_web_search_uncached",
        lambda kw, n, r: [{"title": kw, "href": "https://new.test", "body": str(n)}],
    )
    fresh = ab.default_web_search("fresh query", 2, "wt-wt")
    assert fresh[0]["title"] == "fresh query"
    monkeypatch.setenv("IHUI_EVAL_WEB_SEARCH_FROZEN", "1")
    ab._WEB_SEARCH_CACHE.clear()
    ab._WEB_SEARCH_DISK_CACHE = None
    ab._WEB_SEARCH_DISK_PATH = None
    assert ab.default_web_search("fresh query", 2, "wt-wt")[0]["href"] == "https://new.test"


def test_write_out_is_atomic_and_keeps_old_file_when_replace_fails(monkeypatch, tmp_path):
    """2027-01-02 事故回归：写结果中途失败不得截断旧 JSON 断点文件。"""
    target = tmp_path / "result.json"
    target.write_text('{"results": [1]}', encoding="utf-8")

    def _boom(*_args, **_kwargs):
        raise OSError(28, "No space left on device")

    monkeypatch.setattr(ab.os, "replace", _boom)
    with pytest.raises(OSError, match="No space left"):
        ab._write_out(str(target), {"results": [2]})
    assert target.read_text(encoding="utf-8") == '{"results": [1]}'
    temp_files = list(tmp_path.glob(".*.tmp.*"))
    assert len(temp_files) == 1
    for path in temp_files:
        path.unlink()

    monkeypatch.undo()
    ab._write_out(str(target), {"results": [3]})
    assert json.loads(target.read_text(encoding="utf-8")) == {"results": [3]}
    assert not list(tmp_path.glob(".*.tmp.*"))

# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
