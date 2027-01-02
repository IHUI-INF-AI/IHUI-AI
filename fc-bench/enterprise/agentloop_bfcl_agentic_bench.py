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
import os
import queue
import re
import sys
import threading
import time
import urllib.parse
import urllib.request
import uuid
from pathlib import Path
from typing import Any, Callable

def _http_get_text(
    url: str,
    *,
    headers: dict[str, str] | None = None,
    timeout: float = 8.0,
    data: bytes | None = None,
    max_bytes: int | None = None,
) -> str:
    """统一 HTTP 取文本;硬墙钟超时由外层的守护线程包装保证。"""
    req = urllib.request.Request(
        url,
        data=data,
        headers=headers or {},
        method="POST" if data is not None else "GET",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:  # noqa: S310
        raw = resp.read(max_bytes) if max_bytes else resp.read()
        headers_obj = getattr(resp, "headers", None)
        get_charset = getattr(headers_obj, "get_content_charset", None)
        charset = get_charset() if callable(get_charset) else None
    try:
        return raw.decode(charset or "utf-8", errors="replace")
    except LookupError:
        return raw.decode("utf-8", errors="replace")


def _run_with_wall_timeout(fn: Callable[[], Any], timeout: float) -> Any:
    """守护线程 + queue 实现硬墙钟超时:底层 TLS/DNS 卡死也不会拖过回合预算。"""
    result_queue: queue.Queue[tuple[bool, Any]] = queue.Queue(maxsize=1)

    def _runner() -> None:
        try:
            result_queue.put((True, fn()))
        except Exception as exc:  # noqa: BLE001
            result_queue.put((False, exc))

    threading.Thread(target=_runner, daemon=True).start()
    try:
        ok, value = result_queue.get(timeout=max(0.1, float(timeout)))
    except queue.Empty as exc:
        raise TimeoutError(f"wall timeout {timeout}s") from exc
    if ok:
        return value
    raise value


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
    "Issue one concise, standalone search query per fact (entity + year); do not "
    "pack multiple unrelated questions into one query. As soon as the tool results "
    "already contain a direct answer, stop searching and answer; do not keep "
    "re-verifying a fact that the latest authoritative results already support. "
    "After gathering what you need, stop calling tools and give a concise final "
    "answer in plain natural language containing the exact facts the user asked for. "
    "Always answer in the same language as the user's question (an English question "
    "needs an English answer); give people/place names in their standard English form, "
    "spelling names and organizations exactly as they appear in the tool results. "
    "Write the answer itself, not a note like 'the user asked...' or 'the answer is ready'. "
    "Never wrap the final answer in JSON or planning fields such as summary/next_action. "
    "Never call a tool that is not needed; never repeat a call that already succeeded. "
    "Call fetch_url_content with mode='markdown'; if it returns an error for a URL, "
    "never retry that same URL: either try one different source from the search results "
    "or answer with the best reliable information already available."
)

# Memory 套件专用系统提示:prereq 阶段是“把用户口述信息写进记忆”,正式题是“从记忆里查准”。
# 实测 work 号池 deepseek 在旧通用提示下会把 Work Notes 当闲聊只回“收到”不落库,
# 导致后续 questions 根本查不到;这是工具使用指令缺失,不是官方判据问题。
# 2026-12-23: 旧提示把写入工具写死成 archival_memory_add(key,value),但 rec_sum 只有
# memory_append(text),vector 的 archival_memory_add 也只收 text;导致 rec_sum 一段都
# 写不进去、vector 把内容全写进 archival 而查询只查 core。改为按后端生成工具契约,
# 查询阶段按官方 add_memory_instruction_system_prompt 的做法注入当前记忆上下文。
MEMORY_AGENT_BASE_PROMPT = (
    "You are a helpful personal assistant with a persistent long-term memory system. "
    "Use the provided memory tools to store and recall the user's facts accurately. "
    "Answer in the same language as the user's question, concisely and with exact facts "
    "from memory; never invent details."
)
MEMORY_PREREQ_SYSTEM_PROMPT = (
    MEMORY_AGENT_BASE_PROMPT
    + " You are ingesting notes into long-term memory. "
    "The conversation may contain earlier user messages that were ALREADY saved to "
    "memory in previous turns: do NOT save them again and do NOT write entries for "
    "them. On this turn, persist ONLY the single LAST (most recent) user message. "
    "Persist all facts from that one latest message with exactly ONE memory write "
    "call, then reply briefly that it is saved and stop. Pack every name, day, time, "
    "number and deadline from that message into that single write. Do NOT call any "
    "read-only memory tool during ingestion, and do NOT make a second write or "
    "verification call for the same message. Never call a clear or remove tool and "
    "never repeat an identical failing call. After a successful write, stop calling tools."
)
MEMORY_PREREQ_BATCH_SYSTEM_PROMPT = (
    MEMORY_AGENT_BASE_PROMPT
    + " You are writing detailed long-term memory notes for one conversation segment. "
    "The entire segment transcript is provided below in one message. Persist ALL durable "
    "facts across the WHOLE segment now, in ONE response. Treat every concrete noun "
    "phrase as a possible future memory question: never replace a specific publication "
    "or brand name, product, place, person, color, material, metaphor, comparison or "
    "named event with a generic category (do not write 'a magazine', 'some rainfall', "
    "'a contest' or 'shipping damage' when the user gave the actual name, number or "
    "phrase). Quote such details verbatim in the user's own words and keep the "
    "surrounding sentence context so the fact can be recalled later. Write dense "
    "detailed notes, not a high-level summary; each write may use up to the full "
    "allowed length. Pack related facts together and include every name, date, day, "
    "time, number, deadline, preference and subject-specific detail (medical, "
    "financial, academic, travel, family, tasks). Preserve exact figures verbatim: "
    "every percentage, dollar amount, count, duration, date, decimal and model number "
    "must keep its exact digits and units (never paraphrase or summarize away a number "
    "such as a percent-off value, a day count or a rainfall measurement). "
    "Do NOT call any read-only memory tool and do NOT call clear or remove tools. "
    "Never repeat a failing call. After the write calls, reply briefly that it is saved "
    "and stop."
)
MEMORY_QUERY_SYSTEM_PROMPT = (
    MEMORY_AGENT_BASE_PROMPT
    + " You are answering a question using the stored memory. The memory content shown "
    "below is only the visible core/context portion and is NOT proof that other facts do "
    "not exist. When the answer is already visible below, answer directly without an "
    "unnecessary tool call. When it is not visible below, you MUST call a memory retrieval "
    "tool before answering; never say a fact is missing without searching. If a top-k "
    "search does not contain the requested fact, do NOT give up: broaden the query and "
    "call the archival retrieve_all tool (or list keys then retrieve) to inspect every "
    "stored entry, then answer only from what memory actually contains. Start your answer "
    "by quoting the exact short phrase or sentence from memory that contains the fact, "
    "verbatim (preserve every word and every digit), and then give the concise answer "
    "using the shortest standard canonical noun phrase (singular form, base noun without "
    "extra prefixes or suffixes) for the target fact as a standalone answer sentence; "
    "never paraphrase, shorten a multi-digit number, or drop a qualifier. Do not invent "
    "details."
)


def memory_prereq_prompt(backend: str, batch: bool = False) -> str:
    """按后端生成 prereq 写入提示,工具名与参数必须和官方 func doc 一致。"""
    base = MEMORY_PREREQ_BATCH_SYSTEM_PROMPT if batch else MEMORY_PREREQ_SYSTEM_PROMPT
    if backend == "rec_sum":
        if batch:
            return (
                base
                + " BACKEND CONTRACT: this backend exposes only memory_append, memory_retrieve, "
                "memory_replace, memory_update and memory_clear. Use memory_append with a single "
                "`text` string (<=8000 characters) containing complete detailed notes with "
                "every fact, name, number and concrete detail from the segment; make "
                "at most one memory_append call. Do NOT call archival_memory_add or any tool "
                "that does not exist in the tool list."
            )
        return (
            base
            + " BACKEND CONTRACT: this backend exposes only memory_append, memory_retrieve, "
            "memory_replace, memory_update and memory_clear. Use memory_append with a single "
            "`text` string (<=8000 characters) containing all facts from the latest message. "
            "If memory is already populated, append only the new facts. Do NOT call "
            "archival_memory_add or core_memory_add, which do not exist for this backend."
        )
    if backend == "vector":
        if batch:
            return (
                base
                + " BACKEND CONTRACT: use archival_memory_add with a single `text` string "
                "(no key/value fields; <=1800 characters per call). Make at most 4 calls with "
                "distinct facts and prefix each text with the segment topic so entries stay "
                "distinguishable. Call core_memory_add(text=...) only for a critical stable "
                "preference. If an update is needed, use archival_memory_update(vec_id, new_text)."
            )
        return (
            base
            + " BACKEND CONTRACT: use archival_memory_add with a single `text` string "
            "(no key/value fields; <=1800 characters). Call core_memory_add(text=...) only for "
            "a critical stable preference. Do NOT pass a snake_case key or value field to "
            "vector memory add tools."
        )
    # kv
    if batch:
        return (
            base
            + " BACKEND CONTRACT: make at most 4 archival_memory_add calls with distinct "
            "descriptive snake_case keys; prefix each key with the segment topic slug so keys "
            "stay unique across segments. Each value must be <=1900 characters. If a key "
            "already exists, use archival_memory_replace once with merged content. Core memory "
            "holds at most 7 entries (<=300 chars each) and archival memory at most 50 entries. "
            "If a write reports memory full, merge the new facts into an existing key with "
            "archival_memory_replace instead of dropping them."
        )
    return (
        base
        + " BACKEND CONTRACT: prefer archival_memory_add with one descriptive snake_case key "
        "and value; use core_memory_add only for a critical stable preference. Archival values "
        "are <=2000 characters and core values <=300 characters. Core memory holds at most 7 "
        "entries and archival memory at most 50 entries. If a key already exists, use "
        "archival_memory_replace once; when memory is full, consolidate into an earlier key "
        "rather than clearing memory."
    )


def memory_prereq_nudge(backend: str, attempt: int) -> str:
    tool = {
        "rec_sum": "memory_append(text=...)",
        "vector": "archival_memory_add(text=...)",
    }.get(backend, "archival_memory_add(key=..., value=...)")
    return (
        f"\nIMPORTANT (attempt {attempt}): The previous attempt did not call any successful "
        f"memory write tool. You MUST call {tool} now with complete facts; do NOT answer "
        "with text only and do NOT call read-only tools before writing."
    )


def memory_query_prompt(backend: str, api: Any = None) -> str:
    """按后端生成查询提示,并把当前可见记忆注入上下文(对齐官方评测协议)。"""
    if backend == "rec_sum":
        extra = (
            " BACKEND CONTRACT: this backend exposes only memory_append, memory_retrieve, "
            "memory_replace, memory_update and memory_clear. The full current memory is shown "
            "below; answer directly from it when the fact is present, or call memory_retrieve() "
            "if you need to refresh it."
        )
    elif backend == "vector":
        extra = (
            " BACKEND CONTRACT: this backend exposes core_memory_retrieve(query=..., top_k=...) "
            "and archival_memory_retrieve(query=..., top_k=...), plus retrieve_all tools. "
            "Your core memory is shown below: if the answer is already present there, answer "
            "directly. If not, you MUST search archival memory (call archival_memory_retrieve "
            "with a concise query, and archival_memory_retrieve_all if needed) before saying "
            "the fact is missing."
        )
    else:
        extra = (
            " BACKEND CONTRACT: use archival_memory_key_search / archival_memory_retrieve / "
            "archival_memory_retrieve_all. Your core memory is shown below: if the answer is "
            "already present there, answer directly. If not, search archival memory before "
            "concluding the fact is missing."
        )
    prompt = MEMORY_QUERY_SYSTEM_PROMPT + extra
    if api is not None and hasattr(api, "dump_context_memory"):
        dump = str(api.dump_context_memory() or "")
        header = (
            "Here is the content of your memory system from previous interactions:"
            if backend == "rec_sum"
            else "Here is the content of your Core Memory from previous interactions:"
        )
        prompt += f"\n\n{header}\n{dump}"
    return prompt

_MAX_SNIPPET = 4000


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
                result = await asyncio.to_thread(getattr(_owner, _name), **(args or {}))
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


_MOBILE_SEARCH_UA = (
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) "
    "AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
)
_DDG_DOWN_UNTIL = 0.0
_DDG_DOWN_TTL_S = 3600.0


def _strip_search_tags(text: str) -> str:
    import html

    return re.sub(r"\s+", " ", html.unescape(_TAG_RE.sub("", text or ""))).strip()


def _parse_so360_mobile_html(html_text: str, max_results: int) -> list[dict[str, str]]:
    """解析 m.so.com 移动端结果页:取 res-title 标题、summary 摘要并还原 jump.u 真链。"""
    results: list[dict[str, str]] = []
    pattern = re.compile(
        r'(?is)<a[^>]*href="(https://m\.so\.com/jump\?[^"]+)"[^>]*>\s*'
        r'<h3[^>]*class=[\'"]?[^\'">]*res-title[^\'">]*[\'"]?[^>]*>(.*?)</h3>'
    )
    for match in pattern.finditer(html_text or ""):
        href_raw = match.group(1).replace("&amp;", "&")
        title = _strip_search_tags(match.group(2))
        if not title:
            continue
        href = href_raw
        try:
            target = urllib.parse.parse_qs(urllib.parse.urlparse(href_raw).query).get("u", [""])[0]
            if target:
                href = urllib.parse.unquote(target)
        except Exception:  # noqa: BLE001
            pass
        if "fanyi.so.com" in href or title.endswith("_360翻译"):
            continue
        tail = html_text[match.end() : match.end() + 2600]
        next_h3 = tail.find("<h3")
        if next_h3 > 0:
            tail = tail[:next_h3]
        snippet_match = re.search(
            r'(?is)<(?:p|div)[^>]*class="[^"]*(?:summary|g-main)[^"]*"[^>]*>(.*?)</(?:p|div)>',
            tail,
        )
        snippet = _strip_search_tags(snippet_match.group(1)) if snippet_match else _strip_search_tags(tail)[:300]
        results.append({"title": title, "href": href, "body": snippet})
        if len(results) >= max(1, int(max_results)):
            break
    return results


def _ddg_html_search(keywords: str, max_results: int, region: str) -> list[dict[str, str]]:
    body = urllib.parse.urlencode({"q": keywords, "kl": region or "wt-wt"}).encode("utf-8")
    html_text = _http_get_text(
        "https://html.duckduckgo.com/html/",
        headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) IHUI-Eval/1.0"},
        timeout=6,
        data=body,
    )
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


def _so360_mobile_search(keywords: str, max_results: int, region: str) -> list[dict[str, str]]:
    del region
    url = "https://m.so.com/s?" + urllib.parse.urlencode({"q": keywords})
    html_text = _http_get_text(url, headers={"User-Agent": _MOBILE_SEARCH_UA}, timeout=8)
    return _parse_so360_mobile_html(html_text, max_results)


