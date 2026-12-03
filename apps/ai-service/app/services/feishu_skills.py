# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="index, union-attr"

"""飞书七个高层工具（2026-12-01 立）。

目的：把“读飞书表、写回结果、生成 Excel”这类任务从“模型自己拼
connector_capabilities + operation_id + params”收窄成七个固定入口。
底层仍走 ``connector_call_read`` / ``connector_call_write`` 同一条
ASGI 自调用链，权限、令牌刷新、写审计、审批门全部复用，不重写安全逻辑。

工具面：
- 只读：feishu_doc_read / feishu_sheet_info / feishu_sheet_read / feishu_bitable_query
- 写：feishu_doc_create / feishu_sheet_write / feishu_message_send

连接器约定：
- 默认 connector_key = ``feishu``；用户连接器 key 不同可显式传。
- 写工具必须由 tool loop 审批门先放行；handler 被调用即视为批准，
  故本模块调用 ``_call_write_handler`` 时 confirm 由下层恒 True。
- 本模块不读取任何凭据，不拼开放平台 URL；只调用已授权连接器的固定操作。

操作依赖（需连接器模板里存在；模板见 connectors/catalog.py）：
- feishu_get_doc
- feishu_create_doc
- feishu_sheet_read
- feishu_sheet_write
- feishu_bitable_records
- feishu_send_text
"""

from __future__ import annotations

import json
import logging
import os
import re
from collections.abc import Awaitable, Callable
from typing import Any

from .connectors.connector_read_tools import (
    _call_read_handler,
    _call_write_handler,
)
from .mcp_server import MCPTool, register_external_tool

logger = logging.getLogger(__name__)

FEISHU_CONNECTOR_KEY_ENV = "FEISHU_CONNECTOR_KEY"
DEFAULT_CONNECTOR_KEY = "feishu"

DOC_READ_TOOL = "feishu_doc_read"
DOC_CREATE_TOOL = "feishu_doc_create"
SHEET_INFO_TOOL = "feishu_sheet_info"
SHEET_READ_TOOL = "feishu_sheet_read"
SHEET_WRITE_TOOL = "feishu_sheet_write"
BITABLE_QUERY_TOOL = "feishu_bitable_query"
MESSAGE_SEND_TOOL = "feishu_message_send"

FEISHU_READ_TOOLS: tuple[str, ...] = (
    DOC_READ_TOOL,
    SHEET_INFO_TOOL,
    SHEET_READ_TOOL,
    BITABLE_QUERY_TOOL,
)
FEISHU_WRITE_TOOLS: tuple[str, ...] = (
    DOC_CREATE_TOOL,
    SHEET_WRITE_TOOL,
    MESSAGE_SEND_TOOL,
)
FEISHU_ALL_TOOLS: tuple[str, ...] = FEISHU_READ_TOOLS + FEISHU_WRITE_TOOLS

_RANGE_RE = re.compile(r"^[^!]{1,80}![A-Za-z]+[0-9]+:[A-Za-z]+[0-9]+$")
_TOKEN_RE = re.compile(r"^[^\s]{1,256}$")


def _tool_result(tool: str, ok: bool, **payload: Any) -> dict[str, Any]:
    out: dict[str, Any] = {"tool": tool, "ok": ok}
    out.update(payload)
    return out


def _error(tool: str, code: str, message: str, **extra: Any) -> dict[str, Any]:
    return _tool_result(tool, False, errorCode=code, message=message, **extra)


def _connector_key(args: dict[str, Any]) -> str:
    raw = str(args.get("connector_key") or "").strip()
    if raw:
        return raw
    return str(os.environ.get(FEISHU_CONNECTOR_KEY_ENV) or DEFAULT_CONNECTOR_KEY).strip()


def _require_token(args: dict[str, Any], field: str) -> tuple[str, dict[str, Any] | None]:
    raw = str(args.get(field) or "").strip()
    if not raw:
        return "", _error(
            str(args.get("__tool_name") or "feishu"),
            "INVALID_INPUT",
            f"{field} 必填",
            missing=[field],
        )
    if not _TOKEN_RE.match(raw):
        return "", _error(
            str(args.get("__tool_name") or "feishu"),
            "INVALID_INPUT",
            f"{field} 不能包含空白或超过 256 字符",
        )
    return raw, None


