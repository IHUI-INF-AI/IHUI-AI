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
    "answer in plain natural language containing the exact facts the user asked for. "
    "Never wrap the final answer in JSON or planning fields such as summary/next_action. "
    "Never call a tool that is not needed; never repeat a call that already succeeded."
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
    req = urllib.request.Request(
        "https://html.duckduckgo.com/html/",
        data=body,
        headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) IHUI-Eval/1.0"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=6) as resp:  # noqa: S310 - 固定公开检索端点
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


def _so360_mobile_search(keywords: str, max_results: int, region: str) -> list[dict[str, str]]:
    del region
    url = "https://m.so.com/s?" + urllib.parse.urlencode({"q": keywords})
    req = urllib.request.Request(url, headers={"User-Agent": _MOBILE_SEARCH_UA})
    with urllib.request.urlopen(req, timeout=12) as resp:  # noqa: S310 - 固定公开检索端点
        html_text = resp.read().decode("utf-8", errors="replace")
    return _parse_so360_mobile_html(html_text, max_results)


def _bing_rss_search(keywords: str, max_results: int, region: str) -> list[dict[str, str]]:
    """必应 RSS 端点:免 key/免解析脚本,国内直连可达;结果字段映射为 title/href/body。"""
    del region
    import xml.etree.ElementTree as ET

    url = "https://www.bing.com/search?" + urllib.parse.urlencode(
        {"q": keywords, "format": "rss", "count": str(max(1, min(int(max_results), 10)))}
    )
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
            ),
            "Accept-Language": "en-US,en;q=0.9",
        },
    )
    with urllib.request.urlopen(req, timeout=12) as resp:  # noqa: S310 - 固定公开检索端点
        xml_text = resp.read().decode("utf-8", errors="replace")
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


def _toutiao_search(keywords: str, max_results: int, region: str) -> list[dict[str, str]]:
    del region
    url = "https://so.toutiao.com/search?" + urllib.parse.urlencode({"keyword": keywords})
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": _MOBILE_SEARCH_UA,
            "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
            "Accept": "text/html,application/xhtml+xml",
        },
    )
    with urllib.request.urlopen(req, timeout=15) as resp:  # noqa: S310 - 公开检索页
        html_text = resp.read().decode("utf-8", errors="replace")
    results = _parse_toutiao_html(html_text, max_results)
    # 长英文问句在中文索引里容易只匹配首个词/翻译卡片:结果过少时退回前几个实词再搜
    if len(results) < 2:
        words = [w for w in re.findall(r"[A-Za-z0-9][A-Za-z0-9'-]+", keywords) if len(w) > 2]
        if len(words) > 4:
            short = " ".join(words[:4])
            if short.lower() != keywords.strip().lower():
                url2 = "https://so.toutiao.com/search?" + urllib.parse.urlencode({"keyword": short})
                req2 = urllib.request.Request(url2, headers=req.headers)
                try:
                    with urllib.request.urlopen(req2, timeout=15) as resp2:  # noqa: S310
                        extra = _parse_toutiao_html(
                            resp2.read().decode("utf-8", errors="replace"), max_results
                        )
                    seen = {r["href"] for r in results}
                    for item in extra:
                        if item["href"] not in seen:
                            results.append(item)
                            seen.add(item["href"])
                except Exception:  # noqa: BLE001
                    pass
    return results[: max(1, int(max_results))]