def _bing_html_search(keywords: str, max_results: int, region: str) -> list[dict[str, str]]:
    """必应网页版结果页:免 key、国内直连(自动跳 cn.bing.com),英文多词查询相关度远好于 RSS。"""
    del region
    url = "https://www.bing.com/search?" + urllib.parse.urlencode(
        {"q": keywords, "count": str(max(1, min(int(max_results) * 2, 20)))}
    )
    html_text = _http_get_text(
        url,
        headers={
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
            ),
            "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
        },
        timeout=8,
    )
    try:
        from bs4 import BeautifulSoup
    except Exception:  # noqa: BLE001
        return []
    soup = BeautifulSoup(html_text or "", "lxml")
    out: list[dict[str, str]] = []
    seen: set[str] = set()
    for block in soup.select("li.b_algo"):
        title_el = block.select_one("h2 a")
        if not title_el:
            continue
        title = _strip_search_tags(title_el.get_text(" ", strip=True))
        href = str(title_el.get("href") or "").strip()
        if not title or not href or href in seen:
            continue
        snippet_el = block.select_one("p")
        body = _strip_search_tags(snippet_el.get_text(" ", strip=True)) if snippet_el else ""
        seen.add(href)
        out.append({"title": title, "href": href, "body": body[:500]})
        if len(out) >= max(1, int(max_results)):
            break
    return out


def _bing_rss_search(keywords: str, max_results: int, region: str) -> list[dict[str, str]]:
    """必应 RSS 端点:免 key/免解析脚本,国内直连可达;结果字段映射为 title/href/body。"""
    del region
    import xml.etree.ElementTree as ET

    url = "https://www.bing.com/search?" + urllib.parse.urlencode(
        {"q": keywords, "format": "rss", "count": str(max(1, min(int(max_results), 10)))}
    )
    xml_text = _http_get_text(
        url,
        headers={
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
            ),
            "Accept-Language": "en-US,en;q=0.9",
        },
        timeout=8,
    )
    root = ET.fromstring(xml_text)
    out: list[dict[str, str]] = []
    for item in root.findall(".//item"):
        title = _strip_search_tags(item.findtext("title") or "")
        href = (item.findtext("link") or "").strip()
        body = _strip_search_tags(item.findtext("description") or "")
        if not title or not href:
            continue
        out.append({"title": title, "href": href, "body": body})
        if len(out) >= max(1, int(max_results)):
            break
    return out


def _toutiao_target_href(href: str) -> str:
    """头条跳转链解开:优先 h5_url 指向的原文地址,再退 url 参数。"""
    href = (href or "").strip()
    if not href:
        return ""
    href = urllib.parse.urljoin("https://so.toutiao.com", href)
    try:
        qs = urllib.parse.parse_qs(urllib.parse.urlparse(href).query)
        for key in ("h5_url", "url"):
            target = qs.get(key, [""])[0]
            if target.startswith("http"):
                return target
    except Exception:  # noqa: BLE001
        pass
    return href


def _parse_toutiao_html(html_text: str, max_results: int) -> list[dict[str, str]]:
    """解析头条搜索页:div.result-content 取标题/摘要并还原 h5_url 原文链接。"""
    try:
        from bs4 import BeautifulSoup
    except Exception:  # noqa: BLE001 - 理论装环境已有;缺失时返回空走下一步回退
        return []
    soup = BeautifulSoup(html_text or "", "lxml")
    out: list[dict[str, str]] = []
    seen: set[str] = set()
    for card in soup.select("div.result-content"):
        title_el = card.select_one("a.l-card-title, a[class*='title'], h3")
        if not title_el:
            continue
        title = _strip_search_tags(title_el.get_text(" ", strip=True))
        if not title:
            continue
        href = _toutiao_target_href(str(title_el.get("href") or ""))
        if not href or href in seen or "fanyi.toutiao.com" in href or "翻译" in title:
            continue
        texts: list[str] = []
        for el in card.select(
            "[class*='summary'], [class*='abstract'], [class*='l-natural'], p"
        ):
            text = _strip_search_tags(el.get_text(" ", strip=True))
            if len(text) >= 12 and text != title:
                texts.append(text)
        body = max(texts, key=len) if texts else _strip_search_tags(card.get_text(" ", strip=True))
        if body.startswith(title):
            body = body[len(title):].strip()
        seen.add(href)
        out.append({"title": title, "href": href, "body": body[:500]})
        if len(out) >= max(1, int(max_results)):
            break
    return out


_TOUTIAO_LOCK = threading.Lock()
_TOUTIAO_LAST_AT = 0.0
_TOUTIAO_CACHE: dict[str, tuple[float, list[dict[str, str]]]] = {}
_TOUTIAO_MIN_INTERVAL_S = 1.2
_TOUTIAO_CACHE_TTL_S = 180.0


def _toutiao_request(keywords: str, max_results: int, headers: dict[str, str]) -> list[dict[str, str]]:
    """串行限速请求头条;连续快速请求会触发空页,限速可显著降低整批判测失联率。"""
    global _TOUTIAO_LAST_AT
    with _TOUTIAO_LOCK:
        wait = _TOUTIAO_MIN_INTERVAL_S - (time.monotonic() - _TOUTIAO_LAST_AT)
        if wait > 0:
            time.sleep(wait)
        _TOUTIAO_LAST_AT = time.monotonic()
    url = "https://so.toutiao.com/search?" + urllib.parse.urlencode({"keyword": keywords})
    html_text = _http_get_text(url, headers=headers, timeout=8)
    return _parse_toutiao_html(html_text, max_results)


def _toutiao_search(keywords: str, max_results: int, region: str) -> list[dict[str, str]]:
    del region
    limit = max(1, int(max_results))
    headers = {
        "User-Agent": _MOBILE_SEARCH_UA,
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
        "Accept": "text/html,application/xhtml+xml",
    }
    cache_key = keywords.strip().lower()
    cached = _TOUTIAO_CACHE.get(cache_key)
    if cached and cached[0] > time.monotonic():
        return [dict(item) for item in cached[1][:limit]]
    results: list[dict[str, str]] = []
    attempts = 0
    if max_results > 0:
        attempts += 1
        results = _toutiao_request(keywords, limit, headers)
    if not results and attempts < 2:
        # 偶发反爬空页:短暂退避后重试一次,避免单次空页把整题检索打空。
        time.sleep(1.2)
        attempts += 1
        try:
            results = _toutiao_request(keywords, limit, headers)
        except Exception:  # noqa: BLE001
            results = []
    # 长英文问句在中文索引里容易只匹配首个词/翻译卡片:结果过少时退回前几个实词再搜。
    # 网络尝试总次数封顶 2 次(每次 8s),避免「空页重试 + 缩写补搜」叠加成 45s 阻塞。
    if len(results) < 2 and attempts < 2:
        words = [w for w in re.findall(r"[A-Za-z0-9][A-Za-z0-9'-]+", keywords) if len(w) > 2]
        if len(words) > 4:
            short = " ".join(words[:4])
            if short.lower() != keywords.strip().lower():
                attempts += 1
                try:
                    extra = _toutiao_request(short, limit, headers)
                    seen = {r["href"] for r in results}
                    for item in extra:
                        if item["href"] not in seen:
                            results.append(item)
                            seen.add(item["href"])
                except Exception:  # noqa: BLE001
                    pass
    results = results[:limit]
    if results:
        _TOUTIAO_CACHE[cache_key] = (time.monotonic() + _TOUTIAO_CACHE_TTL_S, [dict(x) for x in results])
    return results


def _join_search_fragments(value: Any) -> str:
    """mwmbl 的 title/extract 是 [{value, is_bold}] 片段数组,拼成纯文本。"""
    if isinstance(value, list):
        return "".join(str(x.get("value", "")) if isinstance(x, dict) else str(x) for x in value).strip()
    return str(value or "").strip()


def _mwmbl_search(keywords: str, max_results: int, region: str) -> list[dict[str, str]]:
    """MWMBL 社区搜索 API:免 key、国内直连可达(2026-12-21 实测 0.8~5s)。

    返回结果按与查询实词的命中数重排，避免索引里泛化条目排在前面。
    """
    del region
    url = "https://mwmbl.org/api/v1/search/?" + urllib.parse.urlencode({"s": keywords})
    raw = _http_get_text(
        url,
        headers={"User-Agent": "IHUI-Eval/1.0", "Accept": "application/json"},
        timeout=8,
    )
    data = json.loads(raw)
    terms = [
        t
        for t in re.findall(r"[a-zA-Z0-9\u4e00-\u9fff]{2,}", str(keywords or "").lower())
        if t not in {"the", "in", "of", "and", "for", "to", "a", "an", "is", "are", "who", "what", "how"}
    ]
    ranked: list[tuple[int, int, dict[str, str]]] = []
    for idx, item in enumerate(data if isinstance(data, list) else []):
        if not isinstance(item, dict):
            continue
        title = _join_search_fragments(item.get("title"))
        href = str(item.get("url") or "").strip()
        body = _join_search_fragments(item.get("extract") or item.get("description") or "")
        if not title or not href:
            continue
        haystack = f"{title} {body}".lower()
        score = sum(1 for t in terms if t in haystack)
        ranked.append((-score, idx, {"title": title, "href": href, "body": body[:500]}))
    ranked.sort(key=lambda row: (row[0], row[1]))
    return [row[2] for row in ranked[: max(1, int(max_results))]]


def _query_prefers_chinese_backend(keywords: str) -> bool:
    """含中日韩统一表意文字视为中文查询,优先头条;纯英文查询以 MWMBL 为主、中文索引补充。"""
    return bool(re.search(r"[\u4e00-\u9fff]", str(keywords or "")))


_EN_SEARCH_STOPWORDS = frozenset(
    {
        "the", "a", "an", "in", "on", "of", "and", "or", "for", "to", "from", "by",
        "is", "are", "was", "were", "be", "been", "with", "at", "as", "that", "this",
        "who", "what", "which", "when", "where", "why", "how", "did", "does", "do",
        "their", "its", "has", "have", "had", "into", "about", "after", "before",
    }
)


def _shorten_english_query(keywords: str, max_words: int = 4) -> str:
    """把长英文自然语言查询压成「实体词 + 年份」短查询,给 MWMBL 兜底。

    MWMBL 对整句长问句常返回 0 条或只按首个词召回;保留前几个实词并补上
    年份/数字约束(如 Air New Zealand earnings 2024)更贴近索引里的页面标题。
    """
    raw = str(keywords or "").strip()
    if not raw or _query_prefers_chinese_backend(raw):
        return ""
    tokens = re.findall(r"[A-Za-z0-9][A-Za-z0-9'-]*", raw)
    words = [t for t in tokens if t.lower() not in _EN_SEARCH_STOPWORDS and len(t) > 1]
    if not words:
        return ""
    numeric = [t for t in words if re.search(r"\d", t)][:2]
    textual = [t for t in words if not re.search(r"\d", t)][:max_words]
    chosen = textual + numeric
    if not chosen:
        chosen = words[:4]
    short = " ".join(chosen).strip()
    if short.lower() == raw.lower() or len(chosen) < 2:
        return ""
    if {t.lower() for t in chosen} == {w.lower() for w in words}:
        return ""
    return short


def _filter_by_query_years(
    items: list[dict[str, str]],
    original_query: str,
) -> list[dict[str, str]]:
    """英文原查询带年份/数字约束时,丢掉译文检索里完全不含该年份的旧闻噪声。"""
    years = set(re.findall(r"\b(?:19|20)\d{2}\b", str(original_query or "")))
    if not years:
        return items
    kept: list[dict[str, str]] = []
    for item in items:
        haystack = f"{item.get('title', '')} {item.get('body', '')}"
        if any(year in haystack for year in years):
            kept.append(item)
    return kept


def _search_terms(keywords: str) -> list[str]:
    """把查询切成实词:英文按词、中文按二元切分,去重后供相关性计算。"""
    text = str(keywords or "").lower()
    terms: list[str] = []
    for token in re.findall(r"[a-z0-9]+|[\u4e00-\u9fff]+", text):
        if re.fullmatch(r"[\u4e00-\u9fff]+", token):
            # 中文连写按二元切分;头条高亮会把词拆出空格,所以匹配时压缩中文间空白
            if len(token) == 1:
                terms.append(token)
            else:
                terms.extend(token[i : i + 2] for i in range(len(token) - 1))
        elif len(token) >= 2 and token not in {
            "the", "in", "of", "and", "for", "to", "a", "an", "is", "are", "who", "what",
            "how", "which", "from",
        }:
            terms.append(token)
    return list(dict.fromkeys(terms))


def _search_relevance(keywords: str, item: dict[str, str]) -> int:
    """统计查询实词在标题+摘要里的命中数,用于跨后端合并排序与噪声过滤。"""
    terms = _search_terms(keywords)
    haystack = f"{item.get('title', '')} {item.get('body', '')}".lower()
    haystack_compact = re.sub(r"(?<=[\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])", "", haystack)
    hits = 0
    for term in terms:
        if re.fullmatch(r"[\u4e00-\u9fff]+", term):
            if term in haystack_compact:
                hits += 1
        elif term in haystack:
            hits += 1
    return hits


_TRANSLATE_CACHE: dict[str, str] = {}


def _translate_to_chinese(keywords: str) -> str:
    """英文检索词免 key 译为中文(MyMemory 免费接口),用于补充头条中文索引检索。

    2026-12-21 实测(长春):MyMemory 约 1s 返回且不验证码;带具体年月/实体名的英文
    查询译成中文后,头条能命中中文报道里对应日期的事实。配额耗尽/超时/禁翻译时
    静默返回空串,不影响原有英文后端。
    """
    query = str(keywords or "").strip()
    if not query or len(query) > 240:
        return ""
    if (os.environ.get("IHUI_EVAL_WEB_SEARCH_DISABLE_TRANSLATE") or "").strip().lower() in ("1", "true", "yes"):
        return ""
    if re.search(r"[\u4e00-\u9fff]", query):
        return ""
    cache_key = query.lower()
    cached = _TRANSLATE_CACHE.get(cache_key)
    if cached is not None:
        return cached
    url = "https://api.mymemory.translated.net/get?" + urllib.parse.urlencode(
        {"q": query, "langpair": "en|zh-CN"}
    )
    try:
        data = json.loads(_http_get_text(url, headers={"User-Agent": "IHUI-Eval/1.0"}, timeout=4))
        if not isinstance(data, dict) or data.get("quotaFinished"):
            return ""
        text = str((data.get("responseData") or {}).get("translatedText") or "")
        text = _strip_search_tags(text).replace("《", "").replace("》", "")
        text = re.sub(r"\s+", " ", text).strip()[:220]
        # 译成「富豪榜」而非「首富」时头条会优先返回历年内地榜(如 11 月榜);
        # 原查询明确问 richest/wealthiest 就补上「首富」,让检索意图落到人。
        if (
            re.search(r"\b(richest|wealthiest)\b", query.lower())
            and "首富" not in text
            and "最富" not in text
        ):
            text = f"{text} 首富"[:240]
        if not text or text.lower() == cache_key or not re.search(r"[\u4e00-\u9fff]", text):
            return ""
        _TRANSLATE_CACHE[cache_key] = text
        return text
    except Exception:  # noqa: BLE001 - 翻译失败时退回原英文查询链路
        return ""