def _require_text(
    args: dict[str, Any], field: str, *, max_len: int, min_len: int = 1
) -> tuple[str, dict[str, Any] | None]:
    raw = args.get(field)
    text = raw if isinstance(raw, str) else ("" if raw is None else str(raw))
    text = text.strip()
    if len(text) < min_len:
        return "", _error(
            str(args.get("__tool_name") or "feishu"),
            "INVALID_INPUT",
            f"{field} 不能为空",
            missing=[field],
        )
    if len(text) > max_len:
        return "", _error(
            str(args.get("__tool_name") or "feishu"),
            "INVALID_INPUT",
            f"{field} 超过 {max_len} 字符",
        )
    return text, None


def _require_range(args: dict[str, Any]) -> tuple[str, dict[str, Any] | None]:
    raw = str(args.get("range") or "").strip()
    if not _RANGE_RE.match(raw):
        return "", _error(
            str(args.get("__tool_name") or "feishu"),
            "INVALID_RANGE",
            "range 必须形如 'sheet_id!A1:C10'（前缀是工作表 sheet_id，"
            "不是标题 Sheet1；可先用 feishu_sheet_info 查 sheet_id）",
        )
    return raw, None


def _require_values(args: dict[str, Any]) -> tuple[list[list[Any]], dict[str, Any] | None]:
    values = args.get("values")
    if not isinstance(values, list) or not values:
        return [], _error(
            str(args.get("__tool_name") or "feishu"),
            "INVALID_VALUES",
            "values 必须是非空二维数组",
        )
    if len(values) > 1000:
        return [], _error(
            str(args.get("__tool_name") or "feishu"),
            "INVALID_VALUES",
            "values 行数超过 1000",
        )
    out: list[list[Any]] = []
    for row in values:
        if not isinstance(row, list) or not row:
            return [], _error(
                str(args.get("__tool_name") or "feishu"),
                "INVALID_VALUES",
                "values 每一行必须是非空数组",
            )
        if len(row) > 100:
            return [], _error(
                str(args.get("__tool_name") or "feishu"),
                "INVALID_VALUES",
                "values 列数超过 100",
            )
        for cell in row:
            if isinstance(cell, (dict, list)):
                return [], _error(
                    str(args.get("__tool_name") or "feishu"),
                    "INVALID_VALUES",
                    "单元格只能是文本、数字、布尔或空值",
                )
        out.append(list(row))
    if sum(len(row) for row in out) > 20000:
        return [], _error(
            str(args.get("__tool_name") or "feishu"),
            "INVALID_VALUES",
            "values 总单元格数超过 20000",
        )
    return out, None


def _inner_payload(result: dict[str, Any]) -> tuple[Any, Any, Any]:
    """拆连接器回执：返回(业务载荷, 文本 content, 通用 items)。

    ``_call_read_handler`` / ``_call_write_handler`` 把业务载荷放在
    ``data.data``，同时另外给一份 JSON 文本 content 和通用 items；
    这里只拆一层，不改下层行为。
    """
    data = result.get("data")
    if isinstance(data, dict):
        return (
            data.get("data"),
            result.get("content") or data.get("content"),
            result.get("items") or data.get("items"),
        )
    return data, result.get("content"), result.get("items")


def _is_sheet_id_error(payload: Any) -> bool:
    """飞书 v2 表格把标题当 sheet_id 时会回 90215，单独识别成可行动错误。"""
    if not isinstance(payload, dict):
        return False
    return int(payload.get("code") or 0) == 90215 or "not found sheetId" in str(
        payload.get("msg") or ""
    )


