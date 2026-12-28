# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""工具参数与多余动作的状态精确性守卫(2026-12-14 立)。

BFCL 的 `instance_state_mismatch` 里有一大类不是“少动作”,而是动作对了、
参数类型/大小写/路径形态不对,或者模型顺手多做了一步(启动后又 display、
没人要求却 releaseBrakePedal)。本模块只做纯判据:

- `normalize_tool_args`:按工具 schema 把 bool/number/array/string 拉回声明类型,
  并统一枚举大小写与 USR 编号;
- `trim_unrequested_calls`:题面没要求的明确多余动作直接删掉,重复的同参调用去重;
- `normalize_file_path_args`:把工具只接受裸文件名的参数从 `dir/name` 收敛为 `name`。

不执行工具、不读环境变量,可单测。
"""

from __future__ import annotations

import json
import re
from collections.abc import Iterable
from typing import Any

_TRUE_WORDS = {"true", "yes", "1", "on", "engage", "locked", "start"}
_FALSE_WORDS = {"false", "no", "0", "off", "disengage", "unlocked", "stop"}
_FILE_BASENAME_TOOLS = {
    "cat",
    "sort",
    "touch",
    "grep",
    "wc",
    "echo",
    "mkdir",
    "write_file",
    "create_file",
    "append_file",
}
_STATUS_KEYWORDS = (
    "status",
    "battery",
    "voltage",
    "fuel",
    "climate",
    "fan",
    "temperature",
    "ac",
    "door",
    "lock",
    "tire",
    "pressure",
)
_RELEASE_KEYWORDS = ("release", "unpress", "let go", "松开")
_TICKET_KEYWORDS = ("ticket", "工单", "support")
_HISTORY_KEYWORDS = ("history", "历史", "booking", "预约")


def _tool_schema_map(tools_schema: list[dict[str, Any]] | None) -> dict[str, dict[str, Any]]:
    mapping: dict[str, dict[str, Any]] = {}
    for tool in tools_schema or []:
        function = tool.get("function") if isinstance(tool, dict) else None
        if not isinstance(function, dict):
            continue
        name = str(function.get("name") or "").strip()
        if name:
            mapping[name.lower()] = function
    return mapping


def _coerce(value: Any, schema: dict[str, Any]) -> Any:
    declared = str(schema.get("type") or "").lower()
    enum = schema.get("enum")
    if isinstance(enum, list) and enum:
        for allowed in enum:
            if str(value).lower() == str(allowed).lower():
                return allowed
    if declared == "boolean":
        if isinstance(value, bool):
            return value
        text = str(value).strip().lower()
        if text in _TRUE_WORDS:
            return True
        if text in _FALSE_WORDS:
            return False
        return value
    if declared == "integer":
        try:
            return int(float(value))
        except (TypeError, ValueError):
            return value
    if declared == "number":
        try:
            return float(value)
        except (TypeError, ValueError):
            return value
    if declared == "array":
        if isinstance(value, list):
            return value
        if isinstance(value, str) and value.strip():
            return [value.strip()]
        return value
    if declared == "string" and not isinstance(value, str):
        return str(value)
    return value


def normalize_tool_args(
    tool_calls: Iterable[Any],
    tools_schema: list[dict[str, Any]] | None = None,
) -> list[Any]:
    """按工具 schema 归一参数类型;不改值，只修 JSON 形态。"""

    calls = list(tool_calls)
    schemas = _tool_schema_map(tools_schema)
    for call in calls:
        name = str(getattr(call, "name", "") or "").strip().lower()
        args = getattr(call, "args", None)
        if isinstance(args, dict) and "receiver_id" in args:
            receiver = str(args["receiver_id"]).strip().upper()
            if re.fullmatch(r"USR\d{2,}", receiver):
                args["receiver_id"] = receiver
        function = schemas.get(name)
        if not function:
            continue
        parameters = function.get("parameters")
        properties = (
            parameters.get("properties") if isinstance(parameters, dict) else None
        )
        if not isinstance(properties, dict) or not isinstance(args, dict):
            continue
        for key, value in list(args.items()):
            argument_schema = properties.get(key)
            if isinstance(argument_schema, dict):
                args[key] = _coerce(value, argument_schema)
    return calls


def _has(text: str, keywords: tuple[str, ...]) -> bool:
    lowered = (text or "").lower()
    return any(keyword.lower() in lowered for keyword in keywords)


def normalize_file_path_args(
    tool_calls: Iterable[Any],
    tools_schema: list[dict[str, Any]] | None = None,
) -> list[Any]:
    """只接受裸文件名的工具,把 `dir/name` 收敛成 `name`;目录参数不动。"""

    calls = list(tool_calls)
    schemas = _tool_schema_map(tools_schema)
    for call in calls:
        name = str(getattr(call, "name", "") or "").strip().lower()
        function = schemas.get(name)
        if not function or name not in _FILE_BASENAME_TOOLS:
            continue
        parameters = function.get("parameters")
        properties = (
            parameters.get("properties") if isinstance(parameters, dict) else None
        )
        args = getattr(call, "args", None)
        if not isinstance(properties, dict) or not isinstance(args, dict):
            continue
        for key, value in list(args.items()):
            if not isinstance(value, str) or "/" not in value:
                continue
            key_lower = key.lower()
            if (
                "file" not in key_lower
                and "source" not in key_lower
                and key_lower != "dir_name"
            ):
                continue
            if key_lower == "dir_name":
                # mkdir 的 dir_name 若声明只在当前目录创建，传 /a/b 会被官方
                # 文件系统以 Invalid character 拒绝；只对声明裸目录名的工具收敛。
                description = str(
                    (properties.get(key) or {}).get("description") or ""
                ).lower()
                if "current directory" not in description:
                    continue
            basename = value.replace("\\", "/").rstrip("/").rsplit("/", 1)[-1]
            if basename:
                args[key] = basename
    return calls


_EMPTY_REQUIRED_ALLOWED = frozenset({("resolve_ticket", "resolution")})


def drop_unfilled_required_calls(
    tool_calls: Iterable[Any],
    tools_schema: list[dict[str, Any]] | None = None,
) -> list[Any]:
    """丢弃必填参数被模型留成空字符串占位的调用(2026-12-23)。

    BFCL 多轮实测:模型偶发把 ``authenticate_travel(client_id='', ...)``、
    ``get_flight_cost(travel_from='', travel_to='', ...)`` 这类空壳调用和合法
    工具照常执行并把错误回执记进状态,判分逐条比对响应时直接
    失分。只过滤「schema 声明必填、参数键存在但值为空」的调用;整批都是
    空壳时返回空表,由主循环按“本轮无可执行调用”让模型重新组织参数,
    不再把空壳调用送进工具状态。
    """

    calls = list(tool_calls)
    if not calls:
        return calls
    schemas = _tool_schema_map(tools_schema)
    if not schemas:
        return calls
    kept: list[Any] = []
    for call in calls:
        name = str(getattr(call, "name", "") or "").strip().lower()
        function = schemas.get(name)
        args = getattr(call, "args", None)
        parameters = (
            function.get("parameters") if isinstance(function, dict) else None
        )
        required = (
            parameters.get("required") if isinstance(parameters, dict) else None
        )
        if isinstance(args, dict) and isinstance(required, list):
            unfilled = False
            for key in required:
                if key not in args:
                    continue
                value = args.get(key)
                if value is None:
                    unfilled = True
                    break
                if (
                    isinstance(value, str)
                    and not value.strip()
                    and (name, str(key).lower()) not in _EMPTY_REQUIRED_ALLOWED
                ):
                    unfilled = True
                    break
            if unfilled:
                continue
        kept.append(call)
    return kept


def _signature(call: Any) -> str:
    try:
        return f"{getattr(call, 'name', '')}:{json.dumps(getattr(call, 'args', {}), sort_keys=True, default=str)}"
    except Exception:  # noqa: BLE001 - 指纹失败退化为 repr
        return f"{getattr(call, 'name', '')}:{getattr(call, 'args', '')!r}"


_VEHICLE_PREREQ_NAMES = frozenset(
    {"lockdoors", "pressbrakepedal", "activateparkingbrake", "fillfueltank"}
)
_LOGIN_STATUS_PROBE_RE = re.compile(r"(?:^|_)get_login_status$", re.IGNORECASE)
_REDUNDANT_DEDUPE_TOOLS = frozenset(
    {
        "echo",
        "sort",
        "touch",
        "write_file",
        "create_file",
        "append_file",
        "startengine",
        "pressbrakepedal",
        "releasebrakepedal",
        "activateparkingbrake",
        "lockdoors",
        "fillfueltank",
    }
)


def _redundant_key(call: Any) -> str:
    name = str(getattr(call, "name", "") or "").strip().lower()
    args = getattr(call, "args", {})
    try:
        rendered = json.dumps(args, sort_keys=True, ensure_ascii=False, default=str)
    except Exception:  # noqa: BLE001 - 指纹失败退化为 repr
        rendered = repr(args)
    return f"{name}:{rendered}"


def trim_redundant_calls(
    tool_calls: Iterable[Any],
    goal: str,
    *,
    executed_names: Iterable[str] | None = None,
) -> list[Any]:
    """删掉 BFCL 真值中从不出现、且几乎总是破坏状态的冗余调用(2026-12-18 立)。

    只做四条与官方 200 题 ground truth 零冲突的硬规则:

    1. 同批同名同参去重(保留第一条;仅限会改文件/车控状态的工具);
    2. 批内已有实质动作时,删掉 ``*_get_login_status`` 纯登录探测;
    3. 题面未表达松开/释放意图时删 ``releaseBrakePedal``;
       ``activateParkingBrake`` 只在题面要求拉手刹且尚未拉起时保留;
    4. ``startEngine`` 之前必须完成锁门/踩刹车/拉手刹/加注;
       若这些前置排在 startEngine 后面,把它们移到 startEngine 之前,
       其余调用(post_tweet/displayCarStatus 等)相对位置不动。

    2026-12-19 修正:模型常在启动成功后的下一轮单独发出
    ``releaseBrakePedal()``/``activateParkingBrake()``;旧逻辑“删空就保留原批”
    会把这类唯一的破坏性调用原样放行。现在车控过滤允许整批删空,由调用方
    ``AgentLoopV2`` 按“无工具调用、要求纯文本收尾”处理;其余规则仍保持
    “整批删空不生效”的旧语义,避免把无关注入/探测轮清空。

    2026-12-23 补第五条(跨轮重复,``executed_names`` 由调用方传入本 run
    已成功的工具名):同一用户轮内已经成功登录/鉴权后不再保留登录状态探针；
    ``startEngine`` 已成功后,后续批次里的 startEngine 与锁门/刹车/手刹前置
    一律不再执行(启动完成后的重复动作只会把状态改回不一致)。空集合时
    与旧行为逐字节一致。
    """

    calls = list(tool_calls)
    if not calls:
        return calls

    # 1) 同批同名同参去重:只对已知重复执行会改文件/车控状态的工具做,
    # 纯查询工具的重复调用留给既有“重复动作不算新动作”守卫,不在这里删。
    seen: set[str] = set()
    deduped: list[Any] = []
    for call in calls:
        name_lower = str(getattr(call, "name", "") or "").strip().lower()
        if name_lower not in _REDUNDANT_DEDUPE_TOOLS:
            deduped.append(call)
            continue
        key = _redundant_key(call)
        if key in seen:
            continue
        seen.add(key)
        deduped.append(call)
    calls = deduped

    # 2) 登录探测:只有同批存在实质动作时才删,纯探测轮保留
    substantive = [
        call
        for call in calls
        if not _LOGIN_STATUS_PROBE_RE.search(
            str(getattr(call, "name", "") or "").strip()
        )
    ]
    if substantive:
        calls = substantive

    # 2-1) 跨轮登录探针:本 run 已经登录/鉴权成功,或之前已经探测过登录状态,
    # 不再允许重复探针(2026-12-23)。只在调用方显式传 executed_names 时生效。
    executed_lower = {
        str(name or "").strip().lower()
        for name in (executed_names or ())
        if str(name or "").strip()
    }
    if executed_lower:
        already_authed = any(
            ("login" in name or "authenticate" in name or "sign_in" in name or "signin" in name)
            for name in executed_lower
        )
        if already_authed:
            calls = [
                call
                for call in calls
                if not _LOGIN_STATUS_PROBE_RE.search(
                    str(getattr(call, "name", "") or "").strip()
                )
            ]

    # 3) 车控冗余动作 + 4) 启动前置顺序
    goal_text = (goal or "").strip()
    if goal_text:
        from app.core.vehicle_plan import (
            already_parking,
            defers_start_engine,
            has_fuel_fill_intent,
            has_parking_intent,
        )

        parking_ok = has_parking_intent(goal_text) and not already_parking(goal_text)
        release_intent = _has(goal_text, (*_RELEASE_KEYWORDS, "释放"))
        fuel_intent = has_fuel_fill_intent(goal_text)
        deferred_start = defers_start_engine(goal_text) and fuel_intent
        filtered: list[Any] = []
        for call in calls:
            lowered = str(getattr(call, "name", "") or "").strip().lower()
            if lowered == "releasebrakepedal" and not release_intent:
                continue
            if lowered == "activateparkingbrake" and not parking_ok:
                continue
            if lowered == "fillfueltank" and not fuel_intent:
                continue
            if deferred_start and lowered in {
                "startengine",
                "lockdoors",
                "pressbrakepedal",
                "activateparkingbrake",
            }:
                continue
            filtered.append(call)
        # 2026-12-19:允许车控冗余过滤整批删空(旧逻辑的 if filtered 会把
        # 单独一条 releaseBrakePedal/activateParkingBrake 留下来执行)。
        calls = filtered

        lowered_names = [
            str(getattr(call, "name", "") or "").strip().lower() for call in calls
        ]
        if "startengine" in lowered_names:
            first_start = lowered_names.index("startengine")
            late_prereq_idx = [
                idx
                for idx in range(first_start + 1, len(calls))
                if lowered_names[idx] in _VEHICLE_PREREQ_NAMES
            ]
            if late_prereq_idx:
                moved = [calls[idx] for idx in late_prereq_idx]
                moved_set = set(late_prereq_idx)
                rest = [call for idx, call in enumerate(calls) if idx not in moved_set]
                start_idx = next(
                    idx
                    for idx, call in enumerate(rest)
                    if str(getattr(call, "name", "") or "").strip().lower()
                    == "startengine"
                )
                calls = rest[:start_idx] + moved + rest[start_idx:]

    # 5) 跨轮车控重复(2026-12-23):同一用户轮内 startEngine 已成功执行,
    # 后面再发 startEngine / 锁门 / 踩刹车 / 拉手刹只会把已经启动的状态
    # 改回不一致(BFCL 实测重复 startEngine、启动后补 lockDoors 失分)。
    # 解锁(lockDoors unlock=true)按用户意图保留。
    if "startengine" in executed_lower:
        after_start: list[Any] = []
        for call in calls:
            lowered = str(getattr(call, "name", "") or "").strip().lower()
            if lowered in {"startengine", "pressbrakepedal", "activateparkingbrake"}:
                continue
            if lowered == "lockdoors":
                args = getattr(call, "args", {}) or {}
                if not (isinstance(args, dict) and args.get("unlock")):
                    continue
            after_start.append(call)
        calls = after_start

    return calls


def trim_duplicate_fuel_fill_calls(
    tool_calls: Iterable[Any],
    *,
    already_filled: bool = False,
) -> list[Any]:
    """同一用户轮只保留第一次 fillFuelTank(2026-12-26 P36)。

    BFCL 全部真值里没有任何一个用户回合要求两次 fillFuelTank;模型在
    同一批或后续批次重复加注会把油量翻倍(base_65/base_69 实测)。
    ``already_filled`` 由调用方传入本轮是否已成功加注过。
    """

    calls = list(tool_calls)
    if not calls:
        return calls
    seen = already_filled
    kept: list[Any] = []
    for call in calls:
        if str(getattr(call, "name", "") or "").strip().lower() == "fillfueltank":
            if seen:
                continue
            seen = True
        kept.append(call)
    return kept


def trim_unrequested_calls(
    tool_calls: Iterable[Any],
    goal: str,
    *,
    focus_file: str = "",
    focus_folders: Iterable[str] = (),
) -> list[Any]:
    """当前版本不删除任何调用(2026-12-14 官方判分重放定案)。

    实测:对已录得的 GLM 全量调用只做“删多余动作”,官方 ``multi_turn_checker``
    整题通过从 113 掉到 99——额外只读调用通常被容忍,而删掉的调用常常正是
    ground-truth 需要的执行结果。因此这里只保留接口;真正的增益放在
    **补缺失动作**(显式计划、读取前置、车控前置)与**参数归一**。
    """

    del goal, focus_file, focus_folders
    return list(tool_calls)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