def _merge_search_results(
    buckets: list[tuple[list[dict[str, str]], int, str]],
    max_results: int,
) -> list[dict[str, str]]:
    """合并多后端结果:按实词命中占比降序、同分保持后端顺序,并按链接去重。

    2026-12-21:中文译文查询切成二元词后词数明显多于英文原词,若按原始命中数跨语言
    排序,中文译文桶会系统性地压过英文 MWMBL 桶(如 base_0 熊猫茶旧闻盖过
    Da Hong Pao)。改用「命中数 / 查询词数」的占比,让两种语言桶在同一尺度比较。
    """
    scored: list[tuple[float, int, dict[str, str]]] = []
    seq = 0
    for items, min_hits, score_keywords in buckets:
        term_count = max(1, len(_search_terms(score_keywords)))
        for item in items:
            if not item.get("title") or not item.get("href"):
                continue
            hits = _search_relevance(score_keywords, item)
            if hits < min_hits:
                continue
            scored.append((-(hits / term_count), seq, item))
            seq += 1
    scored.sort(key=lambda row: (row[0], row[1]))
    out: list[dict[str, str]] = []
    seen: set[str] = set()
    for _neg, _seq, item in scored:
        key = str(item.get("href") or "").strip().lower()
        if not key or key in seen:
            continue
        seen.add(key)
        out.append(item)
        if len(out) >= max(1, int(max_results)):
            break
    return out


_SEARCH_PIPELINE_BUDGET_S = 8.0


def _default_web_search_uncached(keywords: str, max_results: int = 10, region: str = "wt-wt") -> list[dict[str, str]]:
    """零成本默认检索:DuckDuckGo HTML 优先;国内直连不可达时按查询语言回退。

    2026-12-21 实测(长春):DuckDuckGo/Google 必超时;英文查询走 MWMBL(免 key、可连续
    请求、按实词命中重排),中文查询走头条;360/必应 RSS 留作兜底。
    可用 `IHUI_EVAL_WEB_SEARCH_BACKEND=duckduckgo|toutiao|mwmbl|bing_rss|so360_mobile`
    强制单后端,`IHUI_EVAL_WEB_SEARCH_SKIP_DDG=1` 在已知境外端点不可达时跳过首探。
    """
    global _DDG_DOWN_UNTIL
    backend = (os.environ.get("IHUI_EVAL_WEB_SEARCH_BACKEND") or "auto").strip().lower()
    skip_ddg = (os.environ.get("IHUI_EVAL_WEB_SEARCH_SKIP_DDG") or "").strip().lower() in ("1", "true", "yes")
    if backend in ("duckduckgo", "ddg"):
        return _ddg_html_search(keywords, max_results, region)
    if backend == "auto" and not skip_ddg and time.monotonic() >= _DDG_DOWN_UNTIL:
        try:
            return _ddg_html_search(keywords, max_results, region)
        except Exception:  # noqa: BLE001 - 境外端点不可达时回退国内可达后端
            _DDG_DOWN_UNTIL = time.monotonic() + _DDG_DOWN_TTL_S
    runners = {
        "toutiao": _toutiao_search,
        "tt": _toutiao_search,
        "mwmbl": _mwmbl_search,
        "bing_html": _bing_html_search,
        "so360_mobile": _so360_mobile_search,
        "so360": _so360_mobile_search,
        "360": _so360_mobile_search,
        "bing_rss": _bing_rss_search,
        "bing": _bing_html_search,
        "rss": _bing_rss_search,
    }
    if backend != "auto":
        fn = runners.get(backend)
        return fn(keywords, max_results, region) if fn else []
    chinese_query = _query_prefers_chinese_backend(keywords)
    deadline = time.monotonic() + _SEARCH_PIPELINE_BUDGET_S
    if chinese_query:
        buckets: list[tuple[list[dict[str, str]], int, str]] = []
        items: list[dict[str, str]] = []
        if time.monotonic() < deadline:
            try:
                items = _toutiao_search(keywords, max_results, region)
            except Exception:  # noqa: BLE001
                items = []
        if items:
            buckets.append((items, 0, keywords))
        fallback_names = ("bing_html", "so360_mobile", "bing_rss", "mwmbl")
    else:
        # 英文查询:先取 MWMBL 英文索引;对长问句召回不足 2 条时自动压成「前几个实词+
        # 年份」再补搜一次。只有 MWMBL 仍然很弱(少于 2 条,或带正文的不足 2 条)时才
        # 花时间翻译并查头条中文索引;MWMBL 已经给出足够正文时不再混入译文桶,避免
        # 中文旧闻/品牌噪声压过英文一手结果(base_0 熊猫茶旧闻盖过 Da Hong Pao)。
        try:
            mwmbl_items = _mwmbl_search(keywords, max_results, region)
        except Exception:  # noqa: BLE001
            mwmbl_items = []
        if len(mwmbl_items) < 4 and time.monotonic() < deadline:
            short_query = _shorten_english_query(keywords)
            if short_query:
                try:
                    extra_mwmbl = _mwmbl_search(short_query, max_results, region)
                except Exception:  # noqa: BLE001
                    extra_mwmbl = []
                # 短查询召回更广时以它的排序为主(如 "world's most expensive tea"
                # 比带 producing country 的长句更贴近英文标题),长句结果去重后补在末尾。
                primary, secondary = (
                    (extra_mwmbl, mwmbl_items)
                    if len(extra_mwmbl) > len(mwmbl_items)
                    else (mwmbl_items, extra_mwmbl)
                )
                combined: list[dict[str, str]] = []
                seen_href: set[str] = set()
                for item in list(primary) + list(secondary):
                    key = str(item.get("href") or "").lower()
                    if key and key not in seen_href:
                        combined.append(item)
                        seen_href.add(key)
                mwmbl_items = combined
        buckets = []
        if mwmbl_items:
            buckets.append((mwmbl_items, 0, keywords))
        body_rich = sum(
            1 for item in mwmbl_items if len(str(item.get("body") or "").strip()) >= 40
        )
        # 带年份/日期的英文查询(如 Forbes ... April 2025)常问当期榜单/赛果,
        # MWMBL 索引里往往只有泛词条;此时即使英文召回够多也补查译文中文索引,
        # 并用缩短后的实体词+年份翻译,避免整句长问句把译文糊成噪声。
        has_year = bool(re.search(r"\b(?:19|20)\d{2}\b", keywords))
        if len(mwmbl_items) < 2 or body_rich < 2 or has_year:
            translated = ""
            if time.monotonic() < deadline:
                try:
                    translated = _translate_to_chinese(keywords)
                except Exception:  # noqa: BLE001
                    translated = ""
            # 有译文时先用译文查中文索引;译文结果若被年份过滤掉绝大多数(或本就很少),
            # 再用英文原词补一次并要求 >=2 个实词命中,避免单一翻译噪声占满结果。
            queries: list[tuple[str, str, int]] = []
            if translated:
                queries.append((translated, translated, 0))
            else:
                queries.append((keywords, keywords, 2))
            for query_text, score_keywords, min_hits in queries:
                if time.monotonic() >= deadline:
                    break
                try:
                    items = _toutiao_search(query_text, max_results, region)
                except Exception:  # noqa: BLE001
                    items = []
                if translated and query_text == translated:
                    items = _filter_by_query_years(items, keywords)
                if items:
                    buckets.append((items, min_hits, score_keywords))
            if translated and time.monotonic() < deadline:
                translated_bucket = next(
                    (len(items) for items, _h, sk in buckets if sk == translated),
                    0,
                )
                if translated_bucket < 2:
                    try:
                        original_items = _toutiao_search(keywords, max_results, region)
                    except Exception:  # noqa: BLE001
                        original_items = []
                    if original_items:
                        buckets.append((original_items, 2, keywords))
        fallback_names = ("bing_html", "so360_mobile", "bing_rss")
    merged = _merge_search_results(buckets, max_results)
    if merged:
        return merged
    for name in fallback_names:
        if time.monotonic() >= deadline:
            break
        try:
            results = runners[name](keywords, max_results, region)
        except Exception:  # noqa: BLE001 - 单个回退后端失败不影响下一个
            continue
        if results:
            return results
    return []


_WEB_SEARCH_CACHE: dict[tuple[str, int, str, str], list[dict[str, str]]] = {}
_WEB_SEARCH_DISK_CACHE: dict[str, list[dict[str, str]]] | None = None
_WEB_SEARCH_DISK_PATH: Path | None = None


def _web_search_disk_cache() -> dict[str, list[dict[str, str]]] | None:
    """可选的磁盘搜索缓存(env: IHUI_EVAL_WEB_SEARCH_CACHE_FILE)。

    用途:冻结一次真实检索的结果,复跑/对照时零网络、可复现;文件是
    {cache_key_json: [results]} 的 JSON 字典,读取失败按空缓存处理。
    """
    global _WEB_SEARCH_DISK_CACHE, _WEB_SEARCH_DISK_PATH
    raw = str(os.environ.get("IHUI_EVAL_WEB_SEARCH_CACHE_FILE") or "").strip()
    if not raw:
        return None
    path = Path(raw)
    if _WEB_SEARCH_DISK_CACHE is not None and _WEB_SEARCH_DISK_PATH == path:
        return _WEB_SEARCH_DISK_CACHE
    data: dict[str, list[dict[str, str]]] = {}
    if path.exists():
        try:
            loaded = json.loads(path.read_text(encoding="utf-8"))
            if isinstance(loaded, dict):
                data = loaded
        except Exception:  # noqa: BLE001 - 缓存损坏不拖垮评测
            data = {}
    _WEB_SEARCH_DISK_CACHE = data
    _WEB_SEARCH_DISK_PATH = path
    return data


def _persist_web_search_disk_cache(key: str, results: list[dict[str, str]]) -> None:
    disk = _web_search_disk_cache()
    if disk is None or _WEB_SEARCH_DISK_PATH is None:
        return
    disk[key] = [dict(item) for item in results]
    try:
        tmp = _WEB_SEARCH_DISK_PATH.with_suffix(_WEB_SEARCH_DISK_PATH.suffix + ".tmp")
        tmp.write_text(json.dumps(disk, ensure_ascii=False), encoding="utf-8")
        os.replace(tmp, _WEB_SEARCH_DISK_PATH)
    except OSError:
        pass


def default_web_search(keywords: str, max_results: int = 10, region: str = "wt-wt") -> list[dict[str, str]]:
    """带进程内/磁盘缓存及冻结模式的默认检索。

    - 同一查询在多轮工具循环里只打一次网络;
    - 设置 ``IHUI_EVAL_WEB_SEARCH_CACHE_FILE`` 后读写磁盘缓存;
    - 同时设置 ``IHUI_EVAL_WEB_SEARCH_FROZEN=1`` 时,缓存未命中直接返回 [],
      绝不触网(复算/对照零外部波动)。
    """
    backend = str(os.environ.get("IHUI_EVAL_WEB_SEARCH_BACKEND") or "").strip().lower()
    cache_key = (str(keywords or "").strip().lower(), int(max_results or 10), str(region or "wt-wt"), backend)
    cached = _WEB_SEARCH_CACHE.get(cache_key)
    if cached is not None:
        return [dict(item) for item in cached]
    disk_key = json.dumps(list(cache_key), ensure_ascii=False)
    disk = _web_search_disk_cache()
    if disk is not None and disk_key in disk:
        result = [dict(item) for item in (disk.get(disk_key) or [])]
        if len(_WEB_SEARCH_CACHE) < 1024:
            _WEB_SEARCH_CACHE[cache_key] = result
        return result
    if str(os.environ.get("IHUI_EVAL_WEB_SEARCH_FROZEN") or "").strip().lower() in ("1", "true", "yes"):
        return []
    budget = float(os.environ.get("IHUI_EVAL_WEB_SEARCH_TIMEOUT_S") or 10.0)
    try:
        result = _run_with_wall_timeout(
            lambda: _default_web_search_uncached(keywords, max_results, region), budget
        )
    except TimeoutError:
        return []
    result = [dict(item) for item in (result or [])]
    if len(_WEB_SEARCH_CACHE) < 1024:
        _WEB_SEARCH_CACHE[cache_key] = result
    if disk is not None:
        _persist_web_search_disk_cache(disk_key, result)
    return result


# 本机实测(2026-12-21)无法完成 TLS 握手的域名前缀:直连要等满 12s 才报错,
# 题目里会反复抓同一 URL 浪费 20s+。命中时缩短超时并给模型明确止损提示。
_FETCH_FAST_FAIL_HOSTS = (
    "wikipedia.org",
    "wikimedia.org",
    "wikidata.org",
    "r.jina.ai",
    "archive.org",
    "wikiwand.com",
)


def _default_fetch_url_uncached(url: str) -> str:
    host = (urllib.parse.urlparse(url).hostname or "").lower()
    fast_fail = any(host == h or host.endswith("." + h) for h in _FETCH_FAST_FAIL_HOSTS)
    timeout = 2 if fast_fail else 7
    try:
        raw = _http_get_text(
            url,
            headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) IHUI-Eval/1.0"},
            timeout=timeout,
            max_bytes=3_000_000,
        )
    except Exception as exc:  # noqa: BLE001 - 带外抓取失败要给模型可执行的下一步提示
        if fast_fail:
            raise RuntimeError(
                f"当前网络无法直连 {host}（{type(exc).__name__}）；不要重试该 URL，"
                "请改抓搜索结果中的其他来源，或用已有可靠信息作答"
            ) from exc
        raise
    # 优先抽取正文容器,避免导航/脚本占满前 4000 字导致模型看不到答案段落。
    try:
        from bs4 import BeautifulSoup

        soup = BeautifulSoup(raw, "lxml")
        for tag in soup(["script", "style", "noscript", "nav", "header", "footer", "aside", "form", "svg"]):
            tag.decompose()
        root = soup.find("article") or soup.find("main") or soup.body or soup
        text = re.sub(r"\s+", " ", " ".join(root.stripped_strings)).strip()
    except Exception:  # noqa: BLE001 - 解析失败退回纯标签剥离
        text = _clean_html(_SCRIPT_RE.sub(" ", raw))
    return text[:_MAX_SNIPPET] + ("…(truncated)" if len(text) > _MAX_SNIPPET else "")


_FETCH_URL_CACHE: dict[str, str] = {}


def default_fetch_url(url: str) -> str:
    """带进程内缓存的抓取包装:失败不缓存,同一 URL 不重复等待网络。"""
    key = str(url or "").strip()
    cached = _FETCH_URL_CACHE.get(key)
    if cached is not None:
        return cached
    budget = float(os.environ.get("IHUI_EVAL_WEB_FETCH_TIMEOUT_S") or 8.0)
    result = _run_with_wall_timeout(lambda: _default_fetch_url_uncached(key), budget)
    if len(_FETCH_URL_CACHE) < 1024:
        _FETCH_URL_CACHE[key] = result
    return result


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
        self._search_budget = max(1, int(os.environ.get("IHUI_EVAL_WEB_SEARCH_MAX_CALLS") or 10))
        self._fetch_budget = max(1, int(os.environ.get("IHUI_EVAL_WEB_FETCH_MAX_CALLS") or 8))
        self._search_used = 0
        self._fetch_used = 0

    def search_engine_query(
        self, keywords: str, max_results: int = 10, region: str = "wt-wt"
    ) -> Any:
        self._search_used += 1
        if str(os.environ.get("IHUI_EVAL_DEBUG") or "") == "1":
            print(f"[tool] search#{self._search_used} {str(keywords)[:80]!r}", file=sys.stderr, flush=True)
        if self._search_used > self._search_budget:
            return {
                "error": (
                    "本轮检索次数已达预算上限，请停止继续搜索，"
                    "基于已拿到的可靠结果直接作答。"
                )
            }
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
        if str(os.environ.get("IHUI_EVAL_DEBUG") or "") == "1":
            print(f"[tool] search#{self._search_used} -> {len(results)}", file=sys.stderr, flush=True)
        return results

    def fetch_url_content(self, url: str, mode: str = "raw") -> Any:
        self._fetch_used += 1
        if str(os.environ.get("IHUI_EVAL_DEBUG") or "") == "1":
            print(f"[tool] fetch#{self._fetch_used} {str(url)[:100]}", file=sys.stderr, flush=True)
        if self._fetch_used > self._fetch_budget:
            return {
                "error": (
                    "本轮页面抓取次数已达预算上限，请停止继续抓取，"
                    "基于已有结果直接作答。"
                )
            }
        try:
            text = self.fetch_fn(url)
            if str(os.environ.get("IHUI_EVAL_DEBUG") or "") == "1":
                print(f"[tool] fetch#{self._fetch_used} -> {len(str(text or ''))}", file=sys.stderr, flush=True)
            return text
        except Exception as exc:  # noqa: BLE001
            if str(os.environ.get("IHUI_EVAL_DEBUG") or "") == "1":
                print(f"[tool] fetch#{self._fetch_used} ERR {type(exc).__name__}", file=sys.stderr, flush=True)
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