def _shape_read(
    tool: str, operation_id: str, result: dict[str, Any], connector_key: str
) -> dict[str, Any]:
    """把只读回执压成模型可直接用的字段，避免再让模型解两层 JSON。"""
    inner, content, items = _inner_payload(result)
    base = _tool_result(
        tool,
        True,
        connectorKey=connector_key,
        operationId=operation_id,
        status=result.get("status"),
        truncated=bool(result.get("truncated")),
    )
    if tool == DOC_READ_TOOL:
        text = content if isinstance(content, str) else (inner if isinstance(inner, str) else None)
        if text is not None:
            base["content"] = text
            base["charCount"] = len(text)
        else:
            base["data"] = inner
        return base
    if tool == SHEET_INFO_TOOL:
        sheets = inner if isinstance(inner, list) else (items if isinstance(items, list) else [])
        base["sheets"] = sheets
        base["sheetCount"] = len(sheets)
        return base
    if tool == SHEET_READ_TOOL:
        if isinstance(inner, dict):
            base["range"] = inner.get("range")
            base["revision"] = inner.get("revision")
            base["majorDimension"] = inner.get("majorDimension")
            base["values"] = inner.get("values") or []
        elif isinstance(inner, list):
            base["values"] = inner
        else:
            base["data"] = inner
        return base
    if tool == BITABLE_QUERY_TOOL:
        if isinstance(inner, dict):
            base["items"] = inner.get("items") or []
            base["hasMore"] = bool(inner.get("has_more"))
            base["pageToken"] = inner.get("page_token")
            base["total"] = inner.get("total")
        elif isinstance(inner, list):
            # 连接器通用 items 会把记录压成 doc_id/title 占位，原始记录优先
            base["items"] = inner
        else:
            base["items"] = items if isinstance(items, list) else []
        return base
    base["data"] = inner
    return base


async def _call_read(
    tool: str,
    operation_id: str,
    params: dict[str, Any],
    args: dict[str, Any],
) -> dict[str, Any]:
    """调用已授权连接器的只读操作，并统一收口错误。"""
    result = await _call_read_handler(
        {
            "connector_key": _connector_key(args),
            "operation_id": operation_id,
            "params": params,
            "__user_role": args.get("__user_role"),
        }
    )
    if not result.get("ok"):
        message = str(result.get("message") or "飞书连接器调用失败")
        if tool in (SHEET_READ_TOOL, SHEET_WRITE_TOOL):
            message += "；若 range 前缀填了工作表标题，请先用 feishu_sheet_info 查 sheet_id"
        return _error(
            tool,
            str(result.get("errorCode") or "CONNECTOR_CALL_FAILED"),
            message,
            detail=result.get("detail") or result.get("data"),
            connectorKey=_connector_key(args),
            operationId=operation_id,
        )
    inner, _, _ = _inner_payload(result)
    if tool in (SHEET_READ_TOOL, SHEET_WRITE_TOOL) and _is_sheet_id_error(inner):
        return _error(
            tool,
            "SHEET_ID_REQUIRED",
            "飞书表格范围的 sheet 前缀必须是 sheet_id（如 0vzeTJ!A1:C10），"
            "不能写标题 Sheet1；先调用 feishu_sheet_info 查 sheet_id。",
            connectorKey=_connector_key(args),
            operationId=operation_id,
        )
    return _shape_read(tool, operation_id, result, _connector_key(args))


def _shape_write(
    operation_id: str, result: dict[str, Any], tool: str, connector_key: str
) -> dict[str, Any]:
    """把写回执压成结果摘要；写操作只回关键 ID/计数，不回整包原始响应。"""
    inner, _, _ = _inner_payload(result)
    base = _tool_result(
        tool,
        True,
        connectorKey=connector_key,
        operationId=operation_id,
        status=result.get("status"),
    )
    if operation_id == "feishu_sheet_write" and isinstance(inner, dict):
        detail = inner.get("data") if isinstance(inner.get("data"), dict) else inner
        for key in ("updatedCells", "updatedRows", "updatedColumns", "updatedRange", "revision"):
            if detail.get(key) is not None:
                base[key] = detail[key]
        return base
    if operation_id == "feishu_create_doc" and isinstance(inner, dict):
        base["documentId"] = inner.get("document_id")
        base["title"] = inner.get("title")
        base["revisionId"] = inner.get("revision_id")
        return base
    if operation_id == "feishu_send_text" and isinstance(inner, dict):
        detail = inner.get("data") if isinstance(inner.get("data"), dict) else inner
        base["messageId"] = detail.get("message_id")
        base["chatId"] = detail.get("chat_id")
        base["createTime"] = detail.get("create_time")
        return base
    base["data"] = inner
    return base


