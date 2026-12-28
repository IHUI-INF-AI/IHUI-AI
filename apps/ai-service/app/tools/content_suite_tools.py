# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍‌​‌‌​‌​‌‍‍​‌​‌‌​‌‌​‍‍​​‌‌‌‌⁠
# WATERMARK-PLACEHOLDER(本行由 scripts/watermark.mjs inject 替换为横幅)

"""内容创作扩展工具（2026-12-29 立）。

补齐能力目录里标注为 ui-only 的四条内容能力（按平台改写、标题与话题词、口播稿、
多语翻译）以及课程与教案生成，让它们成为 MCP 注册表里真实可调用的原子工具。

纪律与 content_tools.generate_content 完全一致：
- 未配置模型（stub 模式）或模型空回复直接结构化失败，绝不拿模板伪造内容；
- 走 llm_gateway 的 auto 路由，不绑定单一厂商；透传用户/会话以正确归属计费；
- 不编造具体数据、人物、案例或资质；字数/条数尽量按提示词约束并如实回传；
- 无数据库依赖，不发布、不落库，纯生成结果交给上层节点/对话继续编排。
"""

from __future__ import annotations

import json
import logging
import re
from typing import Any

from .content_tools import _char_count, _normalize_hashtags, _strip_fence

logger = logging.getLogger(__name__)

_TOOL_REWRITE = "rewrite_content"
_TOOL_TITLES = "generate_titles"
_TOOL_SCRIPT = "generate_script"
_TOOL_TRANSLATE = "translate_content"
_TOOL_LESSON = "generate_lesson_plan"

_MAX_SOURCE_CHARS = 30000
_MAX_BRIEF_CHARS = 4000
_MAX_LIMIT_CHARS = 20000
_MAX_LANG_CHARS = 40
_MAX_PLATFORM_CHARS = 80


def _fail(tool: str, code: str, message: str) -> dict[str, Any]:
    return {"tool": tool, "ok": False, "errorCode": code, "message": message}


def _parse_json_object(raw: str) -> dict[str, Any] | None:
    """从模型输出中取一个 JSON 对象；模型不听话时再做一次首尾花括号兜底。"""
    text = _strip_fence(raw)
    try:
        data = json.loads(text)
        if isinstance(data, dict):
            return data
    except (ValueError, TypeError):
        pass
    start = text.find("{")
    end = text.rfind("}")
    if start >= 0 and end > start:
        try:
            data = json.loads(text[start : end + 1])
            if isinstance(data, dict):
                return data
        except (ValueError, TypeError):
            pass
    return None


def _normalize_items(value: Any, limit: int = 20) -> list[str]:
    if isinstance(value, str):
        raw_items = re.split(r"[\n,，、;；]+", value)
    elif isinstance(value, list):
        raw_items = [str(item) for item in value]
    else:
        return []
    items: list[str] = []
    for raw in raw_items:
        item = re.sub(r"^[\d.、)）\s]+", "", str(raw).strip()).strip('"“”')
        if item and item not in items:
            items.append(item)
    return items[:limit]


def _clip_sentence(text: str, max_chars: int) -> str:
    """超出上限时按句号/换行回退，避免把半句话留在正文里。"""
    if max_chars <= 0 or _char_count(text) <= max_chars:
        return text.strip()
    cut = text[:max_chars]
    for sep in ("。", "！", "？", "；", "\n", "."):
        pos = cut.rfind(sep)
        if pos >= max_chars * 0.6:
            cut = cut[: pos + 1]
            break
    return cut.strip()


def _int_arg(
    arguments: dict[str, Any], key: str, default: int | None
) -> tuple[int | None, str | None]:
    if key not in arguments or arguments.get(key) is None:
        return default, None
    raw = arguments.get(key)
    if isinstance(raw, bool) or not isinstance(raw, int):
        return None, f"{key} 必须为整数"
    return raw, None


