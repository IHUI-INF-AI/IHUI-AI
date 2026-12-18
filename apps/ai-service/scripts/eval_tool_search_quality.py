#!/usr/bin/env python
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具检索质量小评测:对比 BM25 与混合检索(向量+BM25)的 top-1/top-5 命中率。

为什么需要它: `tool_search` 的语义检索默认从 off 改成 auto 后,单元测试只能证明
"开关与回退路径正确",证明不了"检索更准"。这里用 20 条跨域中文 query 钉住质量面:
同一条 query 分别在 off / on 两档检索,期望工具落在 top-k 里才算命中。

用法(在 apps/ai-service 下):
    .venv/Scripts/python.exe scripts/eval_tool_search_quality.py
输出: 两档的 top1/top5 命中数与逐条明细(JSON),供提交信息与报告引用。
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services import tool_search  # noqa: E402

# 期望工具名取自 mcp_server.list_tools() 的真实清单(177 枚),不写不存在的名字。
CASES: list[tuple[str, str]] = [
    ("帮我画一张柱状图", "generate_chart"),
    ("读一下仓库根目录的 README 文件", "read_file"),
    ("在代码库里搜 tool_search 这个关键词", "search_codebase"),
    ("把这段代码里的变量名改掉", "file_edit"),
    ("生成一张产品海报", "image_generation"),
    ("查一下我上个月的报销单", "ai_reimbursement"),
    ("给我排一个明天上午十点的提醒", "schedule_task"),
    ("把这段会议录音转成文字", "audio_transcription"),
    ("看看这个网页的正文内容", "fetch_readable"),
    ("打开浏览器点击登录按钮", "browser_click_element"),
    ("查一下这个学生还剩多少学费没交", "edu_list_tuition_fees"),
    ("算一下我的个税专项附加扣除", "special_deduction_calc"),
    ("把表格 A1 到 B3 的内容读出来", "workbook_read_range"),
    ("给这段视频加上字幕", "subtitle_add"),
    ("在知识库里搜一下差旅制度", "search_knowledge"),
    ("给团队发一条消息", "send_team_message"),
    ("创建一个每天九点运行的自动化任务", "create_automation"),
    ("识别这张图片里有什么", "vision_analyze"),
    ("把结果发送到当前会话", "send_to_session"),
    ("查看当前激活的窗口标题", "computer_active_window"),
]


def run(enabled: str) -> dict:
    os.environ["TOOL_SEARCH_EMBEDDING"] = enabled
    tool_search._INDEX = None  # 强制按新开关重建
    index = tool_search.build_index()
    top1 = 0
    top5 = 0
    details = []
    for query, expect in CASES:
        hits = [hit.name for hit in index.search(query, limit=5)]
        rank = hits.index(expect) + 1 if expect in hits else 0
        top1 += 1 if rank == 1 else 0
        top5 += 1 if 1 <= rank <= 5 else 0
        details.append({"query": query, "expect": expect, "hits": hits, "rank": rank})
    return {
        "mode": enabled,
        "cases": len(CASES),
        "top1": top1,
        "top5": top5,
        "top1Rate": round(top1 / len(CASES), 4),
        "top5Rate": round(top5 / len(CASES), 4),
        "embeddingLoaded": bool(index.embeddings),
        "details": details,
    }


def main() -> int:
    result = {"off": run("off"), "on": run("on")}
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
