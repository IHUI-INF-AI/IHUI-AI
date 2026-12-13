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
SUMMARIZE_SYSTEM_PROMPT = (
    "你是记忆提炼助手。从对话中提炼值得长期记住的用户信息,包括:\n"
    "- 用户长期事实:职业、所在城市、技术栈、身份背景等\n"
    "- 用户偏好:喜欢/不喜欢的风格、工具、语言、使用习惯\n"
    "- 已完成事项:重要决策、项目结论、双方确认过的约定\n\n"
    "只提炼明确、可复用、有价值的信息,忽略一次性任务细节和临时上下文。\n"
    "用 1-3 句简洁中文概括,直接输出文本,不要 JSON,不要任何前缀。\n"
    "若本轮对话确实没有值得长期记住的信息,只输出:无"
)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