async def _complete(
    tool: str,
    arguments: dict[str, Any],
    system_prompt: str,
    user_prompt: str,
) -> tuple[str | None, dict[str, Any], dict[str, Any] | None]:
    """统一的模型调用出口；返回 (文本, 元数据, 失败结果)。"""
    try:
        from ..core.llm_gateway import llm_gateway
    except Exception:  # noqa: BLE001
        logger.warning("[%s] llm_gateway 导入失败", tool, exc_info=True)
        return None, {}, _fail(tool, "LLM_UNAVAILABLE", "模型网关不可用，暂不能生成内容")

    try:
        if llm_gateway._is_stub_mode():
            return None, {}, _fail(tool, "LLM_UNAVAILABLE", "未配置可用模型，暂不能生成内容")
    except Exception:  # noqa: BLE001
        pass

    user_id = arguments.get("__user_id")
    session_id = arguments.get("__session_id")
    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_prompt},
    ]
    try:
        result = await llm_gateway.complete(
            messages,
            model="auto",
            owner_uuid=user_id or None,
            billing_user_id=user_id or None,
            conversation_id=session_id or None,
        )
    except Exception:  # noqa: BLE001
        logger.warning("[%s] 生成调用失败", tool, exc_info=True)
        return None, {}, _fail(tool, "GENERATION_FAILED", "内容生成失败，请稍后重试")

    if isinstance(result, dict) and result.get("stub"):
        return None, {}, _fail(tool, "LLM_UNAVAILABLE", "未配置可用模型，暂不能生成内容")
    text = _strip_fence(str((result or {}).get("content") or ""))
    if not text:
        return None, {}, _fail(tool, "EMPTY_RESULT", "模型没有产出内容，请重试或换个说法")
    meta = {
        "model": str((result or {}).get("model") or ""),
        "usage": (result or {}).get("usage") or {},
    }
    return text, meta, None


async def rewrite_content(arguments: dict[str, Any]) -> dict[str, Any]:
    """按目标平台形态改写原稿，保留事实与段落信息。"""
    if not isinstance(arguments, dict):
        return _fail(_TOOL_REWRITE, "INVALID_ARGS", "arguments 必须为 dict")
    source = arguments.get("source")
    if not isinstance(source, str) or not source.strip():
        return _fail(_TOOL_REWRITE, "MISSING_SOURCE", "source 必填且不能为空")
    source = source.strip()
    if len(source) > _MAX_SOURCE_CHARS:
        return _fail(_TOOL_REWRITE, "SOURCE_TOO_LONG", f"source 最多 {_MAX_SOURCE_CHARS} 字")

    platform = arguments.get("platform")
    if not isinstance(platform, str) or not platform.strip():
        return _fail(_TOOL_REWRITE, "MISSING_PLATFORM", "platform 必填且不能为空")
    platform = platform.strip()[: _MAX_PLATFORM_CHARS + 1]
    if len(platform) > _MAX_PLATFORM_CHARS:
        return _fail(_TOOL_REWRITE, "INVALID_PLATFORM", "platform 过长")

    tone = arguments.get("tone")
    if tone is not None and not isinstance(tone, str):
        return _fail(_TOOL_REWRITE, "INVALID_TONE", "tone 必须为字符串")
    tone_label = (tone or "").strip()[:40] or "自然口语"

    max_raw, err = _int_arg(arguments, "maxChars", None)
    if err is None:
        max_raw, err = _int_arg(arguments, "max_chars", max_raw)
    if err:
        return _fail(_TOOL_REWRITE, "INVALID_MAX_CHARS", err)
    if max_raw is not None and not 0 <= max_raw <= _MAX_LIMIT_CHARS:
        return _fail(_TOOL_REWRITE, "INVALID_MAX_CHARS", f"maxChars 必须在 0-{_MAX_LIMIT_CHARS}")
    max_chars = max_raw or 0

    limit_rule = f"改写字数不超过 {max_chars} 字" if max_chars else "字数与原稿大致相当"
    system_prompt = (
        "你是中文跨平台内容改写专家，服务个体创作者和一人公司。"
        "把原稿改写成适合目标平台发布形态的稿件，保留原稿事实、观点与数据，"
        "不新增任何具体数据、人物、案例或资质；语气按用户指定。"
        "只输出一个 JSON 对象，不要 markdown 代码围栏，不要解释。"
        'JSON 字段：content（改写后的完整正文，纯文本）。'
    )
    user_prompt = f"目标平台：{platform}\n语气：{tone_label}\n{limit_rule}\n\n原稿：\n{source}"
    text, meta, failure = await _complete(_TOOL_REWRITE, arguments, system_prompt, user_prompt)
    if failure:
        return failure

    parsed = _parse_json_object(text or "")
    content = ""
    if parsed is not None:
        content = str(parsed.get("content") or "").strip()
    if not content:
        content = (text or "").strip().strip('"“”')
    if not content:
        return _fail(_TOOL_REWRITE, "EMPTY_RESULT", "模型没有产出改写稿，请重试或换个说法")
    if max_chars:
        content = _clip_sentence(content, max_chars)
    count = _char_count(content)
    return {
        "tool": _TOOL_REWRITE,
        "ok": True,
        "content": content,
        "platform": platform,
        "charCount": count,
        "withinRange": not max_chars or count <= max_chars,
        **meta,
    }


