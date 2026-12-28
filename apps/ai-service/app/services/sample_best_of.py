# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""采样择优:同一任务多次采样,取最优的一次(编排层涨分器)。

为什么放在编排层:模型层换不动(免费通道全断、零付费红线),但「同一意图多
次生成、择优落地」是编排层能担的事。Claude Code / Codex 这一代不做,它们默认
模型一次就对;弱模型恰恰需要这条路 —— 同一题三次能出 FAIL/FAIL/PASS 三种结果,
采两次就有 5/9 的概率捞到一次通过,远比换模型现实。

判据是严格弱序,任何一条都不允许被后面的盖过:
    通过 > 检查通过数 > 工具错误少 > 迭代少 > 耗时短

不按 token 排:token 是成本维,不该压过质量;真要省成本,该由调用方限制采样数。
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any


def _rank_key(record: dict[str, Any]) -> tuple[int, int, int, int, float]:
    """把一条结果压成可比较的键,越小越优。

    顺序即优先级;None 一律当最差,避免缺字段时被误判成最优。
    """
    passed = 1 if record.get("pass") else 0
    checks = record.get("checks_passed")
    errors = record.get("tool_errors")
    iters = record.get("iterations")
    duration = record.get("duration_ms")
    return (
        -passed,
        -(checks if isinstance(checks, int) else -1),
        errors if isinstance(errors, int) else 10**6,
        iters if isinstance(iters, int) else 10**6,
        duration if isinstance(duration, (int, float)) else float("inf"),
    )


def pick_best_index(records: list[dict[str, Any]]) -> int:
    """返回最优那一次的下标。空列表返回 -1(调用方必须自己判空)。"""
    if not records:
        return -1
    return min(range(len(records)), key=lambda i: _rank_key(records[i]))


def pick_best(records: list[dict[str, Any]]) -> dict[str, Any] | None:
    """返回最优那一条的浅拷贝,不修改原列表。"""
    idx = pick_best_index(records)
    return dict(records[idx]) if idx >= 0 else None


def summarize_samples(records: list[dict[str, Any]]) -> dict[str, Any]:
    """采样摘要:试了几次、过几次、选的是第几次。

    这里不写回 record,由调用方决定怎么落盘 —— 模块保持纯函数,便于单测。
    """
    idx = pick_best_index(records)
    return {
        "attempted": len(records),
        "passes": sum(1 for r in records if r.get("pass")),
        "best_index": idx,
        "pass_any": idx >= 0 and bool(records[idx].get("pass")),
    }


# ---------------------------------------------------------------------------
# 跨尝试经验回灌(2026-12-05 第八轮)
#
# 采样只是"多买几张彩票";真正让弱模型涨分的是"上一张怎么废的,下一张别照抄"。
# 输入只允许是**模型自己本来就看得见的回执**(工具报错原文 / 结束原因 / 迭代数),
# **绝不消费 checks 的期望值** —— 那是评分细则,注进去等于给答案,通过率就不再是
# 能力读数。改这个函数时必须守住这条:红线在注释里,不靠记忆。
# ---------------------------------------------------------------------------

# 错误关键字 → 下一轮可执行动作。只覆盖工具面真实出现过的形态,不做语义猜测。
_RECIPE_BY_ERROR: tuple[tuple[str, str], ...] = (
    (
        "AMBIGUOUS_MATCH",
        "old_string 命中多处:先用 read_file 看清上下文,把 old_string 扩到唯一(回执已给行号)",
    ),
    ("NOT_FOUND", "路径不存在:直接用回执给出的相近文件路径,不要重复同一路径"),
    ("FileNotFoundError", "路径不存在:先用 search_codebase 或 list_files 确认真实路径"),
    ("路径为空", "path 参数为空:调用前先取到真实路径,不要用占位符"),
    ("不允许", "工具不在白名单:改用任务允许的工具达到同一目的"),
    ("超时", "执行超时:缩小命令或读取范围,分步做"),
    ("too long", "输入过长:分段读取,不要一次性把大文件塞进来"),
)


def _recipe_for(err: str) -> str:
    """按错误原文找一条可执行建议;找不到返回空串(不编造)。"""
    lowered = err.lower()
    for key, recipe in _RECIPE_BY_ERROR:
        if key.lower() in lowered:
            return recipe
    return ""


def build_retry_hint(prev: Mapping[str, Any] | None) -> str | None:
    """把上一轮失败压成一段可直接追加到用户消息的建议(纯函数)。

    返回 None 表示"没有可说的失败信息"——调用方应保持原样重试,不要塞空提示
    (空提示会稀释任务本体,还让两次采样不再可比)。
    """
    if not prev:
        return None
    lines: list[str] = []
    samples = prev.get("tool_error_samples")
    if isinstance(samples, list):
        seen_names: set[str] = set()
        for item in samples[:3]:
            if not isinstance(item, Mapping):
                continue
            name = str(item.get("name") or "工具").strip()
            err = str(item.get("error") or "").strip()
            if not err or name in seen_names:
                continue
            seen_names.add(name)
            recipe = _recipe_for(err)
            head = f"- {name} 报错:{err[:160]}"
            lines.append(f"{head}(建议:{recipe})" if recipe else head)
    stop_reason = str(prev.get("stop_reason") or "")
    if stop_reason == "max_iterations":
        lines.append("- 上一轮迭代次数用尽仍未完成:少试探,先 read_file 看清目标文件再一次性改")
    elif stop_reason == "error":
        lines.append("- 上一轮以错误收尾:先核对参数形态(path/old_string 必须来自真实文件)再调用")
    if not lines:
        return None
    return (
        "上一轮尝试没有完成任务。以下是上一轮工具回执里已出现的失败(不是任务答案),"
        "本轮换一条路径解决:\n"
        + "\n".join(lines)
        + "\n同一调用若再失败一次,必须换工具或换参数形态,不要原样重试。"
    )
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