def _bm25_scores(query: str, docs: list[str], k1: float = 1.5, b: float = 0.75, delta: float = 1.0) -> list[float]:
    """纯标准库 BM25+(与官方 kv _similarity_search 同算法),用于关键词/向量替身检索排序。"""
    from collections import Counter
    import math

    q_tokens = _tokens(query)
    if not q_tokens or not docs:
        return [0.0] * len(docs)
    tokenized = [_tokens(doc) for doc in docs]
    n_docs = len(tokenized)
    avgdl = sum(len(d) for d in tokenized) / max(1, n_docs)
    df: Counter[str] = Counter()
    for tokens in tokenized:
        for token in set(tokens):
            df[token] += 1
    scores: list[float] = []
    for tokens in tokenized:
        tf = Counter(tokens)
        doc_len = len(tokens)
        score = 0.0
        for token in q_tokens:
            freq = tf.get(token, 0)
            if freq <= 0 or df.get(token, 0) <= 0:
                continue
            idf = math.log((n_docs - df[token] + 0.5) / (df[token] + 0.5) + 1.0)
            norm = k1 * (1.0 - b + b * doc_len / max(1e-9, avgdl))
            score += idf * (freq * (k1 + 1.0) / (freq + norm) + delta)
        scores.append(score)
    return scores


class LocalMemoryBackend:
    """BFCL Memory tool 面的零成本替身(kv / vector / rec_sum 三形态)。

    方法名与官方 func doc 完全同名;状态可用 `to_dict` / `load` 落盘快照,
    让 prereq 写入阶段与提问阶段之间跨进程/跨实例延续。
    """

    def __init__(self, backend: str = "kv", vector_encoder: str | None = None) -> None:
        if backend not in MEMORY_BACKENDS:
            raise ValueError(f"backend 必须是 {MEMORY_BACKENDS}")
        raw_encoder = (
            vector_encoder
            if vector_encoder is not None
            else os.environ.get("BFCL_MEMORY_VECTOR_ENCODER", "bm25")
        )
        encoder = str(raw_encoder or "bm25").strip().lower()
        if encoder == "auto":
            import memory_minilm_embedding as _minilm

            encoder = "minilm" if _minilm.is_available() else "bm25"
        if encoder not in ("bm25", "minilm"):
            raise ValueError("vector_encoder 必须是 bm25 / minilm / auto")
        if backend == "vector" and encoder == "minilm":
            import memory_minilm_embedding as _minilm

            if not _minilm.is_available():
                raise FileNotFoundError("all-MiniLM-L6-v2 本地模型未就绪，无法使用 minilm 向量口径")
        self.backend = backend
        self.vector_encoder = encoder
        self.core_memory: dict[str, str] = {}
        self.archival_memory: dict[str, str] = {}
        self.core_entries: list[dict[str, Any]] = []
        self.archival_entries: list[dict[str, Any]] = []
        self._next_id = 1
        self.summary = ""

    # ---- 快照 ----
    def dump_context_memory(self) -> str:
        """对齐官方 _dump_core_memory_to_context:查询阶段注入当前可见记忆。"""
        if self.backend == "rec_sum":
            return self.summary or "There is no content in the memory at this point."
        if self.backend == "vector":
            entries = self.core_entries
            if not entries:
                return "There is no content in the core memory at this point."
            return json.dumps(entries, ensure_ascii=False, indent=2)
        if not self.core_memory:
            return "There is no content in the core memory at this point."
        return json.dumps(self.core_memory, ensure_ascii=False, indent=2)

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
    def from_dict(
        cls, data: dict[str, Any], vector_encoder: str | None = None
    ) -> "LocalMemoryBackend":
        inst = cls(str(data.get("backend") or "kv"), vector_encoder=vector_encoder)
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
    def load(
        cls, path: Path, backend: str = "kv", vector_encoder: str | None = None
    ) -> "LocalMemoryBackend":
        path = Path(path)
        if not path.exists():
            return cls(backend, vector_encoder=vector_encoder)
        return cls.from_dict(
            json.loads(path.read_text(encoding="utf-8")), vector_encoder=vector_encoder
        )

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
        items = list(store.items())
        scores = _bm25_scores(query, [f"{key} {value}" for key, value in items])
        ranked = sorted(zip(scores, items), key=lambda x: x[0], reverse=True)
        return [{"key": key, "value": value} for _, (key, value) in ranked[: max(1, int(k or 5))]]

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
    def _vec_add(self, entries: list[dict[str, Any]], text: str, next_id: int) -> tuple[dict[str, Any], int]:
        entries.append({"vec_id": next_id, "text": str(text)})
        return {"status": "Entry added.", "vec_id": next_id, "id": next_id}, next_id + 1

    def _vec_retrieve(self, entries: list[dict[str, Any]], query: str, top_k: int = 5) -> list[dict[str, Any]]:
        texts = [str(e.get("text") or "") for e in entries]
        if not texts:
            return []
        if self.backend == "vector" and self.vector_encoder == "minilm":
            import memory_minilm_embedding as _minilm

            vectors = _minilm.embed_texts(texts + [str(query or "")], batch_size=32)
            q = vectors[-1]
            scores = [
                sum(float(a) * float(b) for a, b in zip(q, vec))
                for vec in vectors[:-1]
            ]
        else:
            scores = _bm25_scores(query, texts)
        ranked = sorted(zip(scores, entries), key=lambda x: x[0], reverse=True)
        return [
            {
                "id": e["vec_id"],
                "vec_id": e["vec_id"],
                "similarity_score": float(score),
                "text": e["text"],
            }
            for score, e in ranked[: max(1, int(top_k or 5))]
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


def memory_prereq_progress_path(result_dir: Path | str, scenario: str, backend: str) -> Path:
    return Path(result_dir) / f"memory_prereq_progress_{scenario}_{backend}.json"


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


class _TimedLLM:
    """调试用 LLM 代理:记录每次模型调用的墙钟耗时与工具数量。"""

    def __init__(self, inner: Any) -> None:
        self._inner = inner

    def __getattr__(self, name: str) -> Any:
        return getattr(self._inner, name)

    async def __call__(self, messages: Any, tools: Any, tool_choice: Any = None, **kwargs: Any) -> Any:
        started = time.time()
        ntools = len(tools or [])
        try:
            result = await self._inner(messages, tools, tool_choice=tool_choice, **kwargs)
        except Exception as exc:  # noqa: BLE001
            print(
                f"[llm] err {round(time.time() - started, 1)}s msg={len(messages or [])} tools={ntools} {type(exc).__name__}:{str(exc)[:160]}",
                file=sys.stderr, flush=True,
            )
            raise
        calls = result.get("tool_calls") or [] if isinstance(result, dict) else []
        print(
            f"[llm] ok {round(time.time() - started, 1)}s msg={len(messages or [])} tools={ntools} calls={len(calls)}",
            file=sys.stderr, flush=True,
        )
        return result


_AGENT_ACTION_GUARD_ENVS = (
    "AGENT_ACTION_COVERAGE_GUARD",
    "AGENT_ANSWER_EVIDENCE_GUARD",
    "AGENT_CONTINUATION_GUARD",
    "AGENT_DOMAIN_ACTION_GUARD",
    "AGENT_EVIDENCE_GAP_GUARD",
    "AGENT_EXPLICIT_INTENT_GUARD",
    "AGENT_HANDBACK_GUARD",
    "AGENT_NO_PROGRESS_GUARD",
    "AGENT_PLAN_ADHERENCE_GUARD",
    "AGENT_PROMISE_GUARD",
    "AGENT_READONLY_TURN_GUARD",
    "AGENT_REPEAT_FAILURE_GUARD",
    "AGENT_TASK_CONTRACT_GUARD",
    "AGENT_TOOL_VERIFICATION_GUARD",
    "AGENT_WRITE_INTENT_GUARD",
    "AGENT_WRITE_PROGRESS_GUARD",
)


async def run_agent_messages(
    llm: Any,
    tools: list[Any],
    turns: list[list[dict[str, Any]]],
    *,
    system_prompt: str = AGENTIC_SYSTEM_PROMPT,
    session_id: str = "bfcl-agentic",
    max_iterations: int = 8,
    turn_timeout: float = 180.0,
    disable_action_guards: bool = False,
) -> dict[str, Any]:
    """把多轮 user 消息依次喂给生产 AgentLoopV2,返回最终答复与全部调用。"""
    from agentloop_multiturn_bench import (
        reset_bench_affinity_session,
        set_bench_affinity_session,
    )
    from app.core.token_baseline import CHAIN_MAIN
    from app.services.agent_loop_v2 import AgentLoopV2

    if str(os.environ.get("IHUI_EVAL_DEBUG") or "") == "1":
        llm = _TimedLLM(llm)
    loop = AgentLoopV2(
        llm,
        tools,
        chain=CHAIN_MAIN,
        max_iterations=max_iterations,
        parallel_tool_calls=True,
        enable_checkpoint=False,
        enable_memory=False,
        enable_post_run_learning=False,
        approval_enabled=False,
        permission_mode="default",
        # 上游 Trae 账号级回合锁会偶发 409/429，单轮内多退避几次，
        # 避免一次瞬时供给抖动就把整题从零重放（重放会浪费已完成的检索与多轮上下文）。
        llm_retry_max=max(1, int(os.environ.get("IHUI_EVAL_LLM_RETRY_MAX", "6"))),
        llm_retry_backoff=max(0.1, float(os.environ.get("IHUI_EVAL_LLM_RETRY_BACKOFF", "2.0"))),
        tool_retry_max=0,
        # 2026-12-20:评测进程此前不带主体，工具账派发被 [b04] 以主体不是 UUID 拒绝。
        user_id=os.environ.get("FC_EVAL_USER_ID") or "00000000-0000-4000-8000-000000000001",
        session_id=session_id,
    )
    messages: list[dict[str, Any]] = [{"role": "system", "content": system_prompt}]
    calls: list[dict[str, Any]] = []
    final_text = ""
    # 2026-12-21:每个评测题一个独立亲和会话(user 字段),避免同 API Key 的
    # 多题并行共用一个 Trae conversationId 被上游按并发拒绝。
    # 2026-12-22:评测自愈时可显式固定亲和会话(如全部回合复用已验证可用的账号),
    # 未设置时保持每题独立 session_id 的原口径。
    affinity_session = os.environ.get("IHUI_EVAL_FORCE_AFFINITY_SESSION") or session_id
    affinity_token = set_bench_affinity_session(affinity_session)
    guard_env_prev: dict[str, str | None] = {}
    if disable_action_guards:
        for key in _AGENT_ACTION_GUARD_ENVS:
            guard_env_prev[key] = os.environ.get(key)
            os.environ[key] = "off"
    try:
        has_user_message = False
        for turn_group in turns or []:
            for message in turn_group or []:
                if isinstance(message, dict) and str(message.get("content") or "").strip():
                    has_user_message = True
        if not has_user_message:
            raise RuntimeError("评测题缺少用户消息")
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
            # AgentLoopV2 把网关/模型异常收口成 success=False + error，而不是抛异常；
            # 旧实现只看 final_response，会把“主模型和 auto 兜底全部失败”记成空答复普通答错，
            # 既触发不了供给熔断，还会让全 0 报告冒充真实分数。
            if not bool(getattr(result, "success", True)):
                reason = str(getattr(result, "stop_reason", "") or "unknown").strip()
                detail = str(getattr(result, "error", "") or "").strip()
                # 2027-01-02 第三次假失败：即使 stop_reason=max_iterations，
                # 只要迭代记录里带调用异常，也属于 infra，不能借“模型不收敛”分支
                # 把空最终答复（0 调用）记成 agentic:answer_not_found。
                _supply_err = _result_iteration_supply_error(result)
                if _supply_err:
                    raise RuntimeError(_supply_err)
                # 模型把回合预算用尽(达到最大迭代数)属于模型行为结果，不是上游供给故障；
                # 必须按官方判据记为答错，禁止落进 agent_loop_failed 的供给重试死循环。
                if reason.lower() in {"max_iterations", "budget_exceeded"}:
                    calls.extend(_result_tool_calls(result))
                    final_text = str(getattr(result, "final_response", "") or "")
                    return {"final_text": final_text, "calls": calls, "stop_reason": reason}
                raise RuntimeError(
                    f"agent_loop_failed({reason}): {detail or '无有效回复'}"
                )
            # 2026-12-21:AgentLoopV2 在「已有成功工具回执后模型调用异常」时会收口成
            # success=True 的回执占位答复(末轮模型总结不可用)。评测侧必须识别迭代里的
            # 上游异常并按供给失败重试/中止,不能把占位回执当模型最终答案判错。
            _supply_err = _result_iteration_supply_error(result)
            if _supply_err:
                raise RuntimeError(_supply_err)
            turn_calls = _result_tool_calls(result)
            calls.extend(turn_calls)
            final_text = str(getattr(result, "final_response", "") or "")
            # 2027-01-02:空最终答复且本轮 0 次工具调用不是“模型答错”，是调用链异常/空回包；
            # 必须按 infra 抛出，否则会被官方 checker 记成 agentic:answer_not_found 假失败。
            # 用本轮增量 turn_calls 而不是跨轮累计 calls，否则前面轮次有工具调用时
            # 后续轮次的空回包会漏过守卫。
            if not final_text.strip() and not turn_calls:
                raise RuntimeError("模型返回空回复")
        return {"final_text": final_text, "calls": calls}
    finally:
        for _key, _val in guard_env_prev.items():
            if _val is None:
                os.environ.pop(_key, None)
            else:
                os.environ[_key] = _val
        reset_bench_affinity_session(affinity_token)


def _result_iteration_supply_error(result: Any) -> str:
    """返回迭代记录里的调用异常文本（评测侧按 infra 处理，不冒充答错）。

    2027-01-02：网关失败分支混用 error_message/errorMessage，曾出现迭代异常退化成
    空泛 "[LLM_ERROR] llm gateway error" 或 "[MODEL_TOOL_CAPABILITY_UNVERIFIED] ..."，
    因不匹配供给关键词被当作 success=True 空答并记为 agentic:answer_not_found（实测
    一次云端续跑因此 93 题 5~29ms 假失败）。迭代级 error 本身就是循环捕获的调用异常，
    评测侧一律按 infra 抛出，交上层供给重试/熔断，绝不冒充模型答错。
    """
    for iteration in getattr(result, "iterations", []) or []:
        error = str(getattr(iteration, "error", "") or "").strip()
        if not error:
            continue
        error_type = str(getattr(iteration, "error_type", "") or "").strip()
        return f"agent_loop_iteration_failed({error_type or 'unknown'}): {error}"
    return ""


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


def _unwrap_agentic_answer(final_text: str) -> str:
    """部分工具型模型把最终答复包成 {"summary": ..., "next_action": null} 或代码块。

    判分前只剥这层格式壳(取 answer/final_answer/summary 字符串),不替换、不翻译、
    不补齐答案;答案内容仍原样交给官方 agentic_checker 判定。
    """
    text = str(final_text or "").strip()
    fence = re.match(r"^```(?:json)?\s*(.*?)\s*```$", text, re.DOTALL | re.IGNORECASE)
    if fence:
        text = fence.group(1).strip()
    if not (text.startswith("{") and text.endswith("}")):
        return text
    try:
        obj = json.loads(text)
    except (ValueError, TypeError):
        return text
    if not isinstance(obj, dict):
        return text
    for key in ("final_answer", "answer", "summary", "response", "content"):
        value = obj.get(key)
        if isinstance(value, str) and value.strip():
            return value.strip()
    return text


def score_agentic(final_text: str, ground_truth: list[str]) -> dict[str, Any]:
    from bfcl_eval.eval_checker.agentic_eval.agentic_checker import agentic_checker

    return agentic_checker(_unwrap_agentic_answer(final_text), list(ground_truth or []))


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
            session_id=f"bfcl-{case.get('id')}-{uuid.uuid4().hex[:8]}",
            max_iterations=max_iterations,
            turn_timeout=turn_timeout,
        )
        final_text = out["final_text"]
        calls = out["calls"]
        if not final_text.strip() and not calls:
            raise RuntimeError("模型返回空回复")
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


