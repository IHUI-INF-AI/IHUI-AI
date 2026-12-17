# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""BFCL v4 Agentic(40% 权重)评测适配器 —— P1-4「先做到能测」。

官方 BFCL v4 overall 权重:non_live 10 / live 10 / irrelevance 10 / multi_turn 30 /
**agentic 40**。本仓此前只接了 multi_turn_base(30% 那一档),agentic 这 40% 完全
没量过。本脚本把三族全部接上,判分直接用官方 `agentic_checker`(答案别名包含判定):

1. Web Search(base / no_snippet):100 题,工具 `search_engine_query` /
   `fetch_url_content`,题面与 ground_truth 来自 `BFCL_v4_web_search.json` 与
   `possible_answer/BFCL_v4_web_search.json`。两种变体只差一个开关:
   - web_search_base      —— 搜索结果带 `body` 摘要;
   - web_search_no_snippet —— 搜索结果只有 title/href,模型必须再 fetch 页面。
   官方后端依赖付费 SerpAPI;这里默认用零成本的 DuckDuckGo HTML 端点,并支持
   注入 `search_fn` / `fetch_fn`(离线测试、自建检索后端都走这个口)。
2. Memory(kv / vector / rec_sum):155 题(5 个 scenario × prereq 会话链 + 提问)。
   官方 MemoryAPI_kv/_vector 依赖 rank_bm25 / sentence_transformers / faiss 且会
   下模型;为满足「零付费、离线可测」,这里提供纯标准库的同名工具后端
   `LocalMemoryBackend`(kv: 键值+关键词召回;vector: 词袋余弦;rec_sum: 递归摘要
   文本),题面、工具文档名与 ground_truth 与官方一致,状态快照按 scenario 落盘,
   先跑 prereq 写入阶段,再跑提问阶段。
3. Format Sensitivity:26 种提示格式配置 × 200 条抽样题 = 5200 组合的矩阵与
   提示包装器(`load_format_sensitivity_matrix` / `format_instruction`),把官方
   `BFCL_v4_format_sensitivity.json` 的 8 类抽样 id 展开成可测矩阵。

用法(离线冒烟 / 查看矩阵):
  python fc-bench/enterprise/agentloop_bfcl_agentic_bench.py --suite web_search --variant base --limit 2 --dry-run
  python fc-bench/enterprise/agentloop_bfcl_agentic_bench.py --suite memory --memory-backend kv --limit 2 --dry-run
  python fc-bench/enterprise/agentloop_bfcl_agentic_bench.py --suite format_sensitivity --dry-run
