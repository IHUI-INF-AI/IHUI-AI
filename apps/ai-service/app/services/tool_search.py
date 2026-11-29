# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具检索内核：把 156 枚工具缩到 3–5 个候选，供 tool_search / invoke_tool 路由使用。

这是“检索缩候选”的生产版最小内核，不直接决定最终选择：模型拿到候选后，再按
`input_schema` 调 `invoke_tool`。默认走 BM25 + 中英词典 + 查询扩展；embedding
混合是下一步的可插拔升级，不在本模块里偷偷联网。
"""

from __future__ import annotations

import json
import math
import os
import re
import threading
from collections import Counter
from dataclasses import dataclass
from pathlib import Path
from typing import Any

TOKEN_RE = re.compile(r"[a-z0-9_]+|[\u4e00-\u9fff]+")
DATA_DIR = Path(__file__).with_name("tool_search_data")

# 常驻核心工具：高频、低歧义、且覆盖“读 / 写 / 跑 / 搜 / 看 / 交付”基本盘。
# 高危工具（write_file / run_command / browser_click_element / computer_* 等）不在这里，
# 由 agents.py 按高危名单强制展开，避免 invoke_tool 绕过审批门。
DEFAULT_CORE_TOOLS: tuple[str, ...] = (
    "read_file",
    "write_file",
    "file_edit",
    "run_command",
    "web_search",
    "browser_navigate",
    "browser_screenshot",
    "computer_screenshot_screen",
    "present_files",
    "todo_read",
    "todo_write",
    "ask_user_question",
)


def is_tool_search_enabled() -> bool:
    """生产开关：默认 off，显式 on/1/true/yes 才启用。"""
    return os.environ.get("TOOL_SEARCH_ENABLED", "off").strip().lower() in (
        "on",
        "1",
        "true",
        "yes",
    )


def _load_json(name: str) -> Any:
    path = DATA_DIR / name
    if not path.exists():
        return []
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return []


def tokenize(text: str) -> list[str]:
    tokens: list[str] = []
    for chunk in TOKEN_RE.findall((text or "").lower()):
        if chunk.isascii():
            if len(chunk) >= 2:
                tokens.append(chunk)
            continue
        tokens.extend(chunk)
        tokens.extend(chunk[i : i + 2] for i in range(len(chunk) - 1))
    return tokens


def _contains(text: str, variant: str) -> bool:
    if variant.isascii():
        return re.search(rf"(?<![a-z0-9_]){re.escape(variant)}(?![a-z0-9_])", text) is not None
    return variant in text


def expand_query(text: str, synonyms: list[dict[str, Any]] | None = None) -> str:
    """把用户口语变体补回 canonical 词，解决“没交钱 → 欠费”这类词面断裂。"""
    parts = [text or ""]
    lower = (text or "").lower()
    for entry in synonyms or []:
        canonical = str(entry.get("canonical") or "")
        variants = entry.get("variants") or []
        if canonical and any(_contains(lower, str(variant).lower()) for variant in variants):
            parts.append(canonical)
    return " ".join(dict.fromkeys(parts))


def expand_terms(text: str, lexicon: list[dict[str, Any]] | None = None) -> str:
    parts = [text or ""]
    lower = (text or "").lower()
    for entry in lexicon or []:
        variants = [*(entry.get("zh") or []), *(entry.get("en") or [])]
        if any(_contains(lower, str(v).lower()) for v in variants):
            parts.extend(entry.get("zh") or [])
            parts.extend(entry.get("en") or [])
    return " ".join(dict.fromkeys(parts))


def _document(
    tool: Any,
    aliases: list[str] | None = None,
    lexicon: list[dict[str, Any]] | None = None,
) -> list[str]:
    schema = getattr(tool, "input_schema", None) or {}
    props = schema.get("properties") or {}
    tokens: list[str] = []
    tokens.extend(tokenize(getattr(tool, "name", "")) * 3)
    tokens.extend(tokenize(expand_terms(getattr(tool, "description", "") or "", lexicon)))
    for name, value in props.items():
        tokens.extend(tokenize(name) * 2)
        if isinstance(value, dict):
            tokens.extend(tokenize(expand_terms(value.get("description") or "", lexicon)))
    tokens.extend(tokenize(" ".join(aliases or [])) * 2)
    return tokens


class _BM25:
    def __init__(self, docs: dict[str, list[str]], k1: float = 1.5, b: float = 0.75) -> None:
        self.docs = docs
        self.k1 = k1
        self.b = b
        self.avgdl = sum(len(doc) for doc in docs.values()) / max(1, len(docs))
        self.tf = {name: Counter(doc) for name, doc in docs.items()}
        self.df: Counter[str] = Counter()
        for doc in docs.values():
            self.df.update(set(doc))
        self.n = len(docs)

    def idf(self, term: str) -> float:
        df = self.df.get(term, 0)
        return 0.0 if df == 0 else math.log((self.n - df + 0.5) / (df + 0.5) + 1.0)

    def score(self, query: str, name: str) -> float:
        q = Counter(tokenize(query))
        tf = self.tf[name]
        dl = len(self.docs[name])
        total = 0.0
        for term, qf in q.items():
            f = tf.get(term, 0)
            if not f:
                continue
            total += (
                self.idf(term)
                * (f * (self.k1 + 1))
                / (f + self.k1 * (1 - self.b + self.b * dl / self.avgdl))
                * qf
            )
        return total

    def rank(self, query: str) -> list[tuple[str, float]]:
        return sorted(
            ((name, self.score(query, name)) for name in self.docs),
            key=lambda item: (-item[1], item[0]),
        )


@dataclass(frozen=True)
class ToolSearchHit:
    name: str
    description: str
    input_schema: dict[str, Any]
    score: float

    def as_dict(self) -> dict[str, Any]:
        return {
            "name": self.name,
            "description": self.description,
            "input_schema": self.input_schema,
            "score": round(self.score, 4),
        }


class ToolSearchIndex:
    """一个只读索引；线程安全由调用方保证（build_index 用锁）。"""

    def __init__(self, tools: list[Any]) -> None:
        self.tools = {getattr(tool, "name", ""): tool for tool in tools}
        self.aliases = _load_json("tool-aliases.json")
        self.synonyms = _load_json("query-synonyms.json")
        self.lexicon = _load_json("bilingual-lexicon.json")
        self.bm25 = _BM25(
            {
                name: _document(tool, self.aliases.get(name) if isinstance(self.aliases, dict) else None, self.lexicon)
                for name, tool in self.tools.items()
            }
        )

    def search(self, query: str, limit: int = 5) -> list[ToolSearchHit]:
        expanded = expand_query(query, self.synonyms)
        hits: list[ToolSearchHit] = []
        for name, score in self.bm25.rank(expanded)[: max(1, min(limit, 8))]:
            tool = self.tools[name]
            hits.append(
                ToolSearchHit(
                    name=name,
                    description=(getattr(tool, "description", "") or "")[:600],
                    input_schema=dict(getattr(tool, "input_schema", None) or {}),
                    score=score,
                )
            )
        return hits


_INDEX_LOCK = threading.Lock()
_INDEX: ToolSearchIndex | None = None
_INDEX_SIGNATURE: tuple[int, tuple[str, ...]] | None = None


def build_index(tools: list[Any] | None = None) -> ToolSearchIndex:
    """按当前工具面构建并缓存索引；工具名/数量变了自动重建。"""
    global _INDEX, _INDEX_SIGNATURE
    if tools is None:
        from .mcp_server import mcp_server

        tools = list(mcp_server.list_tools())
    signature = (len(tools), tuple(sorted(getattr(tool, "name", "") for tool in tools)))
    if _INDEX is not None and _INDEX_SIGNATURE == signature:
        return _INDEX
    with _INDEX_LOCK:
        if _INDEX is None or _INDEX_SIGNATURE != signature:
            _INDEX = ToolSearchIndex(tools)
            _INDEX_SIGNATURE = signature
    return _INDEX
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