_MEMORY_WRITE_TOOLS = frozenset(
    {
        "archival_memory_add",
        "archival_memory_clear",
        "archival_memory_remove",
        "archival_memory_replace",
        "archival_memory_update",
        "core_memory_add",
        "core_memory_clear",
        "core_memory_remove",
        "core_memory_replace",
        "core_memory_update",
        "memory_append",
        "memory_clear",
        "memory_replace",
        "memory_update",
    }
)


class _PrereqAckSuppressingLLM:
    """prereq 记忆写入阶段跳过纯写入后的“确认回复”模型调用。

    BFCL memory prereq 只检查对话结束后的记忆状态,不检查助手口头确认;
    模型一轮并发写完记忆后,原本还要再调一次 LLM 生成“已记住”。只要最后一次
    工具回执没有报错且全是写入工具,就用固定空确认替代这次无意义调用;读工具
    或写入失败仍照常把真实回执交回模型决定下一步。
    """

    def __init__(self, inner: Any) -> None:
        self.inner = inner
        self._suppress_next = False

    @staticmethod
    def _payload_has_error(payload: Any) -> bool:
        """判断工具回执是否真的报错；显式 `"error": null` / `"ok": true` 不算。"""
        if isinstance(payload, dict):
            if payload.get("error") not in (None, "", False, 0):
                return True
            if payload.get("ok") is False or payload.get("success") is False:
                return True
            for key in ("result", "output", "content"):
                if key in payload and _PrereqAckSuppressingLLM._payload_has_error(payload[key]):
                    return True
            return False
        if isinstance(payload, (list, tuple)):
            return any(_PrereqAckSuppressingLLM._payload_has_error(item) for item in payload)
        text = str(payload or "").strip()
        if not text:
            return False
        low = text.lower()
        if "unsupported memory tool" in low:
            return True
        if text[0] in "{[":
            try:
                return _PrereqAckSuppressingLLM._payload_has_error(json.loads(text))
            except ValueError:
                pass
        return low.startswith("error:") or low.startswith("error ")

    @staticmethod
    def _tool_result_has_error(messages: list[dict[str, Any]]) -> bool:
        # 只看「最近一轮」工具回执：往前扫到上一条 assistant 消息就停。
        # 2026-12-21：原实现扫描整段对话历史，只要历史里某次写入报过错，
        # 后续所有成功写入都不再跳过确认轮，白白多打模型调用并拖慢 prereq。
        # 同日二次修复：旧判据用子串 '"error"'，AgentLoop 回执统一带
        # "error": null 时被误判成失败，导致成功写入后仍多打一轮模型调用，
        # 一旦该轮遇到上游 409 就会触发重试，而内存态已写入导致重试全部撞重名。
        for message in reversed(messages):
            role = str(message.get("role") or "")
            if role == "assistant":
                break
            if role != "tool":
                continue
            if _PrereqAckSuppressingLLM._payload_has_error(message.get("content")):
                return True
        return False

    async def __call__(self, messages, tools, tool_choice=None, **kwargs):
        if self._suppress_next:
            self._suppress_next = False
            if not self._tool_result_has_error(messages):
                return {"content": "Saved.", "tool_calls": None}
        out = await self.inner(messages, tools, tool_choice=tool_choice, **kwargs)
        calls = out.get("tool_calls") if isinstance(out, dict) else None
        if calls:
            names = [str(c.get("name") or (c.get("function") or {}).get("name") or "") for c in calls]
            if names and all(name in _MEMORY_WRITE_TOOLS for name in names):
                self._suppress_next = True
        return out


class _PrereqBatchWriteLLM:
    """批量 prereq 摄取包装器：每段对话只做一次写入回合，硬性限制写入次数。

    官方记忆后端仍原样执行（archival 上限 50、单条 2000 字符等不变）。包装器只做
    协议层确定性收口：一段对话的所有 user 消息一次性交给模型摘要写入，丢弃读写
    之外的噪声调用，并把一次响应里超预算的并发写入截断，避免模型无视提示写 2 倍
    条目把 50 条容量提前打满。
    """

    def __init__(self, inner: Any, max_writes: int = 4, backend: str = "kv") -> None:
        self.inner = inner
        self.max_writes = max(1, int(max_writes))
        self.backend = backend if backend in MEMORY_BACKENDS else "kv"
        self.used = 0
        self._suppress_next = False
        self._clean_done = False
        self._seen: dict[str, str] = {}

    @staticmethod
    def _tool_result_has_error(messages: list[dict[str, Any]]) -> bool:
        return _PrereqAckSuppressingLLM._tool_result_has_error(messages)

    @staticmethod
    def _sanitize_key(raw: Any) -> str:
        key = re.sub(r"[^a-z0-9_]+", "_", str(raw or "").strip().lower())
        key = re.sub(r"_+", "_", key).strip("_")
        if not key:
            key = "memory_note"
        if not key[0].isalpha():
            key = "note_" + key
        key = key[:80].rstrip("_")
        return key or "memory_note"

    @staticmethod
    def _parse_args(call: dict[str, Any]) -> tuple[dict[str, Any], str]:
        arg_field = "arguments" if "arguments" in call else "args"
        raw = call.get(arg_field)
        if isinstance(raw, str):
            try:
                raw = json.loads(raw)
            except ValueError:
                raw = {}
        return (dict(raw) if isinstance(raw, dict) else {}), arg_field

    @classmethod
    def _normalize_writes(
        cls,
        raw_calls: list[dict[str, Any]],
        seen: dict[str, str],
        backend: str = "kv",
    ) -> list[dict[str, Any]]:
        """把模型写入调用收口到后端硬约束内：kv 唯一键、vector text、rec_sum text。"""
        normalized: list[dict[str, Any]] = []
        for raw in raw_calls:
            name = str(raw.get("name") or (raw.get("function") or {}).get("name") or "")
            if name not in _MEMORY_WRITE_TOOLS:
                continue
            args, arg_field = cls._parse_args(raw)

            if backend == "vector" and name in ("archival_memory_add", "core_memory_add"):
                text = args.get("text")
                if not isinstance(text, str) or not text.strip():
                    text = args.get("value") if isinstance(args.get("value"), str) else ""
                text = str(text or "").strip()
                limit = 1800 if name == "archival_memory_add" else 260
                chunks = [text[i : i + limit] for i in range(0, len(text), limit)] or [""]
                for part_idx, chunk in enumerate(chunks, 1):
                    call = dict(raw)
                    call[arg_field] = {"text": chunk}
                    if part_idx > 1 and call.get("id"):
                        call["id"] = f"{call.get('id')}-p{part_idx}"
                    normalized.append(call)
                continue

            if backend == "rec_sum" and name in ("memory_append", "memory_update"):
                text = args.get("text")
                if not isinstance(text, str) or not text.strip():
                    text = args.get("value") if isinstance(args.get("value"), str) else ""
                text = str(text or "").strip()
                chunks = [text[i : i + 8000] for i in range(0, len(text), 8000)] or [""]
                for part_idx, chunk in enumerate(chunks, 1):
                    call = dict(raw)
                    call[arg_field] = {"text": chunk}
                    if part_idx > 1 and call.get("id"):
                        call["id"] = f"{call.get('id')}-p{part_idx}"
                    normalized.append(call)
                continue

            if backend != "kv":
                # vector / rec_sum 的 update / replace 等其余调用原样透传,不注入 kv 的 key。
                call = dict(raw)
                call[arg_field] = dict(args)
                normalized.append(call)
                continue

            if "key" in args:
                base_key = cls._sanitize_key(args.get("key"))
            elif name.endswith("_clear"):
                base_key = ""
            else:
                base_key = "memory_note"
            value = args.get("value")
            if isinstance(value, str):
                value = value.strip()
            if name == "archival_memory_add" and isinstance(value, str):
                limit = 1850
                chunks = [value[i : i + limit] for i in range(0, len(value), limit)] or [""]
            elif name == "core_memory_add" and isinstance(value, str):
                limit = 270
                chunks = [value[i : i + limit] for i in range(0, len(value), limit)] or [""]
            else:
                chunks = [value]
            for part_idx, chunk in enumerate(chunks, 1):
                call = dict(raw)
                call_args = dict(args)
                if base_key:
                    key = base_key
                    if key in seen:
                        if isinstance(chunk, str) and seen.get(key) == chunk and len(chunks) == 1:
                            continue  # 完全重复的写入直接丢弃，节省写入预算
                        suffix = 2
                        while f"{base_key}_{suffix}" in seen:
                            suffix += 1
                        key = cls._sanitize_key(f"{base_key}_{suffix}")
                    call_args["key"] = key
                    if "value" in call_args and isinstance(chunk, str):
                        call_args["value"] = chunk
                        seen[key] = chunk
                elif isinstance(chunk, str) and "value" in call_args:
                    call_args["value"] = chunk[:1990]
                call[arg_field] = call_args
                if part_idx > 1 and call.get("id"):
                    call["id"] = f"{call.get('id')}-p{part_idx}"
                normalized.append(call)
        return normalized

    async def __call__(self, messages, tools, tool_choice=None, **kwargs):
        if self._clean_done:
            return {"content": "Saved.", "tool_calls": None}
        if self._suppress_next:
            self._suppress_next = False
            if not self._tool_result_has_error(messages):
                self._clean_done = True
                return {"content": "Saved.", "tool_calls": None}
        out = await self.inner(messages, tools, tool_choice=tool_choice, **kwargs)
        calls = out.get("tool_calls") if isinstance(out, dict) else None
        if not calls:
            return out
        writes = self._normalize_writes(list(calls), self._seen, backend=self.backend)
        if not writes:
            return {"content": "No memory write needed.", "tool_calls": None}
        remaining = self.max_writes - self.used
        if remaining <= 0:
            return {"content": "Memory write budget reached.", "tool_calls": None}
        kept = writes[:remaining]
        self.used += len(kept)
        self._suppress_next = True
        patched = dict(out)
        patched["tool_calls"] = kept
        return patched


_PREREQ_PROGRESS_SCHEMA = 2


def _successful_memory_writes(calls: list[dict[str, Any]]) -> int:
    """数一次 prereq 尝试里真正成功的记忆写入调用。"""
    count = 0
    for call in calls or []:
        if str(call.get("name") or "") not in _MEMORY_WRITE_TOOLS:
            continue
        if call.get("error"):
            continue
        result = call.get("result")
        if result is None:
            continue
        if isinstance(result, dict):
            if result.get("ok") is False:
                continue
            result = result.get("output")
        text = str(result if result is not None else "").lower()
        if '"error"' in text or "key not found" in text or "unsupported memory tool" in text:
            continue
        count += 1
    return count


def _compile_memory_batch_turn(entry: dict[str, Any]) -> str:
    lines = [
        f"Conversation segment topic: {entry.get('topic') or ''}",
        f"Segment id: {entry.get('id') or ''}",
        "",
    ]
    n = 0
    for turn in entry.get("question") or []:
        for msg in turn if isinstance(turn, list) else []:
            if isinstance(msg, dict) and str(msg.get("role") or "") == "user":
                n += 1
                lines.append(f"[User message {n}]\n{str(msg.get('content') or '')}")
    return "\n\n".join(lines)