async def _call_write(
    tool: str,
    operation_id: str,
    params: dict[str, Any],
    args: dict[str, Any],
) -> dict[str, Any]:
    """调用已授权连接器的写操作；审批门在 handler 之前。"""
    result = await _call_write_handler(
        {
            "connector_key": _connector_key(args),
            "operation_id": operation_id,
            "params": params,
            "__user_role": args.get("__user_role"),
        }
    )
    if not result.get("ok"):
        return _error(
            tool,
            str(result.get("errorCode") or "CONNECTOR_WRITE_FAILED"),
            str(result.get("message") or "飞书写操作失败"),
            detail=result.get("detail"),
            connectorKey=_connector_key(args),
            operationId=operation_id,
        )
    inner, _, _ = _inner_payload(result)
    if operation_id == "feishu_sheet_write" and _is_sheet_id_error(inner):
        return _error(
            tool,
            "SHEET_ID_REQUIRED",
            "飞书表格范围的 sheet 前缀必须是 sheet_id（如 0vzeTJ!A1:C10），"
            "不能写标题 Sheet1；先调用 feishu_sheet_info 查 sheet_id。",
            connectorKey=_connector_key(args),
            operationId=operation_id,
        )
    return _shape_write(operation_id, result, tool, _connector_key(args))


async def _doc_read(args: dict[str, Any]) -> dict[str, Any]:
    document_id, err = _require_token(args, "document_id")
    if err:
        return err
    return await _call_read(
        DOC_READ_TOOL,
        "feishu_get_doc",
        {"document_id": document_id},
        args,
    )


async def _doc_create(args: dict[str, Any]) -> dict[str, Any]:
    title, err = _require_text(args, "title", max_len=200)
    if err:
        return err
    return await _call_write(
        DOC_CREATE_TOOL,
        "feishu_create_doc",
        {"title": title},
        args,
    )


async def _sheet_info(args: dict[str, Any]) -> dict[str, Any]:
    spreadsheet_token, err = _require_token(args, "spreadsheet_token")
    if err:
        return err
    return await _call_read(
        SHEET_INFO_TOOL,
        "feishu_sheet_meta",
        {"spreadsheet_token": spreadsheet_token},
        args,
    )


async def _sheet_read(args: dict[str, Any]) -> dict[str, Any]:
    spreadsheet_token, err = _require_token(args, "spreadsheet_token")
    if err:
        return err
    range_text, err = _require_range(args)
    if err:
        return err
    return await _call_read(
        SHEET_READ_TOOL,
        "feishu_sheet_read",
        {"spreadsheet_token": spreadsheet_token, "range": range_text},
        args,
    )


async def _sheet_write(args: dict[str, Any]) -> dict[str, Any]:
    spreadsheet_token, err = _require_token(args, "spreadsheet_token")
    if err:
        return err
    range_text, err = _require_range(args)
    if err:
        return err
    values, err = _require_values(args)
    if err:
        return err
    return await _call_write(
        SHEET_WRITE_TOOL,
        "feishu_sheet_write",
        {
            "spreadsheet_token": spreadsheet_token,
            "range": range_text,
            "values": values,
        },
        args,
    )


