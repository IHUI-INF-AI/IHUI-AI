# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""对象词重排离线实验：在检索深排名上加对象匹配与同族降权，不改生产代码。

用法：
  .venv\\Scripts\\python.exe benchmarks/tool-use/rerank_object_eval.py \\
      --cases benchmarks/tool-use/cases/heldout.jsonl
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "apps" / "ai-service"))
os.environ.setdefault("TOOL_SEARCH_EMBEDDING", "off")

from app.services.tool_search import _load_json, build_index  # noqa: E402

GENERIC = {
    "list", "get", "search", "query", "status", "check", "read", "write", "create",
    "update", "delete", "add", "set", "run", "tool", "tools", "my", "by", "id",
    "info", "detail", "details", "ops", "op", "batch", "file", "files", "data",
}

# 通用语言现象，不针对单条用例：媒介词、时间词、进程词、文档格式词、表格结构词、协作词。
DOMAIN_WORDS: dict[str, tuple[str, ...]] = {
    "education": ("学员", "学费", "欠费", "班级", "家长", "退款", "缴费", "年级", "课程", "催缴", "退费", "教材", "课表"),
    "finance_hr": ("工资", "薪资", "报销", "发票", "社保", "个税", "考勤", "假期", "入职", "奖金", "公积金", "扣除", "工资单", "打卡", "五险一金", "实发", "到手", "工资条"),
    "code": ("代码", "仓库", "分支", "提交", "函数", "单测", "编译", "终端", "目录", "import", "模块", "符号", "诊断", "pr", "git", "脚本", "接口", "编辑器", "红线", "报错", "类型错误"),
    "web": ("网页", "网站", "页面", "标签页", "下拉", "浏览器", "抓取", "链接", "url", "控制台", "网络请求", "正文", "长文", "可读", "提取", "页面内容"),
    "desktop": ("屏幕", "窗口", "鼠标", "键盘", "剪贴板", "桌面", "坐标", "滚动", "空格", "按键", "回车", "光标", "右上角", "左下角", "移动"),
    "media_meta": ("图片", "照片", "语音", "音频", "视频", "文档", "表格", "报告", "图表", "pdf", "word", "助手", "智能体", "任务", "待办", "会话", "交付", "截图", "海报", "封面", "插画", "logo", "设计图", "摘要", "提炼", "要点", "条款"),
    "workbook": ("表格", "单元格", "行", "列", "工作表", "统计表", "求和", "总和", "日期格式"),
    "document": ("ppt", "幻灯", "pdf", "word", "文档", "每页", "标题", "要点", "提取"),
    "schedule": ("日程", "安排", "定时", "每周", "每天", "每月", "提醒", "闹钟", "周期"),
    "team": ("派活", "分配", "团队", "下面的人", "成员", "协作"),
    "sandbox": ("沙箱", "隔离", "不影响本机", "隔离环境"),
}


def domain_score(query: str, name: str) -> float:
    lower = (query or "").lower()
    score = 0.0
    for domain, words in DOMAIN_WORDS.items():
        hits = sum(1 for word in words if word in lower)
        if not hits:
            continue
        if domain == "education" and name.startswith("edu_"):
            score += min(0.30, 0.10 * hits)
        elif domain == "finance_hr" and name.startswith(("finance_", "hr_", "ai_")):
            score += min(0.30, 0.10 * hits)
        elif domain == "code" and any(
            token in name for token in ("code", "file", "git", "terminal", "command", "patch", "test", "pr", "import", "symbol", "diagnostic", "rebuild", "index", "repo")
        ):
            score += min(0.30, 0.10 * hits)
        elif domain == "web" and name.startswith(("browser_", "fetch_", "crawl_", "map_", "screenshot_", "search_web", "web_search")):
            score += min(0.30, 0.10 * hits)
        elif domain == "desktop" and name.startswith("computer_"):
            score += min(0.30, 0.10 * hits)
        elif domain == "workbook" and name.startswith("workbook_"):
            score += min(0.30, 0.10 * hits)
        elif domain == "document" and name in ("parse_document", "extract_document_assets", "present_files"):
            score += min(0.30, 0.10 * hits)
        elif domain == "schedule" and (name.startswith("schedule_") or name in ("create_automation", "configure_automation_task", "list_scheduled_tasks", "cancel_scheduled_task")):
            score += min(0.30, 0.10 * hits)
        elif domain == "team" and (name.startswith("team_") or name in ("orchestrate_agents", "subagent_job", "read_team_inbox")):
            score += min(0.30, 0.10 * hits)
        elif domain == "sandbox" and name.startswith("sandbox_"):
            score += min(0.30, 0.10 * hits)
    return score


def description_head_score(tokens: set[str], description: str) -> float:
    head = (description or "").split("。")[0].lower()
    if not head or not tokens:
        return 0.0
    hits = sum(1 for token in tokens if token and token in head)
    return min(0.25, 0.08 * hits)