def default_web_search(keywords: str, max_results: int = 10, region: str = "wt-wt") -> list[dict[str, str]]:
    """零成本默认检索:DuckDuckGo HTML 优先;国内直连不可达时回退头条/必应/360。

    2026-12-17 实测:本机(长春)直连 DuckDuckGo/Google 必超时;必应 RSS 对英文多词
    查询只按首词匹配,360 移动连续请求后反爬。头条搜索国内直连 1~2s 返回真实结果、
    摘要和原文链(经 h5_url 解码),作为主回退;必应 RSS 与 360 移动留作后续兜底。
    可用 `IHUI_EVAL_WEB_SEARCH_BACKEND=duckduckgo|toutiao|bing_rss|so360_mobile` 强制单后端。
    """
    global _DDG_DOWN_UNTIL
    backend = (os.environ.get("IHUI_EVAL_WEB_SEARCH_BACKEND") or "auto").strip().lower()
    if backend in ("auto", "duckduckgo", "ddg"):
        if backend != "auto" or time.monotonic() >= _DDG_DOWN_UNTIL:
            try:
                return _ddg_html_search(keywords, max_results, region)
            except Exception:  # noqa: BLE001 - 境外端点不可达时回退国内可达后端
                if backend != "auto":
                    raise
                _DDG_DOWN_UNTIL = time.monotonic() + _DDG_DOWN_TTL_S
    if backend in ("auto", "toutiao", "tt"):
        try:
            results = _toutiao_search(keywords, max_results, region)
        except Exception:  # noqa: BLE001 - 单个回退后端失败不影响下一个
            if backend != "auto":
                raise
            results = []
        if results:
            return results
    if backend in ("auto", "bing_rss", "bing", "rss"):
        try:
            results = _bing_rss_search(keywords, max_results, region)
        except Exception:  # noqa: BLE001 - 单个回退后端失败不影响下一个
            if backend != "auto":
                raise
            results = []
        if results:
            return results
    if backend in ("auto", "so360_mobile", "so360", "360"):
        return _so360_mobile_search(keywords, max_results, region)
    return []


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
    from app.core.token_baseline import CHAIN_MAIN
    from app.services.agent_loop_v2 import AgentLoopV2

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
        llm_retry_max=1,
        tool_retry_max=0,
        # 2026-12-20:评测进程此前不带主体，工具账派发被 [b04] 以主体不是 UUID 拒绝。
        user_id=os.environ.get("FC_EVAL_USER_ID") or "00000000-0000-4000-8000-000000000001",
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
        # AgentLoopV2 把网关/模型异常收口成 success=False + error，而不是抛异常；
        # 旧实现只看 final_response，会把“主模型和 auto 兜底全部失败”记成空答复普通答错，
        # 既触发不了供给熔断，还会让全 0 报告冒充真实分数。
        if not bool(getattr(result, "success", True)):
            reason = str(getattr(result, "stop_reason", "") or "unknown").strip()
            detail = str(getattr(result, "error", "") or "").strip()
            raise RuntimeError(
                f"agent_loop_failed({reason}): {detail or '无有效回复'}"
            )
        # 2026-12-21:AgentLoopV2 在「已有成功工具回执后模型调用异常」时会收口成
        # success=True 的回执占位答复(末轮模型总结不可用)。评测侧必须识别迭代里的
        # 上游异常并按供给失败重试/中止,不能把占位回执当模型最终答案判错。
        _supply_err = _result_iteration_supply_error(result)
        if _supply_err:
            raise RuntimeError(_supply_err)
        calls.extend(_result_tool_calls(result))
        final_text = str(getattr(result, "final_response", "") or "")
    return {"final_text": final_text, "calls": calls}


