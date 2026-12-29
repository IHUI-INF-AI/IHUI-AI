# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""内容扩展工具测试（2026-12-29 立）。

覆盖按平台改写、标题话题词、口播稿、多语翻译、课程教案五条能力的参数校验、
stub 不造假、JSON/纯文本回退、计费归属字段透传与 MCP 注册面。LLM 全部 monkeypatch。
"""

from __future__ import annotations

from typing import Any

from app.core.llm_gateway import llm_gateway
from app.tools.content_suite_tools import (
    generate_lesson_plan,
    generate_script,
    generate_titles,
    rewrite_content,
    translate_content,
)


def _stub_llm(monkeypatch: Any, content: str, model: str = "auto-test") -> dict[str, Any]:
    captured: dict[str, Any] = {}

    async def fake_complete(messages, model=None, **kwargs):
        captured["messages"] = messages
        captured["model"] = model
        captured["kwargs"] = kwargs
        return {"content": content, "model": "auto-test", "usage": {"total_tokens": 3}}

    monkeypatch.setattr(llm_gateway, "_is_stub_mode", lambda: False)
    monkeypatch.setattr(llm_gateway, "complete", fake_complete)
    return captured


class TestRewriteContent:
    async def test_missing_source_or_platform(self):
        res = await rewrite_content({"source": "  ", "platform": "douyin"})
        assert res["ok"] is False and res["errorCode"] == "MISSING_SOURCE"
        res = await rewrite_content({"source": "正文", "platform": ""})
        assert res["ok"] is False and res["errorCode"] == "MISSING_PLATFORM"

    async def test_stub_refuses_to_fake(self, monkeypatch):
        monkeypatch.setattr(llm_gateway, "_is_stub_mode", lambda: True)
        res = await rewrite_content({"source": "正文", "platform": "douyin"})
        assert res["ok"] is False and res["errorCode"] == "LLM_UNAVAILABLE"

    async def test_json_rewrite_and_cost_attribution(self, monkeypatch):
        captured = _stub_llm(monkeypatch, '{"content":"大家好，今天用三句话讲清楚 AI 出稿。"}')
        res = await rewrite_content(
            {
                "source": "原稿内容",
                "platform": "douyin",
                "tone": "口语",
                "__user_id": "user-1",
                "__session_id": "sess-1",
            }
        )
        assert res["ok"] is True
        assert res["content"].startswith("大家好")
        assert res["platform"] == "douyin"
        assert res["withinRange"] is True
        assert res["model"] == "auto-test"
        assert captured["kwargs"]["billing_user_id"] == "user-1"
        assert captured["kwargs"]["conversation_id"] == "sess-1"

    async def test_plain_text_fallback_and_clip(self, monkeypatch):
        _stub_llm(monkeypatch, "第一句讲痛点。第二句给方案。第三句讲价值。")
        res = await rewrite_content({"source": "原稿", "platform": "wechat", "maxChars": 10})
        assert res["ok"] is True
        assert res["charCount"] <= 10
        assert res["withinRange"] is True


class TestGenerateTitles:
    async def test_json_titles_and_topics(self, monkeypatch):
        captured = _stub_llm(
            monkeypatch,
            '{"titles":["1. AI 出稿怎么省时间","2. 普通人做内容的捷径"],'
            '"topics":["AI","内容创作","#普通人副业"]}',
        )
        res = await generate_titles({"brief": "AI 出稿", "platform": "xiaohongshu", "count": 2})
        assert res["ok"] is True
        assert res["titles"] == ["AI 出稿怎么省时间", "普通人做内容的捷径"]
        assert res["topics"] == ["#AI", "#内容创作", "#普通人副业"]
        assert res["titleCount"] == 2
        assert "恰好 2 个标题" in captured["messages"][0]["content"]

    async def test_plain_lines_fallback(self, monkeypatch):
        _stub_llm(monkeypatch, "标题一\n标题二\n#AI\n#效率")
        res = await generate_titles({"brief": "AI 提效", "count": 2})
        assert res["ok"] is True
        assert res["titles"] == ["标题一", "标题二"]
        assert res["topics"] == ["#AI", "#效率"]

    async def test_count_validation(self, monkeypatch):
        _stub_llm(monkeypatch, '{"titles":["标题"],"topics":[]}')
        res = await generate_titles({"brief": "x", "count": "3"})
        assert res["ok"] is False and res["errorCode"] == "INVALID_COUNT"
        res = await generate_titles({"brief": "x", "count": 99})
        assert res["ok"] is True
        assert res["titleCount"] == 1


class TestGenerateScript:
    async def test_json_hook_and_script(self, monkeypatch):
        _stub_llm(
            monkeypatch,
            '{"hook":"你还在熬夜写稿吗？","script":"你还在熬夜写稿吗？先讲清需求。'
            '再让 AI 出初稿。最后你来定稿。"}',
        )
        res = await generate_script({"brief": "AI 出稿省时间", "durationSec": 30})
        assert res["ok"] is True
        assert res["hook"].startswith("你还在熬夜")
        assert res["wordCount"] > 0
        assert res["range"]["min"] == 105
        assert res["range"]["max"] == 150

    async def test_plain_text_fallback(self, monkeypatch):
        _stub_llm(monkeypatch, "第一句钩子。\n第二句正文。")
        res = await generate_script({"brief": "口播", "minChars": 1, "maxChars": 500})
        assert res["ok"] is True
        assert res["hook"] == "第一句钩子。"
        assert "第二句正文。" in res["script"]
        assert res["withinRange"] is True

    async def test_invalid_duration_and_range(self):
        res = await generate_script({"brief": "x", "durationSec": 1})
        assert res["ok"] is False and res["errorCode"] == "INVALID_DURATION"
        res = await generate_script({"brief": "x", "minChars": 500, "maxChars": 100})
        assert res["ok"] is False and res["errorCode"] == "INVALID_RANGE"


class TestTranslateContent:
    async def test_translate_plain_text(self, monkeypatch):
        _stub_llm(monkeypatch, "Hello, this is a translated draft.")
        res = await translate_content({"text": "你好，这是译稿。", "targetLang": "English"})
        assert res["ok"] is True
        assert res["text"] == "Hello, this is a translated draft."
        assert res["targetLang"] == "English"
        assert res["sourceChars"] == len("你好，这是译稿。")

    async def test_validation(self):
        res = await translate_content({"text": "", "targetLang": "English"})
        assert res["ok"] is False and res["errorCode"] == "MISSING_TEXT"
        res = await translate_content({"text": "你好", "targetLang": ""})
        assert res["ok"] is False and res["errorCode"] == "MISSING_TARGET_LANG"


class TestGenerateLessonPlan:
    async def test_json_lesson_plan(self, monkeypatch):
        _stub_llm(
            monkeypatch,
            '{"objectives":["理解分数意义","会做同分母加减"],'
            '"outline":"一、导入（5 分钟）...","slides":["第1页 分数的意义","第2页 例题"],'
            '"homework":"完成课本练习一"}',
        )
        res = await generate_lesson_plan({"topic": "分数的意义", "grade": "小学三年级"})
        assert res["ok"] is True
        assert res["objectives"] == ["理解分数意义", "会做同分母加减"]
        assert res["outline"].startswith("一、导入")
        assert res["slides"] == ["第1页 分数的意义", "第2页 例题"]
        assert res["homework"] == "完成课本练习一"
        assert res["durationMin"] == 45

    async def test_plain_text_fallback_and_validation(self, monkeypatch):
        _stub_llm(monkeypatch, "一、教学目标\n二、教学过程")
        res = await generate_lesson_plan({"topic": "古诗", "grade": "初中一年级", "durationMin": 40})
        assert res["ok"] is True
        assert res["outline"].startswith("一、教学目标")
        res = await generate_lesson_plan({"topic": "", "grade": "初中"})
        assert res["ok"] is False and res["errorCode"] == "MISSING_TOPIC"


def test_registered_in_mcp_registry_and_tool_pack():
    """五条新工具必须同时出现在 _TOOLS、_TOOL_HANDLERS 与总管 content 工具包。"""
    from app.services.mcp_server import _TOOL_HANDLERS, _TOOLS
    from app.services.master_tools.tool_pack import PACKS

    expected = {
        "rewrite_content",
        "generate_titles",
        "generate_script",
        "translate_content",
        "generate_lesson_plan",
    }
    names = {tool.name for tool in _TOOLS}
    assert expected <= names
    assert expected <= set(_TOOL_HANDLERS)
    assert expected <= set(PACKS["content"])
    assert "generate_lesson_plan" in PACKS["business"]