"""

from __future__ import annotations

import argparse
import asyncio
import copy
import importlib.util
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Callable

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
DEPS = ROOT / "fc-bench" / ".deps" / "bfcl_eval"
if DEPS.exists():
    sys.path.insert(0, str(DEPS))
sys.path.insert(0, str(ROOT / "apps" / "ai-service"))
sys.path.insert(0, str(HERE))

DATA_DIR = DEPS / "bfcl_eval" / "data"
FUNC_DOC_DIR = DATA_DIR / "multi_turn_func_doc"
PREREQ_DIR = DATA_DIR / "memory_prereq_conversation"
WEB_SEARCH_FILE = DATA_DIR / "BFCL_v4_web_search.json"
WEB_SEARCH_ANSWER_FILE = DATA_DIR / "possible_answer" / "BFCL_v4_web_search.json"
MEMORY_FILE = DATA_DIR / "BFCL_v4_memory.json"
MEMORY_ANSWER_FILE = DATA_DIR / "possible_answer" / "BFCL_v4_memory.json"
FORMAT_SENS_FILE = DATA_DIR / "BFCL_v4_format_sensitivity.json"

WEB_VARIANTS = ("base", "no_snippet")
MEMORY_BACKENDS = ("kv", "vector", "rec_sum")
MEMORY_DOC_FILES = {
    "kv": "memory_kv.json",
    "vector": "memory_vector.json",
    "rec_sum": "memory_rec_sum.json",
}

AGENTIC_SYSTEM_PROMPT = (
    "You are a precise tool-using assistant. Use the provided tools whenever the "
    "request requires external information, stored memory, or more than one step. "
    "After gathering what you need, stop calling tools and give a concise final "
    "answer containing the exact facts the user asked for. Never call a tool that "
    "is not needed; never repeat a call that already succeeded."
)

_MAX_SNIPPET = 3000


def _jsonl(path: Path) -> list[dict[str, Any]]:
    return [
        json.loads(line)
        for line in Path(path).read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]


def _fix_schema(node: Any) -> Any:
    """把 BFCL 的 Python 类型名递归改成 JSON Schema/OpenAI 能接受的类型名。"""
    type_map = {
        "dict": "object",
        "float": "number",
        "bool": "boolean",
        "str": "string",
        "int": "integer",
        "list": "array",
    }
    if isinstance(node, dict):
        fixed = {k: _fix_schema(v) for k, v in node.items()}
        if isinstance(fixed.get("type"), str):
            fixed["type"] = type_map.get(fixed["type"], fixed["type"])
        return fixed
    if isinstance(node, list):
        return [_fix_schema(x) for x in node]
    return node


def _stringify(value: Any) -> str:
    if isinstance(value, str):
        return value
    try:
        return json.dumps(value, ensure_ascii=False, default=str)
    except (TypeError, ValueError):
        return repr(value)


def _load_func_docs(filename: str) -> list[dict[str, Any]]:
    path = FUNC_DOC_DIR / filename
    return _jsonl(path)


def _build_tool_definitions(docs: list[dict[str, Any]], owner: Any) -> list[Any]:
    """把官方 func doc 变成 AgentLoopV2 的 ToolDefinition,执行转给 owner 的同名方法。"""
    from app.services.agent_loop_v2 import ToolDefinition

    tools: list[Any] = []
    for doc in docs:
        name = str(doc.get("name") or "")
        if not name or not hasattr(owner, name):
            continue
        parameters = _fix_schema(doc.get("parameters") or {})
        if not isinstance(parameters, dict):
            parameters = {}
        parameters.setdefault("type", "object")
        parameters.setdefault("properties", {})
        if parameters.get("type") != "object":
            parameters["type"] = "object"

        async def executor(
            args: dict[str, Any],
            _name: str = name,
            _owner: Any = owner,
        ) -> dict[str, Any]:
            try:
                result = getattr(_owner, _name)(**(args or {}))
                return {"ok": True, "output": _stringify(result)}
            except Exception as exc:  # noqa: BLE001 - 工具错误回给模型,不炸整题
                return {"ok": False, "error": f"{type(exc).__name__}: {exc}"}

        tools.append(
            ToolDefinition(
                name=name,
                description=str(doc.get("description") or name),
                parameters=parameters,
                executor=executor,
            )
        )
    return tools


# ---------------------------------------------------------------------------
# 1) Web Search
# ---------------------------------------------------------------------------

_TAG_RE = re.compile(r"<[^>]+>")
_SCRIPT_RE = re.compile(r"<(script|style)[^>]*>.*?</\1>", re.IGNORECASE | re.DOTALL)
_DDG_A_RE = re.compile(
    r'<a[^>]+class="result__a"[^>]*href="([^"]+)"[^>]*>(.*?)</a>', re.IGNORECASE | re.DOTALL
)
_DDG_SNIP_RE = re.compile(
    r'<a[^>]+class="result__snippet"[^>]*>(.*?)</a>', re.IGNORECASE | re.DOTALL
)


def _clean_html(text: str) -> str:
    import html

    return html.unescape(_TAG_RE.sub("", text or "")).strip()


def default_web_search(keywords: str, max_results: int = 10, region: str = "wt-wt") -> list[dict[str, str]]:
    """零成本默认检索:DuckDuckGo HTML 端点(lite/html),不花钱、不需要 key。"""
    body = urllib.parse.urlencode({"q": keywords, "kl": region or "wt-wt"}).encode("utf-8")
    req = urllib.request.Request(
        "https://html.duckduckgo.com/html/",
        data=body,
        headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) IHUI-Eval/1.0"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=20) as resp:  # noqa: S310 - 固定公开检索端点
        html_text = resp.read().decode("utf-8", errors="replace")
    titles = _DDG_A_RE.findall(html_text)
    snippets = _DDG_SNIP_RE.findall(html_text)
    results: list[dict[str, str]] = []
    for idx, (href, title_raw) in enumerate(titles[: max(1, int(max_results))]):
        if "uddg=" in href:
            try:
                href = urllib.parse.unquote(
                    urllib.parse.parse_qs(urllib.parse.urlparse(href).query).get("uddg", [href])[0]
                )
            except Exception:  # noqa: BLE001
                pass
        body_text = _clean_html(snippets[idx]) if idx < len(snippets) else ""
        results.append({"title": _clean_html(title_raw), "href": href, "body": body_text})
    return results


def default_fetch_url(url: str) -> str:
    req = urllib.request.Request(
        url, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) IHUI-Eval/1.0"}
    )
    with urllib.request.urlopen(req, timeout=20) as resp:  # noqa: S310 - 官方工具语义就是抓公开 URL
        raw = resp.read().decode("utf-8", errors="replace")
    text = _clean_html(_SCRIPT_RE.sub(" ", raw))
    return text[:_MAX_SNIPPET] + ("…(truncated)" if len(text) > _MAX_SNIPPET else "")


class WebSearchWorld:
    """BFCL WebSearchAPI 的零成本替身:同工具名、同参数,按 show_snippet 裁摘要。"""

    def __init__(
        self,
        *,
        show_snippet: bool = True,
        search_fn: Callable[..., list[dict[str, str]]] | None = None,
        fetch_fn: Callable[[str], str] | None = None,
    ) -> None:
        self.show_snippet = bool(show_snippet)
        self.search_fn = search_fn or default_web_search
        self.fetch_fn = fetch_fn or default_fetch_url

    def search_engine_query(
        self, keywords: str, max_results: int = 10, region: str = "wt-wt"
    ) -> Any:
        try:
            raw = self.search_fn(keywords, int(max_results or 10), region or "wt-wt")
        except Exception as exc:  # noqa: BLE001
            return {"error": f"{type(exc).__name__}: {exc}"}
        results = []
        for item in list(raw or [])[: max(1, int(max_results or 10))]:
            row = {"title": str(item.get("title") or ""), "href": str(item.get("href") or "")}
            if self.show_snippet:
                row["body"] = str(item.get("body") or "")
            results.append(row)
        return results

    def fetch_url_content(self, url: str, mode: str = "raw") -> Any:
        try:
            return self.fetch_fn(url)
        except Exception as exc:  # noqa: BLE001
            return {"error": f"{type(exc).__name__}: {exc}"}

    def tools(self) -> list[Any]:
        return _build_tool_definitions(_load_func_docs("web_search.json"), self)


def load_web_search_cases(variant: str = "base", limit: int = 0) -> list[dict[str, Any]]:
    if variant not in WEB_VARIANTS:
        raise ValueError(f"variant 必须是 {WEB_VARIANTS}")
    rows = _jsonl(WEB_SEARCH_FILE)
    answers = {str(r["id"]): r for r in _jsonl(WEB_SEARCH_ANSWER_FILE)}
    cases: list[dict[str, Any]] = []
    for idx, row in enumerate(rows):
        rid = str(row.get("id") or f"web_search_{idx}")
        ans = answers.get(rid) or {}
        cases.append(
            {
                "id": f"web_search_{variant}_{idx}",
                "suite": f"web_search_{variant}",
                "source_id": rid,
                "question": copy.deepcopy(row.get("question") or []),
                "ground_truth": list(ans.get("ground_truth") or []),
                "num_hops": ans.get("num_hops"),
                "show_snippet": variant == "base",
            }
        )
    return cases[:limit] if limit and limit > 0 else cases


# ---------------------------------------------------------------------------
# 2) Memory(kv / vector / rec_sum)本地纯标准库后端
# ---------------------------------------------------------------------------

_KEY_RE = re.compile(r"^[a-z]+(_[a-z0-9]+)*$")
_TOKEN_RE = re.compile(r"[a-z0-9]+", re.IGNORECASE)


def _tokens(text: str) -> list[str]:
    return _TOKEN_RE.findall(str(text or "").lower())


def _cosine(a: str, b: str) -> float:
    ta, tb = _tokens(a), _tokens(b)
    if not ta or not tb:
        return 0.0
    from collections import Counter

    ca, cb = Counter(ta), Counter(tb)
    dot = sum(v * cb.get(k, 0) for k, v in ca.items())
    na = sum(v * v for v in ca.values()) ** 0.5
    nb = sum(v * v for v in cb.values()) ** 0.5
    return dot / (na * nb) if na and nb else 0.0


class LocalMemoryBackend:
    """BFCL Memory tool 面的零成本替身(kv / vector / rec_sum 三形态)。

    方法名与官方 func doc 完全同名;状态可用 `to_dict` / `load` 落盘快照,
    让 prereq 写入阶段与提问阶段之间跨进程/跨实例延续。
    """

    def __init__(self, backend: str = "kv") -> None:
        if backend not in MEMORY_BACKENDS:
            raise ValueError(f"backend 必须是 {MEMORY_BACKENDS}")
        self.backend = backend
        self.core_memory: dict[str, str] = {}
        self.archival_memory: dict[str, str] = {}
        self.core_entries: list[dict[str, Any]] = []
        self.archival_entries: list[dict[str, Any]] = []
        self._next_id = 1
        self.summary = ""

    # ---- 快照 ----
    def to_dict(self) -> dict[str, Any]:
        return {
            "backend": self.backend,
            "core_memory": self.core_memory,
            "archival_memory": self.archival_memory,
            "core_entries": self.core_entries,
            "archival_entries": self.archival_entries,
            "next_id": self._next_id,
            "summary": self.summary,
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "LocalMemoryBackend":
        inst = cls(str(data.get("backend") or "kv"))
        inst.core_memory = dict(data.get("core_memory") or {})
        inst.archival_memory = dict(data.get("archival_memory") or {})
        inst.core_entries = list(data.get("core_entries") or [])
        inst.archival_entries = list(data.get("archival_entries") or [])
        inst._next_id = int(data.get("next_id") or 1)
        inst.summary = str(data.get("summary") or "")
        return inst

    def save(self, path: Path) -> None:
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        Path(path).write_text(
            json.dumps(self.to_dict(), ensure_ascii=False, indent=2), encoding="utf-8"
        )

    @classmethod
    def load(cls, path: Path, backend: str = "kv") -> "LocalMemoryBackend":
        path = Path(path)
        if not path.exists():
            return cls(backend)
        return cls.from_dict(json.loads(path.read_text(encoding="utf-8")))

    # ---- kv 形态 ----
    @staticmethod
    def _kv_add(store: dict[str, str], key: str, value: str, cap: int, max_len: int) -> dict[str, Any]:
        key, value = str(key), str(value)
        if not _KEY_RE.match(key):
            return {"error": "Key must be in snake_case format and cannot contain spaces."}
        if key in store:
            return {"error": "Key name must be unique."}
        if len(store) >= cap:
            return {"error": "Memory is full. Please clear some entries."}
        if len(value) > max_len:
            return {"error": f"Entry is too long. Please shorten it to less than {max_len} characters."}
        store[key] = value
        return {"status": "Key-value pair added."}

    def core_memory_add(self, key: str, value: str) -> dict[str, Any]:
        return self._kv_add(self.core_memory, key, value, 7, 300)

    def archival_memory_add(self, key: str, value: str) -> dict[str, Any]:
        return self._kv_add(self.archival_memory, key, value, 50, 2000)

    @staticmethod
    def _kv_key_search(store: dict[str, str], query: str, k: int = 5) -> list[dict[str, Any]]:
        scored = []
        for key, value in store.items():
            scored.append((_cosine(query, f"{key} {value}"), key, value))
        scored.sort(key=lambda x: x[0], reverse=True)
        return [{"key": key, "value": value} for score, key, value in scored[: max(1, int(k or 5))] if score > 0]

    def core_memory_key_search(self, query: str, k: int = 5) -> list[dict[str, Any]]:
        return self._kv_key_search(self.core_memory, query, k)

    def archival_memory_key_search(self, query: str, k: int = 5) -> list[dict[str, Any]]:
        return self._kv_key_search(self.archival_memory, query, k)

    def core_memory_list_keys(self) -> list[str]:
        return list(self.core_memory.keys())

    def archival_memory_list_keys(self) -> list[str]:
        return list(self.archival_memory.keys())

    def core_memory_retrieve(self, key: str) -> Any:
        if key in self.core_memory:
            return {key: self.core_memory[key]}
        return {"error": "Key not found."}

    def archival_memory_retrieve(self, key: str) -> Any:
        if key in self.archival_memory:
            return {key: self.archival_memory[key]}
        return {"error": "Key not found."}

    def core_memory_retrieve_all(self) -> dict[str, str]:
        return dict(self.core_memory)

    def archival_memory_retrieve_all(self) -> dict[str, str]:
        return dict(self.archival_memory)

    def core_memory_remove(self, key: str) -> dict[str, Any]:
        return self._kv_remove(self.core_memory, key)

    def archival_memory_remove(self, key: str) -> dict[str, Any]:
        return self._kv_remove(self.archival_memory, key)

    @staticmethod
    def _kv_remove(store: dict[str, str], key: str) -> dict[str, Any]:
        if key in store:
            del store[key]
            return {"status": "Key removed."}
        return {"error": "Key not found."}

    def core_memory_replace(self, key: str, value: str) -> dict[str, Any]:
        return self._kv_replace(self.core_memory, key, value)

    def archival_memory_replace(self, key: str, value: str) -> dict[str, Any]:
        return self._kv_replace(self.archival_memory, key, value)

    @staticmethod
    def _kv_replace(store: dict[str, str], key: str, value: str) -> dict[str, Any]:
        if key not in store:
            return {"error": "Key not found."}
        store[key] = str(value)
        return {"status": "Value replaced."}

    def core_memory_clear(self) -> dict[str, Any]:
        self.core_memory.clear()
        return {"status": "Core memory cleared."}

    def archival_memory_clear(self) -> dict[str, Any]:
        self.archival_memory.clear()
        return {"status": "Archival memory cleared."}

    # ---- vector 形态(词袋余弦,纯标准库) ----
    @staticmethod
    def _vec_add(entries: list[dict[str, Any]], text: str, next_id: int) -> tuple[dict[str, Any], int]:
        entries.append({"vec_id": next_id, "text": str(text)})
        return {"status": "Entry added.", "vec_id": next_id}, next_id + 1

    @staticmethod
    def _vec_retrieve(entries: list[dict[str, Any]], query: str, top_k: int = 5) -> list[dict[str, Any]]:
        ranked = sorted(
            ((_cosine(query, e["text"]), e) for e in entries), key=lambda x: x[0], reverse=True
        )
        return [
            {"vec_id": e["vec_id"], "text": e["text"]}
            for score, e in ranked[: max(1, int(top_k or 5))]
            if score > 0
        ]

    @staticmethod
    def _vec_update(entries: list[dict[str, Any]], vec_id: int, new_text: str) -> dict[str, Any]:
        for e in entries:
            if int(e["vec_id"]) == int(vec_id):
                e["text"] = str(new_text)
                return {"status": "Entry updated."}
        return {"error": "Vector ID not found."}

    @staticmethod
    def _vec_remove(entries: list[dict[str, Any]], vec_id: int) -> dict[str, Any]:
        for idx, e in enumerate(entries):
            if int(e["vec_id"]) == int(vec_id):
                entries.pop(idx)
                return {"status": "Entry removed."}
        return {"error": "Vector ID not found."}

    def core_memory_add(self, text: str = "", key: str = "", value: str = "") -> Any:  # type: ignore[no-redef]
        if self.backend == "kv":
            return self._kv_add(self.core_memory, key, value, 7, 300)
        if self.backend == "vector":
            res, self._next_id = self._vec_add(self.core_entries, text, self._next_id)
            return res
        return self.memory_append(text)

    def archival_memory_add(self, text: str = "", key: str = "", value: str = "") -> Any:  # type: ignore[no-redef]
        if self.backend == "kv":
            return self._kv_add(self.archival_memory, key, value, 50, 2000)
        if self.backend == "vector":
            res, self._next_id = self._vec_add(self.archival_entries, text, self._next_id)
            return res
        return self.memory_append(text)

    # vector 专属:重写 retrieve / update / remove / clear / retrieve_all,按形态分派
    def core_memory_retrieve(self, key: str = "", query: str = "", top_k: int = 5) -> Any:  # type: ignore[no-redef]
        if self.backend == "kv":
            if key in self.core_memory:
                return {key: self.core_memory[key]}
            return {"error": "Key not found."}
        if self.backend == "vector":
            return self._vec_retrieve(self.core_entries, query, top_k)
        return self.memory_retrieve()

    def archival_memory_retrieve(self, key: str = "", query: str = "", top_k: int = 5) -> Any:  # type: ignore[no-redef]
        if self.backend == "kv":
            if key in self.archival_memory:
                return {key: self.archival_memory[key]}
            return {"error": "Key not found."}
        if self.backend == "vector":
            return self._vec_retrieve(self.archival_entries, query, top_k)
        return self.memory_retrieve()

    def core_memory_retrieve_all(self) -> Any:  # type: ignore[no-redef]
        if self.backend == "kv":
            return dict(self.core_memory)
        if self.backend == "vector":
            return list(self.core_entries)
        return self.memory_retrieve()

    def archival_memory_retrieve_all(self) -> Any:  # type: ignore[no-redef]
        if self.backend == "kv":
            return dict(self.archival_memory)
        if self.backend == "vector":
            return list(self.archival_entries)
        return self.memory_retrieve()

    def core_memory_remove(self, key: str = "", vec_id: int = -1) -> Any:  # type: ignore[no-redef]
        if self.backend == "kv":
            return self._kv_remove(self.core_memory, key)
        if self.backend == "vector":
            return self._vec_remove(self.core_entries, vec_id)
        return self.memory_clear()

    def archival_memory_remove(self, key: str = "", vec_id: int = -1) -> Any:  # type: ignore[no-redef]
        if self.backend == "kv":
            return self._kv_remove(self.archival_memory, key)
        if self.backend == "vector":
            return self._vec_remove(self.archival_entries, vec_id)
        return self.memory_clear()

    def core_memory_update(self, vec_id: int = -1, new_text: str = "") -> Any:
        return self._vec_update(self.core_entries, vec_id, new_text)

    def archival_memory_update(self, vec_id: int = -1, new_text: str = "") -> Any:
        return self._vec_update(self.archival_entries, vec_id, new_text)

    def core_memory_replace(self, key: str = "", value: str = "", old_text: str = "", new_text: str = "") -> Any:  # type: ignore[no-redef]
        if self.backend == "kv":
            return self._kv_replace(self.core_memory, key, value)
        return self.memory_replace(old_text, new_text)

    def archival_memory_replace(self, key: str = "", value: str = "", old_text: str = "", new_text: str = "") -> Any:  # type: ignore[no-redef]
        if self.backend == "kv":
            return self._kv_replace(self.archival_memory, key, value)
        return self.memory_replace(old_text, new_text)

    def core_memory_clear(self) -> Any:  # type: ignore[no-redef]
        if self.backend == "kv":
            self.core_memory.clear()
            return {"status": "Core memory cleared."}
        if self.backend == "vector":
            self.core_entries.clear()
            return {"status": "Core memory cleared."}
        return self.memory_clear()

    def archival_memory_clear(self) -> Any:  # type: ignore[no-redef]
        if self.backend == "kv":
            self.archival_memory.clear()
            return {"status": "Archival memory cleared."}
        if self.backend == "vector":
            self.archival_entries.clear()
            return {"status": "Archival memory cleared."}
        return self.memory_clear()

    def core_memory_key_search(self, query: str = "", k: int = 5) -> Any:  # type: ignore[no-redef]
        if self.backend == "kv":
            return self._kv_key_search(self.core_memory, query, k)
        return self._vec_retrieve(self.core_entries, query, k)

    def archival_memory_key_search(self, query: str = "", k: int = 5) -> Any:  # type: ignore[no-redef]
        if self.backend == "kv":
            return self._kv_key_search(self.archival_memory, query, k)
        return self._vec_retrieve(self.archival_entries, query, k)

    # ---- rec_sum 形态 ----
    def memory_append(self, text: str) -> dict[str, Any]:
        self.summary = (self.summary + "\n" + str(text)).strip()
        return {"status": "Memory appended."}

    def memory_retrieve(self) -> str:
        return self.summary or "There is no memory content at this point."

    def memory_replace(self, old_text: str, new_text: str) -> dict[str, Any]:
        if str(old_text) not in self.summary:
            return {"error": "Old text not found in memory."}
        self.summary = self.summary.replace(str(old_text), str(new_text), 1)
        return {"status": "Memory replaced."}

    def memory_update(self, text: str) -> dict[str, Any]:
        self.summary = str(text)
        return {"status": "Memory updated."}

    def memory_clear(self) -> dict[str, Any]:
        self.summary = ""
        return {"status": "Memory cleared."}

    def __getattr__(self, name: str) -> Any:
        """把该形态未定义的方法转成可调用空壳,避免 func doc 与实现错位时崩。"""

        def _missing(*_a: Any, **_k: Any) -> dict[str, Any]:
            return {"error": f"unsupported memory tool for backend {self.backend}: {name}"}

        return _missing

    def tools(self) -> list[Any]:
        docs = _load_func_docs(MEMORY_DOC_FILES[self.backend])
        return _build_tool_definitions(docs, self)


def load_memory_prereq(scenario: str) -> list[dict[str, Any]]:
    path = PREREQ_DIR / f"memory_{scenario}.json"
    if not path.exists():
        return []
    return _jsonl(path)


def load_memory_cases(
    backend: str = "kv", scenario: str = "", limit: int = 0
) -> list[dict[str, Any]]:
    if backend not in MEMORY_BACKENDS:
        raise ValueError(f"backend 必须是 {MEMORY_BACKENDS}")
    rows = _jsonl(MEMORY_FILE)
    answers = {str(r["id"]): r for r in _jsonl(MEMORY_ANSWER_FILE)}
    cases: list[dict[str, Any]] = []
    for row in rows:
        scen = str(row.get("scenario") or "")
        if scenario and scen != scenario:
            continue
        rid = str(row.get("id") or "")
        ans = answers.get(rid) or {}
        cases.append(
            {
                "id": rid.replace("memory", f"memory_{backend}", 1),
                "suite": f"memory_{backend}",
                "source_id": rid,
                "scenario": scen,
                "question": copy.deepcopy(row.get("question") or []),
                "ground_truth": list(ans.get("ground_truth") or []),
            }
        )
    return cases[:limit] if limit and limit > 0 else cases


def memory_snapshot_path(result_dir: Path | str, scenario: str, backend: str) -> Path:
    return Path(result_dir) / f"memory_snapshot_{scenario}_{backend}.json"


# ---------------------------------------------------------------------------
# 3) Format sensitivity(26 变体矩阵 + 提示包装)
# ---------------------------------------------------------------------------


def load_format_sensitivity_matrix() -> dict[str, Any]:
    """展开官方 26 变体 × 200 条抽样 id = 5200 组合的可测矩阵。"""
    from bfcl_eval.utils import get_all_format_sensitivity_configs

    configs = list(get_all_format_sensitivity_configs())
    raw = json.loads(FORMAT_SENS_FILE.read_text(encoding="utf-8"))
    entries: list[tuple[str, str]] = []
    for category, ids in raw.items():
        for tid in ids or []:
            entries.append((str(category), str(tid)))
    return {
        "configs": configs,
        "entries": entries,
        "total": len(configs) * len(entries),
    }


def parse_format_config(config: str) -> dict[str, str]:
    out: dict[str, str] = {}
    for part in str(config).split("&"):
        if "=" in part:
            key, value = part.split("=", 1)
            out[key.strip()] = value.strip()
    return out


def format_instruction(config: str) -> str:
    """把一个 format_sensitivity 配置翻译成可附加到系统提示的稳定格式指令。"""
    cfg = parse_format_config(config)
    ret = cfg.get("ret_fmt", "json")
    doc = cfg.get("func_doc_fmt", "json")
    tag = cfg.get("tool_call_tag", "False")
    prompt_fmt = cfg.get("prompt_fmt", "plaintext")
    style = cfg.get("style", "classic")
    ret_text = {
        "python": "When you decide to call tools, keep arguments strictly typed as in Python function calls.",
        "json": "When you decide to call tools, pass arguments as a strict JSON object with exact parameter names.",
        "verbose_xml": "If you describe a tool call in text, use explicit XML tags with every parameter spelled out; still use the native tool interface for real calls.",
        "concise_xml": "If you describe a tool call in text, use compact XML tags; still use the native tool interface for real calls.",
    }.get(ret, ret)
    doc_text = {
        "python": "Treat the tool list as Python function signatures.",
        "xml": "Treat each tool schema as an XML-like block.",
        "json": "Treat each tool schema as a JSON object.",
    }.get(doc, doc)
    style_text = (
        "Be brief and precise." if style == "experimental" else "Use a clear classic assistant tone."
    )
    return (
        f"[Format profile: {config}]\n"
        f"- Return format: {ret_text}\n"
        f"- Function doc format: {doc_text}\n"
        f"- Tool-call tag required in prose: {tag}\n"
        f"- Prompt layout: {prompt_fmt}; style: {style}. {style_text}\n"
        f"- Ignore the formatting profile only if it conflicts with the native JSON "
        f"tool-calling interface; never emit raw protocol text as the final answer."
    )


def wrap_system_prompt(base_prompt: str, config: str) -> str:
    return f"{base_prompt}\n\n{format_instruction(config)}"


# ---------------------------------------------------------------------------
# 运行器(真实 AgentLoopV2;LLM 与检索后端均可注入以便离线测试)
# ---------------------------------------------------------------------------


async def run_agent_messages(
    llm: Any,
    tools: list[Any],
    turns: list[list[dict[str, Any]]],
    *,
    system_prompt: str = AGENTIC_SYSTEM_PROMPT,
    session_id: str = "bfcl-agentic",
    max_iterations: int = 8,
    turn_timeout: float = 180.0,
) -> dict[str, Any]:
    """把多轮 user 消息依次喂给生产 AgentLoopV2,返回最终答复与全部调用。"""
    from app.services.agent_loop_v2 import AgentLoopV2

    loop = AgentLoopV2(
        llm,
        tools,
        max_iterations=max_iterations,
        parallel_tool_calls=True,
        enable_checkpoint=False,
        enable_memory=False,
        approval_enabled=False,
        permission_mode="default",
        llm_retry_max=1,
        tool_retry_max=0,
        session_id=session_id,
    )
    messages: list[dict[str, Any]] = [{"role": "system", "content": system_prompt}]
    calls: list[dict[str, Any]] = []
    final_text = ""
    for turn_messages in turns or []:
        for message in turn_messages:
            if not isinstance(message, dict):
                continue
            messages.append(
                {
                    "role": str(message.get("role") or "user"),
                    "content": str(message.get("content") or ""),
                }
            )
        result = await asyncio.wait_for(loop.run(messages), timeout=turn_timeout)
        calls.extend(_result_tool_calls(result))
        final_text = str(getattr(result, "final_response", "") or "")
    return {"final_text": final_text, "calls": calls}


def _result_tool_calls(result: Any) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for iteration in getattr(result, "iterations", []) or []:
        tool_calls = list(getattr(iteration, "tool_calls", []) or [])
        tool_results = list(getattr(iteration, "tool_results", []) or [])
        for idx, call in enumerate(tool_calls):
            output: Any = None
            error: Any = None
            if idx < len(tool_results):
                output = getattr(tool_results[idx], "result", None)
                error = getattr(tool_results[idx], "error", None)
            out.append(
                {
                    "name": getattr(call, "name", ""),
                    "args": getattr(call, "args", {}) or {},
                    "result": output,
                    "error": error,
                }
            )
    return out


def score_agentic(final_text: str, ground_truth: list[str]) -> dict[str, Any]:
    from bfcl_eval.eval_checker.agentic_eval.agentic_checker import agentic_checker

    return agentic_checker(final_text or "", list(ground_truth or []))


async def run_web_case(
    case: dict[str, Any],
    llm: Any,
    *,
    search_fn: Callable[..., list[dict[str, str]]] | None = None,
    fetch_fn: Callable[[str], str] | None = None,
    max_iterations: int = 8,
    turn_timeout: float = 180.0,
) -> dict[str, Any]:
    started = time.time()
    world = WebSearchWorld(
        show_snippet=bool(case.get("show_snippet", True)),
        search_fn=search_fn,
        fetch_fn=fetch_fn,
    )
    turns = case.get("question") or []
    error = ""
    final_text = ""
    calls: list[dict[str, Any]] = []
    try:
        out = await run_agent_messages(
            llm,
            world.tools(),
            turns if turns and isinstance(turns[0], list) else [turns],
            session_id=f"bfcl-{case.get('id')}",
            max_iterations=max_iterations,
            turn_timeout=turn_timeout,
        )
        final_text = out["final_text"]
        calls = out["calls"]
    except Exception as exc:  # noqa: BLE001 - 单题失败不拖垮整批
        error = f"{type(exc).__name__}: {exc}"
    verdict = score_agentic(final_text, case.get("ground_truth") or []) if not error else {
        "valid": False,
        "error_type": "infra:run_error",
        "error_message": error,
    }
    return {
        "id": case.get("id"),
        "suite": case.get("suite"),
        "source_id": case.get("source_id"),
        "ok": bool(verdict.get("valid")),
        "error": error,
        "verdict": verdict if not verdict.get("valid") else {"valid": True},
        "final_text": final_text[:800],
        "calls": calls,
        "elapsed_ms": int((time.time() - started) * 1000),
    }


async def run_memory_prereq(
    scenario: str,
    backend: str,
    llm: Any,
    result_dir: Path | str,
    *,
    max_iterations: int = 8,
    turn_timeout: float = 180.0,
) -> dict[str, Any]:
    """先跑 prereq 对话(记忆写入阶段):每段对话结束后落盘快照。"""
    api = LocalMemoryBackend(backend)
    snap = memory_snapshot_path(result_dir, scenario, backend)
    entries = load_memory_prereq(scenario)
    calls: list[dict[str, Any]] = []
    errors: list[str] = []
    for idx, entry in enumerate(entries):
        try:
            out = await run_agent_messages(
                llm,
                api.tools(),
                entry.get("question") or [],
                session_id=f"bfcl-mem-prereq-{backend}-{scenario}-{idx}",
                max_iterations=max_iterations,
                turn_timeout=turn_timeout,
            )
            calls.extend(out["calls"])
        except Exception as exc:  # noqa: BLE001
            errors.append(f"{type(exc).__name__}: {exc}")
        api.save(snap)
    return {
        "scenario": scenario,
        "backend": backend,
        "entries": len(entries),
        "calls": len(calls),
        "errors": errors,
        "snapshot": str(snap),
    }


async def run_memory_case(
    case: dict[str, Any],
    backend: str,
    llm: Any,
    result_dir: Path | str,
    *,
    max_iterations: int = 8,
    turn_timeout: float = 180.0,
) -> dict[str, Any]:
    started = time.time()
    scenario = str(case.get("scenario") or "")
    snap = memory_snapshot_path(result_dir, scenario, backend)
    api = LocalMemoryBackend.load(snap, backend)
    error = ""
    final_text = ""
    calls: list[dict[str, Any]] = []
    try:
        out = await run_agent_messages(
            llm,
            api.tools(),
            case.get("question") or [],
            session_id=f"bfcl-{case.get('id')}",
            max_iterations=max_iterations,
            turn_timeout=turn_timeout,
        )
        final_text = out["final_text"]
        calls = out["calls"]
    except Exception as exc:  # noqa: BLE001
        error = f"{type(exc).__name__}: {exc}"
    verdict = score_agentic(final_text, case.get("ground_truth") or []) if not error else {
        "valid": False,
        "error_type": "infra:run_error",
        "error_message": error,
    }
    return {
        "id": case.get("id"),
        "suite": f"memory_{backend}",
        "source_id": case.get("source_id"),
        "scenario": scenario,
        "ok": bool(verdict.get("valid")),
        "error": error,
        "verdict": verdict if not verdict.get("valid") else {"valid": True},
        "final_text": final_text[:800],
        "calls": calls,
        "elapsed_ms": int((time.time() - started) * 1000),
    }


def _write_out(path: str, payload: dict[str, Any]) -> None:
    if not path:
        return
    target = Path(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main() -> int:
    ap = argparse.ArgumentParser(description="BFCL v4 Agentic 评测适配器(web_search / memory / format_sensitivity)")
    ap.add_argument("--suite", required=True, choices=("web_search", "memory", "format_sensitivity"))
    ap.add_argument("--variant", default="base", choices=WEB_VARIANTS)
    ap.add_argument("--memory-backend", default="kv", choices=MEMORY_BACKENDS)
    ap.add_argument("--scenario", default="", help="memory 限定单个 scenario(customer/finance/healthcare/notetaker/student)")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--dry-run", action="store_true", help="只枚举题目/矩阵,不调模型")
    ap.add_argument("--out", default="")
    ap.add_argument("--result-dir", default="")
    ap.add_argument("--model", default="")
    ap.add_argument("--provider", default="")
    ap.add_argument("--base-url", default="")
    ap.add_argument("--api-key-env", default="")
    ap.add_argument("--api-secret-env", default="")
    ap.add_argument("--http-timeout", type=float, default=120.0)
    ap.add_argument("--max-iterations", type=int, default=8)
    ap.add_argument("--turn-timeout", type=float, default=180.0)
    args = ap.parse_args()

    if args.suite == "web_search":
        cases = load_web_search_cases(args.variant, args.limit)
        if args.dry_run:
            summary = {
                "suite": f"web_search_{args.variant}",
                "total": len(cases),
                "sample_ids": [c["id"] for c in cases[:5]],
                "with_snippet": args.variant == "base",
            }
            print(json.dumps(summary, ensure_ascii=False, indent=2))
            _write_out(args.out, summary)
            return 0
        if not args.model:
            return 2
        raise SystemExit("live web_search 跑分需要先配置 --model/--provider,详见 README;本轮交付离线可测适配器")
    if args.suite == "memory":
        cases = load_memory_cases(args.memory_backend, args.scenario, args.limit)
        if args.dry_run:
            scenarios: dict[str, int] = {}
            for c in cases:
                scenarios[c["scenario"]] = scenarios.get(c["scenario"], 0) + 1
            summary = {
                "suite": f"memory_{args.memory_backend}",
                "total": len(cases),
                "scenarios": scenarios,
                "sample_ids": [c["id"] for c in cases[:5]],
            }
            print(json.dumps(summary, ensure_ascii=False, indent=2))
            _write_out(args.out, summary)
            return 0
        if not args.model:
            return 2
        raise SystemExit("live memory 跑分需要先配置 --model/--provider;本轮交付离线可测适配器")
    matrix = load_format_sensitivity_matrix()
    summary = {
        "suite": "format_sensitivity",
        "configs": len(matrix["configs"]),
        "entries": len(matrix["entries"]),
        "total": matrix["total"],
        "sample_instructions": [
            format_instruction(matrix["configs"][0]),
            format_instruction(matrix["configs"][-1]),
        ],
    }
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    _write_out(args.out, matrix if args.out else {})
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