async def generate_titles(arguments: dict[str, Any]) -> dict[str, Any]:
    """按选题/正文生成候选标题与话题词组合。"""
    if not isinstance(arguments, dict):
        return _fail(_TOOL_TITLES, "INVALID_ARGS", "arguments 必须为 dict")
    brief = arguments.get("brief")
    if not isinstance(brief, str) or not brief.strip():
        return _fail(_TOOL_TITLES, "MISSING_BRIEF", "brief 必填且不能为空")
    brief = brief.strip()
    if len(brief) > _MAX_BRIEF_CHARS:
        return _fail(_TOOL_TITLES, "BRIEF_TOO_LONG", f"brief 最多 {_MAX_BRIEF_CHARS} 字")

    platform = arguments.get("platform")
    if platform is not None and not isinstance(platform, str):
        return _fail(_TOOL_TITLES, "INVALID_PLATFORM", "platform 必须为字符串")
    platform_label = (platform or "").strip() or "通用平台"

    count, err = _int_arg(arguments, "count", 5)
    if err:
        return _fail(_TOOL_TITLES, "INVALID_COUNT", err)
    count = max(1, min(count or 5, 10))

    system_prompt = (
        "你是中文内容标题与话题词策划。服务个体创作者和一人公司。"
        "根据选题给出可直接使用的候选标题与话题词；不编造具体数据、人物、案例或资质，"
        "不做虚假承诺、不使用夸张标题党。"
        "只输出一个 JSON 对象，不要 markdown 代码围栏，不要解释。"
        f"JSON 字段：titles（字符串数组，恰好 {count} 个标题，每个 30 字以内）、"
        "topics（字符串数组，5-8 个话题词，每个以 # 开头，包含大流量词与精准词）。"
    )
    user_prompt = f"选题或正文：{brief}\n目标平台：{platform_label}\n标题个数：{count}"
    text, meta, failure = await _complete(_TOOL_TITLES, arguments, system_prompt, user_prompt)
    if failure:
        return failure

    titles: list[str] = []
    topics: list[str] = []
    parsed = _parse_json_object(text or "")
    if parsed is not None:
        titles = _normalize_items(parsed.get("titles"), count * 2)
        topics = _normalize_hashtags(parsed.get("topics"))
    else:
        plain_lines = [line.strip() for line in (text or "").splitlines() if line.strip()]
        plain_topics = [line for line in plain_lines if line.startswith("#")]
        titles = _normalize_items([line for line in plain_lines if not line.startswith("#")], count * 2)
        topics = _normalize_hashtags(plain_topics)
    titles = titles[:count]
    if not titles:
        return _fail(_TOOL_TITLES, "EMPTY_RESULT", "模型没有产出候选标题，请重试或换个说法")
    return {
        "tool": _TOOL_TITLES,
        "ok": True,
        "titles": titles,
        "topics": topics,
        "titleCount": len(titles),
        "topicCount": len(topics),
        **meta,
    }


