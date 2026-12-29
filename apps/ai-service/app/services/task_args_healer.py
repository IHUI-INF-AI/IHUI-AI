# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""执行前参数体检:root 失效时把它拉回最近一个存在的目录(2026-12-01 第三刀补)。

为什么是"执行前体检"而不是"失败后换参数":
  失败后再换,要先白跑一次(patrol 扫全仓、code_index 建索引,动辄几十秒到几分钟),
  还要给重试状态机开第三态("可修复失败"),回归面立刻变大。执行前把明显机械错误的
  参数纠正掉,既省一次白跑,也不用碰重试逻辑的判定集。

为什么只动 root:
  root 的语义是"一个必须真实存在的目录",失效即为可推导的机械错误 —— 目标目录被删或
  被改名,能唯一地退到它最近的存在的祖先。
  cwd 不在这里修:cwd 走 workspace_roots 的白名单收敛,在这一层改写等于绕开安全校验。
  target/path 也不修:它们可能是文件、可能是测试名,回退到目录会让任务跑错对象,
  "看起来成功了但干的是另一件事"比直接失败更坏。

修完仍然可能失败:
  这层只保证"参数指向一个存在的目录",不保证目录里有该有的东西。校验归执行器自己。
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any

# 只修目录语义明确的字段。扩这个元组前先想清楚:某字段是文件/标识时,回退成目录就是换错对象。
PATH_FIELDS: tuple[str, ...] = ("root",)

# 向上找祖先的步数上限。盘符根目录再往上会原地打转,这里既防死循环也防"一路退到 C:\"。
MAX_ANCESTOR_HOPS: int = 32


@dataclass(frozen=True)
class ArgRepair:
    """一次参数纠正的留痕。宁可多记一条,也不要静默换掉调用方给的路径。"""

    field: str
    original: str
    repaired: str
    reason: str

    def as_dict(self) -> dict[str, str]:
        return {
            "field": self.field,
            "from": self.original,
            "to": self.repaired,
            "reason": self.reason,
        }


def _nearest_existing_dir(raw: str) -> Path | None:
    """从 raw 的父级开始向上,返回第一个真实存在的目录;找不到返回 None。

    raw 自身不参与判断:调用方只在"raw 不是可用目录"时才会进来。
    """
    path = Path(raw)
    if not path.is_absolute():
        # 相对路径的基准是执行器进程的 cwd,而 worker 与 API 的 cwd 未必一致,
        # 在这层猜基准等于制造"两台机器算出两个结果"。不修,交给执行器报错。
        return None
    for _ in range(MAX_ANCESTOR_HOPS):
        parent = path.parent
        if parent == path:
            return None  # 已经到盘根,再往上没有意义
        if parent.is_dir():
            # 盘根本身不能当任务根:拿 C:\ 去跑 patrol/code_index 等于扫全盘,
            # 既跑不完也会把本该"报错"的输入变成一次几小时的假任务。
            if len(parent.parts) <= 1:
                return None
            return parent
        path = parent
    return None


def heal_task_args(task_args: dict[str, Any] | None) -> tuple[dict[str, Any], list[ArgRepair]]:
    """返回(修正后的参数, 纠正记录)。不修改入参对象,调用方拿到的永远是副本。"""
    args: dict[str, Any] = dict(task_args or {})
    repairs: list[ArgRepair] = []

    for field in PATH_FIELDS:
        raw = args.get(field)
        if not isinstance(raw, str):
            continue
        value = raw.strip()
        if not value:
            continue
        candidate = Path(value)
        if candidate.is_dir():
            continue  # 已经是可用目录,不动

        replacement = _nearest_existing_dir(value)
        if replacement is None:
            continue

        reason = (
            "原值是一个文件,root 需要目录,退到其父目录"
            if candidate.exists()
            else "原目录不存在,退到最近存在的祖先目录"
        )
        args[field] = str(replacement)
        repairs.append(
            ArgRepair(field=field, original=value, repaired=str(replacement), reason=reason)
        )

    return args, repairs


__test__ = {
    "heal_task_args": heal_task_args,
    "ArgRepair": ArgRepair,
    "_nearest_existing_dir": _nearest_existing_dir,
}