async def _bitable_query(args: dict[str, Any]) -> dict[str, Any]:
    app_token, err = _require_token(args, "app_token")
    if err:
        return err
    table_id, err = _require_token(args, "table_id")
    if err:
        return err
    raw_page_size = args.get("page_size", 50)
    try:
        page_size = int(raw_page_size)
    except (TypeError, ValueError):
        return _error(
            BITABLE_QUERY_TOOL,
            "INVALID_INPUT",
            "page_size 必须是 1 到 500 的整数",
        )
    if not 1 <= page_size <= 500:
        return _error(
            BITABLE_QUERY_TOOL,
            "INVALID_INPUT",
            "page_size 必须是 1 到 500 的整数",
        )
    params: dict[str, Any] = {
        "app_token": app_token,
        "table_id": table_id,
        "page_size": page_size,
    }
    return await _call_read(
        BITABLE_QUERY_TOOL,
        "feishu_bitable_records",
        params,
        args,
    )


async def _message_send(args: dict[str, Any]) -> dict[str, Any]:
    chat_id, err = _require_token(args, "chat_id")
    if err:
        return err
    text, err = _require_text(args, "text", max_len=10000)
    if err:
        return err
    content = json.dumps({"text": text}, ensure_ascii=False)
    return await _call_write(
        MESSAGE_SEND_TOOL,
        "feishu_send_text",
        {"chat_id": chat_id, "content": content},
        args,
    )


def _doc_read_tool() -> MCPTool:
    return MCPTool(
        name=DOC_READ_TOOL,
        description=(
            "读取飞书文档正文。传 document_id（docx token，不是标题）；"
            "返回纯文本 content 与原始 data，适合先读后总结/改写。"
            "只读，不需要审批。"
        ),
        input_schema={
            "type": "object",
            "properties": {
                "document_id": {"type": "string", "description": "飞书 docx 文档 token"},
                "connector_key": {
                    "type": "string",
                    "description": "已授权飞书连接器的 key，默认 feishu",
                },
            },
            "required": ["document_id"],
            "additionalProperties": False,
        },
    )


def _doc_create_tool() -> MCPTool:
    return MCPTool(
        name=DOC_CREATE_TOOL,
        description=(
            "新建飞书文档，传 title；返回新文档 token。"
            "写操作，执行前必须经用户审批；连接器必须开启写权限。"
        ),
        input_schema={
            "type": "object",
            "properties": {
                "title": {"type": "string", "description": "文档标题，1 到 200 字"},
                "connector_key": {
                    "type": "string",
                    "description": "已授权飞书连接器的 key，默认 feishu",
                },
            },
            "required": ["title"],
            "additionalProperties": False,
        },
    )


def _sheet_info_tool() -> MCPTool:
    return MCPTool(
        name=SHEET_INFO_TOOL,
        description=(
            "列出一个飞书电子表格里的工作表，返回每张表的 sheet_id、标题、行列数。"
            "读表前先用它拿 sheet_id；飞书 v2 读写范围的 sheet 前缀必须是 sheet_id，"
            "不能写标题 Sheet1。只读，不需要审批。"
        ),
        input_schema={
            "type": "object",
            "properties": {
                "spreadsheet_token": {"type": "string", "description": "飞书表格 token"},
                "connector_key": {
                    "type": "string",
                    "description": "已授权飞书连接器的 key，默认 feishu",
                },
            },
            "required": ["spreadsheet_token"],
            "additionalProperties": False,
        },
    )


def _sheet_read_tool() -> MCPTool:
    return MCPTool(
        name=SHEET_READ_TOOL,
        description=(
            "读取飞书电子表格的一个范围。传 spreadsheet_token 与 range；"
            "range 的 sheet 前缀必须是 sheet_id（如 0vzeTJ!A1:C10），"
            "不是标题 Sheet1，可先用 feishu_sheet_info 查。返回 values 二维数组。"
            "只读，不需要审批。"
        ),
        input_schema={
            "type": "object",
            "properties": {
                "spreadsheet_token": {"type": "string", "description": "飞书表格 token"},
                "range": {"type": "string", "description": "形如 sheet_id!A1:C10"},
                "connector_key": {
                    "type": "string",
                    "description": "已授权飞书连接器的 key，默认 feishu",
                },
            },
            "required": ["spreadsheet_token", "range"],
            "additionalProperties": False,
        },
    )


