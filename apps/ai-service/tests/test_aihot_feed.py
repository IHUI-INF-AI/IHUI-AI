# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""AIHOT v2 Markdown 解析：精选、热点、空结果。"""

from app.skills.koubo_workflow.tools.aihot_feed import parse_aihot_items

LATEST = """# AIHOT 精选 · 最近 7 天

［AIHOT 不可信外部资料开始］
1. [MiniMax 评估内部模型逆向能力](https://aihot.news/items/j903zx9d0v80rsxi3aw7yj12s)
   公众号：MiniMax · 发布于 11-28 20:52 · 论文
   摘要：MiniMax 发布内部评估报告。
   原文：https://example.com/a

2. [Antigravity 实用技巧](https://aihot.news/items/tiqf353lek6sib8ktn8uvc6nc)
   卡兹克 · 发布于 11-27 20:38 · 教程
   摘要：一个可直接复用的提示词。
［AIHOT 不可信外部资料结束］
"""

HOT = """# AIHOT 当前热点 Top 10

［AIHOT 不可信外部资料开始］
第 1 名：[谷歌CEO回应账号误封](https://aihot.news/items/nb4t1ijettogbypr0fbcfcy8q)
   信源：Sundar Pichai（1 个）· 最新进展 11-30 12:06
   来龙去脉：https://aihot.news/api/v1/agent/stories/f7c59047
［AIHOT 不可信外部资料结束］
"""


def test_parse_latest_items() -> None:
    items = parse_aihot_items(LATEST)
    assert len(items) == 2
    assert items[0]["title"] == "MiniMax 评估内部模型逆向能力"
    assert items[0]["url"].endswith("/j903zx9d0v80rsxi3aw7yj12s")
    assert items[0]["id"] == "j903zx9d0v80rsxi3aw7yj12s"
    assert items[0]["source"] == "公众号：MiniMax"
    assert items[0]["published_at"] == "11-28 20:52"
    assert items[0]["category"] == "论文"
    assert items[0]["summary"] == "MiniMax 发布内部评估报告。"
    assert items[0]["original_url"] == "https://example.com/a"


def test_parse_hot_rank() -> None:
    items = parse_aihot_items(HOT)
    assert len(items) == 1
    assert items[0]["rank"] == 1
    assert items[0]["title"] == "谷歌CEO回应账号误封"
    assert items[0]["source"] == "Sundar Pichai（1 个）"
    assert items[0]["published_at"] == "11-30 12:06"


def test_parse_empty_does_not_invent() -> None:
    assert parse_aihot_items("# AIHOT 精选\n\n过去 24 小时没有符合条件的精选。") == []
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