FILLER_ZH = {
    "这个", "那个", "一下", "帮我", "给我", "看看", "我的", "现在", "最近", "一次",
    "什么", "怎么", "多少", "然后", "已经", "还是", "可以", "需要", "里面", "上面",
}


def load_lexicon() -> dict[str, set[str]]:
    rows = _load_json("bilingual-lexicon.json") or []
    zh2en: dict[str, set[str]] = {}
    for row in rows:
        ens = {str(e).lower() for e in (row.get("en") or [])}
        for zh in row.get("zh") or []:
            zh2en.setdefault(str(zh), set()).update(ens)
    return zh2en


def object_tokens(query: str, zh2en: dict[str, set[str]]) -> set[str]:
    lower = (query or "").lower()
    tokens: set[str] = set()
    for word in re.findall(r"[a-z][a-z0-9_]{2,}", lower):
        if word not in GENERIC:
            tokens.add(word)
    for zh, ens in zh2en.items():
        if zh and zh in lower:
            tokens.update(e for e in ens if e not in GENERIC)
    for zh in re.findall(r"[\u4e00-\u9fff]{2,4}", lower):
        if zh not in FILLER_ZH:
            tokens.add(zh)
    return tokens


def core_segments(name: str) -> set[str]:
    return {seg for seg in name.lower().split("_") if seg and seg not in GENERIC}


def object_score(tokens: set[str], name: str) -> float:
    core = core_segments(name)
    if not tokens or not core:
        return 0.0
    hit = 0
    for token in tokens:
        if token in core:
            hit += 1
            continue
        if len(token) >= 2 and any(
            (len(seg) >= 3 and (token in seg or seg in token)) for seg in core
        ):
            hit += 1
    return hit / max(1, min(len(tokens), len(core)))


def family_of(name: str) -> str:
    parts = name.split("_")
    return parts[0] if len(parts) > 1 else name


def rerank(
    query: str,
    hits: list,
    zh2en: dict[str, set[str]],
    *,
    weight_object: float = 0.45,
    weight_family: float = 0.08,
) -> list:
    tokens = object_tokens(query, zh2en)
    scores = [hit.score for hit in hits]
    low, high = min(scores), max(scores)
    span = max(high - low, 1e-9)
    remaining = list(hits)
    ordered: list = []
    family_seen: dict[str, int] = {}
    while remaining:
        best = None
        best_score = float("-inf")
        for index, hit in enumerate(remaining):
            base = (hit.score - low) / span
            obj = object_score(tokens, hit.name)
            dom = domain_score(query, hit.name)
            head = description_head_score(tokens, getattr(hit, "description", ""))
            fam = family_of(hit.name)
            penalty = weight_family * max(0, family_seen.get(fam, 0) - 1)
            score = 0.42 * base + weight_object * obj + dom + head - penalty
            if score > best_score:
                best_score = score
                best = index
        hit = remaining.pop(best if best is not None else 0)
        ordered.append(hit)
        fam = family_of(hit.name)
        family_seen[fam] = family_seen.get(fam, 0) + 1
    return ordered


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--cases", default="benchmarks/tool-use/cases/heldout.jsonl")
    parser.add_argument("--topk", type=int, default=5)
    parser.add_argument("--weight-object", type=float, default=0.45)
    parser.add_argument("--weight-family", type=float, default=0.08)
    args = parser.parse_args()

    cases = [
        json.loads(line)
        for line in Path(args.cases).read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    index = build_index()
    zh2en = load_lexicon()
    ranks: list[int | None] = []
    changed = 0
    top1_misses: list[dict] = []
    for case in cases:
        accepted = {case["expected_tools"][0], *(case.get("alternatives") or [])}
        deep = index.search(case["user"], limit=32, cap=32)
        before = [hit.name for hit in deep]
        after = [
            hit.name
            for hit in rerank(
                case["user"],
                deep,
                zh2en,
                weight_object=args.weight_object,
                weight_family=args.weight_family,
            )
        ]
        if before != after:
            changed += 1
        rank = next((i + 1 for i, name in enumerate(after) if name in accepted), None)
        ranks.append(rank)
        if rank != 1:
            top1_misses.append(
                {
                    "id": case["id"],
                    "user": case["user"],
                    "expected": case["expected_tools"][0],
                    "rank": rank,
                    "top3": after[:3],
                }
            )
    total = len(ranks)
    report = {
        "cases": total,
        "changed": changed,
        "recall@1": round(sum(1 for r in ranks if r == 1) / total, 4),
        f"recall@{args.topk}": round(
            sum(1 for r in ranks if r and r <= args.topk) / total, 4
        ),
        "mrr": round(sum(1 / r for r in ranks if r) / total, 4),
        "weight_object": args.weight_object,
        "weight_family": args.weight_family,
        "top1_misses": top1_misses[:40],
    }
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