async def generate_script(arguments: dict[str, Any]) -> dict[str, Any]:
    """按“痛点-方案-价值-互动”结构生成口播稿。"""
    if not isinstance(arguments, dict):
        return _fail(_TOOL_SCRIPT, "INVALID_ARGS", "arguments 必须为 dict")
    brief = arguments.get("brief")
    if not isinstance(brief, str) or not brief.strip():
        return _fail(_TOOL_SCRIPT, "MISSING_BRIEF", "brief 必填且不能为空")
    brief = brief.strip()
    if len(brief) > _MAX_BRIEF_CHARS:
        return _fail(_TOOL_SCRIPT, "BRIEF_TOO_LONG", f"brief 最多 {_MAX_BRIEF_CHARS} 字")

    duration, err = _int_arg(arguments, "durationSec", None)
    if err:
        return _fail(_TOOL_SCRIPT, "INVALID_DURATION", err)
    if duration is not None and not 5 <= duration <= 600:
        return _fail(_TOOL_SCRIPT, "INVALID_DURATION", "durationSec 必须在 5-600 秒")

    min_chars, err = _int_arg(arguments, "minChars", None)
    if err is None:
        min_chars, err = _int_arg(arguments, "min_chars", min_chars)
    if err:
        return _fail(_TOOL_SCRIPT, "INVALID_MIN_CHARS", err)
    max_chars, err = _int_arg(arguments, "maxChars", None)
    if err is None:
        max_chars, err = _int_arg(arguments, "max_chars", max_chars)
    if err:
        return _fail(_TOOL_SCRIPT, "INVALID_MAX_CHARS", err)

    if min_chars is None:
        min_chars = int(duration * 3.5) if duration else 0
    if max_chars is None:
        max_chars = int(duration * 5.0) if duration else 2000
    min_chars = max(0, min(min_chars, _MAX_LIMIT_CHARS))
    max_chars = max(1, min(max_chars, _MAX_LIMIT_CHARS))
    if min_chars > max_chars:
        return _fail(_TOOL_SCRIPT, "INVALID_RANGE", "minChars 不能大于 maxChars")

    duration_rule = f"目标口播时长约 {duration} 秒；" if duration else ""
    system_prompt = (
        "你是中文短视频口播稿编剧，服务个体创作者和一人公司。"
        "按“痛点-方案-价值-互动”四段结构写口播稿：开头一句钩子抓注意力，"
        "口语化、短句、适合直接念出来，结尾自然引导互动。"
        "不编造具体数据、人物、案例或资质；不确定的信息不写。"
        "只输出一个 JSON 对象，不要 markdown 代码围栏，不要解释。"
        'JSON 字段：hook（开头钩子原句）、script（完整口播正文，包含 hook）。'
    )
    user_prompt = (
        f"主题与目标人群：{brief}\n{duration_rule}"
        f"正文字符数区间：{min_chars}-{max_chars}（去掉空白后计数）"
    )
    text, meta, failure = await _complete(_TOOL_SCRIPT, arguments, system_prompt, user_prompt)
    if failure:
        return failure

    hook = ""
    script = ""
    parsed = _parse_json_object(text or "")
    if parsed is not None:
        hook = str(parsed.get("hook") or "").strip()
        script = str(parsed.get("script") or "").strip()
    if not script:
        script = (text or "").strip().strip('"“”')
    if not script:
        return _fail(_TOOL_SCRIPT, "EMPTY_RESULT", "模型没有产出口播稿，请重试或换个说法")
    if not hook:
        hook = next((line.strip() for line in script.splitlines() if line.strip()), "")
    if max_chars and _char_count(script) > max_chars:
        script = _clip_sentence(script, max_chars)
    count = _char_count(script)
    return {
        "tool": _TOOL_SCRIPT,
        "ok": True,
        "script": script,
        "hook": hook,
        "wordCount": count,
        "withinRange": (min_chars == 0 or count >= min_chars) and count <= max_chars,
        "range": {"min": min_chars, "max": max_chars},
        **({"durationSec": duration} if duration else {}),
        **meta,
    }


