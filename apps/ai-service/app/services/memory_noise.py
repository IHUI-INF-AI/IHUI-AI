# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""空记忆判定与提炼提示词（2026-12-13 立）。

背景（实测）：提炼提示词要求「没有值得记住的就只输出:无」，但模型常回整句
「没有足够的对话内容可提炼出值得长期记住的用户信息。」。旧写法只挡精确等于
无/没有/[] 三种形态，memory_service 那处甚至只挡空串 ⇒ 空话被当记忆写库
（187 条语义记忆里有一批就是这种）。

真相源：app/data/empty_memory_markers.json —— 写入侧（本模块）与读取侧
apps/api 的 /memory/layers 共读同一份，避免两处判据漂移。

失效方向：宁可多拦（把疑似空话当空话，最多少记一条），不可放过（空话一旦入库
就要人工清）。
"""

from __future__ import annotations

import json
import logging
import re
from functools import lru_cache
from pathlib import Path

logger = logging.getLogger(__name__)

_MARKERS_PATH = Path(__file__).resolve().parents[1] / "data" / "empty_memory_markers.json"

# 文件读不到时的最小兜底：只保三个最典型形态，宁可少拦也不误杀真实记忆。
_FALLBACK_EXACT = frozenset({"无", "没有", "[]", "无。", "没有。", "none", "null"})
_FALLBACK_MARKERS = ("没有足够的对话内容", "未提供可确认", "无法据此确认")
_FALLBACK_MAX_CHARS = 90


@lru_cache(maxsize=1)
def _rules() -> tuple[frozenset[str], tuple[str, ...], int]:
    try:
        raw = json.loads(_MARKERS_PATH.read_text(encoding="utf-8"))
        exact = frozenset(
            str(item).strip().lower() for item in raw.get("exact", []) if str(item).strip()
        )
        markers = tuple(str(item).strip() for item in raw.get("markers", []) if str(item).strip())
        max_chars = int(raw.get("maxCharsForMarker", _FALLBACK_MAX_CHARS))
        if exact and markers and max_chars > 0:
            return exact, markers, max_chars
        logger.warning("空记忆标记文件结构不完整，回退内置集合：%s", _MARKERS_PATH)
    except (OSError, ValueError, TypeError) as exc:
        logger.warning("空记忆标记文件不可读，回退内置集合：%s（%s）", _MARKERS_PATH, exc)
    return _FALLBACK_EXACT, _FALLBACK_MARKERS, _FALLBACK_MAX_CHARS


def is_likely_empty_memory(text: str | None) -> bool:
    """判断一段提炼结果是不是「什么都没提炼出来」。"""
    value = (text or "").strip()
    if not value:
        return True
    exact, markers, max_chars = _rules()
    if value.lower() in exact:
        return True
    if len(value) > max_chars:
        return False
    return any(marker in value for marker in markers)


# 提炼提示词唯一实现：两处调用（routers/llm.py 的 memoryUpdates、
# services/memory_service.py 的 consolidate）原本各写一份且不一致
# （后者缺「只输出:无」的兜底句），统一到这里。
#
# 2026-12-13 原子化：从「1-3 句整段摘要」改成「每条一个事实、独立成行」。
# 原因：整段摘要被检索命中后是整段塞进上下文，一条里混着多个事实，
# 既费 token 又容易被当成一整句误读。原子化后每条记忆只讲一件事。
SUMMARIZE_SYSTEM_PROMPT = (
    "你是记忆提炼助手。从对话中提炼值得长期记住的用户信息，每条只讲一个事实或偏好。\n\n"
    "要求：\n"
    "- 每条不超过 30 字，独立成行，行首用「- 」\n"
    "- 最多 5 条；只写明确、可复用、有价值的信息（长期事实/偏好/已确认的约定），"
    "忽略一次性任务细节、临时上下文和操作失败记录\n"
    "- 不要编号、不要标题、不要任何解释\n"
    "- 若本轮对话确实没有值得长期记住的信息，只输出：无"
)

# 原子事实的硬边界：最多 5 条、单条 60 字（提示词要 30 字，这里留一倍余量给模型不守格式）
ATOMIC_FACT_MAX_ITEMS = 5
ATOMIC_FACT_MAX_CHARS = 60

# 行首项目符号/序号：`- `、`* `、`· `、`1. `、`1、`、`(1)` 都要剥掉
_BULLET_PREFIX = re.compile(r"^\s*(?:[-*·•]|\d+[.、)]|\(\d+\))\s*")


def split_atomic_facts(
    summary: str,
    *,
    max_items: int = ATOMIC_FACT_MAX_ITEMS,
    max_chars: int = ATOMIC_FACT_MAX_CHARS,
) -> list[str]:
    """把提炼结果拆成原子事实（一条一个事实），去重保序，最多 max_items 条。

    模型偶尔仍回整段、不带换行：此时先按「；」「。」拆句；如果还是拆不出多条
    且原文超长，整段保留 —— 宁可留一段长记忆，也不硬截断丢信息。
    """
    text = (summary or "").strip()
    if not text:
        return []

    lines = [ln for ln in text.splitlines() if ln.strip()]
    if len(lines) <= 1:
        parts = [p for p in re.split(r"[；;。]\s*", text) if p.strip()]
        if len(parts) <= 1 and len(text) > max_chars:
            return [text]
        lines = parts or [text]

    out: list[str] = []
    seen: set[str] = set()
    for raw in lines:
        fact = _BULLET_PREFIX.sub("", raw).strip()
        if not fact:
            continue
        if len(fact) > max_chars:
            fact = fact[: max_chars - 1].rstrip() + "…"
        key = fact.lower()
        if key in seen:
            continue
        seen.add(key)
        out.append(fact)
        if len(out) >= max_items:
            break
    return out
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
