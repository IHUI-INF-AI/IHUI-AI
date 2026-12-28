# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""最终回答的硬事实取证判据（单一真相源，零 IO）。

为什么只查“硬事实”
------------------
工具调用型任务最常见的失真不是整段胡编，而是**数字/日期/链接**被模型从记忆里
补出来：工具返回 1,234 元，回答写 1,500 元；工具没给日期，回答写“昨天”。
本模块只提取可核对的硬事实（金额、百分比、日期、URL、带单位计数），要求它们
在**用户原话或工具回执**里出现过。普通形容词、业务判断、建议不在此列，避免把
正常总结拖成无限补步。

判据刻意保守：
- 少于两个未取证硬事实不触发（单个数字极易是换算/四舍五入）；
- 常见时间常量（24 小时、60 秒、100%）与当前年份不触发；
- 只认完全相等的规范化 token，不做模糊匹配——宁可漏报，不误伤。
"""

from __future__ import annotations

import re
from dataclasses import dataclass

# 金额/百分比/计量单位。要求数字后紧跟单位，避免把普通序号当事实。
_UNIT_CLAIM = re.compile(
    r"(?<![\w.])"
    r"(\d{1,3}(?:,\d{3})*(?:\.\d+)?|\d+(?:\.\d+)?)"
    r"\s*(%|％|元|万元|亿元|美元|人|个|项|条|次|天|小时|分钟|秒|GB|MB|KB|万|亿)"
)
_DATE_CLAIM = re.compile(
    r"(?<!\d)(20\d{2})\s*[-/年]\s*(\d{1,2})\s*[-/月]\s*(\d{1,2})\s*日?"
)
_URL_CLAIM = re.compile(r"https?://[^\s<>\"'）)】]+")
_WINDOWS_PATH = re.compile(r"[A-Za-z]:\\[^\s\"'<>]+")

_IGNORED_NUMBERS = frozenset(
    {
        "24小时",
        "60秒",
        "100%",
        "100％",
        "2026",
        "2025",
        "0",
        "1",
        "2",
        "3",
        "4",
        "5",
        "6",
        "7",
        "8",
        "9",
        "10",
    }
)


@dataclass(frozen=True)
class HardClaim:
    kind: str
    text: str
    normalized: str


def _normalize(text: str) -> str:
    return (
        text.replace(",", "")
        .replace("，", "")
        .replace("％", "%")
        .replace(" ", "")
        .strip()
    )


def extract_hard_claims(answer: str) -> list[HardClaim]:
    """从最终回答提取硬事实；去重后按出现顺序返回。"""
    if not answer:
        return []
    claims: list[HardClaim] = []
    seen: set[str] = set()

    def _add(kind: str, text: str) -> None:
        normalized = _normalize(text)
        if not normalized or normalized in _IGNORED_NUMBERS or normalized in seen:
            return
        seen.add(normalized)
        claims.append(HardClaim(kind=kind, text=text, normalized=normalized))

    for match in _UNIT_CLAIM.finditer(answer):
        _add("quantity", match.group(0))
    for match in _DATE_CLAIM.finditer(answer):
        _add("date", match.group(0))
    for match in _URL_CLAIM.finditer(answer):
        _add("url", match.group(0))
    for match in _WINDOWS_PATH.finditer(answer):
        _add("path", match.group(0))
    return claims


def unsupported_claims(
    answer: str,
    *,
    evidence_texts: list[str],
    user_text: str = "",
) -> list[HardClaim]:
    """返回在证据面里找不到的硬事实。

    ``evidence_texts`` 只应传工具回执（role=tool）；``user_text`` 传用户原话。
    不把 assistant 历史算成证据——模型自己上一轮编的数字不能自证。
    """
    claims = extract_hard_claims(answer)
    if not claims:
        return []
    corpus = _normalize("\n".join([user_text, *evidence_texts]))
    missing: list[HardClaim] = []
    for claim in claims:
        if claim.normalized not in corpus:
            missing.append(claim)
    return missing


def build_evidence_nudge(claims: list[HardClaim], *, max_items: int = 4) -> str:
    """把未取证硬事实写成一条补证提示；不替模型改答案。"""
    if not claims:
        return ""
    lines = [
        "【硬事实未取证】最终回答里有数字/日期/链接在用户原话和工具回执中找不到依据：",
    ]
    for claim in claims[:max_items]:
        lines.append(f"- {claim.text}")
    if len(claims) > max_items:
        lines.append(f"- 其余 {len(claims) - max_items} 项同类")
    lines.append(
        "下一轮先补一次工具取证（查明细/再读回执/换精确查询），或把结论改成"
        "“未拿到该数据/约等于”的保守表述；不要把估算写成工具结果。"
    )
    return "\n".join(lines)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