def _sheet_write_tool() -> MCPTool:
    return MCPTool(
        name=SHEET_WRITE_TOOL,
        description=(
            "向飞书电子表格写入一个范围。values 是二维数组，行列数必须与 range "
            "匹配；range 的 sheet 前缀必须是 sheet_id（可先用 feishu_sheet_info 查）。"
            "写操作，执行前必须经用户审批。"
        ),
        input_schema={
            "type": "object",
            "properties": {
                "spreadsheet_token": {"type": "string", "description": "飞书表格 token"},
                "range": {"type": "string", "description": "形如 sheet_id!A1:C10"},
                "values": {
                    "type": "array",
                    "description": "二维数组，每个单元格为文本/数字/布尔/空值",
                    "items": {"type": "array", "items": {}},
                },
                "connector_key": {
                    "type": "string",
                    "description": "已授权飞书连接器的 key，默认 feishu",
                },
            },
            "required": ["spreadsheet_token", "range", "values"],
            "additionalProperties": False,
        },
    )


def _bitable_query_tool() -> MCPTool:
    return MCPTool(
        name=BITABLE_QUERY_TOOL,
        description=(
            "查询飞书多维表格记录。传 app_token 与 table_id，可选 page_size；"
            "返回 items。只读，不需要审批。"
        ),
        input_schema={
            "type": "object",
            "properties": {
                "app_token": {"type": "string", "description": "多维表格 app token"},
                "table_id": {"type": "string", "description": "数据表 table id"},
                "page_size": {
                    "type": "integer",
                    "description": "每页条数，1 到 500，默认 50",
                    "default": 50,
                },
                "connector_key": {
                    "type": "string",
                    "description": "已授权飞书连接器的 key，默认 feishu",
                },
            },
            "required": ["app_token", "table_id"],
            "additionalProperties": False,
        },
    )


def _message_send_tool() -> MCPTool:
    return MCPTool(
        name=MESSAGE_SEND_TOOL,
        description=(
            "向飞书群聊发送文本消息。传 chat_id 与 text；"
            "写操作，执行前必须经用户审批；连接器必须开启写权限。"
        ),
        input_schema={
            "type": "object",
            "properties": {
                "chat_id": {"type": "string", "description": "飞书群 chat_id"},
                "text": {"type": "string", "description": "消息文本，1 到 10000 字"},
                "connector_key": {
                    "type": "string",
                    "description": "已授权飞书连接器的 key，默认 feishu",
                },
            },
            "required": ["chat_id", "text"],
            "additionalProperties": False,
        },
    )


_TOOL_DEFS: tuple[tuple[MCPTool, Callable[[dict[str, Any]], Awaitable[dict[str, Any]]]], ...] = (
    (_doc_read_tool(), _doc_read),
    (_doc_create_tool(), _doc_create),
    (_sheet_info_tool(), _sheet_info),
    (_sheet_read_tool(), _sheet_read),
    (_sheet_write_tool(), _sheet_write),
    (_bitable_query_tool(), _bitable_query),
    (_message_send_tool(), _message_send),
)


def setup_feishu_skill_tools() -> int:
    """注册七个飞书高层工具，返回成功注册数（幂等，失败降级）。"""
    count = 0
    for tool, handler in _TOOL_DEFS:
        try:
            if register_external_tool(tool, handler):
                count += 1
        except Exception as exc:  # noqa: BLE001 - 单工具失败不影响其余
            logger.warning("[feishu-skill] 注册失败 %s: %s", tool.name, exc)
    logger.info("[feishu-skill] 工具注册完成: %d/%d", count, len(_TOOL_DEFS))
    return count


__all__ = [
    "DOC_READ_TOOL",
    "DOC_CREATE_TOOL",
    "SHEET_INFO_TOOL",
    "SHEET_READ_TOOL",
    "SHEET_WRITE_TOOL",
    "BITABLE_QUERY_TOOL",
    "MESSAGE_SEND_TOOL",
    "FEISHU_READ_TOOLS",
    "FEISHU_WRITE_TOOLS",
    "FEISHU_ALL_TOOLS",
    "setup_feishu_skill_tools",
]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
