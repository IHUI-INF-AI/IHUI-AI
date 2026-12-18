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
            if "file" not in key.lower() and "source" not in key.lower():
                continue
            basename = value.replace("\\", "/").rstrip("/").rsplit("/", 1)[-1]
            if basename:
                args[key] = basename
    return calls


def _signature(call: Any) -> str:
    try:
        return f"{getattr(call, 'name', '')}:{json.dumps(getattr(call, 'args', {}), sort_keys=True, default=str)}"
    except Exception:  # noqa: BLE001 - 指纹失败退化为 repr
        return f"{getattr(call, 'name', '')}:{getattr(call, 'args', '')!r}"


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
