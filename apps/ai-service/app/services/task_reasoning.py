# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""显式计划台账与依赖图判据（单一真相源）。

为什么要有这一层
----------------
2026-12-11 前的多步能力只有两种形态：模型自己一轮轮调工具，或调一次
``run_tool_plan`` 顺序/并行跑 2–12 个步骤。前者没有“计划是否收口”的账本，
模型可以只做第一步就写总结；后者虽然能执行多步，但步骤之间没有依赖关系，
一个“先查目录、再读文件、最后汇总”的计划只能靠模型把顺序写死，失败后也
不知道自己漏了哪一步。

本模块只做三件纯判据（零 IO、零模型调用）：

1. ``PlanLedger``：登记计划、按内层回执标记每一步的终态，收尾前回答
   “计划里还有没有没成功/没执行的步骤”。它不执行工具，也不替代
   ``tool_result_verifier``（后者管单次回执真假，本层管整份计划收口）。
2. ``plan_batches``：把带 ``depends_on`` 的步骤排成拓扑波次；环、未知依赖、
   重复 id 一律拒绝执行，避免“看起来跑了、其实顺序是错的”。
3. 可读的补步提示：只描述缺口和出路，不替模型猜业务答案。

与既有守卫的分界
----------------
- 写意图/交付契约/多动作：管“有没有做某类动作”；
- 工具回执终态：管“这次动作到底成没成”；
- 本模块：管“整份计划有没有按依赖跑完、失败步骤有没有被后续动作补上”。
三者可以同时命中，但每层只回答自己的问题，不互相冒充。
"""

from __future__ import annotations

import json
import re
from collections.abc import Iterable
from dataclasses import dataclass, field
from typing import Any

MAX_PLAN_STEPS = 8

_PENDING = "pending"
_RUNNING = "running"
_SUCCEEDED = "succeeded"
_FAILED = "failed"
_SKIPPED = "skipped"

_TERMINAL_OK = frozenset({_SUCCEEDED})
_TERMINAL_BAD = frozenset({_FAILED, _SKIPPED})


def _args_key(args: Any) -> str:
    """参数指纹：只用于把后续独立调用对回计划步骤，不做安全判定。"""
    try:
        return json.dumps(args, sort_keys=True, ensure_ascii=False, default=str)
    except Exception:  # noqa: BLE001 - 指纹失败退化为 repr，不阻塞台账
        return repr(args)


def _clip_arguments(value: Any, limit: int = 2000) -> dict[str, Any]:
    """把步骤参数裁成可落 checkpoint 的小对象（只保 JSON 可表达的形态）。

    断点续跑不能只有参数指纹：重启后模型需要知道失败步骤当时到底传了什么，
    才能“改参数重试”而不是重新猜。这里不存业务大字段，超过 limit 的只留
    截断标记；非 JSON 值一律丢弃，避免 checkpoint 反序列化失败。
    """
    if not isinstance(value, (dict, list)):
        return {}
    try:
        encoded = json.dumps(value, ensure_ascii=False, default=str)
    except Exception:  # noqa: BLE001 - 不可序列化的参数不落快照
        return {}
    if len(encoded) <= limit:
        try:
            decoded = json.loads(encoded)
            return decoded if isinstance(decoded, dict) else {"value": decoded}
        except (TypeError, ValueError):
            return {}
    return {"_truncated": encoded[:limit], "_reason": f"内容超过 {limit} 字符"}


def _clip_result(value: Any, limit: int = 1200) -> dict[str, Any]:
    """把步骤成功回执裁成可落 checkpoint 的小对象；非对象包成 value。"""
    if value is None:
        return {}
    if not isinstance(value, (dict, list)):
        value = {"value": value}
    return _clip_arguments(value, limit)



#: 步骤回执引用：``{{steps.<id>.result.<path>}}``（也支持 error/errorCode/ok）。
#: 只读回执字段，不执行任何表达式；路径按 dict key / list 下标逐段取。
_PLAN_REF_RE = re.compile(
    r"\{\{\s*steps\.([^.\s{}]+)\.(result|error|errorCode|ok)"
    r"((?:\.[^.\s{}]+)*)\s*\}\}"
)

_PLAN_REF_FIELDS = frozenset({"result", "error", "errorCode", "ok"})


def extract_plan_refs(value: Any) -> set[str]:
    """收集参数里引用到的步骤 id（含嵌套对象/数组）。"""
    refs: set[str] = set()

    def _walk(node: Any) -> None:
        if isinstance(node, str):
            for match in _PLAN_REF_RE.finditer(node):
                refs.add(match.group(1))
        elif isinstance(node, list):
            for item in node:
                _walk(item)
        elif isinstance(node, dict):
            for item in node.values():
                _walk(item)

    _walk(value)
    return refs


def _resolve_path(value: Any, path: str) -> tuple[bool, Any]:
    """按 ``.a.0.b`` 逐段取值；取不到返回 (False, None)，不抛异常。"""
    current = value
    for token in [part for part in path.split(".") if part]:
        if isinstance(current, dict):
            if token not in current:
                return False, None
            current = current[token]
        elif isinstance(current, list):
            try:
                index = int(token)
            except (TypeError, ValueError):
                return False, None
            if index < 0 or index >= len(current):
                return False, None
            current = current[index]
        else:
            return False, None
    return True, current


def resolve_step_arguments(
    arguments: Any,
    step_results: dict[str, dict[str, Any]],
) -> tuple[Any, list[str]]:
    """把步骤参数里的步骤回执占位符解析成真实结果。

    占位符形如 ``{{steps.<id>.result.<path>}}``，也支持 ``error`` /
    ``errorCode`` / ``ok``（失败补偿步骤用）。返回 ``(resolved, errors)``；
    errors 非空时调用方不得执行该步。只用前序步骤的**真实回执**，不查模型
    历史、不做表达式求值：
    - 引用的步骤不存在 / 尚未执行 / 回执缺字段 ⇒ 明确报错；
    - 引用失败步骤的 ``result`` ⇒ 报错（失败步骤没有可信 result）；
    - 整串只有一个占位符时保留原类型（对象/数字都能直接传），
      混在文本里的占位符只接受标量。
    """
    errors: list[str] = []

    def _walk(node: Any) -> Any:
        if isinstance(node, list):
            return [_walk(item) for item in node]
        if isinstance(node, dict):
            return {key: _walk(value) for key, value in node.items()}
        if not isinstance(node, str) or "{{" not in node:
            return node
        matches = list(_PLAN_REF_RE.finditer(node))
        if not matches:
            return node
        whole = len(matches) == 1 and matches[0].span() == (0, len(node))

        def _one(match: re.Match[str]) -> Any:
            step_id, field_name, path = match.group(1), match.group(2), match.group(3)
            record = step_results.get(step_id)
            if not isinstance(record, dict):
                errors.append(f"引用的步骤 {step_id} 不存在或尚未执行")
                return match.group(0)
            if field_name not in _PLAN_REF_FIELDS:
                errors.append(f"步骤 {step_id} 不支持引用字段 {field_name}")
                return match.group(0)
            if field_name == "result" and record.get("ok") is False:
                errors.append(f"步骤 {step_id} 未成功，不能引用它的 result")
                return match.group(0)
            if field_name not in record:
                errors.append(f"步骤 {step_id} 的回执缺少字段 {field_name}")
                return match.group(0)
            found, value = _resolve_path(record.get(field_name), path)
            if not found:
                errors.append(
                    f"引用 {match.group(0)} 无法解析（路径不存在）"
                )
                return match.group(0)
            return value

        if whole:
            return _one(matches[0])
        pieces: list[str] = []
        cursor = 0
        for match in matches:
            value = _one(match)
            if isinstance(value, (dict, list)):
                errors.append(
                    f"引用 {match.group(0)} 是对象/数组，只能作为整个参数值使用"
                )
                value = match.group(0)
            pieces.append(node[cursor : match.start()])
            pieces.append("" if value is None else str(value))
            cursor = match.end()
        pieces.append(node[cursor:])
        return "".join(pieces)

    resolved = _walk(arguments)
    return resolved, errors


def _safe_non_negative_int(value: Any, default: int = 0) -> int:
    try:
        return max(0, int(value))
    except (TypeError, ValueError):
        return default


@dataclass
class PlanStepState:
    index: int
    step_id: str
    tool: str
    args_key: str = ""
    arguments: dict[str, Any] = field(default_factory=dict)
    result: dict[str, Any] = field(default_factory=dict)
    depends_on: tuple[str, ...] = ()
    status: str = _PENDING
    attempts: int = 0
    error: str = ""

    def to_dict(self) -> dict[str, Any]:
        return {
            "index": self.index,
            "id": self.step_id,
            "tool": self.tool,
            "args_key": self.args_key,
            "arguments": self.arguments,
            "result": self.result,
            "depends_on": list(self.depends_on),
            "status": self.status,
            "attempts": self.attempts,
            "error": self.error,
        }


@dataclass
class PlanIssue:
    kind: str
    step_id: str
    tool: str
    detail: str
    attempts: int = 0
    arguments: dict[str, Any] = field(default_factory=dict)



@dataclass
class PlanLedger:
    """一次 run 内的计划状态。同一 run 重置，不跨用户/会话共享。"""

    goal: str = ""
    generation: int = 0
    steps: list[PlanStepState] = field(default_factory=list)
    registered_at: int = 0

    def register(self, raw_steps: Iterable[Any], *, generation: int = 0) -> list[str]:
        """登记一份新计划；返回结构性错误（空表=成功）。

        新计划整体替换旧计划：模型重规划是合法动作，不能让上一版的失败
        永久压住这一版。旧版状态仍可通过 ``generation`` 与日志追溯。
        """
        parsed: list[PlanStepState] = []
        errors: list[str] = []
        seen: set[str] = set()
        for index, raw in enumerate(raw_steps):
            if not isinstance(raw, dict):
                errors.append(f"step[{index}] 不是对象")
                continue
            step_id = str(raw.get("id") or f"step-{index + 1}").strip()
            tool = str(raw.get("tool") or "").strip()
            if not step_id:
                errors.append(f"step[{index}] 缺少 id")
                continue
            if step_id in seen:
                errors.append(f"step[{index}] id 重复: {step_id}")
                continue
            if not tool:
                errors.append(f"step[{index}] 缺少 tool")
                continue
            deps_raw = raw.get("depends_on")
            deps = (
                tuple(
                    str(item).strip()
                    for item in deps_raw
                    if isinstance(item, str) and item.strip()
                )
                if isinstance(deps_raw, list)
                else ()
            )
            seen.add(step_id)
            parsed.append(
                PlanStepState(
                    index=index,
                    step_id=step_id,
                    tool=tool,
                    args_key=_args_key(raw.get("arguments") or {}),
                    arguments=_clip_arguments(raw.get("arguments") or {}),
                    depends_on=deps,
                )
            )
        if errors:
            # 新计划结构不合法时清空旧账：不能让上一版的 pending 继续代表
            # “当前计划”，否则收尾守卫会对着已经作废的计划喊缺口。
            self.steps = []
            return errors
        self.steps = parsed
        self.generation = max(0, generation)
        self.registered_at = len(parsed)
        return []

    def _find(self, *, step_id: str = "", tool: str = "", args: Any = None) -> PlanStepState | None:
        if step_id:
            for step in self.steps:
                if step.step_id == step_id:
                    return step
            return None
        candidates = [step for step in self.steps if step.tool == tool]
        if args is not None:
            key = _args_key(args)
            exact = [step for step in candidates if step.args_key == key]
            if exact:
                return exact[0]
        # 没有参数指纹时优先找还没成功的同名步骤，避免把补跑记到已成功项上。
        for step in candidates:
            if step.status not in _TERMINAL_OK:
                return step
        return candidates[0] if candidates else None

    def mark(
        self,
        *,
        ok: bool,
        tool: str = "",
        step_id: str = "",
        args: Any = None,
        error: str = "",
        result: Any = None,
        count_attempts: bool = True,
    ) -> PlanStepState | None:
        """标记一步终态；找不到对应步骤返回 None（独立动作不硬塞进计划）。

        ``count_attempts=False`` 用于“执行器已经逐步记过一次、收尾只刷新结果”的
        场景，避免同一回合把 attempts 加两次、把“已重试 2 次”的提示提前打满。
        """
        step = self._find(step_id=step_id, tool=tool, args=args)
        if step is None:
            return None
        if count_attempts:
            step.attempts += 1
        step.status = _SUCCEEDED if ok else _FAILED
        if ok and result is not None:
            step.result = _clip_result(result)
        if error:
            step.error = error[:500]
        return step

    def mark_result_items(
        self, items: Iterable[Any], *, count_attempts: bool = True
    ) -> None:
        """按 ``run_tool_plan`` 内层 results 标记；id 优先，缺失时按顺序对位。"""
        item_list = list(items)
        for index, item in enumerate(item_list):
            if not isinstance(item, dict):
                continue
            step_id = str(item.get("id") or "").strip()
            tool = str(item.get("tool") or "").strip()
            ok = bool(item.get("ok"))
            error = str(item.get("error") or item.get("errorCode") or "")
            if not step_id and index < len(self.steps):
                step = self.steps[index]
                if count_attempts:
                    step.attempts += 1
                step.status = _SUCCEEDED if ok else _FAILED
                if ok and item.get("result") is not None:
                    step.result = _clip_result(item.get("result"))
                if error:
                    step.error = error[:500]
                continue
            if step_id:
                self.mark(
                    ok=ok,
                    step_id=step_id,
                    tool=tool,
                    error=error,
                    result=item.get("result"),
                    count_attempts=count_attempts,
                )

    def resolve_external(self, *, tool: str, args: Any, ok: bool, error: str = "") -> bool:
        """独立工具调用成功后，把计划里同名未成功步骤视为已补上。

        这是“模型没有重规划、但用一次单独调用修好了失败步骤”的合法路径；
        只认同名工具，且只在成功时清账，失败不会把别的步骤误标成功。
        """
        if not ok:
            return False
        step = self._find(tool=tool, args=args)
        if step is None or step.status in _TERMINAL_OK:
            return False
        step.attempts += 1
        step.status = _SUCCEEDED
        step.error = ""
        return True

    def audit(self) -> list[PlanIssue]:
        """返回未收口项；空表=计划已全部成功或本 run 没有计划。"""
        issues: list[PlanIssue] = []
        for step in self.steps:
            if step.status in _TERMINAL_OK:
                continue
            if step.status == _SKIPPED:
                issues.append(
                    PlanIssue(
                        "skipped",
                        step.step_id,
                        step.tool,
                        step.error or "依赖失败被跳过",
                        step.attempts,
                        step.arguments,
                    )
                )
            elif step.status == _FAILED:
                issues.append(
                    PlanIssue(
                        "failed",
                        step.step_id,
                        step.tool,
                        step.error or "执行失败",
                        step.attempts,
                        step.arguments,
                    )
                )
            else:
                issues.append(
                    PlanIssue(
                        "pending",
                        step.step_id,
                        step.tool,
                        "尚未执行或未拿到成功回执",
                        step.attempts,
                        step.arguments,
                    )
                )
        return issues

    def summary(self) -> dict[str, Any]:
        counts: dict[str, int] = {}
        for step in self.steps:
            counts[step.status] = counts.get(step.status, 0) + 1
        return {
            "goal": self.goal,
            "generation": self.generation,
            "planned": len(self.steps),
            "status_counts": counts,
            "steps": [step.to_dict() for step in self.steps],
        }

    def to_dict(self) -> dict[str, Any]:
        """可落 checkpoint 的完整快照（含参数指纹与失败原因）。

        ``summary`` 是给人看的读数，不带 args_key；本方法用于断点续跑，
        必须把“为什么失败、重试过几次”一起带走，否则续跑只能看到 pending。
        """
        return {
            "goal": self.goal,
            "generation": self.generation,
            "registered_at": self.registered_at,
            "steps": [
                {
                    "index": step.index,
                    "id": step.step_id,
                    "tool": step.tool,
                    "args_key": step.args_key,
                    "arguments": step.arguments,
                    "result": step.result,
                    "depends_on": list(step.depends_on),
                    "status": step.status,
                    "attempts": step.attempts,
                    "error": step.error,
                }
                for step in self.steps
            ],
        }

    @classmethod
    def from_dict(cls, data: Any) -> PlanLedger:
        """从 checkpoint 快照恢复；坏数据一律返回空账，不半信半疑。"""
        if not isinstance(data, dict):
            return cls()
        raw_steps = data.get("steps")
        if not isinstance(raw_steps, list):
            return cls()
        steps: list[PlanStepState] = []
        for index, item in enumerate(raw_steps):
            if not isinstance(item, dict):
                continue
            step_id = str(item.get("id") or "").strip()
            tool = str(item.get("tool") or "").strip()
            if not step_id or not tool:
                continue
            status = str(item.get("status") or _PENDING)
            if status not in {_PENDING, _RUNNING, _SUCCEEDED, _FAILED, _SKIPPED}:
                status = _PENDING
            deps_raw = item.get("depends_on")
            deps = (
                tuple(str(dep).strip() for dep in deps_raw if str(dep).strip())
                if isinstance(deps_raw, list)
                else ()
            )
            steps.append(
                PlanStepState(
                    index=index,
                    step_id=step_id,
                    tool=tool,
                    args_key=str(item.get("args_key") or ""),
                    arguments=_clip_arguments(item.get("arguments") or {}),
                    result=_clip_result(item.get("result") or {}),
                    depends_on=deps,
                    status=status,
                    attempts=_safe_non_negative_int(item.get("attempts")),
                    error=str(item.get("error") or "")[:500],
                )
            )
        return cls(
            goal=str(data.get("goal") or ""),
            generation=_safe_non_negative_int(data.get("generation")),
            steps=steps,
            registered_at=_safe_non_negative_int(
                data.get("registered_at"), len(steps)
            ),
        )


def plan_batches(steps: Iterable[Any]) -> tuple[list[list[str]], list[str]]:
    """把计划排成拓扑波次；返回 ``(batches, errors)``。

    - 无 ``depends_on`` 的步骤各自成批（调用方仍可按原 parallel 语义合并）；
    - 有依赖时，同一批内的步骤互不依赖，可并行；
    - 重复 id / 未知依赖 / 环一律整单拒绝，不做“跳过坏步骤继续跑”的静默降级。
    """
    parsed: list[tuple[str, tuple[str, ...]]] = []
    errors: list[str] = []
    seen: set[str] = set()
    for index, raw in enumerate(steps):
        if not isinstance(raw, dict):
            errors.append(f"step[{index}] 不是对象")
            continue
        step_id = str(raw.get("id") or f"step-{index + 1}").strip()
        if not step_id:
            errors.append(f"step[{index}] 缺少 id")
            continue
        if step_id in seen:
            errors.append(f"step[{index}] id 重复: {step_id}")
            continue
        seen.add(step_id)
        deps_raw = raw.get("depends_on")
        deps = (
            tuple(
                str(item).strip()
                for item in deps_raw
                if isinstance(item, str) and item.strip()
            )
            if isinstance(deps_raw, list)
            else ()
        )
        for dep in deps:
            if dep == step_id:
                errors.append(f"step[{index}] 不能依赖自己: {step_id}")
        parsed.append((step_id, deps))
    if errors:
        return [], errors

    known = {step_id for step_id, _ in parsed}
    for step_id, deps in parsed:
        for dep in deps:
            if dep not in known:
                errors.append(f"step {step_id} 依赖未知步骤: {dep}")
    if errors:
        return [], errors

    remaining = dict(parsed)
    resolved: set[str] = set()
    batches: list[list[str]] = []
    while remaining:
        ready = [
            step_id
            for step_id, deps in remaining.items()
            if all(dep in resolved for dep in deps)
        ]
        if not ready:
            errors.append("计划依赖存在环，无法排序: " + "、".join(sorted(remaining)))
            return [], errors
        batches.append(ready)
        for step_id in ready:
            resolved.add(step_id)
            remaining.pop(step_id, None)
    return batches, errors


def build_plan_nudge(
    issues: list[PlanIssue],
    *,
    max_items: int = 5,
    retry_limit: int = 2,
    completed: Iterable[PlanStepState] | None = None,
) -> str:
    """把未收口项写成一条可执行的补步提示（不替模型编业务答案）。"""
    if not issues:
        return ""
    lines = [
        "【计划未收口】你提交的多步计划还没全部成功，不能直接总结为已完成。",
        f"未收口 {len(issues)} 步：",
    ]
    for issue in issues[:max_items]:
        detail = f"：{issue.detail}" if issue.detail else ""
        try:
            arg_text = json.dumps(issue.arguments, ensure_ascii=False, default=str)
        except Exception:  # noqa: BLE001 - 提示层不能因参数坏掉整条
            arg_text = ""
        arg_note = f"；参数 {arg_text[:240]}" if arg_text and arg_text != "{}" else ""
        retry_note = (
            f"；已重试 {issue.attempts} 次，禁止原样重试"
            if issue.attempts >= retry_limit
            else ""
        )
        lines.append(
            f"- {issue.step_id} · {issue.tool}（{issue.kind}）{detail}{arg_note}{retry_note}"
        )
    if len(issues) > max_items:
        lines.append(f"- 其余 {len(issues) - max_items} 步同类")
    succeeded = [
        step for step in (completed or []) if step.status == _SUCCEEDED
    ][:3]
    if succeeded:
        lines.append("已完成、不要重做的步骤：")
        for step in succeeded:
            try:
                result_text = json.dumps(step.result, ensure_ascii=False, default=str)
            except Exception:  # noqa: BLE001
                result_text = ""
            result_note = (
                f"；结果 {result_text[:180]}"
                if result_text and result_text != "{}"
                else ""
            )
            lines.append(f"- {step.step_id} · {step.tool}{result_note}")
    lines.append(
        "下一轮只做一件最必要的事：修参数重试失败步骤、换等价工具、或先补依赖步骤；"
        "若确实无法完成，明确说明缺什么，不要把未执行写成已完成。"
    )
    return "\n".join(lines)


_CONTINUATION_MARKERS = (
    "继续",
    "接着",
    "然后",
    "下一步",
    "还没",
    "刚才",
    "补上",
    "收尾",
    "完成它",
    "剩下",
    "其余",
    "未完",
    "没做完",
)


def _bigrams(text: str) -> set[str]:
    clean = "".join(ch for ch in text if ch.isalnum())
    return {clean[i : i + 2] for i in range(max(0, len(clean) - 1))}


def should_restore_plan(goal: str, task_text: str | None) -> bool:
    """新用户轮是否该继承上一轮未收口的计划。

    只在“明确说继续/补上”或新旧目标有至少两个二字片段重合时继承；
    新开一个无关任务时不拿旧计划压人，避免把旧失败当成当前缺口。
    """
    value = (task_text or "").strip()
    if not goal.strip() or not value:
        return False
    if any(marker in value for marker in _CONTINUATION_MARKERS):
        return True
    return len(_bigrams(goal) & _bigrams(value)) >= 2
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
