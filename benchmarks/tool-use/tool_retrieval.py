#!/usr/bin/env python3
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""用 100 条金标反查工具检索：BM25 能否在 156 枚工具里把正确工具捞进 Top-5。"""

from __future__ import annotations

import argparse
import json
import math
import re
from collections import Counter
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[2]
TOKEN_RE = re.compile(r"[a-z0-9_]+|[\u4e00-\u9fff]+")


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


def load_tools():
    import sys

    sys.path.insert(0, str(REPO_ROOT / "apps" / "ai-service"))
    from app.services.mcp_server import mcp_server

    return {tool.name: tool for tool in mcp_server.list_tools()}


def _contains(text: str, variant: str) -> bool:
    if variant.isascii():
        return re.search(rf"(?<![a-z0-9_]){re.escape(variant)}(?![a-z0-9_])", text) is not None
    return variant in text


def expand_terms(text: str, lexicon: list[dict[str, Any]] | None = None) -> str:
    parts = [text or ""]
    lower = (text or "").lower()
    for entry in lexicon or []:
        variants = [*(entry.get("zh") or []), *(entry.get("en") or [])]
        if any(_contains(lower, str(v).lower()) for v in variants):
            parts.extend(entry.get("zh") or [])
            parts.extend(entry.get("en") or [])
    return " ".join(dict.fromkeys(parts))


def document(tool, aliases: list[str] | None = None, lexicon: list[dict[str, Any]] | None = None) -> list[str]:
    schema = tool.input_schema or {}
    props = schema.get("properties") or {}
    tokens: list[str] = []
    tokens.extend(tokenize(tool.name) * 3)
    tokens.extend(tokenize(expand_terms(tool.description, lexicon)))
    for name, value in props.items():
        tokens.extend(tokenize(name) * 2)
        if isinstance(value, dict):
            tokens.extend(tokenize(expand_terms(value.get("description") or "", lexicon)))
    tokens.extend(tokenize(" ".join(aliases or [])) * 2)
    return tokens


class BM25:
    def __init__(self, docs: dict[str, list[str]], k1: float = 1.5, b: float = 0.75):
        self.docs = docs
        self.k1 = k1
        self.b = b
        self.avgdl = sum(len(doc) for doc in docs.values()) / max(1, len(docs))
        self.tf = {name: Counter(doc) for name, doc in docs.items()}
        self.df = Counter()
        for doc in docs.values():
            self.df.update(set(doc))
        self.n = len(docs)

    def idf(self, term: str) -> float:
        df = self.df.get(term, 0)
        return math.log(1 + (self.n - df + 0.5) / (df + 0.5))

    def score(self, query: str, name: str) -> float:
        q = Counter(tokenize(query))
        tf = self.tf[name]
        dl = len(self.docs[name])
        total = 0.0
        for term, qf in q.items():
            f = tf.get(term, 0)
            if not f:
                continue
            total += self.idf(term) * (f * (self.k1 + 1)) / (f + self.k1 * (1 - self.b + self.b * dl / self.avgdl)) * qf
        return total

    def rank(self, query: str) -> list[tuple[str, float]]:
        return sorted(((name, self.score(query, name)) for name in self.docs), key=lambda item: (-item[1], item[0]))


def load_cases(path: Path) -> list[dict[str, Any]]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def expand_query(text: str, synonyms: list[dict[str, Any]] | None = None) -> str:
    parts = [text]
    lower = (text or "").lower()
    for entry in synonyms or []:
        variants = entry.get("variants") or []
        if any(_contains(lower, str(v).lower()) for v in variants):
            parts.append(entry["canonical"])
            parts.extend(variants)
    return " ".join(dict.fromkeys(parts))


QUERY_READ = ["看看", "查看", "查一下", "查", "列", "哪些", "读取", "打开", "状态", "进度", "记录", "清单", "有什么", "有没有", "多少", "谁", "哪", "找", "搜索", "解释", "分析", "看懂"]
QUERY_WRITE = ["创建", "新建", "生成", "发起", "添加", "修改", "改成", "更新", "替换", "删除", "删掉", "移除", "驳回", "审批", "批准", "发送", "发给", "提醒", "催缴", "录入", "登记", "提交", "补", "写", "算", "计算", "测算"]
QUERY_EXEC = ["运行", "执行", "跑", "后台", "编译", "建索引", "开一个终端"]
TOOL_READ = ("list", "get", "read", "search", "query", "check", "status", "view", "show", "find", "review", "inspect", "analyze")
TOOL_WRITE = ("create", "add", "update", "edit", "delete", "remove", "send", "approve", "reject", "remind", "pay", "submit", "write", "set", "apply", "generate")
TOOL_EXEC = ("run", "execute", "terminal", "background", "rebuild", "index", "command")

DOMAIN_HINTS = {
    "education": ["学员", "学费", "欠费", "班级", "家长", "退款", "缴费", "年级", "课程", "催缴", "退费"],
    "finance_hr": ["工资", "薪资", "报销", "发票", "社保", "个税", "考勤", "假期", "入职", "账", "奖金", "公积金", "扣除", "工资单", "打卡"],
    "code": ["代码", "仓库", "分支", "提交", "函数", "单测", "编译", "终端", "目录", "import", "模块", "符号", "诊断", "PR", "git", "脚本", "接口"],
    "web": ["网页", "网站", "页面", "标签页", "下拉", "浏览器", "抓取", "链接", "URL", "控制台", "请求"],
    "desktop": ["屏幕", "窗口", "鼠标", "键盘", "剪贴板", "桌面", "坐标", "滚动", "空格", "按键", "回车"],
    "media_meta": ["图片", "照片", "语音", "音频", "视频", "文档", "表格", "报告", "图表", "PDF", "Word", "助手", "智能体", "任务", "待办", "会话", "交付", "截图"],
}
ACTION_HINTS = {
    "滚动": "scroll", "翻页": "scroll", "滚轮": "scroll",
    "输入": "type", "填写": "type", "敲": "press", "空格": "key", "回车": "enter", "按键": "key",
    "点击": "click", "右键": "click",
    "截图": "screenshot", "截屏": "screenshot", "拍下来": "screenshot",
    "导航": "navigate", "打开网页": "navigate",
    "标签页": "tab", "切换": "switch",
    "下拉": "select", "选择": "select",
    "等待": "wait", "出现": "wait",
    "控制台": "console", "报错": "console",
    "网络请求": "network", "请求": "network",
    "剪贴板": "clipboard", "窗口": "window", "坐标": "mouse",
    "后台": "background", "索引": "index", "编译": "rebuild", "终端": "terminal",
    "单测": "test", "测试": "test",
    "PR": "review", "合并请求": "review",
    "发票": "reimbursement", "报销": "reimbursement",
    "工资": "payroll", "考勤": "attendance", "退款": "refund", "欠费": "arrears",
    "任务": "todo", "待办": "todo", "助手": "agent", "智能体": "agent",
    "照片": "image", "图片": "image", "语音": "tts", "报告": "report", "图表": "chart",
}


def query_domains(text: str) -> set[str]:
    lower = (text or "").lower()
    return {domain for domain, words in DOMAIN_HINTS.items() if any(w.lower() in lower for w in words)}


def tool_domains(name: str) -> set[str]:
    if name.startswith("edu_"):
        return {"education"}
    if name.startswith(("finance_", "hr_", "ai_")):
        return {"finance_hr"}
    if name.startswith("browser_") or name in ("crawl_site", "fetch_readable", "map_site", "screenshot_url", "web_search"):
        return {"web"}
    if name.startswith("computer_"):
        return {"desktop"}
    if any(token in name for token in ("code", "file", "git", "terminal", "command", "patch", "test", "pr", "import", "symbol", "diagnostic", "rebuild", "index", "repo")):
        return {"code"}
    return {"media_meta"}


def query_intents(text: str) -> tuple[bool, bool, bool, set[str]]:
    lower = (text or "").lower()
    read = any(w.lower() in lower for w in QUERY_READ)
    write = any(w.lower() in lower for w in QUERY_WRITE)
    execute = any(w.lower() in lower for w in QUERY_EXEC)
    actions = {token for word, token in ACTION_HINTS.items() if word.lower() in lower}
    return read, write, execute, actions


def rerank_candidates(query: str, candidates: list[tuple[str, float]]) -> list[tuple[str, float]]:
    if not candidates:
        return candidates
    read, write, execute, actions = query_intents(query)
    domains = query_domains(query)
    low = (query or "").lower()
    scores = [score for _, score in candidates]
    lo, hi = min(scores), max(scores)
    span = max(hi - lo, 1e-9)
    reranked: list[tuple[str, float, float]] = []
    for index, (name, score) in enumerate(candidates):
        base = (score - lo) / span
        feature = 0.0
        tool_dom = tool_domains(name)
        if domains & tool_dom:
            feature += 0.25
        if read and any(token in name for token in TOOL_READ):
            feature += 0.30
        if write and any(token in name for token in TOOL_WRITE):
            feature += 0.30
        if execute and any(token in name for token in TOOL_EXEC):
            feature += 0.25
        if read and any(token in name for token in TOOL_WRITE):
            feature -= 0.40
        if write and any(token in name for token in TOOL_READ):
            feature -= 0.30
        if any(token in name for token in actions):
            feature += 0.25
        if ("我的" in low or "我这" in low) and "my" in name:
            feature += 0.25
        if any(part in low for part in name.split("_") if len(part) >= 4):
            feature += 0.20
        prior = 0.03 * (len(candidates) - index) / len(candidates)
        reranked.append((name, 0.50 * base + 0.50 * feature + prior, index))
    reranked.sort(key=lambda item: (-item[1], item[2]))
    return [(name, score) for name, score, _ in reranked]


def evaluate(
    cases: list[dict[str, Any]],
    tools: dict[str, Any],
    topk: int = 5,
    aliases: dict[str, list[str]] | None = None,
    synonyms: list[dict[str, Any]] | None = None,
    lexicon: list[dict[str, Any]] | None = None,
    lexicon_scope: str = "both",
    rerank: bool = False,
) -> dict[str, Any]:
    aliases = aliases or {}
    doc_lexicon = lexicon if lexicon_scope in ("docs", "both") else None
    query_lexicon = lexicon if lexicon_scope in ("query", "both") else None
    bm25 = BM25({name: document(tool, aliases.get(name), doc_lexicon) for name, tool in tools.items()})
    results = []
    for case in cases:
        accepted = {case["expected_tools"][0], *(case.get("alternatives") or [])}
        query = expand_terms(expand_query(case["user"], synonyms), query_lexicon)
        ranking = bm25.rank(query)
        if rerank:
            ranking = rerank_candidates(case["user"], ranking[:topk]) + ranking[topk:]
        rank = next((i + 1 for i, (name, _) in enumerate(ranking) if name in accepted), None)
        results.append(
            {
                "id": case["id"],
                "domain": case["domain"],
                "user": case["user"],
                "expected": case["expected_tools"][0],
                "rank": rank,
                "top5": [name for name, _ in ranking[:topk]],
            }
        )
    total = len(results)
    return {
        "cases": total,
        "recall@1": round(sum(1 for item in results if item["rank"] == 1) / total, 4),
        f"recall@{topk}": round(sum(1 for item in results if item["rank"] and item["rank"] <= topk) / total, 4),
        "mrr": round(sum(1 / item["rank"] for item in results if item["rank"]) / total, 4),
        "misses": [item for item in results if not item["rank"] or item["rank"] > topk],
    }


def render(report: dict[str, Any], topk: int = 5) -> str:
    title = "工具检索基线（BM25"
    title += " + 手工别名" if report.get("aliases") else ""
    title += " + 查询扩展" if report.get("synonyms") else ""
    title += " + 中英词典" if report.get("lexicon") else ""
    title += " + 规则重排" if report.get("rerank") else ""
    title += "；无 embedding、无模型）"
    lines = [
        title,
        "",
        f"- 用例：{report['cases']}",
        f"- Recall@1：{report['recall@1']:.1%}",
        f"- Recall@{topk}：{report[f'recall@{topk}']:.1%}",
        f"- MRR：{report['mrr']:.3f}",
        "",
        "Top-5 未命中：",
    ]
    for item in report["misses"]:
        lines.append(f"- {item['id']}「{item['user']}」期望 {item['expected']}，Top5={item['top5']}")
    if not report["misses"]:
        lines.append("- 无")
    return "\n".join(lines) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--cases", default="benchmarks/tool-use/cases/golden.jsonl")
    parser.add_argument("--aliases", default=None)
    parser.add_argument("--synonyms", default=None)
    parser.add_argument("--lexicon", default=None)
    parser.add_argument("--lexicon-scope", choices=["docs", "query", "both"], default="both")
    parser.add_argument("--rerank", action="store_true")
    parser.add_argument("--topk", type=int, default=5)
    parser.add_argument("--json-out", default="benchmarks/tool-use/reports/tool-retrieval-baseline.json")
    parser.add_argument("--md-out", default="benchmarks/tool-use/reports/tool-retrieval-baseline.md")
    args = parser.parse_args()

    cases = load_cases(REPO_ROOT / args.cases)
    tools = load_tools()
    aliases = json.loads((REPO_ROOT / args.aliases).read_text(encoding="utf-8")) if args.aliases else None
    synonyms = json.loads((REPO_ROOT / args.synonyms).read_text(encoding="utf-8")) if args.synonyms else None
    lexicon = json.loads((REPO_ROOT / args.lexicon).read_text(encoding="utf-8")) if args.lexicon else None
    report = evaluate(cases, tools, args.topk, aliases, synonyms, lexicon, args.lexicon_scope, args.rerank)
    if aliases:
        report["aliases"] = args.aliases
    if synonyms:
        report["synonyms"] = args.synonyms
    if lexicon:
        report["lexicon"] = args.lexicon
        report["lexicon_scope"] = args.lexicon_scope
    if args.rerank:
        report["rerank"] = True
    json_path = REPO_ROOT / args.json_out
    md_path = REPO_ROOT / args.md_out
    json_path.parent.mkdir(parents=True, exist_ok=True)
    json_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    md_path.write_text(render(report, args.topk), encoding="utf-8")
    print(render(report, args.topk))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
