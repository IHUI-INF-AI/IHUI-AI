# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""知识卡提取工具（2026-12-29 立）。

把一段对话/文档正文交给模型抽成结构化知识卡，再经既有 `/api/knowledge-cards`
端点查重、落库；归属由内部服务票注入的当前用户决定，不写全局卡、不读他人卡。
"""

from __future__ import annotations

import re
from typing import Any

from .api_ops_common import api_request
from .content_suite_tools import _complete, _parse_json_object

_TOOL = "extract_knowledge_cards"
_KINDS = {"experience", "fact", "practices", "pitfall"}
_UID_RE = re.compile(r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}")
_MAX_SOURCE_CHARS = 20000
_MAX_COUNT = 10


def _fail(code: str, message: str) -> dict[str, Any]:
    return {"tool": _TOOL, "ok": False, "errorCode": code, "message": message}


def _normalize_card(raw: Any) -> dict[str, Any] | None:
    if not isinstance(raw, dict):
        return None
    title = str(raw.get("title") or "").strip()[:300]
    content = str(raw.get("content") or "").strip()[:20000]
    if not title or not content:
        return None
    kind = str(raw.get("kind") or "").strip()
    if kind not in _KINDS:
        kind = "fact"
    raw_tags = raw.get("tags")
    tags: list[str] = []
    if isinstance(raw_tags, list):
        for item in raw_tags:
            tag = str(item).strip()[:50]
            if tag and tag not in tags:
                tags.append(tag)
    return {"kind": kind, "title": title, "content": content, "tags": tags[:20]}


async def _exists(repo_name: str, title: str, user_id: str) -> bool:
    found = await api_request(
        "GET",
        "/api/knowledge-cards/search",
        tool=_TOOL,
        user_id=user_id,
        params={"q": title[:200], "repoName": repo_name, "limit": 10},
        scope="knowledge-card",
        timeout=15.0,
    )
    if not found.get("ok"):
        return False
    rows = found.get("data")
    if not isinstance(rows, list):
        return False
    target = title.strip().casefold()
    return any(
        isinstance(row, dict) and str(row.get("title") or "").strip().casefold() == target
        for row in rows
    )


async def extract_knowledge_cards(arguments: dict[str, Any]) -> dict[str, Any]:
    """从文本抽取知识卡并去重入库，返回每张卡的保存状态。"""
    if not isinstance(arguments, dict):
        return _fail("INVALID_ARGS", "arguments 必须为 dict")
    source = arguments.get("source")
    if not isinstance(source, str) or not source.strip():
        return _fail("MISSING_SOURCE", "source 必填且不能为空")
    source = source.strip()
    if len(source) > _MAX_SOURCE_CHARS:
        return _fail("SOURCE_TOO_LONG", f"source 最多 {_MAX_SOURCE_CHARS} 字")

    count = arguments.get("count", 3)
    if isinstance(count, bool) or not isinstance(count, int):
        return _fail("INVALID_COUNT", "count 必须为整数")
    count = max(1, min(count, _MAX_COUNT))

    repo_name = arguments.get("repoName", arguments.get("repo_name", "general"))
    if not isinstance(repo_name, str) or not repo_name.strip():
        return _fail("INVALID_REPO", "repoName 必须为非空字符串")
    repo_name = repo_name.strip()[:200]

    user_id = str(arguments.get("__user_id") or "").strip()
    if not user_id or not _UID_RE.fullmatch(user_id):
        return _fail("MISSING_USER", "缺少合法的当前用户身份")

    system_prompt = (
        "你是知识整理助手。只能从用户给的原文中提炼可以复用的知识卡，不得编造原文没有的事实。"
        "每张卡聚焦一条可独立理解的知识：kind 只能是 experience/fact/practices/pitfall，"
        "title 简洁明确，content 用 1-3 句说清结论与适用条件，tags 给 1-5 个检索关键词。"
        f"最多提炼 {count} 张；原文没有可复用知识时返回空数组，不要凑数。"
        "只输出一个 JSON 对象，不要 markdown 代码围栏，不要解释。"
        'JSON 字段：cards（对象数组，每项含 kind/title/content/tags）。'
    )
    user_prompt = f"请从以下原文提炼知识卡（最多 {count} 张）：\n\n{source}"
    text, meta, failure = await _complete(_TOOL, arguments, system_prompt, user_prompt)
    if failure:
        return failure

    parsed = _parse_json_object(text or "")
    raw_cards = parsed.get("cards") if isinstance(parsed, dict) else None
    if not isinstance(raw_cards, list):
        return _fail("INVALID_MODEL_OUTPUT", "模型没有返回结构化知识卡，请重试")
    cards = [card for card in (_normalize_card(item) for item in raw_cards) if card][:count]
    deduped: list[dict[str, Any]] = []
    seen_titles: set[str] = set()
    for card in cards:
        key = card["title"].casefold()
        if key in seen_titles:
            continue
        seen_titles.add(key)
        deduped.append(card)
    cards = deduped
    if not cards:
        return {
            "tool": _TOOL,
            "ok": True,
            "extracted": 0,
            "saved": 0,
            "duplicates": 0,
            "failed": 0,
            "cards": [],
            "repoName": repo_name,
            "message": "原文中没有提炼出可入库的知识卡",
            **meta,
        }

    results: list[dict[str, Any]] = []
    saved = duplicates = failed = 0
    for card in cards:
        if await _exists(repo_name, card["title"], user_id):
            duplicates += 1
            results.append({**card, "status": "duplicate"})
            continue
        created = await api_request(
            "POST",
            "/api/knowledge-cards",
            tool=_TOOL,
            user_id=user_id,
            body={
                "repoName": repo_name,
                "kind": card["kind"],
                "title": card["title"],
                "content": card["content"],
                "tags": card["tags"],
                "userId": user_id,
            },
            scope="knowledge-card",
            timeout=20.0,
        )
        if created.get("ok"):
            saved += 1
            results.append({**card, "status": "saved", "id": created.get("id")})
        else:
            failed += 1
            results.append(
                {
                    **card,
                    "status": "failed",
                    "errorCode": created.get("errorCode"),
                    "errorMessage": created.get("message"),
                }
            )

    if failed and not saved and not duplicates:
        return _fail(
            str(results[0].get("errorCode") or "SAVE_FAILED"),
            str(results[0].get("errorMessage") or "知识卡入库失败"),
        )
    return {
        "tool": _TOOL,
        "ok": True,
        "repoName": repo_name,
        "extracted": len(cards),
        "saved": saved,
        "duplicates": duplicates,
        "failed": failed,
        "cards": results,
        **meta,
    }