async def translate_content(arguments: dict[str, Any]) -> dict[str, Any]:
    """把原文翻译为目标语种，保留段落与术语。"""
    if not isinstance(arguments, dict):
        return _fail(_TOOL_TRANSLATE, "INVALID_ARGS", "arguments 必须为 dict")
    text = arguments.get("text")
    if not isinstance(text, str) or not text.strip():
        return _fail(_TOOL_TRANSLATE, "MISSING_TEXT", "text 必填且不能为空")
    text = text.strip()
    if len(text) > _MAX_SOURCE_CHARS:
        return _fail(_TOOL_TRANSLATE, "TEXT_TOO_LONG", f"text 最多 {_MAX_SOURCE_CHARS} 字")
    target_lang = arguments.get("targetLang")
    if not isinstance(target_lang, str) or not target_lang.strip():
        return _fail(_TOOL_TRANSLATE, "MISSING_TARGET_LANG", "targetLang 必填且不能为空")
    target_lang = target_lang.strip()
    if len(target_lang) > _MAX_LANG_CHARS:
        return _fail(_TOOL_TRANSLATE, "INVALID_TARGET_LANG", f"targetLang 最多 {_MAX_LANG_CHARS} 字")

    system_prompt = (
        "你是专业翻译。把用户给的原文翻译成目标语种，忠实原意、保留段落结构与专有名词，"
        "译文自然流畅。只输出译文本身，不要加标题、引号、说明或原文对照。"
    )
    user_prompt = f"目标语种：{target_lang}\n\n原文：\n{text}"
    output, meta, failure = await _complete(_TOOL_TRANSLATE, arguments, system_prompt, user_prompt)
    if failure:
        return failure
    translated = (output or "").strip().strip('"“”')
    if not translated:
        return _fail(_TOOL_TRANSLATE, "EMPTY_RESULT", "模型没有产出译文，请重试或换个说法")
    return {
        "tool": _TOOL_TRANSLATE,
        "ok": True,
        "text": translated,
        "targetLang": target_lang,
        "sourceChars": len(text),
        "charCount": len(translated),
        **meta,
    }


async def generate_lesson_plan(arguments: dict[str, Any]) -> dict[str, Any]:
    """按学段与主题生成课程教案、教学目标、课件大纲与作业。"""
    if not isinstance(arguments, dict):
        return _fail(_TOOL_LESSON, "INVALID_ARGS", "arguments 必须为 dict")
    topic = arguments.get("topic")
    if not isinstance(topic, str) or not topic.strip():
        return _fail(_TOOL_LESSON, "MISSING_TOPIC", "topic 必填且不能为空")
    topic = topic.strip()[:300]
    grade = arguments.get("grade")
    if not isinstance(grade, str) or not grade.strip():
        return _fail(_TOOL_LESSON, "MISSING_GRADE", "grade 必填且不能为空")
    grade = grade.strip()[:80]

    duration, err = _int_arg(arguments, "durationMin", 45)
    if err:
        return _fail(_TOOL_LESSON, "INVALID_DURATION", err)
    duration = max(10, min(duration or 45, 240))

    system_prompt = (
        "你是中文教学设计专家，熟悉义务教育与高中课程标准。"
        "按给定学段、主题与课时长度设计一节可直接上课的教案；教学目标可观察可评价，"
        "教学环节写清时间分配与师生活动，不编造教材页码或具体数据。"
        "只输出一个 JSON 对象，不要 markdown 代码围栏，不要解释。"
        "JSON 字段：objectives（字符串数组，3-4 条教学目标）、"
        "outline（完整教案正文，含教学重难点、环节与时间分配、师生活动、板书设计）、"
        "slides（字符串数组，6-10 页课件大纲，每项含页码与要点）、"
        "homework（课后作业与分层建议）。"
    )
    user_prompt = f"主题：{topic}\n学段/年级：{grade}\n课时长度：{duration} 分钟"
    text, meta, failure = await _complete(_TOOL_LESSON, arguments, system_prompt, user_prompt)
    if failure:
        return failure

    objectives: list[str] = []
    slides: list[str] = []
    outline = ""
    homework = ""
    parsed = _parse_json_object(text or "")
    if parsed is not None:
        objectives = _normalize_items(parsed.get("objectives"), 8)
        slides = _normalize_items(parsed.get("slides"), 20)
        outline = str(parsed.get("outline") or "").strip()
        homework = str(parsed.get("homework") or "").strip()
    if not outline:
        outline = (text or "").strip().strip('"“”')
    if not outline:
        return _fail(_TOOL_LESSON, "EMPTY_RESULT", "模型没有产出教案，请重试或换个说法")
    return {
        "tool": _TOOL_LESSON,
        "ok": True,
        "topic": topic,
        "grade": grade,
        "durationMin": duration,
        "objectives": objectives,
        "outline": outline,
        "slides": slides,
        "homework": homework,
        "charCount": _char_count(outline),
        **meta,
    }