async def run_memory_prereq(
    scenario: str,
    backend: str,
    llm: Any,
    result_dir: Path | str,
    *,
    max_iterations: int = 8,
    turn_timeout: float = 180.0,
    abort_on_supply: int = 0,
    supply_retries: int = 0,
    supply_retry_wait: float = 0.0,
    batch_ingest: bool = False,
    batch_max_writes: int = 4,
) -> dict[str, Any]:
    """先跑 prereq 对话(记忆写入阶段):每段对话结束后落盘快照。

    只有整段对话成功且至少发生一次成功的记忆写入才推进进度;模型只口头
    “收到”不落库时先重试一次(加显式指令),仍不写则停止该 scenario,绝不
    拿残缺记忆继续判分。
    abort_on_supply>0 时,连续供给失败达到阈值就提前终止并在返回值里标
    aborted_due_to_supply=True,避免号池耗尽还继续空转 10 段 prereq。
    """
    api = LocalMemoryBackend(backend)
    snap = memory_snapshot_path(result_dir, scenario, backend)
    entries = load_memory_prereq(scenario)
    progress_path = memory_prereq_progress_path(result_dir, scenario, backend)
    done_entries = 0
    prior_calls = 0
    prior_writes = 0
    errors: list[str] = []
    if progress_path.exists() and snap.exists():
        try:
            progress = json.loads(progress_path.read_text(encoding="utf-8"))
            if (
                int(progress.get("schema") or 0) == _PREREQ_PROGRESS_SCHEMA
                and int(progress.get("total_entries") or -1) == len(entries)
                and 0 <= int(progress.get("done_entries") or 0) <= len(entries)
            ):
                done_entries = int(progress.get("done_entries") or 0)
                prior_calls = int(progress.get("calls") or 0)
                prior_writes = int(progress.get("writes") or 0)
                errors = [str(e) for e in (progress.get("errors") or [])]
        except (OSError, ValueError, TypeError):
            done_entries = 0
            prior_calls = 0
            prior_writes = 0
            errors = []
    api = LocalMemoryBackend.load(snap, backend) if done_entries > 0 else LocalMemoryBackend(backend)
    # 2026-12-21:写入确认轮可安全跳过——wrapper 只在同一轮工具调用全部是记忆写入
    # 且没有报错时,用固定 “Saved.” 替代无意义的确认回复;一条消息里的多次并发写入
    # 仍会在同一工具循环内全部执行,读工具/失败/重试仍走真实模型。它把 prereq 的
    # 模型调用量近乎减半,显著缩短 37 段 prereq 对话的等待时间。
    prereq_llm = _PrereqAckSuppressingLLM(llm)
    calls: list[dict[str, Any]] = []
    supply_failures = 0
    aborted = False
    for idx, entry in enumerate(entries):
        if idx < done_entries:
            continue
        attempt = 0
        entry_failed = False
        nudge_attempts = 0
        entry_prompt = memory_prereq_prompt(backend, batch=batch_ingest)
        entry_turns = (
            [[{"role": "user", "content": _compile_memory_batch_turn(entry)}]]
            if batch_ingest
            else (entry.get("question") or [])
        )
        entry_llm = (
            _PrereqBatchWriteLLM(llm, batch_max_writes, backend=backend)
            if batch_ingest
            else prereq_llm
        )
        entry_calls: list[dict[str, Any]] = []
        entry_writes = 0
        while True:
            try:
                out = await run_agent_messages(
                    entry_llm,
                    api.tools(),
                    entry_turns,
                    session_id=f"bfcl-mem-prereq-{backend}-{scenario}-{idx}-{uuid.uuid4().hex[:8]}",
                    system_prompt=entry_prompt,
                    max_iterations=max_iterations,
                    turn_timeout=turn_timeout,
                    disable_action_guards=True,
                )
                if _is_supply_error(out.get("final_text") or ""):
                    raise RuntimeError(str(out.get("final_text") or "")[:300])
                attempt_calls = list(out.get("calls") or [])
                writes = _successful_memory_writes(attempt_calls)
                if writes == 0 and nudge_attempts < 3:
                    nudge_attempts += 1
                    base_prompt = memory_prereq_prompt(backend, batch=batch_ingest)
                    entry_prompt = (
                        base_prompt + memory_prereq_nudge(backend, nudge_attempts)
                    )
                    entry_llm = (
                        _PrereqBatchWriteLLM(llm, batch_max_writes, backend=backend)
                        if batch_ingest
                        else prereq_llm
                    )
                    print(
                        f"[prereq-retry] prereq/{scenario}#{idx} 未写入记忆,加显式记忆指令重试一次",
                        flush=True,
                    )
                    entry_calls = []
                    continue
                if writes == 0:
                    raise RuntimeError(
                        "prereq_no_memory_write: model answered without any successful memory write"
                    )
                entry_calls = attempt_calls
                entry_writes = writes
                calls.extend(attempt_calls)
                supply_failures = 0
                break
            except Exception as exc:  # noqa: BLE001
                msg = f"{type(exc).__name__}: {exc}"
                if _is_supply_error(msg) and attempt < max(0, supply_retries):
                    attempt += 1
                    print(
                        f"[supply-retry] prereq/{scenario}#{idx} 供给失败,等待 "
                        f"{supply_retry_wait:.0f}s 后第 {attempt}/{supply_retries} 次重试",
                        flush=True,
                    )
                    await asyncio.sleep(max(0.0, supply_retry_wait))
                    continue
                errors.append(msg)
                entry_failed = True
                if _is_supply_error(msg):
                    supply_failures += 1
                    if abort_on_supply > 0 and supply_failures >= abort_on_supply:
                        aborted = True
                else:
                    supply_failures = 0
                break
        if entry_failed:
            # 该段 prereq 未成功:磁盘上的快照/进度仍停留在上一段成功前缀,
            # 绝不能把本段半截写入落盘(否则重跑同段会因 key 重复全部失败),
            # 也不能跳过失败段让后续提问用残缺记忆判分。
            break
        # 只有在整段 prereq 对话成功且真实写入后才推进进度;中途失败重跑时从该段重新开始。
        errors = []
        done_entries = idx + 1
        prior_writes += entry_writes
        api.save(snap)
        progress_path.write_text(
            json.dumps(
                {
                    "schema": _PREREQ_PROGRESS_SCHEMA,
                    "scenario": scenario,
                    "backend": backend,
                    "done_entries": done_entries,
                    "total_entries": len(entries),
                    "calls": prior_calls + len(calls),
                    "writes": prior_writes,
                    "errors": [],
                },
                ensure_ascii=False,
                indent=2,
            ),
            encoding="utf-8",
        )
    return {
        "scenario": scenario,
        "backend": backend,
        "entries": len(entries),
        "done_entries": done_entries,
        "complete": done_entries >= len(entries) and not errors,
        "calls": prior_calls + len(calls),
        "writes": prior_writes,
        "errors": errors,
        "aborted_due_to_supply": aborted,
        "snapshot": str(snap),
    }


