# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""记忆来源判定（2026-12-13 立）。

背景（实测）：库里 169 条语义记忆的 sessionId 全是 `task-suite-xxxx` ——
benchmarks/tool-use 评测脚本用自造 session id 打真实接口，记忆落到了真实账号。
后果不只是面板难看：真实对话检索时会把「月薪 15000、两个孩子」这种测试用例
编出来的事实当成用户画像召回，总管对用户的判断从根上就是错的。

处置分两半：
  1. 写入侧止血 —— session id 命中评测/自检前缀就不写记忆（本模块 is_internal_session_id）；
  2. 读取侧标真 —— 面板把存量标成「评测自检」并给一键清理，不偷偷混在真实记忆里。

真相源：app/data/internal_session_prefixes.json —— 写入侧（本模块）与读取侧
apps/api 的 utils/memory-provenance.ts 共读同一份，避免两处判据漂移。
"""

from __future__ import annotations

import json
import logging
from functools import lru_cache
from pathlib import Path

logger = logging.getLogger(__name__)

_PREFIXES_PATH = Path(__file__).resolve().parents[1] / "data" / "internal_session_prefixes.json"

# 文件读不到时的最小兜底：只保最典型的两条（当前实际在用的评测前缀），
# 宁可漏标一类，也好过把真实会话误判成评测（后者会静默丢掉用户真记忆）。
_FALLBACK_PREFIXES = ("task-suite-", "eval-run-")


@lru_cache(maxsize=1)
def _prefixes() -> tuple[str, ...]:
    try:
        raw = json.loads(_PREFIXES_PATH.read_text(encoding="utf-8"))
        prefixes = tuple(
            str(item).strip().lower() for item in raw.get("prefixes", []) if str(item).strip()
        )
        if prefixes:
            return prefixes
        logger.warning("内部会话前缀文件结构不完整，回退内置集合：%s", _PREFIXES_PATH)
    except (OSError, ValueError, TypeError) as exc:
        logger.warning("内部会话前缀文件不可读，回退内置集合：%s（%s）", _PREFIXES_PATH, exc)
    return _FALLBACK_PREFIXES


def is_internal_session_id(session_id: str | None) -> bool:
    """会话 id 是否属于评测/自检产物（这些内容绝不能进用户画像）。"""
    value = (session_id or "").strip().lower()
    if not value:
        return False
    return any(value.startswith(prefix) for prefix in _prefixes())


def is_internal_memory_metadata(metadata: dict[str, object] | None) -> bool:
    """记忆条目的 metadata 是否标记了评测来源（供读取侧/回填脚本复用）。"""
    if not metadata:
        return False
    return is_internal_session_id(str(metadata.get("sessionId") or ""))
