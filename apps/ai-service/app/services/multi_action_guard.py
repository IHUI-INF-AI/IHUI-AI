# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""多动作目标的完成完整性守卫(2026-12-04 立)。

问题不是工具不可用,而是模型在一个目标含多个显式动作时,常只做完第一步就
`completed`。本模块只做两件纯判据:

1. `is_multi_action_goal`:从用户目标识别“先…再…/然后/再查…”这类显式多动作,
   且至少出现两个动作动词;不做语义猜测,不把单动作目标或纯分析目标算进来。
2. `build_completion_nudge`:多动作目标但成功动作不足两个时,生成一条有界补步
   提示。循环层最多注入两次,避免把正常短回答拖成死循环。

真正的挂点在 `AgentLoopV2` 的完成分支;这里不执行工具、不改历史,只给判据。
"""

from __future__ import annotations

import re
from collections.abc import Iterable

# 动作动词按“长词优先”排列,避免 `查询` 被 `查` 抢先匹配成两个动作。
_ACTION_VERB = re.compile(
    r"查询|查看|读取|列出|统计|汇总|计算|核算|比较|获取|打开|截图|截取|截屏|"
    r"搜索|检查|验证|校验|导出|生成|解析|抓取|提取|下载|上传|调用|核对|对比|整理|"
    r"排查|定位|回忆|回想|"
    r"查|看|读|列|算|核|比|搜|翻|打开"
)
_SEQUENTIAL = re.compile(
    r"(先[^。；;\n]{0,120}?再|"
    r"再(?:查|看|读|列|统计|汇总|算|核|比|获取|打开|截图|截取|截屏|搜索|检查|验证|校验|"
    r"导出|生成|解析|抓取|提取|下载|上传|搜|翻)|"
    r"然后|接着|随后|最后|之后)",
    re.IGNORECASE,
)
_EN_SEQUENTIAL = re.compile(
    r"\b(first\b.{0,80}?\b(?:then|next|afterwards)\b|then\b|after that\b|next\b)",
    re.IGNORECASE,
)
_EN_ACTION_VERB = re.compile(
    r"\b(check|read|list|get|search|compare|summari[sz]e|open|screenshot|fetch|"
    r"calculate|verify|validate|download|upload|parse|extract)\b",
    re.IGNORECASE,
)


def _action_count(text: str) -> int:
    return len(_ACTION_VERB.findall(text)) + len(_EN_ACTION_VERB.findall(text))


def is_multi_action_goal(goal: str) -> bool:
    """目标是否明确要求多个动作。

    判据是“顺序词 + 至少两个动作动词”,两者缺一不可:
    - “先查 A,再查 B” 命中;
    - “查一下这个方案” 不命中(只有一个动作);
    - “先说明一下,再解释原因” 不命中(没有动作动词);
    - “分析并总结” 不命中(无顺序词,模型可以直接文字完成)。
    """
    text = (goal or "").strip()
    if len(text) < 4:
        return False
    if not (_SEQUENTIAL.search(text) or _EN_SEQUENTIAL.search(text)):
        return False
    return _action_count(text) >= 2


def _action_identity(item: str | tuple[str, str]) -> tuple[str, str] | None:
    """把“工具名”或“(工具名, 参数指纹)”统一成动作身份。

    纯工具名没有参数信息,只能按工具去重;带指纹的条目按“工具 + 参数”去重,
    这样同一工具查北京再查上海算两个动作,同一工具同一参数重试仍只算一个。
    """
    if isinstance(item, tuple):
        name = str(item[0]).strip() if item else ""
        fingerprint = str(item[1]).strip() if len(item) > 1 else ""
    else:
        name = str(item).strip()
        fingerprint = ""
    if not name:
        return None
    return name, fingerprint


def build_completion_nudge(
    goal: str,
    executed_tools: Iterable[str | tuple[str, str]],
    *,
    required_tools: int = 2,
) -> str | None:
    """多动作目标只完成不足 `required_tools` 个动作时,返回一条补步提示。

    `executed_tools` 必须是**成功执行**过的动作;失败/被拒的调用不算完成。
    条目可以是工具名,也可以是 `(工具名, 参数指纹)`。后者能把“同一工具查两个
    不同对象”算成两个动作,避免单工具多对象场景被误判成漏步、逼模型重复调用。
    返回 None 表示不需要补步(非多动作目标,或已达成最低完成数)。
    """
    if not is_multi_action_goal(goal):
        return None
    identities = {
        identity
        for item in executed_tools
        if (identity := _action_identity(item)) is not None
    }
    if len(identities) >= max(1, required_tools):
        return None
    names = sorted({name for name, _fingerprint in identities})
    executed = "、".join(names) if names else "0 个"
    return (
        "这个目标包含多个动作，但到目前为止只成功执行了 "
        f"{len(identities)} 个动作（涉及工具：{executed}）。不要现在收尾："
        "请继续完成还没做的动作；如果某一步确实缺数据、缺权限或无法执行，"
        "请明确说出缺哪一步和原因。"
    )
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