def _result_iteration_supply_error(result: Any) -> str:
    """返回迭代记录里属于供给失败的上游异常文本,没有则返回空串。"""
    for iteration in getattr(result, "iterations", []) or []:
        error = str(getattr(iteration, "error", "") or "").strip()
        if not error:
            continue
        error_type = str(getattr(iteration, "error_type", "") or "").strip()
        if _is_supply_error(f"{error_type}: {error}"):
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
    abort_on_supply: int = 0,
    supply_retries: int = 0,
    supply_retry_wait: float = 0.0,
) -> dict[str, Any]:
    """先跑 prereq 对话(记忆写入阶段):每段对话结束后落盘快照。

    abort_on_supply>0 时,连续供给失败达到阈值就提前终止并在返回值里标
    aborted_due_to_supply=True,避免号池耗尽还继续空转 10 段 prereq。
    """
    api = LocalMemoryBackend(backend)
    snap = memory_snapshot_path(result_dir, scenario, backend)
    entries = load_memory_prereq(scenario)
    calls: list[dict[str, Any]] = []
    errors: list[str] = []
    supply_failures = 0
    aborted = False
    for idx, entry in enumerate(entries):
        attempt = 0
        while True:
            try:
                out = await run_agent_messages(
                    llm,
                    api.tools(),
                    entry.get("question") or [],
                    session_id=f"bfcl-mem-prereq-{backend}-{scenario}-{idx}",
                    max_iterations=max_iterations,
                    turn_timeout=turn_timeout,
                )
                if _is_supply_error(out.get("final_text") or ""):
                    raise RuntimeError(str(out.get("final_text") or "")[:300])
                calls.extend(out["calls"])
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
                if _is_supply_error(msg):
                    supply_failures += 1
                    if abort_on_supply > 0 and supply_failures >= abort_on_supply:
                        aborted = True
                else:
                    supply_failures = 0
                break
        api.save(snap)
        if aborted:
            break
    return {
        "scenario": scenario,
        "backend": backend,
        "entries": len(entries),
        "calls": len(calls),
        "errors": errors,
        "aborted_due_to_supply": aborted,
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
    """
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


def _build_live_llm(args: argparse.Namespace) -> Any:
    """按 --model/--provider 构造 live 模型客户端。

    - 空 provider / workbuddy / product / 模型名以 workbuddy/ 开头:走生产
      `_make_loop_v2_llm`,即 llm_gateway + 零付费账号池,与产品同一条链路;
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
) -> dict[str, Any]:
    """按顺序跑 web_search 题;每跑一题刷新 partial 文件,连续供给失败达到阈值即中止。"""
    started = time.time()
    results: list[dict[str, Any]] = []
    supply_failures = 0
    aborted = False
    out_path = str(results_out) if results_out else ""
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
) -> dict[str, Any]:
    """先按 scenario 跑 prereq 写入快照,再逐题跑 memory 提问并记分。"""
    started = time.time()
    result_path = Path(result_dir)
    result_path.mkdir(parents=True, exist_ok=True)
    scenarios: list[str] = []
    for case in cases:
        scenario = str(case.get("scenario") or "")
        if scenario and scenario not in scenarios:
            scenarios.append(scenario)
    prereqs: dict[str, dict[str, Any]] = {}
    results: list[dict[str, Any]] = []
    supply_failures = 0
    aborted = False
    out_path = str(results_out) if results_out else ""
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
        )
        prereqs[scenario] = prereq
        print(
            f"[prereq/{scenario}] entries={prereq.get('entries')} "
            f"calls={prereq.get('calls')} errors={len(prereq.get('errors') or [])}",
            flush=True,
        )
        if prereq.get("aborted_due_to_supply"):
            aborted = True
            print(f"[abort] prereq {scenario} 供给失败，停止剩余条目", flush=True)
            break
        scenario_cases = [c for c in cases if str(c.get("scenario") or "") == scenario]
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
        "prereqs": prereqs,
        "elapsed_ms": int((time.time() - started) * 1000),
        "results": results,
    }


def _write_out(path: str, payload: dict[str, Any]) -> None:
    if not path:
        return
    target = Path(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def _filter_by_case_ids(cases: list[dict[str, Any]], raw: str) -> list[dict[str, Any]]:
    """按逗号分隔的用例 id 过滤,保持原顺序;空串原样返回。"""
    wanted = {x.strip() for x in str(raw or "").split(",") if x.strip()}
    if not wanted:
        return cases
    return [c for c in cases if str(c.get("id") or "") in wanted]


def main() -> int:
    ap = argparse.ArgumentParser(description="BFCL v4 Agentic 评测适配器(web_search / memory / format_sensitivity)")
    ap.add_argument("--suite", required=True, choices=("web_search", "memory", "format_sensitivity"))
    ap.add_argument("--variant", default="base", choices=WEB_VARIANTS)
    ap.add_argument("--memory-backend", default="kv", choices=MEMORY_BACKENDS)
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
        payload = asyncio.run(
            run_web_search_suite(
                cases,
                llm,
                suite_name=f"web_search_{args.variant}",
                results_out=out_path,
                max_iterations=args.max_iterations,
                turn_timeout=args.turn_timeout,
                abort_on_supply=args.abort_on_supply,
                supply_retries=args.supply_retries,
                supply_retry_wait=args.supply_retry_wait,
            )
        )
        payload.update(
            {
                "model": args.model,
                "provider": provider_label,
                "started_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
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
            )
        )
        payload.update(
            {
                "model": args.model,
                "provider": provider_label,
                "started_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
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