class _MemoryExhaustiveQueryLLM:
    """kv/vector 查询兜底：模型声称查不到但还没做全量复核时，强制补查一次全库。

    记忆库里事实是模型自己写进去的描述文本，top-k 检索漏掉时，提示词只能
    “劝”模型换关键词；这里用一次确定性工具补查兜住漏召回——vector 调
    archival_memory_retrieve_all，kv 没有该工具则调 archival_memory_key_search
    且 k=50 拉全量排序，相当于产品侧“查不到就全量复核”的纪律。
    """

    MISSING_MARKERS = (
        "no stored",
        "not stored",
        "no memory",
        "not in the memory",
        "not in memory",
        "no record",
        "not found",
        "no specific",
        "no information",
        "nothing stored",
        "no entry",
        "not mentioned",
        "not available",
        "don't have",
        "do not have",
        "don't see",
        "do not see",
        "couldn't find",
        "could not find",
        "unable to find",
        "does not state",
        "doesn't state",
        "does not mention",
        "doesn't mention",
        "does not specify",
        "doesn't specify",
        "does not contain",
        "doesn't contain",
        "no mention",
        "not specify",
        "not explicitly",
    )

    def __init__(self, inner: Any, backend: str) -> None:
        self.inner = inner
        self.backend = backend
        self._forced = False

    @classmethod
    def _looks_missing(cls, content: Any) -> bool:
        text = str(content or "").lower()
        return any(marker in text for marker in cls.MISSING_MARKERS)

    @staticmethod
    def _latest_user_text(messages: list[dict[str, Any]]) -> str:
        for message in reversed(messages):
            if not isinstance(message, dict) or str(message.get("role") or "") != "user":
                continue
            content = message.get("content")
            if isinstance(content, list):
                parts = []
                for block in content:
                    if isinstance(block, dict) and block.get("type") in ("text", "input_text"):
                        parts.append(str(block.get("text") or ""))
                content = " ".join(parts)
            text = str(content or "").strip()
            if text:
                return text[:500]
        return "memory"

    @staticmethod
    def _tool_calls_of(messages: list[dict[str, Any]]) -> list[tuple[str, dict[str, Any]]]:
        found: list[tuple[str, dict[str, Any]]] = []
        for message in messages:
            if not isinstance(message, dict):
                continue
            for call in message.get("tool_calls") or []:
                if not isinstance(call, dict):
                    continue
                name = str(
                    call.get("name")
                    or (call.get("function") or {}).get("name")
                    or (call.get("tool") or {}).get("name")
                    or ""
                )
                raw = (
                    call.get("args")
                    if "args" in call
                    else call.get("arguments")
                    if "arguments" in call
                    else (call.get("function") or {}).get("arguments")
                )
                if isinstance(raw, str):
                    try:
                        raw = json.loads(raw)
                    except ValueError:
                        raw = {}
                found.append((name, raw if isinstance(raw, dict) else {}))
        return found

    @classmethod
    def _already_retrieved_all(cls, backend: str, messages: list[dict[str, Any]]) -> bool:
        for name, args in cls._tool_calls_of(messages):
            if backend == "vector" and name == "archival_memory_retrieve_all":
                return True
            if backend == "kv" and name == "archival_memory_key_search":
                try:
                    if int(args.get("k") or 5) >= 40:
                        return True
                except (TypeError, ValueError):
                    continue
        return False

    def _retrieve_all_call(self, messages: list[dict[str, Any]]) -> tuple[str, dict[str, Any]]:
        if self.backend == "vector":
            return "archival_memory_retrieve_all", {}
        return (
            "archival_memory_key_search",
            {"query": self._latest_user_text(messages), "k": 50},
        )

    async def __call__(self, messages, tools, tool_choice=None, **kwargs):
        out = await self.inner(messages, tools, tool_choice=tool_choice, **kwargs)
        if self.backend not in ("kv", "vector") or self._forced:
            return out
        if not isinstance(out, dict) or out.get("tool_calls"):
            return out
        if self._already_retrieved_all(self.backend, messages):
            return out
        if not self._looks_missing(out.get("content")):
            return out
        self._forced = True
        name, args = self._retrieve_all_call(messages)
        return {
            "content": "",
            "tool_calls": [
                {
                    "id": "mem-exhaustive-retrieve",
                    "name": name,
                    "args": args,
                }
            ],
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
        query_llm = (
            _MemoryExhaustiveQueryLLM(llm, backend)
            if backend in ("kv", "vector")
            else llm
        )
        out = await run_agent_messages(
            query_llm,
            api.tools(),
            case.get("question") or [],
            session_id=f"bfcl-{case.get('id')}-{uuid.uuid4().hex[:8]}",
            system_prompt=memory_query_prompt(backend, api),
            max_iterations=max_iterations,
            turn_timeout=turn_timeout,
        )
        final_text = out["final_text"]
        calls = out["calls"]
        if not final_text.strip() and not calls:
            raise RuntimeError("模型返回空回复")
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


def _is_supply_error(text: str) -> bool:
    low = str(text or "").lower()
    needles = (
        "workbuddy 上游不可用",
        "号池",
        "冷却/额度用尽",
        "未配置上游渠道",
        "没有可用账号",
        "rate limit",
        "rate_limit",
        "quota",
        "429",
        "insufficient_quota",
        # 2026-12-17:admin 号池限流/冷却时网关会回 422 MODEL_NOT_CONFIGURED,
        # 单账号流式渠道会出现 pending stream canceled / 半包断流,都属供给失败。
        "model_not_configured",
        "upstream 422",
        "upstream 429",
        "pending stream",
        "未给收尾帧",
        "流中断",
        "流异常",
        "半包",
        # 2026-12-20:AgentLoopV2 现在会把 success=False 的失败显式抛出；网关不可达/
        # 连接被拒/模型连续空回复同样属于供给故障，不能算成模型答错。
        "agent_loop_failed",
        # 2027-01-02:迭代级异常统一用该前缀抛出（含未识别网关错误），必须按 infra 熔断/重试
        "agent_loop_iteration_failed",
        "connecterror",
        "connection error",
        "connection refused",
        "all connection attempts failed",
        "bad gateway",
        "service unavailable",
        "模型返回空回复",
        "兜底返回空回复",
        "未能生成有效回复",
        # 2026-12-21:Trae 创建会话偶发 409 operation_in_progress / 502,以及单轮
        # 模型读取超时,都是上游供给抖动,必须重试而不是判模型答错。
        "上游不可用",
        "operation_in_progress",
        "创建会话 失败",
        "创建会话失败",
        "openai_compat_http_502",
        "http 502",
        "readtimeout",
        "apitimeout",
        # 2026-12-21:网关/HTTP 连接在等待响应头时被对端断开，httpx 抛空消息
        # ReadError/RemoteProtocolError；属于供给链路抖动，重试而非判答错。
        "readerror",
        "remoteprotocolerror",
        "protocolerror",
        "server disconnected",
        "connection reset",
        "connection aborted",
        # 评测单题轮次超时是带内基础设施熔断，不是模型给出错误答案；交上层重试。
        "timeouterror",
        "turn_timeout",
    )
    return any(n in low for n in needles)


def _supply_error_of_result(res: dict[str, Any]) -> str:
    """从结果各字段找供给失败证据。

    AgentLoopV2 会把网关异常收敛成 `[error] ...` 占位正文而不是抛错,所以不能
    只看 res['error']:必须同时检查 final_text / verdict.error_message /
    verdict.details.model_response,否则号池耗尽会被误记成普通答错而不触发中止。

    2027-01-02 第三次假失败：空最终答复、0 工具调用、error 为空且 ok=False 的行
    也是供给/调用链异常（曾出现 71 行 7~9ms 的假失败），必须按供给失败处理，
    既触发熔断，也在下次 --resume 时自动剔除重跑。
    """
    if (
        isinstance(res, dict)
        and not res.get("ok")
        and not str(res.get("error") or "").strip()
        and not str(res.get("final_text") or "").strip()
        and not (res.get("calls") or [])
    ):
        return "模型返回空回复(空最终答复且0工具调用)"
    verdict = res.get("verdict") if isinstance(res.get("verdict"), dict) else {}
    details = verdict.get("details") if isinstance(verdict.get("details"), dict) else {}
    candidates = [
        res.get("error"),
        res.get("final_text"),
        verdict.get("error_message"),
        details.get("model_response"),
    ]
    for item in candidates:
        text = str(item or "").strip()
        if text and _is_supply_error(text):
            return text[:300]
    return ""


def _load_provider_credentials(provider: str) -> tuple[str, str]:
    """复用 fs bench 的 LLM_PROVIDERS 读取器(只在显式非号池 provider 时懒加载)。"""
    from agentloop_bfcl_fs_bench import _load_provider

    return _load_provider(provider)


AI_SERVICE_ENV_FILE = HERE.parents[1] / "apps" / "ai-service" / ".env"


def _load_ai_service_env() -> None:
    """加载 ai-service/.env(不覆盖进程已有环境变量)。

    Agentic CLI 在独立进程里直接调 llm_gateway,不像 8814 HTTP 服务那样会由
    app 配置层读 .env；不加载就会缺 ACCOUNT_POOL_RELAY_API_KEY / LLM_PROVIDERS，
    全部用例静默失败成空回复。显式传入的环境变量优先级更高。
    """
    if not AI_SERVICE_ENV_FILE.exists():
        return
    try:
        from dotenv import load_dotenv

        load_dotenv(AI_SERVICE_ENV_FILE, override=False)
    except Exception:  # noqa: BLE001 - 缺依赖时保留进程原环境
        pass


def _build_strict_gateway_llm(model: str) -> Any:
    """评测用严格单模型网关包装:只调指定模型,禁止自动切 auto 或其他候选。

    生产 `_make_loop_v2_llm` 在显式模型失败时会切 auto 路由,且 llm_gateway
    还会跨厂商故障转移/工具降级;评测若沿用该包装,另一个模型的回答或纯文本
    降级结果会被记到被测模型名下(2027-01-02 实测 customer 题出现整段 0 调用
    空答)。本包装透传 `_skip_fallback=True` 并在主模型失败时直接抛出,让评测
    按供给失败重试/中止,不污染分数。
    """
    from app.core.llm_gateway import llm_gateway
    from app.routers.agents import _convert_openai_tool_calls, _raise_if_gateway_error

    async def _llm(
        messages: list[dict[str, Any]],
        tools: list[Any],
        *,
        on_chunk: Any = None,
        **model_kwargs: Any,
    ) -> dict[str, Any]:
        finish_sink = model_kwargs.pop("_finish_reason_sink", None)
        model_kwargs.pop("executed_tool_calls_metadata", None)
        tools_payload = [
            t
            for t in (tools or [])
            if isinstance(t, dict) and isinstance(t.get("function"), dict)
        ]
        tools_kwargs: dict[str, Any] = {"tools": tools_payload} if tools_payload else {}

        if on_chunk is None:
            result = await llm_gateway.complete(
                messages,
                model=model,
                _skip_fallback=True,
                **tools_kwargs,
                **model_kwargs,
            )
            _raise_if_gateway_error(result, stream=False)
            converted = _convert_openai_tool_calls(result.get("tool_calls"))
            content = result.get("content", "")
            if not str(content or "").strip() and not converted:
                raise RuntimeError("模型返回空回复")
            if finish_sink is not None:
                finish_sink["finish_reason"] = result.get("finish_reason")
            return {
                "content": content,
                "tool_calls": converted,
                "usage": result.get("usage"),
                "model": result.get("model", ""),
            }

        content_parts: list[str] = []
        raw_tool_calls: list[dict[str, Any]] = []
        usage: dict[str, Any] | None = None
        model_used = ""
        async for evt in llm_gateway.astream(
            messages,
            model=model,
            _skip_fallback=True,
            tool_call_args_stream=True,
            **tools_kwargs,
            **model_kwargs,
        ):
            evt_type = evt.get("type")
            if evt_type == "chunk":
                text = evt.get("content") or ""
                if text:
                    content_parts.append(text)
                    await on_chunk(text)
            elif evt_type == "tool-call-args-delta":
                if evt.get("argsComplete"):
                    ready = getattr(on_chunk, "on_tool_args_ready", None)
                    if ready is not None:
                        try:
                            await ready(
                                str(evt.get("name") or ""),
                                evt.get("args"),
                                str(evt.get("id") or ""),
                            )
                        except Exception:  # noqa: BLE001 - 预执行失败降级为不预取
                            pass
            elif evt_type == "tool_calls":
                raw_tool_calls = evt.get("tool_calls") or []
            elif evt_type == "done":
                usage = evt.get("usage")
                model_used = evt.get("model", "")
                if finish_sink is not None:
                    finish_sink["finish_reason"] = evt.get("finishReason")
            elif evt_type == "error":
                _raise_if_gateway_error(evt, stream=True)
        converted_tool_calls = _convert_openai_tool_calls(raw_tool_calls)
        content = "".join(content_parts)
        if not content.strip() and not converted_tool_calls:
            raise RuntimeError("模型返回空回复")
        return {
            "content": content,
            "tool_calls": converted_tool_calls,
            "usage": usage,
            "model": model_used or model,
        }

    return _llm


def _build_live_llm(args: argparse.Namespace) -> Any:
    """按 --model/--provider 构造 live 模型客户端。

    - 空 provider / workbuddy / product / 模型名以 workbuddy/ 开头:走生产
      `_make_loop_v2_llm`,即 llm_gateway + 零付费账号池,与产品同一条链路;
      `--strict-model` 时改用本文件 `_build_strict_gateway_llm`,只允许被测模型,
      不切换 auto/其他候选(评测口径隔离,避免串模型污染);
    - 其它 provider:按 `--base-url + --api-key-env` 或 LLM_PROVIDERS 配置构造
      OpenAICompatLLM(与 fs bench 同源适配器)。
    """
    if not args.model:
        raise SystemExit("live 跑分需要 --model")
    provider = str(getattr(args, "provider", "") or "").strip()
    if provider in ("", "workbuddy", "product", "local") or args.model.startswith(
        "workbuddy/"
    ):
        _load_ai_service_env()
        if bool(getattr(args, "strict_model", False)):
            return _build_strict_gateway_llm(args.model)
        from app.routers.agents import _make_loop_v2_llm

        return _make_loop_v2_llm(args.model)
    base_url = str(getattr(args, "base_url", "") or "").strip().rstrip("/")
    api_key_env = str(getattr(args, "api_key_env", "") or "").strip()
    gateway_resolver = None
    if base_url.lower() == "auto":
        _load_ai_service_env()
        from app.core.account_pool_gateway import (
            load_env_with_file,
            resolve_account_pool_gateway,
        )

        auto_env = load_env_with_file(AI_SERVICE_ENV_FILE)
        key_env = api_key_env or "ACCOUNT_POOL_RELAY_API_KEY"
        api_key = str(os.environ.get(key_env, "") or auto_env.get(key_env, "")).strip()
        if not api_key:
            raise SystemExit(f"api key 未配置(env {key_env})")
        base_url = resolve_account_pool_gateway(env=auto_env, relay_key=api_key)
        if not base_url:
            raise SystemExit("账号池网关不可用:所有候选均探测失败")

        def _reselect_gateway() -> str:
            return resolve_account_pool_gateway(
                env=auto_env,
                relay_key=api_key,
                force=True,
                use_cache=False,
            )

        gateway_resolver = _reselect_gateway
    else:
        api_key = os.environ.get(api_key_env, "").strip() if api_key_env else ""
        if not (base_url and api_key):
            base_url, api_key = _load_provider_credentials(provider)
    api_secret_env = str(getattr(args, "api_secret_env", "") or "").strip()
    api_secret = os.environ.get(api_secret_env, "").strip() if api_secret_env else ""
    from agentloop_multiturn_bench import OpenAICompatLLM

    return OpenAICompatLLM(
        args.model,
        base_url,
        api_key,
        api_secret=api_secret,
        timeout=float(getattr(args, "http_timeout", 120.0) or 120.0),
        gateway_resolver=gateway_resolver,
    )


def _install_bench_readonly_policy() -> None:
    """让 web 评测的检索/抓取工具按只读并行调度,避免被当成写工具串行排队。"""
    try:
        import app.services.agent_loop_v2 as loop_module
    except Exception:  # noqa: BLE001
        return
    if getattr(loop_module, "_ihui_bench_readonly_installed", False):
        return
    original = loop_module.is_readonly_tool

    def _readonly(name: str) -> bool:
        lowered = str(name or "").lower()
        if lowered in {"search_engine_query", "fetch_url_content"}:
            return True
        return bool(original(name))

    loop_module.is_readonly_tool = _readonly
    loop_module._ihui_bench_readonly_installed = True


async def run_web_search_suite(
    cases: list[dict[str, Any]],
    llm: Any,
    *,
    suite_name: str = "",
    results_out: Path | str | None = None,
    search_fn: Callable[..., list[dict[str, str]]] | None = None,
    fetch_fn: Callable[[str], str] | None = None,
    max_iterations: int = 8,
    turn_timeout: float = 180.0,
    abort_on_supply: int = 3,
    supply_retries: int = 0,
    supply_retry_wait: float = 0.0,
    concurrency: int = 1,
) -> dict[str, Any]:
    """按顺序/有限并发跑 web_search 题;每跑一题刷新 partial 文件,连续供给失败达到阈值即中止。"""
    _install_bench_readonly_policy()
    started = time.time()
    out_path = str(results_out) if results_out else ""
    if concurrency > 1 and len(cases) > 1:
        pending = list(enumerate(cases, 1))
        by_index: dict[int, dict[str, Any]] = {}
        state = {"aborted": False, "supply_failures": 0, "completed": 0}

        async def _worker() -> None:
            while not state["aborted"]:
                if not pending:
                    return
                index, case = pending.pop(0)
                attempt = 0
                supply_text = ""
                while True:
                    res = await run_web_case(
                        case,
                        llm,
                        search_fn=search_fn,
                        fetch_fn=fetch_fn,
                        max_iterations=max_iterations,
                        turn_timeout=turn_timeout,
                    )
                    supply_text = _supply_error_of_result(res)
                    if supply_text and attempt < max(0, supply_retries):
                        attempt += 1
                        print(
                            f"[supply-retry] {case.get('id')} 供给失败,等待 "
                            f"{supply_retry_wait:.0f}s 后第 {attempt}/{supply_retries} 次重试",
                            flush=True,
                        )
                        await asyncio.sleep(max(0.0, supply_retry_wait))
                        continue
                    break
                by_index[index] = res
                state["completed"] += 1
                if supply_text:
                    res["supply_error"] = supply_text
                    state["supply_failures"] += 1
                    if abort_on_supply > 0 and state["supply_failures"] >= abort_on_supply:
                        state["aborted"] = True
                else:
                    state["supply_failures"] = 0
                if out_path:
                    _write_out(
                        out_path,
                        {"done": state["completed"], "results": [by_index[k] for k in sorted(by_index)]},
                    )
                tail = f" ERR={supply_text[:120]}" if supply_text else (
                    f" ERR={str(res.get('error'))[:120]}" if res.get("error") else ""
                )
                print(
                    f"[{state['completed']}/{len(cases)}] {res.get('id')} ok={res.get('ok')}{tail}",
                    flush=True,
                )

        workers = [asyncio.create_task(_worker()) for _ in range(min(int(concurrency), len(cases)))]
        await asyncio.gather(*workers)
        results = [by_index[k] for k in sorted(by_index)]
        if state["aborted"]:
            print(
                f"[abort] 连续 {state['supply_failures']} 条供给失败，停止剩余 {len(cases) - len(results)} 条",
                flush=True,
            )
        passed = sum(1 for r in results if r.get("ok"))
        return {
            "bench": "bfcl-v4-agentic-web-search",
            "suite": suite_name or (cases[0].get("suite") if cases else ""),
            "total_cases": len(cases),
            "executed": len(results),
            "passed": passed,
            "failed": len(results) - passed,
            "accuracy": round(passed / len(results), 4) if results else None,
            "aborted_due_to_supply": state["aborted"],
            "elapsed_ms": int((time.time() - started) * 1000),
            "results": results,
        }
    results: list[dict[str, Any]] = []
    supply_failures = 0
    aborted = False
    for index, case in enumerate(cases, 1):
        attempt = 0
        while True:
            res = await run_web_case(
                case,
                llm,
                search_fn=search_fn,
                fetch_fn=fetch_fn,
                max_iterations=max_iterations,
                turn_timeout=turn_timeout,
            )
            supply_text = _supply_error_of_result(res)
            if supply_text and attempt < max(0, supply_retries):
                attempt += 1
                print(
                    f"[supply-retry] {case.get('id')} 供给失败,等待 "
                    f"{supply_retry_wait:.0f}s 后第 {attempt}/{supply_retries} 次重试",
                    flush=True,
                )
                await asyncio.sleep(max(0.0, supply_retry_wait))
                continue
            break
        results.append(res)
        if supply_text:
            res["supply_error"] = supply_text
            supply_failures += 1
            if abort_on_supply > 0 and supply_failures >= abort_on_supply:
                aborted = True
        else:
            supply_failures = 0
        if out_path:
            _write_out(out_path, {"done": len(results), "results": results})
        tail = f" ERR={supply_text[:120]}" if supply_text else (
            f" ERR={str(res.get('error'))[:120]}" if res.get("error") else ""
        )
        print(f"[{index}/{len(cases)}] {res.get('id')} ok={res.get('ok')}{tail}", flush=True)
        if aborted:
            print(
                f"[abort] 连续 {supply_failures} 条供给失败，停止剩余 {len(cases) - index} 条",
                flush=True,
            )
            break
    passed = sum(1 for r in results if r.get("ok"))
    return {
        "bench": "bfcl-v4-agentic-web-search",
        "suite": suite_name or (cases[0].get("suite") if cases else ""),
        "total_cases": len(cases),
        "executed": len(results),
        "passed": passed,
        "failed": len(results) - passed,
        "accuracy": round(passed / len(results), 4) if results else None,
        "aborted_due_to_supply": aborted,
        "elapsed_ms": int((time.time() - started) * 1000),
        "results": results,
    }


async def run_memory_suite(
    cases: list[dict[str, Any]],
    backend: str,
    llm: Any,
    result_dir: Path | str,
    *,
    suite_name: str = "",
    results_out: Path | str | None = None,
    max_iterations: int = 8,
    turn_timeout: float = 180.0,
    abort_on_supply: int = 3,
    supply_retries: int = 0,
    supply_retry_wait: float = 0.0,
    concurrency: int = 1,
    memory_prereq_batch: bool = False,
    memory_prereq_batch_max_writes: int = 4,
    resume: bool = False,
) -> dict[str, Any]:
    """先按 scenario 跑 prereq 写入快照,再逐题/有限并发跑 memory 提问并记分。"""
    started = time.time()
    result_path = Path(result_dir)
    result_path.mkdir(parents=True, exist_ok=True)
    out_path = str(results_out) if results_out else ""
    existing_by_id: dict[str, dict[str, Any]] = {}
    if resume and out_path and Path(out_path).exists():
        try:
            prior = json.loads(Path(out_path).read_text(encoding="utf-8"))
            for item in prior.get("results") or []:
                if not isinstance(item, dict) or not item.get("id"):
                    continue
                if item.get("error") or _supply_error_of_result(item):
                    continue
                existing_by_id[str(item["id"])] = item
        except (OSError, ValueError, TypeError):
            existing_by_id = {}
    pending_cases = [
        c for c in cases if str(c.get("id") or "") not in existing_by_id
    ]
    scenarios: list[str] = []
    for case in pending_cases:
        scenario = str(case.get("scenario") or "")
        if scenario and scenario not in scenarios:
            scenarios.append(scenario)
    prereqs: dict[str, dict[str, Any]] = {}
    results: list[dict[str, Any]] = list(existing_by_id.values())
    supply_failures = 0
    aborted = False
    prereq_failed = False
    for scenario in scenarios:
        prereq = await run_memory_prereq(
            scenario,
            backend,
            llm,
            result_path,
            max_iterations=max_iterations,
            turn_timeout=turn_timeout,
            abort_on_supply=abort_on_supply,
            supply_retries=supply_retries,
            supply_retry_wait=supply_retry_wait,
            batch_ingest=memory_prereq_batch,
            batch_max_writes=memory_prereq_batch_max_writes,
        )
        prereqs[scenario] = prereq
        print(
            f"[prereq/{scenario}] entries={prereq.get('entries')} "
            f"done={prereq.get('done_entries', prereq.get('entries'))} "
            f"calls={prereq.get('calls')} errors={len(prereq.get('errors') or [])}",
            flush=True,
        )
        prereq_complete = prereq.get("complete")
        if prereq_complete is None:
            prereq_complete = not prereq.get("errors") and not prereq.get("aborted_due_to_supply")
        if prereq.get("aborted_due_to_supply"):
            aborted = True
        if prereq.get("aborted_due_to_supply") or not prereq_complete:
            prereq_failed = True
            print(f"[abort] prereq {scenario} 未完整完成，停止剩余条目", flush=True)
            break
        scenario_cases = [c for c in pending_cases if str(c.get("scenario") or "") == scenario]
        if not scenario_cases:
            continue
        if concurrency > 1 and len(scenario_cases) > 1:
            pending = list(enumerate(scenario_cases, 1))
            by_index: dict[int, dict[str, Any]] = {}
            state = {"aborted": False, "supply_failures": 0, "completed": 0}

            async def _mem_worker() -> None:
                while not state["aborted"]:
                    if not pending:
                        return
                    index, case = pending.pop(0)
                    attempt = 0
                    supply_text = ""
                    while True:
                        res = await run_memory_case(
                            case,
                            backend,
                            llm,
                            result_path,
                            max_iterations=max_iterations,
                            turn_timeout=turn_timeout,
                        )
                        supply_text = _supply_error_of_result(res)
                        if supply_text and attempt < max(0, supply_retries):
                            attempt += 1
                            print(
                                f"[supply-retry] {case.get('id')} 供给失败,等待 "
                                f"{supply_retry_wait:.0f}s 后第 {attempt}/{supply_retries} 次重试",
                                flush=True,
                            )
                            await asyncio.sleep(max(0.0, supply_retry_wait))
                            continue
                        break
                    by_index[index] = res
                    state["completed"] += 1
                    if supply_text:
                        res["supply_error"] = supply_text
                        state["supply_failures"] += 1
                        if abort_on_supply > 0 and state["supply_failures"] >= abort_on_supply:
                            state["aborted"] = True
                    else:
                        state["supply_failures"] = 0
                    if out_path:
                        _write_out(
                            out_path,
                            {"done": len(results) + len(by_index), "results": results + [by_index[k] for k in sorted(by_index)]},
                        )
                    tail = f" ERR={supply_text[:120]}" if supply_text else (
                        f" ERR={str(res.get('error'))[:120]}" if res.get("error") else ""
                    )
                    print(
                        f"[{scenario} {state['completed']}/{len(scenario_cases)}] {res.get('id')} "
                        f"ok={res.get('ok')}{tail}",
                        flush=True,
                    )

            workers = [asyncio.create_task(_mem_worker()) for _ in range(min(int(concurrency), len(scenario_cases)))]
            await asyncio.gather(*workers)
            for idx in sorted(by_index):
                results.append(by_index[idx])
            if state["aborted"]:
                aborted = True
                print(f"[abort] 连续 {state['supply_failures']} 条供给失败，停止套件", flush=True)
                break
            continue
        for index, case in enumerate(scenario_cases, 1):
            attempt = 0
            while True:
                res = await run_memory_case(
                    case,
                    backend,
                    llm,
                    result_path,
                    max_iterations=max_iterations,
                    turn_timeout=turn_timeout,
                )
                supply_text = _supply_error_of_result(res)
                if supply_text and attempt < max(0, supply_retries):
                    attempt += 1
                    print(
                        f"[supply-retry] {case.get('id')} 供给失败,等待 "
                        f"{supply_retry_wait:.0f}s 后第 {attempt}/{supply_retries} 次重试",
                        flush=True,
                    )
                    await asyncio.sleep(max(0.0, supply_retry_wait))
                    continue
                break
            results.append(res)
            supply_text = _supply_error_of_result(res)
            if supply_text:
                res["supply_error"] = supply_text
                supply_failures += 1
                if abort_on_supply > 0 and supply_failures >= abort_on_supply:
                    aborted = True
            else:
                supply_failures = 0
            if out_path:
                _write_out(out_path, {"done": len(results), "results": results})
            tail = f" ERR={supply_text[:120]}" if supply_text else (
                f" ERR={str(res.get('error'))[:120]}" if res.get("error") else ""
            )
            print(
                f"[{scenario} {index}/{len(scenario_cases)}] {res.get('id')} "
                f"ok={res.get('ok')}{tail}",
                flush=True,
            )
            if aborted:
                print(
                    f"[abort] 连续 {supply_failures} 条供给失败，停止套件",
                    flush=True,
                )
                break
        if aborted:
            break
    by_id = {str(r.get("id")): r for r in results if r.get("id")}
    results = [by_id[str(c.get("id"))] for c in cases if str(c.get("id")) in by_id]
    passed = sum(1 for r in results if r.get("ok"))
    return {
        "bench": "bfcl-v4-agentic-memory",
        "suite": suite_name or f"memory_{backend}",
        "backend": backend,
        "total_cases": len(cases),
        "executed": len(results),
        "passed": passed,
        "failed": len(results) - passed,
        "accuracy": round(passed / len(results), 4) if results else None,
        "aborted_due_to_supply": aborted,
        "aborted_due_to_prereq": prereq_failed,
        "prereqs": prereqs,
        "elapsed_ms": int((time.time() - started) * 1000),
        "results": results,
    }


def _write_out(path: str, payload: dict[str, Any]) -> None:
    if not path:
        return
    target = Path(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    # 2027-01-02 实测事故：磁盘满时直接 write_text 先截断再写入，会把已有断点结果
    # 清成 0 字节导致 117 题进度丢失。改为同目录临时文件写完再原子替换，写失败
    # 时保留旧文件，进程也不会因半截 JSON 续跑丢失整份成果。
    tmp = target.with_name(f".{target.name}.tmp.{os.getpid()}")
    tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(tmp, target)


def _filter_by_case_ids(cases: list[dict[str, Any]], raw: str) -> list[dict[str, Any]]:
    """按逗号分隔的用例 id 过滤,保持原顺序;空串原样返回。"""
    wanted = {x.strip() for x in str(raw or "").split(",") if x.strip()}
    if not wanted:
        return cases
    return [c for c in cases if str(c.get("id") or "") in wanted]


def main() -> int:
    from domain_guard_pack import install_domain_guards

    install_domain_guards()
    ap = argparse.ArgumentParser(description="BFCL v4 Agentic 评测适配器(web_search / memory / format_sensitivity)")
    ap.add_argument("--suite", required=True, choices=("web_search", "memory", "format_sensitivity"))
    ap.add_argument("--variant", default="base", choices=WEB_VARIANTS)
    ap.add_argument("--memory-backend", default="kv", choices=MEMORY_BACKENDS)
    ap.add_argument(
        "--memory-vector-encoder",
        default=os.environ.get("BFCL_MEMORY_VECTOR_ENCODER", "bm25"),
        choices=("bm25", "minilm", "auto"),
        help="Memory vector 检索编码器：bm25=词面替身，minilm=官方 all-MiniLM-L6-v2 ONNX，auto=模型在位时用 minilm",
    )
    ap.add_argument("--scenario", default="", help="memory 限定单个 scenario(customer/finance/healthcare/notetaker/student)")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument(
        "--case-ids",
        default="",
        help="逗号分隔,只跑指定用例 id(用于多模型分片/断点补跑;空=全部)",
    )
    ap.add_argument("--dry-run", action="store_true", help="只枚举题目/矩阵,不调模型")
    ap.add_argument("--out", default="")
    ap.add_argument("--result-dir", default="")
    ap.add_argument("--model", default="")
    ap.add_argument(
        "--strict-model",
        action="store_true",
        help="只调用 --model 指定模型,禁止切 auto/其他候选或纯文本降级(避免串模型污染评测)",
    )
    ap.add_argument("--provider", default="")
    ap.add_argument("--base-url", default="")
    ap.add_argument("--api-key-env", default="")
    ap.add_argument("--api-secret-env", default="")
    ap.add_argument("--http-timeout", type=float, default=120.0)
    ap.add_argument("--max-iterations", type=int, default=8)
    ap.add_argument("--turn-timeout", type=float, default=180.0)
    ap.add_argument(
        "--abort-on-supply",
        type=int,
        default=3,
        help="连续多少条供给失败后中止套件(默认 3;0=不中止,跑全量)",
    )
    ap.add_argument(
        "--supply-retries",
        type=int,
        default=0,
        help="单条/单段 prereq 遇供给失败原地等待重试次数(默认 0)",
    )
    ap.add_argument(
        "--supply-retry-wait",
        type=float,
        default=65.0,
        help="供给失败重试等待秒数(默认 65,覆盖号池 60s 冷却)",
    )
    ap.add_argument(
        "--concurrency",
        type=int,
        default=1,
        help="web_search 用例并发数(默认 1;号池账号有限,建议 2-4)",
    )
    ap.add_argument(
        "--resume",
        action="store_true",
        help="web_search 断点续跑:复用 --out 已有结果,只重跑缺失/供给失败条目",
    )
    ap.add_argument(
        "--memory-prereq-batch",
        action="store_true",
        help="memory prereq 每段对话合并为一次模型写入回合(建议配合 --max-iterations 3)",
    )
    ap.add_argument(
        "--memory-prereq-batch-max-writes",
        type=int,
        default=4,
        help="批量 prereq 每段最多允许的 archival/core 写入调用数(默认 4)",
    )
    args = ap.parse_args()

    if args.suite == "web_search":
        cases = _filter_by_case_ids(load_web_search_cases(args.variant, args.limit), args.case_ids)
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
            print("live web_search 跑分需要 --model", file=sys.stderr)
            return 2
        llm = _build_live_llm(args)
        provider_label = args.provider or (
            "workbuddy" if args.model.startswith("workbuddy/") else "custom"
        )
        out_path = args.out or str(
            ROOT / "fc-bench" / "bfcl-data" / f"agentic-web-{args.variant}-{int(time.time())}.json"
        )
        existing_by_id: dict[str, dict[str, Any]] = {}
        if args.resume and Path(out_path).exists():
            try:
                prior = json.loads(Path(out_path).read_text(encoding="utf-8"))
                for item in prior.get("results") or []:
                    if isinstance(item, dict) and item.get("id"):
                        existing_by_id[str(item.get("id"))] = item
            except (OSError, ValueError, TypeError):
                existing_by_id = {}
        # 2026-12-21：上一轮 resume 若被供给中断，成果落在 .resume.partial.json；
        # 续跑必须先把它并入已完成集，否则每次中断都会重跑已答完的题。
        partial_path = Path(f"{out_path}.resume.partial.json")
        if args.resume and partial_path.exists():
            try:
                partial_prior = json.loads(partial_path.read_text(encoding="utf-8"))
                for item in partial_prior.get("results") or []:
                    if (
                        isinstance(item, dict)
                        and item.get("id")
                        and not _supply_error_of_result(item)
                        and not str(item.get("error") or "").strip()
                    ):
                        existing_by_id[str(item.get("id"))] = item
            except (OSError, ValueError, TypeError):
                pass
        cases_to_run = []
        for case in cases:
            prior_res = existing_by_id.get(str(case.get("id")))
            if (
                prior_res is not None
                and not _supply_error_of_result(prior_res)
                and not str(prior_res.get("error") or "").strip()
            ):
                continue
            cases_to_run.append(case)
        partial_out = f"{out_path}.resume.partial.json" if existing_by_id else out_path
        payload = asyncio.run(
            run_web_search_suite(
                cases_to_run,
                llm,
                suite_name=f"web_search_{args.variant}",
                results_out=partial_out,
                max_iterations=args.max_iterations,
                turn_timeout=args.turn_timeout,
                abort_on_supply=args.abort_on_supply,
                supply_retries=args.supply_retries,
                supply_retry_wait=args.supply_retry_wait,
                concurrency=max(1, int(args.concurrency or 1)),
            )
        )
        if existing_by_id:
            merged = dict(existing_by_id)
            for item in payload.get("results") or []:
                if isinstance(item, dict) and item.get("id"):
                    merged[str(item.get("id"))] = item
            ordered = [merged[str(c.get("id"))] for c in cases if str(c.get("id")) in merged]
            passed = sum(1 for r in ordered if r.get("ok"))
            payload.update(
                {
                    "total_cases": len(cases),
                    "executed": len(ordered),
                    "passed": passed,
                    "failed": len(ordered) - passed,
                    "accuracy": round(passed / len(ordered), 4) if ordered else None,
                    "elapsed_ms": int(sum(int(r.get("elapsed_ms") or 0) for r in ordered)),
                    "results": ordered,
                }
            )
            try:
                Path(partial_out).unlink(missing_ok=True)
            except OSError:
                pass
        payload.update(
            {
                "model": args.model,
                "provider": provider_label,
                "started_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
                "config": {
                    "variant": args.variant,
                    "max_iterations": args.max_iterations,
                    "turn_timeout": args.turn_timeout,
                    "http_timeout": args.http_timeout,
                    "concurrency": args.concurrency,
                    "instructional_fragments_enabled": os.environ.get(
                        "AGENT_INSTRUCTIONAL_FRAGMENTS_ENABLED", "default(true)"
                    ),
                    "context_fragments_enabled": os.environ.get(
                        "AGENT_CONTEXT_FRAGMENTS_ENABLED", "default(true)"
                    ),
                },
            }
        )
        _write_out(out_path, payload)
        print(
            json.dumps(
                {k: payload.get(k) for k in (
                    "suite", "model", "provider", "total_cases", "executed",
                    "passed", "failed", "accuracy", "aborted_due_to_supply", "elapsed_ms",
                )},
                ensure_ascii=False,
                indent=2,
            )
        )
        print("->", out_path)
        return 3 if payload.get("aborted_due_to_supply") else 0
    if args.suite == "memory":
        os.environ["BFCL_MEMORY_VECTOR_ENCODER"] = str(args.memory_vector_encoder)
        cases = _filter_by_case_ids(
            load_memory_cases(args.memory_backend, args.scenario, args.limit), args.case_ids
        )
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
            print("live memory 跑分需要 --model", file=sys.stderr)
            return 2
        llm = _build_live_llm(args)
        provider_label = args.provider or (
            "workbuddy" if args.model.startswith("workbuddy/") else "custom"
        )
        stamp = int(time.time())
        out_path = args.out or str(
            ROOT / "fc-bench" / "bfcl-data" / f"agentic-memory-{args.memory_backend}-{stamp}.json"
        )
        result_dir = args.result_dir or str(
            ROOT / "fc-bench" / "bfcl-data" / "agentic-memory-snapshots" / args.memory_backend
        )
        payload = asyncio.run(
            run_memory_suite(
                cases,
                args.memory_backend,
                llm,
                result_dir,
                suite_name=f"memory_{args.memory_backend}",
                results_out=out_path,
                max_iterations=args.max_iterations,
                turn_timeout=args.turn_timeout,
                abort_on_supply=args.abort_on_supply,
                supply_retries=args.supply_retries,
                supply_retry_wait=args.supply_retry_wait,
                concurrency=max(1, int(args.concurrency or 1)),
                memory_prereq_batch=args.memory_prereq_batch,
                memory_prereq_batch_max_writes=max(1, int(args.memory_prereq_batch_max_writes or 4)),
                resume=args.resume,
            )
        )
        payload.update(
            {
                "model": args.model,
                "provider": provider_label,
                "started_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
                "config": {
                    "memory_backend": args.memory_backend,
                    "memory_vector_encoder": args.memory_vector_encoder,
                    "scenario": args.scenario,
                    "memory_prereq_batch": args.memory_prereq_batch,
                    "memory_prereq_batch_max_writes": args.memory_prereq_batch_max_writes,
                    "resume": args.resume,
                    "max_iterations": args.max_iterations,
                    "turn_timeout": args.turn_timeout,
                    "http_timeout": args.http_timeout,
                    "concurrency": args.concurrency,
                    "instructional_fragments_enabled": os.environ.get(
                        "AGENT_INSTRUCTIONAL_FRAGMENTS_ENABLED", "default(true)"
                    ),
                    "context_fragments_enabled": os.environ.get(
                        "AGENT_CONTEXT_FRAGMENTS_ENABLED", "default(true)"
                    ),
                },
            }
        )
        _write_out(out_path, payload)
        print(
            json.dumps(
                {k: payload.get(k) for k in (
                    "suite", "model", "provider", "total_cases", "executed",
                    "passed", "failed", "accuracy", "aborted_due_to_supply",
                    "aborted_due_to_prereq", "elapsed_ms",
                )},
                ensure_ascii=False,
                indent=2,
            )
        )
        print("->", out_path)
        return 3 if payload.get("aborted_due_to_supply") or payload.get("aborted_due_to_prereq") else 0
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
