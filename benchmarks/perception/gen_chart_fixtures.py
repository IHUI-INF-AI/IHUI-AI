#!/usr/bin/env python
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""生成"图表理解"夹具：数据由本脚本写死，真值就是这些数据，不靠人眼标注。

为什么造而不是拿真实截图：真实界面截图没有"这张图说明了什么"的真值，自评会变成
自己给自己打分。图表的真值由生成参数唯一确定，可复现、可对账。

用法：
    apps/ai-service/.venv/Scripts/python.exe benchmarks/perception/gen_chart_fixtures.py
"""

from __future__ import annotations

import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

OUT = Path(__file__).resolve().parent / "fixtures" / "images"
TRUTH = Path(__file__).resolve().parent / "fixtures" / "chart-truth.json"
plt.rcParams["font.sans-serif"] = ["Microsoft YaHei", "SimHei", "DejaVu Sans"]
plt.rcParams["axes.unicode_minus"] = False


def _save(fig, name: str) -> str:
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / name
    fig.savefig(path, dpi=110, bbox_inches="tight", facecolor="white")
    plt.close(fig)
    return name


def main() -> int:
    records: list[dict] = []

    # 1 竖条：工单量
    fig, ax = plt.subplots(figsize=(6, 3.6))
    labels = ["一月", "二月", "三月", "四月"]
    values = [120, 180, 150, 210]
    ax.bar(labels, values, color="#5B7CFA")
    ax.set_title("月度工单量")
    ax.set_ylabel("件")
    for x, v in zip(labels, values):
        ax.text(x, v + 4, str(v), ha="center", fontsize=9)
    records.append(
        {
            "file": _save(fig, "chart-bar-tickets.jpg"),
            "kind": "竖条",
            "questions": [
                {"q": "工单量最高的是哪个月份？", "answer": "四月"},
                {"q": "最高那个月的工单量是多少件？", "answer": "210"},
            ],
        }
    )

    # 2 横条：渠道线索
    fig, ax = plt.subplots(figsize=(6, 3.6))
    labels = ["官网", "朋友推荐", "广告", "线下"]
    values = [86, 54, 132, 41]
    ax.barh(labels, values, color="#31A97C")
    ax.set_title("各渠道线索数")
    for y, v in enumerate(values):
        ax.text(v + 3, y, str(v), va="center", fontsize=9)
    records.append(
        {
            "file": _save(fig, "chart-barh-leads.jpg"),
            "kind": "横条",
            "questions": [
                {"q": "线索数最多的渠道是哪一个？", "answer": "广告"},
                {"q": "广告这个渠道的线索数是多少？", "answer": "132"},
            ],
        }
    )

    # 3 折线：上升
    fig, ax = plt.subplots(figsize=(6, 3.6))
    xs = ["周一", "周二", "周三", "周四", "周五"]
    ys = [1000, 1200, 1150, 1400, 1600]
    ax.plot(xs, ys, marker="o", color="#E0793A")
    ax.set_title("日活用户")
    records.append(
        {
            "file": _save(fig, "chart-line-up.jpg"),
            "kind": "折线上行",
            "questions": [
                {"q": "这五天的整体趋势是上升还是下降？", "answer": "上升"},
                {"q": "周五的数值是多少？", "answer": "1600"},
            ],
        }
    )

    # 4 折线：下降（中途有反弹）
    fig, ax = plt.subplots(figsize=(6, 3.6))
    xs = ["一", "二", "三", "四", "五"]
    ys = [3600, 3200, 2800, 3100, 2100]
    ax.plot(xs, ys, marker="s", color="#C2453E")
    ax.set_title("接口延迟（毫秒）")
    records.append(
        {
            "file": _save(fig, "chart-line-down.jpg"),
            "kind": "折线下行",
            "questions": [
                {"q": "整体趋势是上升还是下降？", "answer": "下降"},
                {"q": "最后一个点的数值是多少毫秒？", "answer": "2100"},
            ],
        }
    )

    # 5 饼图：预算占比
    fig, ax = plt.subplots(figsize=(4.8, 4.0))
    labels = ["研发", "市场", "运维", "其他"]
    sizes = [45, 25, 20, 10]
    ax.pie(sizes, labels=labels, autopct="%1.0f%%", startangle=90, colors=["#5B7CFA", "#E0A03A", "#31A97C", "#9AA3B2"])
    ax.set_title("预算占比")
    records.append(
        {
            "file": _save(fig, "chart-pie-budget.jpg"),
            "kind": "饼图",
            "questions": [
                {"q": "占比最大的项目是哪一个？", "answer": "研发"},
                {"q": "研发出占比是多少？", "answer": "45"},
            ],
        }
    )

    # 6 分组柱：两季度对比
    fig, ax = plt.subplots(figsize=(6, 3.6))
    labels = ["产品线A", "产品线B", "产品线C"]
    q1 = [120, 90, 60]
    q2 = [150, 110, 40]
    import numpy as np

    idx = np.arange(len(labels))
    ax.bar(idx - 0.2, q1, width=0.4, label="二季度", color="#5B7CFA")
    ax.bar(idx + 0.2, q2, width=0.4, label="三季度", color="#E0A03A")
    ax.set_xticks(idx, labels)
    ax.legend()
    ax.set_title("两季度营收对比（万元）")
    records.append(
        {
            "file": _save(fig, "chart-grouped-quarter.jpg"),
            "kind": "分组柱",
            "questions": [
                {"q": "哪个季度的整体数值更高？", "answer": "三季度"},
                {"q": "产品线A三季度的数值是多少万元？", "answer": "150"},
            ],
        }
    )

    TRUTH.write_text(json.dumps({"generatedAt": "2026-12-03", "images": records}, ensure_ascii=False, indent=2), encoding="utf-8")
    print("done")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
