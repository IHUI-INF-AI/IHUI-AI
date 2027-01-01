# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="arg-type, no-any-return, no-redef, no-untyped-call"

"""Office 成品工具(2026-12-01 立)。

把模型最容易做砸的 Office 任务收窄成固定入口：
- excel_read / excel_write：xlsx/xlsm/csv 读写，支持公式、金额格式与多工作表。
- excel_edit：原地编辑已有 xlsx/xlsm 的单元格、样式、合并、行列增删、尺寸与工作表增删改名。
- word_create / word_edit：按结构化 blocks 生成 docx，或原地修改已有 docx 的段落与表格。
- ppt_read / ppt_edit：读取已有 pptx 的页与文本框，或原地修改文本、表格、备注与页序。
- ppt_create：按结构化 slides 生成 16:9 pptx，支持要点/表格/配图/备注。
- chart_create：按数据生成 PNG 图表，供 ppt_create 引用。
- pdf_read：抽取 PDF 正文与表格，供发票/合同等场景使用。

设计边界：
- 所有路径必须落在工作区白名单内，读路径额外拒绝凭据/密钥类文件。
- 新建写工具默认拒绝覆盖已有文件，调用方必须显式 overwrite=true；
  原地编辑工具只允许改工作区内已存在的文件，并先写临时文件再原子替换。
- 不执行宏、不运行 Office 进程、不接触外部网络；只读写标准 OOXML。
"""

from __future__ import annotations

import asyncio
import copy
import csv
import html
import json
import logging
import math
import os
import re
import tempfile
from collections.abc import Awaitable, Callable
from datetime import date, datetime, time, timezone
from decimal import Decimal
from pathlib import Path
from typing import Any

from .mcp_server import (
    MCPTool,
    _get_workspace_roots,
    _is_sensitive_file,
    _validate_path_in_workspace,
    _validate_write_path_in_workspace,
    register_external_tool,
)

logger = logging.getLogger(__name__)

EXCEL_READ_TOOL = "excel_read"
EXCEL_AGGREGATE_TOOL = "excel_aggregate"
EXCEL_WRITE_TOOL = "excel_write"
EXCEL_EDIT_TOOL = "excel_edit"
EXCEL_REPORT_TOOL = "excel_report"
EXCEL_FILTER_TOOL = "excel_filter_write"
WORD_CREATE_TOOL = "word_create"
WORD_READ_TOOL = "word_read"
WORD_EDIT_TOOL = "word_edit"
PPT_CREATE_TOOL = "ppt_create"
PPT_READ_TOOL = "ppt_read"
PPT_EDIT_TOOL = "ppt_edit"
CHART_CREATE_TOOL = "chart_create"
PDF_READ_TOOL = "pdf_read"
PDF_BATCH_TOOL = "pdf_batch_read"
PPT_REPORT_TOOL = "ppt_report"
CONTENT_PLAN_TOOL = "content_plan"

OFFICE_READ_TOOLS: tuple[str, ...] = (
    EXCEL_READ_TOOL,
    EXCEL_AGGREGATE_TOOL,
    WORD_READ_TOOL,
    PPT_READ_TOOL,
    PDF_READ_TOOL,
    PDF_BATCH_TOOL,
)
OFFICE_WRITE_TOOLS: tuple[str, ...] = (
    EXCEL_WRITE_TOOL,
    EXCEL_EDIT_TOOL,
    EXCEL_REPORT_TOOL,
    EXCEL_FILTER_TOOL,
    WORD_CREATE_TOOL,
    WORD_EDIT_TOOL,
    PPT_CREATE_TOOL,
    PPT_EDIT_TOOL,
    PPT_REPORT_TOOL,
    CHART_CREATE_TOOL,
)
OFFICE_ALL_TOOLS: tuple[str, ...] = OFFICE_READ_TOOLS + OFFICE_WRITE_TOOLS

_EXCEL_EXTS = frozenset({".xlsx", ".xlsm", ".csv"})
_EXCEL_EDIT_EXTS = frozenset({".xlsx", ".xlsm"})
_WORD_EXTS = frozenset({".docx"})
_PPT_EXTS = frozenset({".pptx"})
_CHART_EXTS = frozenset({".png"})
_PDF_EXTS = frozenset({".pdf"})

_MAX_READ_BYTES = 50 * 1024 * 1024
_MAX_SHEET_ROWS = 100_000
_MAX_SHEET_CELLS = 2_000_000
_MAX_PPT_SLIDES = 80
_RANGE_RE = re.compile(r"^([A-Za-z]+)(\d+):([A-Za-z]+)(\d+)$")
_SHEET_PREFIX_RE = re.compile(r"^([^!]{1,80})!(.+)$")


def _tool_name(arguments: dict[str, Any], fallback: str) -> str:
    return str(arguments.get("__tool_name") or fallback)


def _error(tool: str, code: str, message: str, **extra: Any) -> dict[str, Any]:
    return {"tool": tool, "ok": False, "errorCode": code, "error": message, **extra}


def _ok(tool: str, **payload: Any) -> dict[str, Any]:
    out: dict[str, Any] = {"tool": tool, "ok": True}
    out.update(payload)
    return out


def _as_text(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, str):
        return value
    return str(value)


def _as_list(value: Any) -> list[Any] | None:
    """接受原生数组，也接受模型偶发的 JSON 字符串数组。"""
    if isinstance(value, list):
        return value
    if isinstance(value, str) and value.lstrip().startswith("["):
        text = value.strip()
        try:
            parsed, _ = json.JSONDecoder().raw_decode(text)
        except (TypeError, ValueError):
            return None
        # 模型偶尔在 JSON 数组末尾多补 `}`、`]`，或把数组塞进
        # `, "blocks2": []}]` 这类外层对象残片。数组本身已经由 raw_decode
        # 完整闭合，尾部残留不是内容；只接受数组前缀，其他类型仍返回 None。
        if isinstance(parsed, list):
            return parsed
        return None
    return None


def _json_value(value: Any) -> Any:
    if value is None or isinstance(value, (str, int, float, bool)):
        return value
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, (datetime, date, time)):
        return value.isoformat()
    return str(value)


def _with_workspace_root(raw: str) -> str:
    """相对路径按工作区根补全，模型不用猜 C:\\IHUI-AI 这类部署路径。"""
    path = Path(raw)
    if path.is_absolute():
        return raw
    roots = _get_workspace_roots()
    if not roots:
        return raw
    return str(Path(roots[0]) / raw)


def _resolve_read_path(
    arguments: dict[str, Any], field: str, allowed_exts: frozenset[str], fallback_tool: str
) -> tuple[Path | None, dict[str, Any] | None]:
    tool = _tool_name(arguments, fallback_tool)
    raw = _as_text(arguments.get(field)).strip()
    if not raw:
        return None, _error(tool, "INVALID_INPUT", f"{field} 必填")
    if "\x00" in raw:
        return None, _error(tool, "INVALID_INPUT", f"{field} 含非法空字符")
    raw = _with_workspace_root(raw)
    ok, info = _validate_path_in_workspace(raw)
    if not ok:
        return None, _error(tool, "PATH_NOT_ALLOWED", str(info))
    path = Path(info)
    if _is_sensitive_file(str(path)):
        return None, _error(tool, "SENSITIVE_FILE_DENIED", "不能读取凭据/密钥类文件")
    if not path.is_file():
        return None, _error(tool, "FILE_NOT_FOUND", f"文件不存在: {path}")
    if path.suffix.lower() not in allowed_exts:
        allowed = "/".join(sorted(allowed_exts))
        return None, _error(tool, "BAD_FILE_TYPE", f"仅支持 {allowed}，收到 {path.suffix}")
    try:
        size = path.stat().st_size
    except OSError as exc:
        return None, _error(tool, "UNREADABLE", f"文件读不到: {exc}")
    if size > _MAX_READ_BYTES:
        return None, _error(
            tool,
            "FILE_TOO_LARGE",
            f"文件 {size / 1024 / 1024:.1f} MB，超过 {_MAX_READ_BYTES / 1024 / 1024:.0f} MB 上限",
        )
    return path, None


def _resolve_write_path(
    arguments: dict[str, Any],
    field: str,
    allowed_exts: frozenset[str],
    fallback_tool: str,
) -> tuple[Path | None, dict[str, Any] | None]:
    tool = _tool_name(arguments, fallback_tool)
    raw = _as_text(arguments.get(field)).strip()
    if not raw:
        return None, _error(tool, "INVALID_INPUT", f"{field} 必填")
    if "\x00" in raw:
        return None, _error(tool, "INVALID_INPUT", f"{field} 含非法空字符")
    raw = _with_workspace_root(raw)
    ok, info = _validate_write_path_in_workspace(raw)
    if not ok:
        return None, _error(tool, "PATH_NOT_ALLOWED", str(info))
    path = Path(info)
    if path.suffix.lower() not in allowed_exts:
        allowed = "/".join(sorted(allowed_exts))
        return None, _error(tool, "BAD_FILE_TYPE", f"仅支持 {allowed}，收到 {path.suffix}")
    overwrite = bool(arguments.get("overwrite", False))
    if path.exists() and not overwrite:
        return None, _error(
            tool,
            "FILE_EXISTS",
            f"文件已存在: {path}；确认覆盖请显式传 overwrite=true",
        )
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
    except OSError as exc:
        return None, _error(tool, "WRITE_FAILED", f"父目录创建失败: {exc}")
    return path, None


def _resolve_existing_edit_path(
    arguments: dict[str, Any],
    field: str,
    allowed_exts: frozenset[str],
    fallback_tool: str,
) -> tuple[Path | None, dict[str, Any] | None]:
    """原地编辑专用：文件必须已存在、可读且同时通过写路径校验。"""
    tool = _tool_name(arguments, fallback_tool)
    path, err = _resolve_read_path(arguments, field, allowed_exts, fallback_tool)
    if err:
        return None, err
    ok, info = _validate_write_path_in_workspace(str(path))
    if not ok:
        return None, _error(tool, "PATH_NOT_ALLOWED", str(info))
    return Path(info), None


def _atomic_save(path: Path, save: Callable[[str], None]) -> None:
    fd, tmp_name = tempfile.mkstemp(prefix=f".{path.stem}.", suffix=path.suffix, dir=str(path.parent))
    os.close(fd)
    try:
        save(tmp_name)
        os.replace(tmp_name, path)
    finally:
        try:
            os.unlink(tmp_name)
        except FileNotFoundError:
            pass


def _normalize_rows(raw: Any, tool: str, *, max_rows: int = _MAX_SHEET_ROWS) -> tuple[list[list[Any]], dict[str, Any] | None]:
    if not isinstance(raw, list):
        return [], _error(tool, "INVALID_INPUT", "rows 必须是二维数组")
    if len(raw) > max_rows:
        return [], _error(tool, "TOO_MANY_ROWS", f"rows 超过 {max_rows} 行上限")
    rows: list[list[Any]] = []
    cells = 0
    for idx, row in enumerate(raw, start=1):
        if not isinstance(row, (list, tuple)):
            return [], _error(tool, "INVALID_INPUT", f"第 {idx} 行不是数组")
        cells += len(row)
        if cells > _MAX_SHEET_CELLS:
            return [], _error(tool, "TOO_MANY_CELLS", f"单元格超过 {_MAX_SHEET_CELLS} 上限")
        clean: list[Any] = []
        for cell in row:
            if isinstance(cell, (dict, list, tuple, set)):
                return [], _error(tool, "INVALID_INPUT", f"第 {idx} 行含嵌套对象，单元格只能是标量")
            clean.append(cell)
        rows.append(clean)
    return rows, None


def _sheet_names(raw: Any) -> list[str]:
    if not isinstance(raw, list):
        return []
    names: list[str] = []
    for item in raw:
        if isinstance(item, dict):
            names.append(_as_text(item.get("name") or item.get("title") or "Sheet"))
        else:
            names.append(str(item))
    return names


def _apply_number_format(ws: Any, spec: str, fmt: str) -> None:
    from openpyxl.utils import range_boundaries

    text = spec.strip()
    if not text:
        return
    if _RANGE_RE.match(text):
        min_col, min_row, max_col, max_row = range_boundaries(text)
        for row in ws.iter_rows(min_row=min_row, max_row=max_row, min_col=min_col, max_col=max_col):
            for cell in row:
                cell.number_format = fmt
        return
    if re.fullmatch(r"[A-Za-z]{1,3}", text):
        from openpyxl.utils import column_index_from_string

        col = column_index_from_string(text.upper())
        for cell in ws.iter_cols(min_col=col, max_col=col, min_row=1, max_row=ws.max_row):
            for item in cell:
                item.number_format = fmt
        return


def _parse_chart_axis_number(
    raw: Any, field: str, op_index: int, tool: str
) -> tuple[float | None, dict[str, Any] | None]:
    if raw is None or (isinstance(raw, str) and raw.strip().lower() in {"", "auto", "none"}):
        return None, None
    if isinstance(raw, bool) or not isinstance(raw, (int, float)):
        return None, _error(
            tool,
            "INVALID_INPUT",
            f"operations[{op_index}] 的 {field} 必须是数字；传 null、空字符串或 auto 恢复自动",
            operation=op_index,
        )
    number = float(raw)
    if not math.isfinite(number) or abs(number) > 1e12:
        return None, _error(
            tool,
            "INVALID_INPUT",
            f"operations[{op_index}] 的 {field} 必须是有限数字且绝对值不超过 1e12",
            operation=op_index,
        )
    return number, None


def _normalize_chart_number_format(raw: Any) -> str:
    if raw is None:
        return ""
    text = _as_text(raw).strip()
    return "" if text.lower() in {"", "general"} else text


def _parse_chart_number_format(
    raw: Any, field: str, op_index: int, tool: str
) -> tuple[str | None, dict[str, Any] | None]:
    if raw is None:
        return None, None
    if not isinstance(raw, str):
        return None, _error(
            tool,
            "INVALID_INPUT",
            f"operations[{op_index}] 的 {field} 必须是字符串",
            operation=op_index,
        )
    text = raw.strip()
    if text.lower() in {"", "general", "auto"}:
        return None, None
    if len(text) > 128:
        return None, _error(
            tool,
            "INVALID_INPUT",
            f"operations[{op_index}] 的 {field} 不能超过 128 字",
            operation=op_index,
        )
    if any(ord(char) < 32 for char in text):
        return None, _error(
            tool,
            "INVALID_INPUT",
            f"operations[{op_index}] 的 {field} 不能包含控制字符",
            operation=op_index,
        )
    return text, None


def _excel_series_point_count(series: Any) -> int:
    for attr in ("val", "cat"):
        container = getattr(series, attr, None)
        if container is None:
            continue
        ref = getattr(container, "numRef", None) or getattr(container, "strRef", None)
        formula = getattr(ref, "f", None) if ref is not None else None
        if formula:
            try:
                from openpyxl.utils import range_boundaries

                range_part = _as_text(formula).rsplit("!", 1)[-1].replace("$", "")
                min_col, min_row, max_col, max_row = range_boundaries(range_part)
                return max(max_row - min_row + 1, max_col - min_col + 1)
            except Exception:  # noqa: BLE001
                pass
        cache = (
            getattr(ref, "numCache", None) if ref is not None else None
        ) or (getattr(ref, "strCache", None) if ref is not None else None)
        points = getattr(cache, "pt", None) if cache is not None else None
        if points:
            return len(points)
    return 0


def _excel_chart_type_name(chart: Any) -> str:
    class_name = type(chart).__name__
    if class_name in {"BarChart", "BarChart3D"}:
        return "bar" if _as_text(getattr(chart, "type", "col")).lower() == "bar" else "column"
    type_map = {
        "LineChart": "line",
        "LineChart3D": "line",
        "PieChart": "pie",
        "PieChart3D": "pie",
        "DoughnutChart": "doughnut",
        "ScatterChart": "scatter",
        "AreaChart": "area",
        "AreaChart3D": "area",
        "RadarChart": "radar",
        "BubbleChart": "bubble",
        "StockChart": "stock",
        "SurfaceChart": "surface",
        "SurfaceChart3D": "surface",
    }
    return type_map.get(class_name, class_name.replace("Chart", "").lower() or "unknown")


def _excel_pivot_tables_by_sheet(path: Path) -> dict[str, list[dict[str, Any]]]:
    """从 xlsx 包中读取各工作表的数据透视表定义（openpyxl 不加载透视表模型）。"""
    import posixpath
    import zipfile
    import xml.etree.ElementTree as ET

    def local_name(tag: str) -> str:
        return tag.rsplit("}", 1)[-1] if "}" in tag else tag

    def resolve_target(source_part: str, target: str) -> str:
        if target.startswith("/"):
            return target.lstrip("/")
        return posixpath.normpath(posixpath.join(posixpath.dirname(source_part), target))

    def rels_for(archive: zipfile.ZipFile, part_path: str) -> dict[str, tuple[str, str]]:
        rels_path = posixpath.join(
            posixpath.dirname(part_path), "_rels", posixpath.basename(part_path) + ".rels"
        )
        if rels_path not in archive.namelist():
            return {}
        root = ET.fromstring(archive.read(rels_path))
        mapping: dict[str, tuple[str, str]] = {}
        for rel in root:
            if local_name(rel.tag) != "Relationship":
                continue
            rel_id = rel.get("Id") or ""
            mapping[rel_id] = (rel.get("Type") or "", resolve_target(part_path, rel.get("Target") or ""))
        return mapping

    try:
        archive = zipfile.ZipFile(path)
    except Exception:  # noqa: BLE001
        return {}
    with archive:
        names = set(archive.namelist())
        if "xl/workbook.xml" not in names or "xl/_rels/workbook.xml.rels" not in names:
            return {}
        workbook_rels = ET.fromstring(archive.read("xl/_rels/workbook.xml.rels"))
        workbook_rel_map: dict[str, str] = {}
        for rel in workbook_rels:
            if local_name(rel.tag) == "Relationship":
                workbook_rel_map[rel.get("Id") or ""] = resolve_target(
                    "xl/workbook.xml", rel.get("Target") or ""
                )
        workbook_root = ET.fromstring(archive.read("xl/workbook.xml"))
        sheet_paths: dict[str, str] = {}
        for element in workbook_root.iter():
            if local_name(element.tag) != "sheet":
                continue
            sheet_name = element.get("name") or ""
            rid = next(
                (value for key, value in element.attrib.items() if key.rsplit("}", 1)[-1] == "id"),
                "",
            )
            target = workbook_rel_map.get(rid)
            if sheet_name and target:
                sheet_paths[sheet_name] = target
        result: dict[str, list[dict[str, Any]]] = {}
        for sheet_name, sheet_path in sheet_paths.items():
            sheet_rels = rels_for(archive, sheet_path)
            entries: list[dict[str, Any]] = []
            for rel_type, pivot_path in sheet_rels.values():
                if not rel_type.endswith("/pivotTable") or pivot_path not in names:
                    continue
                try:
                    pivot_root = ET.fromstring(archive.read(pivot_path))
                except Exception:  # noqa: BLE001
                    continue
                location = next(
                    (child for child in pivot_root if local_name(child.tag) == "location"), None
                )
                pivot_fields: list[dict[str, Any]] = []
                pivot_fields_elm = next(
                    (child for child in pivot_root if local_name(child.tag) == "pivotFields"), None
                )
                if pivot_fields_elm is not None:
                    for field_elm in pivot_fields_elm:
                        if local_name(field_elm.tag) != "pivotField":
                            continue
                        pivot_fields.append(
                            {
                                "axis": field_elm.get("axis") or "",
                                "dataField": field_elm.get("dataField") == "1",
                            }
                        )
                row_field_indices: list[int] = []
                row_fields_elm = next(
                    (child for child in pivot_root if local_name(child.tag) == "rowFields"), None
                )
                if row_fields_elm is not None:
                    for field_elm in row_fields_elm:
                        if local_name(field_elm.tag) == "field":
                            try:
                                row_field_indices.append(int(field_elm.get("x") or "0"))
                            except ValueError:
                                continue
                col_field_indices: list[int] = []
                col_fields_elm = next(
                    (child for child in pivot_root if local_name(child.tag) == "colFields"), None
                )
                if col_fields_elm is not None:
                    for field_elm in col_fields_elm:
                        if local_name(field_elm.tag) == "field":
                            try:
                                col_field_indices.append(int(field_elm.get("x") or "0"))
                            except ValueError:
                                continue
                cache_fields: list[str] = []
                source_sheet = ""
                source_range = ""
                pivot_rels = rels_for(archive, pivot_path)
                cache_path = ""
                for cache_type, cache_target in pivot_rels.values():
                    if cache_type.endswith("/pivotCacheDefinition"):
                        cache_path = cache_target
                        break
                if cache_path and cache_path in names:
                    try:
                        cache_root = ET.fromstring(archive.read(cache_path))
                        for element in cache_root.iter():
                            name = local_name(element.tag)
                            if name == "worksheetSource":
                                source_sheet = element.get("sheet") or ""
                                source_range = element.get("ref") or ""
                            elif name == "cacheField":
                                cache_fields.append(element.get("name") or "")
                    except Exception:  # noqa: BLE001
                        pass
                data_fields: list[dict[str, Any]] = []
                data_fields_elm = next(
                    (child for child in pivot_root if local_name(child.tag) == "dataFields"), None
                )
                if data_fields_elm is not None:
                    for field_elm in data_fields_elm:
                        if local_name(field_elm.tag) != "dataField":
                            continue
                        try:
                            field_index = int(field_elm.get("fld") or "0")
                        except ValueError:
                            field_index = -1
                        data_fields.append(
                            {
                                "field": cache_fields[field_index] if 0 <= field_index < len(cache_fields) else "",
                                "column": field_elm.get("name") or "",
                                "aggregate": field_elm.get("subtotal") or "sum",
                            }
                        )
                entries.append(
                    {
                        "name": pivot_root.get("name") or "",
                        "location": location.get("ref") or "" if location is not None else "",
                        "cache_id": int(pivot_root.get("cacheId") or 0),
                        "source_sheet": source_sheet,
                        "source_range": source_range,
                        "row_fields": [
                            cache_fields[idx] for idx in row_field_indices if 0 <= idx < len(cache_fields)
                        ],
                        "column_fields": [
                            cache_fields[idx] for idx in col_field_indices if 0 <= idx < len(cache_fields)
                        ],
                        "value_fields": data_fields,
                    }
                )
            if entries:
                result[sheet_name] = entries
        return result


def _excel_read_sync(path: Path, arguments: dict[str, Any]) -> dict[str, Any]:
    from openpyxl import load_workbook
    from openpyxl.utils import get_column_letter

    tool = EXCEL_READ_TOOL
    suffix = path.suffix.lower()
    max_rows = int(arguments.get("max_rows") or 5000)
    max_rows = max(1, min(max_rows, 100_000))
    max_cols = int(arguments.get("max_cols") or 100)
    max_cols = max(1, min(max_cols, 500))
    header = bool(arguments.get("header", True))
    include_formulas = bool(arguments.get("include_formulas", True))

    if suffix == ".csv":
        encoding = _as_text(arguments.get("encoding") or "utf-8-sig")
        rows = []
        truncated = False
        try:
            with path.open("r", encoding=encoding, newline="") as fh:
                reader = csv.reader(fh)
                for idx, row in enumerate(reader):
                    if idx >= max_rows + (1 if header else 0):
                        truncated = True
                        break
                    rows.append([_json_value(c) for c in row[:max_cols]])
        except UnicodeDecodeError:
            return _error(tool, "DECODE_FAILED", f"CSV 编码 {encoding} 读不出，可传 encoding=gbk")
        headers = rows[0] if header and rows else []
        values = rows[1:] if header and rows else rows
        return _ok(
            tool,
            file=str(path),
            format="csv",
            sheets=[{"name": "CSV", "headers": headers, "values": values, "truncated": truncated}],
            row_count=len(values),
            sheet_count=1,
        )

    try:
        wb = load_workbook(str(path), data_only=False, read_only=True)
    except Exception as exc:  # noqa: BLE001 - openpyxl 抛多种底层异常
        return _error(tool, "READ_FAILED", f"工作簿打不开: {exc}")
    try:
        names = list(wb.sheetnames)
        pivot_tables_map = _excel_pivot_tables_by_sheet(path)
        wanted = _as_text(arguments.get("sheet") or "").strip()
        if wanted:
            if wanted.isdigit():
                idx = int(wanted) - 1
                if idx < 0 or idx >= len(names):
                    return _error(tool, "SHEET_NOT_FOUND", f"工作表序号 {wanted} 超出 1-{len(names)}")
                selected = [names[idx]]
            elif wanted in names:
                selected = [wanted]
            else:
                return _error(tool, "SHEET_NOT_FOUND", f"工作表不存在: {wanted}；可用: {names}")
        else:
            selected = names

        range_arg = _as_text(arguments.get("range") or "").strip()
        cached_wb = None
        try:
            cached_wb = load_workbook(str(path), data_only=True, read_only=False)
        except Exception:  # noqa: BLE001
            cached_wb = None

        def excel_chart_title_text(chart: Any) -> str:
            title = getattr(chart, "title", None)
            if title is None:
                return ""
            tx = getattr(title, "tx", None)
            rich = getattr(tx, "rich", None) if tx is not None else None
            if rich is not None:
                parts: list[str] = []
                for paragraph in getattr(rich, "p", None) or []:
                    for run in getattr(paragraph, "r", None) or []:
                        run_text = getattr(run, "t", None)
                        if run_text:
                            parts.append(_as_text(run_text))
                if parts:
                    return "".join(parts)
            str_ref = getattr(tx, "strRef", None) if tx is not None else None
            cache = getattr(str_ref, "strCache", None) if str_ref is not None else None
            points = getattr(cache, "pt", None) if cache is not None else None
            if points:
                return "".join(
                    _as_text(getattr(point, "v", ""))
                    for point in points
                    if getattr(point, "v", None) is not None
                )
            return ""

        def excel_chart_type_name(chart: Any) -> str:
            return _excel_chart_type_name(chart)

        def excel_color_hex(raw: Any) -> str:
            if raw is None:
                return ""
            if isinstance(raw, str):
                return raw.strip().upper()
            srgb = getattr(raw, "srgbClr", None)
            if srgb:
                return _as_text(srgb).strip().upper()
            return ""

        def excel_chart_subcharts(chart: Any) -> list[Any]:
            subcharts = list(getattr(chart, "_charts", None) or [chart])
            if chart not in subcharts:
                subcharts = [chart] + subcharts
            return subcharts

        def excel_chart_series_entries(chart: Any) -> list[tuple[Any, bool]]:
            primary_y_axis = getattr(chart, "y_axis", None)
            primary_y_id = getattr(primary_y_axis, "axId", None)
            entries: list[tuple[Any, bool]] = []
            for subchart in excel_chart_subcharts(chart):
                sub_y_id = getattr(getattr(subchart, "y_axis", None), "axId", None)
                secondary = (
                    subchart is not chart
                    and primary_y_id is not None
                    and sub_y_id is not None
                    and sub_y_id != primary_y_id
                )
                for series in list(getattr(subchart, "series", []) or []):
                    entries.append((series, secondary))
            return entries

        def excel_trendline_info(series: Any) -> dict[str, Any] | None:
            trendline = getattr(series, "trendline", None)
            if trendline is None:
                return None
            trendline_type_map = {
                "linear": "linear",
                "poly": "polynomial",
                "movingAvg": "moving_average",
                "exp": "exponential",
                "log": "logarithmic",
                "power": "power",
            }
            raw_type = _as_text(getattr(trendline, "trendlineType", "") or "")
            color = ""
            try:
                sp_pr = getattr(trendline, "spPr", None)
                line_props = getattr(sp_pr, "line", None) if sp_pr is not None else None
                solid_fill = getattr(line_props, "solidFill", None) if line_props is not None else None
                color = excel_color_hex(solid_fill)
            except Exception:  # noqa: BLE001
                color = ""

            def trend_number(raw: Any) -> Any:
                if raw is None or isinstance(raw, bool):
                    return None
                if isinstance(raw, (int, float)):
                    value = float(raw)
                    return int(value) if value.is_integer() else round(value, 4)
                try:
                    value = float(raw)
                except (TypeError, ValueError, OverflowError):
                    return None
                return int(value) if value.is_integer() else round(value, 4)

            return {
                "type": trendline_type_map.get(raw_type, raw_type.lower()),
                "order": trend_number(getattr(trendline, "order", None)),
                "period": trend_number(getattr(trendline, "period", None)),
                "forward": trend_number(getattr(trendline, "forward", None)),
                "backward": trend_number(getattr(trendline, "backward", None)),
                "intercept": trend_number(getattr(trendline, "intercept", None)),
                "display_equation": bool(getattr(trendline, "dispEq", False)),
                "display_r_squared": bool(getattr(trendline, "dispRSqr", False)),
                "color": color,
            }

        def excel_error_bars_info(series: Any) -> dict[str, Any] | None:
            error_bars = getattr(series, "errBars", None)
            if error_bars is None:
                return None
            value_type_map = {
                "fixedVal": "fixed",
                "percentage": "percentage",
                "stdDev": "standard_deviation",
                "stdErr": "standard_error",
                "cust": "custom",
            }
            raw_value_type = _as_text(getattr(error_bars, "errValType", "") or "")
            raw_val = getattr(error_bars, "val", None)
            if raw_val is not None and not isinstance(raw_val, bool):
                try:
                    numeric_val = float(raw_val)
                    raw_val = int(numeric_val) if numeric_val.is_integer() else round(numeric_val, 4)
                except (TypeError, ValueError, OverflowError):
                    raw_val = None
            raw_direction = _as_text(getattr(error_bars, "errBarType", "both") or "both").lower()
            raw_axis = _as_text(getattr(error_bars, "errDir", "") or "").lower()
            color = ""
            try:
                sp_pr = getattr(error_bars, "spPr", None)
                line_props = getattr(sp_pr, "line", None) if sp_pr is not None else None
                solid_fill = getattr(line_props, "solidFill", None) if line_props is not None else None
                color = excel_color_hex(solid_fill)
            except Exception:  # noqa: BLE001
                color = ""
            return {
                "type": value_type_map.get(raw_value_type, raw_value_type.lower()),
                "value": raw_val,
                "direction": raw_direction if raw_direction in {"both", "plus", "minus"} else "both",
                "axis": raw_axis if raw_axis in {"x", "y"} else "",
                "no_end_cap": bool(getattr(error_bars, "noEndCap", False)),
                "color": color,
            }

        def excel_chart_series_info(chart: Any) -> list[dict[str, Any]]:
            chart_type_name = excel_chart_type_name(chart)
            is_line_chart = chart_type_name == "line"
            point_color_chart = chart_type_name in {"bar", "column", "pie", "doughnut"}
            series_out: list[dict[str, Any]] = []
            for series, on_secondary in excel_chart_series_entries(chart)[:10]:
                item: dict[str, Any] = {
                    "name": "",
                    "name_ref": "",
                    "values_ref": "",
                    "categories_ref": "",
                    "values": [],
                    "color": "",
                    "point_colors": [],
                    "secondary_axis": on_secondary,
                }
                tx = getattr(series, "tx", None)
                if tx is not None:
                    str_ref = getattr(tx, "strRef", None)
                    if str_ref is not None:
                        item["name_ref"] = _as_text(getattr(str_ref, "f", ""))
                        cache = getattr(str_ref, "strCache", None)
                        points = getattr(cache, "pt", None) if cache is not None else None
                        if points:
                            item["name"] = "".join(
                                _as_text(getattr(point, "v", ""))
                                for point in points
                                if getattr(point, "v", None) is not None
                            )
                    raw_name = getattr(tx, "v", None)
                    if not item["name"] and raw_name:
                        item["name"] = _as_text(raw_name)
                val = getattr(series, "val", None)
                num_ref = getattr(val, "numRef", None) if val is not None else None
                if num_ref is not None:
                    item["values_ref"] = _as_text(getattr(num_ref, "f", ""))
                    cache = getattr(num_ref, "numCache", None)
                    points = getattr(cache, "pt", None) if cache is not None else None
                    if points:
                        values: list[Any] = []
                        for point in points[:50]:
                            raw_value = getattr(point, "v", None)
                            if raw_value is None:
                                values.append(None)
                                continue
                            try:
                                numeric = float(raw_value)
                                values.append(int(numeric) if numeric.is_integer() else numeric)
                            except (TypeError, ValueError, OverflowError):
                                values.append(_as_text(raw_value))
                        item["values"] = values
                cat = getattr(series, "cat", None)
                if cat is not None:
                    cat_str_ref = getattr(cat, "strRef", None)
                    cat_num_ref = getattr(cat, "numRef", None)
                    if cat_str_ref is not None:
                        item["categories_ref"] = _as_text(getattr(cat_str_ref, "f", ""))
                    elif cat_num_ref is not None:
                        item["categories_ref"] = _as_text(getattr(cat_num_ref, "f", ""))
                graphical = getattr(series, "graphicalProperties", None)
                if graphical is not None:
                    if is_line_chart:
                        line_props = getattr(graphical, "line", None)
                        if line_props is not None:
                            item["color"] = excel_color_hex(getattr(line_props, "solidFill", None))
                    else:
                        item["color"] = excel_color_hex(getattr(graphical, "solidFill", None))
                if point_color_chart:
                    point_map: dict[int, str] = {}
                    for data_point in list(getattr(series, "dPt", None) or []):
                        raw_idx = getattr(data_point, "idx", None)
                        if isinstance(raw_idx, bool) or not isinstance(raw_idx, int):
                            continue
                        if raw_idx < 0 or raw_idx >= 50:
                            continue
                        point_props = getattr(data_point, "spPr", None) or getattr(
                            data_point, "graphicalProperties", None
                        )
                        if point_props is None:
                            continue
                        point_color = excel_color_hex(getattr(point_props, "solidFill", None))
                        if point_color:
                            point_map[raw_idx] = point_color
                    if point_map:
                        point_count = max(
                            _excel_series_point_count(series),
                            len(item["values"]),
                            max(point_map) + 1,
                        )
                        item["point_colors"] = [point_map.get(index, "") for index in range(point_count)]
                trendline_info = excel_trendline_info(series)
                if trendline_info is not None:
                    item["trendline"] = trendline_info
                error_bars_info = excel_error_bars_info(series)
                if error_bars_info is not None:
                    item["error_bars"] = error_bars_info
                series_out.append(item)
            return series_out

        def excel_axis_number(value: Any) -> float | None:
            if isinstance(value, bool) or not isinstance(value, (int, float)):
                return None
            number = float(value)
            return number if math.isfinite(number) else None

        def excel_chart_value_axis_info(chart: Any) -> dict[str, Any]:
            return excel_axis_info_from_axis(getattr(chart, "y_axis", None))

        def excel_axis_info_from_axis(axis: Any) -> dict[str, Any]:
            if axis is None:
                return {"min": None, "max": None, "major_unit": None, "gridlines": False}
            scaling = getattr(axis, "scaling", None)
            return {
                "min": excel_axis_number(getattr(scaling, "min", None)) if scaling is not None else None,
                "max": excel_axis_number(getattr(scaling, "max", None)) if scaling is not None else None,
                "major_unit": excel_axis_number(getattr(axis, "majorUnit", None)),
                "gridlines": getattr(axis, "majorGridlines", None) is not None,
            }

        def excel_chart_secondary_axis_info(chart: Any) -> dict[str, Any]:
            entries = excel_chart_series_entries(chart)
            secondary_indices = [
                index for index, (_, on_secondary) in enumerate(entries) if on_secondary
            ]
            secondary_chart = None
            primary_y_id = getattr(getattr(chart, "y_axis", None), "axId", None)
            for subchart in excel_chart_subcharts(chart):
                if subchart is chart:
                    continue
                sub_y_id = getattr(getattr(subchart, "y_axis", None), "axId", None)
                if sub_y_id is not None and sub_y_id != primary_y_id:
                    secondary_chart = subchart
                    break
            axis = getattr(secondary_chart, "y_axis", None) if secondary_chart is not None else None
            axis_info = excel_axis_info_from_axis(axis)
            axis_info["enabled"] = secondary_chart is not None
            axis_info["series"] = secondary_indices
            axis_info["title"] = excel_chart_title_text(axis) if axis is not None else ""
            return axis_info

        def excel_format_code(raw: Any) -> str:
            if raw is None:
                return ""
            if isinstance(raw, str):
                return _normalize_chart_number_format(raw)
            return _normalize_chart_number_format(getattr(raw, "formatCode", ""))

        def excel_chart_number_formats(chart: Any) -> dict[str, str]:
            axis = getattr(chart, "y_axis", None)
            labels = getattr(chart, "dLbls", None)
            return {
                "axis": excel_format_code(getattr(axis, "numFmt", None)) if axis is not None else "",
                "data_labels": excel_format_code(getattr(labels, "numFmt", None))
                if labels is not None
                else "",
            }

        def excel_chart_axis_titles(chart: Any) -> tuple[str, str]:
            x_axis = getattr(chart, "x_axis", None)
            y_axis = getattr(chart, "y_axis", None)
            x_title = excel_chart_title_text(x_axis) if x_axis is not None else ""
            y_title = excel_chart_title_text(y_axis) if y_axis is not None else ""
            return x_title, y_title

        def excel_chart_data_labels(chart: Any) -> dict[str, Any]:
            labels = getattr(chart, "dLbls", None)
            flag_map = (
                ("show_value", "showVal"),
                ("show_series_name", "showSerName"),
                ("show_category_name", "showCatName"),
                ("show_percent", "showPercent"),
                ("show_legend_key", "showLegendKey"),
            )
            if labels is None:
                result: dict[str, Any] = {key: False for key, _ in flag_map}
                result["enabled"] = False
                result["position"] = ""
                return result
            result = {}
            for key, attr in flag_map:
                result[key] = bool(getattr(labels, attr, False))
            result["enabled"] = any(result[key] for key, _ in flag_map)
            result["position"] = _as_text(getattr(labels, "dLblPos", "") or "")
            return result

        sheets_out: list[dict[str, Any]] = []
        for sheet_name in selected:
            ws = wb[sheet_name]
            ws_cached = cached_wb[sheet_name] if cached_wb is not None else None
            if range_arg:
                match = _RANGE_RE.match(range_arg)
                if not match:
                    return _error(tool, "INVALID_RANGE", "range 必须形如 A1:C10")
                from openpyxl.utils import range_boundaries

                min_col, min_row, max_col, max_row = range_boundaries(range_arg.upper())
            else:
                min_col, min_row = 1, 1
                max_col = min(max_cols, max(1, int(ws.max_column or 1)))
                max_row = min(max_rows + (1 if header else 0), max(1, int(ws.max_row or 1)))
            max_col = min(max_col, max_cols)
            max_row = min(max_row, max_rows + (1 if header else 0))
            values: list[list[Any]] = []
            formulas: list[dict[str, Any]] = []
            truncated = False
            actual_rows = 0
            for r_idx, row in enumerate(
                ws.iter_rows(min_row=min_row, max_row=max_row, min_col=min_col, max_col=max_col),
                start=0,
            ):
                if r_idx >= (max_rows + (1 if header else 0)):
                    truncated = True
                    break
                actual_rows += 1
                vals: list[Any] = []
                for cell in row:
                    raw = _json_value(cell.value)
                    vals.append(raw)
                    if include_formulas and cell.data_type == "f":
                        cached = None
                        if ws_cached is not None:
                            try:
                                cached = _json_value(ws_cached[cell.coordinate].value)
                            except Exception:  # noqa: BLE001
                                cached = None
                        formulas.append(
                            {"cell": cell.coordinate, "formula": raw, "value": cached}
                        )
                values.append(vals)
            if int(ws.max_row or 0) > max_row:
                truncated = True
            # read_only 模式下 max_row 可能包含仅被样式触达的空白尾行；
            # 输出前裁掉全空尾行，避免把 [None, None] 当成真实记录。
            while values and all(_json_value(v) in (None, "") for v in values[-1]):
                values.pop()
            effective_max_row = min_row + max(0, len(values) - 1)
            headers = values[0] if header and values else []
            data_values = values[1:] if header and values else values
            tables_out: list[dict[str, Any]] = []
            tables_ws = None
            if cached_wb is not None:
                try:
                    if sheet_name in cached_wb.sheetnames:
                        tables_ws = cached_wb[sheet_name]
                except Exception:  # noqa: BLE001
                    tables_ws = None
            if tables_ws is not None:
                try:
                    for table_key in list(tables_ws.tables.keys())[:50]:
                        table = tables_ws.tables[table_key]
                        style_info = getattr(table, "tableStyleInfo", None)
                        tables_out.append(
                            {
                                "name": _as_text(getattr(table, "displayName", table_key)),
                                "range": _as_text(getattr(table, "ref", "")),
                                "style": _as_text(getattr(style_info, "name", "") or "")
                                if style_info is not None
                                else "",
                                "show_row_stripes": bool(
                                    getattr(style_info, "showRowStripes", False)
                                )
                                if style_info is not None
                                else False,
                                "show_column_stripes": bool(
                                    getattr(style_info, "showColumnStripes", False)
                                )
                                if style_info is not None
                                else False,
                                "show_first_column": bool(
                                    getattr(style_info, "showFirstColumn", False)
                                )
                                if style_info is not None
                                else False,
                                "show_last_column": bool(
                                    getattr(style_info, "showLastColumn", False)
                                )
                                if style_info is not None
                                else False,
                                "header_row_count": int(getattr(table, "headerRowCount", 1) or 0),
                                "totals_row_count": int(getattr(table, "totalsRowCount", 0) or 0),
                            }
                        )
                except Exception:  # noqa: BLE001
                    tables_out = []
            charts_out: list[dict[str, Any]] = []
            charts_ws = None
            if cached_wb is not None:
                try:
                    if sheet_name in cached_wb.sheetnames:
                        charts_ws = cached_wb[sheet_name]
                except Exception:  # noqa: BLE001
                    charts_ws = None
            if charts_ws is not None:
                try:
                    chart_list = list(getattr(charts_ws, "_charts", []) or [])[:50]
                    for chart_index, chart in enumerate(chart_list):
                        legend = getattr(chart, "legend", None)
                        anchor = getattr(chart, "anchor", None)
                        from_marker = getattr(anchor, "_from", None)
                        anchor_cell = ""
                        if from_marker is not None:
                            try:
                                anchor_cell = (
                                    f"{get_column_letter(int(from_marker.col) + 1)}"
                                    f"{int(from_marker.row) + 1}"
                                )
                            except Exception:  # noqa: BLE001
                                anchor_cell = ""
                        width = getattr(chart, "width", None)
                        height = getattr(chart, "height", None)
                        anchor_ext = getattr(anchor, "ext", None)
                        if anchor_ext is not None:
                            try:
                                if getattr(anchor_ext, "cx", None) is not None:
                                    width = float(anchor_ext.cx) / 360000.0
                                if getattr(anchor_ext, "cy", None) is not None:
                                    height = float(anchor_ext.cy) / 360000.0
                            except (TypeError, ValueError, OverflowError):
                                pass
                        x_title, y_title = excel_chart_axis_titles(chart)
                        number_formats = excel_chart_number_formats(chart)
                        charts_out.append(
                            {
                                "index": chart_index,
                                "chart_type": excel_chart_type_name(chart),
                                "grouping": {
                                    "clustered": "clustered",
                                    "standard": "standard",
                                    "stacked": "stacked",
                                    "percentStacked": "percent_stacked",
                                }.get(
                                    _as_text(getattr(chart, "grouping", "") or ""),
                                    _as_text(getattr(chart, "grouping", "") or ""),
                                ),
                                "title": excel_chart_title_text(chart),
                                "x_title": x_title,
                                "y_title": y_title,
                                "legend": legend is not None,
                                "legend_position": _as_text(getattr(legend, "legendPos", ""))
                                if legend is not None
                                else "",
                                "data_labels": excel_chart_data_labels(chart),
                                "value_axis": excel_chart_value_axis_info(chart),
                                "secondary_axis": excel_chart_secondary_axis_info(chart),
                                "axis_number_format": number_formats["axis"],
                                "data_labels_number_format": number_formats["data_labels"],
                                "anchor": anchor_cell,
                                "width_cm": round(float(width), 2)
                                if isinstance(width, (int, float))
                                else None,
                                "height_cm": round(float(height), 2)
                                if isinstance(height, (int, float))
                                else None,
                                "series": excel_chart_series_info(chart),
                            }
                        )
                except Exception:  # noqa: BLE001
                    charts_out = []
            sheets_out.append(
                {
                    "name": sheet_name,
                    "headers": headers,
                    "values": data_values,
                    "max_row": effective_max_row,
                    "max_col": int(ws.max_column or 0),
                    "range": f"{get_column_letter(min_col)}{min_row}:{get_column_letter(max_col)}{effective_max_row}",
                    "formulas": formulas[:500],
                    "tables": tables_out,
                    "pivot_tables": pivot_tables_map.get(sheet_name, []),
                    "charts": charts_out,
                    "truncated": truncated,
                }
            )
            if actual_rows == 0:
                sheets_out[-1]["truncated"] = False
        return _ok(
            tool,
            file=str(path),
            format=suffix.lstrip("."),
            sheets=sheets_out,
            sheet_count=len(sheets_out),
            row_count=sum(len(s["values"]) for s in sheets_out),
            formula_count=sum(len(s["formulas"]) for s in sheets_out),
        )
    finally:
        wb.close()
        if cached_wb is not None:
            cached_wb.close()


def _normalize_headers(raw_headers: list[Any]) -> list[str]:
    return [
        str(h).strip() if h is not None and str(h).strip() else f"列{idx + 1}"
        for idx, h in enumerate(raw_headers)
    ]


def _matches_filter(cell: Any, wanted: Any) -> bool:
    candidates = wanted if isinstance(wanted, list) else [wanted]
    for value in candidates:
        if isinstance(value, bool) and isinstance(cell, bool):
            if cell == value:
                return True
        elif isinstance(value, (int, float, Decimal)) and isinstance(cell, (int, float, Decimal)):
            if float(cell) == float(value):
                return True
        elif str(cell).strip() == str(value).strip():
            return True
    return False


def _filter_values(headers: list[str], values: list[list[Any]], filters: Any) -> list[list[Any]]:
    if not isinstance(filters, dict) or not filters:
        return values
    col_index = {name: idx for idx, name in enumerate(headers)}
    unknown = [name for name in filters if name not in col_index]
    if unknown:
        raise ValueError(f"filters 列不存在: {unknown}")
    return [
        row
        for row in values
        if isinstance(row, list)
        and any(row[col_index[name]] is not None and row[col_index[name]] != "" for name in filters)
        and all(_matches_filter(row[col_index[name]], wanted) for name, wanted in filters.items())
    ]


def _column_letters(headers: list[str], names: Any) -> list[str]:
    from openpyxl.utils import get_column_letter

    if not isinstance(names, list):
        return []
    return [get_column_letter(headers.index(str(n)) + 1) for n in names if str(n) in headers]


def _read_source_table(path: Path, sheet: Any) -> tuple[str, list[str], list[list[Any]]]:
    read_args: dict[str, Any] = {
        "__tool_name": EXCEL_READ_TOOL,
        "header": True,
        "include_formulas": False,
        "max_rows": _MAX_SHEET_ROWS,
        "max_cols": 100,
    }
    if sheet:
        read_args["sheet"] = sheet
    parsed = _excel_read_sync(path, read_args)
    if not parsed.get("ok"):
        raise ValueError(str(parsed.get("error") or "读取源表失败"))
    sheets = parsed.get("sheets") or []
    if not sheets:
        raise ValueError("源表没有可读工作表")
    first = sheets[0]
    return (
        str(first.get("name") or ""),
        _normalize_headers(first.get("headers") or []),
        list(first.get("values") or []),
    )


def _aggregate_table(
    headers: list[str],
    values: list[list[Any]],
    group_by: list[str],
    aggregations: list[dict[str, Any]],
) -> tuple[list[dict[str, Any]], list[str], int]:
    """按分组列算聚合；ratio 的分母是该组全部行数。"""
    col_index = {name: idx for idx, name in enumerate(headers)}
    prepared: list[dict[str, Any]] = []
    allowed = {"sum", "count", "count_where", "count_distinct", "avg", "min", "max", "ratio"}
    for pos, item in enumerate(aggregations):
        if not isinstance(item, dict):
            raise ValueError(f"aggregations[{pos}] 必须是对象")
        op = str(item.get("op") or "count").strip().lower()
        if op not in allowed:
            raise ValueError(f"不支持的聚合 {op}")
        column = str(item.get("column") or "")
        if column and column not in col_index:
            raise ValueError(f"聚合列不存在: {column}")
        alias = str(item.get("as") or f"{op}_{column or '行数'}").strip() or f"{op}_{pos + 1}"
        prepared.append(
            {
                "op": op,
                "idx": col_index.get(column) if column else None,
                "equals": item.get("equals"),
                "as": alias,
            }
        )
    buckets: dict[tuple[str, ...], dict[str, Any]] = {}
    for row in values:
        if not isinstance(row, list) or all(v is None or v == "" for v in row):
            continue
        key = tuple(str(row[col_index[name]]) if row[col_index[name]] is not None else "" for name in group_by)
        bucket = buckets.setdefault(key, {"count": 0, "aggs": [{"sum": 0.0, "n": 0, "distinct": set(), "min": None, "max": None, "where": 0} for _ in prepared]})
        bucket["count"] += 1
        for pos, agg in enumerate(prepared):
            target = bucket["aggs"][pos]
            if agg["idx"] is None:
                continue
            raw = row[agg["idx"]]
            if agg["op"] in {"count_where", "ratio"}:
                if _matches_filter(raw, agg["equals"]):
                    target["where"] += 1
                continue
            if agg["op"] == "count_distinct":
                target["distinct"].add(str(raw))
                continue
            if raw is None or raw == "":
                continue
            try:
                num = float(raw)
            except (TypeError, ValueError):
                continue
            target["sum"] += num
            target["n"] += 1
            target["min"] = num if target["min"] is None else min(target["min"], num)
            target["max"] = num if target["max"] is None else max(target["max"], num)

    rows_out: list[dict[str, Any]] = []
    total_by_alias: dict[str, float] = {agg["as"]: 0.0 for agg in prepared}
    total_rows = 0
    for key, bucket in buckets.items():
        item: dict[str, Any] = {name: key[idx] for idx, name in enumerate(group_by)}
        total_rows += bucket["count"]
        for pos, agg in enumerate(prepared):
            target = bucket["aggs"][pos]
            op = agg["op"]
            if op == "count":
                value: Any = bucket["count"]
            elif op == "count_where":
                value = target["where"]
            elif op == "ratio":
                value = round(target["where"] / bucket["count"], 4) if bucket["count"] else 0
            elif op == "count_distinct":
                value = len(target["distinct"])
            elif op == "sum":
                value = round(target["sum"], 2)
            elif op == "avg":
                value = round(target["sum"] / target["n"], 4) if target["n"] else 0
            elif op == "min":
                value = target["min"]
            else:
                value = target["max"]
            item[agg["as"]] = value
            if isinstance(value, (int, float)):
                if op in {"count", "count_where", "sum"}:
                    total_by_alias[agg["as"]] += float(value)
        rows_out.append(item)
    if prepared and prepared[0]["op"] == "ratio":
        # ratio 的合计不累加各组分，按全体行数重算更真实
        for agg in prepared:
            if agg["op"] == "ratio" and total_rows:
                total_by_alias[agg["as"]] = 0.0
    return rows_out, [a["as"] for a in prepared], len(buckets)


def _build_summary_sheet(
    spec: dict[str, Any],
    headers: list[str],
    values: list[list[Any]],
) -> dict[str, Any]:
    name = str(spec.get("sheet_name") or "汇总")
    group_by = [str(x) for x in spec.get("group_by") or []]
    missing = [x for x in group_by if x not in headers]
    if missing:
        raise ValueError(f"分组列不存在: {missing}")
    aggregations = spec.get("aggregations") or [{"op": "count", "as": "行数"}]
    rows, aliases, _ = _aggregate_table(headers, values, group_by, aggregations)
    header_row = group_by + aliases
    sheet_rows: list[list[Any]] = [header_row]
    for item in rows:
        sheet_rows.append([item.get(col) for col in header_row])
    if spec.get("total_row", True) and rows:
        from openpyxl.utils import get_column_letter

        total_row: list[Any] = ["合计"] + [""] * (len(header_row) - 1)
        first_data = 2
        last_data = len(sheet_rows)
        for pos, _alias in enumerate(aliases):
            col_letter = get_column_letter(len(group_by) + pos + 1)
            op = str((aggregations[pos] or {}).get("op") or "count").lower() if pos < len(aggregations) else "count"
            if op in {"sum", "count", "count_where"}:
                total_row[len(group_by) + pos] = f"=SUM({col_letter}{first_data}:{col_letter}{last_data})"
            elif op == "avg":
                total_row[len(group_by) + pos] = f"=AVERAGE({col_letter}{first_data}:{col_letter}{last_data})"
            else:
                total_row[len(group_by) + pos] = ""
        sheet_rows.append(total_row)
    money_columns = _column_letters(header_row, spec.get("money_columns"))
    percent_columns = _column_letters(header_row, spec.get("percent_columns"))
    return {
        "name": name,
        "rows": sheet_rows,
        "header": True,
        "money_columns": money_columns,
        "formats": ({f"{c}2:{c}{len(sheet_rows)}": "0.00%" for c in percent_columns} if percent_columns else {}),
    }


def _excel_report_sync(source_path: Path, out_path: Path, arguments: dict[str, Any]) -> dict[str, Any]:
    tool = EXCEL_REPORT_TOOL
    sheet_name, headers, values = _read_source_table(source_path, arguments.get("source_sheet"))
    detail_spec = arguments.get("detail") or {}
    if not isinstance(detail_spec, dict):
        return _error(tool, "INVALID_INPUT", "detail 必须是对象")
    detail_name = str(detail_spec.get("sheet_name") or "明细")
    detail_filters = detail_spec.get("filters") or arguments.get("filters") or {}
    try:
        detail_values = _filter_values(headers, values, detail_filters)
    except ValueError as exc:
        return _error(tool, "COLUMN_NOT_FOUND", str(exc))
    detail_columns = [str(x) for x in detail_spec.get("columns") or headers]
    missing_cols = [x for x in detail_columns if x not in headers]
    if missing_cols:
        return _error(tool, "COLUMN_NOT_FOUND", f"detail.columns 不存在: {missing_cols}")
    projected = [[row[headers.index(col)] if headers.index(col) < len(row) else None for col in detail_columns] for row in detail_values]

    sheets: list[dict[str, Any]] = []
    if arguments.get("overview", True) is not False:
        overview_rows: list[list[Any]] = [
            ["指标", "数值"],
            ["源工作表", sheet_name],
            ["源表行数", len(values)],
            ["明细行数", len(projected)],
        ]
        for money_col in arguments.get("overview_sum_columns") or []:
            if str(money_col) in detail_columns:
                idx = detail_columns.index(str(money_col))
                overview_rows.append([f"{money_col}合计", f"=SUM('{detail_name}'!{get_column_letter_from_header(detail_columns, idx)}2:{get_column_letter_from_header(detail_columns, idx)}{len(projected) + 1})"])
        sheets.append({"name": "总览", "rows": overview_rows, "header": True})
    sheets.append(
        {
            "name": detail_name,
            "rows": [detail_columns] + projected,
            "header": True,
            "money_columns": _column_letters(detail_columns, arguments.get("money_columns")),
            "formats": _percent_formats(detail_columns, arguments.get("percent_columns"), len(projected) + 1),
        }
    )
    for spec in arguments.get("summaries") or []:
        if not isinstance(spec, dict):
            return _error(tool, "INVALID_INPUT", "summaries 每项必须是对象")
        try:
            sheets.append(_build_summary_sheet(spec, headers, values))
        except ValueError as exc:
            return _error(tool, "INVALID_INPUT", str(exc))
    for spec in arguments.get("extra_details") or []:
        if not isinstance(spec, dict):
            return _error(tool, "INVALID_INPUT", "extra_details 每项必须是对象")
        extra_name = str(spec.get("sheet_name") or "明细2")
        try:
            extra_values = _filter_values(headers, values, spec.get("filters") or {})
        except ValueError as exc:
            return _error(tool, "COLUMN_NOT_FOUND", str(exc))
        cols = [str(x) for x in spec.get("columns") or headers]
        extra_rows = [[row[headers.index(col)] if headers.index(col) < len(row) else None for col in cols] for row in extra_values]
        sheets.append(
            {
                "name": extra_name,
                "rows": [cols] + extra_rows,
                "header": True,
                "money_columns": _column_letters(cols, spec.get("money_columns") or arguments.get("money_columns")),
            }
        )
    write_args = {"sheets": sheets, "__tool_name": EXCEL_WRITE_TOOL, "overwrite": True}
    result = _excel_write_sync(out_path, write_args)
    if not result.get("ok"):
        return result
    return _ok(
        tool,
        file=str(out_path),
        source=str(source_path),
        sheets=[s["name"] for s in sheets],
        detail_rows=len(projected),
        summary_count=len(arguments.get("summaries") or []),
        bytes=result.get("bytes"),
    )


def _excel_filter_write_sync(source_path: Path, out_path: Path, arguments: dict[str, Any]) -> dict[str, Any]:
    tool = EXCEL_FILTER_TOOL
    _sheet_name, headers, values = _read_source_table(source_path, arguments.get("source_sheet"))
    try:
        filtered = _filter_values(headers, values, arguments.get("filters") or {})
    except ValueError as exc:
        return _error(tool, "COLUMN_NOT_FOUND", str(exc))
    columns = [str(x) for x in arguments.get("columns") or headers]
    missing = [x for x in columns if x not in headers]
    if missing:
        return _error(tool, "COLUMN_NOT_FOUND", f"columns 不存在: {missing}")
    rows = [[row[headers.index(col)] if headers.index(col) < len(row) else None for col in columns] for row in filtered]
    result = _excel_write_sync(
        out_path,
        {
            "sheets": [
                {
                    "name": str(arguments.get("sheet_name") or "明细"),
                    "rows": [columns] + rows,
                    "header": True,
                    "money_columns": _column_letters(columns, arguments.get("money_columns")),
                }
            ],
            "__tool_name": EXCEL_WRITE_TOOL,
            "overwrite": True,
        },
    )
    if not result.get("ok"):
        return result
    return _ok(
        tool,
        file=str(out_path),
        source=str(source_path),
        row_count=len(rows),
        columns=columns,
        bytes=result.get("bytes"),
    )


def get_column_letter_from_header(headers: list[str], idx: int) -> str:
    from openpyxl.utils import get_column_letter

    return get_column_letter(idx + 1)


def _percent_formats(headers: list[str], names: Any, last_row: int) -> dict[str, str]:
    letters = _column_letters(headers, names)
    return {f"{c}2:{c}{last_row}": "0.00%" for c in letters} if letters else {}


def _excel_aggregate_sync(path: Path, arguments: dict[str, Any]) -> dict[str, Any]:
    """对工作簿做分组统计，避免把 2000+ 行原样塞进模型上下文。"""
    tool = EXCEL_AGGREGATE_TOOL
    read_args: dict[str, Any] = {
        "__tool_name": EXCEL_READ_TOOL,
        "header": True,
        "include_formulas": False,
        "max_rows": _MAX_SHEET_ROWS,
        "max_cols": 100,
    }
    if arguments.get("sheet"):
        read_args["sheet"] = arguments.get("sheet")
    parsed = _excel_read_sync(path, read_args)
    if not parsed.get("ok"):
        return _error(tool, str(parsed.get("errorCode") or "READ_FAILED"), str(parsed.get("error") or "读取失败"))
    sheets = parsed.get("sheets") or []
    if not sheets:
        return _error(tool, "SHEET_NOT_FOUND", "工作簿没有可读工作表")
    sheet = sheets[0]
    raw_headers = sheet.get("headers") or []
    headers = [
        str(h).strip() if h is not None and str(h).strip() else f"列{idx + 1}"
        for idx, h in enumerate(raw_headers)
    ]
    values = sheet.get("values") or []
    col_index = {name: idx for idx, name in enumerate(headers)}

    filters = arguments.get("filters") or {}
    if not isinstance(filters, dict):
        return _error(tool, "INVALID_INPUT", "filters 必须是对象，键为列名")
    unknown = [name for name in filters if name not in col_index]
    if unknown:
        return _error(tool, "COLUMN_NOT_FOUND", f"filters 列不存在: {unknown}；可用: {headers}")

    group_by = arguments.get("group_by") or []
    if not isinstance(group_by, list) or not all(isinstance(x, str) for x in group_by):
        return _error(tool, "INVALID_INPUT", "group_by 必须是列名数组")
    missing_groups = [name for name in group_by if name not in col_index]
    if missing_groups:
        return _error(tool, "COLUMN_NOT_FOUND", f"group_by 列不存在: {missing_groups}；可用: {headers}")

    aggregations = arguments.get("aggregations") or [{"op": "count", "as": "行数"}]
    detail = bool(arguments.get("detail", False))
    detail_limit = max(1, min(int(arguments.get("detail_limit") or 5000), 10_000))
    detail_rows: list[list[Any]] = []
    if not isinstance(aggregations, list) or not aggregations:
        return _error(tool, "INVALID_INPUT", "aggregations 必须是非空数组")
    normalized_aggs: list[dict[str, Any]] = []
    allowed_ops = {"sum", "count", "count_distinct", "avg", "min", "max"}
    for pos, item in enumerate(aggregations):
        if not isinstance(item, dict):
            return _error(tool, "INVALID_INPUT", f"aggregations[{pos}] 必须是对象")
        op = str(item.get("op") or "count").strip().lower()
        if op not in allowed_ops:
            return _error(tool, "INVALID_INPUT", f"不支持的聚合 {op}，可用: {sorted(allowed_ops)}")
        column = item.get("column")
        if op != "count" and not column:
            return _error(tool, "INVALID_INPUT", f"{op} 必须传 column")
        idx = None
        if column:
            if str(column) not in col_index:
                return _error(tool, "COLUMN_NOT_FOUND", f"聚合列不存在: {column}；可用: {headers}")
            idx = col_index[str(column)]
        alias = str(item.get("as") or f"{op}_{column or '行数'}").strip() or f"{op}_{pos + 1}"
        normalized_aggs.append({"op": op, "column": str(column) if column else "", "idx": idx, "as": alias})

    def match_filter(cell: Any, wanted: Any) -> bool:
        candidates = wanted if isinstance(wanted, list) else [wanted]
        for value in candidates:
            if isinstance(value, bool) and isinstance(cell, bool):
                if cell == value:
                    return True
            elif isinstance(value, (int, float, Decimal)) and isinstance(cell, (int, float, Decimal)):
                if float(cell) == float(value):
                    return True
            elif str(cell).strip() == str(value).strip():
                return True
        return False

    buckets: dict[tuple[str, ...], dict[str, Any]] = {}
    scanned = 0
    filtered = 0
    for row in values:
        if not isinstance(row, list) or all(v is None or v == "" for v in row):
            continue
        scanned += 1
        if any(not match_filter(row[col_index[name]], wanted) for name, wanted in filters.items()):
            continue
        filtered += 1
        if detail and len(detail_rows) < detail_limit:
            detail_rows.append([_json_value(v) for v in row[: len(headers)]])
        key = tuple(str(row[col_index[name]]) if row[col_index[name]] is not None else "" for name in group_by)
        bucket = buckets.get(key)
        if bucket is None:
            bucket = {
                "count": 0,
                "aggs": [
                    {"sum": 0.0, "n": 0, "distinct": set(), "min": None, "max": None}
                    for _ in normalized_aggs
                ],
            }
            buckets[key] = bucket
        bucket["count"] += 1
        for pos, agg in enumerate(normalized_aggs):
            target = bucket["aggs"][pos]
            if agg["idx"] is None:
                continue
            raw = row[agg["idx"]]
            if agg["op"] == "count_distinct":
                target["distinct"].add(str(raw))
                continue
            if raw is None or raw == "":
                continue
            try:
                num = float(raw)
            except (TypeError, ValueError):
                continue
            target["sum"] += num
            target["n"] += 1
            if target["min"] is None or num < target["min"]:
                target["min"] = num
            if target["max"] is None or num > target["max"]:
                target["max"] = num

    rows_out: list[dict[str, Any]] = []
    for key, bucket in buckets.items():
        item: dict[str, Any] = {name: key[idx] for idx, name in enumerate(group_by)}
        for pos, agg in enumerate(normalized_aggs):
            target = bucket["aggs"][pos]
            op = agg["op"]
            if op == "count":
                value: Any = bucket["count"]
            elif op == "count_distinct":
                value = len(target["distinct"])
            elif op == "sum":
                value = round(target["sum"], 2)
            elif op == "avg":
                value = round(target["sum"] / target["n"], 4) if target["n"] else 0
            elif op == "min":
                value = target["min"]
            else:
                value = target["max"]
            item[agg["as"]] = value
        rows_out.append(item)

    sort_by = _as_text(arguments.get("sort_by") or "").strip()
    if sort_by:
        if rows_out and sort_by not in rows_out[0]:
            return _error(tool, "COLUMN_NOT_FOUND", f"sort_by 不存在: {sort_by}")
        non_null = [r[sort_by] for r in rows_out if r.get(sort_by) is not None]
        numeric = all(isinstance(v, (int, float)) for v in non_null) if non_null else False
        rows_out.sort(
            key=lambda r: float(r.get(sort_by) or 0) if numeric else str(r.get(sort_by) or ""),
            reverse=bool(arguments.get("sort_desc", False)),
        )
    limit = max(1, min(int(arguments.get("limit") or 200), 5000))
    truncated = len(rows_out) > limit
    rows_out = rows_out[:limit]
    return _ok(
        tool,
        file=str(path),
        sheet=sheet.get("name"),
        group_by=group_by,
        columns=(group_by + [a["as"] for a in normalized_aggs]),
        rows=rows_out,
        row_count=len(rows_out),
        group_count=len(buckets),
        scanned_rows=scanned,
        filtered_rows=filtered,
        truncated=truncated or bool(sheet.get("truncated")),
        detail_columns=headers if detail else [],
        detail_rows=detail_rows,
        detail_truncated=bool(detail and filtered > len(detail_rows)),
    )


HARMONY_EXCEL_FONT_NAME = "HarmonyOS Sans SC"


def _excel_write_sync(path: Path, arguments: dict[str, Any]) -> dict[str, Any]:
    from openpyxl import Workbook, load_workbook
    from openpyxl.styles import Alignment, Font, PatternFill
    from openpyxl.utils import get_column_letter

    tool = EXCEL_WRITE_TOOL
    mode = _as_text(arguments.get("mode") or "create").strip().lower()
    if mode not in {"create", "update"}:
        return _error(tool, "INVALID_INPUT", "mode 只能是 create 或 update")
    if mode == "update" and not path.exists():
        return _error(tool, "FILE_NOT_FOUND", f"update 需要已有文件: {path}")
    if mode == "create" and path.exists() and not bool(arguments.get("overwrite", False)):
        return _error(tool, "FILE_EXISTS", "目标已存在，确认覆盖请传 overwrite=true")

    specs: list[dict[str, Any]] = []
    sheets_arg = arguments.get("sheets")
    if isinstance(sheets_arg, list) and sheets_arg:
        for item in sheets_arg:
            if not isinstance(item, dict):
                return _error(tool, "INVALID_INPUT", "sheets 每项必须是对象")
            specs.append(dict(item))
    else:
        rows, err = _normalize_rows(arguments.get("rows"), tool)
        if err:
            return err
        specs.append({"name": _as_text(arguments.get("sheet_name") or "Sheet1"), "rows": rows})

    if mode == "create":
        wb = Workbook()
        wb.remove(wb.active)
        # openpyxl 默认字体 0 是 Calibri：新建工作簿把默认字体改为项目统一的 HarmonyOS Sans SC，
        # 未显式设字体的单元格与后续新增单元格都继承该字体。
        wb._fonts[0] = Font(name=HARMONY_EXCEL_FONT_NAME, size=11)
        # 图表标题、坐标轴、图例等未显式设字体的文本继承工作簿主题字，一同换成项目字体。
        wb.loaded_theme = _harmony_xlsx_theme_bytes()
    else:
        try:
            wb = load_workbook(str(path))
        except Exception as exc:  # noqa: BLE001
            return _error(tool, "READ_FAILED", f"现有工作簿打不开: {exc}")

    total_cells = 0
    sheet_receipts: list[dict[str, Any]] = []
    for spec in specs:
        name = re.sub(r"[\[\]:*?/\\]", "_", _as_text(spec.get("name") or "Sheet1"))[:31] or "Sheet1"
        rows, err = _normalize_rows(spec.get("rows"), tool)
        if err:
            return err
        if not rows:
            return _error(tool, "INVALID_INPUT", f"工作表 {name} 的 rows 不能为空")
        if name in wb.sheetnames:
            ws = wb[name]
            replace = bool(spec.get("replace", False))
            if replace:
                ws.delete_rows(1, ws.max_row)
            start_row = 1 if ws.max_row == 1 and ws["A1"].value is None else ws.max_row + 1
        else:
            ws = wb.create_sheet(title=name)
            start_row = 1
        header = bool(spec.get("header", arguments.get("header", True)))
        for r_off, row in enumerate(rows):
            for c_off, value in enumerate(row, start=1):
                ws.cell(row=start_row + r_off, column=c_off, value=value)
        total_cells += sum(len(row) for row in rows)
        first_row = start_row
        last_row = start_row + len(rows) - 1
        max_col = max(len(row) for row in rows)

        if header:
            for cell in ws[first_row]:
                cell.font = Font(name=HARMONY_EXCEL_FONT_NAME, bold=True, color="FFFFFF")
                cell.fill = PatternFill("solid", fgColor="1F4E79")
                cell.alignment = Alignment(horizontal="center", vertical="center")
            ws.freeze_panes = ws.cell(row=first_row + 1, column=1)
            if max_col > 0 and last_row >= first_row:
                ws.auto_filter.ref = f"A{first_row}:{get_column_letter(max_col)}{last_row}"

        widths = spec.get("column_widths") or arguments.get("column_widths")
        if isinstance(widths, dict):
            for col_key, width in widths.items():
                if re.fullmatch(r"[A-Za-z]{1,3}", str(col_key)):
                    ws.column_dimensions[str(col_key).upper()].width = float(width)
        elif isinstance(widths, list):
            for idx, width in enumerate(widths, start=1):
                ws.column_dimensions[get_column_letter(idx)].width = float(width)
        else:
            for col_idx in range(1, max_col + 1):
                sample = [ws.cell(row=r, column=col_idx).value for r in range(first_row, min(last_row, first_row + 50) + 1)]
                longest = max((len(str(x)) for x in sample if x is not None), default=8)
                ws.column_dimensions[get_column_letter(col_idx)].width = min(40, max(10, longest + 2))

        money_cols = spec.get("money_columns") or arguments.get("money_columns") or []
        for col in money_cols if isinstance(money_cols, list) else []:
            _apply_number_format(ws, str(col), "#,##0.00")
        formats = spec.get("formats") or arguments.get("formats")
        if isinstance(formats, dict):
            for cell_range, fmt in formats.items():
                _apply_number_format(ws, str(cell_range), str(fmt))

        sheet_receipts.append(
            {
                "name": name,
                "rows": len(rows),
                "columns": max_col,
                "start_row": first_row,
                "end_row": last_row,
                "header": header,
            }
        )

    def save(tmp: str) -> None:
        wb.save(tmp)

    try:
        _atomic_save(path, save)
    except Exception as exc:  # noqa: BLE001
        return _error(tool, "WRITE_FAILED", f"工作簿保存失败: {exc}")
    return _ok(
        tool,
        file=str(path),
        mode=mode,
        sheets=sheet_receipts,
        cells_written=total_cells,
        bytes=path.stat().st_size,
    )


def _excel_edit_sync(path: Path, arguments: dict[str, Any]) -> dict[str, Any]:
    from copy import copy

    from openpyxl import load_workbook
    from openpyxl.cell.cell import MergedCell
    from openpyxl.styles import Alignment, Border, Color, Font, PatternFill, Side
    from openpyxl.utils import column_index_from_string, get_column_letter

    tool = EXCEL_EDIT_TOOL
    raw_operations = _as_list(arguments.get("operations"))
    if not raw_operations:
        return _error(tool, "INVALID_INPUT", "operations 必须是非空数组")
    if len(raw_operations) > 200:
        return _error(tool, "TOO_MANY_OPERATIONS", "单次最多 200 个编辑操作，请分批修改")
    try:
        wb = load_workbook(
            str(path), keep_vba=path.suffix.lower() == ".xlsm", rich_text=True
        )
    except Exception as exc:  # noqa: BLE001
        return _error(tool, "READ_FAILED", f"工作簿打不开: {exc}")

    max_row_excel = 1_048_576
    max_col_excel = 16_384
    max_range_cells = 100_000

    def resolve_sheet(raw: Any, op_index: int) -> tuple[Any | None, dict[str, Any] | None]:
        if raw is None or (isinstance(raw, str) and not raw.strip()):
            ws = wb.active
            if ws is None:
                return None, _error(tool, "SHEET_NOT_FOUND", "工作簿没有可用工作表", operation=op_index)
            return ws, None
        text = _as_text(raw).strip()
        if text.isdigit():
            idx = int(text) - 1
            if idx < 0 or idx >= len(wb.sheetnames):
                return None, _error(
                    tool,
                    "SHEET_NOT_FOUND",
                    f"工作表序号 {text} 超出 1-{len(wb.sheetnames)}",
                    operation=op_index,
                )
            return wb[wb.sheetnames[idx]], None
        if text in wb.sheetnames:
            return wb[text], None
        return None, _error(
            tool,
            "SHEET_NOT_FOUND",
            f"工作表不存在: {text}；可用: {wb.sheetnames}",
            operation=op_index,
        )

    def parse_cell(raw: Any, op_index: int) -> tuple[int | None, int | None, dict[str, Any] | None]:
        text = _as_text(raw).strip()
        match = re.fullmatch(r"([A-Za-z]{1,3})([1-9][0-9]*)", text)
        if not match:
            return None, None, _error(
                tool, "INVALID_INPUT", f"operations[{op_index}] 的 cell 必须形如 A1", operation=op_index
            )
        col = column_index_from_string(match.group(1).upper())
        row = int(match.group(2))
        if row > max_row_excel or col > max_col_excel:
            return None, None, _error(
                tool, "INDEX_OUT_OF_RANGE", f"单元格 {text} 超出 Excel 范围", operation=op_index
            )
        return row, col, None

    def parse_range(raw: Any, op_index: int) -> tuple[int | None, int | None, int | None, int | None, dict[str, Any] | None]:
        range_text = _as_text(raw).strip()
        match = _RANGE_RE.match(range_text)
        if not match:
            return None, None, None, None, _error(
                tool, "INVALID_RANGE", f"operations[{op_index}] 的 range 必须形如 A1:C10", operation=op_index
            )
        c1 = column_index_from_string(match.group(1).upper())
        r1 = int(match.group(2))
        c2 = column_index_from_string(match.group(3).upper())
        r2 = int(match.group(4))
        if c1 > c2 or r1 > r2 or c2 > max_col_excel or r2 > max_row_excel:
            return None, None, None, None, _error(
                tool,
                "INVALID_RANGE",
                f"operations[{op_index}] 的 range 起点不能大于终点且需在 Excel 范围内",
                operation=op_index,
            )
        return r1, c1, r2, c2, None

    def resolve_chart_data_columns(
        raw_op: dict[str, Any], op_index: int
    ) -> tuple[dict[str, Any] | None, dict[str, Any] | None]:
        """解析图表 range/data_range/categories_range，返回数据区域与标题/分类信息。"""
        titles_from_data = raw_op.get("titles_from_data", True)
        if not isinstance(titles_from_data, bool):
            return None, _error(
                tool,
                "INVALID_INPUT",
                f"operations[{op_index}] 的 titles_from_data 必须是布尔值",
                operation=op_index,
            )
        raw_data_range = raw_op.get("data_range")
        raw_range = raw_op.get("range")
        raw_cat_range = raw_op.get("categories_range")
        if raw_data_range is not None and _as_text(raw_data_range).strip():
            dr1, dc1, dr2, dc2, err = parse_range(raw_data_range, op_index)
            if err:
                return None, err
            data_points = dr2 - dr1 + 1
            if titles_from_data and data_points < 2:
                return None, _error(
                    tool,
                    "INVALID_RANGE",
                    f"operations[{op_index}] 启用 titles_from_data 时 data_range 至少需要表头加一行数据",
                    operation=op_index,
                )
            if (dr2 - dr1 + 1) * (dc2 - dc1 + 1) > max_range_cells:
                return None, _error(
                    tool,
                    "INVALID_RANGE",
                    f"operations[{op_index}] 的 data_range 超过 {max_range_cells} 个单元格",
                    operation=op_index,
                )
            categories_bounds = None
            if raw_cat_range is not None and _as_text(raw_cat_range).strip():
                cr1, cc1, cr2, cc2, err = parse_range(raw_cat_range, op_index)
                if err:
                    return None, err
                expected_points = (dr2 - dr1) if titles_from_data else (dr2 - dr1 + 1)
                single_col = cc1 == cc2 and (cr2 - cr1 + 1) == expected_points
                single_row = cr1 == cr2 and (cc2 - cc1 + 1) == expected_points
                if not (single_col or single_row):
                    return None, _error(
                        tool,
                        "INVALID_RANGE",
                        f"operations[{op_index}] 的 categories_range 需为单行或单列且数量与数据点一致",
                        operation=op_index,
                    )
                categories_bounds = (cr1, cc1, cr2, cc2)
            return {
                "data_r1": dr1,
                "data_c1": dc1,
                "data_r2": dr2,
                "data_c2": dc2,
                "titles_from_data": titles_from_data,
                "categories_bounds": categories_bounds,
            }, None
        if raw_range is not None and _as_text(raw_range).strip():
            r1, c1, r2, c2, err = parse_range(raw_range, op_index)
            if err:
                return None, err
            if r2 - r1 < 1 or c2 - c1 < 1:
                return None, _error(
                    tool,
                    "INVALID_RANGE",
                    f"operations[{op_index}] 使用 range 推断时至少需要两行两列（首行表头、首列分类）",
                    operation=op_index,
                )
            if (r2 - r1 + 1) * (c2 - c1 + 1) > max_range_cells:
                return None, _error(
                    tool,
                    "INVALID_RANGE",
                    f"operations[{op_index}] 的 range 超过 {max_range_cells} 个单元格",
                    operation=op_index,
                )
            return {
                "data_r1": r1,
                "data_c1": c1 + 1,
                "data_r2": r2,
                "data_c2": c2,
                "titles_from_data": True,
                "categories_bounds": (r1 + 1, c1, r2, c1),
            }, None
        return None, _error(
            tool,
            "INVALID_INPUT",
            f"operations[{op_index}] 需要 range 或 data_range",
            operation=op_index,
        )

    def parse_hex_color(raw: Any, field: str, op_index: int) -> tuple[str | None, dict[str, Any] | None]:
        text = _as_text(raw).strip().lstrip("#").upper()
        if not re.fullmatch(r"[0-9A-F]{6}", text):
            return None, _error(
                tool, "INVALID_INPUT", f"operations[{op_index}] 的 {field} 必须是 6 位十六进制颜色", operation=op_index
            )
        return text, None

    def parse_positive_int(
        raw: Any, field: str, op_index: int, default: int | None = None
    ) -> tuple[int | None, dict[str, Any] | None]:
        if raw is None and default is not None:
            return default, None
        if isinstance(raw, bool):
            return None, _error(
                tool, "INVALID_INPUT", f"operations[{op_index}] 的 {field} 必须是整数", operation=op_index
            )
        try:
            value = int(raw)
        except (TypeError, ValueError):
            return None, _error(
                tool, "INVALID_INPUT", f"operations[{op_index}] 的 {field} 必须是整数", operation=op_index
            )
        return value, None

    def parse_col(raw: Any, op_index: int) -> tuple[int | None, dict[str, Any] | None]:
        if isinstance(raw, str) and re.fullmatch(r"[A-Za-z]{1,3}", raw.strip()):
            col = column_index_from_string(raw.strip().upper())
            if col > max_col_excel:
                return None, _error(tool, "INDEX_OUT_OF_RANGE", f"列 {raw} 超出 Excel 范围", operation=op_index)
            return col, None
        if isinstance(raw, bool):
            return None, _error(tool, "INVALID_INPUT", f"operations[{op_index}] 缺少列号 col", operation=op_index)
        try:
            col = int(raw)
        except (TypeError, ValueError):
            return None, _error(tool, "INVALID_INPUT", f"operations[{op_index}] 缺少列号 col", operation=op_index)
        if col < 1 or col > max_col_excel:
            return None, _error(tool, "INDEX_OUT_OF_RANGE", f"列 {col} 超出 Excel 范围", operation=op_index)
        return col, None

    def clean_value(raw: Any, op_index: int) -> tuple[Any, dict[str, Any] | None]:
        if isinstance(raw, (dict, list, tuple, set)):
            return None, _error(
                tool, "INVALID_INPUT", f"operations[{op_index}] 的单元格值只能是标量", operation=op_index
            )
        return raw, None

    def parse_amount(raw: Any, op_index: int) -> tuple[int | None, dict[str, Any] | None]:
        amount, err = parse_positive_int(raw, "amount", op_index, default=1)
        if err:
            return None, err
        if amount is None or amount < 1 or amount > 5000:
            return None, _error(
                tool, "INVALID_INPUT", f"operations[{op_index}] 的 amount 必须在 1-5000", operation=op_index
            )
        return amount, None

    def parse_outline_indices(
        raw: Any, kind: str, op_index: int
    ) -> tuple[list[int] | None, dict[str, Any] | None]:
        if raw is None:
            return None, _error(
                tool, "INVALID_INPUT", f"operations[{op_index}] 缺少 {kind}", operation=op_index
            )
        items = raw if isinstance(raw, (list, tuple)) else [raw]
        result: list[int] = []
        for item in items:
            if isinstance(item, bool) or item is None:
                return None, _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 {kind} 取值无效", operation=op_index
                )
            if isinstance(item, int):
                result.append(item)
                continue
            text = _as_text(item).strip()
            if not text:
                return None, _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 {kind} 不能为空", operation=op_index
                )
            for part in text.split(","):
                piece = part.strip()
                if not piece:
                    return None, _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {kind} 含空项", operation=op_index
                    )
                span = re.fullmatch(r"([^:]+):([^:]+)", piece)
                tokens = [span.group(1), span.group(2)] if span else [piece]
                values: list[int] = []
                for token in tokens:
                    tok = token.strip()
                    if kind == "rows" and tok.isdigit():
                        values.append(int(tok))
                    elif kind == "cols" and re.fullmatch(r"[A-Za-z]{1,3}", tok):
                        values.append(column_index_from_string(tok.upper()))
                    else:
                        return None, _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 {kind} 项无效: {piece}",
                            operation=op_index,
                        )
                if span:
                    lo, hi = values
                    if lo > hi:
                        return None, _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 {kind} 范围起点大于终点: {piece}",
                            operation=op_index,
                        )
                    result.extend(range(lo, hi + 1))
                else:
                    result.extend(values)
        limit = max_row_excel if kind == "rows" else max_col_excel
        if any(value < 1 or value > limit for value in result):
            return None, _error(
                tool,
                "INDEX_OUT_OF_RANGE",
                f"operations[{op_index}] 的 {kind} 超出 Excel 范围",
                operation=op_index,
            )
        unique_sorted = sorted(set(result))
        if len(unique_sorted) > 5000:
            return None, _error(
                tool, "INVALID_INPUT", f"operations[{op_index}] 的 {kind} 不能超过 5000 项", operation=op_index
            )
        return unique_sorted, None

    def contiguous_runs(indices: list[int]) -> list[tuple[int, int]]:
        runs: list[tuple[int, int]] = []
        for value in indices:
            if runs and value == runs[-1][1] + 1:
                runs[-1] = (runs[-1][0], value)
            else:
                runs.append((value, value))
        return runs

    def parse_table_bool(
        raw_op: dict[str, Any], field: str, op_index: int, default: bool | None = None
    ) -> tuple[bool | None, dict[str, Any] | None]:
        if field not in raw_op or raw_op.get(field) is None:
            return default, None
        raw_value = raw_op.get(field)
        if not isinstance(raw_value, bool):
            return None, _error(
                tool, "INVALID_INPUT", f"operations[{op_index}] 的 {field} 必须是布尔值", operation=op_index
            )
        return raw_value, None

    def parse_table_style_name(
        raw: Any, op_index: int, *, allow_none: bool = False
    ) -> tuple[str | None, dict[str, Any] | None]:
        text = _as_text(raw).strip()
        if allow_none and text.lower() in {"", "none"}:
            return "", None
        if not re.fullmatch(r"TableStyle(?:Light|Medium|Dark)\d{1,2}", text):
            return None, _error(
                tool,
                "INVALID_INPUT",
                f"operations[{op_index}] 的 style 需形如 TableStyleMedium9，可选 none 清除样式",
                operation=op_index,
            )
        return text, None

    def resolve_excel_table(
        raw_op: dict[str, Any], op_index: int
    ) -> tuple[Any | None, Any | None, dict[str, Any] | None]:
        raw_name = _as_text(raw_op.get("name")).strip()
        if not raw_name:
            return None, None, _error(
                tool, "INVALID_INPUT", f"operations[{op_index}] 缺少表格名称 name", operation=op_index
            )
        raw_sheet = raw_op.get("sheet")
        if raw_sheet is not None and _as_text(raw_sheet).strip():
            ws, err = resolve_sheet(raw_sheet, op_index)
            if err:
                return None, None, err
            for key in ws.tables.keys():
                table = ws.tables[key]
                display_name = _as_text(getattr(table, "displayName", key)).strip()
                if display_name.lower() == raw_name.lower():
                    return table, ws, None
            return None, None, _error(
                tool,
                "TABLE_NOT_FOUND",
                f"工作表「{ws.title}」中不存在表格: {raw_name}",
                operation=op_index,
            )
        matches: list[tuple[Any, Any]] = []
        for sheet in wb.worksheets:
            for key in sheet.tables.keys():
                table = sheet.tables[key]
                display_name = _as_text(getattr(table, "displayName", key)).strip()
                if display_name.lower() == raw_name.lower():
                    matches.append((table, sheet))
        if not matches:
            return None, None, _error(
                tool, "TABLE_NOT_FOUND", f"工作簿中不存在表格: {raw_name}", operation=op_index
            )
        return matches[0][0], matches[0][1], None

    def resolve_sheet_chart(
        raw_op: dict[str, Any], op_index: int
    ) -> tuple[Any | None, Any | None, int | None, dict[str, Any] | None]:
        ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
        if err:
            return None, None, None, err
        raw_index = raw_op.get("index")
        if isinstance(raw_index, bool):
            return None, None, None, _error(
                tool, "INVALID_INPUT", f"operations[{op_index}] 的 index 必须是整数", operation=op_index
            )
        try:
            chart_index = int(raw_index)
        except (TypeError, ValueError):
            return None, None, None, _error(
                tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 index", operation=op_index
            )
        charts = getattr(ws, "_charts", [])
        if chart_index < 0 or chart_index >= len(charts):
            return None, None, None, _error(
                tool,
                "INDEX_OUT_OF_RANGE",
                f"图表索引 {chart_index} 超出范围（当前共 {len(charts)} 个图表）",
                operation=op_index,
            )
        return ws, charts[chart_index], chart_index, None

    applied = 0
    cells_changed = 0
    removed_total = 0
    replaced_total = 0
    charts_added = 0
    chart_series_added = 0
    chart_series_deleted = 0
    chart_secondary_axis_updated = 0
    chart_grouping_updated = 0
    pivot_tables_created = 0
    chart_trendlines_updated = 0
    chart_error_bars_updated = 0
    table_totals_updated = 0
    images_added = 0
    for op_index, raw_op in enumerate(raw_operations):
        if not isinstance(raw_op, dict):
            return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 不是对象")
        op = _as_text(raw_op.get("op")).strip().lower()
        if op == "set_cell_rich_text":
            from openpyxl.cell.rich_text import CellRichText, TextBlock
            from openpyxl.cell.text import InlineFont

            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            row, col, err = parse_cell(raw_op.get("cell"), op_index)
            if err:
                return err
            raw_runs = raw_op.get("runs")
            if not isinstance(raw_runs, list) or not raw_runs:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 runs 必须是非空数组", operation=op_index
                )
            if len(raw_runs) > 64:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 runs 不能超过 64 段", operation=op_index
                )
            allowed_run_keys = {"text", "bold", "italic", "underline", "strike", "color", "font_name", "font_size"}
            total_length = 0
            blocks = []
            for run_index, raw_run in enumerate(raw_runs):
                if not isinstance(raw_run, dict):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 runs[{run_index}] 必须是对象",
                        operation=op_index,
                    )
                unknown_keys = set(raw_run) - allowed_run_keys
                if unknown_keys:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 runs[{run_index}] 含未知字段: {sorted(unknown_keys)}",
                        operation=op_index,
                    )
                run_text = raw_run.get("text")
                if not isinstance(run_text, str) or run_text == "":
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 runs[{run_index}] 缺少非空 text",
                        operation=op_index,
                    )
                total_length += len(run_text)
                if total_length > 32767:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的富文本总长度不能超过 32767 字",
                        operation=op_index,
                    )
                font_kwargs: dict[str, Any] = {}
                for flag_key, font_key in (
                    ("bold", "b"),
                    ("italic", "i"),
                    ("underline", "u"),
                    ("strike", "strike"),
                ):
                    if flag_key not in raw_run:
                        continue
                    flag_value = raw_run.get(flag_key)
                    if not isinstance(flag_value, bool):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 runs[{run_index}].{flag_key} 必须是布尔值",
                            operation=op_index,
                        )
                    if flag_key == "underline":
                        font_kwargs[font_key] = "single" if flag_value else "none"
                    else:
                        font_kwargs[font_key] = flag_value if flag_value else None
                if raw_run.get("color") is not None:
                    run_color, err = parse_hex_color(
                        raw_run.get("color"), f"runs[{run_index}].color", op_index
                    )
                    if err:
                        return err
                    font_kwargs["color"] = Color(rgb=f"FF{run_color}")
                if raw_run.get("font_name") is not None:
                    font_name = _as_text(raw_run.get("font_name")).strip()
                    if not font_name or len(font_name) > 64:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 runs[{run_index}].font_name 不能为空且不超过 64 字",
                            operation=op_index,
                        )
                    font_kwargs["rFont"] = font_name
                if raw_run.get("font_size") is not None:
                    raw_size = raw_run.get("font_size")
                    if isinstance(raw_size, bool):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 runs[{run_index}].font_size 必须是数字",
                            operation=op_index,
                        )
                    try:
                        font_size = float(raw_size)
                    except (TypeError, ValueError, OverflowError):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 runs[{run_index}].font_size 必须是数字",
                            operation=op_index,
                        )
                    if font_size != font_size or font_size < 6 or font_size > 72:
                        return _error(
                            tool,
                            "INDEX_OUT_OF_RANGE",
                            f"operations[{op_index}] 的 runs[{run_index}].font_size 需在 6-72 之间",
                            operation=op_index,
                        )
                    font_kwargs["sz"] = font_size
                blocks.append(TextBlock(InlineFont(**font_kwargs), run_text))
            ws.cell(row=row, column=col).value = CellRichText(blocks)
            cells_changed += 1
        elif op == "set_workbook_protection":
            from openpyxl.workbook.protection import WorkbookProtection

            protected = raw_op.get("protected", True)
            if not isinstance(protected, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 protected 必须是布尔值", operation=op_index
                )
            lock_structure = raw_op.get("lock_structure", True)
            lock_windows = raw_op.get("lock_windows", False)
            if not isinstance(lock_structure, bool) or not isinstance(lock_windows, bool):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 lock_structure/lock_windows 必须是布尔值",
                    operation=op_index,
                )
            password = ""
            if raw_op.get("password") is not None:
                raw_password = raw_op.get("password")
                if not isinstance(raw_password, str):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 password 必须是文本", operation=op_index
                    )
                if len(raw_password) > 64:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 password 不能超过 64 字", operation=op_index
                    )
                password = raw_password
            if not protected:
                wb.security = WorkbookProtection(lockStructure=False, lockWindows=False)
            else:
                protection = WorkbookProtection()
                protection.lockStructure = lock_structure
                protection.lockWindows = lock_windows
                if password:
                    protection.set_workbook_password(password)
                wb.security = protection
        elif op == "set_workbook_properties":
            property_map = {
                "title": "title",
                "subject": "subject",
                "creator": "creator",
                "keywords": "keywords",
                "description": "description",
                "category": "category",
                "language": "language",
                "version": "version",
                "last_modified_by": "lastModifiedBy",
            }
            updated_properties = 0
            for field, attr_name in property_map.items():
                if field not in raw_op:
                    continue
                value = raw_op.get(field)
                if value is None:
                    value = ""
                if not isinstance(value, str):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {field} 必须是文本", operation=op_index
                    )
                if len(value) > 1000:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {field} 不能超过 1000 字", operation=op_index
                    )
                setattr(wb.properties, attr_name, value)
                updated_properties += 1
            if updated_properties == 0:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 至少提供 title/subject/creator/keywords/description/category/language/version/last_modified_by 之一",
                    operation=op_index,
                )
        elif op == "set_cell":
            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            row, col, err = parse_cell(raw_op.get("cell"), op_index)
            if err:
                return err
            value, err = clean_value(raw_op.get("value"), op_index)
            if err:
                return err
            cell = ws.cell(row=row, column=col)
            cell.value = value
            fmt = _as_text(raw_op.get("number_format") or "").strip()
            if fmt:
                if len(fmt) > 120:
                    return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的 number_format 过长", operation=op_index)
                cell.number_format = fmt
            cells_changed += 1
        elif op == "set_range":
            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            r1, c1, r2, c2, err = parse_range(raw_op.get("range"), op_index)
            if err:
                return err
            height, width = r2 - r1 + 1, c2 - c1 + 1
            if height * width > max_range_cells:
                return _error(
                    tool, "TOO_MANY_CELLS", f"operations[{op_index}] 的 range 超过 {max_range_cells} 个单元格", operation=op_index
                )
            values = _as_list(raw_op.get("values"))
            if not isinstance(values, list) or len(values) != height:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 values 必须是 {height} 行数组",
                    operation=op_index,
                )
            clean_rows: list[list[Any]] = []
            for row_values in values:
                if not isinstance(row_values, list):
                    row_values = _as_list(row_values)
                if not isinstance(row_values, list) or len(row_values) != width:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 values 每行必须恰好 {width} 列",
                        operation=op_index,
                    )
                clean_row: list[Any] = []
                for item in row_values:
                    value, err = clean_value(item, op_index)
                    if err:
                        return err
                    clean_row.append(value)
                clean_rows.append(clean_row)
            fmt = _as_text(raw_op.get("number_format") or "").strip()
            if fmt and len(fmt) > 120:
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的 number_format 过长", operation=op_index)
            for r_off, row_values in enumerate(clean_rows):
                for c_off, value in enumerate(row_values):
                    cell = ws.cell(row=r1 + r_off, column=c1 + c_off)
                    cell.value = value
                    if fmt:
                        cell.number_format = fmt
            cells_changed += height * width
        elif op == "clear_range":
            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            r1, c1, r2, c2, err = parse_range(raw_op.get("range"), op_index)
            if err:
                return err
            height, width = r2 - r1 + 1, c2 - c1 + 1
            if height * width > max_range_cells:
                return _error(
                    tool, "TOO_MANY_CELLS", f"operations[{op_index}] 的 range 超过 {max_range_cells} 个单元格", operation=op_index
                )
            mode = _as_text(raw_op.get("mode") or "contents").strip().lower()
            if mode not in {"contents", "all"}:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 mode 仅支持 contents/all", operation=op_index
                )
            for r in range(r1, r2 + 1):
                for c in range(c1, c2 + 1):
                    cell = ws.cell(row=r, column=c)
                    if isinstance(cell, MergedCell):
                        continue
                    cell.value = None
                    if mode == "all":
                        cell.font = Font(name=HARMONY_EXCEL_FONT_NAME)
                        cell.fill = PatternFill(fill_type=None)
                        cell.border = Border()
                        cell.alignment = Alignment()
                        cell.number_format = "General"
            cells_changed += height * width
        elif op in {"fill_range", "fill_series"}:
            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            r1, c1, r2, c2, err = parse_range(raw_op.get("range"), op_index)
            if err:
                return err
            if r1 != r2 and c1 != c2:
                return _error(
                    tool,
                    "INVALID_RANGE",
                    f"operations[{op_index}] 的 range 仅支持单行或单列",
                    operation=op_index,
                )
            if r1 == r2 and c1 == c2:
                return _error(
                    tool, "INVALID_RANGE", f"operations[{op_index}] 的 range 至少包含两个单元格", operation=op_index
                )
            target_cells = [
                ws.cell(row=r, column=c)
                for r in range(r1, r2 + 1)
                for c in range(c1, c2 + 1)
                if not isinstance(ws.cell(row=r, column=c), MergedCell)
            ]
            if len(target_cells) < 2:
                return _error(
                    tool, "INVALID_RANGE", f"operations[{op_index}] 的可填充单元格不足两个", operation=op_index
                )
            if op == "fill_range":
                from openpyxl.formula.translate import Translator

                raw_source = raw_op.get("source")
                if raw_source is None or not _as_text(raw_source).strip():
                    source_cell = target_cells[0]
                else:
                    sr, sc, err = parse_cell(raw_source, op_index)
                    if err:
                        return err
                    source_cell = ws.cell(row=sr, column=sc)
                source_value = source_cell.value
                if source_value is None:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 source 单元格没有值", operation=op_index
                    )
                source_coord = source_cell.coordinate
                source_format = source_cell.number_format
                translated: list[Any] = []
                for cell in target_cells:
                    if isinstance(source_value, str) and source_value.startswith("="):
                        try:
                            new_value = Translator(source_value, origin=source_coord).translate_formula(
                                cell.coordinate
                            )
                        except Exception as exc:  # noqa: BLE001
                            return _error(
                                tool,
                                "INVALID_INPUT",
                                f"operations[{op_index}] 的公式无法平移: {exc}",
                                operation=op_index,
                            )
                    else:
                        new_value = source_value
                    translated.append(new_value)
                for cell, new_value in zip(target_cells, translated):
                    cell.value = new_value
                    if source_format:
                        cell.number_format = source_format
            else:
                raw_start = raw_op.get("start")
                if raw_start is None:
                    first_value = target_cells[0].value
                    if isinstance(first_value, bool) or not isinstance(first_value, (int, float)):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 缺少数字 start（或先在首个单元格填起始值）",
                            operation=op_index,
                        )
                    start = float(first_value)
                else:
                    if isinstance(raw_start, bool):
                        return _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的 start 必须是数字", operation=op_index
                        )
                    try:
                        start = float(raw_start)
                    except (TypeError, ValueError):
                        return _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的 start 必须是数字", operation=op_index
                        )
                if start != start or start in (float("inf"), float("-inf")):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 start 必须是有效数字", operation=op_index
                    )
                raw_step = raw_op.get("step")
                if raw_step is None:
                    step = 1.0
                else:
                    if isinstance(raw_step, bool):
                        return _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的 step 必须是数字", operation=op_index
                        )
                    try:
                        step = float(raw_step)
                    except (TypeError, ValueError):
                        return _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的 step 必须是数字", operation=op_index
                        )
                    if step != step or step in (float("inf"), float("-inf")):
                        return _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的 step 必须是有效数字", operation=op_index
                        )
                if step == 0:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 step 不能为 0", operation=op_index
                    )
                for idx, cell in enumerate(target_cells):
                    value = start + step * idx
                    if value.is_integer():
                        value = int(value)
                    cell.value = value
            cells_changed += len(target_cells)
        elif op in {"sort_range", "remove_duplicates"}:
            from functools import cmp_to_key

            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            r1, c1, r2, c2, err = parse_range(raw_op.get("range"), op_index)
            if err:
                return err
            if r1 >= r2:
                return _error(
                    tool, "INVALID_RANGE", f"operations[{op_index}] 的 range 至少包含两行", operation=op_index
                )
            for merged in ws.merged_cells.ranges:
                if not (
                    merged.max_col < c1
                    or merged.min_col > c2
                    or merged.max_row < r1
                    or merged.min_row > r2
                ):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的区域含合并单元格，暂不支持排序或去重",
                        operation=op_index,
                    )
            header = raw_op.get("header", True)
            if not isinstance(header, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 header 必须是布尔值", operation=op_index
                )
            start_row = r1 + 1 if header else r1
            if start_row > r2:
                return _error(
                    tool, "INVALID_RANGE", f"operations[{op_index}] 没有可处理的数据行", operation=op_index
                )

            def resolve_key_col(raw_col: Any) -> tuple[int | None, dict[str, Any] | None]:
                col, col_err = parse_col(raw_col, op_index)
                if col is not None:
                    return col, None
                if header:
                    needle = _as_text(raw_col).strip()
                    if needle:
                        for c in range(c1, c2 + 1):
                            if _as_text(ws.cell(row=r1, column=c).value).strip() == needle:
                                return c, None
                return None, col_err

            if op == "sort_range":
                raw_keys = _as_list(raw_op.get("keys"))
                if raw_keys is None and raw_op.get("col") is not None:
                    raw_keys = [{"col": raw_op.get("col"), "order": raw_op.get("order") or "asc"}]
                if not isinstance(raw_keys, list) or not raw_keys:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 sort_range 需要 keys 数组", operation=op_index
                    )
                if len(raw_keys) > 5:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的排序键最多 5 个", operation=op_index
                    )
                key_specs: list[tuple[int, str]] = []
                for key in raw_keys:
                    if not isinstance(key, dict):
                        return _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的 keys 每项必须是对象", operation=op_index
                        )
                    col, err = resolve_key_col(key.get("col"))
                    if err:
                        return err
                    if col < c1 or col > c2:
                        return _error(
                            tool,
                            "INVALID_RANGE",
                            f"operations[{op_index}] 的排序列不在 range 内",
                            operation=op_index,
                        )
                    order = _as_text(key.get("order") or "asc").strip().lower()
                    if order not in {"asc", "desc"}:
                        return _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的 order 仅支持 asc/desc", operation=op_index
                        )
                    key_specs.append((col, order))
                rows_snapshot: list[list[tuple[Any, Any]]] = []
                for r in range(start_row, r2 + 1):
                    rows_snapshot.append(
                        [
                            (ws.cell(row=r, column=c).value, copy(ws.cell(row=r, column=c)._style))
                            for c in range(c1, c2 + 1)
                        ]
                    )

                def compare_values(a: Any, b: Any) -> int:
                    if a is None and b is None:
                        return 0
                    if a is None:
                        return 1
                    if b is None:
                        return -1
                    try:
                        if a < b:
                            return -1
                        if a > b:
                            return 1
                        return 0
                    except TypeError:
                        sa, sb = str(a).lower(), str(b).lower()
                        if sa < sb:
                            return -1
                        if sa > sb:
                            return 1
                        return 0

                def compare_rows(row_a: list[tuple[Any, Any]], row_b: list[tuple[Any, Any]]) -> int:
                    for col, order in key_specs:
                        va = row_a[col - c1][0]
                        vb = row_b[col - c1][0]
                        if va is None and vb is None:
                            continue
                        if va is None:
                            return 1
                        if vb is None:
                            return -1
                        cmp_value = compare_values(va, vb)
                        if cmp_value:
                            return -cmp_value if order == "desc" else cmp_value
                    return 0

                rows_snapshot.sort(key=cmp_to_key(compare_rows))
                for offset, row_data in enumerate(rows_snapshot):
                    row_index = start_row + offset
                    for c_offset, (value, style) in enumerate(row_data):
                        cell = ws.cell(row=row_index, column=c1 + c_offset)
                        cell.value = value
                        cell._style = copy(style)
                cells_changed += len(rows_snapshot) * (c2 - c1 + 1)
            else:
                raw_keys = raw_op.get("keys")
                if raw_keys is None:
                    raw_keys = raw_op.get("key_cols")
                if raw_keys is None:
                    raw_keys = raw_op.get("cols")
                key_cols: list[int] = []
                if raw_keys is None:
                    key_cols = list(range(c1, c2 + 1))
                else:
                    if isinstance(raw_keys, (str, int)) and not isinstance(raw_keys, bool):
                        raw_keys = [raw_keys]
                    if not isinstance(raw_keys, list) or not raw_keys:
                        return _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的 keys 必须是非空数组", operation=op_index
                        )
                    for key in raw_keys:
                        col_raw = key.get("col") if isinstance(key, dict) else key
                        col, err = resolve_key_col(col_raw)
                        if err:
                            return err
                        if col < c1 or col > c2:
                            return _error(
                                tool,
                                "INVALID_RANGE",
                                f"operations[{op_index}] 的去重列不在 range 内",
                                operation=op_index,
                            )
                        if col not in key_cols:
                            key_cols.append(col)
                rows_snapshot = []
                for r in range(start_row, r2 + 1):
                    rows_snapshot.append(
                        [
                            (ws.cell(row=r, column=c).value, copy(ws.cell(row=r, column=c)._style))
                            for c in range(c1, c2 + 1)
                        ]
                    )

                def norm_key(value: Any) -> Any:
                    if isinstance(value, bool):
                        return ("bool", value)
                    if isinstance(value, (int, float)):
                        return ("num", float(value))
                    if value is None:
                        return ("none",)
                    if isinstance(value, (list, dict, set)):
                        return ("other", str(value))
                    return (type(value).__name__, value)

                seen_keys: set[Any] = set()
                kept_rows: list[list[tuple[Any, Any]]] = []
                for row_data in rows_snapshot:
                    key = tuple(norm_key(row_data[col - c1][0]) for col in key_cols)
                    if key in seen_keys:
                        continue
                    seen_keys.add(key)
                    kept_rows.append(row_data)
                removed_count = len(rows_snapshot) - len(kept_rows)
                removed_total += removed_count
                total_data_rows = len(rows_snapshot)
                for offset in range(total_data_rows):
                    row_index = start_row + offset
                    if offset < len(kept_rows):
                        for c_offset, (value, style) in enumerate(kept_rows[offset]):
                            cell = ws.cell(row=row_index, column=c1 + c_offset)
                            cell.value = value
                            cell._style = copy(style)
                    else:
                        for c in range(c1, c2 + 1):
                            cell = ws.cell(row=row_index, column=c)
                            cell.value = None
                            cell.font = Font(name=HARMONY_EXCEL_FONT_NAME)
                            cell.fill = PatternFill(fill_type=None)
                            cell.border = Border()
                            cell.alignment = Alignment()
                            cell.number_format = "General"
                cells_changed += total_data_rows * (c2 - c1 + 1)
        elif op in {"insert_rows", "delete_rows"}:
            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            row, err = parse_positive_int(raw_op.get("row"), "row", op_index)
            if err:
                return err
            if row is None or row < 1:
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的 row 必须 >= 1", operation=op_index)
            amount, err = parse_amount(raw_op.get("amount"), op_index)
            if err:
                return err
            if op == "insert_rows":
                if row > ws.max_row + 1 or row + amount - 1 > max_row_excel:
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的起始行 {row} 超出当前工作表范围",
                        operation=op_index,
                    )
                ws.insert_rows(row, amount)
            else:
                if row > ws.max_row:
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的起始行 {row} 超出当前工作表范围",
                        operation=op_index,
                    )
                ws.delete_rows(row, amount)
        elif op in {"insert_cols", "delete_cols"}:
            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            col, err = parse_col(raw_op.get("col"), op_index)
            if err:
                return err
            amount, err = parse_amount(raw_op.get("amount"), op_index)
            if err:
                return err
            if op == "insert_cols":
                if col > ws.max_column + 1 or col + amount - 1 > max_col_excel:
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的起始列 {col} 超出当前工作表范围",
                        operation=op_index,
                    )
                ws.insert_cols(col, amount)
            else:
                if col > ws.max_column:
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的起始列 {col} 超出当前工作表范围",
                        operation=op_index,
                    )
                ws.delete_cols(col, amount)
        elif op == "set_cell_style":
            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            has_range = raw_op.get("range") is not None
            has_cell = raw_op.get("cell") is not None
            if has_range and has_cell:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 cell 与 range 只能二选一", operation=op_index
                )
            if has_range:
                r1, c1, r2, c2, err = parse_range(raw_op.get("range"), op_index)
                if err:
                    return err
                height, width = r2 - r1 + 1, c2 - c1 + 1
                if height * width > max_range_cells:
                    return _error(
                        tool,
                        "TOO_MANY_CELLS",
                        f"operations[{op_index}] 的 range 超过 {max_range_cells} 个单元格",
                        operation=op_index,
                    )
                target_cells = [
                    ws.cell(row=r, column=c)
                    for r in range(r1, r2 + 1)
                    for c in range(c1, c2 + 1)
                ]
            else:
                row, col, err = parse_cell(raw_op.get("cell"), op_index)
                if err:
                    return err
                target_cells = [ws.cell(row=row, column=col)]
            style_fields = (
                "bold",
                "italic",
                "font_color",
                "fill",
                "horizontal",
                "vertical",
                "wrap_text",
                "border",
                "number_format",
                "locked",
                "formula_hidden",
            )
            if not any(key in raw_op for key in style_fields):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 至少提供一个样式字段", operation=op_index
                )
            font_color: str | None = None
            if "font_color" in raw_op:
                font_color, err = parse_hex_color(raw_op.get("font_color"), "font_color", op_index)
                if err:
                    return err
            fill_color: str | None = None
            if "fill" in raw_op:
                fill_color, err = parse_hex_color(raw_op.get("fill"), "fill", op_index)
                if err:
                    return err
            for bool_field in ("bold", "italic", "wrap_text", "locked", "formula_hidden"):
                if bool_field in raw_op and not isinstance(raw_op.get(bool_field), bool):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 {bool_field} 必须是布尔值",
                        operation=op_index,
                    )
            horizontal: str | None = None
            if "horizontal" in raw_op:
                horizontal = _as_text(raw_op.get("horizontal")).strip().lower()
                if horizontal not in {"left", "center", "right", "justify"}:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 horizontal 不支持: {horizontal}", operation=op_index
                    )
            vertical: str | None = None
            if "vertical" in raw_op:
                vertical = _as_text(raw_op.get("vertical")).strip().lower()
                if vertical not in {"top", "center", "bottom"}:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 vertical 不支持: {vertical}", operation=op_index
                    )
            border_style: str | None = None
            if "border" in raw_op:
                border_style = _as_text(raw_op.get("border")).strip().lower()
                if border_style not in {"thin", "medium", "thick", "none"}:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 border 仅支持 thin/medium/thick/none",
                        operation=op_index,
                    )
            border_color: str | None = None
            if "border_color" in raw_op:
                border_color, err = parse_hex_color(raw_op.get("border_color"), "border_color", op_index)
                if err:
                    return err
                if border_style in (None, "none"):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 border_color 需与 border 一起使用",
                        operation=op_index,
                    )
            number_format: str | None = None
            if "number_format" in raw_op:
                number_format = _as_text(raw_op.get("number_format")).strip()
                if not number_format or len(number_format) > 120:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 number_format 需为 1-120 字",
                        operation=op_index,
                    )
            border = None
            if border_style == "none":
                border = Border()
            elif border_style:
                side_color = Color(rgb=f"FF{border_color}") if border_color else None
                side = Side(style=border_style, color=side_color)
                border = Border(left=side, right=side, top=side, bottom=side)
            for cell in target_cells:
                if any(key in raw_op for key in ("bold", "italic", "font_color")):
                    font = copy(cell.font)
                    if "bold" in raw_op:
                        font.bold = raw_op["bold"]
                    if "italic" in raw_op:
                        font.italic = raw_op["italic"]
                    if font_color:
                        font.color = Color(rgb=f"FF{font_color}")
                    cell.font = font
                if fill_color:
                    cell.fill = PatternFill(fill_type="solid", fgColor=f"FF{fill_color}")
                if any(key in raw_op for key in ("horizontal", "vertical", "wrap_text")):
                    alignment = copy(cell.alignment)
                    if horizontal:
                        alignment.horizontal = horizontal
                    if vertical:
                        alignment.vertical = vertical
                    if "wrap_text" in raw_op:
                        alignment.wrap_text = raw_op["wrap_text"]
                    cell.alignment = alignment
                if border is not None:
                    cell.border = copy(border)
                if number_format:
                    cell.number_format = number_format
                if "locked" in raw_op or "formula_hidden" in raw_op:
                    cell_protection = copy(cell.protection)
                    if "locked" in raw_op:
                        cell_protection.locked = raw_op["locked"]
                    if "formula_hidden" in raw_op:
                        cell_protection.hidden = raw_op["formula_hidden"]
                    cell.protection = cell_protection
        elif op in {"merge_cells", "unmerge_cells"}:
            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            r1, c1, r2, c2, err = parse_range(raw_op.get("range"), op_index)
            if err:
                return err
            if r1 == r2 and c1 == c2:
                return _error(
                    tool, "INVALID_RANGE", f"operations[{op_index}] 的 range 至少包含两个单元格", operation=op_index
                )
            if op == "merge_cells":
                for existing in ws.merged_cells.ranges:
                    if not (
                        existing.max_col < c1
                        or existing.min_col > c2
                        or existing.max_row < r1
                        or existing.min_row > r2
                    ):
                        return _error(
                            tool,
                            "INVALID_RANGE",
                            f"operations[{op_index}] 的 range 与已有合并区域 {existing.coord} 重叠",
                            operation=op_index,
                        )
                ws.merge_cells(start_row=r1, start_column=c1, end_row=r2, end_column=c2)
            else:
                try:
                    ws.unmerge_cells(start_row=r1, start_column=c1, end_row=r2, end_column=c2)
                except ValueError as exc:
                    return _error(
                        tool, "INVALID_RANGE", f"operations[{op_index}] 取消合并失败: {exc}", operation=op_index
                    )
        elif op == "set_column_width":
            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            col, err = parse_col(raw_op.get("col"), op_index)
            if err:
                return err
            try:
                width = float(raw_op.get("width"))
            except (TypeError, ValueError):
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的 width 必须是数字", operation=op_index)
            if width < 0 or width > 255:
                return _error(
                    tool, "INDEX_OUT_OF_RANGE", f"operations[{op_index}] 的 width 必须在 0-255", operation=op_index
                )
            ws.column_dimensions[get_column_letter(col)].width = width
        elif op == "set_row_height":
            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            row, err = parse_positive_int(raw_op.get("row"), "row", op_index)
            if err:
                return err
            if row is None or row < 1 or row > max_row_excel:
                return _error(tool, "INDEX_OUT_OF_RANGE", f"operations[{op_index}] 的 row 超出范围", operation=op_index)
            try:
                height = float(raw_op.get("height"))
            except (TypeError, ValueError):
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的 height 必须是数字", operation=op_index)
            if height < 0 or height > 409:
                return _error(
                    tool, "INDEX_OUT_OF_RANGE", f"operations[{op_index}] 的 height 必须在 0-409", operation=op_index
                )
            ws.row_dimensions[row].height = height
        elif op == "set_freeze_panes":
            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            raw_cell = raw_op.get("cell")
            if raw_cell is None or _as_text(raw_cell).strip().lower() in {"", "none", "off"}:
                ws.freeze_panes = None
            else:
                row, col, err = parse_cell(raw_cell, op_index)
                if err:
                    return err
                ws.freeze_panes = None if row <= 1 and col <= 1 else f"{get_column_letter(col)}{row}"
        elif op == "set_auto_filter":
            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            raw_range = raw_op.get("range")
            if raw_range is None or not _as_text(raw_range).strip():
                ws.auto_filter.ref = None
            else:
                r1, c1, r2, c2, err = parse_range(raw_range, op_index)
                if err:
                    return err
                if r1 == r2:
                    return _error(
                        tool,
                        "INVALID_RANGE",
                        f"operations[{op_index}] 的自动筛选区域至少包含两行（表头与数据）",
                        operation=op_index,
                    )
                ws.auto_filter.ref = f"{get_column_letter(c1)}{r1}:{get_column_letter(c2)}{r2}"
        elif op == "set_sheet_view":
            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            if "gridlines" not in raw_op and "zoom" not in raw_op:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 至少提供 gridlines 或 zoom", operation=op_index
                )
            if "gridlines" in raw_op and not isinstance(raw_op.get("gridlines"), bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 gridlines 必须是布尔值", operation=op_index
                )
            zoom: int | None = None
            if "zoom" in raw_op:
                if isinstance(raw_op.get("zoom"), bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 zoom 必须是数字", operation=op_index
                    )
                try:
                    zoom_value = float(raw_op.get("zoom"))
                except (TypeError, ValueError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 zoom 必须是数字", operation=op_index
                    )
                if zoom_value != zoom_value or zoom_value < 10 or zoom_value > 400:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 zoom 需在 10-400 之间", operation=op_index
                    )
                zoom = int(round(zoom_value))
            if "gridlines" in raw_op:
                ws.sheet_view.showGridLines = raw_op["gridlines"]
            if zoom is not None:
                ws.sheet_view.zoomScale = zoom
        elif op == "set_tab_color":
            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            if "color" not in raw_op:
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 缺少 color", operation=op_index)
            raw_color = raw_op.get("color")
            if raw_color is None or _as_text(raw_color).strip().lower() in {"", "none"}:
                ws.sheet_properties.tabColor = None
            else:
                tab_color, err = parse_hex_color(raw_color, "color", op_index)
                if err:
                    return err
                ws.sheet_properties.tabColor = f"FF{tab_color}"
        elif op == "set_sheet_protection":
            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            protected = raw_op.get("protected", True)
            if not isinstance(protected, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 protected 必须是布尔值", operation=op_index
                )
            permission_fields = (
                "format_cells",
                "format_columns",
                "format_rows",
                "insert_columns",
                "insert_rows",
                "insert_hyperlinks",
                "delete_columns",
                "delete_rows",
                "sort",
                "auto_filter",
                "select_locked_cells",
                "select_unlocked_cells",
            )
            permissions: dict[str, bool] = {}
            for field in permission_fields:
                if raw_op.get(field) is not None:
                    if not isinstance(raw_op.get(field), bool):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 {field} 必须是布尔值",
                            operation=op_index,
                        )
                    permissions[field] = raw_op.get(field)
            password = ""
            if raw_op.get("password") is not None:
                if not isinstance(raw_op.get("password"), str):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 password 必须是文本", operation=op_index
                    )
                password = raw_op.get("password")
                if len(password) > 100:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 password 不能超过 100 字", operation=op_index
                    )
            from openpyxl.worksheet.protection import SheetProtection

            if not protected:
                ws.protection = SheetProtection(sheet=False)
            else:
                # openpyxl 的保护布尔含义是“该项被保护/禁止”，这里对外用更直觉的“允许动作”语义。
                protection = SheetProtection(
                    sheet=True,
                    objects=False,
                    scenarios=False,
                    pivotTables=False,
                    formatCells=not permissions.get("format_cells", False),
                    formatColumns=not permissions.get("format_columns", False),
                    formatRows=not permissions.get("format_rows", False),
                    insertColumns=not permissions.get("insert_columns", False),
                    insertRows=not permissions.get("insert_rows", False),
                    insertHyperlinks=not permissions.get("insert_hyperlinks", False),
                    deleteColumns=not permissions.get("delete_columns", False),
                    deleteRows=not permissions.get("delete_rows", False),
                    sort=not permissions.get("sort", False),
                    autoFilter=not permissions.get("auto_filter", False),
                    selectLockedCells=not permissions.get("select_locked_cells", True),
                    selectUnlockedCells=not permissions.get("select_unlocked_cells", True),
                )
                if password:
                    protection.set_password(password)
                ws.protection = protection
        elif op == "set_page_breaks":
            from openpyxl.worksheet.pagebreak import Break, ColBreak, RowBreak

            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            if "row_breaks" not in raw_op and "col_breaks" not in raw_op:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 至少提供 row_breaks 或 col_breaks",
                    operation=op_index,
                )

            def parse_break_index(raw: Any, field: str, max_value: int, allow_letters: bool) -> tuple[int | None, dict[str, Any] | None]:
                if isinstance(raw, bool):
                    return None, _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {field} 必须是整数或列字母", operation=op_index
                    )
                if isinstance(raw, str):
                    text = raw.strip()
                    if allow_letters and re.fullmatch(r"[A-Za-z]{1,3}", text):
                        value = column_index_from_string(text.upper())
                    elif text.isdigit():
                        value = int(text)
                    else:
                        return None, _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 {field} 必须是整数或列字母",
                            operation=op_index,
                        )
                elif isinstance(raw, int):
                    value = raw
                else:
                    return None, _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {field} 必须是整数或列字母", operation=op_index
                    )
                if value < 1 or value > max_value:
                    return None, _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的 {field} 需在 1-{max_value} 之间",
                        operation=op_index,
                    )
                return value, None

            row_ids: list[int] | None = None
            col_ids: list[int] | None = None
            if "row_breaks" in raw_op:
                raw_rows = raw_op.get("row_breaks")
                raw_rows = [] if raw_rows is None else raw_rows
                if not isinstance(raw_rows, (list, tuple)):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 row_breaks 必须是数组", operation=op_index
                    )
                if len(raw_rows) > 200:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的分页符最多 200 个", operation=op_index
                    )
                parsed_rows: set[int] = set()
                for item in raw_rows:
                    value, err = parse_break_index(item, "row_breaks", max_row_excel - 1, False)
                    if err:
                        return err
                    if value is not None:
                        parsed_rows.add(value)
                row_ids = sorted(parsed_rows)
            if "col_breaks" in raw_op:
                raw_cols = raw_op.get("col_breaks")
                raw_cols = [] if raw_cols is None else raw_cols
                if not isinstance(raw_cols, (list, tuple)):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 col_breaks 必须是数组", operation=op_index
                    )
                if len(raw_cols) > 200:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的分页符最多 200 个", operation=op_index
                    )
                parsed_cols: set[int] = set()
                for item in raw_cols:
                    value, err = parse_break_index(item, "col_breaks", max_col_excel - 1, True)
                    if err:
                        return err
                    if value is not None:
                        parsed_cols.add(value)
                col_ids = sorted(parsed_cols)
            if row_ids is not None:
                ws.row_breaks = RowBreak()
                for row_break in row_ids:
                    ws.row_breaks.append(Break(id=row_break))
            if col_ids is not None:
                ws.col_breaks = ColBreak()
                for col_break in col_ids:
                    ws.col_breaks.append(Break(id=col_break))
        elif op == "set_hyperlink":
            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            raw_target = raw_op.get("cell") if raw_op.get("cell") is not None else raw_op.get("range")
            if raw_target is None or not _as_text(raw_target).strip():
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 需要 cell 或 range", operation=op_index
                )
            target_text = _as_text(raw_target).strip()
            if ":" in target_text:
                r1, c1, r2, c2, err = parse_range(target_text, op_index)
                if err:
                    return err
            else:
                row, col, err = parse_cell(target_text, op_index)
                if err:
                    return err
                r1, c1, r2, c2 = row, col, row, col
            if r1 is None or c1 is None or r2 is None or c2 is None:
                return _error(tool, "INVALID_RANGE", f"operations[{op_index}] 的目标区域无效", operation=op_index)
            if (r2 - r1 + 1) * (c2 - c1 + 1) > max_range_cells:
                return _error(
                    tool,
                    "INVALID_RANGE",
                    f"operations[{op_index}] 的区域超过 {max_range_cells} 个单元格",
                    operation=op_index,
                )
            raw_link = raw_op.get("url")
            link = "" if raw_link is None else _as_text(raw_link).strip()
            if len(link) > 2000:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 url 不能超过 2000 字", operation=op_index
                )
            if link and re.match(r"^(?:javascript|data|vbscript):", link, re.IGNORECASE):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 url 协议不安全", operation=op_index
                )
            display_text: str | None = None
            if "text" in raw_op and raw_op.get("text") is not None:
                display_text = _as_text(raw_op.get("text"))
            style_link = raw_op.get("style", True)
            if not isinstance(style_link, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 style 必须是布尔值", operation=op_index
                )
            changed_links = 0
            for row in ws.iter_rows(min_row=r1, max_row=r2, min_col=c1, max_col=c2):
                for cell in row:
                    if isinstance(cell, MergedCell):
                        continue
                    if link:
                        cell.hyperlink = link
                        if display_text is not None:
                            cell.value = display_text
                        if style_link:
                            font = copy(cell.font)
                            font.color = Color(rgb="FF0563C1")
                            font.underline = "single"
                            cell.font = font
                    else:
                        cell.hyperlink = None
                    changed_links += 1
            cells_changed += changed_links
        elif op == "set_visibility":
            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            if "rows" not in raw_op and "cols" not in raw_op:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 至少提供 rows 或 cols", operation=op_index
                )
            hidden = raw_op.get("hidden", True)
            if not isinstance(hidden, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 hidden 必须是布尔值", operation=op_index
                )

            def expand_indices(
                raw: Any, *, kind: str
            ) -> tuple[list[int] | None, dict[str, Any] | None]:
                if raw is None:
                    return [], None
                items = raw if isinstance(raw, (list, tuple)) else [raw]
                result: list[int] = []
                for item in items:
                    if isinstance(item, bool) or item is None:
                        return None, _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的 {kind} 取值无效", operation=op_index
                        )
                    if isinstance(item, int):
                        result.append(item)
                        continue
                    text = _as_text(item).strip()
                    if not text:
                        return None, _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的 {kind} 不能为空", operation=op_index
                        )
                    for part in text.split(","):
                        piece = part.strip()
                        if not piece:
                            return None, _error(
                                tool, "INVALID_INPUT", f"operations[{op_index}] 的 {kind} 含空项", operation=op_index
                            )
                        span = re.fullmatch(r"([^:]+):([^:]+)", piece)
                        tokens = [span.group(1), span.group(2)] if span else [piece]
                        values: list[int] = []
                        for token in tokens:
                            tok = token.strip()
                            if kind == "rows" and tok.isdigit():
                                values.append(int(tok))
                            elif kind == "cols" and re.fullmatch(r"[A-Za-z]{1,3}", tok):
                                values.append(column_index_from_string(tok.upper()))
                            else:
                                return None, _error(
                                    tool,
                                    "INVALID_INPUT",
                                    f"operations[{op_index}] 的 {kind} 项无效: {piece}",
                                    operation=op_index,
                                )
                        if span:
                            lo, hi = values
                            if lo > hi:
                                return None, _error(
                                    tool,
                                    "INVALID_INPUT",
                                    f"operations[{op_index}] 的 {kind} 范围起点大于终点: {piece}",
                                    operation=op_index,
                                )
                            result.extend(range(lo, hi + 1))
                        else:
                            result.extend(values)
                limit = max_row_excel if kind == "rows" else max_col_excel
                if any(v < 1 or v > limit for v in result):
                    return None, _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的 {kind} 超出 Excel 范围",
                        operation=op_index,
                    )
                if len(result) > 5000:
                    return None, _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 单次最多调整 5000 个 {kind}",
                        operation=op_index,
                    )
                return result, None

            row_list, err = expand_indices(raw_op.get("rows"), kind="rows")
            if err:
                return err
            col_list, err = expand_indices(raw_op.get("cols"), kind="cols")
            if err:
                return err
            if not row_list and not col_list:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] rows 与 cols 不能都为空", operation=op_index
                )
            for row_idx in row_list or []:
                ws.row_dimensions[row_idx].hidden = hidden
            for col_idx in col_list or []:
                ws.column_dimensions[get_column_letter(col_idx)].hidden = hidden
        elif op == "add_chart":
            from openpyxl.chart import (
                AreaChart,
                BarChart,
                DoughnutChart,
                LineChart,
                PieChart,
                RadarChart,
                Reference,
            )

            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            if raw_op.get("source_sheet") is not None and _as_text(raw_op.get("source_sheet")).strip():
                source_ws, err = resolve_sheet(raw_op.get("source_sheet"), op_index)
                if err:
                    return err
            else:
                source_ws = ws
            chart_type = _as_text(raw_op.get("chart_type")).strip().lower()
            stacked_chart_variants = {
                "column_stacked": ("column", "stacked"),
                "column_percent": ("column", "percentStacked"),
                "bar_stacked": ("bar", "stacked"),
                "bar_percent": ("bar", "percentStacked"),
                "line_stacked": ("line", "stacked"),
                "line_percent": ("line", "percentStacked"),
                "area_stacked": ("area", "stacked"),
                "area_percent": ("area", "percentStacked"),
            }
            base_chart_type = chart_type
            stacked_grouping = None
            if chart_type in stacked_chart_variants:
                base_chart_type, stacked_grouping = stacked_chart_variants[chart_type]
            if base_chart_type not in {"column", "bar", "line", "pie", "area", "radar", "doughnut"}:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 chart_type 仅支持 column/bar/line/pie/area/radar/doughnut 及 column_stacked/column_percent/bar_stacked/bar_percent/line_stacked/line_percent/area_stacked/area_percent",
                    operation=op_index,
                )
            chart_data, err = resolve_chart_data_columns(raw_op, op_index)
            if err:
                return err
            assert chart_data is not None
            data_ref = Reference(
                source_ws,
                min_col=chart_data["data_c1"],
                min_row=chart_data["data_r1"],
                max_col=chart_data["data_c2"],
                max_row=chart_data["data_r2"],
            )
            categories_ref = None
            if chart_data["categories_bounds"] is not None:
                cr1, cc1, cr2, cc2 = chart_data["categories_bounds"]
                categories_ref = Reference(
                    source_ws, min_col=cc1, min_row=cr1, max_col=cc2, max_row=cr2
                )
            add_titles = bool(chart_data["titles_from_data"])
            title = _as_text(raw_op.get("title")).strip()
            x_title = _as_text(raw_op.get("x_title")).strip()
            y_title = _as_text(raw_op.get("y_title")).strip()
            if len(title) > 200 or len(x_title) > 200 or len(y_title) > 200:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的图表标题不能超过 200 字", operation=op_index
                )
            raw_anchor = raw_op.get("anchor", "H2")
            anchor_text = _as_text(raw_anchor).strip() or "H2"
            anchor_row, anchor_col, err = parse_cell(anchor_text, op_index)
            if err:
                return err
            if anchor_row is None or anchor_col is None:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 anchor 必须是单元格地址", operation=op_index
                )
            def parse_chart_size(key: str, default: float) -> tuple[float | None, dict[str, Any] | None]:
                if key not in raw_op or raw_op.get(key) is None:
                    return default, None
                if isinstance(raw_op.get(key), bool):
                    return None, _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是数字", operation=op_index
                    )
                try:
                    size = float(raw_op.get(key))
                except (TypeError, ValueError):
                    return None, _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是数字", operation=op_index
                    )
                if size != size or size < 2 or size > 60:
                    return None, _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的 {key} 需在 2-60 之间（厘米）",
                        operation=op_index,
                    )
                return size, None

            width_cm, err = parse_chart_size("width", 15.0)
            if err:
                return err
            height_cm, err = parse_chart_size("height", 9.0)
            if err:
                return err
            legend = raw_op.get("legend", True)
            if not isinstance(legend, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 legend 必须是布尔值", operation=op_index
                )
            if base_chart_type == "column":
                chart = BarChart()
                chart.type = "col"
                chart.style = 10
                chart.grouping = stacked_grouping or "clustered"
            elif base_chart_type == "bar":
                chart = BarChart()
                chart.type = "bar"
                chart.style = 10
                chart.grouping = stacked_grouping or "clustered"
            elif base_chart_type == "line":
                chart = LineChart()
                chart.style = 12
                if stacked_grouping:
                    chart.grouping = stacked_grouping
            elif base_chart_type == "area":
                chart = AreaChart()
                chart.style = 13
                chart.grouping = stacked_grouping or "standard"
            elif base_chart_type == "radar":
                chart = RadarChart()
                chart.style = 26
                chart.type = "marker"
            elif base_chart_type == "doughnut":
                chart = DoughnutChart()
                chart.style = 10
            else:
                chart = PieChart()
            if stacked_grouping in {"stacked", "percentStacked"} and hasattr(chart, "overlap"):
                chart.overlap = 100
            chart.add_data(data_ref, titles_from_data=add_titles)
            if categories_ref is not None:
                chart.set_categories(categories_ref)
            if title:
                chart.title = title
            if base_chart_type not in {"pie", "doughnut"}:
                if x_title:
                    chart.x_axis.title = x_title
                if y_title:
                    chart.y_axis.title = y_title
            if not legend:
                chart.legend = None
            chart.width = width_cm
            chart.height = height_cm
            ws.add_chart(chart, f"{get_column_letter(anchor_col)}{anchor_row}")
            charts_added += 1
        elif op == "add_combo_chart":
            from openpyxl.chart import AreaChart, BarChart, LineChart, Reference

            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            if raw_op.get("source_sheet") is not None and _as_text(raw_op.get("source_sheet")).strip():
                source_ws, err = resolve_sheet(raw_op.get("source_sheet"), op_index)
                if err:
                    return err
            else:
                source_ws = ws
            allowed_keys = {
                "op",
                "sheet",
                "source_sheet",
                "range",
                "data_range",
                "categories_range",
                "titles_from_data",
                "chart_type",
                "secondary_chart_type",
                "secondary_series",
                "title",
                "x_title",
                "y_title",
                "secondary_y_title",
                "anchor",
                "width",
                "height",
                "legend",
            }
            unknown_keys = set(raw_op) - allowed_keys
            if unknown_keys:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 含未知字段: {sorted(unknown_keys)}",
                    operation=op_index,
                )
            primary_type = _as_text(raw_op.get("chart_type") or "column").strip().lower()
            secondary_type = _as_text(raw_op.get("secondary_chart_type") or "line").strip().lower()
            combo_primary_types = {"column", "bar", "line", "area"}
            combo_secondary_types = {"line", "column", "bar"}
            if primary_type not in combo_primary_types:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 chart_type 仅支持 column/bar/line/area",
                    operation=op_index,
                )
            if secondary_type not in combo_secondary_types:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 secondary_chart_type 仅支持 line/column/bar（面积图仅支持作为主图）",
                    operation=op_index,
                )
            if primary_type == secondary_type:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的主图与次图类型不能相同，同类型双轴请使用 add_chart 与 set_chart_secondary_axis",
                    operation=op_index,
                )
            chart_data, err = resolve_chart_data_columns(raw_op, op_index)
            if err:
                return err
            assert chart_data is not None
            data_c1 = chart_data["data_c1"]
            data_c2 = chart_data["data_c2"]
            series_count = data_c2 - data_c1 + 1
            if series_count < 2:
                return _error(
                    tool,
                    "INVALID_RANGE",
                    f"operations[{op_index}] 组合图至少需要 2 个数据系列（主图系列与次图系列各至少 1 个）",
                    operation=op_index,
                )
            raw_secondary_series = raw_op.get("secondary_series")
            if raw_secondary_series is None:
                secondary_series_indices = [series_count - 1]
            else:
                if not isinstance(raw_secondary_series, list) or not raw_secondary_series:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 secondary_series 必须是非空整数数组（系列序号从 0 起）",
                        operation=op_index,
                    )
                secondary_series_indices = []
                for raw_series_index in raw_secondary_series:
                    if isinstance(raw_series_index, bool) or not isinstance(raw_series_index, int):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 secondary_series 元素必须是整数",
                            operation=op_index,
                        )
                    if raw_series_index < 0 or raw_series_index >= series_count:
                        return _error(
                            tool,
                            "INDEX_OUT_OF_RANGE",
                            f"operations[{op_index}] 次坐标轴系列序号 {raw_series_index} 超出范围（共 {series_count} 个系列）",
                            operation=op_index,
                        )
                    if raw_series_index in secondary_series_indices:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 secondary_series 不能重复",
                            operation=op_index,
                        )
                    secondary_series_indices.append(raw_series_index)
            if len(secondary_series_indices) >= series_count:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 至少需要保留一个主坐标轴系列",
                    operation=op_index,
                )
            primary_series_indices = [
                index for index in range(series_count) if index not in secondary_series_indices
            ]
            title = _as_text(raw_op.get("title")).strip()
            x_title = _as_text(raw_op.get("x_title")).strip()
            y_title = _as_text(raw_op.get("y_title")).strip()
            secondary_y_title = _as_text(raw_op.get("secondary_y_title")).strip()
            if (
                len(title) > 200
                or len(x_title) > 200
                or len(y_title) > 200
                or len(secondary_y_title) > 200
            ):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的图表标题不能超过 200 字", operation=op_index
                )
            raw_anchor = raw_op.get("anchor", "H2")
            anchor_text = _as_text(raw_anchor).strip() or "H2"
            anchor_row, anchor_col, err = parse_cell(anchor_text, op_index)
            if err:
                return err
            if anchor_row is None or anchor_col is None:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 anchor 必须是单元格地址", operation=op_index
                )

            def combo_chart_size(key: str, default: float) -> tuple[float | None, dict[str, Any] | None]:
                if key not in raw_op or raw_op.get(key) is None:
                    return default, None
                if isinstance(raw_op.get(key), bool):
                    return None, _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是数字", operation=op_index
                    )
                try:
                    size = float(raw_op.get(key))
                except (TypeError, ValueError):
                    return None, _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是数字", operation=op_index
                    )
                if size != size or size < 2 or size > 60:
                    return None, _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的 {key} 需在 2-60 之间（厘米）",
                        operation=op_index,
                    )
                return size, None

            width_cm, err = combo_chart_size("width", 15.0)
            if err:
                return err
            height_cm, err = combo_chart_size("height", 9.0)
            if err:
                return err
            legend = raw_op.get("legend", True)
            if not isinstance(legend, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 legend 必须是布尔值", operation=op_index
                )
            categories_ref = None
            if chart_data["categories_bounds"] is not None:
                cr1, cc1, cr2, cc2 = chart_data["categories_bounds"]
                categories_ref = Reference(
                    source_ws, min_col=cc1, min_row=cr1, max_col=cc2, max_row=cr2
                )

            def make_combo_chart(kind: str, series_indices: list[int]) -> Any:
                if kind == "column":
                    chart_obj = BarChart()
                    chart_obj.type = "col"
                    chart_obj.style = 10
                    chart_obj.grouping = "clustered"
                elif kind == "bar":
                    chart_obj = BarChart()
                    chart_obj.type = "bar"
                    chart_obj.style = 10
                    chart_obj.grouping = "clustered"
                elif kind == "line":
                    chart_obj = LineChart()
                    chart_obj.style = 12
                else:
                    chart_obj = AreaChart()
                    chart_obj.style = 13
                    chart_obj.grouping = "standard"
                for series_index in series_indices:
                    series_col = data_c1 + series_index
                    series_ref = Reference(
                        source_ws,
                        min_col=series_col,
                        min_row=chart_data["data_r1"],
                        max_row=chart_data["data_r2"],
                    )
                    chart_obj.add_data(
                        series_ref, titles_from_data=bool(chart_data["titles_from_data"])
                    )
                if categories_ref is not None:
                    chart_obj.set_categories(categories_ref)
                return chart_obj

            primary_chart = make_combo_chart(primary_type, primary_series_indices)
            secondary_chart = make_combo_chart(secondary_type, secondary_series_indices)
            primary_chart.y_axis.axId = 100
            primary_chart.x_axis.axId = 200
            secondary_chart.y_axis.axId = 300
            secondary_chart.y_axis.crosses = "max"
            secondary_chart.y_axis.majorGridlines = None
            if title:
                primary_chart.title = title
            if x_title:
                primary_chart.x_axis.title = x_title
            if y_title:
                primary_chart.y_axis.title = y_title
            if secondary_y_title:
                secondary_chart.y_axis.title = secondary_y_title
            if not legend:
                primary_chart.legend = None
                secondary_chart.legend = None
            primary_chart.width = width_cm
            primary_chart.height = height_cm
            primary_chart += secondary_chart
            ws.add_chart(primary_chart, f"{get_column_letter(anchor_col)}{anchor_row}")
            charts_added += 1
        elif op == "delete_chart":
            ws, chart, chart_index, err = resolve_sheet_chart(raw_op, op_index)
            if err:
                return err
            ws._charts.pop(chart_index)
        elif op == "add_chart_series":
            from openpyxl.chart import Reference, Series

            ws, chart, chart_index, err = resolve_sheet_chart(raw_op, op_index)
            if err:
                return err
            chart_type_name = _excel_chart_type_name(chart)
            if chart_type_name not in {"column", "bar", "line", "area", "radar"}:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 该图表类型（{chart_type_name}）不支持追加数据系列",
                    operation=op_index,
                )
            raw_values_range = raw_op.get("values_range")
            if raw_values_range is None or not _as_text(raw_values_range).strip():
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 缺少 values_range（形如 C2:C5 或 数据!C2:C5）",
                    operation=op_index,
                )
            range_text = _as_text(raw_values_range).strip()
            source_ws = ws
            if "!" in range_text:
                sheet_text, range_text = range_text.rsplit("!", 1)
                sheet_text = sheet_text.strip()
                if sheet_text.startswith("'") and sheet_text.endswith("'"):
                    sheet_text = sheet_text[1:-1].replace("''", "'")
                if sheet_text not in wb.sheetnames:
                    return _error(
                        tool,
                        "SHEET_NOT_FOUND",
                        f"operations[{op_index}] 的 values_range 引用工作表不存在: {sheet_text}",
                        operation=op_index,
                    )
                source_ws = wb[sheet_text]
            range_text = range_text.replace("$", "").strip()
            r1, c1, r2, c2, err = parse_range(range_text, op_index)
            if err:
                return err
            if not (r1 == r2 or c1 == c2):
                return _error(
                    tool,
                    "INVALID_RANGE",
                    f"operations[{op_index}] 的 values_range 必须是单行或单列",
                    operation=op_index,
                )
            point_count = max(r2 - r1 + 1, c2 - c1 + 1)
            if point_count > 10000:
                return _error(
                    tool,
                    "INVALID_RANGE",
                    f"operations[{op_index}] 的 values_range 不能超过 10000 个数据点",
                    operation=op_index,
                )
            existing_series = list(getattr(chart, "series", []) or [])
            if len(existing_series) >= 50:
                return _error(
                    tool,
                    "TOO_MANY_SERIES",
                    f"operations[{op_index}] 数据系列不能超过 50 组",
                    operation=op_index,
                )
            for existing in existing_series:
                existing_val = getattr(existing, "val", None)
                existing_num_ref = getattr(existing_val, "numRef", None) if existing_val is not None else None
                existing_ref = _as_text(getattr(existing_num_ref, "f", "")) if existing_num_ref is not None else ""
                if not existing_ref:
                    continue
                existing_range_text = existing_ref.rsplit("!", 1)[-1].replace("$", "").strip()
                er1, ec1, er2, ec2, existing_err = parse_range(existing_range_text, op_index)
                if existing_err:
                    continue
                existing_points = max(er2 - er1 + 1, ec2 - ec1 + 1)
                if existing_points != point_count:
                    return _error(
                        tool,
                        "INVALID_RANGE",
                        f"operations[{op_index}] 的 values_range 数据点数（{point_count}）需与现有系列（{existing_points}）一致",
                        operation=op_index,
                    )
                break
            raw_name = raw_op.get("name")
            series_name = _as_text(raw_name).strip() if raw_name is not None else ""
            if len(series_name) > 100:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 name 不能超过 100 字",
                    operation=op_index,
                )
            if not series_name:
                series_name = f"系列{len(existing_series) + 1}"
            values_reference = Reference(
                source_ws, min_col=c1, min_row=r1, max_col=c2, max_row=r2
            )
            chart.series.append(Series(values_reference, title=series_name))
            chart_series_added += 1
        elif op == "delete_chart_series":
            ws, chart, chart_index, err = resolve_sheet_chart(raw_op, op_index)
            if err:
                return err
            raw_series = raw_op.get("series")
            if isinstance(raw_series, bool):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 series 必须是整数",
                    operation=op_index,
                )
            try:
                series_index = int(raw_series)
            except (TypeError, ValueError):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 缺少整数 series",
                    operation=op_index,
                )
            if isinstance(raw_series, float) and raw_series != series_index:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 series 必须是整数",
                    operation=op_index,
                )
            chart_series_list = list(getattr(chart, "series", []) or [])
            if series_index < 0 or series_index >= len(chart_series_list):
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"系列索引 {series_index} 超出范围（当前共 {len(chart_series_list)} 个系列）",
                    operation=op_index,
                )
            if len(chart_series_list) <= 1:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 图表至少保留一个数据系列，不能删除",
                    operation=op_index,
                )
            chart.series.pop(series_index)
            chart_series_deleted += 1
        elif op == "set_chart_title":
            ws, chart, chart_index, err = resolve_sheet_chart(raw_op, op_index)
            if err:
                return err
            if raw_op.get("title") is None:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 缺少 title", operation=op_index
                )
            title = _as_text(raw_op.get("title")).strip()
            if len(title) > 200:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的图表标题不能超过 200 字",
                    operation=op_index,
                )
            if title:
                chart.title = title
            else:
                chart.title = None
        elif op == "set_chart_legend":
            from openpyxl.chart.legend import Legend

            ws, chart, chart_index, err = resolve_sheet_chart(raw_op, op_index)
            if err:
                return err
            legend = raw_op.get("legend")
            if not isinstance(legend, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 legend 必须是布尔值", operation=op_index
                )
            raw_position = raw_op.get("position")
            position_map = {
                "bottom": "b",
                "top": "t",
                "left": "l",
                "right": "r",
                "corner": "tr",
            }
            if not legend:
                if raw_position is not None:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 隐藏图例时不能设置 position",
                        operation=op_index,
                    )
                chart.legend = None
            else:
                if chart.legend is None:
                    chart.legend = Legend()
                if raw_position is not None:
                    position_key = _as_text(raw_position).strip().lower()
                    if position_key not in position_map:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 position 仅支持 bottom/corner/left/right/top",
                            operation=op_index,
                        )
                    chart.legend.legendPos = position_map[position_key]
        elif op == "set_chart_position":
            from openpyxl.utils import get_column_letter as chart_col_letter

            ws, chart, chart_index, err = resolve_sheet_chart(raw_op, op_index)
            if err:
                return err
            if not any(raw_op.get(key) is not None for key in ("anchor", "width", "height")):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 至少提供 anchor/width/height 之一",
                    operation=op_index,
                )
            anchor = getattr(chart, "anchor", None)
            current_cell = ""
            if isinstance(anchor, str):
                current_cell = anchor
            else:
                from_marker = getattr(anchor, "_from", None)
                if from_marker is not None:
                    try:
                        current_cell = (
                            f"{chart_col_letter(int(from_marker.col) + 1)}"
                            f"{int(from_marker.row) + 1}"
                        )
                    except Exception:  # noqa: BLE001
                        current_cell = ""
            target_cell = current_cell or "H2"
            if raw_op.get("anchor") is not None:
                anchor_text = _as_text(raw_op.get("anchor")).strip()
                if not anchor_text:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 anchor 必须是单元格地址",
                        operation=op_index,
                    )
                anchor_row, anchor_col, err = parse_cell(anchor_text, op_index)
                if err:
                    return err
                if anchor_row is None or anchor_col is None:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 anchor 必须是单元格地址",
                        operation=op_index,
                    )
                target_cell = f"{chart_col_letter(anchor_col)}{anchor_row}"
            current_width = float(getattr(chart, "width", None) or 15.0)
            current_height = float(getattr(chart, "height", None) or 9.0)
            anchor_ext = getattr(anchor, "ext", None)
            if anchor_ext is not None:
                try:
                    if getattr(anchor_ext, "cx", None) is not None:
                        current_width = float(anchor_ext.cx) / 360000.0
                    if getattr(anchor_ext, "cy", None) is not None:
                        current_height = float(anchor_ext.cy) / 360000.0
                except (TypeError, ValueError, OverflowError):
                    pass

            def chart_size_value(key: str, default: float) -> tuple[float | None, dict[str, Any] | None]:
                if raw_op.get(key) is None:
                    return default, None
                if isinstance(raw_op.get(key), bool):
                    return None, _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 {key} 必须是数字",
                        operation=op_index,
                    )
                try:
                    size = float(raw_op.get(key))
                except (TypeError, ValueError):
                    return None, _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 {key} 必须是数字",
                        operation=op_index,
                    )
                if size != size or size < 2 or size > 60:
                    return None, _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的 {key} 需在 2-60 之间（厘米）",
                        operation=op_index,
                    )
                return size, None

            new_width, err = chart_size_value("width", current_width)
            if err:
                return err
            new_height, err = chart_size_value("height", current_height)
            if err:
                return err
            chart.width = new_width
            chart.height = new_height
            # 重新指定锚点字符串可让 openpyxl 按新宽高重建图表锚点尺寸
            chart.anchor = target_cell
        elif op == "set_chart_axis_titles":
            ws, chart, chart_index, err = resolve_sheet_chart(raw_op, op_index)
            if err:
                return err
            if "x_title" not in raw_op and "y_title" not in raw_op:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 至少提供 x_title 或 y_title",
                    operation=op_index,
                )
            x_axis = getattr(chart, "x_axis", None)
            y_axis = getattr(chart, "y_axis", None)
            if x_axis is None and y_axis is None:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 该图表类型不支持坐标轴标题",
                    operation=op_index,
                )
            if "x_title" in raw_op and x_axis is not None:
                x_title = _as_text(raw_op.get("x_title")).strip()
                if len(x_title) > 200:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 x_title 不能超过 200 字",
                        operation=op_index,
                    )
                x_axis.title = x_title or None
            if "y_title" in raw_op and y_axis is not None:
                y_title = _as_text(raw_op.get("y_title")).strip()
                if len(y_title) > 200:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 y_title 不能超过 200 字",
                        operation=op_index,
                    )
                y_axis.title = y_title or None
        elif op == "set_chart_data_labels":
            from openpyxl.chart.label import DataLabelList

            ws, chart, chart_index, err = resolve_sheet_chart(raw_op, op_index)
            if err:
                return err
            show_labels = raw_op.get("show")
            if not isinstance(show_labels, bool):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 show 必须是布尔值",
                    operation=op_index,
                )
            label_flags = {
                "show_value": "showVal",
                "show_series_name": "showSerName",
                "show_category_name": "showCatName",
                "show_percent": "showPercent",
                "show_legend_key": "showLegendKey",
            }
            position_map = {
                "best_fit": "bestFit",
                "center": "ctr",
                "inside_base": "inBase",
                "inside_end": "inEnd",
                "outside_end": "outEnd",
                "left": "l",
                "right": "r",
                "top": "t",
                "bottom": "b",
            }
            if not show_labels:
                if raw_op.get("position") is not None:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 隐藏数据标签时不能设置 position",
                        operation=op_index,
                    )
                chart.dLbls = None
            else:
                labels = getattr(chart, "dLbls", None) or DataLabelList()
                explicit_flags = [key for key in label_flags if key in raw_op]
                if not explicit_flags and raw_op.get("position") is None:
                    labels.showVal = True
                for key in explicit_flags:
                    flag_value = raw_op.get(key)
                    if not isinstance(flag_value, bool):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 {key} 必须是布尔值",
                            operation=op_index,
                        )
                    setattr(labels, label_flags[key], flag_value)
                if raw_op.get("position") is not None:
                    position_key = _as_text(raw_op.get("position")).strip().lower()
                    if position_key not in position_map:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 position 不支持: {position_key}",
                            operation=op_index,
                        )
                    labels.dLblPos = position_map[position_key]
                chart.dLbls = labels
        elif op == "set_chart_series_color":
            from openpyxl.chart.shapes import GraphicalProperties
            from openpyxl.drawing.line import LineProperties

            ws, chart, chart_index, err = resolve_sheet_chart(raw_op, op_index)
            if err:
                return err
            raw_series_index = raw_op.get("series")
            if isinstance(raw_series_index, bool):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 series 必须是整数",
                    operation=op_index,
                )
            try:
                series_index = int(raw_series_index)
            except (TypeError, ValueError):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 缺少整数 series",
                    operation=op_index,
                )
            chart_series = list(getattr(chart, "series", []) or [])
            if series_index < 0 or series_index >= len(chart_series):
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"系列索引 {series_index} 超出范围（当前共 {len(chart_series)} 个系列）",
                    operation=op_index,
                )
            if "color" not in raw_op or raw_op.get("color") is None:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 缺少 color（清除可传 none 或空字符串）",
                    operation=op_index,
                )
            raw_color = _as_text(raw_op.get("color")).strip()
            is_line_chart = type(chart).__name__ in {"LineChart", "LineChart3D"}
            series = chart_series[series_index]
            graphical = getattr(series, "graphicalProperties", None) or GraphicalProperties()
            if raw_color.lower() in {"", "none"}:
                if is_line_chart:
                    line_props = getattr(graphical, "line", None)
                    if line_props is not None:
                        line_props.solidFill = None
                else:
                    graphical.solidFill = None
            else:
                color_value, err = parse_hex_color(raw_color, "color", op_index)
                if err:
                    return err
                if is_line_chart:
                    if graphical.line is None:
                        graphical.line = LineProperties()
                    graphical.line.solidFill = color_value
                else:
                    graphical.solidFill = color_value
            series.graphicalProperties = graphical
        elif op == "set_chart_point_color":
            from openpyxl.chart.marker import DataPoint
            from openpyxl.chart.shapes import GraphicalProperties

            ws, chart, chart_index, err = resolve_sheet_chart(raw_op, op_index)
            if err:
                return err
            if type(chart).__name__ not in {
                "BarChart",
                "BarChart3D",
                "PieChart",
                "PieChart3D",
                "DoughnutChart",
            }:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 仅柱状/条形/饼图支持设置数据点颜色（折线图请使用 set_chart_series_color）",
                    operation=op_index,
                )
            raw_series_index = raw_op.get("series")
            if isinstance(raw_series_index, bool) or not isinstance(raw_series_index, int):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 缺少整数 series",
                    operation=op_index,
                )
            chart_series = list(getattr(chart, "series", []) or [])
            if raw_series_index < 0 or raw_series_index >= len(chart_series):
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"系列索引 {raw_series_index} 超出范围（当前共 {len(chart_series)} 个系列）",
                    operation=op_index,
                )
            series = chart_series[raw_series_index]
            raw_point_index = raw_op.get("point")
            if isinstance(raw_point_index, bool) or not isinstance(raw_point_index, int):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 缺少整数 point",
                    operation=op_index,
                )
            point_count = _excel_series_point_count(series)
            if raw_point_index < 0 or (point_count and raw_point_index >= point_count):
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"数据点索引 {raw_point_index} 超出范围（当前共 {point_count} 个数据点）",
                    operation=op_index,
                )
            if "color" not in raw_op or raw_op.get("color") is None:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 缺少 color（清除可传 none 或空字符串）",
                    operation=op_index,
                )
            raw_color = _as_text(raw_op.get("color")).strip()
            data_points = list(getattr(series, "dPt", None) or [])
            target = next(
                (item for item in data_points if getattr(item, "idx", None) == raw_point_index), None
            )
            if raw_color.lower() in {"", "none"}:
                if target is not None:
                    point_props = getattr(target, "spPr", None)
                    if point_props is not None:
                        point_props.solidFill = None
            else:
                color_value, err = parse_hex_color(raw_color, "color", op_index)
                if err:
                    return err
                if target is None:
                    target = DataPoint(idx=raw_point_index)
                    data_points.append(target)
                point_props = getattr(target, "spPr", None)
                if point_props is None:
                    point_props = GraphicalProperties()
                    target.spPr = point_props
                point_props.solidFill = color_value
            data_points.sort(key=lambda item: getattr(item, "idx", 0) or 0)
            series.dPt = data_points
        elif op == "create_pivot_table":
            from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
            from openpyxl.utils import get_column_letter, range_boundaries
            from openpyxl.utils.cell import coordinate_from_string, column_index_from_string
            from openpyxl.pivot.cache import (
                CacheDefinition,
                CacheField,
                CacheSource,
                SharedItems,
                WorksheetSource,
            )
            from openpyxl.pivot.fields import Boolean, Index, Missing, Number, Text
            from openpyxl.pivot.record import Record, RecordList
            from openpyxl.pivot.table import (
                DataField,
                FieldItem,
                Location,
                PivotField,
                PivotTableStyle,
                RowColField,
                RowColItem,
                TableDefinition,
            )

            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            allowed_keys = {
                "op",
                "sheet",
                "source_range",
                "row_fields",
                "column_fields",
                "value_fields",
                "target_sheet",
                "destination",
                "name",
            }
            unknown_keys = set(raw_op) - allowed_keys
            if unknown_keys:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 含未知字段: {sorted(unknown_keys)}",
                    operation=op_index,
                )
            raw_source_range = _as_text(raw_op.get("source_range") or "").strip().upper()
            if raw_source_range:
                if not _RANGE_RE.match(raw_source_range):
                    return _error(
                        tool,
                        "INVALID_RANGE",
                        f"operations[{op_index}] 的 source_range 必须形如 A1:C10",
                        operation=op_index,
                    )
                try:
                    min_col, min_row, max_col, max_row = range_boundaries(raw_source_range)
                except Exception:  # noqa: BLE001
                    return _error(
                        tool,
                        "INVALID_RANGE",
                        f"operations[{op_index}] 的 source_range 无法解析",
                        operation=op_index,
                    )
            else:
                min_col, min_row = 1, 1
                max_col = 0
                for scan_col in range(1, int(ws.max_column or 0) + 1):
                    header_value = ws.cell(row=1, column=scan_col).value
                    if header_value is None or _as_text(header_value).strip() == "":
                        break
                    max_col = scan_col
                if max_col == 0:
                    return _error(
                        tool,
                        "INVALID_RANGE",
                        f"operations[{op_index}] 无法确定源数据区域，请显式传 source_range",
                        operation=op_index,
                    )
                max_row = 1
                for scan_row in range(2, int(ws.max_row or 1) + 1):
                    if any(
                        ws.cell(row=scan_row, column=scan_column).value not in (None, "")
                        for scan_column in range(1, max_col + 1)
                    ):
                        max_row = scan_row
            if max_row <= min_row:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 源区域至少需要表头行和一行数据",
                    operation=op_index,
                )
            if max_col <= min_col:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 源区域至少需要两列（分组列与数值列）",
                    operation=op_index,
                )
            headers: list[str] = []
            header_index: dict[str, int] = {}
            for column in range(min_col, max_col + 1):
                raw_header = ws.cell(row=min_row, column=column).value
                header = _as_text(raw_header).strip() if raw_header is not None else ""
                if not header:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 源区域表头第 {column - min_col + 1} 列为空",
                        operation=op_index,
                    )
                if header in header_index:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 源区域表头存在重名: {header}",
                        operation=op_index,
                    )
                header_index[header] = len(headers)
                headers.append(header)
            raw_row_fields = raw_op.get("row_fields")
            if not isinstance(raw_row_fields, list) or len(raw_row_fields) != 1:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 row_fields 必须是包含 1 个列名的数组",
                    operation=op_index,
                )
            row_field = _as_text(raw_row_fields[0]).strip()
            if not row_field:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的行字段不能为空", operation=op_index
                )
            if row_field not in header_index:
                return _error(
                    tool,
                    "COLUMN_NOT_FOUND",
                    f"operations[{op_index}] 行字段不存在: {row_field}；可用: {headers}",
                    operation=op_index,
                )
            raw_column_fields = raw_op.get("column_fields")
            column_field = ""
            if raw_column_fields is not None:
                if not isinstance(raw_column_fields, list) or len(raw_column_fields) > 1:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 column_fields 必须是最多包含 1 个列名的数组",
                        operation=op_index,
                    )
                if raw_column_fields:
                    column_field = _as_text(raw_column_fields[0]).strip()
                    if column_field not in header_index:
                        return _error(
                            tool,
                            "COLUMN_NOT_FOUND",
                            f"operations[{op_index}] 列字段不存在: {column_field}；可用: {headers}",
                            operation=op_index,
                        )
                    if column_field == row_field:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 行字段与列字段不能相同",
                            operation=op_index,
                        )
            raw_value_fields = raw_op.get("value_fields")
            if (
                not isinstance(raw_value_fields, list)
                or not (1 <= len(raw_value_fields) <= 5)
            ):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 value_fields 必须是包含 1-5 个汇总值对象的数组",
                    operation=op_index,
                )
            if column_field and len(raw_value_fields) > 1:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 带列字段的数据透视表仅支持 1 个汇总值；多个汇总值请不传 column_fields",
                    operation=op_index,
                )
            aggregate_labels = {
                "sum": "求和项",
                "count": "计数项",
                "average": "平均值项",
                "max": "最大值项",
                "min": "最小值项",
            }
            value_specs: list[dict[str, Any]] = []
            seen_value_captions: set[str] = set()
            for value_field_position, raw_value_field in enumerate(raw_value_fields):
                if not isinstance(raw_value_field, dict):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 value_fields[{value_field_position}] 必须是对象",
                        operation=op_index,
                    )
                unknown_value_keys = set(raw_value_field) - {"column", "aggregate", "name"}
                if unknown_value_keys:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 value_fields[{value_field_position}] 含未知字段: {sorted(unknown_value_keys)}",
                        operation=op_index,
                    )
                value_column = _as_text(raw_value_field.get("column")).strip()
                if not value_column:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 value_fields[{value_field_position}] 缺少汇总列 column",
                        operation=op_index,
                    )
                if value_column not in header_index:
                    return _error(
                        tool,
                        "COLUMN_NOT_FOUND",
                        f"operations[{op_index}] 汇总列不存在: {value_column}；可用: {headers}",
                        operation=op_index,
                    )
                if value_column in {row_field, column_field}:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 汇总列不能与行字段或列字段相同",
                        operation=op_index,
                    )
                aggregate = _as_text(raw_value_field.get("aggregate") or "sum").strip().lower()
                if aggregate not in aggregate_labels:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 aggregate 仅支持 sum/count/average/max/min",
                        operation=op_index,
                    )
                value_caption = _as_text(raw_value_field.get("name") or "").strip()
                if not value_caption:
                    value_caption = f"{aggregate_labels[aggregate]}:{value_column}"
                if len(value_caption) > 100:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的汇总值名称不能超过 100 字",
                        operation=op_index,
                    )
                if value_caption in seen_value_captions:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的汇总值名称重复: {value_caption}，请为 name 指定不同名称",
                        operation=op_index,
                    )
                seen_value_captions.add(value_caption)
                value_specs.append(
                    {
                        "column": value_column,
                        "index": header_index[value_column],
                        "aggregate": aggregate,
                        "caption": value_caption,
                    }
                )
            data_rows: list[list[Any]] = []
            for row_index in range(min_row + 1, max_row + 1):
                row_values = [
                    ws.cell(row=row_index, column=column).value
                    for column in range(min_col, max_col + 1)
                ]
                if all(value is None or _as_text(value).strip() == "" for value in row_values):
                    continue
                data_rows.append(row_values)
            if not data_rows:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 源区域没有可用数据行",
                    operation=op_index,
                )

            def pivot_label(value: Any) -> str:
                label = _as_text(value)
                return label if label != "" else "(空白)"

            row_field_index = header_index[row_field]
            column_field_index = header_index[column_field] if column_field else -1
            value_field_indices = {spec["index"] for spec in value_specs}
            row_values: list[str] = []
            column_values_list: list[str] = []
            for row_values_raw in data_rows:
                row_label = pivot_label(row_values_raw[row_field_index])
                if row_label not in row_values:
                    row_values.append(row_label)
                if column_field_index >= 0:
                    column_label = pivot_label(row_values_raw[column_field_index])
                    if column_label not in column_values_list:
                        column_values_list.append(column_label)

            def normalize_number(number: float) -> Any:
                if math.isfinite(number) and float(number).is_integer():
                    return int(number)
                return round(number, 6)

            def aggregate_rows(selected_rows: list[list[Any]], spec: dict[str, Any]) -> Any:
                spec_aggregate = spec["aggregate"]
                spec_index = spec["index"]
                if spec_aggregate == "count":
                    return sum(
                        1
                        for item in selected_rows
                        if item[spec_index] is not None
                        and _as_text(item[spec_index]) != ""
                    )
                numbers: list[float] = []
                for item in selected_rows:
                    raw_value = item[spec_index]
                    if isinstance(raw_value, bool):
                        continue
                    if isinstance(raw_value, (int, float)) and math.isfinite(float(raw_value)):
                        numbers.append(float(raw_value))
                if spec_aggregate == "sum":
                    return normalize_number(sum(numbers)) if numbers else 0
                if spec_aggregate == "average":
                    return normalize_number(sum(numbers) / len(numbers)) if numbers else ""
                if spec_aggregate == "max":
                    return normalize_number(max(numbers)) if numbers else ""
                return normalize_number(min(numbers)) if numbers else ""

            if column_field:
                single_spec = value_specs[0]
                matrix: list[list[Any]] = [
                    [f"{row_field}\\{column_field}", *column_values_list, "总计"]
                ]
                for row_label in row_values:
                    row_subset = [
                        item
                        for item in data_rows
                        if pivot_label(item[row_field_index]) == row_label
                    ]
                    matrix.append(
                        [
                            row_label,
                            *[
                                aggregate_rows(
                                    [
                                        item
                                        for item in row_subset
                                        if pivot_label(item[column_field_index]) == column_label
                                    ],
                                    single_spec,
                                )
                                for column_label in column_values_list
                            ],
                            aggregate_rows(row_subset, single_spec),
                        ]
                    )
                matrix.append(
                    [
                        "总计",
                        *[
                            aggregate_rows(
                                [
                                    item
                                    for item in data_rows
                                    if pivot_label(item[column_field_index]) == column_label
                                ],
                                single_spec,
                            )
                            for column_label in column_values_list
                        ],
                        aggregate_rows(data_rows, single_spec),
                    ]
                )
            else:
                matrix = [[row_field, *[spec["caption"] for spec in value_specs]]]
                for row_label in row_values:
                    row_subset = [
                        item
                        for item in data_rows
                        if pivot_label(item[row_field_index]) == row_label
                    ]
                    matrix.append(
                        [
                            row_label,
                            *[aggregate_rows(row_subset, spec) for spec in value_specs],
                        ]
                    )
                matrix.append(
                    [
                        "总计",
                        *[aggregate_rows(data_rows, spec) for spec in value_specs],
                    ]
                )

            target_sheet_name = _as_text(raw_op.get("target_sheet") or "").strip()
            if target_sheet_name:
                if target_sheet_name not in wb.sheetnames:
                    return _error(
                        tool,
                        "SHEET_NOT_FOUND",
                        f"operations[{op_index}] 目标工作表不存在: {target_sheet_name}",
                        operation=op_index,
                    )
                target_ws = wb[target_sheet_name]
            else:
                target_ws = ws
            raw_destination = _as_text(raw_op.get("destination") or "").strip().upper()
            if raw_destination:
                if not re.fullmatch(r"[A-Z]{1,3}[1-9][0-9]{0,6}", raw_destination):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 destination 必须是单元格地址如 E2",
                        operation=op_index,
                    )
                dest_col_letters, dest_row = coordinate_from_string(raw_destination)
                dest_col = column_index_from_string(dest_col_letters)
            else:
                dest_col = max_col + 2
                dest_row = min_row
            matrix_width = len(matrix[0])
            matrix_height = len(matrix)
            if dest_col + matrix_width - 1 > 16384 or dest_row + matrix_height - 1 > 1048576:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 目标位置超出工作表范围",
                    operation=op_index,
                )
            if target_ws is ws:
                overlaps = not (
                    dest_col + matrix_width - 1 < min_col
                    or dest_col > max_col
                    or dest_row + matrix_height - 1 < min_row
                    or dest_row > max_row
                )
                if overlaps:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 目标位置不能与源数据区域重叠，请指定 destination",
                        operation=op_index,
                    )
            destination_ref = (
                f"{get_column_letter(dest_col)}{dest_row}:"
                f"{get_column_letter(dest_col + matrix_width - 1)}{dest_row + matrix_height - 1}"
            )
            existing_pivots = _excel_pivot_tables_by_sheet(path)
            existing_names = {
                entry.get("name")
                for entries in existing_pivots.values()
                for entry in entries
                if entry.get("name")
            }
            pivot_name = _as_text(raw_op.get("name") or "").strip()
            if not pivot_name:
                suffix_index = len(existing_names) + 1
                while f"数据透视表{suffix_index}" in existing_names:
                    suffix_index += 1
                pivot_name = f"数据透视表{suffix_index}"
            if len(pivot_name) > 100:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 name 不能超过 100 字",
                    operation=op_index,
                )
            if pivot_name in existing_names:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 已存在同名数据透视表: {pivot_name}",
                    operation=op_index,
                )

            header_font = Font(name=HARMONY_EXCEL_FONT_NAME, bold=True)
            header_fill = PatternFill("solid", fgColor="DDEBF7")
            total_font = Font(name=HARMONY_EXCEL_FONT_NAME, bold=True)
            thin_side = Side(style="thin", color="B7C9E2")
            cell_border = Border(
                left=thin_side, right=thin_side, top=thin_side, bottom=thin_side
            )
            for row_offset, row_cells in enumerate(matrix):
                for column_offset, cell_value in enumerate(row_cells):
                    cell = target_ws.cell(
                        row=dest_row + row_offset,
                        column=dest_col + column_offset,
                        value=cell_value,
                    )
                    cell.border = cell_border
                    if row_offset == 0:
                        cell.font = header_font
                        cell.fill = header_fill
                        cell.alignment = Alignment(horizontal="center")
                    elif row_offset == len(matrix) - 1:
                        cell.font = total_font
                    else:
                        cell.font = Font(name=HARMONY_EXCEL_FONT_NAME)
            first_column_width = min(
                30,
                max(12, max(len(_as_text(row_cells[0])) for row_cells in matrix) + 4),
            )
            current_first_width = (
                target_ws.column_dimensions[get_column_letter(dest_col)].width or 0
            )
            target_ws.column_dimensions[get_column_letter(dest_col)].width = max(
                first_column_width, current_first_width
            )
            for column_offset in range(1, matrix_width):
                width_key = get_column_letter(dest_col + column_offset)
                current_width = target_ws.column_dimensions[width_key].width or 0
                target_ws.column_dimensions[width_key].width = max(14, current_width)

            def cache_record_value(value: Any, force_text: bool) -> Any:
                if force_text:
                    return Text(v=pivot_label(value))
                if value is None or (isinstance(value, str) and value == ""):
                    return Missing()
                if isinstance(value, bool):
                    return Boolean(v=value)
                if isinstance(value, (int, float)) and math.isfinite(float(value)):
                    return Number(v=value)
                return Text(v=_as_text(value))

            cache_fields: list[Any] = []
            for field_name in headers:
                idx = header_index[field_name]
                if idx == row_field_index:
                    cache_fields.append(
                        CacheField(
                            name=field_name,
                            sharedItems=SharedItems(
                                _fields=[Text(v=label) for label in row_values]
                            ),
                        )
                    )
                elif idx == column_field_index:
                    cache_fields.append(
                        CacheField(
                            name=field_name,
                            sharedItems=SharedItems(
                                _fields=[Text(v=label) for label in column_values_list]
                            ),
                        )
                    )
                elif idx in value_field_indices:
                    has_number = any(
                        isinstance(item[idx], (int, float))
                        and not isinstance(item[idx], bool)
                        and math.isfinite(float(item[idx]))
                        for item in data_rows
                    )
                    has_string = any(
                        isinstance(item[idx], str)
                        and item[idx] != ""
                        and not isinstance(item[idx], bool)
                        and not re.fullmatch(r"-?\d+(?:\.\d+)?", item[idx].strip())
                        for item in data_rows
                    )
                    has_blank = any(
                        item[idx] is None or (isinstance(item[idx], str) and item[idx] == "")
                        for item in data_rows
                    )
                    cache_fields.append(
                        CacheField(
                            name=field_name,
                            sharedItems=SharedItems(
                                containsNumber=has_number,
                                containsString=has_string,
                                containsBlank=has_blank,
                                containsMixedTypes=False,
                                containsSemiMixedTypes=False,
                            ),
                        )
                    )
                else:
                    cache_fields.append(CacheField(name=field_name, sharedItems=SharedItems()))
            records_list = RecordList(
                r=[
                    Record(
                        _fields=[
                            cache_record_value(
                                item[idx],
                                force_text=idx in {row_field_index, column_field_index},
                            )
                            for idx in range(len(headers))
                        ]
                    )
                    for item in data_rows
                ]
            )
            cache_definition = CacheDefinition(
                invalid=False,
                saveData=True,
                refreshOnLoad=True,
                enableRefresh=True,
                recordCount=len(data_rows),
                createdVersion=6,
                refreshedVersion=6,
                minRefreshableVersion=3,
                cacheSource=CacheSource(
                    type="worksheet",
                    worksheetSource=WorksheetSource(
                        ref=f"{get_column_letter(min_col)}{min_row}:{get_column_letter(max_col)}{max_row}",
                        sheet=ws.title,
                    ),
                ),
                cacheFields=cache_fields,
            )
            cache_definition.records = records_list

            def pivot_item(index: int, grand: bool = False) -> Any:
                if grand:
                    return RowColItem(t="grand", r=0, i=0, x=[Index(v=None)])
                return RowColItem(
                    t="data", r=0, i=0, x=[Index(v=None if index == 0 else index)]
                )

            pivot_fields_def: list[Any] = []
            for idx in range(len(headers)):
                if idx == row_field_index:
                    pivot_fields_def.append(
                        PivotField(
                            items=[
                                FieldItem(x=item_index)
                                for item_index in range(len(row_values))
                            ],
                            axis="axisRow",
                            showAll=False,
                            compact=False,
                            outline=False,
                            subtotalTop=False,
                        )
                    )
                elif idx == column_field_index:
                    pivot_fields_def.append(
                        PivotField(
                            items=[
                                FieldItem(x=item_index)
                                for item_index in range(len(column_values_list))
                            ],
                            axis="axisCol",
                            showAll=False,
                            compact=False,
                            outline=False,
                            subtotalTop=False,
                        )
                    )
                elif idx in value_field_indices:
                    pivot_fields_def.append(
                        PivotField(
                            dataField=True,
                            showAll=False,
                            compact=False,
                            outline=False,
                            subtotalTop=False,
                        )
                    )
                else:
                    pivot_fields_def.append(
                        PivotField(
                            showAll=False,
                            compact=False,
                            outline=False,
                            subtotalTop=False,
                        )
                    )
            row_items = [pivot_item(index) for index in range(len(row_values))] + [
                pivot_item(0, grand=True)
            ]
            pivot_kwargs: dict[str, Any] = {
                "name": pivot_name,
                "cacheId": 1,
                "dataCaption": "值",
                "updatedVersion": 6,
                "minRefreshableVersion": 3,
                "createdVersion": 6,
                "indent": 0,
                "compact": False,
                "outline": False,
                "outlineData": False,
                "location": Location(
                    ref=destination_ref,
                    firstHeaderRow=0,
                    firstDataRow=1,
                    firstDataCol=1,
                ),
                "pivotFields": pivot_fields_def,
                "rowFields": [RowColField(x=row_field_index)],
                "rowItems": row_items,
                "dataFields": [
                    DataField(
                        name=spec["caption"],
                        fld=spec["index"],
                        subtotal=spec["aggregate"],
                    )
                    for spec in value_specs
                ],
                "pivotTableStyleInfo": PivotTableStyle(
                    name="PivotStyleLight16",
                    showRowHeaders=True,
                    showColHeaders=True,
                    showRowStripes=False,
                    showColStripes=False,
                    showLastColumn=True,
                ),
            }
            if column_field_index >= 0:
                pivot_kwargs["colFields"] = [RowColField(x=column_field_index)]
                pivot_kwargs["colItems"] = [
                    pivot_item(index) for index in range(len(column_values_list))
                ] + [pivot_item(0, grand=True)]
            else:
                pivot_kwargs["colItems"] = [RowColItem()]
            pivot_definition = TableDefinition(**pivot_kwargs)
            pivot_definition.cache = cache_definition
            target_ws.add_pivot(pivot_definition)
            pivot_tables_created += 1
        elif op == "set_chart_grouping":
            ws, chart, chart_index, err = resolve_sheet_chart(raw_op, op_index)
            if err:
                return err
            allowed_keys = {"op", "sheet", "index", "grouping"}
            unknown_keys = set(raw_op) - allowed_keys
            if unknown_keys:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 含未知字段: {sorted(unknown_keys)}",
                    operation=op_index,
                )
            chart_type_name = _excel_chart_type_name(chart)
            if chart_type_name not in {"column", "bar", "line", "area"}:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 {chart_type_name} 图表不支持设置分组方式",
                    operation=op_index,
                )
            raw_grouping = _as_text(raw_op.get("grouping")).strip().lower().replace("-", "_")
            if raw_grouping in {"clustered", "grouped", "standard"}:
                resolved_grouping = "clustered" if chart_type_name in {"column", "bar"} else "standard"
            elif raw_grouping == "stacked":
                resolved_grouping = "stacked"
            elif raw_grouping in {"percent_stacked", "percent", "percentstacked"}:
                resolved_grouping = "percentStacked"
            else:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 grouping 仅支持 clustered/grouped/standard/stacked/percent_stacked",
                    operation=op_index,
                )
            target_charts = [chart] + [
                subchart
                for subchart in (getattr(chart, "_charts", None) or [])
                if subchart is not chart and type(subchart) is type(chart)
            ]
            for target_chart in target_charts:
                target_chart.grouping = resolved_grouping
                if hasattr(target_chart, "overlap"):
                    target_chart.overlap = (
                        100 if resolved_grouping in {"stacked", "percentStacked"} else None
                    )
            chart_grouping_updated += 1
        elif op == "set_chart_value_axis":
            from openpyxl.chart.axis import ChartLines

            ws, chart, chart_index, err = resolve_sheet_chart(raw_op, op_index)
            if err:
                return err
            if type(chart).__name__ in {"PieChart", "PieChart3D", "DoughnutChart"}:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 饼图没有数值轴刻度",
                    operation=op_index,
                )
            axis = getattr(chart, "y_axis", None)
            scaling = getattr(axis, "scaling", None) if axis is not None else None
            if axis is None or scaling is None:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 该图表没有可设置的数值轴",
                    operation=op_index,
                )
            allowed_keys = {"op", "sheet", "index", "min", "max", "major_unit", "gridlines"}
            unknown_keys = set(raw_op) - allowed_keys
            if unknown_keys:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 含未知字段: {sorted(unknown_keys)}",
                    operation=op_index,
                )
            if not any(key in raw_op for key in ("min", "max", "major_unit", "gridlines")):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 至少提供 min、max、major_unit、gridlines 之一",
                    operation=op_index,
                )
            new_min = scaling.min
            new_max = scaling.max
            new_unit = getattr(axis, "majorUnit", None)
            if "min" in raw_op:
                new_min, err = _parse_chart_axis_number(raw_op.get("min"), "min", op_index, tool)
                if err:
                    return err
            if "max" in raw_op:
                new_max, err = _parse_chart_axis_number(raw_op.get("max"), "max", op_index, tool)
                if err:
                    return err
            if "major_unit" in raw_op:
                new_unit, err = _parse_chart_axis_number(
                    raw_op.get("major_unit"), "major_unit", op_index, tool
                )
                if err:
                    return err
                if new_unit is not None and new_unit <= 0:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 major_unit 必须大于 0",
                        operation=op_index,
                    )
            if "gridlines" in raw_op and not isinstance(raw_op.get("gridlines"), bool):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 gridlines 必须是布尔值",
                    operation=op_index,
                )
            current_min = (
                float(new_min)
                if isinstance(new_min, (int, float)) and not isinstance(new_min, bool)
                else None
            )
            current_max = (
                float(new_max)
                if isinstance(new_max, (int, float)) and not isinstance(new_max, bool)
                else None
            )
            if current_min is not None and current_max is not None and current_min >= current_max:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的数值轴 min 必须小于 max",
                    operation=op_index,
                )
            if "min" in raw_op:
                scaling.min = new_min
            if "max" in raw_op:
                scaling.max = new_max
            if "major_unit" in raw_op:
                axis.majorUnit = new_unit
            if "gridlines" in raw_op:
                axis.majorGridlines = ChartLines() if raw_op.get("gridlines") else None
        elif op == "set_chart_error_bars":
            from openpyxl.chart.error_bar import ErrorBars
            from openpyxl.chart.shapes import GraphicalProperties
            from openpyxl.drawing.line import LineProperties

            ws, chart, chart_index, err = resolve_sheet_chart(raw_op, op_index)
            if err:
                return err
            chart_type_name = _excel_chart_type_name(chart)
            if chart_type_name not in {"column", "bar", "line", "area"}:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 {chart_type_name} 图表不支持设置误差线（仅柱状/条形/折线/面积图）",
                    operation=op_index,
                )
            allowed_keys = {
                "op",
                "sheet",
                "index",
                "series",
                "enabled",
                "error_type",
                "value",
                "direction",
                "no_end_cap",
                "color",
            }
            unknown_keys = set(raw_op) - allowed_keys
            if unknown_keys:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 含未知字段: {sorted(unknown_keys)}",
                    operation=op_index,
                )
            raw_series_index = raw_op.get("series")
            if isinstance(raw_series_index, bool) or not isinstance(raw_series_index, int):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 series 必须是整数",
                    operation=op_index,
                )
            subcharts = list(getattr(chart, "_charts", None) or [chart])
            if chart not in subcharts:
                subcharts = [chart] + subcharts
            all_series = [
                series_item
                for subchart in subcharts
                for series_item in list(getattr(subchart, "ser", []) or [])
            ]
            if raw_series_index < 0 or raw_series_index >= len(all_series):
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"operations[{op_index}] 系列索引 {raw_series_index} 超出范围（当前共 {len(all_series)} 个系列）",
                    operation=op_index,
                )
            target_series = all_series[raw_series_index]
            enabled = raw_op.get("enabled", True)
            if not isinstance(enabled, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 enabled 必须是布尔值", operation=op_index
                )
            if not enabled:
                target_series.errBars = None
                chart_error_bars_updated += 1
            else:
                error_type_map = {
                    "fixed": "fixedVal",
                    "fixed_value": "fixedVal",
                    "percentage": "percentage",
                    "percent": "percentage",
                    "standard_deviation": "stdDev",
                    "std_dev": "stdDev",
                    "stdev": "stdDev",
                    "standard_error": "stdErr",
                    "std_err": "stdErr",
                    "stderr": "stdErr",
                }
                raw_error_type = _as_text(raw_op.get("error_type") or "standard_error").strip().lower()
                if raw_error_type not in error_type_map:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 error_type 仅支持 fixed/percentage/standard_deviation/standard_error",
                        operation=op_index,
                    )
                error_value_type = error_type_map[raw_error_type]
                raw_value = raw_op.get("value")
                error_value: float | None = None
                if error_value_type in {"fixedVal", "percentage", "stdDev"}:
                    if raw_value is None:
                        if error_value_type in {"fixedVal", "percentage"}:
                            return _error(
                                tool,
                                "INVALID_INPUT",
                                f"operations[{op_index}] 的 {raw_error_type} 误差线需要提供 value",
                                operation=op_index,
                            )
                        error_value = 1.0
                    else:
                        if isinstance(raw_value, bool) or not isinstance(raw_value, (int, float)):
                            return _error(
                                tool,
                                "INVALID_INPUT",
                                f"operations[{op_index}] 的 value 必须是数字",
                                operation=op_index,
                            )
                        error_value = float(raw_value)
                        if not math.isfinite(error_value):
                            return _error(
                                tool, "INVALID_INPUT", f"operations[{op_index}] 的 value 必须是有效数字", operation=op_index
                            )
                        if error_value_type == "fixedVal" and (error_value < 0 or error_value > 1e9):
                            return _error(
                                tool,
                                "INVALID_INPUT",
                                f"operations[{op_index}] 固定值误差线的 value 需在 0-1000000000 之间",
                                operation=op_index,
                            )
                        if error_value_type == "percentage" and (error_value < 0 or error_value > 100):
                            return _error(
                                tool,
                                "INVALID_INPUT",
                                f"operations[{op_index}] 百分比误差线的 value 需在 0-100 之间",
                                operation=op_index,
                            )
                        if error_value_type == "stdDev" and (error_value <= 0 or error_value > 100):
                            return _error(
                                tool,
                                "INVALID_INPUT",
                                f"operations[{op_index}] 标准差倍数 value 需大于 0 且不超过 100",
                                operation=op_index,
                            )
                elif raw_value is not None:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 标准误差不支持设置 value",
                        operation=op_index,
                    )
                raw_direction = _as_text(raw_op.get("direction") or "both").strip().lower()
                if raw_direction not in {"both", "plus", "minus"}:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 direction 仅支持 both/plus/minus",
                        operation=op_index,
                    )
                no_end_cap = raw_op.get("no_end_cap")
                if no_end_cap is not None and not isinstance(no_end_cap, bool):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 no_end_cap 必须是布尔值",
                        operation=op_index,
                    )
                error_bar_color: str | None = None
                if raw_op.get("color") is not None:
                    raw_color = _as_text(raw_op.get("color")).strip()
                    if raw_color.lower() not in {"", "none"}:
                        color_value, err = parse_hex_color(raw_color, "color", op_index)
                        if err:
                            return err
                        error_bar_color = color_value
                error_bars = ErrorBars(
                    errDir="x" if chart_type_name == "bar" else "y",
                    errBarType=raw_direction,
                    errValType=error_value_type,
                    noEndCap=no_end_cap,
                    val=error_value,
                )
                if error_bar_color is not None:
                    error_bars.spPr = GraphicalProperties()
                    error_bars.spPr.line = LineProperties(solidFill=error_bar_color)
                target_series.errBars = error_bars
                chart_error_bars_updated += 1
        elif op == "set_chart_trendline":
            from openpyxl.chart.shapes import GraphicalProperties
            from openpyxl.chart.trendline import Trendline
            from openpyxl.drawing.line import LineProperties

            ws, chart, chart_index, err = resolve_sheet_chart(raw_op, op_index)
            if err:
                return err
            chart_type_name = _excel_chart_type_name(chart)
            if chart_type_name not in {"column", "bar", "line", "area"}:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 {chart_type_name} 图表不支持设置趋势线（仅柱状/条形/折线/面积图）",
                    operation=op_index,
                )
            allowed_keys = {
                "op",
                "sheet",
                "index",
                "series",
                "enabled",
                "trendline_type",
                "order",
                "period",
                "forward",
                "backward",
                "intercept",
                "display_equation",
                "display_r_squared",
                "color",
            }
            unknown_keys = set(raw_op) - allowed_keys
            if unknown_keys:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 含未知字段: {sorted(unknown_keys)}",
                    operation=op_index,
                )
            raw_series_index = raw_op.get("series")
            if isinstance(raw_series_index, bool) or not isinstance(raw_series_index, int):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 series 必须是整数",
                    operation=op_index,
                )
            subcharts = list(getattr(chart, "_charts", None) or [chart])
            if chart not in subcharts:
                subcharts = [chart] + subcharts
            all_series = [
                series_item
                for subchart in subcharts
                for series_item in list(getattr(subchart, "ser", []) or [])
            ]
            if raw_series_index < 0 or raw_series_index >= len(all_series):
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"operations[{op_index}] 系列索引 {raw_series_index} 超出范围（当前共 {len(all_series)} 个系列）",
                    operation=op_index,
                )
            target_series = all_series[raw_series_index]
            enabled = raw_op.get("enabled", True)
            if not isinstance(enabled, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 enabled 必须是布尔值", operation=op_index
                )
            if not enabled:
                target_series.trendline = None
                chart_trendlines_updated += 1
            else:
                trendline_type_map = {
                    "linear": "linear",
                    "polynomial": "poly",
                    "poly": "poly",
                    "moving_average": "movingAvg",
                    "moving_avg": "movingAvg",
                    "movingavg": "movingAvg",
                    "exponential": "exp",
                    "exp": "exp",
                    "logarithmic": "log",
                    "log": "log",
                    "power": "power",
                }
                raw_type_key = _as_text(raw_op.get("trendline_type") or "linear").strip().lower()
                if raw_type_key not in trendline_type_map:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 trendline_type 仅支持 linear/polynomial/moving_average/exponential/logarithmic/power",
                        operation=op_index,
                    )
                trendline_type = trendline_type_map[raw_type_key]
                order_value = None
                if trendline_type == "poly":
                    raw_order = raw_op.get("order", 2)
                    if isinstance(raw_order, bool) or not isinstance(raw_order, int) or raw_order < 2 or raw_order > 6:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 order 仅适用于多项式趋势线且需为 2-6 的整数",
                            operation=op_index,
                        )
                    order_value = raw_order
                elif raw_op.get("order") is not None:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 仅多项式趋势线支持 order",
                        operation=op_index,
                    )
                period_value = None
                if trendline_type == "movingAvg":
                    raw_period = raw_op.get("period", 2)
                    if (
                        isinstance(raw_period, bool)
                        or not isinstance(raw_period, int)
                        or raw_period < 2
                        or raw_period > 255
                    ):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 period 仅适用于移动平均趋势线且需为 2-255 的整数",
                            operation=op_index,
                        )
                    period_value = raw_period
                elif raw_op.get("period") is not None:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 仅移动平均趋势线支持 period",
                        operation=op_index,
                    )

                def trend_optional_number(key: str, minimum: float, maximum: float) -> float | None:
                    raw_number = raw_op.get(key)
                    if raw_number is None:
                        return None
                    if isinstance(raw_number, bool) or not isinstance(raw_number, (int, float)):
                        return None
                    numeric = float(raw_number)
                    if not math.isfinite(numeric) or numeric < minimum or numeric > maximum:
                        return None
                    return numeric

                forward_value = None
                backward_value = None
                intercept_value = None
                for field_key, minimum_value, maximum_value in (
                    ("forward", 0.0, 1000.0),
                    ("backward", 0.0, 1000.0),
                    ("intercept", -1e9, 1e9),
                ):
                    raw_field = raw_op.get(field_key)
                    if raw_field is None:
                        continue
                    parsed_value = trend_optional_number(field_key, minimum_value, maximum_value)
                    if parsed_value is None:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 {field_key} 必须是有效数字且在 {minimum_value}-{maximum_value} 之间",
                            operation=op_index,
                        )
                    if field_key == "forward":
                        forward_value = parsed_value
                    elif field_key == "backward":
                        backward_value = parsed_value
                    else:
                        intercept_value = parsed_value
                display_equation = raw_op.get("display_equation")
                display_r_squared = raw_op.get("display_r_squared")
                for field_key, field_value in (
                    ("display_equation", display_equation),
                    ("display_r_squared", display_r_squared),
                ):
                    if field_value is not None and not isinstance(field_value, bool):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 {field_key} 必须是布尔值",
                            operation=op_index,
                        )
                trendline_color: str | None = None
                if raw_op.get("color") is not None:
                    raw_color = _as_text(raw_op.get("color")).strip()
                    if raw_color.lower() not in {"", "none"}:
                        color_value, err = parse_hex_color(raw_color, "color", op_index)
                        if err:
                            return err
                        trendline_color = color_value
                trendline = Trendline(
                    trendlineType=trendline_type,
                    order=order_value,
                    period=period_value,
                    forward=forward_value,
                    backward=backward_value,
                    intercept=intercept_value,
                    dispEq=display_equation,
                    dispRSqr=display_r_squared,
                )
                if trendline_color is not None:
                    trendline.spPr = GraphicalProperties()
                    trendline.spPr.line = LineProperties(solidFill=trendline_color)
                target_series.trendline = trendline
                chart_trendlines_updated += 1
        elif op == "set_chart_secondary_axis":
            from copy import deepcopy as _chart_deepcopy

            ws, chart, chart_index, err = resolve_sheet_chart(raw_op, op_index)
            if err:
                return err
            allowed_keys = {"op", "sheet", "index", "series"}
            unknown_keys = set(raw_op) - allowed_keys
            if unknown_keys:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 含未知字段: {sorted(unknown_keys)}",
                    operation=op_index,
                )
            chart_type_name = _excel_chart_type_name(chart)
            if chart_type_name not in {"column", "bar", "line", "area"}:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 {chart_type_name} 图表不支持设置次坐标轴",
                    operation=op_index,
                )
            subcharts = list(getattr(chart, "_charts", None) or [chart])
            if chart not in subcharts:
                subcharts = [chart] + subcharts
            other_subcharts = [subchart for subchart in subcharts if subchart is not chart]
            is_combo_chart = any(type(subchart) is not type(chart) for subchart in other_subcharts)
            raw_series_list = raw_op.get("series")
            selected_indices: list[int] = []
            if raw_series_list is not None:
                if not isinstance(raw_series_list, list):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 series 必须是整数数组；留空可清除次坐标轴",
                        operation=op_index,
                    )
                for raw_series_index in raw_series_list:
                    if isinstance(raw_series_index, bool) or not isinstance(raw_series_index, int):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 series 数组元素必须是整数",
                            operation=op_index,
                        )
                    if raw_series_index in selected_indices:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 series 不能包含重复序号",
                            operation=op_index,
                        )
                    selected_indices.append(raw_series_index)
                selected_indices.sort()
            # 统一按“主图系列在前、其余子图系列随后”的顺序合并已有系列，支持重复设置或清除
            if is_combo_chart:
                merged_series: list[Any] = list(getattr(chart, "ser", []) or [])
                for subchart in other_subcharts:
                    merged_series.extend(list(getattr(subchart, "ser", []) or []))
            else:
                merged_series = []
                for subchart in subcharts:
                    merged_series.extend(list(getattr(subchart, "ser", []) or []))
                chart.ser = merged_series
                chart._charts = [chart]
            total_series = len(merged_series)
            if selected_indices:
                if total_series < 2:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 至少需要两个数据系列才能设置次坐标轴",
                        operation=op_index,
                    )
                out_of_range = [idx for idx in selected_indices if idx < 0 or idx >= total_series]
                if out_of_range:
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的数据系列序号 {out_of_range[0]} 超出范围（共 {total_series} 个系列）",
                        operation=op_index,
                    )
                if len(selected_indices) >= total_series:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 次坐标轴至少需要保留一个主坐标轴系列",
                        operation=op_index,
                    )
                secondary_template = None
                if is_combo_chart:
                    secondary_template = next(
                        (subchart for subchart in other_subcharts if type(subchart) is not type(chart)),
                        None,
                    )
                if is_combo_chart and secondary_template is not None:
                    secondary_chart = _chart_deepcopy(secondary_template)
                    secondary_chart._charts = [secondary_chart]
                    secondary_chart.ser = [merged_series[idx] for idx in selected_indices]
                    chart.ser = [
                        series
                        for idx, series in enumerate(merged_series)
                        if idx not in selected_indices
                    ]
                    primary_x_axis = chart.x_axis
                    primary_y_axis = chart.y_axis
                    existing_axis_ids = {
                        int(axis.axId)
                        for candidate_chart in (chart, secondary_template)
                        for axis in (
                            getattr(candidate_chart, "x_axis", None),
                            getattr(candidate_chart, "y_axis", None),
                        )
                        if axis is not None and getattr(axis, "axId", None) is not None
                    }
                    next_axis_id = max(existing_axis_ids or {100000}) + 1
                    while next_axis_id in existing_axis_ids:
                        next_axis_id += 1
                    secondary_x_id = next_axis_id
                    secondary_y_id = next_axis_id + 1
                    preserved_secondary_title = getattr(
                        getattr(secondary_template, "y_axis", None), "title", None
                    )
                    secondary_chart.x_axis = _chart_deepcopy(primary_x_axis)
                    secondary_chart.y_axis = _chart_deepcopy(primary_y_axis)
                    secondary_chart.x_axis.axId = secondary_x_id
                    secondary_chart.y_axis.axId = secondary_y_id
                    secondary_chart.x_axis.crossAx = secondary_y_id
                    secondary_chart.y_axis.crossAx = secondary_x_id
                    secondary_chart.x_axis.delete = True
                    secondary_chart.y_axis.axPos = "r"
                    secondary_chart.y_axis.majorGridlines = None
                    secondary_chart.y_axis.title = (
                        _chart_deepcopy(preserved_secondary_title)
                        if preserved_secondary_title is not None
                        else None
                    )
                    chart._charts = [chart, secondary_chart]
                else:
                    secondary_chart = _chart_deepcopy(chart)
                    secondary_chart._charts = [secondary_chart]
                    secondary_chart.ser = [merged_series[idx] for idx in selected_indices]
                    chart.ser = [
                        series
                        for idx, series in enumerate(merged_series)
                        if idx not in selected_indices
                    ]
                    primary_x_axis = chart.x_axis
                    primary_y_axis = chart.y_axis
                    secondary_chart.x_axis = _chart_deepcopy(primary_x_axis)
                    secondary_chart.y_axis = _chart_deepcopy(primary_y_axis)
                    existing_axis_ids = {
                        int(axis.axId)
                        for axis in (primary_x_axis, primary_y_axis)
                        if getattr(axis, "axId", None) is not None
                    }
                    next_axis_id = max(existing_axis_ids or {100000}) + 1
                    while next_axis_id in existing_axis_ids:
                        next_axis_id += 1
                    secondary_x_id = next_axis_id
                    secondary_y_id = next_axis_id + 1
                    secondary_chart.x_axis.axId = secondary_x_id
                    secondary_chart.y_axis.axId = secondary_y_id
                    secondary_chart.x_axis.crossAx = secondary_y_id
                    secondary_chart.y_axis.crossAx = secondary_x_id
                    secondary_chart.x_axis.delete = True
                    secondary_chart.y_axis.axPos = "r"
                    secondary_chart.y_axis.majorGridlines = None
                    secondary_chart.y_axis.title = None
                    chart._charts = [chart, secondary_chart]
            else:
                chart.ser = merged_series
                chart._charts = [chart]
            chart_secondary_axis_updated += 1
        elif op == "set_chart_number_format":
            ws, chart, chart_index, err = resolve_sheet_chart(raw_op, op_index)
            if err:
                return err
            allowed_keys = {"op", "sheet", "index", "axis_format", "data_labels_format"}
            unknown_keys = set(raw_op) - allowed_keys
            if unknown_keys:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 含未知字段: {sorted(unknown_keys)}",
                    operation=op_index,
                )
            if not any(key in raw_op for key in ("axis_format", "data_labels_format")):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 至少提供 axis_format、data_labels_format 之一",
                    operation=op_index,
                )
            axis_format: str | None = None
            labels_format: str | None = None
            if "axis_format" in raw_op:
                if type(chart).__name__ in {"PieChart", "PieChart3D", "DoughnutChart"}:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 饼图没有数值轴格式",
                        operation=op_index,
                    )
                axis = getattr(chart, "y_axis", None)
                if axis is None:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 该图表没有数值轴",
                        operation=op_index,
                    )
                axis_format, err = _parse_chart_number_format(
                    raw_op.get("axis_format"), "axis_format", op_index, tool
                )
                if err:
                    return err
            if "data_labels_format" in raw_op:
                labels = getattr(chart, "dLbls", None)
                if labels is None:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 尚未启用数据标签，请先用 set_chart_data_labels 启用",
                        operation=op_index,
                    )
                labels_format, err = _parse_chart_number_format(
                    raw_op.get("data_labels_format"), "data_labels_format", op_index, tool
                )
                if err:
                    return err
            if "axis_format" in raw_op:
                chart.y_axis.numFmt = axis_format
            if "data_labels_format" in raw_op:
                chart.dLbls.numFmt = labels_format
        elif op == "add_image":
            from openpyxl.drawing.image import Image as XLImage
            from PIL import Image

            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            raw_image = _as_text(raw_op.get("image_path") or raw_op.get("path")).strip()
            if not raw_image:
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 缺少 image_path", operation=op_index)
            image_abs, err = _resolve_read_path(
                {"path": raw_image, "__tool_name": tool},
                "path",
                frozenset({".png", ".jpg", ".jpeg"}),
                tool,
            )
            if err:
                return err
            try:
                with Image.open(str(image_abs)) as img:
                    pixel_w, pixel_h = img.size
            except Exception as exc:  # noqa: BLE001
                return _error(tool, "READ_FAILED", f"图片无法读取: {exc}", operation=op_index)
            if pixel_w <= 0 or pixel_h <= 0:
                return _error(tool, "READ_FAILED", "图片尺寸无效", operation=op_index)
            anchor_text = _as_text(raw_op.get("anchor", "E2")).strip() or "E2"
            anchor_row, anchor_col, err = parse_cell(anchor_text, op_index)
            if err:
                return err
            if anchor_row is None or anchor_col is None:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 anchor 必须是单元格地址", operation=op_index
                )

            def parse_image_dimension(key: str) -> tuple[int | None, dict[str, Any] | None]:
                if key not in raw_op or raw_op.get(key) is None:
                    return None, None
                raw_value = raw_op.get(key)
                if isinstance(raw_value, bool):
                    return None, _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是整数", operation=op_index
                    )
                try:
                    number = float(raw_value)
                except (TypeError, ValueError, OverflowError):
                    return None, _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是整数", operation=op_index
                    )
                if number != number or number in (float("inf"), float("-inf")) or number != int(number):
                    return None, _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是整数", operation=op_index
                    )
                dimension = int(number)
                if dimension < 16 or dimension > 2000:
                    return None, _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的 {key} 需在 16-2000 像素之间",
                        operation=op_index,
                    )
                return dimension, None

            requested_w, err = parse_image_dimension("width")
            if err:
                return err
            requested_h, err = parse_image_dimension("height")
            if err:
                return err
            if requested_w is None and requested_h is None:
                scale = min(1.0, 640.0 / pixel_w, 480.0 / pixel_h)
                width_px = max(1, int(round(pixel_w * scale)))
                height_px = max(1, int(round(width_px * pixel_h / pixel_w)))
            elif requested_w is not None and requested_h is None:
                width_px = requested_w
                height_px = max(1, int(round(width_px * pixel_h / pixel_w)))
            elif requested_h is not None and requested_w is None:
                height_px = requested_h
                width_px = max(1, int(round(height_px * pixel_w / pixel_h)))
            else:
                width_px = int(requested_w or 1)
                height_px = int(requested_h or 1)
            if width_px > 2000 or height_px > 2000:
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"operations[{op_index}] 按比例换算后的图片尺寸超出 2000 像素，请同时指定 width 与 height",
                    operation=op_index,
                )
            picture = XLImage(str(image_abs))
            picture.width = width_px
            picture.height = height_px
            ws.add_image(picture, f"{get_column_letter(anchor_col)}{anchor_row}")
            images_added += 1
        elif op == "delete_image":
            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            raw_index = raw_op.get("index")
            if raw_index is None:
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 index", operation=op_index)
            if isinstance(raw_index, bool):
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的 index 必须是整数", operation=op_index)
            try:
                image_index = int(raw_index)
            except (TypeError, ValueError):
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的 index 必须是整数", operation=op_index)
            image_count = len(ws._images)
            if image_index < 0 or image_index >= image_count:
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"图片索引 {image_index} 超出范围（当前工作表共 {image_count} 张图片，索引从 0 开始）",
                    operation=op_index,
                )
            ws._images.pop(image_index)
        elif op == "find_replace":
            raw_find = raw_op.get("find")
            if not isinstance(raw_find, str) or not raw_find:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 find 必须是非空文本", operation=op_index
                )
            if len(raw_find) > 1000:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 find 不能超过 1000 字", operation=op_index
                )
            replacement = raw_op.get("replace", "")
            if replacement is None:
                replacement = ""
            if not isinstance(replacement, str):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 replace 必须是文本", operation=op_index
                )
            match_case = raw_op.get("match_case", False)
            whole_cell = raw_op.get("whole_cell", False)
            if not isinstance(match_case, bool) or not isinstance(whole_cell, bool):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 match_case 与 whole_cell 必须是布尔值",
                    operation=op_index,
                )
            has_sheet = raw_op.get("sheet") is not None and bool(_as_text(raw_op.get("sheet")).strip())
            has_range = raw_op.get("range") is not None and bool(_as_text(raw_op.get("range")).strip())
            if has_range and not has_sheet:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 指定 range 时必须同时指定 sheet",
                    operation=op_index,
                )
            if has_sheet:
                ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
                if err:
                    return err
                target_sheets = [ws]
            else:
                target_sheets = list(wb.worksheets)
            fixed_range: tuple[int, int, int, int] | None = None
            if has_range:
                fr1, fc1, fr2, fc2, range_err = parse_range(raw_op.get("range"), op_index)
                if range_err:
                    return range_err
                if fr1 is None or fc1 is None or fr2 is None or fc2 is None:
                    return _error(tool, "INVALID_RANGE", f"operations[{op_index}] 的 range 无效", operation=op_index)
                fixed_range = (fr1, fc1, fr2, fc2)
            escaped_find = re.escape(raw_find)
            pattern = re.compile(escaped_find, 0 if match_case else re.IGNORECASE)
            for ws in target_sheets:
                if fixed_range is not None:
                    r1, c1, r2, c2 = fixed_range
                else:
                    r1, c1, r2, c2 = 1, 1, ws.max_row, ws.max_column
                if (r2 - r1 + 1) * (c2 - c1 + 1) > max_range_cells:
                    return _error(
                        tool,
                        "INVALID_RANGE",
                        f"operations[{op_index}] 的查找范围超过 {max_range_cells} 个单元格，请缩小 range",
                        operation=op_index,
                    )
                for row in ws.iter_rows(min_row=r1, max_row=r2, min_col=c1, max_col=c2):
                    for cell in row:
                        if isinstance(cell, MergedCell) or not isinstance(cell.value, str):
                            continue
                        text = cell.value
                        if whole_cell:
                            same = text == raw_find if match_case else text.lower() == raw_find.lower()
                            if not same:
                                continue
                            cell.value = replacement
                        else:
                            if not pattern.search(text):
                                continue
                            cell.value = pattern.sub(lambda _m: replacement, text)
                        replaced_total += 1
                        cells_changed += 1
        elif op == "set_data_validation":
            from openpyxl.worksheet.datavalidation import DataValidation

            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            r1, c1, r2, c2, err = parse_range(raw_op.get("range"), op_index)
            if err:
                return err
            if (r2 - r1 + 1) * (c2 - c1 + 1) > max_range_cells:
                return _error(
                    tool,
                    "INVALID_RANGE",
                    f"operations[{op_index}] 的区域超过 {max_range_cells} 个单元格",
                    operation=op_index,
                )
            dv_type_raw = _as_text(raw_op.get("type")).strip().lower()
            dv_type_map = {
                "list": "list",
                "whole": "whole",
                "decimal": "decimal",
                "textlength": "textLength",
                "date": "date",
                "time": "time",
                "custom": "custom",
            }
            if dv_type_raw not in dv_type_map:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 type 仅支持 list/whole/decimal/textLength/date/time/custom",
                    operation=op_index,
                )
            dv_type = dv_type_map[dv_type_raw]
            formula1: str | None = None
            if dv_type == "list":
                source = raw_op.get("source")
                if source is None:
                    source = raw_op.get("formula1")
                if isinstance(source, (list, tuple)):
                    options = [_as_text(item).strip() for item in source]
                    if not options or any(not item or "," in item or '"' in item for item in options):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 source 选项不能为空、含逗号或双引号",
                            operation=op_index,
                        )
                    if len(options) > 200:
                        return _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的下拉选项最多 200 项", operation=op_index
                        )
                    formula1 = '"' + ",".join(options) + '"'
                elif isinstance(source, str) and source.strip():
                    text = source.strip()
                    unquoted = text[1:] if text.startswith("=") else text
                    is_ref = (
                        re.fullmatch(r"(?:[^!']+!)?\$?[A-Za-z]{1,3}\$?\d+(?::\$?[A-Za-z]{1,3}\$?\d+)?", unquoted)
                        is not None
                    )
                    if is_ref:
                        formula1 = unquoted
                    elif len(text) >= 2 and text.startswith('"') and text.endswith('"'):
                        formula1 = text
                    else:
                        if len(text) > 255:
                            return _error(
                                tool, "INVALID_INPUT", f"operations[{op_index}] 的下拉选项文本不能超过 255 字", operation=op_index
                            )
                        formula1 = '"' + text.replace('"', '""') + '"'
                else:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 list 必须提供 source 或 formula1", operation=op_index
                    )
            else:
                raw_f1 = raw_op.get("formula1")
                if raw_f1 is None or isinstance(raw_f1, bool) or not _as_text(raw_f1).strip():
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 缺少 formula1", operation=op_index
                    )
                formula1 = _as_text(raw_f1).strip()
                if formula1.startswith("="):
                    formula1 = formula1[1:].strip()
            operator_raw = _as_text(raw_op.get("operator")).strip() or "between"
            valid_operators = {
                "between",
                "notBetween",
                "equal",
                "notEqual",
                "greaterThan",
                "lessThan",
                "greaterThanOrEqual",
                "lessThanOrEqual",
            }
            if operator_raw not in valid_operators:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 operator 不支持: {operator_raw}",
                    operation=op_index,
                )
            formula2: str | None = None
            needs_formula2 = operator_raw in {"between", "notBetween"}
            if dv_type not in {"list", "custom"} and needs_formula2:
                raw_f2 = raw_op.get("formula2")
                if raw_f2 is None or isinstance(raw_f2, bool) or not _as_text(raw_f2).strip():
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 operator 需要 formula2", operation=op_index
                    )
                formula2 = _as_text(raw_f2).strip()
                if formula2.startswith("="):
                    formula2 = formula2[1:].strip()
            allow_blank = raw_op.get("allow_blank", True)
            show_dropdown = raw_op.get("show_dropdown", True)
            if not isinstance(allow_blank, bool) or not isinstance(show_dropdown, bool):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 allow_blank 与 show_dropdown 必须是布尔值",
                    operation=op_index,
                )
            prompt_title = _as_text(raw_op.get("prompt_title")).strip()[:32]
            prompt = _as_text(raw_op.get("prompt")).strip()[:255]
            error_title = _as_text(raw_op.get("error_title")).strip()[:32]
            error = _as_text(raw_op.get("error")).strip()[:255]
            dv_kwargs: dict[str, Any] = {
                "type": dv_type,
                "formula1": formula1,
                "allow_blank": allow_blank,
                "showDropDown": (not show_dropdown) if dv_type == "list" else False,
                "showInputMessage": bool(prompt_title or prompt),
                "promptTitle": prompt_title or None,
                "prompt": prompt or None,
                "showErrorMessage": bool(error_title or error),
                "errorTitle": error_title or None,
                "error": error or None,
                "errorStyle": "stop",
            }
            if dv_type not in {"list", "custom"}:
                dv_kwargs["operator"] = operator_raw
                if formula2 is not None:
                    dv_kwargs["formula2"] = formula2
            try:
                dv = DataValidation(**dv_kwargs)
            except Exception as exc:  # noqa: BLE001
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 数据验证参数无效: {exc}", operation=op_index
                )
            target = f"{get_column_letter(c1)}{r1}:{get_column_letter(c2)}{r2}"
            dv.add(target)
            ws.add_data_validation(dv)
        elif op == "set_conditional_format":
            from openpyxl.formatting.rule import CellIsRule, ColorScaleRule, DataBarRule, FormulaRule

            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            r1, c1, r2, c2, err = parse_range(raw_op.get("range"), op_index)
            if err:
                return err
            if (r2 - r1 + 1) * (c2 - c1 + 1) > max_range_cells:
                return _error(
                    tool,
                    "INVALID_RANGE",
                    f"operations[{op_index}] 的区域超过 {max_range_cells} 个单元格",
                    operation=op_index,
                )
            rule_kind = _as_text(raw_op.get("rule")).strip().lower()
            if rule_kind not in {"cellis", "formula", "textcontains", "duplicate", "unique", "colorscale", "databar"}:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 rule 仅支持 cellIs/formula/textContains/duplicate/unique/colorScale/dataBar",
                    operation=op_index,
                )
            target = f"{get_column_letter(c1)}{r1}:{get_column_letter(c2)}{r2}"
            if rule_kind == "colorscale":
                low_color, err = parse_hex_color(raw_op.get("low_color", "F8696B"), "low_color", op_index)
                if err:
                    return err
                mid_color, err = parse_hex_color(raw_op.get("mid_color", "FFEB84"), "mid_color", op_index)
                if err:
                    return err
                high_color, err = parse_hex_color(raw_op.get("high_color", "63BE7B"), "high_color", op_index)
                if err:
                    return err
                color_rule = ColorScaleRule(
                    start_type="min",
                    start_color=f"FF{low_color}",
                    mid_type="percentile",
                    mid_value=50,
                    mid_color=f"FF{mid_color}",
                    end_type="max",
                    end_color=f"FF{high_color}",
                )
                ws.conditional_formatting.add(target, color_rule)
            elif rule_kind == "databar":
                bar_color, err = parse_hex_color(raw_op.get("color", "638EC6"), "color", op_index)
                if err:
                    return err
                bar_rule = DataBarRule(
                    start_type="min", end_type="max", color=f"FF{bar_color}", showValue=True
                )
                ws.conditional_formatting.add(target, bar_rule)
            else:
                fill_color, err = parse_hex_color(raw_op.get("fill"), "fill", op_index) if "fill" in raw_op else (None, None)
                if err:
                    return err
                font_color, err = (
                    parse_hex_color(raw_op.get("font_color"), "font_color", op_index)
                    if "font_color" in raw_op
                    else (None, None)
                )
                if err:
                    return err
                bold = raw_op.get("bold")
                if bold is not None and not isinstance(bold, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 bold 必须是布尔值", operation=op_index
                    )
                stop_if_true = raw_op.get("stop_if_true", False)
                if not isinstance(stop_if_true, bool):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 stop_if_true 必须是布尔值",
                        operation=op_index,
                    )
                if fill_color is None and font_color is None and bold is None:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 至少提供 fill、font_color 或 bold 之一",
                        operation=op_index,
                    )
                rule_fill = (
                    PatternFill(fill_type="solid", start_color=f"FF{fill_color}", end_color=f"FF{fill_color}")
                    if fill_color
                    else None
                )
                rule_font = (
                    Font(
                        name=HARMONY_EXCEL_FONT_NAME,
                        color=f"FF{font_color}" if font_color else None,
                        bold=bold if bold is not None else None,
                    )
                    if (font_color or bold is not None)
                    else None
                )
                top_left = f"{get_column_letter(c1)}{r1}"
                if rule_kind == "cellis":
                    cond_operator = _as_text(raw_op.get("operator")).strip() or "greaterThan"
                    if cond_operator not in {
                        "between",
                        "notBetween",
                        "equal",
                        "notEqual",
                        "greaterThan",
                        "lessThan",
                        "greaterThanOrEqual",
                        "lessThanOrEqual",
                    }:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 operator 不支持: {cond_operator}",
                            operation=op_index,
                        )
                    raw_v1 = raw_op.get("value1")
                    if raw_v1 is None or isinstance(raw_v1, (bool, dict, list, tuple, set)):
                        return _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 缺少 value1", operation=op_index
                        )
                    v1 = _as_text(raw_v1).strip()
                    if v1.startswith("="):
                        v1 = v1[1:].strip()
                    if not v1:
                        return _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 缺少 value1", operation=op_index
                        )
                    formulas = [v1]
                    if cond_operator in {"between", "notBetween"}:
                        raw_v2 = raw_op.get("value2")
                        if raw_v2 is None or isinstance(raw_v2, (bool, dict, list, tuple, set)):
                            return _error(
                                tool,
                                "INVALID_INPUT",
                                f"operations[{op_index}] 的 operator 需要 value2",
                                operation=op_index,
                            )
                        v2 = _as_text(raw_v2).strip()
                        if v2.startswith("="):
                            v2 = v2[1:].strip()
                        if not v2:
                            return _error(
                                tool,
                                "INVALID_INPUT",
                                f"operations[{op_index}] 的 operator 需要 value2",
                                operation=op_index,
                            )
                        formulas.append(v2)
                    cond_rule = CellIsRule(
                        operator=cond_operator,
                        formula=formulas,
                        fill=rule_fill,
                        font=rule_font,
                        stopIfTrue=stop_if_true,
                    )
                else:
                    if rule_kind == "formula":
                        expr = _as_text(raw_op.get("formula")).strip()
                        if expr.startswith("="):
                            expr = expr[1:].strip()
                        if not expr or len(expr) > 1000:
                            return _error(
                                tool,
                                "INVALID_INPUT",
                                f"operations[{op_index}] 的 formula 需为 1-1000 字公式",
                                operation=op_index,
                            )
                    elif rule_kind == "textcontains":
                        needle = _as_text(raw_op.get("text")).strip()
                        if not needle:
                            return _error(
                                tool, "INVALID_INPUT", f"operations[{op_index}] 缺少 text", operation=op_index
                            )
                        escaped = needle.replace('"', '""')
                        expr = f'NOT(ISERROR(SEARCH("{escaped}",{top_left})))'
                    else:
                        abs_range = f"${get_column_letter(c1)}${r1}:${get_column_letter(c2)}${r2}"
                        expr = f"COUNTIF({abs_range},{top_left}){'>1' if rule_kind == 'duplicate' else '=1'}"
                    cond_rule = FormulaRule(
                        formula=[expr], fill=rule_fill, font=rule_font, stopIfTrue=stop_if_true
                    )
                ws.conditional_formatting.add(target, cond_rule)
        elif op == "set_print_setup":
            from openpyxl.worksheet.page import PageMargins
            from openpyxl.worksheet.properties import PageSetupProperties

            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            recognized = {
                "orientation",
                "paper",
                "fit_to_width",
                "fit_to_height",
                "scale",
                "print_area",
                "print_title_rows",
                "print_title_cols",
                "margins",
                "center_horizontally",
                "center_vertically",
                "gridlines",
                "header_text",
                "footer_text",
                "header_align",
                "footer_align",
            }
            if not any(key in raw_op for key in recognized):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 set_print_setup 至少提供一项打印设置",
                    operation=op_index,
                )
            orientation_value: str | None = None
            if raw_op.get("orientation") is not None:
                orientation_value = _as_text(raw_op.get("orientation")).strip().lower()
                if orientation_value not in {"portrait", "landscape"}:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 orientation 仅支持 portrait/landscape",
                        operation=op_index,
                    )
            paper_map = {
                "a4": 9,
                "a3": 8,
                "a5": 11,
                "letter": 1,
                "legal": 5,
                "b5": 13,
            }
            paper_value: int | None = None
            if raw_op.get("paper") is not None:
                paper_key = _as_text(raw_op.get("paper")).strip().lower()
                if paper_key not in paper_map:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 paper 仅支持 A4/A3/A5/B5/Letter/Legal",
                        operation=op_index,
                    )
                paper_value = paper_map[paper_key]

            def parse_bounded_int(key: str, low: int, high: int) -> tuple[int | None, dict[str, Any] | None]:
                if key not in raw_op or raw_op.get(key) is None:
                    return None, None
                raw_value = raw_op.get(key)
                if isinstance(raw_value, bool):
                    return None, _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是整数", operation=op_index
                    )
                try:
                    number = float(raw_value)
                    value = int(number)
                except (TypeError, ValueError, OverflowError):
                    return None, _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是整数", operation=op_index
                    )
                if number != number or value != number:
                    return None, _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是整数", operation=op_index
                    )
                if value < low or value > high:
                    return None, _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的 {key} 需在 {low}-{high} 之间",
                        operation=op_index,
                    )
                return value, None

            fit_width, err = parse_bounded_int("fit_to_width", 1, 100)
            if err:
                return err
            fit_height, err = parse_bounded_int("fit_to_height", 0, 100)
            if err:
                return err
            scale, err = parse_bounded_int("scale", 10, 400)
            if err:
                return err
            if scale is not None and (fit_width is not None or fit_height is not None):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 scale 不能与 fit_to_width/fit_to_height 同时使用",
                    operation=op_index,
                )
            print_area_value: str | None = None
            clear_print_area = False
            if "print_area" in raw_op:
                raw_area = raw_op.get("print_area")
                if raw_area is None or not _as_text(raw_area).strip():
                    clear_print_area = True
                else:
                    pr1, pc1, pr2, pc2, err = parse_range(raw_area, op_index)
                    if err:
                        return err
                    if pr1 is None or pc1 is None or pr2 is None or pc2 is None:
                        return _error(
                            tool, "INVALID_RANGE", f"operations[{op_index}] 的 print_area 无效", operation=op_index
                        )
                    print_area_value = f"{get_column_letter(pc1)}{pr1}:{get_column_letter(pc2)}{pr2}"
            title_rows: str | None = None
            clear_title_rows = False
            if "print_title_rows" in raw_op:
                raw_title_rows = raw_op.get("print_title_rows")
                if raw_title_rows is None or not _as_text(raw_title_rows).strip():
                    clear_title_rows = True
                else:
                    title_rows_text = _as_text(raw_title_rows).strip()
                    rows_match = re.fullmatch(r"([1-9][0-9]*):([1-9][0-9]*)", title_rows_text)
                    if not rows_match:
                        return _error(
                            tool,
                            "INVALID_RANGE",
                            f"operations[{op_index}] 的 print_title_rows 必须形如 1:3",
                            operation=op_index,
                        )
                    r_start, r_end = int(rows_match.group(1)), int(rows_match.group(2))
                    if r_start > r_end or r_end > max_row_excel:
                        return _error(
                            tool,
                            "INVALID_RANGE",
                            f"operations[{op_index}] 的 print_title_rows 范围无效或超出 Excel 范围",
                            operation=op_index,
                        )
                    title_rows = f"{r_start}:{r_end}"
            title_cols: str | None = None
            clear_title_cols = False
            if "print_title_cols" in raw_op:
                raw_title_cols = raw_op.get("print_title_cols")
                if raw_title_cols is None or not _as_text(raw_title_cols).strip():
                    clear_title_cols = True
                else:
                    title_cols_text = _as_text(raw_title_cols).strip()
                    cols_match = re.fullmatch(r"([A-Za-z]{1,3}):([A-Za-z]{1,3})", title_cols_text)
                    if not cols_match:
                        return _error(
                            tool,
                            "INVALID_RANGE",
                            f"operations[{op_index}] 的 print_title_cols 必须形如 A:C",
                            operation=op_index,
                        )
                    c_start = column_index_from_string(cols_match.group(1).upper())
                    c_end = column_index_from_string(cols_match.group(2).upper())
                    if c_start > c_end or c_end > max_col_excel:
                        return _error(
                            tool,
                            "INVALID_RANGE",
                            f"operations[{op_index}] 的 print_title_cols 范围无效或超出 Excel 范围",
                            operation=op_index,
                        )
                    title_cols = f"{get_column_letter(c_start)}:{get_column_letter(c_end)}"
            parsed_margins: dict[str, float] = {}
            if "margins" in raw_op and raw_op.get("margins") is not None:
                raw_margins = raw_op.get("margins")
                if not isinstance(raw_margins, dict):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 margins 必须是对象", operation=op_index
                    )
                allowed_margins = {"left", "right", "top", "bottom", "header", "footer"}
                unknown_margins = set(raw_margins) - allowed_margins
                if unknown_margins:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 margins 含未知字段: {sorted(unknown_margins)}",
                        operation=op_index,
                    )
                for side in allowed_margins:
                    if side not in raw_margins or raw_margins[side] is None:
                        continue
                    raw_margin = raw_margins[side]
                    if isinstance(raw_margin, bool):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 margin {side} 必须是数字",
                            operation=op_index,
                        )
                    try:
                        margin_value = float(raw_margin)
                    except (TypeError, ValueError):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 margin {side} 必须是数字",
                            operation=op_index,
                        )
                    if margin_value != margin_value or margin_value < 0 or margin_value > 10:
                        return _error(
                            tool,
                            "INDEX_OUT_OF_RANGE",
                            f"operations[{op_index}] 的 margin {side} 需在 0-10 英寸之间",
                            operation=op_index,
                        )
                    parsed_margins[side] = margin_value
            bool_values: dict[str, bool] = {}
            for key in ("center_horizontally", "center_vertically", "gridlines"):
                if key in raw_op and raw_op.get(key) is not None:
                    if not isinstance(raw_op.get(key), bool):
                        return _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是布尔值", operation=op_index
                        )
                    bool_values[key] = raw_op.get(key)
            align_map = {"left": "left", "center": "center", "right": "right"}
            header_align = "center"
            if raw_op.get("header_align") is not None:
                header_align = _as_text(raw_op.get("header_align")).strip().lower()
                if header_align not in align_map:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 header_align 仅支持 left/center/right",
                        operation=op_index,
                    )
            footer_align = "center"
            if raw_op.get("footer_align") is not None:
                footer_align = _as_text(raw_op.get("footer_align")).strip().lower()
                if footer_align not in align_map:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 footer_align 仅支持 left/center/right",
                        operation=op_index,
                    )
            header_text: str | None = None
            if "header_text" in raw_op:
                header_text = _as_text(raw_op.get("header_text"))
                if len(header_text) > 200:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 header_text 不能超过 200 字", operation=op_index
                    )
            footer_text: str | None = None
            if "footer_text" in raw_op:
                footer_text = _as_text(raw_op.get("footer_text"))
                if len(footer_text) > 200:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 footer_text 不能超过 200 字", operation=op_index
                    )

            if orientation_value is not None:
                ws.page_setup.orientation = orientation_value
            if paper_value is not None:
                ws.page_setup.paperSize = paper_value
            if scale is not None:
                ws.page_setup.scale = scale
                if ws.sheet_properties.pageSetUpPr is None:
                    ws.sheet_properties.pageSetUpPr = PageSetupProperties(fitToPage=False)
                ws.sheet_properties.pageSetUpPr.fitToPage = False
            if fit_width is not None or fit_height is not None:
                if ws.sheet_properties.pageSetUpPr is None:
                    ws.sheet_properties.pageSetUpPr = PageSetupProperties(fitToPage=True)
                ws.sheet_properties.pageSetUpPr.fitToPage = True
                ws.page_setup.scale = None
                if fit_width is not None:
                    ws.page_setup.fitToWidth = fit_width
                if fit_height is not None:
                    ws.page_setup.fitToHeight = fit_height
            if clear_print_area:
                ws.print_area = None
            elif print_area_value is not None:
                ws.print_area = print_area_value
            if clear_title_rows:
                ws._print_rows = None
            elif title_rows is not None:
                ws.print_title_rows = title_rows
            if clear_title_cols:
                ws._print_cols = None
            elif title_cols is not None:
                ws.print_title_cols = title_cols
            if parsed_margins:
                current = ws.page_margins
                margin_kwargs = {
                    "left": current.left if current.left is not None else 0.75,
                    "right": current.right if current.right is not None else 0.75,
                    "top": current.top if current.top is not None else 1.0,
                    "bottom": current.bottom if current.bottom is not None else 1.0,
                    "header": current.header if current.header is not None else 0.5,
                    "footer": current.footer if current.footer is not None else 0.5,
                }
                margin_kwargs.update(parsed_margins)
                ws.page_margins = PageMargins(**margin_kwargs)
            if "center_horizontally" in bool_values:
                ws.print_options.horizontalCentered = bool_values["center_horizontally"]
            if "center_vertically" in bool_values:
                ws.print_options.verticalCentered = bool_values["center_vertically"]
            if "gridlines" in bool_values:
                ws.print_options.gridLines = bool_values["gridlines"]

            def to_excel_hf_text(text: str) -> str:
                escaped = text.replace("&", "&&")
                return escaped.replace("{page}", "&P").replace("{pages}", "&N")

            def apply_hf(story: Any, text: str, align: str) -> None:
                for part in ("left", "center", "right"):
                    getattr(story, part).text = None
                if text:
                    getattr(story, align).text = to_excel_hf_text(text)

            if "header_text" in raw_op:
                apply_hf(ws.oddHeader, header_text or "", header_align)
            if "footer_text" in raw_op:
                apply_hf(ws.oddFooter, footer_text or "", footer_align)
        elif op == "set_comment":
            from openpyxl.comments import Comment

            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            row, col, err = parse_cell(raw_op.get("cell"), op_index)
            if err:
                return err
            if row is None or col is None:
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 缺少有效 cell", operation=op_index)
            if "text" not in raw_op or raw_op.get("text") is None:
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 缺少 text", operation=op_index)
            comment_text = _as_text(raw_op.get("text"))
            if len(comment_text) > 1000:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的批注不能超过 1000 字", operation=op_index
                )
            author = raw_op.get("author")
            if author is None or not _as_text(author).strip():
                author_text = "智汇AI"
            else:
                author_text = _as_text(author).strip()
                if len(author_text) > 50:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 author 不能超过 50 字", operation=op_index
                    )
            dimension_values: dict[str, int] = {}
            for key in ("width", "height"):
                if key not in raw_op or raw_op.get(key) is None:
                    continue
                raw_dim = raw_op.get(key)
                if isinstance(raw_dim, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是整数", operation=op_index
                    )
                try:
                    dim_number = float(raw_dim)
                    dim_value = int(dim_number)
                except (TypeError, ValueError, OverflowError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是整数", operation=op_index
                    )
                if dim_number != dim_number or dim_value != dim_number or dim_value < 50 or dim_value > 800:
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的 {key} 需在 50-800 像素之间",
                        operation=op_index,
                    )
                dimension_values[key] = dim_value
            cell = ws.cell(row=row, column=col)
            if not comment_text.strip():
                cell.comment = None
            else:
                cell.comment = Comment(
                    comment_text,
                    author_text,
                    width=dimension_values.get("width", 144),
                    height=dimension_values.get("height", 79),
                )
        elif op == "set_sheet_visibility":
            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            state_raw = raw_op.get("state")
            if state_raw is None and raw_op.get("visible") is not None:
                visible_flag = raw_op.get("visible")
                if not isinstance(visible_flag, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 visible 必须是布尔值", operation=op_index
                    )
                target_state = "visible" if visible_flag else "hidden"
            elif state_raw is not None:
                state_key = _as_text(state_raw).strip().lower()
                state_map = {
                    "visible": "visible",
                    "hidden": "hidden",
                    "very_hidden": "veryHidden",
                    "veryhidden": "veryHidden",
                }
                if state_key not in state_map:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 state 仅支持 visible/hidden/very_hidden",
                        operation=op_index,
                    )
                target_state = state_map[state_key]
            else:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 缺少 state 或 visible", operation=op_index
                )
            if target_state != "visible":
                other_visible = [
                    sheet
                    for sheet in wb.worksheets
                    if sheet.title != ws.title and sheet.sheet_state == "visible"
                ]
                if not other_visible:
                    return _error(
                        tool, "INVALID_INPUT", "工作簿至少保留一张可见工作表，不能隐藏最后一张可见表", operation=op_index
                    )
                active_title = wb.active.title if wb.active is not None else ""
                ws.sheet_state = target_state
                if active_title == ws.title:
                    wb.active = wb.sheetnames.index(other_visible[0].title)
            else:
                ws.sheet_state = "visible"
        elif op in {"set_named_range", "delete_named_range"}:
            from openpyxl.workbook.defined_name import DefinedName

            name = _as_text(raw_op.get("name")).strip()
            is_cell_like = re.fullmatch(r"([A-Za-z]{1,3})([1-9][0-9]*)", name)
            if (
                not name
                or len(name) > 255
                or not re.fullmatch(r"[A-Za-z_\u4e00-\u9fff][A-Za-z0-9_.\u4e00-\u9fff]{0,254}", name)
                or name.upper() in {"TRUE", "FALSE"}
                or re.fullmatch(r"[Rr][0-9]+[Cc][0-9]+", name)
                or (
                    is_cell_like
                    and column_index_from_string(is_cell_like.group(1).upper()) <= max_col_excel
                    and 1 <= int(is_cell_like.group(2).lstrip("0") or "1") <= max_row_excel
                )
            ):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的名称无效：需以字母/下划线/汉字开头，仅含字母数字下划线点，且不能与单元格地址重名",
                    operation=op_index,
                )
            if op == "delete_named_range":
                if name not in wb.defined_names:
                    return _error(
                        tool, "INVALID_INPUT", f"命名区域不存在: {name}", operation=op_index
                    )
                wb.defined_names.pop(name)
            else:
                ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
                if err:
                    return err
                r1, c1, r2, c2, err = parse_range(raw_op.get("range"), op_index)
                if err:
                    return err
                if r1 is None or c1 is None or r2 is None or c2 is None:
                    return _error(
                        tool, "INVALID_RANGE", f"operations[{op_index}] 的 range 无效", operation=op_index
                    )
                sheet_ref = "'" + ws.title.replace("'", "''") + "'"
                attr_text = (
                    f"{sheet_ref}!${get_column_letter(c1)}${r1}:${get_column_letter(c2)}${r2}"
                )
                wb.defined_names[name] = DefinedName(name, attr_text=attr_text)
        elif op in {"group_rows", "ungroup_rows", "group_cols", "ungroup_cols"}:
            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            is_rows = "rows" in op
            kind = "rows" if is_rows else "cols"
            if raw_op.get(kind) is None:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 缺少 {kind}", operation=op_index
                )
            indices, err = parse_outline_indices(raw_op.get(kind), kind, op_index)
            if err:
                return err
            if indices is None or not indices:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 {kind} 为空", operation=op_index
                )
            is_group = op.startswith("group_")
            level = 0
            collapsed = False
            if is_group:
                raw_level = raw_op.get("level", 1)
                if isinstance(raw_level, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 level 必须是整数", operation=op_index
                    )
                try:
                    level_float = float(raw_level)
                    level = int(level_float)
                except (TypeError, ValueError, OverflowError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 level 必须是整数", operation=op_index
                    )
                if level_float != level or level < 1 or level > 7:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 level 必须在 1-7 之间",
                        operation=op_index,
                    )
                collapsed = raw_op.get("collapsed", False)
                if not isinstance(collapsed, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 collapsed 必须是布尔值", operation=op_index
                    )
            for lo, hi in contiguous_runs(indices):
                if is_rows:
                    ws.row_dimensions.group(
                        lo, hi, outline_level=level, hidden=collapsed if is_group else False
                    )
                else:
                    ws.column_dimensions.group(
                        get_column_letter(lo),
                        get_column_letter(hi),
                        outline_level=level,
                        hidden=collapsed if is_group else False,
                    )
        elif op == "copy_sheet":
            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            if raw_op.get("new_name") is not None:
                new_name = _as_text(raw_op.get("new_name")).strip()
            else:
                new_name = f"{ws.title} 副本"[:31]
            if not new_name or len(new_name) > 31 or re.search(r"[\[\]:*?/\\]", new_name):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的新工作表名需为 1-31 字且不含 []:*?/\\",
                    operation=op_index,
                )
            if new_name in wb.sheetnames:
                return _error(tool, "SHEET_EXISTS", f"工作表已存在: {new_name}", operation=op_index)
            copied = wb.copy_worksheet(ws)
            copied.title = new_name
        elif op == "move_sheet":
            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            raw_to = raw_op.get("to")
            if isinstance(raw_to, bool):
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的 to 必须是整数", operation=op_index)
            try:
                to_index = int(raw_to)
            except (TypeError, ValueError):
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的 to 必须是整数", operation=op_index)
            sheet_count = len(wb.sheetnames)
            if to_index < 0 or to_index >= sheet_count:
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"工作表目标位置 {to_index} 超出范围（0-{sheet_count - 1}）",
                    operation=op_index,
                )
            current_index = wb.sheetnames.index(ws.title)
            wb.move_sheet(ws, offset=to_index - current_index)
        elif op == "rename_sheet":
            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            new_name = _as_text(raw_op.get("new_name") or raw_op.get("name")).strip()
            if not new_name or len(new_name) > 31 or re.search(r"[\[\]:*?/\\]", new_name):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的新工作表名需为 1-31 字且不含 []:*?/\\",
                    operation=op_index,
                )
            if new_name == ws.title:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 新工作表名与原名称相同", operation=op_index
                )
            if new_name in wb.sheetnames:
                return _error(
                    tool, "SHEET_EXISTS", f"工作表已存在: {new_name}", operation=op_index
                )
            ws.title = new_name
        elif op == "add_sheet":
            name = _as_text(raw_op.get("name")).strip()
            if not name or len(name) > 31 or re.search(r"[\[\]:*?/\\]", name):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的新工作表名需为 1-31 字且不含 []:*?/\\",
                    operation=op_index,
                )
            if name in wb.sheetnames:
                return _error(tool, "SHEET_EXISTS", f"工作表已存在: {name}", operation=op_index)
            wb.create_sheet(title=name)
        elif op == "delete_sheet":
            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            if len(wb.sheetnames) <= 1:
                return _error(tool, "INVALID_INPUT", "工作簿至少保留一张工作表", operation=op_index)
            wb.remove(ws)
        elif op == "create_table":
            from openpyxl.utils import range_boundaries
            from openpyxl.worksheet.table import Table, TableStyleInfo

            ws, err = resolve_sheet(raw_op.get("sheet"), op_index)
            if err:
                return err
            if raw_op.get("range") is None:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 缺少 range", operation=op_index
                )
            r1, c1, r2, c2, err = parse_range(raw_op.get("range"), op_index)
            if err:
                return err
            if r2 - r1 < 1:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的表格至少需要表头行和一行数据",
                    operation=op_index,
                )
            if (r2 - r1 + 1) * (c2 - c1 + 1) > max_range_cells:
                return _error(
                    tool,
                    "INVALID_RANGE",
                    f"operations[{op_index}] 的表格区域超过 {max_range_cells} 个单元格",
                    operation=op_index,
                )
            for merged in ws.merged_cells.ranges:
                if not (
                    merged.max_row < r1 or merged.min_row > r2 or merged.max_col < c1 or merged.min_col > c2
                ):
                    return _error(
                        tool,
                        "INVALID_RANGE",
                        f"operations[{op_index}] 的表格区域不能包含合并单元格",
                        operation=op_index,
                    )
            existing_names: set[str] = set()
            for sheet in wb.worksheets:
                for key in sheet.tables.keys():
                    table = sheet.tables[key]
                    display_name = _as_text(getattr(table, "displayName", key)).strip()
                    existing_names.add(display_name.lower())
                    if sheet is not ws:
                        continue
                    try:
                        tmin_col, tmin_row, tmax_col, tmax_row = range_boundaries(
                            _as_text(table.ref).upper()
                        )
                    except Exception:  # noqa: BLE001
                        continue
                    if not (
                        tmax_row < r1
                        or tmin_row > r2
                        or tmax_col < c1
                        or tmin_col > c2
                    ):
                        return _error(
                            tool,
                            "TABLE_EXISTS",
                            f"operations[{op_index}] 的表格区域与已有表格 {display_name} 重叠",
                            operation=op_index,
                        )
            raw_name = raw_op.get("name")
            if raw_name is None or not _as_text(raw_name).strip():
                suffix_index = 1
                while f"Table{suffix_index}".lower() in existing_names:
                    suffix_index += 1
                table_name = f"Table{suffix_index}"
            else:
                table_name = _as_text(raw_name).strip()
                if (
                    len(table_name) > 64
                    or not re.fullmatch(r"[A-Za-z_][A-Za-z0-9_.]*", table_name)
                    or re.fullmatch(r"[A-Za-z]{1,3}[0-9]+", table_name)
                ):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的表格名称需以字母或下划线开头，仅含字母/数字/下划线/点，且不能与单元格地址相同",
                        operation=op_index,
                    )
                if table_name.lower() in existing_names:
                    return _error(
                        tool, "TABLE_EXISTS", f"表格名称已存在: {table_name}", operation=op_index
                    )
            seen_headers: set[str] = set()
            for column in range(c1, c2 + 1):
                header_value = ws.cell(row=r1, column=column).value
                if (
                    header_value is None
                    or (isinstance(header_value, str) and not header_value.strip())
                    or isinstance(header_value, (dict, list, tuple, set))
                ):
                    return _error(
                        tool,
                        "INVALID_RANGE",
                        f"operations[{op_index}] 的表格首行表头不能为空或非标量",
                        operation=op_index,
                    )
                header_key = str(header_value).strip().lower()
                if header_key in seen_headers:
                    return _error(
                        tool,
                        "INVALID_RANGE",
                        f"operations[{op_index}] 的表格表头不能重复: {str(header_value).strip()}",
                        operation=op_index,
                    )
                seen_headers.add(header_key)
            raw_style = raw_op.get("style")
            if raw_style is None:
                style_name = "TableStyleMedium9"
            else:
                style_name, err = parse_table_style_name(raw_style, op_index, allow_none=True)
                if err:
                    return err
            show_row_stripes, err = parse_table_bool(raw_op, "show_row_stripes", op_index, True)
            if err:
                return err
            show_column_stripes, err = parse_table_bool(raw_op, "show_column_stripes", op_index, False)
            if err:
                return err
            show_first_column, err = parse_table_bool(raw_op, "show_first_column", op_index, False)
            if err:
                return err
            show_last_column, err = parse_table_bool(raw_op, "show_last_column", op_index, False)
            if err:
                return err
            ref_text = f"{get_column_letter(c1)}{r1}:{get_column_letter(c2)}{r2}"
            table = Table(displayName=table_name, ref=ref_text)
            if style_name:
                table.tableStyleInfo = TableStyleInfo(
                    name=style_name,
                    showFirstColumn=show_first_column,
                    showLastColumn=show_last_column,
                    showRowStripes=show_row_stripes,
                    showColumnStripes=show_column_stripes,
                )
            else:
                table.tableStyleInfo = None
            ws.add_table(table)
        elif op == "delete_table":
            table, ws, err = resolve_excel_table(raw_op, op_index)
            if err:
                return err
            ws.tables.pop(table.displayName, None)
        elif op == "set_table_style":
            from openpyxl.worksheet.table import TableStyleInfo

            table, ws, err = resolve_excel_table(raw_op, op_index)
            if err:
                return err
            style_provided = "style" in raw_op and raw_op.get("style") is not None
            style_name: str | None = None
            if style_provided:
                style_name, err = parse_table_style_name(raw_op.get("style"), op_index, allow_none=True)
                if err:
                    return err
            flag_values: dict[str, bool | None] = {}
            for field in (
                "show_row_stripes",
                "show_column_stripes",
                "show_first_column",
                "show_last_column",
            ):
                value, err = parse_table_bool(raw_op, field, op_index, None)
                if err:
                    return err
                flag_values[field] = value
            if not style_provided and all(value is None for value in flag_values.values()):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 至少提供 style 或一个表格样式开关",
                    operation=op_index,
                )
            if style_provided and style_name == "":
                if any(value is not None for value in flag_values.values()):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 清除表格样式时不能同时设置条纹或首尾列开关",
                        operation=op_index,
                    )
                table.tableStyleInfo = None
            else:
                existing_style = table.tableStyleInfo
                resolved_name = (
                    style_name
                    if style_provided and style_name
                    else (_as_text(getattr(existing_style, "name", "")).strip() or "TableStyleMedium9")
                )
                resolved_flags = {
                    "show_row_stripes": flag_values["show_row_stripes"]
                    if flag_values["show_row_stripes"] is not None
                    else bool(getattr(existing_style, "showRowStripes", False)),
                    "show_column_stripes": flag_values["show_column_stripes"]
                    if flag_values["show_column_stripes"] is not None
                    else bool(getattr(existing_style, "showColumnStripes", False)),
                    "show_first_column": flag_values["show_first_column"]
                    if flag_values["show_first_column"] is not None
                    else bool(getattr(existing_style, "showFirstColumn", False)),
                    "show_last_column": flag_values["show_last_column"]
                    if flag_values["show_last_column"] is not None
                    else bool(getattr(existing_style, "showLastColumn", False)),
                }
                table.tableStyleInfo = TableStyleInfo(
                    name=resolved_name,
                    showFirstColumn=resolved_flags["show_first_column"],
                    showLastColumn=resolved_flags["show_last_column"],
                    showRowStripes=resolved_flags["show_row_stripes"],
                    showColumnStripes=resolved_flags["show_column_stripes"],
                )
        elif op == "set_table_totals":
            from openpyxl.utils import get_column_letter, range_boundaries

            table, ws, err = resolve_excel_table(raw_op, op_index)
            if err:
                return err
            allowed_keys = {"op", "name", "sheet", "enabled", "columns", "label", "label_column"}
            unknown_keys = set(raw_op) - allowed_keys
            if unknown_keys:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 含未知字段: {sorted(unknown_keys)}",
                    operation=op_index,
                )
            enabled = raw_op.get("enabled", True)
            if not isinstance(enabled, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 enabled 必须是布尔值", operation=op_index
                )
            try:
                min_col, min_row, max_col, max_row = range_boundaries(_as_text(table.ref).upper())
            except Exception:  # noqa: BLE001
                return _error(
                    tool,
                    "INVALID_RANGE",
                    f"operations[{op_index}] 的表格区域无法解析: {table.ref}",
                    operation=op_index,
                )
            existing_totals = int(getattr(table, "totalsRowCount", 0) or 0) > 0
            if not enabled:
                if existing_totals:
                    for col_index in range(min_col, max_col + 1):
                        ws.cell(row=max_row, column=col_index).value = None
                    new_max_row = max_row - 1
                    table.ref = (
                        f"{get_column_letter(min_col)}{min_row}:"
                        f"{get_column_letter(max_col)}{new_max_row}"
                    )
                    table.totalsRowCount = None
                    table.totalsRowShown = False
                    auto_filter = getattr(table, "autoFilter", None)
                    if auto_filter is not None:
                        auto_filter.ref = (
                            f"{get_column_letter(min_col)}{min_row}:"
                            f"{get_column_letter(max_col)}{new_max_row}"
                        )
                    table_totals_updated += 1
            else:
                raw_columns = raw_op.get("columns")
                if not isinstance(raw_columns, dict) or not raw_columns:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 columns 必须是非空对象（表头名称 -> 汇总函数）",
                        operation=op_index,
                    )
                header_map: dict[str, tuple[int, str]] = {}
                for col_index in range(min_col, max_col + 1):
                    raw_header = ws.cell(row=min_row, column=col_index).value
                    header_text = _as_text(raw_header).strip()
                    if header_text:
                        header_map[header_text.lower()] = (col_index, header_text)
                function_map = {
                    "sum": "109",
                    "average": "101",
                    "avg": "101",
                    "count": "103",
                    "count_numbers": "102",
                    "count_numeric": "102",
                    "max": "104",
                    "min": "105",
                }
                resolved_columns: list[tuple[int, str, str]] = []
                for raw_key, raw_function in raw_columns.items():
                    if not isinstance(raw_key, str) or not raw_key.strip():
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 columns 表头名称必须是非空字符串",
                            operation=op_index,
                        )
                    header_key = raw_key.strip().lower()
                    if header_key not in header_map:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 columns 指定了不存在的表头: {raw_key.strip()}",
                            operation=op_index,
                        )
                    function_key = _as_text(raw_function).strip().lower()
                    if function_key not in function_map:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的汇总函数仅支持 sum/average/count/count_numbers/max/min: {raw_function}",
                            operation=op_index,
                        )
                    target_col, header_text = header_map[header_key]
                    resolved_columns.append((target_col, header_text, function_map[function_key]))
                if not existing_totals:
                    new_totals_row = max_row + 1
                    for key in ws.tables.keys():
                        other_table = ws.tables[key]
                        if other_table is table:
                            continue
                        try:
                            omin_col, omin_row, omax_col, omax_row = range_boundaries(
                                _as_text(other_table.ref).upper()
                            )
                        except Exception:  # noqa: BLE001
                            continue
                        if not (
                            omax_row < new_totals_row
                            or omin_row > new_totals_row
                            or omax_col < min_col
                            or omin_col > max_col
                        ):
                            return _error(
                                tool,
                                "TABLE_EXISTS",
                                f"operations[{op_index}] 的合计行与已有表格 {getattr(other_table, 'displayName', key)} 重叠",
                                operation=op_index,
                            )
                    for merged in ws.merged_cells.ranges:
                        if not (
                            merged.max_row < new_totals_row
                            or merged.min_row > new_totals_row
                            or merged.max_col < min_col
                            or merged.min_col > max_col
                        ):
                            return _error(
                                tool,
                                "INVALID_RANGE",
                                f"operations[{op_index}] 的合计行位置与合并单元格 {merged} 冲突",
                                operation=op_index,
                            )
                    auto_filter = getattr(table, "autoFilter", None)
                    if auto_filter is not None:
                        auto_filter.ref = (
                            f"{get_column_letter(min_col)}{min_row}:"
                            f"{get_column_letter(max_col)}{max_row}"
                        )
                    table.ref = (
                        f"{get_column_letter(min_col)}{min_row}:"
                        f"{get_column_letter(max_col)}{new_totals_row}"
                    )
                    table.totalsRowCount = 1
                    table.totalsRowShown = True
                    totals_row = new_totals_row
                else:
                    totals_row = max_row
                label_text = ""
                if raw_op.get("label") is not None:
                    label_text = _as_text(raw_op.get("label")).strip()
                label_column_key = ""
                if raw_op.get("label_column") is not None:
                    label_column_key = _as_text(raw_op.get("label_column")).strip().lower()
                    if label_column_key not in header_map:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 label_column 指定了不存在的表头: {raw_op.get('label_column')}",
                            operation=op_index,
                        )
                elif label_text:
                    label_column_key = header_map and next(iter(header_map))
                if label_text:
                    if label_column_key:
                        label_col_index, _ = header_map[label_column_key]
                        if any(col_index == label_col_index for col_index, _, _ in resolved_columns):
                            return _error(
                                tool,
                                "INVALID_INPUT",
                                f"operations[{op_index}] 的 label_column 不能同时作为汇总公式列",
                                operation=op_index,
                            )
                        ws.cell(row=totals_row, column=label_col_index).value = label_text
                for col_index, header_text, subtotal_code in resolved_columns:
                    header_ref = header_text.replace("'", "''").replace("]", "']")
                    ws.cell(row=totals_row, column=col_index).value = (
                        f"=SUBTOTAL({subtotal_code},[{header_ref}])"
                    )
                table_totals_updated += 1
        else:
            return _error(tool, "INVALID_INPUT", f"不支持的 Excel 编辑操作: {op or '(空)'}", operation=op_index)
        applied += 1

    def save(tmp: str) -> None:
        wb.save(tmp)

    try:
        _atomic_save(path, save)
    except Exception as exc:  # noqa: BLE001
        return _error(tool, "WRITE_FAILED", f"工作簿保存失败: {exc}")
    return _ok(
        tool,
        file=str(path),
        applied=applied,
        cells_changed=cells_changed,
        removed_rows=removed_total,
        replaced=replaced_total,
        charts_added=charts_added,
        chart_series_added=chart_series_added,
        chart_series_deleted=chart_series_deleted,
        chart_secondary_axis_updated=chart_secondary_axis_updated,
        chart_grouping_updated=chart_grouping_updated,
        pivot_tables_created=pivot_tables_created,
        chart_trendlines_updated=chart_trendlines_updated,
        chart_error_bars_updated=chart_error_bars_updated,
        table_totals_updated=table_totals_updated,
        images_added=images_added,
        sheet_count=len(wb.sheetnames),
        sheet_names=list(wb.sheetnames),
        bytes=path.stat().st_size,
    )


def _markdown_blocks(content: str) -> list[dict[str, Any]]:
    blocks: list[dict[str, Any]] = []
    for line in content.splitlines():
        raw = line.rstrip()
        if not raw.strip():
            continue
        if raw.startswith("### "):
            blocks.append({"type": "heading", "level": 3, "text": raw[4:].strip()})
        elif raw.startswith("## "):
            blocks.append({"type": "heading", "level": 2, "text": raw[3:].strip()})
        elif raw.startswith("# "):
            blocks.append({"type": "heading", "level": 1, "text": raw[2:].strip()})
        elif raw.lstrip().startswith(("- ", "* ")):
            text = raw.lstrip()[2:].strip()
            if blocks and blocks[-1].get("type") == "bullet":
                blocks[-1]["items"].append(text)
            else:
                blocks.append({"type": "bullet", "items": [text]})
        elif re.match(r"^\d+\.\s+", raw.lstrip()):
            text = re.sub(r"^\d+\.\s+", "", raw.lstrip())
            if blocks and blocks[-1].get("type") == "numbered":
                blocks[-1]["items"].append(text)
            else:
                blocks.append({"type": "numbered", "items": [text]})
        else:
            blocks.append({"type": "paragraph", "text": raw.strip()})
    return blocks


def _rpr_fonts(element: Any) -> Any:
    from docx.oxml import OxmlElement

    rpr = element.get_or_add_rPr()
    rfonts = rpr.rFonts
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.append(rfonts)
    return rfonts


def _set_run_font(run: Any, name: str, size: float | None = None, bold: bool | None = None, color: str | None = None) -> None:
    from docx.oxml.ns import qn
    from docx.shared import Pt, RGBColor

    run.font.name = name
    _rpr_fonts(run._element).set(qn("w:eastAsia"), name)
    if size is not None:
        run.font.size = Pt(size)
    if bold is not None:
        run.font.bold = bold
    if color:
        run.font.color.rgb = RGBColor.from_string(color.replace("#", "").upper())


def _set_ppt_run_font(run: Any, name: str = "HarmonyOS Sans SC") -> None:
    """统一 PPT run 的 latin/ea/cs 三套字体槽，避免中文回退到主题字体。"""
    from pptx.oxml.ns import qn

    run.font.name = name
    r_pr = run._r.get_or_add_rPr()
    anchor = r_pr.find(qn("a:latin"))
    for tag in ("a:ea", "a:cs"):
        el = r_pr.find(qn(tag))
        if el is None:
            el = r_pr.makeelement(qn(tag), {})
            if anchor is not None:
                anchor.addnext(el)
            else:
                r_pr.append(el)
        el.set("typeface", name)
        anchor = el


def _apply_ppt_notes_font(slide: Any, name: str = "HarmonyOS Sans SC") -> None:
    """给新建或重写的备注页文字 run 设置项目字体，避免备注区落到主题默认字体。"""
    if not slide.has_notes_slide:
        return
    for paragraph in slide.notes_slide.notes_text_frame.paragraphs:
        for run in paragraph.runs:
            _set_ppt_run_font(run, name)


_HARMONY_XLSX_THEME_BYTES: bytes | None = None


def _patch_drawingml_theme_font(root: Any, name: str) -> None:
    """把 DrawingML 主题的 major/minor 字体槽与 Hans/Hant 脚本字体改成项目字体。"""
    ns_a = "http://schemas.openxmlformats.org/drawingml/2006/main"
    for font in root.xpath(".//a:majorFont | .//a:minorFont", namespaces={"a": ns_a}):
        for slot in ("latin", "ea", "cs"):
            el = font.find(f"{{{ns_a}}}{slot}")
            if el is None:
                el = font.makeelement(f"{{{ns_a}}}{slot}", {})
                first_script = font.find(f"{{{ns_a}}}font")
                if first_script is not None:
                    first_script.addprevious(el)
                else:
                    font.append(el)
            el.set("typeface", name)
            el.attrib.pop("panose", None)
        for script_font in font.findall(f"{{{ns_a}}}font"):
            if script_font.get("script") in {"Hans", "Hant"}:
                script_font.set("typeface", name)
                script_font.attrib.pop("panose", None)


def _harmony_xlsx_theme_bytes(name: str = HARMONY_EXCEL_FONT_NAME) -> bytes:
    """openpyxl 新建工作簿的默认主题（major/minor 仍是 Cambria/Calibri），统一改成项目字体。"""
    global _HARMONY_XLSX_THEME_BYTES
    if _HARMONY_XLSX_THEME_BYTES is not None:
        return _HARMONY_XLSX_THEME_BYTES
    from lxml import etree
    from openpyxl.writer.theme import theme_xml

    root = etree.fromstring(theme_xml.encode("utf-8"))
    _patch_drawingml_theme_font(root, name)
    _HARMONY_XLSX_THEME_BYTES = etree.tostring(root, xml_declaration=True, encoding="UTF-8", standalone=True)
    return _HARMONY_XLSX_THEME_BYTES


def _apply_ooxml_theme_font(package: Any, theme_prefix: str, name: str = "HarmonyOS Sans SC") -> None:
    """把新建 Word/PPT 主题的 major/minor 字体槽统一为项目字体，保证后续新增文字默认 HarmonyOS。"""
    from lxml import etree

    for part in package.iter_parts():
        part_name = str(part.partname)
        if not (part_name.startswith(theme_prefix) and part_name.endswith(".xml")):
            continue
        root = etree.fromstring(part.blob)
        _patch_drawingml_theme_font(root, name)
        part._blob = etree.tostring(root, xml_declaration=True, encoding="UTF-8", standalone=True)


def _apply_word_table_style(table: Any, headers: list[Any], rows: list[list[Any]]) -> None:
    """统一 Word 表格样式：网格边框、表头底纹与字体。"""
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn

    table.style = "Table Grid"
    cols = len(table.columns)
    if headers:
        for col, value in enumerate(headers[:cols]):
            cell = table.cell(0, col)
            cell.text = _as_text(value)
            shading = OxmlElement("w:shd")
            shading.set(qn("w:fill"), "D9E2F3")
            cell._tc.get_or_add_tcPr().append(shading)
            for run in cell.paragraphs[0].runs:
                _set_run_font(run, "HarmonyOS Sans SC", 9.5, True)
    start = 1 if headers else 0
    for r_off, row in enumerate(rows, start=start):
        if not isinstance(row, list):
            continue
        for c_off, value in enumerate(row[:cols]):
            cell = table.cell(r_off, c_off)
            cell.text = _as_text(value)
            for run in cell.paragraphs[0].runs:
                _set_run_font(run, "HarmonyOS Sans SC", 9.5)


def _word_story_text(container: Any) -> str:
    """读取页眉/页脚段落文本，并把 PAGE/NUMPAGES 域还原为 {page}/{pages}。"""
    from docx.oxml.ns import qn

    lines: list[str] = []
    for paragraph in container.paragraphs:
        parts: list[str] = []
        for child in paragraph._p:
            if child.tag == qn("w:r"):
                for text_el in child.findall(qn("w:t")):
                    parts.append(text_el.text or "")
            elif child.tag == qn("w:fldSimple"):
                instr = _as_text(child.get(qn("w:instr"))).strip().upper()
                if instr == "PAGE":
                    parts.append("{page}")
                elif instr == "NUMPAGES":
                    parts.append("{pages}")
                else:
                    for text_el in child.iter(qn("w:t")):
                        parts.append(text_el.text or "")
        lines.append("".join(parts))
    return "\n".join(lines).strip()


def _word_story_image_count(container: Any) -> int:
    from docx.oxml.ns import qn

    try:
        return sum(1 for _ in container._element.iter(qn("w:drawing")))
    except Exception:  # noqa: BLE001
        return 0


def _word_clear_story_images(container: Any) -> int:
    """移除页眉/页脚中的图片运行，保留文字与其他内容。"""
    from docx.oxml.ns import qn

    removed = 0
    for paragraph in list(container.paragraphs):
        for run in list(paragraph.runs):
            run_elm = run._element
            if run_elm.find(".//" + qn("w:drawing")) is None and run_elm.find(
                ".//" + qn("w:pict")
            ) is None:
                continue
            parent = run_elm.getparent()
            if parent is not None:
                parent.remove(run_elm)
                removed += 1
        remaining = [child for child in paragraph._p if child.tag != qn("w:pPr")]
        if not remaining and len(list(container.paragraphs)) > 1:
            parent = paragraph._p.getparent()
            if parent is not None:
                parent.remove(paragraph._p)
    return removed


def _word_story_targets(
    doc: Any, position: str, raw_section: Any, op_index: int, tool: str
) -> tuple[list[Any] | None, dict[str, Any] | None]:
    sections = list(doc.sections)
    if raw_section is not None:
        if isinstance(raw_section, bool) or not isinstance(raw_section, int):
            return None, _error(
                tool,
                "INVALID_INPUT",
                f"operations[{op_index}] 的 section 必须是 1 起的节序号",
                operation=op_index,
            )
        if raw_section < 1 or raw_section > len(sections):
            return None, _error(
                tool,
                "INDEX_OUT_OF_RANGE",
                f"operations[{op_index}] 的 section {raw_section} 超出范围（共 {len(sections)} 节）",
                operation=op_index,
            )
        selected_sections = [sections[raw_section - 1]]
    else:
        selected_sections = sections
    targets: list[Any] = []
    seen_parts: set[str] = set()
    for section in selected_sections:
        story = section.header if position == "header" else section.footer
        try:
            _ = story.paragraphs
            part_key = str(story.part.partname)
        except Exception:  # noqa: BLE001
            continue
        if part_key in seen_parts:
            continue
        seen_parts.add(part_key)
        targets.append(story)
    return targets, None


_WORD_COMMENTS_EXT_RELTYPE = "http://schemas.microsoft.com/office/2011/relationships/commentsExtended"
_WORD_COMMENTS_EXT_CT = "application/vnd.openxmlformats-officedocument.wordprocessingml.commentsExtended+xml"
_WORD_W15_NS = "http://schemas.microsoft.com/office/word/2012/wordml"


def _word_comments_ext_root(doc: Any, create: bool = False) -> tuple[Any | None, Any | None]:
    """取得或创建 Word 批注扩展部件（记录回复关系与已解决状态）。"""
    from docx.opc.packuri import PackURI
    from docx.opc.part import XmlPart
    from docx.oxml import parse_xml

    rel = None
    try:
        for candidate in doc.part.rels.values():
            if candidate.reltype == _WORD_COMMENTS_EXT_RELTYPE:
                rel = candidate
                break
    except Exception:  # noqa: BLE001
        rel = None
    if rel is not None:
        part = rel.target_part
        element = getattr(part, "_element", None)
        if element is not None:
            return element, part
        try:
            element = parse_xml(part.blob)
        except Exception:  # noqa: BLE001
            element = None
        if element is None:
            return None, part
        new_part = XmlPart(part.partname, part.content_type, element, doc.part.package)
        try:
            rel._target = new_part
        except Exception:  # noqa: BLE001
            pass
        return element, new_part
    if not create:
        return None, None
    element = parse_xml(f'<w15:commentsEx xmlns:w15="{_WORD_W15_NS}"/>')
    part = XmlPart(
        PackURI("/word/commentsExtended.xml"),
        _WORD_COMMENTS_EXT_CT,
        element,
        doc.part.package,
    )
    doc.part.relate_to(part, _WORD_COMMENTS_EXT_RELTYPE)
    return element, part


def _word_comment_elm(doc: Any, comment_id: int) -> Any | None:
    try:
        return doc.comments._comments_elm.get_comment_by_id(comment_id)
    except Exception:  # noqa: BLE001
        return None


def _word_comment_last_para(comment_elm: Any) -> Any | None:
    from docx.oxml.ns import qn

    paragraphs = list(comment_elm.iterchildren(qn("w:p")))
    return paragraphs[-1] if paragraphs else None


def _word_comment_para_id(doc: Any, comment_elm: Any) -> str:
    """返回批注末段的 w14:paraId，缺失时按已有值顺序分配唯一编号。"""
    from docx.oxml.ns import qn

    para = _word_comment_last_para(comment_elm)
    if para is None:
        return ""
    existing = para.get(qn("w14:paraId"))
    if existing:
        return existing
    used: set[str] = set()
    try:
        for candidate in doc.comments._comments_elm.iterchildren(qn("w:comment")):
            last_para = _word_comment_last_para(candidate)
            if last_para is not None and last_para.get(qn("w14:paraId")):
                used.add(last_para.get(qn("w14:paraId")))
    except Exception:  # noqa: BLE001
        pass
    ext_root, _ = _word_comments_ext_root(doc, create=False)
    if ext_root is not None:
        for entry in ext_root:
            for attr in ("paraId", "paraIdParent"):
                value = entry.get(f"{{{_WORD_W15_NS}}}{attr}")
                if value:
                    used.add(value)
    number = 1
    while f"{number:08X}" in used:
        number += 1
    value = f"{number:08X}"
    para.set(qn("w14:paraId"), value)
    return value


def _word_comment_ex_map(doc: Any) -> dict[str, dict[str, Any]]:
    """读取 commentsExtended：paraId -> {parent: paraId, done: bool}。"""
    ext_root, _ = _word_comments_ext_root(doc, create=False)
    mapping: dict[str, dict[str, Any]] = {}
    if ext_root is None:
        return mapping
    for entry in ext_root:
        para_id = entry.get(f"{{{_WORD_W15_NS}}}paraId")
        if not para_id:
            continue
        mapping[para_id] = {
            "parent": entry.get(f"{{{_WORD_W15_NS}}}paraIdParent") or "",
            "done": entry.get(f"{{{_WORD_W15_NS}}}done") == "1",
        }
    return mapping


def _word_comment_ex_entry(doc: Any, para_id: str, create: bool = False) -> Any | None:
    from docx.oxml import parse_xml

    ext_root, _ = _word_comments_ext_root(doc, create=create)
    if ext_root is None:
        return None
    for entry in ext_root:
        if entry.get(f"{{{_WORD_W15_NS}}}paraId") == para_id:
            return entry
    if not create:
        return None
    entry = parse_xml(f'<w15:commentEx xmlns:w15="{_WORD_W15_NS}"/>')
    entry.set(f"{{{_WORD_W15_NS}}}paraId", para_id)
    ext_root.append(entry)
    return entry


def _word_remove_comment_ex(doc: Any, para_id: str) -> None:
    if not para_id:
        return
    ext_root, _ = _word_comments_ext_root(doc, create=False)
    if ext_root is None:
        return
    for entry in list(ext_root):
        if entry.get(f"{{{_WORD_W15_NS}}}paraId") == para_id:
            ext_root.remove(entry)


def _word_comment_threads(doc: Any) -> dict[int, dict[str, Any]]:
    """汇总每条批注的父批注、根批注、线程与已解决状态。"""
    from docx.oxml.ns import qn

    ex_map = _word_comment_ex_map(doc)
    para_to_comment: dict[str, int] = {}
    para_ids: dict[int, str] = {}
    try:
        comments = list(doc.comments)
    except Exception:  # noqa: BLE001
        comments = []
    for comment in comments:
        comment_elm = _word_comment_elm(doc, comment.comment_id)
        if comment_elm is None:
            continue
        para = _word_comment_last_para(comment_elm)
        para_id = para.get(qn("w14:paraId")) if para is not None else ""
        if para_id:
            para_to_comment[para_id] = comment.comment_id
            para_ids[comment.comment_id] = para_id
    direct_parent: dict[int, int | None] = {}
    for comment in comments:
        cid = comment.comment_id
        para_id = para_ids.get(cid, "")
        parent_para = ex_map.get(para_id, {}).get("parent", "") if para_id else ""
        parent_cid = para_to_comment.get(parent_para) if parent_para else None
        direct_parent[cid] = parent_cid if parent_cid != cid else None
    threads: dict[int, dict[str, Any]] = {}
    for comment in comments:
        cid = comment.comment_id
        root = cid
        seen = {cid}
        cursor = direct_parent.get(cid)
        while cursor is not None and cursor not in seen:
            seen.add(cursor)
            root = cursor
            cursor = direct_parent.get(cursor)
        root_para = para_ids.get(root, "")
        resolved = bool(ex_map.get(root_para, {}).get("done", False)) if root_para else False
        threads[cid] = {
            "parent_id": direct_parent.get(cid),
            "thread_id": root,
            "resolved": resolved,
        }
    return threads


def _word_local_name(element: Any) -> str:
    tag = getattr(element, "tag", "")
    if not isinstance(tag, str):
        return ""
    return tag.rsplit("}", 1)[-1]


def _word_header_parts(doc: Any) -> list[Any]:
    """按关系去重返回文档全部页眉部件。"""
    parts: list[Any] = []
    seen: set[str] = set()
    try:
        relationships = list(doc.part.rels.values())
    except Exception:  # noqa: BLE001
        relationships = []
    for rel in relationships:
        if not str(getattr(rel, "reltype", "")).endswith("/header"):
            continue
        part = getattr(rel, "target_part", None)
        if part is None:
            continue
        key = str(getattr(part, "partname", id(part)))
        if key not in seen:
            seen.add(key)
            parts.append(part)
    return parts


def _word_header_root(part: Any) -> Any | None:
    element = getattr(part, "_element", None)
    if element is None:
        element = getattr(part, "element", None)
    return element


def _word_watermark_shapes(root: Any) -> list[Any]:
    shapes: list[Any] = []
    if root is None:
        return shapes
    for element in root.iter():
        if _word_local_name(element) != "shape":
            continue
        if any(_word_local_name(child) == "textpath" for child in element):
            shapes.append(element)
    return shapes


def _word_watermark_style_map(style: str) -> dict[str, str]:
    mapping: dict[str, str] = {}
    for piece in (style or "").split(";"):
        if ":" not in piece:
            continue
        key, value = piece.split(":", 1)
        mapping[key.strip().lower()] = value.strip()
    return mapping


def _word_watermark_out(root: Any) -> list[dict[str, Any]]:
    from docx.oxml.ns import qn

    def parse_number(raw: str, fallback: float = 0.0) -> float:
        match = re.search(r"-?\d+(?:\.\d+)?", raw or "")
        if not match:
            return fallback
        value = float(match.group(0))
        return int(value) if value.is_integer() else round(value, 2)

    output: list[dict[str, Any]] = []
    for shape in _word_watermark_shapes(root):
        textpath = next((child for child in shape if _word_local_name(child) == "textpath"), None)
        if textpath is None:
            continue
        shape_style = _word_watermark_style_map(shape.get("style", ""))
        text_style = _word_watermark_style_map(textpath.get("style", ""))
        raw_rotation = shape_style.get("rotation") or shape.get("rotation") or "0"
        rotation = parse_number(raw_rotation, 0.0)
        if isinstance(rotation, (int, float)):
            rotation = ((rotation + 180) % 360) - 180
        fill = next((child for child in shape if _word_local_name(child) == "fill"), None)
        raw_opacity = fill.get("opacity", "") if fill is not None else ""
        if raw_opacity:
            opacity_value = parse_number(raw_opacity, 1.0)
            opacity = round(float(opacity_value) * 100, 2) if float(opacity_value) <= 1 else opacity_value
        else:
            opacity = 100
        color = (shape.get("fillcolor") or "").strip()
        if color.startswith("#"):
            color = color[1:]
        color = color.upper()
        raw_font_size = text_style.get("font-size", "")
        font_size = parse_number(raw_font_size, 0.0)
        if not font_size or float(font_size) <= 1:
            height = parse_number(shape_style.get("height", ""), 0.0)
            font_size = round(float(height) / 2.2, 1) if height else 72
        if isinstance(font_size, float) and font_size.is_integer():
            font_size = int(font_size)
        if isinstance(rotation, float) and rotation.is_integer():
            rotation = int(rotation)
        if isinstance(opacity, float) and opacity.is_integer():
            opacity = int(opacity)
        output.append(
            {
                "text": _as_text(textpath.get("string") or shape.get(qn("o:title")) or ""),
                "color": color,
                "opacity": opacity,
                "rotation": rotation,
                "font_size": font_size,
            }
        )
    return output


def _word_watermarks(doc: Any) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    for part in _word_header_parts(doc):
        items.extend(_word_watermark_out(_word_header_root(part)))
    return items


def _word_remove_watermarks(root: Any) -> int:
    if root is None:
        return 0
    removed = 0
    for shape in list(_word_watermark_shapes(root)):
        pict = shape.getparent()
        if pict is None:
            continue
        if _word_local_name(pict) != "pict":
            parent = pict.getparent()
            if parent is not None:
                parent.remove(pict)
                removed += 1
            continue
        run_el = pict.getparent()
        if run_el is not None:
            run_el.remove(pict)
            run_parent = run_el.getparent()
            remaining = [
                child
                for child in run_el
                if _word_local_name(child) not in {"rPr"}
            ]
            if run_parent is not None and not remaining and _word_local_name(run_el) == "r":
                run_parent.remove(run_el)
        removed += 1
    return removed


def _word_add_watermark(header: Any, spec: dict[str, Any], serial: int) -> bool:
    from docx.oxml import parse_xml
    from docx.oxml.ns import qn

    header_elm = getattr(header, "_element", None)
    if header_elm is None:
        try:
            _ = header.paragraphs
            header_elm = header._element
        except Exception:  # noqa: BLE001
            return False
    if header_elm is None:
        return False
    text = spec["text"]
    color = spec["color"]
    opacity = spec["opacity"]
    rotation = spec["rotation"]
    font_size = spec["font_size"]
    width_pt = max(120, min(900, int(len(text) * float(font_size) * 0.9)))
    height_pt = max(40, min(400, int(float(font_size) * 2.2)))
    style_rotation = int(round(float(rotation))) % 360
    fill_opacity = f"{float(opacity) / 100:.2f}".rstrip("0").rstrip(".") or "0"
    escaped_text = html.escape(text, quote=True)
    escaped_color = html.escape(color, quote=True)
    xml = (
        f'<w:r xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" '
        f'xmlns:v="urn:schemas-microsoft-com:vml" '
        f'xmlns:o="urn:schemas-microsoft-com:office:office" '
        f'xmlns:w10="urn:schemas-microsoft-com:office:word">'
        f"<w:pict><v:shape id=\"IHUIWatermark{serial}\" "
        f'style="position:absolute;margin-left:0;margin-top:0;width:{width_pt}pt;height:{height_pt}pt;'
        f"rotation:{style_rotation};z-index:-251658752;mso-position-horizontal:center;"
        f'mso-position-vertical:center;mso-position-horizontal-relative:margin;mso-position-vertical-relative:margin" '
        f'fillcolor="#{escaped_color}" stroked="f">'
        f'<v:fill opacity="{fill_opacity}"/>'
        f"<v:textpath style=\"font-family:'HarmonyOS Sans SC';font-size:{font_size}pt\" string=\"{escaped_text}\"/>"
        f'<w10:wrap anchor="margin"/></v:shape></w:pict></w:r>'
    )
    try:
        run_el = parse_xml(xml)
    except Exception:  # noqa: BLE001
        return False
    paragraphs = list(header_elm.iterchildren(qn("w:p")))
    if paragraphs:
        paragraphs[0].append(run_el)
    else:
        header_elm.append(run_el)
    return True


def _word_revision_id_counter(doc: Any) -> list[int]:
    from docx.oxml.ns import qn

    max_id = 0
    try:
        for element in doc.element.body.iter():
            if _word_local_name(element) not in {"ins", "del", "moveFrom", "moveTo"}:
                continue
            raw = element.get(qn("w:id"))
            if raw is None:
                continue
            try:
                max_id = max(max_id, int(raw))
            except (TypeError, ValueError):
                continue
    except Exception:  # noqa: BLE001
        pass
    return [max_id]


def _word_take_revision_id(counter: list[int]) -> int:
    counter[0] += 1
    return counter[0]


def _word_revision_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _word_set_revision_attrs(element: Any, rid: int, author: str, revision_date: str) -> None:
    from docx.oxml.ns import qn

    element.set(qn("w:id"), str(rid))
    element.set(qn("w:author"), author)
    element.set(qn("w:date"), revision_date)


def _word_revisions_out(doc: Any) -> list[dict[str, Any]]:
    """读取正文中未处理的插入/删除修订（不含段落标记与表格行标记）。"""
    from docx.oxml.ns import qn

    body_paragraphs = _word_body_paragraphs(doc)
    paragraph_index = {id(para._p): index for index, para in enumerate(body_paragraphs)}
    output: list[dict[str, Any]] = []
    for element in doc.element.body.iter():
        kind = _word_local_name(element)
        if kind not in {"ins", "del"}:
            continue
        parent = element.getparent()
        if parent is None:
            continue
        if _word_local_name(parent) == "rPr":
            continue
        if _word_local_name(parent) == "trPr":
            continue
        parts: list[str] = []
        for child in element.iter():
            name = _word_local_name(child)
            if name == "t" and kind == "ins":
                parts.append(child.text or "")
            elif name == "delText" and kind == "del":
                parts.append(child.text or "")
            elif name == "br" and child.getparent() is not element:
                parts.append("\n")
        paragraph_elm = None
        for ancestor in element.iterancestors():
            if _word_local_name(ancestor) == "p":
                paragraph_elm = ancestor
                break
        raw_id = element.get(qn("w:id"))
        try:
            revision_id: Any = int(raw_id) if raw_id is not None else None
        except (TypeError, ValueError):
            revision_id = raw_id
        output.append(
            {
                "id": revision_id,
                "type": "insert" if kind == "ins" else "delete",
                "text": "".join(parts),
                "author": _as_text(element.get(qn("w:author")) or ""),
                "date": _as_text(element.get(qn("w:date")) or ""),
                "paragraph": paragraph_index.get(id(paragraph_elm)) if paragraph_elm is not None else None,
            }
        )
    return output


def _word_track_changes_enabled(doc: Any) -> bool:
    from docx.oxml.ns import qn

    try:
        return doc.settings.element.find(qn("w:trackChanges")) is not None
    except Exception:  # noqa: BLE001
        return False


def _word_set_track_changes(doc: Any, enabled: bool) -> None:
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn

    settings = doc.settings.element
    existing = settings.find(qn("w:trackChanges"))
    if enabled:
        if existing is None:
            settings.append(OxmlElement("w:trackChanges"))
    elif existing is not None:
        settings.remove(existing)


def _word_merge_paragraph_with_next(paragraph_elm: Any) -> None:
    from docx.oxml.ns import qn

    following = paragraph_elm.getnext()
    while following is not None and _word_local_name(following) != "p":
        following = following.getnext()
    if following is None:
        return
    for child in list(following):
        if child.tag == qn("w:pPr"):
            continue
        paragraph_elm.append(child)
    following.getparent().remove(following)


def _word_apply_changes(doc: Any, accept: bool) -> int:
    """接受或拒绝正文/表格行/段落标记上的全部修订，返回处理的修订标记数。"""
    from docx.oxml.ns import qn

    body = doc.element.body
    markers = [
        element
        for element in body.iter()
        if _word_local_name(element) in {"ins", "del"} and element.getparent() is not None
    ]
    processed = 0
    for element in markers:
        parent = element.getparent()
        if parent is None:
            continue
        kind = _word_local_name(element)
        parent_name = _word_local_name(parent)
        if parent_name == "rPr":
            ppr = parent.getparent()
            paragraph_elm = ppr.getparent() if ppr is not None and _word_local_name(ppr) == "pPr" else None
            if paragraph_elm is None:
                parent.remove(element)
                processed += 1
                continue
            if kind == "ins" and accept:
                parent.remove(element)
            elif kind == "del" and not accept:
                parent.remove(element)
            else:
                parent.remove(element)
                _word_merge_paragraph_with_next(paragraph_elm)
            processed += 1
            continue
        if parent_name == "trPr":
            row_elm = parent.getparent()
            if row_elm is None or _word_local_name(row_elm) != "tr":
                parent.remove(element)
                processed += 1
                continue
            remove_row = (kind == "ins" and not accept) or (kind == "del" and accept)
            if remove_row:
                row_parent = row_elm.getparent()
                if row_parent is not None:
                    row_parent.remove(row_elm)
            else:
                parent.remove(element)
            processed += 1
            continue
        if kind == "ins":
            if accept:
                index = parent.index(element)
                for child in list(element):
                    parent.insert(index, child)
                    index += 1
                parent.remove(element)
            else:
                parent.remove(element)
        else:
            if accept:
                parent.remove(element)
            else:
                for deleted_text in list(element.iter(qn("w:delText"))):
                    deleted_text.tag = qn("w:t")
                for deleted_instr in list(element.iter(qn("w:delInstrText"))):
                    deleted_instr.tag = qn("w:instrText")
                index = parent.index(element)
                for child in list(element):
                    parent.insert(index, child)
                    index += 1
                parent.remove(element)
        processed += 1
    return processed


def _word_make_tracked_run(
    source_run: Any, text: str, deleted: bool
) -> Any:
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn

    run_elm = copy.deepcopy(source_run)
    for child in list(run_elm):
        if child.tag != qn("w:rPr"):
            run_elm.remove(child)
    for index, line in enumerate(text.split("\n")):
        if index > 0:
            run_elm.append(OxmlElement("w:br"))
        text_elm = OxmlElement("w:delText" if deleted else "w:t")
        if line[:1].isspace() or line[-1:].isspace():
            text_elm.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
        text_elm.text = line
        run_elm.append(text_elm)
    return run_elm


def _word_tracked_replace_paragraph(
    paragraph_elm: Any,
    find: str,
    replacement: str,
    author: str,
    revision_date: str,
    id_counter: list[int],
) -> int:
    """在段落内按字符范围写入 w:del/w:ins 修订替换，保留未改动文字与运行样式。"""
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn

    runs = [child for child in paragraph_elm if child.tag == qn("w:r")]
    if not runs:
        return 0
    for child in paragraph_elm:
        if child.tag not in {qn("w:pPr"), qn("w:r")}:
            return -1
    run_infos: list[tuple[Any, str]] = []
    for run_elm in runs:
        inner = [child for child in run_elm if child.tag != qn("w:rPr")]
        if any(child.tag != qn("w:t") for child in inner):
            return -1
        run_infos.append((run_elm, "".join(child.text or "" for child in inner)))
    full_text = "".join(text for _, text in run_infos)
    if find not in full_text:
        return 0
    matches: list[tuple[int, int]] = []
    cursor = 0
    while True:
        found = full_text.find(find, cursor)
        if found < 0:
            break
        matches.append((found, found + len(find)))
        cursor = found + len(find)
    run_spans: list[tuple[int, int, Any]] = []
    offset = 0
    for run_elm, text in run_infos:
        run_spans.append((offset, offset + len(text), run_elm))
        offset += len(text)
    boundaries: set[int] = {0, len(full_text)}
    for start, end, _ in run_spans:
        boundaries.add(start)
        boundaries.add(end)
    for start, end in matches:
        boundaries.add(start)
        boundaries.add(end)
    ordered = sorted(boundaries)

    def source_run_at(position: int) -> Any:
        for start, end, run_elm in run_spans:
            if start <= position < end:
                return run_elm
        return runs[-1]

    new_children: list[Any] = []
    match_index = 0
    for start, end in zip(ordered, ordered[1:]):
        while match_index < len(matches) and start >= matches[match_index][1]:
            match_index += 1
        piece = full_text[start:end]
        source_run = source_run_at(start)
        inside_delete = (
            match_index < len(matches)
            and matches[match_index][0] <= start
            and end <= matches[match_index][1]
        )
        if inside_delete:
            delete_elm = OxmlElement("w:del")
            _word_set_revision_attrs(
                delete_elm, _word_take_revision_id(id_counter), author, revision_date
            )
            delete_elm.append(_word_make_tracked_run(source_run, piece, True))
            new_children.append(delete_elm)
            if end == matches[match_index][1] and replacement:
                insert_elm = OxmlElement("w:ins")
                _word_set_revision_attrs(
                    insert_elm, _word_take_revision_id(id_counter), author, revision_date
                )
                insert_elm.append(_word_make_tracked_run(source_run, replacement, False))
                new_children.append(insert_elm)
        else:
            new_children.append(_word_make_tracked_run(source_run, piece, False))
    first_run_index = list(paragraph_elm).index(runs[0])
    for run_elm in runs:
        paragraph_elm.remove(run_elm)
    for offset_index, child in enumerate(new_children):
        paragraph_elm.insert(first_run_index + offset_index, child)
    return len(matches)


def _word_replace_paragraph_text_preserve(paragraph: Any, find: str, replacement: str) -> int:
    """替换段落文字并尽量保留各 run 的局部字体格式；复杂段落回退到整段重写。"""
    from docx.oxml.ns import qn

    p_elm = paragraph._p
    if find not in paragraph.text:
        return 0
    runs = [child for child in p_elm if child.tag == qn("w:r")]
    simple = bool(runs)
    if simple:
        for child in p_elm:
            if child.tag not in {qn("w:pPr"), qn("w:r")}:
                simple = False
                break
    run_infos: list[tuple[Any, str]] = []
    if simple:
        for run_elm in runs:
            inner = [child for child in run_elm if child.tag != qn("w:rPr")]
            if any(child.tag != qn("w:t") for child in inner):
                simple = False
                break
            run_infos.append((run_elm, "".join(child.text or "" for child in inner)))
    if not simple:
        count = paragraph.text.count(find)
        if count:
            _set_word_paragraph_text(paragraph, paragraph.text.replace(find, replacement))
        return count
    full_text = "".join(text for _, text in run_infos)
    if find not in full_text:
        return 0
    matches: list[tuple[int, int]] = []
    cursor = 0
    while True:
        found = full_text.find(find, cursor)
        if found < 0:
            break
        matches.append((found, found + len(find)))
        cursor = found + len(find)
    run_spans: list[tuple[int, int, Any]] = []
    offset = 0
    for run_elm, text in run_infos:
        run_spans.append((offset, offset + len(text), run_elm))
        offset += len(text)
    boundaries: set[int] = {0, len(full_text)}
    for start, end, _ in run_spans:
        boundaries.add(start)
        boundaries.add(end)
    for start, end in matches:
        boundaries.add(start)
        boundaries.add(end)
    ordered = sorted(boundaries)

    def source_run_at(position: int) -> Any:
        for start, end, run_elm in run_spans:
            if start <= position < end:
                return run_elm
        return runs[-1]

    new_children: list[Any] = []
    match_index = 0
    for start, end in zip(ordered, ordered[1:]):
        while match_index < len(matches) and start >= matches[match_index][1]:
            match_index += 1
        piece = full_text[start:end]
        inside_match = (
            match_index < len(matches)
            and matches[match_index][0] <= start
            and end <= matches[match_index][1]
        )
        if inside_match:
            if end == matches[match_index][1] and replacement:
                style_run = source_run_at(matches[match_index][0])
                new_children.append(_word_make_tracked_run(style_run, replacement, False))
        else:
            new_children.append(_word_make_tracked_run(source_run_at(start), piece, False))
    first_run_index = list(p_elm).index(runs[0])
    for run_elm in runs:
        p_elm.remove(run_elm)
    for offset_index, child in enumerate(new_children):
        p_elm.insert(first_run_index + offset_index, child)
    return len(matches)


def _word_make_deleted_paragraph(
    old_paragraph_elm: Any, text: str, author: str, revision_date: str, rid: int
) -> Any:
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn

    paragraph_elm = OxmlElement("w:p")
    old_ppr = old_paragraph_elm.find(qn("w:pPr"))
    if old_ppr is not None:
        ppr_copy = copy.deepcopy(old_ppr)
        for sect_pr in list(ppr_copy.iter(qn("w:sectPr"))):
            sect_parent = sect_pr.getparent()
            if sect_parent is not None:
                sect_parent.remove(sect_pr)
        paragraph_elm.append(ppr_copy)
    run_props = None
    for old_run in old_paragraph_elm.iter(qn("w:r")):
        candidate = old_run.find(qn("w:rPr"))
        if candidate is not None:
            run_props = copy.deepcopy(candidate)
            break
    delete_elm = OxmlElement("w:del")
    _word_set_revision_attrs(delete_elm, rid, author, revision_date)
    run_elm = OxmlElement("w:r")
    if run_props is not None:
        run_elm.append(run_props)
    for index, line in enumerate(text.split("\n")):
        if index > 0:
            run_elm.append(OxmlElement("w:br"))
        deleted_text = OxmlElement("w:delText")
        if line[:1].isspace() or line[-1:].isspace():
            deleted_text.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
        deleted_text.text = line
        run_elm.append(deleted_text)
    delete_elm.append(run_elm)
    paragraph_elm.append(delete_elm)
    return paragraph_elm


def _word_mark_paragraph_inserted(
    paragraph_elm: Any, author: str, revision_date: str, id_counter: list[int]
) -> bool:
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn

    marked = False
    for run_elm in list(paragraph_elm.iter(qn("w:r"))):
        parent = run_elm.getparent()
        if parent is None or _word_local_name(parent) in {"rPr", "del", "ins"}:
            continue
        insert_elm = OxmlElement("w:ins")
        _word_set_revision_attrs(
            insert_elm, _word_take_revision_id(id_counter), author, revision_date
        )
        index = parent.index(run_elm)
        parent.remove(run_elm)
        insert_elm.append(run_elm)
        parent.insert(index, insert_elm)
        marked = True
    return marked


def _word_compare_documents(
    doc: Any, baseline_doc: Any, author: str, revision_date: str
) -> dict[str, int]:
    """以当前文档为修订稿、baseline_doc 为原稿，按段落差异写入 w:ins/w:del。"""
    import difflib

    from docx.oxml.ns import qn

    _word_apply_changes(baseline_doc,True)
    _word_apply_changes(doc, True)
    old_paragraphs = _word_body_paragraphs(baseline_doc)
    new_paragraphs = _word_body_paragraphs(doc)
    old_elements = [para._p for para in old_paragraphs]
    old_texts = [para.text for para in old_paragraphs]
    new_elements = [para._p for para in new_paragraphs]
    new_texts = [para.text for para in new_paragraphs]
    id_counter = _word_revision_id_counter(doc)
    matcher = difflib.SequenceMatcher(None, old_texts, new_texts, autojunk=False)
    inserted = 0
    deleted = 0
    unchanged = 0
    body = doc.element.body

    def body_reference(index: int) -> Any | None:
        return new_elements[index] if index < len(new_elements) else None

    def append_deleted(old_index: int, new_index: int) -> None:
        nonlocal deleted
        deleted_elm = _word_make_deleted_paragraph(
            old_elements[old_index],
            old_texts[old_index],
            author,
            revision_date,
            _word_take_revision_id(id_counter),
        )
        reference = body_reference(new_index)
        if reference is not None:
            reference.addprevious(deleted_elm)
        else:
            sect_pr = body.find(qn("w:sectPr"))
            if sect_pr is not None:
                sect_pr.addprevious(deleted_elm)
            else:
                body.append(deleted_elm)
        deleted += 1

    for tag, old_start, old_end, new_start, new_end in matcher.get_opcodes():
        if tag == "equal":
            unchanged += new_end - new_start
            continue
        if tag in {"replace", "delete"}:
            # 被删除/被替代的旧段落按原顺序插在对应新段落之前
            for offset_index, old_index in enumerate(range(old_start, old_end)):
                append_deleted(old_index, new_start)
        if tag in {"replace", "insert"}:
            for new_index in range(new_start, new_end):
                if _word_mark_paragraph_inserted(
                    new_elements[new_index], author, revision_date, id_counter
                ):
                    inserted += 1
    return {"inserted": inserted, "deleted": deleted, "unchanged": unchanged}


_WORD_NOTE_KINDS: dict[str, dict[str, str]] = {
    "footnote": {
        "reltype": "http://schemas.openxmlformats.org/officeDocument/2006/relationships/footnotes",
        "content_type": "application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml",
        "partname": "/word/footnotes.xml",
        "root_tag": "footnotes",
        "item_tag": "footnote",
        "reference_tag": "footnoteReference",
        "reference_style": "FootnoteReference",
        "text_style": "FootnoteText",
        "settings_tag": "footnotePr",
    },
    "endnote": {
        "reltype": "http://schemas.openxmlformats.org/officeDocument/2006/relationships/endnotes",
        "content_type": "application/vnd.openxmlformats-officedocument.wordprocessingml.endnotes+xml",
        "partname": "/word/endnotes.xml",
        "root_tag": "endnotes",
        "item_tag": "endnote",
        "reference_tag": "endnoteReference",
        "reference_style": "EndnoteReference",
        "text_style": "EndnoteText",
        "settings_tag": "endnotePr",
    },
}
_WORD_W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"


def _word_note_root(doc: Any, kind: str, create: bool = False) -> tuple[Any | None, Any | None]:
    """取得或创建脚注/尾注部件根元素。"""
    from docx.opc.packuri import PackURI
    from docx.opc.part import XmlPart
    from docx.oxml import parse_xml

    spec = _WORD_NOTE_KINDS[kind]
    rel = None
    try:
        for candidate in doc.part.rels.values():
            if candidate.reltype == spec["reltype"]:
                rel = candidate
                break
    except Exception:  # noqa: BLE001
        rel = None
    if rel is not None:
        part = rel.target_part
        element = getattr(part, "_element", None)
        if element is not None:
            return element, part
        try:
            element = parse_xml(part.blob)
        except Exception:  # noqa: BLE001
            element = None
        if element is None:
            return None, part
        new_part = XmlPart(part.partname, part.content_type, element, doc.part.package)
        try:
            rel._target = new_part
        except Exception:  # noqa: BLE001
            pass
        return element, new_part
    if not create:
        return None, None
    item_tag = spec["item_tag"]
    root_elm = parse_xml(
        f'<w:{spec["root_tag"]} xmlns:w="{_WORD_W_NS}">'
        f'<w:{item_tag} w:type="separator" w:id="-1"><w:p><w:r><w:separator/></w:r></w:p></w:{item_tag}>'
        f'<w:{item_tag} w:type="continuationSeparator" w:id="0"><w:p><w:r><w:continuationSeparator/></w:r></w:p></w:{item_tag}>'
        f'</w:{spec["root_tag"]}>'
    )
    part = XmlPart(PackURI(spec["partname"]), spec["content_type"], root_elm, doc.part.package)
    doc.part.relate_to(part, spec["reltype"])
    _word_ensure_note_styles(doc, kind)
    _word_ensure_note_settings(doc, kind)
    return root_elm, part


def _word_ensure_note_styles(doc: Any, kind: str) -> None:
    from docx.oxml import parse_xml
    from docx.oxml.ns import qn

    spec = _WORD_NOTE_KINDS[kind]
    try:
        styles_elm = doc.styles.element
    except Exception:  # noqa: BLE001
        return
    existing_ids = {
        style.get(qn("w:styleId"))
        for style in styles_elm.findall(qn("w:style"))
    }
    fragments: list[str] = []
    if spec["text_style"] not in existing_ids:
        fragments.append(
            f'<w:style xmlns:w="{_WORD_W_NS}" w:type="paragraph" w:styleId="{spec["text_style"]}">'
            f'<w:name w:val="{spec["text_style"]}"/><w:basedOn w:val="Normal"/>'
            '<w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr>'
            '<w:rPr><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr></w:style>'
        )
    if spec["reference_style"] not in existing_ids:
        fragments.append(
            f'<w:style xmlns:w="{_WORD_W_NS}" w:type="character" w:styleId="{spec["reference_style"]}">'
            f'<w:name w:val="{spec["reference_style"]}"/>'
            '<w:rPr><w:vertAlign w:val="superscript"/></w:rPr></w:style>'
        )
    for fragment in fragments:
        try:
            styles_elm.append(parse_xml(fragment))
        except Exception:  # noqa: BLE001
            continue


def _word_ensure_note_settings(doc: Any, kind: str) -> None:
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn

    spec = _WORD_NOTE_KINDS[kind]
    try:
        settings_elm = doc.settings.element
    except Exception:  # noqa: BLE001
        return
    tag = qn(f"w:{spec['settings_tag']}")
    if settings_elm.find(tag) is not None:
        return
    pr_elm = OxmlElement(f"w:{spec['settings_tag']}")
    for separator_id in ("-1", "0"):
        item = OxmlElement(f"w:{spec['item_tag']}")
        item.set(qn("w:id"), separator_id)
        pr_elm.append(item)
    settings_elm.append(pr_elm)


def _word_note_next_id(root_elm: Any, kind: str) -> int:
    from docx.oxml.ns import qn

    max_id = 0
    for item in root_elm.findall(qn(f"w:{_WORD_NOTE_KINDS[kind]['item_tag']}")):
        try:
            max_id = max(max_id, int(item.get(qn("w:id")) or "0"))
        except (TypeError, ValueError):
            continue
    return max_id + 1


def _word_note_text(item_elm: Any) -> str:
    from docx.oxml.ns import qn

    lines: list[str] = []
    for paragraph in item_elm.iter(qn("w:p")):
        lines.append("".join(text.text or "" for text in paragraph.iter(qn("w:t"))))
    return "\n".join(lines).strip()


def _word_notes_out(doc: Any, kind: str) -> list[dict[str, Any]]:
    """读取脚注/尾注内容及正文中的引用位置。"""
    from docx.oxml.ns import qn

    spec = _WORD_NOTE_KINDS[kind]
    root_elm, _ = _word_note_root(doc, kind, create=False)
    if root_elm is None:
        return []
    body_paragraphs = _word_body_paragraphs(doc)
    paragraph_index = {id(para._p): index for index, para in enumerate(body_paragraphs)}
    references: dict[int, dict[str, Any]] = {}
    for reference_elm in doc.element.body.iter(qn(f"w:{spec['reference_tag']}")):
        try:
            note_id = int(reference_elm.get(qn("w:id")) or "0")
        except (TypeError, ValueError):
            continue
        if note_id in references:
            continue
        paragraph_elm = None
        for ancestor in reference_elm.iterancestors():
            if _word_local_name(ancestor) == "p":
                paragraph_elm = ancestor
                break
        anchor_text = ""
        if paragraph_elm is not None:
            anchor_text = "".join(text.text or "" for text in paragraph_elm.iter(qn("w:t")))[:200]
        references[note_id] = {
            "paragraph": paragraph_index.get(id(paragraph_elm)) if paragraph_elm is not None else None,
            "anchor_text": anchor_text,
        }
    output: list[dict[str, Any]] = []
    for item in root_elm.findall(qn(f"w:{spec['item_tag']}")):
        raw_id = item.get(qn("w:id"))
        try:
            note_id = int(raw_id or "0")
        except (TypeError, ValueError):
            continue
        item_type = item.get(qn("w:type") or "")
        if note_id < 1 or item_type in {"separator", "continuationSeparator", "continuationNotice"}:
            continue
        reference_info = references.get(note_id, {})
        output.append(
            {
                "id": note_id,
                "type": kind,
                "text": _word_note_text(item),
                "paragraph": reference_info.get("paragraph"),
                "anchor_text": reference_info.get("anchor_text", ""),
            }
        )
    output.sort(key=lambda entry: entry["id"])
    return output


def _word_append_note_reference(paragraph_elm: Any, kind: str, note_id: int) -> None:
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn

    spec = _WORD_NOTE_KINDS[kind]
    run_elm = OxmlElement("w:r")
    rpr_elm = OxmlElement("w:rPr")
    style_elm = OxmlElement("w:rStyle")
    style_elm.set(qn("w:val"), spec["reference_style"])
    rpr_elm.append(style_elm)
    run_elm.append(rpr_elm)
    reference_elm = OxmlElement(f"w:{spec['reference_tag']}")
    reference_elm.set(qn("w:id"), str(note_id))
    run_elm.append(reference_elm)
    paragraph_elm.append(run_elm)


def _word_add_note(doc: Any, kind: str, paragraph_elm: Any, text: str) -> int:
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn

    spec = _WORD_NOTE_KINDS[kind]
    root_elm, _ = _word_note_root(doc, kind, create=True)
    note_id = _word_note_next_id(root_elm, kind)
    item_elm = OxmlElement(f"w:{spec['item_tag']}")
    item_elm.set(qn("w:id"), str(note_id))
    paragraph_elm_note = OxmlElement("w:p")
    ppr_elm = OxmlElement("w:pPr")
    pstyle_elm = OxmlElement("w:pStyle")
    pstyle_elm.set(qn("w:val"), spec["text_style"])
    ppr_elm.append(pstyle_elm)
    paragraph_elm_note.append(ppr_elm)
    ref_run = OxmlElement("w:r")
    ref_rpr = OxmlElement("w:rPr")
    ref_style = OxmlElement("w:rStyle")
    ref_style.set(qn("w:val"), spec["reference_style"])
    ref_rpr.append(ref_style)
    ref_run.append(ref_rpr)
    ref_run.append(OxmlElement(f"w:{kind}Ref"))
    paragraph_elm_note.append(ref_run)
    text_run = OxmlElement("w:r")
    text_elm = OxmlElement("w:t")
    text_elm.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
    text_elm.text = f" {text}"
    text_run.append(text_elm)
    paragraph_elm_note.append(text_run)
    item_elm.append(paragraph_elm_note)
    root_elm.append(item_elm)
    _word_append_note_reference(paragraph_elm, kind, note_id)
    return note_id


def _word_update_note(doc: Any, kind: str, note_id: int, text: str) -> bool:
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn

    spec = _WORD_NOTE_KINDS[kind]
    root_elm, _ = _word_note_root(doc, kind, create=False)
    if root_elm is None:
        return False
    target = None
    for item in root_elm.findall(qn(f"w:{spec['item_tag']}")):
        if (item.get(qn("w:id")) or "") == str(note_id):
            target = item
            break
    if target is None:
        return False
    for child in list(target):
        target.remove(child)
    paragraph_elm_note = OxmlElement("w:p")
    ppr_elm = OxmlElement("w:pPr")
    pstyle_elm = OxmlElement("w:pStyle")
    pstyle_elm.set(qn("w:val"), spec["text_style"])
    ppr_elm.append(pstyle_elm)
    paragraph_elm_note.append(ppr_elm)
    ref_run = OxmlElement("w:r")
    ref_rpr = OxmlElement("w:rPr")
    ref_style = OxmlElement("w:rStyle")
    ref_style.set(qn("w:val"), spec["reference_style"])
    ref_rpr.append(ref_style)
    ref_run.append(ref_rpr)
    ref_run.append(OxmlElement(f"w:{kind}Ref"))
    paragraph_elm_note.append(ref_run)
    text_run = OxmlElement("w:r")
    text_elm = OxmlElement("w:t")
    text_elm.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
    text_elm.text = f" {text}"
    text_run.append(text_elm)
    paragraph_elm_note.append(text_run)
    target.append(paragraph_elm_note)
    return True


def _word_delete_note(doc: Any, kind: str, note_id: int) -> bool:
    from docx.oxml.ns import qn

    spec = _WORD_NOTE_KINDS[kind]
    root_elm, _ = _word_note_root(doc, kind, create=False)
    if root_elm is None:
        return False
    target = None
    for item in root_elm.findall(qn(f"w:{spec['item_tag']}")):
        if (item.get(qn("w:id")) or "") == str(note_id) and (item.get(qn("w:type")) or "") not in {
            "separator",
            "continuationSeparator",
        }:
            target = item
            break
    if target is None:
        return False
    root_elm.remove(target)
    for reference_elm in list(doc.element.body.iter(qn(f"w:{spec['reference_tag']}"))):
        if (reference_elm.get(qn("w:id")) or "") != str(note_id):
            continue
        run_elm = reference_elm.getparent()
        parent = run_elm.getparent() if run_elm is not None else None
        if run_elm is not None and parent is not None:
            run_elm.remove(reference_elm)
            remaining = [child for child in run_elm if child.tag != qn("w:rPr")]
            if not remaining:
                parent.remove(run_elm)
    return True


def _word_toc_out(doc: Any) -> list[dict[str, Any]]:
    """读取正文中的目录域（TOC field）及其层级范围。"""
    from docx.oxml.ns import qn

    body_paragraphs = _word_body_paragraphs(doc)
    paragraph_index = {id(para._p): index for index, para in enumerate(body_paragraphs)}
    output: list[dict[str, Any]] = []
    try:
        paragraphs = list(doc.paragraphs)
    except Exception:  # noqa: BLE001
        return output
    for paragraph in paragraphs:
        instructions = "".join(
            node.text or "" for node in paragraph._p.iter(qn("w:instrText"))
        )
        if not re.search(r"(^|\s)TOC(\s|$)", instructions.strip()):
            continue
        levels = 3
        range_match = re.search(r'\\o\s+"(\d+)-(\d+)"', instructions)
        if range_match:
            try:
                levels = max(1, min(6, int(range_match.group(2))))
            except ValueError:
                levels = 3
        output.append(
            {
                "instruction": instructions.strip(),
                "levels": levels,
                "paragraph": paragraph_index.get(id(paragraph._p)),
            }
        )
    return output


def _word_comments_out(doc: Any) -> list[dict[str, Any]]:
    """读取 Word 批注及每条批注在正文中的锚定文字。"""
    from docx.oxml.ns import qn

    anchors: dict[int, list[str]] = {}
    active: set[int] = set()
    try:
        for el in doc.element.body.iter():
            if el.tag == qn("w:commentRangeStart"):
                try:
                    cid = int(el.get(qn("w:id")))
                except (TypeError, ValueError):
                    continue
                active.add(cid)
                anchors.setdefault(cid, [])
            elif el.tag == qn("w:commentRangeEnd"):
                try:
                    active.discard(int(el.get(qn("w:id"))))
                except (TypeError, ValueError):
                    pass
            elif el.tag == qn("w:t") and active:
                piece = el.text or ""
                for cid in active:
                    anchors.setdefault(cid, []).append(piece)
    except Exception:  # noqa: BLE001
        anchors = {}
    output: list[dict[str, Any]] = []
    try:
        comments = list(doc.comments)
    except Exception:  # noqa: BLE001
        return output
    threads = _word_comment_threads(doc)
    for comment in comments:
        timestamp = getattr(comment, "timestamp", None)
        thread = threads.get(comment.comment_id, {})
        output.append(
            {
                "id": comment.comment_id,
                "author": _as_text(comment.author or ""),
                "initials": _as_text(comment.initials or ""),
                "text": _as_text(comment.text or ""),
                "date": timestamp.isoformat() if timestamp else "",
                "anchor_text": "".join(anchors.get(comment.comment_id, []))[:200],
                "parent_id": thread.get("parent_id"),
                "thread_id": thread.get("thread_id", comment.comment_id),
                "resolved": bool(thread.get("resolved", False)),
            }
        )
    return output


def _word_external_hyperlink_elements(doc: Any) -> list[Any]:
    """按文档顺序返回正文中带外部关系的外部超链接元素。"""
    from docx.oxml.ns import qn

    elements: list[Any] = []
    try:
        for element in doc.element.body.iter(qn("w:hyperlink")):
            rid = element.get(qn("r:id"))
            if not rid:
                continue
            try:
                relation = doc.part.rels.get(rid)
            except Exception:  # noqa: BLE001
                relation = None
            if relation is None or not getattr(relation, "is_external", False):
                continue
            elements.append(element)
    except Exception:  # noqa: BLE001
        return elements
    return elements


def _word_hyperlinks_out(doc: Any) -> list[dict[str, Any]]:
    """读取 Word 正文外部超链接及其所在非空段落序号。"""
    from docx.oxml.ns import qn

    body_paragraphs = _word_body_paragraphs(doc)
    paragraph_index_by_element = {id(para._p): index for index, para in enumerate(body_paragraphs)}
    output: list[dict[str, Any]] = []
    for element in _word_external_hyperlink_elements(doc)[:200]:
        rid = element.get(qn("r:id"))
        try:
            relation = doc.part.rels.get(rid)
            url = _as_text(getattr(relation, "target_ref", "") or "")
        except Exception:  # noqa: BLE001
            url = ""
        text = "".join(node.text or "" for node in element.iter(qn("w:t")))
        parent = element.getparent()
        while parent is not None and parent.tag != qn("w:p"):
            parent = parent.getparent()
        paragraph_index = paragraph_index_by_element.get(id(parent)) if parent is not None else None
        output.append(
            {
                "index": len(output),
                "text": _as_text(text)[:500],
                "url": url[:2000],
                "paragraph_index": paragraph_index,
            }
        )
    return output


def _word_read_sync(path: Path, arguments: dict[str, Any]) -> dict[str, Any]:
    from docx import Document
    from docx.enum.section import WD_ORIENT
    from docx.oxml.ns import qn

    tool = WORD_READ_TOOL
    max_chars = max(1000, min(int(arguments.get("max_chars") or 200_000), 1_000_000))
    include_tables = bool(arguments.get("include_tables", True))
    doc = Document(str(path))
    paragraphs: list[dict[str, Any]] = []
    chars = 0
    truncated = False
    for para in doc.paragraphs:
        text = para.text.strip()
        if not text:
            continue
        if chars + len(text) > max_chars:
            text = text[: max(0, max_chars - chars)]
            truncated = True
        chars += len(text)
        paragraph_info: dict[str, Any] = {
            "index": len(paragraphs),
            "text": text,
            "style": para.style.name if para.style else "",
        }
        try:
            p_pr = para._p.pPr
            shading_element = p_pr.find(qn("w:shd")) if p_pr is not None else None
            shading_fill = shading_element.get(qn("w:fill")) if shading_element is not None else None
            if shading_fill and shading_fill.lower() != "auto":
                paragraph_info["shading"] = shading_fill.upper()
            border_element = p_pr.find(qn("w:pBdr")) if p_pr is not None else None
            if border_element is not None:
                borders_out: dict[str, dict[str, Any]] = {}
                for border_side in ("top", "left", "bottom", "right"):
                    side_element = border_element.find(qn(f"w:{border_side}"))
                    if side_element is None:
                        continue
                    border_val = side_element.get(qn("w:val"))
                    if not border_val or border_val.lower() in {"nil", "none"}:
                        continue
                    side_info: dict[str, Any] = {"style": border_val}
                    size_raw = side_element.get(qn("w:sz"))
                    if size_raw:
                        try:
                            side_info["size"] = round(int(size_raw) / 8, 2)
                        except (TypeError, ValueError):
                            pass
                    color_raw = side_element.get(qn("w:color"))
                    side_info["color"] = (color_raw or "auto").upper()
                    space_raw = side_element.get(qn("w:space"))
                    if space_raw:
                        try:
                            side_info["space"] = int(space_raw)
                        except (TypeError, ValueError):
                            pass
                    borders_out[border_side] = side_info
                if borders_out:
                    paragraph_info["borders"] = borders_out
        except Exception:  # noqa: BLE001
            pass
        paragraphs.append(paragraph_info)
        if chars >= max_chars:
            truncated = True
            break

    tables_out: list[list[list[str]]] = []
    table_borders_out: list[dict[str, dict[str, Any]]] = []
    if include_tables:
        for table in doc.tables[:50]:
            rows = [[cell.text.strip() for cell in row.cells] for row in table.rows]
            tables_out.append(rows)
            borders_map: dict[str, dict[str, Any]] = {}
            try:
                tbl_pr_element = table._tbl.tblPr
                tbl_borders_element = (
                    tbl_pr_element.find(qn("w:tblBorders")) if tbl_pr_element is not None else None
                )
                if tbl_borders_element is not None:
                    side_map = {
                        "top": "top",
                        "left": "left",
                        "bottom": "bottom",
                        "right": "right",
                        "insideH": "inside_horizontal",
                        "insideV": "inside_vertical",
                    }
                    for child in list(tbl_borders_element):
                        local_name = child.tag.split("}")[-1]
                        side_name = side_map.get(local_name)
                        if side_name is None:
                            continue
                        border_val = child.get(qn("w:val"))
                        if not border_val:
                            continue
                        if border_val.lower() in {"nil", "none"}:
                            borders_map[side_name] = {"style": "none"}
                            continue
                        side_info: dict[str, Any] = {"style": border_val}
                        size_raw = child.get(qn("w:sz"))
                        if size_raw:
                            try:
                                side_info["size"] = round(int(size_raw) / 8, 2)
                            except (TypeError, ValueError):
                                pass
                        color_raw = child.get(qn("w:color"))
                        side_info["color"] = (color_raw or "auto").upper()
                        space_raw = child.get(qn("w:space"))
                        if space_raw:
                            try:
                                side_info["space"] = int(space_raw)
                            except (TypeError, ValueError):
                                pass
                        borders_map[side_name] = side_info
            except Exception:  # noqa: BLE001
                borders_map = {}
            table_borders_out.append(borders_map)

    images_out: list[dict[str, Any]] = []
    for shape_index, shape in enumerate(doc.inline_shapes):
        try:
            width_cm = round(shape.width / 360000, 2)
            height_cm = round(shape.height / 360000, 2)
        except Exception:  # noqa: BLE001
            width_cm = None
            height_cm = None
        crop_out = {"left": 0.0, "right": 0.0, "top": 0.0, "bottom": 0.0}
        try:
            crop_nodes = shape._inline.xpath(".//a:srcRect")
            if crop_nodes:
                crop_node = crop_nodes[0]
                for attr, side in (("l", "left"), ("r", "right"), ("t", "top"), ("b", "bottom")):
                    raw_crop = crop_node.get(attr)
                    if raw_crop is not None:
                        crop_out[side] = round(int(raw_crop) / 1000.0, 2)
        except Exception:  # noqa: BLE001
            pass
        images_out.append(
            {"index": shape_index, "width_cm": width_cm, "height_cm": height_cm, "crop": crop_out}
        )

    def section_cm(value: Any) -> float | None:
        if value is None:
            return None
        try:
            return round(float(value.cm), 2)
        except Exception:  # noqa: BLE001
            return None

    paper_dimensions = {
        "A4": (21.0, 29.7),
        "A3": (29.7, 42.0),
        "A5": (14.8, 21.0),
        "B5": (17.6, 25.0),
        "Letter": (21.59, 27.94),
    }

    def word_section_text_columns(section: Any) -> dict[str, Any]:
        from docx.oxml.ns import qn

        cols = section._sectPr.find(qn("w:cols"))
        if cols is None:
            return {"count": 1, "spacing_cm": 1.27, "separator": False}
        raw_count = cols.get(qn("w:num"))
        try:
            count = max(1, int(raw_count)) if raw_count is not None else 1
        except (TypeError, ValueError):
            count = 1
        raw_space = cols.get(qn("w:space"))
        spacing_cm = 1.27
        if raw_space is not None:
            try:
                spacing_cm = round(int(raw_space) * 2.54 / 1440, 2)
            except (TypeError, ValueError):
                pass
        separator = count > 1 and cols.get(qn("w:sep")) in {"1", "true", "on"}
        return {"count": count, "spacing_cm": spacing_cm, "separator": separator}

    def word_section_page_number(section: Any) -> tuple[str, int | None]:
        from docx.oxml.ns import qn

        pg_num = section._sectPr.find(qn("w:pgNumType"))
        raw_fmt = pg_num.get(qn("w:fmt")) if pg_num is not None else None
        fmt_map = {
            "decimal": "decimal",
            "lowerRoman": "lower_roman",
            "upperRoman": "upper_roman",
            "lowerLetter": "lower_letter",
            "upperLetter": "upper_letter",
        }
        page_format = fmt_map.get(raw_fmt or "", raw_fmt or "decimal")
        raw_start = pg_num.get(qn("w:start")) if pg_num is not None else None
        page_start: int | None = None
        if raw_start is not None:
            try:
                page_start = int(raw_start)
            except (TypeError, ValueError):
                page_start = None
        return page_format, page_start

    sections_out: list[dict[str, Any]] = []
    section_start_names = {
        "CONTINUOUS": "continuous",
        "NEW_COLUMN": "new_column",
        "NEW_PAGE": "next_page",
        "EVEN_PAGE": "even_page",
        "ODD_PAGE": "odd_page",
    }
    odd_and_even_pages = False
    try:
        odd_and_even_pages = bool(doc.settings.odd_and_even_pages_header_footer)
    except Exception:  # noqa: BLE001
        odd_and_even_pages = False
    for section_index, section in enumerate(doc.sections):
        width_cm = section_cm(section.page_width)
        height_cm = section_cm(section.page_height)
        paper_name = ""
        if width_cm is not None and height_cm is not None:
            short_side, long_side = sorted((width_cm, height_cm))
            for name, (paper_width, paper_height) in paper_dimensions.items():
                if (
                    abs(short_side - min(paper_width, paper_height)) <= 0.2
                    and abs(long_side - max(paper_width, paper_height)) <= 0.2
                ):
                    paper_name = name
                    break
        try:
            header_linked = bool(section.header.is_linked_to_previous)
            footer_linked = bool(section.footer.is_linked_to_previous)
        except Exception:  # noqa: BLE001
            header_linked = False
            footer_linked = False
        page_number_format, page_number_start = word_section_page_number(section)
        different_first_page = bool(section.different_first_page_header_footer)
        first_page_header_text = ""
        first_page_footer_text = ""
        if different_first_page:
            try:
                first_page_header_text = _word_story_text(section.first_page_header)
                first_page_footer_text = _word_story_text(section.first_page_footer)
            except Exception:  # noqa: BLE001
                first_page_header_text = ""
                first_page_footer_text = ""
        even_page_header_text = ""
        even_page_footer_text = ""
        if odd_and_even_pages:
            try:
                even_page_header_text = _word_story_text(section.even_page_header)
                even_page_footer_text = _word_story_text(section.even_page_footer)
            except Exception:  # noqa: BLE001
                even_page_header_text = ""
                even_page_footer_text = ""
        section_page_borders: dict[str, dict[str, Any]] = {}
        section_page_border_offset = ""
        try:
            sect_pr_element = section._sectPr
            pg_borders_element = sect_pr_element.find(qn("w:pgBorders"))
            if pg_borders_element is not None:
                raw_offset = pg_borders_element.get(qn("w:offsetFrom"))
                if raw_offset:
                    section_page_border_offset = raw_offset
                for border_side in ("top", "left", "bottom", "right"):
                    side_element = pg_borders_element.find(qn(f"w:{border_side}"))
                    if side_element is None:
                        continue
                    border_val = side_element.get(qn("w:val"))
                    if not border_val or border_val.lower() in {"nil", "none"}:
                        continue
                    side_info: dict[str, Any] = {"style": border_val}
                    size_raw = side_element.get(qn("w:sz"))
                    if size_raw:
                        try:
                            side_info["size"] = round(int(size_raw) / 8, 2)
                        except (TypeError, ValueError):
                            pass
                    side_info["color"] = (side_element.get(qn("w:color")) or "auto").upper()
                    space_raw = side_element.get(qn("w:space"))
                    if space_raw:
                        try:
                            side_info["space"] = int(space_raw)
                        except (TypeError, ValueError):
                            pass
                    section_page_borders[border_side] = side_info
        except Exception:  # noqa: BLE001
            section_page_borders = {}
        section_info: dict[str, Any] = {
            "section": section_index + 1,
            "start_type": section_start_names.get(
                getattr(section.start_type, "name", ""), "next_page"
            ),
            "page_number_format": page_number_format,
            "page_number_start": page_number_start,
            "paper": paper_name,
            "orientation": "landscape"
            if section.orientation == WD_ORIENT.LANDSCAPE
            else "portrait",
            "page_width_cm": width_cm,
            "page_height_cm": height_cm,
            "margins": {
                "top": section_cm(section.top_margin),
                "bottom": section_cm(section.bottom_margin),
                "left": section_cm(section.left_margin),
                "right": section_cm(section.right_margin),
            },
            "header_distance_cm": section_cm(section.header_distance),
            "footer_distance_cm": section_cm(section.footer_distance),
            "header_text": _word_story_text(section.header),
            "footer_text": _word_story_text(section.footer),
            "header_image_count": _word_story_image_count(section.header),
            "footer_image_count": _word_story_image_count(section.footer),
            "different_first_page": different_first_page,
            "first_page_header_text": first_page_header_text,
            "first_page_footer_text": first_page_footer_text,
            "even_page_header_text": even_page_header_text,
            "even_page_footer_text": even_page_footer_text,
            "header_linked_to_previous": header_linked,
            "footer_linked_to_previous": footer_linked,
            "text_columns": word_section_text_columns(section),
        }
        if section_page_borders:
            section_info["page_borders"] = section_page_borders
            if section_page_border_offset:
                section_info["page_border_offset_from"] = section_page_border_offset
        sections_out.append(section_info)

    core = doc.core_properties
    properties_out = {
        "title": _as_text(getattr(core, "title", "") or ""),
        "subject": _as_text(getattr(core, "subject", "") or ""),
        "author": _as_text(getattr(core, "author", "") or ""),
        "keywords": _as_text(getattr(core, "keywords", "") or ""),
        "description": _as_text(getattr(core, "comments", "") or ""),
        "category": _as_text(getattr(core, "category", "") or ""),
        "language": _as_text(getattr(core, "language", "") or ""),
        "version": _as_text(getattr(core, "version", "") or ""),
        "last_modified_by": _as_text(getattr(core, "last_modified_by", "") or ""),
    }

    text_all = "\n".join(p["text"] for p in paragraphs)
    page_background = ""
    try:
        background_element = doc.element.find(qn("w:background"))
        if background_element is not None:
            raw_background = background_element.get(qn("w:color"))
            if raw_background and raw_background.lower() != "auto":
                page_background = raw_background.upper()
    except Exception:  # noqa: BLE001
        page_background = ""
    comments_out = _word_comments_out(doc)
    hyperlinks_out = _word_hyperlinks_out(doc)
    return _ok(
        tool,
        file=str(path),
        paragraph_count=len(paragraphs),
        paragraphs=paragraphs,
        tables=tables_out,
        table_borders=table_borders_out,
        table_count=len(doc.tables),
        images=images_out,
        image_count=len(images_out),
        comments=comments_out,
        comment_count=len(comments_out),
        watermarks=_word_watermarks(doc),
        revisions=_word_revisions_out(doc),
        revision_count=len(_word_revisions_out(doc)),
        track_changes=_word_track_changes_enabled(doc),
        footnotes=_word_notes_out(doc, "footnote"),
        endnotes=_word_notes_out(doc, "endnote"),
        footnote_count=len(_word_notes_out(doc, "footnote")),
        endnote_count=len(_word_notes_out(doc, "endnote")),
        table_of_contents=_word_toc_out(doc),
        table_of_contents_count=len(_word_toc_out(doc)),
        hyperlinks=hyperlinks_out,
        hyperlink_count=len(hyperlinks_out),
        properties=properties_out,
        text=text_all,
        page_background=page_background,
        char_count=chars,
        truncated=truncated,
        section_count=len(doc.sections),
        odd_and_even_pages=odd_and_even_pages,
        sections=sections_out,
    )


async def _word_read(arguments: dict[str, Any]) -> dict[str, Any]:
    path, err = _resolve_read_path(arguments, "path", _WORD_EXTS, WORD_READ_TOOL)
    if err:
        return err
    return await asyncio.to_thread(_word_read_sync, path, arguments)


def _word_body_paragraphs(doc: Any) -> list[Any]:
    """与 word_read 对齐：只把非空段落计入操作索引。"""
    return [para for para in doc.paragraphs if para.text.strip()]


def _word_table_grid_entries(table: Any) -> list[list[tuple[Any, int, int, str | None]]]:
    """按逻辑网格解析 Word 表格每行的单元格：返回 (tc, 起始列, 跨列数, 纵向合并模式)。"""
    from docx.oxml.ns import qn

    total_cols = len(table._tbl.tblGrid.findall(qn("w:gridCol")))
    entries_by_row: list[list[tuple[Any, int, int, str | None]]] = []
    for row_index, row in enumerate(table.rows):
        cursor = 0
        entries: list[tuple[Any, int, int, str | None]] = []
        for row_cell_tc in row._tr.tc_lst:
            cell_pr = row_cell_tc.tcPr
            span = 1
            v_merge_mode: str | None = None
            if cell_pr is not None:
                span_elm = cell_pr.find(qn("w:gridSpan"))
                if span_elm is not None:
                    try:
                        span = int(span_elm.get(qn("w:val")) or "1")
                    except (TypeError, ValueError):
                        span = 0
                v_merge_elm = cell_pr.find(qn("w:vMerge"))
                if v_merge_elm is not None:
                    v_merge_mode = v_merge_elm.get(qn("w:val")) or "continue"
            entries.append((row_cell_tc, cursor, span, v_merge_mode))
            cursor += span
        if cursor != total_cols:
            raise ValueError(f"第 {row_index + 1} 行的网格宽度与表格列数不一致")
        entries_by_row.append(entries)
    return entries_by_row


def _word_set_tc_width(tc_element: Any, width_twips: int) -> None:
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn

    if width_twips <= 0:
        return
    cell_pr = tc_element.get_or_add_tcPr()
    tc_w = cell_pr.find(qn("w:tcW"))
    if tc_w is None:
        tc_w = OxmlElement("w:tcW")
        cell_pr.insert(0, tc_w)
    tc_w.set(qn("w:w"), str(int(width_twips)))
    tc_w.set(qn("w:type"), "dxa")


def _word_strip_tc_merge_attrs(tc_element: Any) -> None:
    from docx.oxml.ns import qn

    cell_pr = tc_element.tcPr
    if cell_pr is None:
        return
    for tag_name in ("w:gridSpan", "w:vMerge", "w:hMerge"):
        merge_elm = cell_pr.find(qn(tag_name))
        if merge_elm is not None:
            cell_pr.remove(merge_elm)


def _parse_word_borders(
    raw_borders: Any,
    tool: str,
    op_index: int,
    sides: tuple[str, ...] = ("top", "left", "bottom", "right"),
) -> tuple[dict[str, dict[str, str] | None] | None, dict[str, Any] | None]:
    """解析段落/页面/表格边框参数：side -> 样式属性 或 None（清除），失败返回错误。"""
    if not isinstance(raw_borders, dict) or not raw_borders:
        return None, _error(
            tool, "INVALID_INPUT", f"operations[{op_index}] 的 borders 必须是非空对象", operation=op_index
        )
    side_order = list(sides)
    unknown_sides = set(raw_borders) - set(side_order)
    if unknown_sides:
        return None, _error(
            tool,
            "INVALID_INPUT",
            f"operations[{op_index}] 的 borders 含未知边: {sorted(unknown_sides)}",
            operation=op_index,
        )
    border_styles = {"single", "double", "dashed", "dotted", "thick"}
    parsed: dict[str, dict[str, str] | None] = {}
    for side, raw_spec in raw_borders.items():
        if isinstance(raw_spec, str):
            style_text = raw_spec.strip().lower()
            if style_text in {"none", "nil", "off"}:
                parsed[side] = None
                continue
            if style_text in border_styles:
                parsed[side] = {
                    "val": style_text,
                    "sz": "4",
                    "space": "1",
                    "color": "000000",
                }
                continue
            return None, _error(
                tool,
                "INVALID_INPUT",
                f"operations[{op_index}] 的 borders.{side} 样式仅支持 {', '.join(sorted(border_styles))} 或 none",
                operation=op_index,
            )
        if not isinstance(raw_spec, dict):
            return None, _error(
                tool,
                "INVALID_INPUT",
                f"operations[{op_index}] 的 borders.{side} 必须是对象或 none",
                operation=op_index,
            )
        unknown_keys = set(raw_spec) - {"style", "size", "color", "space"}
        if unknown_keys:
            return None, _error(
                tool,
                "INVALID_INPUT",
                f"operations[{op_index}] 的 borders.{side} 含未知字段: {sorted(unknown_keys)}",
                operation=op_index,
            )
        style_text = _as_text(raw_spec.get("style") or "single").strip().lower()
        if style_text in {"none", "nil", "off"}:
            parsed[side] = None
            continue
        if style_text not in border_styles:
            return None, _error(
                tool,
                "INVALID_INPUT",
                f"operations[{op_index}] 的 borders.{side}.style 仅支持 {', '.join(sorted(border_styles))} 或 none",
                operation=op_index,
            )
        size_pt = 0.5
        if raw_spec.get("size") is not None:
            raw_size = raw_spec.get("size")
            if isinstance(raw_size, bool):
                return None, _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 borders.{side}.size 必须是数字（磅）",
                    operation=op_index,
                )
            try:
                size_pt = float(raw_size)
            except (TypeError, ValueError, OverflowError):
                return None, _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 borders.{side}.size 必须是数字（磅）",
                    operation=op_index,
                )
            if size_pt != size_pt or size_pt < 0.25 or size_pt > 6:
                return None, _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"operations[{op_index}] 的 borders.{side}.size 需在 0.25-6 磅之间",
                    operation=op_index,
                )
        color_hex = "000000"
        if raw_spec.get("color") is not None:
            color_hex = _as_text(raw_spec.get("color")).strip().lstrip("#").upper()
            if not re.fullmatch(r"[0-9A-F]{6}", color_hex):
                return None, _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 borders.{side}.color 必须是 6 位十六进制颜色",
                    operation=op_index,
                )
        border_space = 1
        if raw_spec.get("space") is not None:
            raw_space = raw_spec.get("space")
            if isinstance(raw_space, bool):
                return None, _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 borders.{side}.space 必须是 0-31 的整数",
                    operation=op_index,
                )
            try:
                border_space = int(raw_space)
            except (TypeError, ValueError, OverflowError):
                return None, _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 borders.{side}.space 必须是 0-31 的整数",
                    operation=op_index,
                )
            if isinstance(raw_space, float) and raw_space != border_space:
                return None, _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 borders.{side}.space 必须是 0-31 的整数",
                    operation=op_index,
                )
            if border_space < 0 or border_space > 31:
                return None, _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"operations[{op_index}] 的 borders.{side}.space 需在 0-31 之间",
                    operation=op_index,
                )
        parsed[side] = {
            "val": style_text,
            "sz": str(max(2, min(48, int(round(size_pt * 8))))),
            "space": str(border_space),
            "color": color_hex,
        }
    return parsed, None


def _word_resolve_style(doc: Any, raw: Any) -> tuple[str | None, str | None]:
    name = _as_text(raw).strip()
    if not name:
        return None, None
    try:
        doc.styles[name]
    except KeyError:
        return None, f"未知段落样式: {name}"
    return name, None


def _set_word_paragraph_text(para: Any, text: str) -> None:
    """替换整段文字，尽量保留首个 run 的字体格式。"""
    from docx.oxml.ns import qn

    p = para._p
    for hyperlink in p.findall(qn("w:hyperlink")):
        p.remove(hyperlink)
    runs = para.runs
    if runs:
        first = runs[0]
        first.text = text
        for run in runs[1:]:
            run._element.getparent().remove(run._element)
    elif text:
        para.add_run(text)


def _set_word_cell_text(cell: Any, text: str) -> None:
    lines = text.split("\n")
    first = cell.paragraphs[0]
    style = first.style.name if first.style else ""
    _set_word_paragraph_text(first, lines[0])
    for extra in cell.paragraphs[1:]:
        extra._element.getparent().remove(extra._element)
    for line in lines[1:]:
        para = cell.add_paragraph()
        if style:
            try:
                para.style = style
            except KeyError:
                pass
        _set_word_paragraph_text(para, line)


def _word_edit_sync(path: Path, arguments: dict[str, Any]) -> dict[str, Any]:
    from docx import Document

    tool = WORD_EDIT_TOOL
    raw_operations = _as_list(arguments.get("operations"))
    if not raw_operations:
        return _error(tool, "INVALID_INPUT", "operations 必须是非空数组")
    if len(raw_operations) > 200:
        return _error(tool, "TOO_MANY_OPERATIONS", "单次最多 200 个编辑操作，请分批修改")
    try:
        doc = Document(str(path))
    except Exception as exc:  # noqa: BLE001
        return _error(tool, "READ_FAILED", f"Word 读取失败: {exc}")

    applied = 0
    replaced_total = 0
    page_setups_total = 0
    section_columns_total = 0
    section_breaks_total = 0
    images_added = 0
    images_deleted = 0
    images_resized = 0
    images_cropped = 0
    comments_added = 0
    comments_deleted = 0
    comments_updated = 0
    comments_replied = 0
    comments_resolved = 0
    hyperlinks_deleted = 0
    paragraph_shadings = 0
    paragraph_borders = 0
    page_borders = 0
    page_backgrounds = 0
    watermarks_set = 0
    revisions_accepted = 0
    revisions_rejected = 0
    tracked_replacements = 0
    compare_inserted = 0
    compare_deleted = 0
    compare_unchanged = 0
    track_changes_updated = 0
    footnotes_added = 0
    endnotes_added = 0
    footnotes_updated = 0
    endnotes_updated = 0
    footnotes_deleted = 0
    endnotes_deleted = 0
    table_of_contents_inserted = 0
    table_cells_merged = 0
    table_cells_split = 0
    header_footer_images_set = 0

    def word_image_at(raw_index: Any, operation_index: int) -> tuple[Any | None, dict[str, Any] | None]:
        if raw_index is None:
            return None, _error(
                tool,
                "INVALID_INPUT",
                f"operations[{operation_index}] 缺少整数 index",
                operation=operation_index,
            )
        if isinstance(raw_index, bool):
            return None, _error(
                tool,
                "INVALID_INPUT",
                f"operations[{operation_index}] 的 index 必须是整数",
                operation=operation_index,
            )
        try:
            image_index = int(raw_index)
        except (TypeError, ValueError):
            return None, _error(
                tool,
                "INVALID_INPUT",
                f"operations[{operation_index}] 的 index 必须是整数",
                operation=operation_index,
            )
        if isinstance(raw_index, float) and raw_index != image_index:
            return None, _error(
                tool,
                "INVALID_INPUT",
                f"operations[{operation_index}] 的 index 必须是整数",
                operation=operation_index,
            )
        inline_shapes = list(doc.inline_shapes)
        if image_index < 0 or image_index >= len(inline_shapes):
            return None, _error(
                tool,
                "INDEX_OUT_OF_RANGE",
                f"operations[{operation_index}] 的图片索引超出范围（当前共 {len(inline_shapes)} 张）",
                operation=operation_index,
            )
        return inline_shapes[image_index], None

    for op_index, raw_op in enumerate(raw_operations):
        if not isinstance(raw_op, dict):
            return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 不是对象")
        op = _as_text(raw_op.get("op")).strip().lower()
        if op in {"replace_paragraph", "insert_paragraph", "append_paragraph"}:
            text = _as_text(raw_op.get("text"))
            if op != "append_paragraph" and not text.strip():
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 缺少 text", operation=op_index)
            style, style_err = _word_resolve_style(doc, raw_op.get("style"))
            if style_err:
                return _error(tool, "INVALID_INPUT", style_err, operation=op_index)
            paragraphs = _word_body_paragraphs(doc)
            if op == "append_paragraph":
                doc.add_paragraph(text, style=style)
            else:
                raw_index = raw_op.get("index")
                try:
                    index = int(raw_index)
                except (TypeError, ValueError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 index", operation=op_index
                    )
                if op == "replace_paragraph":
                    if index < 0 or index >= len(paragraphs):
                        return _error(
                            tool,
                            "INDEX_OUT_OF_RANGE",
                            f"段落索引 {index} 超出范围（当前非空段落数 {len(paragraphs)}）",
                            operation=op_index,
                        )
                    target = paragraphs[index]
                    _set_word_paragraph_text(target, text)
                    if style:
                        target.style = style
                elif index >= len(paragraphs):
                    doc.add_paragraph(text, style=style)
                elif index <= 0:
                    paragraphs[0].insert_paragraph_before(text, style=style)
                else:
                    paragraphs[index].insert_paragraph_before(text, style=style)
        elif op == "replace_text":
            find = _as_text(raw_op.get("find"))
            if not find:
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 缺少 find", operation=op_index)
            replacement = _as_text(raw_op.get("replace")) if raw_op.get("replace") is not None else ""
            scope = _as_text(raw_op.get("scope") or "all").strip().lower()
            if scope not in {"all", "body", "tables"}:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 scope 仅支持 all/body/tables", operation=op_index
                )
            replaced_count = 0

            def replace_in_paragraph(para: Any) -> None:
                nonlocal replaced_count
                text = para.text
                if find not in text:
                    return
                replaced_count += _word_replace_paragraph_text_preserve(para, find, replacement)

            if scope in {"all", "body"}:
                for para in doc.paragraphs:
                    replace_in_paragraph(para)
            if scope in {"all", "tables"}:
                seen: set[Any] = set()
                for table in doc.tables:
                    for row in table.rows:
                        for cell in row.cells:
                            for para in cell.paragraphs:
                                key = para._p
                                if key in seen:
                                    continue
                                seen.add(key)
                                replace_in_paragraph(para)
            replaced_total += replaced_count
        elif op == "add_table":
            headers_raw = raw_op.get("headers") or []
            rows_raw = raw_op.get("rows") or []
            if not isinstance(headers_raw, list) or not isinstance(rows_raw, list):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 headers/rows 必须是数组", operation=op_index
                )
            headers = [_as_text(value) for value in headers_raw]
            rows: list[list[Any]] = []
            for row in rows_raw:
                if not isinstance(row, list):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 rows 每行必须是数组", operation=op_index
                    )
                rows.append([_as_text(value) for value in row])
            if not headers and not rows:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 add_table 至少提供 headers 或 rows", operation=op_index
                )
            cols = max([len(headers)] + [len(row) for row in rows] + [1])
            total_rows = len(rows) + (1 if headers else 0)
            if cols > 50 or total_rows > 500:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的表格最多 50 列、500 行", operation=op_index
                )
            table = doc.add_table(rows=total_rows, cols=cols)
            _apply_word_table_style(table, headers, rows)
        elif op == "set_paragraph_style":
            from docx.enum.text import WD_ALIGN_PARAGRAPH
            from docx.oxml.ns import qn
            from docx.shared import Pt, RGBColor

            style_keys = (
                "style",
                "bold",
                "italic",
                "underline",
                "font_size",
                "font_color",
                "font_name",
                "align",
                "line_spacing",
                "space_before",
                "space_after",
                "first_line_indent",
                "left_indent",
                "keep_with_next",
                "page_break_before",
            )
            if not any(raw_op.get(key) is not None for key in style_keys):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 至少提供一个样式字段", operation=op_index
                )
            style_name, style_err = _word_resolve_style(doc, raw_op.get("style"))
            if style_err:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] {style_err}", operation=op_index
                )
            if "style" in raw_op and raw_op.get("style") is not None and not style_name:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 style 不能为空", operation=op_index
                )
            try:
                index = int(raw_op.get("index"))
            except (TypeError, ValueError):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 index", operation=op_index
                )
            paragraphs = _word_body_paragraphs(doc)
            if index < 0 or index >= len(paragraphs):
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"段落索引 {index} 超出范围（当前非空段落数 {len(paragraphs)}）",
                    operation=op_index,
                )
            bold = raw_op.get("bold")
            if bold is not None and not isinstance(bold, bool):
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的 bold 必须是布尔值", operation=op_index)
            italic = raw_op.get("italic")
            if italic is not None and not isinstance(italic, bool):
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的 italic 必须是布尔值", operation=op_index)
            underline = raw_op.get("underline")
            if underline is not None and not isinstance(underline, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 underline 必须是布尔值", operation=op_index
                )
            font_size: float | None = None
            if raw_op.get("font_size") is not None:
                if isinstance(raw_op.get("font_size"), bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 font_size 必须是数字", operation=op_index
                    )
                try:
                    font_size = float(raw_op.get("font_size"))
                except (TypeError, ValueError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 font_size 必须是数字", operation=op_index
                    )
                if font_size != font_size or font_size < 6 or font_size > 96:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 font_size 需在 6-96 之间", operation=op_index
                    )
            font_color: str | None = None
            if raw_op.get("font_color") is not None:
                font_color = _as_text(raw_op.get("font_color")).strip().lstrip("#").upper()
                if not re.fullmatch(r"[0-9A-F]{6}", font_color):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 font_color 必须是 6 位十六进制颜色",
                        operation=op_index,
                    )
            font_name: str | None = None
            if raw_op.get("font_name") is not None:
                font_name = _as_text(raw_op.get("font_name")).strip()
                if not font_name or len(font_name) > 64:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 font_name 不能为空且不超过 64 字", operation=op_index
                    )
            align_map = {
                "left": WD_ALIGN_PARAGRAPH.LEFT,
                "center": WD_ALIGN_PARAGRAPH.CENTER,
                "right": WD_ALIGN_PARAGRAPH.RIGHT,
                "justify": WD_ALIGN_PARAGRAPH.JUSTIFY,
            }
            raw_align: str | None = None
            if raw_op.get("align") is not None:
                raw_align = _as_text(raw_op.get("align")).strip().lower()
                if raw_align not in align_map:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 align 仅支持 left/center/right/justify",
                        operation=op_index,
                    )

            def parse_pt_style(key: str, min_value: float, max_value: float) -> tuple[float | None, dict[str, Any] | None]:
                if raw_op.get(key) is None:
                    return None, None
                raw_value = raw_op.get(key)
                if isinstance(raw_value, bool):
                    return None, _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是数字", operation=op_index
                    )
                try:
                    value = float(raw_value)
                except (TypeError, ValueError, OverflowError):
                    return None, _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是数字", operation=op_index
                    )
                if value != value or value in (float("inf"), float("-inf")):
                    return None, _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是数字", operation=op_index
                    )
                if value < min_value or value > max_value:
                    return None, _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的 {key} 需在 {min_value:g}-{max_value:g} 之间",
                        operation=op_index,
                    )
                return value, None

            line_spacing, err = parse_pt_style("line_spacing", 0.5, 5)
            if err:
                return err
            space_before, err = parse_pt_style("space_before", 0, 200)
            if err:
                return err
            space_after, err = parse_pt_style("space_after", 0, 200)
            if err:
                return err
            first_line_indent, err = parse_pt_style("first_line_indent", 0, 200)
            if err:
                return err
            left_indent, err = parse_pt_style("left_indent", 0, 200)
            if err:
                return err
            keep_with_next: bool | None = None
            page_break_before: bool | None = None
            for bool_key in ("keep_with_next", "page_break_before"):
                if raw_op.get(bool_key) is not None:
                    if not isinstance(raw_op.get(bool_key), bool):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 {bool_key} 必须是布尔值",
                            operation=op_index,
                        )
                    if bool_key == "keep_with_next":
                        keep_with_next = raw_op.get(bool_key)
                    else:
                        page_break_before = raw_op.get(bool_key)
            target = paragraphs[index]
            if style_name:
                target.style = doc.styles[style_name]
            runs = list(target.runs)
            if not runs:
                runs = [target.add_run("")]
            for run in runs:
                if font_name:
                    run.font.name = font_name
                    _rpr_fonts(run._element).set(qn("w:eastAsia"), font_name)
                if font_size is not None:
                    run.font.size = Pt(font_size)
                if bold is not None:
                    run.font.bold = bold
                if italic is not None:
                    run.font.italic = italic
                if underline is not None:
                    run.font.underline = underline
                if font_color:
                    run.font.color.rgb = RGBColor.from_string(font_color)
            if raw_align:
                target.alignment = align_map[raw_align]
            paragraph_format = target.paragraph_format
            if line_spacing is not None:
                paragraph_format.line_spacing = line_spacing
            if space_before is not None:
                paragraph_format.space_before = Pt(space_before)
            if space_after is not None:
                paragraph_format.space_after = Pt(space_after)
            if first_line_indent is not None:
                paragraph_format.first_line_indent = Pt(first_line_indent)
            if left_indent is not None:
                paragraph_format.left_indent = Pt(left_indent)
            if keep_with_next is not None:
                paragraph_format.keep_with_next = keep_with_next
            if page_break_before is not None:
                paragraph_format.page_break_before = page_break_before
        elif op == "delete_paragraph":
            paragraphs = _word_body_paragraphs(doc)
            try:
                index = int(raw_op.get("index"))
            except (TypeError, ValueError):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 index", operation=op_index
                )
            if index < 0 or index >= len(paragraphs):
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"段落索引 {index} 超出范围（当前非空段落数 {len(paragraphs)}）",
                    operation=op_index,
                )
            element = paragraphs[index]._element
            element.getparent().remove(element)
        elif op == "add_hyperlink":
            from docx.opc.constants import RELATIONSHIP_TYPE as RT
            from docx.oxml import OxmlElement
            from docx.oxml.ns import qn

            url = _as_text(raw_op.get("url")).strip()
            if (
                not url
                or len(url) > 2000
                or not (
                    re.match(r"^https?://[^\s]+$", url, re.IGNORECASE)
                    or re.match(r"^mailto:[^\s]+@[^\s]+$", url, re.IGNORECASE)
                )
            ):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 url 必须是 http://、https:// 或 mailto: 开头的有效链接且不超过 2000 字",
                    operation=op_index,
                )
            link_text = (
                _as_text(raw_op.get("text"))
                if raw_op.get("text") is not None
                else url
            )
            if not link_text.strip() or len(link_text) > 500:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的链接文字不能为空且不超过 500 字",
                    operation=op_index,
                )
            if raw_op.get("index") is not None:
                if isinstance(raw_op.get("index"), bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 index 必须是整数", operation=op_index
                    )
                try:
                    link_index = int(raw_op.get("index"))
                except (TypeError, ValueError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 index 必须是整数", operation=op_index
                    )
                paragraphs = _word_body_paragraphs(doc)
                if link_index < 0 or link_index >= len(paragraphs):
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"段落索引 {link_index} 超出范围（当前非空段落数 {len(paragraphs)}）",
                        operation=op_index,
                    )
                target_paragraph = paragraphs[link_index]
            else:
                target_paragraph = doc.add_paragraph()
            relationship_id = target_paragraph.part.relate_to(url, RT.HYPERLINK, is_external=True)
            hyperlink = OxmlElement("w:hyperlink")
            hyperlink.set(qn("r:id"), relationship_id)
            hyperlink.set(qn("w:history"), "1")
            run = OxmlElement("w:r")
            run_props = OxmlElement("w:rPr")
            color = OxmlElement("w:color")
            color.set(qn("w:val"), "0563C1")
            run_props.append(color)
            underline = OxmlElement("w:u")
            underline.set(qn("w:val"), "single")
            run_props.append(underline)
            run.append(run_props)
            text_element = OxmlElement("w:t")
            text_element.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
            text_element.text = link_text
            run.append(text_element)
            hyperlink.append(run)
            target_paragraph._p.append(hyperlink)
        elif op == "insert_table_of_contents":
            from docx.oxml import OxmlElement
            from docx.oxml.ns import qn

            levels = 3
            if raw_op.get("levels") is not None:
                raw_levels = raw_op.get("levels")
                if isinstance(raw_levels, bool) or not isinstance(raw_levels, (int, float)):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 levels 必须是 1-6 的整数", operation=op_index
                    )
                try:
                    levels = int(raw_levels)
                except (TypeError, ValueError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 levels 必须是 1-6 的整数", operation=op_index
                    )
                if isinstance(raw_levels, float) and raw_levels != levels:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 levels 必须是 1-6 的整数", operation=op_index
                    )
                if levels < 1 or levels > 6:
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的 levels 需在 1-6 之间",
                        operation=op_index,
                    )
            if "title" in raw_op and raw_op.get("title") is not None:
                toc_title = _as_text(raw_op.get("title")).strip()
            else:
                toc_title = "目录"
            if len(toc_title) > 100:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的目录标题不能超过 100 字", operation=op_index
                )
            paragraphs = _word_body_paragraphs(doc)
            toc_index: int | None = None
            if raw_op.get("index") is not None:
                raw_index = raw_op.get("index")
                if isinstance(raw_index, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 index 必须是整数", operation=op_index
                    )
                try:
                    toc_index = int(raw_index)
                except (TypeError, ValueError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 index 必须是整数", operation=op_index
                    )
                if isinstance(raw_index, float) and raw_index != toc_index:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 index 必须是整数", operation=op_index
                    )
                if toc_index < 0 or toc_index > len(paragraphs):
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的目录插入位置 {toc_index} 超出范围（当前非空段落数 {len(paragraphs)}）",
                        operation=op_index,
                    )

            def make_toc_text_run(text: str, *, bold: bool = False, size_half_points: int = 0) -> Any:
                run_elm = OxmlElement("w:r")
                if bold or size_half_points:
                    rpr_elm = OxmlElement("w:rPr")
                    if bold:
                        rpr_elm.append(OxmlElement("w:b"))
                    if size_half_points:
                        sz_elm = OxmlElement("w:sz")
                        sz_elm.set(qn("w:val"), str(size_half_points))
                        rpr_elm.append(sz_elm)
                        sz_cs_elm = OxmlElement("w:szCs")
                        sz_cs_elm.set(qn("w:val"), str(size_half_points))
                        rpr_elm.append(sz_cs_elm)
                    run_elm.append(rpr_elm)
                text_elm = OxmlElement("w:t")
                text_elm.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
                text_elm.text = text
                run_elm.append(text_elm)
                return run_elm

            created_paragraphs: list[Any] = []
            if toc_title:
                title_p = OxmlElement("w:p")
                title_ppr = OxmlElement("w:pPr")
                title_jc = OxmlElement("w:jc")
                title_jc.set(qn("w:val"), "center")
                title_ppr.append(title_jc)
                title_p.append(title_ppr)
                title_p.append(make_toc_text_run(toc_title, bold=True, size_half_points=32))
                created_paragraphs.append(title_p)
            field_p = OxmlElement("w:p")
            begin_run = OxmlElement("w:r")
            begin_char = OxmlElement("w:fldChar")
            begin_char.set(qn("w:fldCharType"), "begin")
            begin_char.set(qn("w:dirty"), "true")
            begin_run.append(begin_char)
            field_p.append(begin_run)
            instr_run = OxmlElement("w:r")
            instr_elm = OxmlElement("w:instrText")
            instr_elm.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
            instr_elm.text = f' TOC \\o "1-{levels}" \\h \\z \\u '
            instr_run.append(instr_elm)
            field_p.append(instr_run)
            separate_run = OxmlElement("w:r")
            separate_char = OxmlElement("w:fldChar")
            separate_char.set(qn("w:fldCharType"), "separate")
            separate_run.append(separate_char)
            field_p.append(separate_run)
            field_p.append(make_toc_text_run("（目录将在打开文档时自动更新）"))
            end_run = OxmlElement("w:r")
            end_char = OxmlElement("w:fldChar")
            end_char.set(qn("w:fldCharType"), "end")
            end_run.append(end_char)
            field_p.append(end_run)
            created_paragraphs.append(field_p)
            body_elm = doc.element.body
            if toc_index is not None and toc_index < len(paragraphs):
                anchor_elm = paragraphs[toc_index]._p
                for created_elm in created_paragraphs:
                    anchor_elm.addprevious(created_elm)
            else:
                sect_pr = body_elm.find(qn("w:sectPr"))
                for created_elm in created_paragraphs:
                    if sect_pr is not None:
                        sect_pr.addprevious(created_elm)
                    else:
                        body_elm.append(created_elm)
            settings_elm = doc.settings.element
            update_fields = settings_elm.find(qn("w:updateFields"))
            if update_fields is None:
                update_fields = OxmlElement("w:updateFields")
                settings_elm.append(update_fields)
            update_fields.set(qn("w:val"), "true")
            table_of_contents_inserted += 1
        elif op == "insert_page_break":
            from docx.enum.text import WD_BREAK

            paragraphs = _word_body_paragraphs(doc)
            if raw_op.get("index") is not None:
                raw_index = raw_op.get("index")
                if isinstance(raw_index, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 index 必须是整数", operation=op_index
                    )
                try:
                    break_index = int(raw_index)
                except (TypeError, ValueError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 index 必须是整数", operation=op_index
                    )
                if break_index < 0 or break_index > len(paragraphs):
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"分页位置 {break_index} 超出范围（当前非空段落数 {len(paragraphs)}，可传 0-{len(paragraphs)}）",
                        operation=op_index,
                    )
                if break_index < len(paragraphs):
                    break_para = paragraphs[break_index].insert_paragraph_before()
                else:
                    break_para = doc.add_paragraph()
            else:
                break_para = doc.add_paragraph()
            break_para.add_run().add_break(WD_BREAK.PAGE)
        elif op == "delete_table":
            raw_table = raw_op.get("table")
            if isinstance(raw_table, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 table 必须是整数", operation=op_index
                )
            try:
                table_index = int(raw_table)
            except (TypeError, ValueError):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 table", operation=op_index
                )
            if table_index < 0 or table_index >= len(doc.tables):
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"表格索引 {table_index} 超出范围（当前表格数 {len(doc.tables)}）",
                    operation=op_index,
                )
            table_element = doc.tables[table_index]._element
            table_element.getparent().remove(table_element)
        elif op in {
            "replace_table_cell",
            "append_table_row",
            "insert_table_row",
            "delete_table_row",
            "delete_table_column",
            "merge_table_cells",
            "split_table_cells",
            "add_table_column",
            "set_table_cell_style",
            "set_table_cell_borders",
            "set_table_borders",
            "set_table_column_width",
            "set_table_row_height",
            "set_table_alignment",
            "set_table_cell_margins",
            "set_table_row_properties",
        }:
            try:
                table_index = int(raw_op.get("table"))
            except (TypeError, ValueError):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 table", operation=op_index
                )
            if table_index < 0 or table_index >= len(doc.tables):
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"表格索引 {table_index} 超出范围（当前表格数 {len(doc.tables)}）",
                    operation=op_index,
                )
            table = doc.tables[table_index]
            if op == "replace_table_cell":
                try:
                    row = int(raw_op.get("row"))
                    col = int(raw_op.get("col"))
                except (TypeError, ValueError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 row/col", operation=op_index
                    )
                if row < 0 or row >= len(table.rows) or col < 0 or col >= len(table.columns):
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"单元格 ({row}, {col}) 超出表格 {len(table.rows)}×{len(table.columns)} 范围",
                        operation=op_index,
                    )
                _set_word_cell_text(table.cell(row, col), _as_text(raw_op.get("text")))
            elif op in {"append_table_row", "insert_table_row"}:
                values = _as_list(raw_op.get("values"))
                if values is None or len(values) > len(table.columns):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"values 必须是数组且不超过表格列数 {len(table.columns)}",
                        operation=op_index,
                    )
                if op == "insert_table_row":
                    try:
                        row_index = int(raw_op.get("row"))
                    except (TypeError, ValueError):
                        return _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 row", operation=op_index
                        )
                    old_rows = len(table.rows)
                    if row_index < 0 or row_index > old_rows:
                        return _error(
                            tool,
                            "INDEX_OUT_OF_RANGE",
                            f"插入行位置 {row_index} 超出范围（当前共 {old_rows} 行）",
                            operation=op_index,
                        )
                row_obj = table.add_row()
                if op == "insert_table_row" and row_index < old_rows:
                    table.rows[row_index]._tr.addprevious(row_obj._tr)
                for col, value in enumerate(values):
                    _set_word_cell_text(row_obj.cells[col], _as_text(value))
            elif op == "delete_table_row":
                try:
                    row_index = int(raw_op.get("row"))
                except (TypeError, ValueError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 row", operation=op_index
                    )
                if row_index < 0 or row_index >= len(table.rows):
                    return _error(
                        tool, "INDEX_OUT_OF_RANGE", f"行索引 {row_index} 超出范围", operation=op_index
                    )
                if len(table.rows) <= 1:
                    return _error(tool, "INVALID_INPUT", "表格至少保留一行，不能删除最后一行", operation=op_index)
                tr = table.rows[row_index]._tr
                tr.getparent().remove(tr)
            elif op == "delete_table_column":
                from docx.oxml import OxmlElement
                from docx.oxml.ns import qn

                raw_col_value = raw_op.get("col")
                if isinstance(raw_col_value, bool) or not isinstance(raw_col_value, int):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 col 必须是整数", operation=op_index
                    )
                col_index = raw_col_value
                grid_cols = table._tbl.tblGrid.findall(qn("w:gridCol"))
                total_cols = len(grid_cols)
                if col_index < 0 or col_index >= total_cols:
                    return _error(
                        tool, "INDEX_OUT_OF_RANGE", f"列索引 {col_index} 超出范围", operation=op_index
                    )
                if total_cols <= 1:
                    return _error(tool, "INVALID_INPUT", "表格至少保留一列，不能删除最后一列", operation=op_index)
                try:
                    grid_entries = _word_table_grid_entries(table)
                except ValueError as exc:
                    return _error(tool, "INVALID_INPUT", f"operations[{op_index}] {exc}", operation=op_index)
                grid_widths = [grid_col.get(qn("w:w")) for grid_col in grid_cols]
                filtered_widths = [width for index, width in enumerate(grid_widths) if index != col_index]
                remaining_grid_col = grid_cols[col_index]
                remaining_grid_col.getparent().remove(remaining_grid_col)
                for row_index, row_entries in enumerate(grid_entries):
                    target_entry = next(
                        (
                            entry
                            for entry in row_entries
                            if entry[1] <= col_index < entry[1] + entry[2]
                        ),
                        None,
                    )
                    if target_entry is None:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 第 {row_index + 1} 行找不到待删除列对应的单元格",
                            operation=op_index,
                        )
                    target_tc, target_start, target_span, _ = target_entry
                    if target_span > 1:
                        new_span = target_span - 1
                        cell_pr = target_tc.get_or_add_tcPr()
                        if new_span > 1:
                            grid_span_elm = cell_pr.find(qn("w:gridSpan"))
                            if grid_span_elm is None:
                                grid_span_elm = OxmlElement("w:gridSpan")
                                tc_w = cell_pr.find(qn("w:tcW"))
                                if tc_w is not None:
                                    tc_w.addnext(grid_span_elm)
                                else:
                                    cell_pr.insert(0, grid_span_elm)
                            grid_span_elm.set(qn("w:val"), str(new_span))
                        else:
                            grid_span_elm = cell_pr.find(qn("w:gridSpan"))
                            if grid_span_elm is not None:
                                cell_pr.remove(grid_span_elm)
                    else:
                        parent_row_element = target_tc.getparent()
                        if parent_row_element is not None:
                            parent_row_element.remove(target_tc)
                    rebuilt_entries: list[tuple[Any, int, int, str | None]] = []
                    for entry_tc, entry_start, entry_span, entry_v_mode in row_entries:
                        if entry_tc is target_tc:
                            if target_span <= 1:
                                continue
                            new_start = entry_start if entry_start <= col_index else entry_start - 1
                            new_span_value = entry_span - 1
                            rebuilt_entries.append((entry_tc, new_start, new_span_value, entry_v_mode))
                        elif entry_start > col_index:
                            rebuilt_entries.append((entry_tc, entry_start - 1, entry_span, entry_v_mode))
                        else:
                            rebuilt_entries.append((entry_tc, entry_start, entry_span, entry_v_mode))
                    for entry_tc, new_start, new_span, _ in rebuilt_entries:
                        width_sum = 0
                        for width_index in range(new_start, new_start + new_span):
                            if 0 <= width_index < len(filtered_widths):
                                try:
                                    width_sum += int(filtered_widths[width_index] or "0")
                                except (TypeError, ValueError):
                                    pass
                        _word_set_tc_width(entry_tc, width_sum)
            elif op == "merge_table_cells":
                from docx.oxml import OxmlElement
                from docx.oxml.ns import qn

                raw_values = {}
                for field_name in ("row", "col", "row_span", "col_span"):
                    field_value = raw_op.get(field_name)
                    if field_name in {"row_span", "col_span"} and field_value is None:
                        raw_values[field_name] = 1
                        continue
                    if isinstance(field_value, bool):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 {field_name} 必须是整数",
                            operation=op_index,
                        )
                    try:
                        raw_values[field_name] = int(field_value)
                    except (TypeError, ValueError):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 缺少整数 {field_name}",
                            operation=op_index,
                        )
                    if isinstance(field_value, float) and field_value != raw_values[field_name]:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 {field_name} 必须是整数",
                            operation=op_index,
                        )
                start_row = raw_values["row"]
                start_col = raw_values["col"]
                row_span = raw_values["row_span"]
                col_span = raw_values["col_span"]
                if row_span < 1 or col_span < 1:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 row_span/col_span 必须大于 0",
                        operation=op_index,
                    )
                if row_span == 1 and col_span == 1:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 至少需要合并 2 个单元格",
                        operation=op_index,
                    )
                try:
                    grid_entries = _word_table_grid_entries(table)
                except ValueError as exc:
                    return _error(tool, "INVALID_INPUT", f"operations[{op_index}] {exc}", operation=op_index)
                total_rows = len(grid_entries)
                total_cols = len(table.columns)
                if (
                    start_row < 0
                    or start_col < 0
                    or start_row + row_span > total_rows
                    or start_col + col_span > total_cols
                ):
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 合并区域 ({start_row},{start_col}) 起 {row_span}×{col_span} 超出表格 {total_rows}×{total_cols} 范围",
                        operation=op_index,
                    )
                target_grid_rows = grid_entries[start_row : start_row + row_span]
                for row_entries in target_grid_rows:
                    for cell_tc, entry_col, entry_span, entry_v_mode in row_entries:
                        if entry_col < start_col + col_span and entry_col + entry_span > start_col:
                            if entry_span > 1 or entry_v_mode is not None:
                                return _error(
                                    tool,
                                    "INVALID_INPUT",
                                    f"operations[{op_index}] 合并范围包含已合并单元格，无法合并",
                                    operation=op_index,
                                )

                def cell_has_text(paragraph_elm: Any) -> bool:
                    return bool(
                        "".join(node.text or "" for node in paragraph_elm.iter(qn("w:t"))).strip()
                    )

                primary_cell, _, _, _ = next(
                    entry for entry in target_grid_rows[0] if entry[1] == start_col
                )
                absorbed_cells: list[Any] = []
                for row_offset, row_entries in enumerate(target_grid_rows):
                    for entry_tc, entry_col, entry_span, _ in row_entries:
                        if row_offset == 0:
                            if start_col < entry_col < start_col + col_span:
                                absorbed_cells.append(entry_tc)
                        elif start_col <= entry_col < start_col + col_span:
                            absorbed_cells.append(entry_tc)
                absorbed_paragraphs: list[Any] = []
                for cell_tc in absorbed_cells:
                    for paragraph_elm in cell_tc.findall(qn("w:p")):
                        if cell_has_text(paragraph_elm):
                            absorbed_paragraphs.append(paragraph_elm)
                primary_paragraphs = primary_cell.findall(qn("w:p"))
                if absorbed_paragraphs and all(
                    not cell_has_text(paragraph_elm) for paragraph_elm in primary_paragraphs
                ):
                    for paragraph_elm in primary_paragraphs:
                        primary_cell.remove(paragraph_elm)
                for paragraph_elm in absorbed_paragraphs:
                    parent_elm = paragraph_elm.getparent()
                    if parent_elm is not None:
                        parent_elm.remove(paragraph_elm)
                    primary_cell.append(paragraph_elm)

                def apply_cell_merge(cell_tc: Any, span_value: int, merge_mode: str | None) -> None:
                    tc_pr = cell_tc.get_or_add_tcPr()
                    if span_value > 1:
                        grid_span_elm = tc_pr.find(qn("w:gridSpan"))
                        if grid_span_elm is None:
                            grid_span_elm = OxmlElement("w:gridSpan")
                            width_elm = tc_pr.find(qn("w:tcW"))
                            if width_elm is not None:
                                width_elm.addnext(grid_span_elm)
                            else:
                                tc_pr.insert(0, grid_span_elm)
                        grid_span_elm.set(qn("w:val"), str(span_value))
                    if merge_mode is not None:
                        v_merge_elm = tc_pr.find(qn("w:vMerge"))
                        if v_merge_elm is None:
                            v_merge_elm = OxmlElement("w:vMerge")
                            anchor_elm = tc_pr.find(qn("w:gridSpan"))
                            if anchor_elm is None:
                                anchor_elm = tc_pr.find(qn("w:tcW"))
                            if anchor_elm is not None:
                                anchor_elm.addnext(v_merge_elm)
                            else:
                                tc_pr.insert(0, v_merge_elm)
                        if merge_mode == "restart":
                            v_merge_elm.set(qn("w:val"), "restart")
                        else:
                            v_merge_elm.attrib.pop(qn("w:val"), None)

                apply_cell_merge(primary_cell, col_span, "restart" if row_span > 1 else None)
                for entry_tc, entry_col, _, _ in target_grid_rows[0]:
                    if start_col < entry_col < start_col + col_span:
                        parent_row = entry_tc.getparent()
                        if parent_row is not None:
                            parent_row.remove(entry_tc)
                for row_offset in range(1, row_span):
                    continuation_entries = target_grid_rows[row_offset]
                    continuation_cell = next(
                        entry for entry in continuation_entries if entry[1] == start_col
                    )[0]
                    apply_cell_merge(continuation_cell, col_span, "continue")
                    for paragraph_elm in continuation_cell.findall(qn("w:p")):
                        continuation_cell.remove(paragraph_elm)
                    continuation_cell.append(OxmlElement("w:p"))
                    for entry_tc, entry_col, _, _ in continuation_entries:
                        if start_col < entry_col < start_col + col_span:
                            parent_row = entry_tc.getparent()
                            if parent_row is not None:
                                parent_row.remove(entry_tc)
                table_cells_merged += 1
            elif op == "split_table_cells":
                from copy import deepcopy

                from docx.oxml import OxmlElement
                from docx.oxml.ns import qn

                allowed_keys = {"op", "table", "row", "col"}
                unknown_keys = set(raw_op) - allowed_keys
                if unknown_keys:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 含未知字段: {sorted(unknown_keys)}",
                        operation=op_index,
                    )
                raw_row_value = raw_op.get("row")
                raw_col_value = raw_op.get("col")
                if (
                    isinstance(raw_row_value, bool)
                    or isinstance(raw_col_value, bool)
                    or not isinstance(raw_row_value, int)
                    or not isinstance(raw_col_value, int)
                ):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 row/col 必须是整数", operation=op_index
                    )
                start_row_target = raw_row_value
                target_col = raw_col_value
                grid_cols = table._tbl.tblGrid.findall(qn("w:gridCol"))
                total_cols = len(grid_cols)
                grid_widths = [grid_col.get(qn("w:w")) for grid_col in grid_cols]
                total_rows = len(table.rows)
                if (
                    start_row_target < 0
                    or start_row_target >= total_rows
                    or target_col < 0
                    or target_col >= total_cols
                ):
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 单元格 ({start_row_target},{target_col}) 超出表格 {total_rows}×{total_cols} 范围",
                        operation=op_index,
                    )

                def row_grid_entries(row_index: int) -> list[tuple[Any, int, int, str | None]]:
                    entries: list[tuple[Any, int, int, str | None]] = []
                    cursor = 0
                    for row_cell_tc in table.rows[row_index]._tr.tc_lst:
                        cell_pr = row_cell_tc.tcPr
                        span = 1
                        v_merge_mode: str | None = None
                        if cell_pr is not None:
                            span_elm = cell_pr.find(qn("w:gridSpan"))
                            if span_elm is not None:
                                try:
                                    span = int(span_elm.get(qn("w:val")) or "1")
                                except (TypeError, ValueError):
                                    span = 0
                            v_merge_elm = cell_pr.find(qn("w:vMerge"))
                            if v_merge_elm is not None:
                                v_merge_mode = v_merge_elm.get(qn("w:val")) or "continue"
                        entries.append((row_cell_tc, cursor, span, v_merge_mode))
                        cursor += span
                    if cursor != total_cols:
                        raise ValueError(
                            f"第 {row_index + 1} 行的网格宽度与表格列数不一致"
                        )
                    return entries

                try:
                    target_entries = row_grid_entries(start_row_target)
                except ValueError as exc:
                    return _error(tool, "INVALID_INPUT", f"operations[{op_index}] {exc}", operation=op_index)
                target_entry = next(
                    (
                        entry
                        for entry in target_entries
                        if entry[1] <= target_col < entry[1] + entry[2]
                    ),
                    None,
                )
                if target_entry is None:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 无法定位单元格 ({start_row_target},{target_col})",
                        operation=op_index,
                    )
                anchor_tc, anchor_col, horizontal_span, target_v_mode = target_entry
                if horizontal_span <= 0:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 表格网格跨度无效", operation=op_index
                    )
                anchor_row = start_row_target
                anchor_entries = target_entries
                if target_v_mode == "continue":
                    cursor_row = start_row_target - 1
                    while cursor_row >= 0:
                        try:
                            row_entries = row_grid_entries(cursor_row)
                        except ValueError as exc:
                            return _error(tool, "INVALID_INPUT", f"operations[{op_index}] {exc}", operation=op_index)
                        entry = next(
                            (
                                item
                                for item in row_entries
                                if item[1] == anchor_col
                            ),
                            None,
                        )
                        if entry is None or entry[2] != horizontal_span:
                            return _error(
                                tool,
                                "INVALID_INPUT",
                                f"operations[{op_index}] 纵向合并区域网格不一致，无法拆分",
                                operation=op_index,
                            )
                        anchor_row = cursor_row
                        anchor_tc = entry[0]
                        anchor_entries = row_entries
                        if entry[3] != "continue":
                            break
                        cursor_row -= 1
                    else:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 找不到纵向合并起始单元格，无法拆分",
                            operation=op_index,
                        )
                anchor_entry = next(
                    entry for entry in anchor_entries if entry[0] is anchor_tc
                )
                if anchor_entry[3] == "continue":
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 找不到纵向合并起始单元格，无法拆分",
                        operation=op_index,
                    )
                vertical_span = 1
                if anchor_entry[3] is not None:
                    cursor_row = anchor_row + 1
                    while cursor_row < total_rows:
                        try:
                            row_entries = row_grid_entries(cursor_row)
                        except ValueError as exc:
                            return _error(tool, "INVALID_INPUT", f"operations[{op_index}] {exc}", operation=op_index)
                        entry = next(
                            (item for item in row_entries if item[1] == anchor_col),
                            None,
                        )
                        if (
                            entry is None
                            or entry[2] != horizontal_span
                            or entry[3] != "continue"
                        ):
                            break
                        vertical_span += 1
                        cursor_row += 1
                is_merged = horizontal_span > 1 or vertical_span > 1 or anchor_entry[3] is not None
                if not is_merged:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 单元格 ({start_row_target},{target_col}) 不是合并单元格",
                        operation=op_index,
                    )

                def strip_merge_attrs(tc_element: Any) -> None:
                    cell_pr = tc_element.tcPr
                    if cell_pr is None:
                        return
                    for tag_name in ("w:gridSpan", "w:vMerge", "w:hMerge"):
                        merge_elm = cell_pr.find(qn(tag_name))
                        if merge_elm is not None:
                            cell_pr.remove(merge_elm)

                def clear_cell_content(tc_element: Any) -> None:
                    for child in list(tc_element):
                        if child.tag in {qn("w:p"), qn("w:tbl")}:
                            tc_element.remove(child)
                    tc_element.append(OxmlElement("w:p"))

                def set_cell_grid_width(tc_element: Any, col_index: int) -> None:
                    width_value = grid_widths[col_index] if col_index < len(grid_widths) else None
                    if not width_value:
                        return
                    cell_pr = tc_element.get_or_add_tcPr()
                    tc_w = cell_pr.find(qn("w:tcW"))
                    if tc_w is None:
                        tc_w = OxmlElement("w:tcW")
                        cell_pr.insert(0, tc_w)
                    tc_w.set(qn("w:w"), str(width_value))
                    tc_w.set(qn("w:type"), "dxa")

                blank_template = deepcopy(anchor_tc)
                strip_merge_attrs(blank_template)
                clear_cell_content(blank_template)
                for row_offset in range(vertical_span):
                    row_index = anchor_row + row_offset
                    try:
                        row_entries = row_grid_entries(row_index)
                    except ValueError as exc:
                        return _error(tool, "INVALID_INPUT", f"operations[{op_index}] {exc}", operation=op_index)
                    entry = next(
                        (item for item in row_entries if item[1] == anchor_col),
                        None,
                    )
                    if entry is None or entry[2] != horizontal_span:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 合并区域在拆分时网格不一致，无法拆分",
                            operation=op_index,
                        )
                    old_cell_tc = entry[0]
                    if row_offset == 0:
                        strip_merge_attrs(old_cell_tc)
                        set_cell_grid_width(old_cell_tc, anchor_col)
                        current_tc = old_cell_tc
                        for col_offset in range(1, horizontal_span):
                            new_tc = deepcopy(blank_template)
                            set_cell_grid_width(new_tc, anchor_col + col_offset)
                            current_tc.addnext(new_tc)
                            current_tc = new_tc
                    else:
                        new_cells: list[Any] = []
                        for col_offset in range(horizontal_span):
                            new_tc = deepcopy(blank_template)
                            set_cell_grid_width(new_tc, anchor_col + col_offset)
                            new_cells.append(new_tc)
                        for new_tc in new_cells:
                            old_cell_tc.addprevious(new_tc)
                        parent_row_element = old_cell_tc.getparent()
                        if parent_row_element is not None:
                            parent_row_element.remove(old_cell_tc)
                table_cells_split += 1
            elif op == "add_table_column":
                from copy import deepcopy

                from docx.oxml import OxmlElement
                from docx.oxml.ns import qn
                from docx.shared import Cm

                raw_col_value = raw_op.get("col")
                if isinstance(raw_col_value, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 col 必须是整数", operation=op_index
                    )
                try:
                    col_index = int(raw_col_value)
                except (TypeError, ValueError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 col", operation=op_index
                    )
                old_cols = len(table.columns)
                if col_index < 0 or col_index > old_cols:
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"插入列位置 {col_index} 超出范围（当前共 {old_cols} 列）",
                        operation=op_index,
                    )
                raw_values = raw_op.get("values")
                values_list: list[str] | None = None
                if raw_values is not None:
                    if not isinstance(raw_values, list):
                        return _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的 values 必须是数组", operation=op_index
                        )
                    if len(raw_values) > len(table.rows):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"values 长度 {len(raw_values)} 超过表格行数 {len(table.rows)}",
                            operation=op_index,
                        )
                    values_list = [_as_text(item) for item in raw_values]
                width_cm: float | None = None
                if raw_op.get("width") is not None:
                    raw_width = raw_op.get("width")
                    if isinstance(raw_width, bool):
                        return _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的 width 必须是数字（厘米）", operation=op_index
                        )
                    try:
                        width_cm = float(raw_width)
                    except (TypeError, ValueError, OverflowError):
                        return _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的 width 必须是数字（厘米）", operation=op_index
                        )
                    if width_cm != width_cm or width_cm < 0.5 or width_cm > 30:
                        return _error(
                            tool,
                            "INDEX_OUT_OF_RANGE",
                            f"operations[{op_index}] 的 width 需在 0.5-30 之间（厘米）",
                            operation=op_index,
                        )
                grid = table._tbl.tblGrid
                grid_cols = grid.findall(qn("w:gridCol"))
                if len(grid_cols) != old_cols:
                    return _error(
                        tool, "INVALID_INPUT", "表格列定义与单元格不一致，无法新增列", operation=op_index
                    )
                try:
                    grid_entries = _word_table_grid_entries(table)
                except ValueError as exc:
                    return _error(tool, "INVALID_INPUT", f"operations[{op_index}] {exc}", operation=op_index)
                for row_index, row_entries in enumerate(grid_entries):
                    for _, entry_start, entry_span, _ in row_entries:
                        if entry_start < col_index < entry_start + entry_span:
                            return _error(
                                tool,
                                "INVALID_INPUT",
                                f"operations[{op_index}] 插入位置 {col_index} 位于第 {row_index + 1} 行合并单元格内部，请先拆分该合并单元格",
                                operation=op_index,
                            )
                reference_col = col_index if col_index < old_cols else old_cols - 1
                new_grid_col = deepcopy(grid_cols[reference_col])
                if width_cm is not None:
                    new_grid_col.set(qn("w:w"), str(int(Cm(width_cm).twips)))
                if col_index < old_cols:
                    grid_cols[col_index].addprevious(new_grid_col)
                else:
                    grid.append(new_grid_col)
                new_grid_widths = [grid_col.get(qn("w:w")) for grid_col in grid.findall(qn("w:gridCol"))]
                new_column_width = 0
                try:
                    new_column_width = int(new_grid_widths[col_index] or "0")
                except (TypeError, ValueError, IndexError):
                    new_column_width = int(Cm(width_cm or 1.0).twips)
                from docx.table import _Cell

                for row_index, row_entries in enumerate(grid_entries):
                    row_element = table.rows[row_index]._tr
                    start_entry = None
                    end_entry = None
                    if col_index < old_cols:
                        start_entry = next(
                            (entry for entry in row_entries if entry[1] == col_index),
                            None,
                        )
                    if start_entry is None:
                        end_entry = next(
                            (
                                entry
                                for entry in reversed(row_entries)
                                if entry[1] + entry[2] == col_index
                            ),
                            None,
                        )
                    if start_entry is not None:
                        reference_tc = start_entry[0]
                        insert_before = True
                    elif end_entry is not None:
                        reference_tc = end_entry[0]
                        insert_before = False
                    else:
                        reference_tc = row_entries[-1][0] if row_entries else None
                        insert_before = False
                    if reference_tc is None:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 第 {row_index + 1} 行找不到新增列的参照单元格",
                            operation=op_index,
                        )
                    new_tc = deepcopy(reference_tc)
                    _word_strip_tc_merge_attrs(new_tc)
                    for child in list(new_tc):
                        if child.tag in {qn("w:p"), qn("w:tbl")}:
                            new_tc.remove(child)
                    new_tc.append(OxmlElement("w:p"))
                    if new_column_width > 0:
                        _word_set_tc_width(new_tc, new_column_width)
                    if insert_before:
                        reference_tc.addprevious(new_tc)
                    else:
                        reference_tc.addnext(new_tc)
                    value = values_list[row_index] if values_list is not None and row_index < len(values_list) else ""
                    _set_word_cell_text(_Cell(new_tc, table), value)
            elif op == "set_table_cell_style":
                from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT
                from docx.enum.text import WD_ALIGN_PARAGRAPH as WD_ALIGN
                from docx.oxml import OxmlElement
                from docx.oxml.ns import qn
                from docx.shared import Pt, RGBColor

                raw_row_value = raw_op.get("row")
                raw_col_value = raw_op.get("col")
                if isinstance(raw_row_value, bool) or isinstance(raw_col_value, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 row/col 必须是整数", operation=op_index
                    )
                try:
                    row_index = int(raw_row_value)
                    col_index = int(raw_col_value)
                except (TypeError, ValueError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 row/col", operation=op_index
                    )
                if (
                    row_index < 0
                    or row_index >= len(table.rows)
                    or col_index < 0
                    or col_index >= len(table.columns)
                ):
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"单元格 ({row_index}, {col_index}) 超出表格 {len(table.rows)}×{len(table.columns)} 范围",
                        operation=op_index,
                    )
                bold: bool | None = None
                italic: bool | None = None
                for bool_key in ("bold", "italic"):
                    if raw_op.get(bool_key) is not None:
                        if not isinstance(raw_op.get(bool_key), bool):
                            return _error(
                                tool,
                                "INVALID_INPUT",
                                f"operations[{op_index}] 的 {bool_key} 必须是布尔值",
                                operation=op_index,
                            )
                        if bool_key == "bold":
                            bold = raw_op.get(bool_key)
                        else:
                            italic = raw_op.get(bool_key)
                font_size: float | None = None
                if raw_op.get("font_size") is not None:
                    raw_size = raw_op.get("font_size")
                    if isinstance(raw_size, bool):
                        return _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的 font_size 必须是数字", operation=op_index
                        )
                    try:
                        font_size = float(raw_size)
                    except (TypeError, ValueError, OverflowError):
                        return _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的 font_size 必须是数字", operation=op_index
                        )
                    if font_size != font_size or font_size < 6 or font_size > 96:
                        return _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的 font_size 需在 6-96 之间", operation=op_index
                        )
                font_color: str | None = None
                if raw_op.get("font_color") is not None:
                    font_color = _as_text(raw_op.get("font_color")).strip().lstrip("#").upper()
                    if not re.fullmatch(r"[0-9A-F]{6}", font_color):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 font_color 必须是 6 位十六进制颜色",
                            operation=op_index,
                        )
                font_name: str | None = None
                if raw_op.get("font_name") is not None:
                    font_name = _as_text(raw_op.get("font_name")).strip()
                    if not font_name or len(font_name) > 64:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 font_name 不能为空且不超过 64 字",
                            operation=op_index,
                        )
                align_map = {
                    "left": WD_ALIGN.LEFT,
                    "center": WD_ALIGN.CENTER,
                    "right": WD_ALIGN.RIGHT,
                    "justify": WD_ALIGN.JUSTIFY,
                }
                cell_align: str | None = None
                if raw_op.get("align") is not None:
                    cell_align = _as_text(raw_op.get("align")).strip().lower()
                    if cell_align not in align_map:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 align 仅支持 left/center/right/justify",
                            operation=op_index,
                        )
                v_align_map = {
                    "top": WD_CELL_VERTICAL_ALIGNMENT.TOP,
                    "center": WD_CELL_VERTICAL_ALIGNMENT.CENTER,
                    "bottom": WD_CELL_VERTICAL_ALIGNMENT.BOTTOM,
                }
                cell_v_align: str | None = None
                if raw_op.get("vertical_align") is not None:
                    cell_v_align = _as_text(raw_op.get("vertical_align")).strip().lower()
                    if cell_v_align not in v_align_map:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 vertical_align 仅支持 top/center/bottom",
                            operation=op_index,
                        )
                fill_none = False
                fill_hex: str | None = None
                if "fill" in raw_op:
                    raw_fill = raw_op.get("fill")
                    if raw_fill is None or _as_text(raw_fill).strip().lower() in {"", "none"}:
                        fill_none = True
                    else:
                        fill_hex = _as_text(raw_fill).strip().lstrip("#").upper()
                        if not re.fullmatch(r"[0-9A-F]{6}", fill_hex):
                            return _error(
                                tool,
                                "INVALID_INPUT",
                                f"operations[{op_index}] 的 fill 必须是 6 位十六进制颜色或 none",
                                operation=op_index,
                            )
                cell = table.cell(row_index, col_index)
                tc_pr = cell._tc.get_or_add_tcPr()
                existing_shd = tc_pr.find(qn("w:shd"))
                if fill_none:
                    if existing_shd is not None:
                        tc_pr.remove(existing_shd)
                elif fill_hex is not None:
                    if existing_shd is None:
                        existing_shd = OxmlElement("w:shd")
                        tc_pr.append(existing_shd)
                    existing_shd.set(qn("w:val"), "clear")
                    existing_shd.set(qn("w:color"), "auto")
                    existing_shd.set(qn("w:fill"), fill_hex)
                if cell_v_align:
                    cell.vertical_alignment = v_align_map[cell_v_align]
                for paragraph in cell.paragraphs:
                    if cell_align:
                        paragraph.alignment = align_map[cell_align]
                    for run in paragraph.runs:
                        if font_name:
                            run.font.name = font_name
                            _rpr_fonts(run._element).set(qn("w:eastAsia"), font_name)
                        if font_size is not None:
                            run.font.size = Pt(font_size)
                        if bold is not None:
                            run.font.bold = bold
                        if italic is not None:
                            run.font.italic = italic
                        if font_color:
                            run.font.color.rgb = RGBColor.from_string(font_color)
            elif op == "set_table_cell_borders":
                from copy import deepcopy

                from docx.oxml import OxmlElement
                from docx.oxml.ns import qn

                raw_row = raw_op.get("row")
                raw_col = raw_op.get("col")
                if isinstance(raw_row, bool) or isinstance(raw_col, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 row/col 必须是整数", operation=op_index
                    )
                try:
                    row_index = int(raw_row)
                    col_index = int(raw_col)
                except (TypeError, ValueError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 row/col", operation=op_index
                    )
                if (
                    row_index < 0
                    or row_index >= len(table.rows)
                    or col_index < 0
                    or col_index >= len(table.columns)
                ):
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"单元格 ({row_index}, {col_index}) 超出表格 {len(table.rows)}×{len(table.columns)} 范围",
                        operation=op_index,
                    )
                raw_borders = raw_op.get("borders")
                if not isinstance(raw_borders, dict) or not raw_borders:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 borders 必须是非空对象", operation=op_index
                    )
                side_order = ["top", "left", "bottom", "right"]
                unknown_sides = set(raw_borders) - set(side_order)
                if unknown_sides:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 borders 含未知边: {sorted(unknown_sides)}",
                        operation=op_index,
                    )
                border_styles = {"single", "double", "dashed", "dotted", "thick"}
                parsed_borders: dict[str, dict[str, Any]] = {}
                for side, raw_spec in raw_borders.items():
                    if isinstance(raw_spec, str):
                        style_text = raw_spec.strip().lower()
                        if style_text in {"none", "nil", "off"}:
                            parsed_borders[side] = {"val": "nil"}
                            continue
                        if style_text in border_styles:
                            parsed_borders[side] = {"val": style_text, "sz": "4", "color": "000000"}
                            continue
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 borders.{side} 样式仅支持 {', '.join(sorted(border_styles))} 或 none",
                            operation=op_index,
                        )
                    if not isinstance(raw_spec, dict):
                        return _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的 borders.{side} 必须是对象或 none", operation=op_index
                        )
                    unknown_keys = set(raw_spec) - {"style", "size", "color"}
                    if unknown_keys:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 borders.{side} 含未知字段: {sorted(unknown_keys)}",
                            operation=op_index,
                        )
                    style_text = _as_text(raw_spec.get("style") or "single").strip().lower()
                    if style_text in {"none", "nil", "off"}:
                        parsed_borders[side] = {"val": "nil"}
                        continue
                    if style_text not in border_styles:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 borders.{side}.style 仅支持 {', '.join(sorted(border_styles))} 或 none",
                            operation=op_index,
                        )
                    size_pt = 0.5
                    if raw_spec.get("size") is not None:
                        raw_size = raw_spec.get("size")
                        if isinstance(raw_size, bool):
                            return _error(
                                tool,
                                "INVALID_INPUT",
                                f"operations[{op_index}] 的 borders.{side}.size 必须是数字（磅）",
                                operation=op_index,
                            )
                        try:
                            size_pt = float(raw_size)
                        except (TypeError, ValueError, OverflowError):
                            return _error(
                                tool,
                                "INVALID_INPUT",
                                f"operations[{op_index}] 的 borders.{side}.size 必须是数字（磅）",
                                operation=op_index,
                            )
                        if size_pt != size_pt or size_pt < 0.25 or size_pt > 6:
                            return _error(
                                tool,
                                "INDEX_OUT_OF_RANGE",
                                f"operations[{op_index}] 的 borders.{side}.size 需在 0.25-6 磅之间",
                                operation=op_index,
                            )
                    color_hex = "000000"
                    if raw_spec.get("color") is not None:
                        color_hex = _as_text(raw_spec.get("color")).strip().lstrip("#").upper()
                        if not re.fullmatch(r"[0-9A-F]{6}", color_hex):
                            return _error(
                                tool,
                                "INVALID_INPUT",
                                f"operations[{op_index}] 的 borders.{side}.color 必须是 6 位十六进制颜色",
                                operation=op_index,
                            )
                    parsed_borders[side] = {
                        "val": style_text,
                        "sz": str(max(2, min(96, int(round(size_pt * 8))))),
                        "color": color_hex,
                    }
                cell = table.cell(row_index, col_index)
                tc_pr = cell._tc.get_or_add_tcPr()
                existing_tc_borders = tc_pr.find(qn("w:tcBorders"))
                existing_children: dict[str, Any] = {}
                if existing_tc_borders is not None:
                    for child in list(existing_tc_borders):
                        local_name = child.tag.split("}")[-1]
                        if local_name in side_order:
                            existing_children[local_name] = deepcopy(child)
                    tc_pr.remove(existing_tc_borders)
                for side, spec in parsed_borders.items():
                    edge = OxmlElement(f"w:{side}")
                    edge.set(qn("w:val"), spec["val"])
                    if spec["val"] != "nil":
                        edge.set(qn("w:sz"), spec["sz"])
                        edge.set(qn("w:space"), "0")
                        edge.set(qn("w:color"), spec["color"])
                    existing_children[side] = edge
                new_tc_borders = OxmlElement("w:tcBorders")
                for side in side_order:
                    if side in existing_children:
                        new_tc_borders.append(existing_children[side])
                insert_before_tags = {
                    "w:shd",
                    "w:noWrap",
                    "w:tcMar",
                    "w:textDirection",
                    "w:tcFitText",
                    "w:vAlign",
                    "w:hideMark",
                    "w:headers",
                    "w:cellIns",
                    "w:cellDel",
                    "w:cellMerge",
                    "w:tcPrChange",
                }
                inserted = False
                for child in list(tc_pr):
                    if child.tag in {qn(tag) for tag in insert_before_tags}:
                        child.addprevious(new_tc_borders)
                        inserted = True
                        break
                if not inserted:
                    tc_pr.append(new_tc_borders)
            elif op == "set_table_borders":
                from docx.oxml import OxmlElement
                from docx.oxml.ns import qn

                parsed_borders, err = _parse_word_borders(
                    raw_op.get("borders"),
                    tool,
                    op_index,
                    sides=(
                        "top",
                        "left",
                        "bottom",
                        "right",
                        "inside_horizontal",
                        "inside_vertical",
                    ),
                )
                if err:
                    return err
                assert parsed_borders is not None
                xml_side_order = ["top", "left", "bottom", "right", "insideH", "insideV"]
                xml_side_map = {
                    "top": "top",
                    "left": "left",
                    "bottom": "bottom",
                    "right": "right",
                    "inside_horizontal": "insideH",
                    "inside_vertical": "insideV",
                }
                tbl_pr = table._tbl.tblPr
                existing_tbl_borders = tbl_pr.find(qn("w:tblBorders"))
                existing_children: dict[str, Any] = {}
                if existing_tbl_borders is not None:
                    for child in list(existing_tbl_borders):
                        local_name = child.tag.split("}")[-1]
                        if local_name in xml_side_order:
                            existing_children[local_name] = child
                    tbl_pr.remove(existing_tbl_borders)
                for side, spec in parsed_borders.items():
                    xml_side = xml_side_map[side]
                    edge = OxmlElement(f"w:{xml_side}")
                    if spec is None:
                        edge.set(qn("w:val"), "nil")
                    else:
                        edge.set(qn("w:val"), spec["val"])
                        edge.set(qn("w:sz"), spec["sz"])
                        edge.set(qn("w:space"), spec["space"])
                        edge.set(qn("w:color"), spec["color"])
                    existing_children[xml_side] = edge
                new_tbl_borders = OxmlElement("w:tblBorders")
                for xml_side in xml_side_order:
                    if xml_side in existing_children:
                        new_tbl_borders.append(existing_children[xml_side])
                insert_before_tags = {
                    "w:shd",
                    "w:tblLayout",
                    "w:tblCellMar",
                    "w:tblLook",
                    "w:tblCaption",
                    "w:tblDescription",
                    "w:tblPrChange",
                }
                inserted = False
                for child in list(tbl_pr):
                    if child.tag in {qn(tag) for tag in insert_before_tags}:
                        child.addprevious(new_tbl_borders)
                        inserted = True
                        break
                if not inserted:
                    tbl_pr.append(new_tbl_borders)
            elif op == "set_table_column_width":
                from docx.oxml import OxmlElement
                from docx.oxml.ns import qn
                from docx.shared import Cm

                raw_col_value = raw_op.get("col")
                if isinstance(raw_col_value, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 col 必须是整数", operation=op_index
                    )
                try:
                    col_index = int(raw_col_value)
                except (TypeError, ValueError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 col", operation=op_index
                    )
                if col_index < 0 or col_index >= len(table.columns):
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"列索引 {col_index} 超出范围（当前共 {len(table.columns)} 列）",
                        operation=op_index,
                    )
                raw_width = raw_op.get("width")
                if raw_width is None or isinstance(raw_width, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 width 必须是数字（厘米）", operation=op_index
                    )
                try:
                    width_cm = float(raw_width)
                except (TypeError, ValueError, OverflowError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 width 必须是数字（厘米）", operation=op_index
                    )
                if width_cm != width_cm or width_cm < 0.5 or width_cm > 30:
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的 width 需在 0.5-30 之间（厘米）",
                        operation=op_index,
                    )
                twips = str(int(Cm(width_cm).twips))
                table.columns[col_index].width = Cm(width_cm)
                for row in table.rows:
                    row_cells = row._tr.tc_lst
                    if len(row_cells) != len(table.columns):
                        continue
                    tc = row_cells[col_index]
                    tc_pr = tc.get_or_add_tcPr()
                    if tc_pr.find(qn("w:gridSpan")) is not None or tc_pr.find(qn("w:vMerge")) is not None:
                        continue
                    tc_w = tc_pr.find(qn("w:tcW"))
                    if tc_w is None:
                        tc_w = OxmlElement("w:tcW")
                        tc_pr.insert(0, tc_w)
                    tc_w.set(qn("w:w"), twips)
                    tc_w.set(qn("w:type"), "dxa")
            elif op == "set_table_row_height":
                from docx.enum.table import WD_ROW_HEIGHT_RULE
                from docx.shared import Cm

                raw_row_value = raw_op.get("row")
                if isinstance(raw_row_value, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 row 必须是整数", operation=op_index
                    )
                try:
                    row_index = int(raw_row_value)
                except (TypeError, ValueError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 row", operation=op_index
                    )
                if row_index < 0 or row_index >= len(table.rows):
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"行索引 {row_index} 超出范围（当前共 {len(table.rows)} 行）",
                        operation=op_index,
                    )
                raw_height = raw_op.get("height")
                if raw_height is None or isinstance(raw_height, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 height 必须是数字（厘米）", operation=op_index
                    )
                try:
                    height_cm = float(raw_height)
                except (TypeError, ValueError, OverflowError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 height 必须是数字（厘米）", operation=op_index
                    )
                if height_cm != height_cm or height_cm < 0.3 or height_cm > 30:
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的 height 需在 0.3-30 之间（厘米）",
                        operation=op_index,
                    )
                rule_key = _as_text(raw_op.get("rule") or "at_least").strip().lower()
                rule_map = {
                    "at_least": WD_ROW_HEIGHT_RULE.AT_LEAST,
                    "exact": WD_ROW_HEIGHT_RULE.EXACTLY,
                    "auto": WD_ROW_HEIGHT_RULE.AUTO,
                }
                if rule_key not in rule_map:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 rule 仅支持 at_least/exact/auto",
                        operation=op_index,
                    )
                table.rows[row_index].height = Cm(height_cm)
                table.rows[row_index].height_rule = rule_map[rule_key]
            elif op == "set_table_alignment":
                from docx.enum.table import WD_TABLE_ALIGNMENT

                align_raw = raw_op.get("align")
                autofit_raw = raw_op.get("autofit")
                if align_raw is None and autofit_raw is None:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 至少提供 align 或 autofit",
                        operation=op_index,
                    )
                align_map = {
                    "left": WD_TABLE_ALIGNMENT.LEFT,
                    "center": WD_TABLE_ALIGNMENT.CENTER,
                    "right": WD_TABLE_ALIGNMENT.RIGHT,
                }
                if align_raw is not None:
                    align_key = _as_text(align_raw).strip().lower()
                    if align_key not in align_map:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 align 仅支持 left/center/right",
                            operation=op_index,
                        )
                    table.alignment = align_map[align_key]
                if autofit_raw is not None:
                    if not isinstance(autofit_raw, bool):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 autofit 必须是布尔值",
                            operation=op_index,
                        )
                    table.autofit = autofit_raw
            elif op == "set_table_cell_margins":
                from docx.oxml import OxmlElement
                from docx.oxml.ns import qn
                from docx.shared import Cm

                raw_row_value = raw_op.get("row")
                raw_col_value = raw_op.get("col")
                if isinstance(raw_row_value, bool) or isinstance(raw_col_value, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 row/col 必须是整数", operation=op_index
                    )
                try:
                    row_index = int(raw_row_value)
                    col_index = int(raw_col_value)
                except (TypeError, ValueError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 row/col", operation=op_index
                    )
                if row_index < 0 or row_index >= len(table.rows):
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"行索引 {row_index} 超出范围（当前共 {len(table.rows)} 行）",
                        operation=op_index,
                    )
                if col_index < 0 or col_index >= len(table.columns):
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"列索引 {col_index} 超出范围（当前共 {len(table.columns)} 列）",
                        operation=op_index,
                    )
                raw_margins = raw_op.get("margins")
                if not isinstance(raw_margins, dict) or not raw_margins:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 margins 必须是包含边距的对象",
                        operation=op_index,
                    )
                side_order = ("top", "left", "bottom", "right")
                side_tags = {
                    "top": "w:top",
                    "left": "w:left",
                    "bottom": "w:bottom",
                    "right": "w:right",
                }
                unknown_sides = set(raw_margins) - set(side_order)
                if unknown_sides:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 margins 含未知边: {sorted(unknown_sides)}",
                        operation=op_index,
                    )
                margin_twips: dict[str, int] = {}
                for side in side_order:
                    if side not in raw_margins:
                        continue
                    raw_value = raw_margins[side]
                    if isinstance(raw_value, bool) or not isinstance(raw_value, (int, float)):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 margins.{side} 必须是数字（厘米）",
                            operation=op_index,
                        )
                    numeric = float(raw_value)
                    if numeric != numeric or numeric in (float("inf"), float("-inf")) or numeric < 0 or numeric > 5:
                        return _error(
                            tool,
                            "INDEX_OUT_OF_RANGE",
                            f"operations[{op_index}] 的 margins.{side} 需在 0-5 之间（厘米）",
                            operation=op_index,
                        )
                    margin_twips[side] = int(Cm(numeric).twips)
                cell = table.cell(row_index, col_index)
                tc_pr = cell._tc.get_or_add_tcPr()
                existing_tc_mar = tc_pr.find(qn("w:tcMar"))
                existing_edges: dict[str, Any] = {}
                if existing_tc_mar is not None:
                    for side in side_order:
                        edge = existing_tc_mar.find(qn(side_tags[side]))
                        if edge is not None:
                            existing_edges[side] = edge
                new_tc_mar = OxmlElement("w:tcMar")
                for side in side_order:
                    if side in margin_twips:
                        edge = existing_edges.get(side)
                        if edge is None:
                            edge = OxmlElement(side_tags[side])
                        edge.set(qn("w:w"), str(margin_twips[side]))
                        edge.set(qn("w:type"), "dxa")
                        new_tc_mar.append(edge)
                    elif side in existing_edges:
                        new_tc_mar.append(existing_edges[side])
                if existing_tc_mar is not None:
                    tc_pr.remove(existing_tc_mar)
                insert_before_tags = {
                    "w:textDirection",
                    "w:tcFitText",
                    "w:vAlign",
                    "w:hideMark",
                    "w:headers",
                    "w:cellIns",
                    "w:cellDel",
                    "w:cellMerge",
                    "w:tcPrChange",
                }
                inserted = False
                for child in list(tc_pr):
                    if child.tag in {qn(tag) for tag in insert_before_tags}:
                        child.addprevious(new_tc_mar)
                        inserted = True
                        break
                if not inserted:
                    tc_pr.append(new_tc_mar)
            elif op == "set_table_row_properties":
                from docx.oxml import OxmlElement
                from docx.oxml.ns import qn

                raw_row_value = raw_op.get("row")
                if isinstance(raw_row_value, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 row 必须是整数", operation=op_index
                    )
                try:
                    row_index = int(raw_row_value)
                except (TypeError, ValueError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 row", operation=op_index
                    )
                if row_index < 0 or row_index >= len(table.rows):
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"行索引 {row_index} 超出范围（当前共 {len(table.rows)} 行）",
                        operation=op_index,
                    )
                header_flag = raw_op.get("header")
                cant_split_flag = raw_op.get("cant_split")
                if header_flag is None and cant_split_flag is None:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 至少提供 header 或 cant_split",
                        operation=op_index,
                    )
                if header_flag is not None and not isinstance(header_flag, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 header 必须是布尔值", operation=op_index
                    )
                if cant_split_flag is not None and not isinstance(cant_split_flag, bool):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 cant_split 必须是布尔值",
                        operation=op_index,
                    )
                tr_pr = table.rows[row_index]._tr.get_or_add_trPr()

                def apply_row_flag(
                    tag: str, enabled: bool, before_tags: tuple[str, ...]
                ) -> None:
                    existing = tr_pr.find(qn(tag))
                    if not enabled:
                        if existing is not None:
                            tr_pr.remove(existing)
                        return
                    if existing is None:
                        existing = OxmlElement(tag)
                        for child in list(tr_pr):
                            if child.tag in {qn(name) for name in before_tags}:
                                child.addprevious(existing)
                                break
                        else:
                            tr_pr.append(existing)
                    existing.set(qn("w:val"), "1")

                if cant_split_flag is not None:
                    apply_row_flag(
                        "w:cantSplit",
                        cant_split_flag,
                        (
                            "w:trHeight",
                            "w:tblHeader",
                            "w:tblCellSpacing",
                            "w:jc",
                            "w:hidden",
                            "w:ins",
                            "w:del",
                            "w:trPrChange",
                        ),
                    )
                if header_flag is not None:
                    apply_row_flag(
                        "w:tblHeader",
                        header_flag,
                        ("w:tblCellSpacing", "w:jc", "w:hidden", "w:ins", "w:del", "w:trPrChange"),
                    )
        elif op == "add_image":
            from docx.enum.text import WD_ALIGN_PARAGRAPH as WD_ALIGN
            from docx.oxml.ns import qn
            from docx.shared import Cm, Pt, RGBColor
            from PIL import Image

            raw_image = _as_text(raw_op.get("image_path") or raw_op.get("path")).strip()
            if not raw_image:
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 缺少 image_path", operation=op_index)
            image_abs, err = _resolve_read_path(
                {"path": raw_image, "__tool_name": tool},
                "path",
                frozenset({".png", ".jpg", ".jpeg"}),
                tool,
            )
            if err:
                return err
            try:
                with Image.open(str(image_abs)) as img:
                    pixel_w, pixel_h = img.size
            except Exception as exc:  # noqa: BLE001
                return _error(tool, "READ_FAILED", f"图片无法读取: {exc}", operation=op_index)
            if pixel_w <= 0 or pixel_h <= 0:
                return _error(tool, "READ_FAILED", "图片尺寸无效", operation=op_index)

            def parse_cm_size(key: str) -> tuple[float | None, dict[str, Any] | None]:
                if key not in raw_op or raw_op.get(key) is None:
                    return None, None
                raw_value = raw_op.get(key)
                if isinstance(raw_value, bool):
                    return None, _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是数字", operation=op_index
                    )
                try:
                    number = float(raw_value)
                except (TypeError, ValueError, OverflowError):
                    return None, _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是数字", operation=op_index
                    )
                if number != number or number in (float("inf"), float("-inf")):
                    return None, _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是数字", operation=op_index
                    )
                if number < 0.5 or number > 30:
                    return None, _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的 {key} 需在 0.5-30 之间（厘米）",
                        operation=op_index,
                    )
                return number, None

            width_cm, err = parse_cm_size("width")
            if err:
                return err
            height_cm, err = parse_cm_size("height")
            if err:
                return err
            align_map = {"left": WD_ALIGN.LEFT, "center": WD_ALIGN.CENTER, "right": WD_ALIGN.RIGHT}
            align_key = _as_text(raw_op.get("align") or "center").strip().lower()
            if align_key not in align_map:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 align 仅支持 left/center/right",
                    operation=op_index,
                )
            caption = ""
            if raw_op.get("caption") is not None:
                caption = _as_text(raw_op.get("caption")).strip()
                if len(caption) > 200:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 caption 不能超过 200 字", operation=op_index
                    )
            paragraphs = _word_body_paragraphs(doc)
            insert_index: int | None = None
            if raw_op.get("index") is not None:
                raw_index = raw_op.get("index")
                if isinstance(raw_index, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 index 必须是整数", operation=op_index
                    )
                try:
                    insert_index = int(raw_index)
                except (TypeError, ValueError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 index 必须是整数", operation=op_index
                    )
                if insert_index < 0 or insert_index > len(paragraphs):
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"段落索引 {insert_index} 超出范围（当前非空段落数 {len(paragraphs)}）",
                        operation=op_index,
                    )
            use_width = width_cm
            use_height = height_cm
            if width_cm is None and height_cm is None:
                section = doc.sections[-1]
                usable_emu: int | None = None
                try:
                    usable_emu = int(section.page_width) - int(section.left_margin) - int(section.right_margin)
                except Exception:  # noqa: BLE001
                    usable_emu = None
                usable_cm = (
                    max(2.0, min(30.0, usable_emu / 360000)) if usable_emu and usable_emu > 0 else 15.0
                )
                natural_w_cm = max(0.05, pixel_w / 96.0 * 2.54)
                natural_h_cm = max(0.05, pixel_h / 96.0 * 2.54)
                scale = min(1.0, usable_cm / natural_w_cm)
                use_width = max(0.05, round(natural_w_cm * scale, 2))
                use_height = max(0.05, round(natural_h_cm * scale, 2))

            if insert_index is not None and insert_index < len(paragraphs):
                image_para = paragraphs[insert_index].insert_paragraph_before()
            else:
                image_para = doc.add_paragraph()
            image_para.alignment = align_map[align_key]
            run = image_para.add_run()
            picture_kwargs: dict[str, Any] = {}
            if use_width is not None:
                picture_kwargs["width"] = Cm(use_width)
            if use_height is not None:
                picture_kwargs["height"] = Cm(use_height)
            try:
                run.add_picture(str(image_abs), **picture_kwargs)
            except Exception as exc:  # noqa: BLE001
                return _error(tool, "READ_FAILED", f"图片插入失败: {exc}", operation=op_index)
            if caption:
                caption_para = doc.add_paragraph()
                image_para._p.addnext(caption_para._p)
                try:
                    caption_para.style = doc.styles["Caption"]
                except KeyError:
                    pass
                caption_para.alignment = WD_ALIGN.CENTER
                caption_run = caption_para.add_run(caption)
                caption_run.font.name = "HarmonyOS Sans SC"
                _rpr_fonts(caption_run._element).set(qn("w:eastAsia"), "HarmonyOS Sans SC")
                caption_run.font.size = Pt(9)
                caption_run.font.italic = True
                caption_run.font.color.rgb = RGBColor(0x66, 0x66, 0x66)
            images_added += 1
        elif op == "delete_image":
            unknown_keys = set(raw_op) - {"op", "index"}
            if unknown_keys:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 delete_image 含未知字段: {sorted(unknown_keys)}",
                    operation=op_index,
                )
            shape, err = word_image_at(raw_op.get("index"), op_index)
            if err:
                return err
            image_element = shape._inline
            image_parent = image_element.getparent()
            if image_parent is not None:
                image_parent.remove(image_element)
            images_deleted += 1
        elif op == "set_image_size":
            from docx.shared import Cm

            unknown_keys = set(raw_op) - {"op", "index", "width", "height"}
            if unknown_keys:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 set_image_size 含未知字段: {sorted(unknown_keys)}",
                    operation=op_index,
                )
            shape, err = word_image_at(raw_op.get("index"), op_index)
            if err:
                return err
            size_cm: dict[str, float] = {}
            for key in ("width", "height"):
                if key not in raw_op or raw_op.get(key) is None:
                    continue
                raw_value = raw_op.get(key)
                if isinstance(raw_value, bool):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 {key} 必须是 0.5-30 的厘米数字",
                        operation=op_index,
                    )
                try:
                    size_value = float(raw_value)
                except (TypeError, ValueError, OverflowError):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 {key} 必须是 0.5-30 的厘米数字",
                        operation=op_index,
                    )
                if size_value != size_value or size_value in (float("inf"), float("-inf")):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 {key} 必须是 0.5-30 的厘米数字",
                        operation=op_index,
                    )
                if size_value < 0.5 or size_value > 30:
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的 {key} 需在 0.5-30 之间（厘米）",
                        operation=op_index,
                    )
                size_cm[key] = size_value
            if not size_cm:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 set_image_size 至少提供 width/height 之一",
                    operation=op_index,
                )
            old_width = int(shape.width)
            old_height = int(shape.height)
            if "width" in size_cm and "height" in size_cm:
                new_width = int(Cm(size_cm["width"]))
                new_height = int(Cm(size_cm["height"]))
            elif "width" in size_cm:
                new_width = int(Cm(size_cm["width"]))
                new_height = (
                    int(round(new_width * old_height / old_width))
                    if old_width > 0 and old_height > 0
                    else old_height
                )
            else:
                new_height = int(Cm(size_cm["height"]))
                new_width = (
                    int(round(new_height * old_width / old_height))
                    if old_width > 0 and old_height > 0
                    else old_width
                )
            shape.width = new_width
            shape.height = new_height
            images_resized += 1
        elif op == "set_image_crop":
            from docx.oxml import OxmlElement
            from docx.oxml.ns import qn

            unknown_keys = set(raw_op) - {"op", "index", "crop"}
            if unknown_keys:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 set_image_crop 含未知字段: {sorted(unknown_keys)}",
                    operation=op_index,
                )
            shape, err = word_image_at(raw_op.get("index"), op_index)
            if err:
                return err
            raw_crop = raw_op.get("crop")
            if not isinstance(raw_crop, dict):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 crop 必须是对象", operation=op_index
                )
            unknown_sides = set(raw_crop) - {"left", "right", "top", "bottom"}
            if unknown_sides:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 crop 含未知字段: {sorted(unknown_sides)}",
                    operation=op_index,
                )
            crop_values: dict[str, float] = {}
            for side in ("left", "right", "top", "bottom"):
                if side not in raw_crop or raw_crop.get(side) is None:
                    continue
                raw_value = raw_crop.get(side)
                if isinstance(raw_value, bool):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 crop.{side} 必须是 0-100 的百分比数字",
                        operation=op_index,
                    )
                try:
                    crop_value = float(raw_value)
                except (TypeError, ValueError, OverflowError):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 crop.{side} 必须是 0-100 的百分比数字",
                        operation=op_index,
                    )
                if crop_value != crop_value or crop_value < 0 or crop_value >= 100:
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的 crop.{side} 需在 0 到小于 100 之间（百分比）",
                        operation=op_index,
                    )
                crop_values[side] = crop_value
            if not crop_values:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 crop 至少提供 left/right/top/bottom 之一",
                    operation=op_index,
                )
            current_crop = {"left": 0.0, "right": 0.0, "top": 0.0, "bottom": 0.0}
            crop_nodes = shape._inline.xpath(".//a:srcRect")
            if crop_nodes:
                crop_node = crop_nodes[0]
                for attr, side in (("l", "left"), ("r", "right"), ("t", "top"), ("b", "bottom")):
                    raw_existing = crop_node.get(attr)
                    if raw_existing is not None:
                        try:
                            current_crop[side] = int(raw_existing) / 1000.0
                        except (TypeError, ValueError):
                            current_crop[side] = 0.0
            final_crop = {**current_crop, **crop_values}
            if final_crop["left"] + final_crop["right"] >= 100:
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"operations[{op_index}] 的左右裁剪合计必须小于 100%",
                    operation=op_index,
                )
            if final_crop["top"] + final_crop["bottom"] >= 100:
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"operations[{op_index}] 的上下裁剪合计必须小于 100%",
                    operation=op_index,
                )
            blips = shape._inline.xpath(".//a:blip")
            if not blips:
                return _error(
                    tool,
                    "READ_FAILED",
                    f"operations[{op_index}] 目标图片缺少图像节点，无法设置裁剪",
                    operation=op_index,
                )
            blip_fill = blips[0].getparent()
            if blip_fill is None:
                return _error(
                    tool,
                    "READ_FAILED",
                    f"operations[{op_index}] 目标图片缺少填充节点，无法设置裁剪",
                    operation=op_index,
                )
            src_rect = blip_fill.find(qn("a:srcRect"))
            if all(abs(final_crop[side]) < 1e-9 for side in ("left", "right", "top", "bottom")):
                if src_rect is not None:
                    blip_fill.remove(src_rect)
            else:
                if src_rect is None:
                    src_rect = OxmlElement("a:srcRect")
                    blips[0].addnext(src_rect)
                for attr, side in (("l", "left"), ("r", "right"), ("t", "top"), ("b", "bottom")):
                    src_rect.set(attr, str(int(round(final_crop[side] * 1000))))
            images_cropped += 1
        elif op == "set_page_setup":
            from docx.enum.section import WD_ORIENT
            from docx.enum.text import WD_ALIGN_PARAGRAPH as WD_ALIGN
            from docx.oxml import OxmlElement
            from docx.oxml.ns import qn
            from docx.shared import Cm

            paper_sizes = {
                "a4": (Cm(21.0), Cm(29.7)),
                "a3": (Cm(29.7), Cm(42.0)),
                "a5": (Cm(14.8), Cm(21.0)),
                "b5": (Cm(17.6), Cm(25.0)),
                "letter": (Cm(21.59), Cm(27.94)),
            }
            orientation_raw = raw_op.get("orientation")
            orientation: str | None = None
            if orientation_raw is not None:
                orientation = _as_text(orientation_raw).strip().lower()
                if orientation not in {"portrait", "landscape"}:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 orientation 仅支持 portrait/landscape",
                        operation=op_index,
                    )
            paper: str | None = None
            if raw_op.get("paper") is not None:
                paper = _as_text(raw_op.get("paper")).strip().lower()
                if paper not in paper_sizes:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 paper 仅支持 A4/A3/A5/B5/Letter",
                        operation=op_index,
                    )
            margins: dict[str, float] = {}
            if "margins" in raw_op and raw_op.get("margins") is not None:
                raw_margins = raw_op.get("margins")
                if not isinstance(raw_margins, dict):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 margins 必须是对象", operation=op_index
                    )
                unknown_margins = set(raw_margins) - {"top", "bottom", "left", "right"}
                if unknown_margins:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 margins 含未知字段: {sorted(unknown_margins)}",
                        operation=op_index,
                    )
                for side in ("top", "bottom", "left", "right"):
                    if side in raw_margins and raw_margins[side] is not None:
                        margins[side] = raw_margins[side]
            for side in ("top", "bottom", "left", "right"):
                flat_key = f"margin_{side}"
                if flat_key in raw_op and raw_op.get(flat_key) is not None:
                    margins[side] = raw_op.get(flat_key)
            parsed_margins: dict[str, float] = {}
            for side, raw_value in margins.items():
                if isinstance(raw_value, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 margin_{side} 必须是厘米数字", operation=op_index
                    )
                try:
                    value = float(raw_value)
                except (TypeError, ValueError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 margin_{side} 必须是厘米数字", operation=op_index
                    )
                if value != value or value < 0 or value > 15:
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的 margin_{side} 需在 0-15 厘米之间",
                        operation=op_index,
                    )
                parsed_margins[side] = value

            def parse_distance(key: str) -> tuple[float | None, dict[str, Any] | None]:
                if raw_op.get(key) is None:
                    return None, None
                raw_value = raw_op.get(key)
                if isinstance(raw_value, bool):
                    return None, _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是厘米数字", operation=op_index
                    )
                try:
                    value = float(raw_value)
                except (TypeError, ValueError):
                    return None, _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是厘米数字", operation=op_index
                    )
                if value != value or value < 0 or value > 15:
                    return None, _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的 {key} 需在 0-15 厘米之间",
                        operation=op_index,
                    )
                return value, None

            header_distance, err = parse_distance("header_distance")
            if err:
                return err
            footer_distance, err = parse_distance("footer_distance")
            if err:
                return err
            header_text: str | None = None
            if "header_text" in raw_op:
                header_text = _as_text(raw_op.get("header_text"))
                if len(header_text) > 500:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 header_text 不能超过 500 字", operation=op_index
                    )
            footer_text: str | None = None
            if "footer_text" in raw_op:
                footer_text = _as_text(raw_op.get("footer_text"))
                if len(footer_text) > 500:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 footer_text 不能超过 500 字", operation=op_index
                    )
            different_first_page: bool | None = None
            if "different_first_page" in raw_op and raw_op.get("different_first_page") is not None:
                if not isinstance(raw_op.get("different_first_page"), bool):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 different_first_page 必须是布尔值",
                        operation=op_index,
                    )
                different_first_page = bool(raw_op.get("different_first_page"))
            first_page_header_text: str | None = None
            if "first_page_header_text" in raw_op:
                first_page_header_text = _as_text(raw_op.get("first_page_header_text"))
                if len(first_page_header_text) > 500:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 first_page_header_text 不能超过 500 字",
                        operation=op_index,
                    )
            first_page_footer_text: str | None = None
            if "first_page_footer_text" in raw_op:
                first_page_footer_text = _as_text(raw_op.get("first_page_footer_text"))
                if len(first_page_footer_text) > 500:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 first_page_footer_text 不能超过 500 字",
                        operation=op_index,
                    )
            first_page_texts_provided = (
                "first_page_header_text" in raw_op or "first_page_footer_text" in raw_op
            )
            if first_page_texts_provided and different_first_page is False:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 关闭 different_first_page 时不能设置首页页眉页脚",
                    operation=op_index,
                )
            if first_page_texts_provided and different_first_page is None:
                different_first_page = True
            odd_and_even_pages: bool | None = None
            if "odd_and_even_pages" in raw_op and raw_op.get("odd_and_even_pages") is not None:
                if not isinstance(raw_op.get("odd_and_even_pages"), bool):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 odd_and_even_pages 必须是布尔值",
                        operation=op_index,
                    )
                odd_and_even_pages = bool(raw_op.get("odd_and_even_pages"))
            even_page_header_text: str | None = None
            if "even_page_header_text" in raw_op:
                even_page_header_text = _as_text(raw_op.get("even_page_header_text"))
                if len(even_page_header_text) > 500:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 even_page_header_text 不能超过 500 字",
                        operation=op_index,
                    )
            even_page_footer_text: str | None = None
            if "even_page_footer_text" in raw_op:
                even_page_footer_text = _as_text(raw_op.get("even_page_footer_text"))
                if len(even_page_footer_text) > 500:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 even_page_footer_text 不能超过 500 字",
                        operation=op_index,
                    )
            even_page_texts_provided = (
                "even_page_header_text" in raw_op or "even_page_footer_text" in raw_op
            )
            if even_page_texts_provided and odd_and_even_pages is False:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 关闭 odd_and_even_pages 时不能设置偶数页页眉页脚",
                    operation=op_index,
                )
            if even_page_texts_provided and odd_and_even_pages is None:
                odd_and_even_pages = True
            page_number = raw_op.get("page_number", False)
            if not isinstance(page_number, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 page_number 必须是布尔值", operation=op_index
                )
            align_map = {
                "left": WD_ALIGN.LEFT,
                "center": WD_ALIGN.CENTER,
                "right": WD_ALIGN.RIGHT,
            }
            page_number_align: str | None = None
            if raw_op.get("page_number_align") is not None:
                page_number_align = _as_text(raw_op.get("page_number_align")).strip().lower()
                if page_number_align not in align_map:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 page_number_align 仅支持 left/center/right",
                        operation=op_index,
                    )
            page_number_format_set = False
            page_number_format_value: str | None = None
            if "page_number_format" in raw_op:
                page_number_format_set = True
                raw_format = raw_op.get("page_number_format")
                if raw_format is not None:
                    if not isinstance(raw_format, str):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 page_number_format 仅支持 decimal/lower_roman/upper_roman/lower_letter/upper_letter/auto",
                            operation=op_index,
                        )
                    format_key = raw_format.strip().lower().replace("_", "")
                    format_map = {
                        "": None,
                        "auto": None,
                        "default": None,
                        "none": None,
                        "decimal": "decimal",
                        "lowerroman": "lowerRoman",
                        "upperroman": "upperRoman",
                        "lowerletter": "lowerLetter",
                        "upperletter": "upperLetter",
                    }
                    if format_key not in format_map:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 page_number_format 仅支持 decimal/lower_roman/upper_roman/lower_letter/upper_letter/auto",
                            operation=op_index,
                        )
                    page_number_format_value = format_map[format_key]
            page_number_start_set = False
            page_number_start_value: int | None = None
            if "page_number_start" in raw_op:
                page_number_start_set = True
                raw_start = raw_op.get("page_number_start")
                if raw_start is not None:
                    if isinstance(raw_start, bool):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 page_number_start 必须是 1-9999 的整数",
                            operation=op_index,
                        )
                    if isinstance(raw_start, str) and raw_start.strip().lower() in {
                        "",
                        "auto",
                        "none",
                        "default",
                    }:
                        page_number_start_value = None
                    else:
                        try:
                            page_start_number = int(raw_start)
                        except (TypeError, ValueError):
                            return _error(
                                tool,
                                "INVALID_INPUT",
                                f"operations[{op_index}] 的 page_number_start 必须是 1-9999 的整数",
                                operation=op_index,
                            )
                        if isinstance(raw_start, float) and raw_start != page_start_number:
                            return _error(
                                tool,
                                "INVALID_INPUT",
                                f"operations[{op_index}] 的 page_number_start 必须是 1-9999 的整数",
                                operation=op_index,
                            )
                        if page_start_number < 1 or page_start_number > 9999:
                            return _error(
                                tool,
                                "INDEX_OUT_OF_RANGE",
                                f"operations[{op_index}] 的 page_number_start 需在 1-9999 之间",
                                operation=op_index,
                            )
                        page_number_start_value = page_start_number
            if (
                orientation is None
                and paper is None
                and not parsed_margins
                and header_distance is None
                and footer_distance is None
                and "header_text" not in raw_op
                and "footer_text" not in raw_op
                and different_first_page is None
                and not first_page_texts_provided
                and odd_and_even_pages is None
                and not even_page_texts_provided
                and not page_number
                and not page_number_format_set
                and not page_number_start_set
            ):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 至少提供一项页面设置（纸张/方向/页边距/页眉页脚/页码）",
                    operation=op_index,
                )
            target_sections = list(doc.sections)
            if raw_op.get("section") is not None:
                raw_section = raw_op.get("section")
                if isinstance(raw_section, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 section 必须是整数", operation=op_index
                    )
                try:
                    section_index = int(raw_section)
                except (TypeError, ValueError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 section 必须是整数", operation=op_index
                    )
                if section_index < 1 or section_index > len(target_sections):
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的 section 超出范围（1-{len(target_sections)}）",
                        operation=op_index,
                    )
                target_sections = [target_sections[section_index - 1]]

            def set_story_text(container: Any, text: str, align: Any = None) -> None:
                paragraphs_in_story = container.paragraphs
                if paragraphs_in_story:
                    para = paragraphs_in_story[0]
                    for extra in paragraphs_in_story[1:]:
                        extra._element.getparent().remove(extra._element)
                else:
                    para = container.add_paragraph()
                for child in list(para._p):
                    if child.tag != qn("w:pPr"):
                        para._p.remove(child)
                for part in re.split(r"(\{page\}|\{pages\})", text):
                    if not part:
                        continue
                    if part in {"{page}", "{pages}"}:
                        fld = OxmlElement("w:fldSimple")
                        fld.set(qn("w:instr"), " PAGE " if part == "{page}" else " NUMPAGES ")
                        run_el = OxmlElement("w:r")
                        text_el = OxmlElement("w:t")
                        text_el.text = "1"
                        run_el.append(text_el)
                        fld.append(run_el)
                        para._p.append(fld)
                    else:
                        para.add_run(part)
                if align is not None:
                    para.alignment = align

            updated_sections = 0
            if odd_and_even_pages is not None:
                doc.settings.odd_and_even_pages_header_footer = odd_and_even_pages
            for section in target_sections:
                if paper is not None:
                    is_landscape = (
                        orientation == "landscape"
                        if orientation is not None
                        else section.orientation == WD_ORIENT.LANDSCAPE
                    )
                    width, height = paper_sizes[paper]
                    section.page_width = height if is_landscape else width
                    section.page_height = width if is_landscape else height
                    section.orientation = WD_ORIENT.LANDSCAPE if is_landscape else WD_ORIENT.PORTRAIT
                elif orientation is not None:
                    is_landscape = orientation == "landscape"
                    width = section.page_width
                    height = section.page_height
                    if width is not None and height is not None:
                        if is_landscape and width < height:
                            section.page_width, section.page_height = height, width
                        elif not is_landscape and width > height:
                            section.page_width, section.page_height = height, width
                    section.orientation = WD_ORIENT.LANDSCAPE if is_landscape else WD_ORIENT.PORTRAIT
                if "top" in parsed_margins:
                    section.top_margin = Cm(parsed_margins["top"])
                if "bottom" in parsed_margins:
                    section.bottom_margin = Cm(parsed_margins["bottom"])
                if "left" in parsed_margins:
                    section.left_margin = Cm(parsed_margins["left"])
                if "right" in parsed_margins:
                    section.right_margin = Cm(parsed_margins["right"])
                if header_distance is not None:
                    section.header_distance = Cm(header_distance)
                if footer_distance is not None:
                    section.footer_distance = Cm(footer_distance)
                if "header_text" in raw_op:
                    try:
                        section.header.is_linked_to_previous = False
                    except Exception:  # noqa: BLE001
                        pass
                    set_story_text(section.header, header_text or "")
                if "footer_text" in raw_op or page_number:
                    footer_value = footer_text if "footer_text" in raw_op else ""
                    if page_number and "{page}" not in footer_value:
                        footer_value = (footer_value + " " if footer_value else "") + "{page}"
                    footer_align = align_map[page_number_align] if page_number_align else (
                        WD_ALIGN.CENTER if page_number else None
                    )
                    try:
                        section.footer.is_linked_to_previous = False
                    except Exception:  # noqa: BLE001
                        pass
                    set_story_text(section.footer, footer_value, footer_align)
                if different_first_page is not None:
                    section.different_first_page_header_footer = different_first_page
                if "first_page_header_text" in raw_op:
                    try:
                        section.first_page_header.is_linked_to_previous = False
                    except Exception:  # noqa: BLE001
                        pass
                    set_story_text(section.first_page_header, first_page_header_text or "")
                if "first_page_footer_text" in raw_op:
                    try:
                        section.first_page_footer.is_linked_to_previous = False
                    except Exception:  # noqa: BLE001
                        pass
                    set_story_text(section.first_page_footer, first_page_footer_text or "")
                if "even_page_header_text" in raw_op:
                    try:
                        section.even_page_header.is_linked_to_previous = False
                    except Exception:  # noqa: BLE001
                        pass
                    set_story_text(section.even_page_header, even_page_header_text or "")
                if "even_page_footer_text" in raw_op:
                    try:
                        section.even_page_footer.is_linked_to_previous = False
                    except Exception:  # noqa: BLE001
                        pass
                    set_story_text(section.even_page_footer, even_page_footer_text or "")
                if page_number_format_set or page_number_start_set:
                    sect_pr = section._sectPr
                    pg_num = sect_pr.find(qn("w:pgNumType"))
                    if pg_num is None:
                        pg_num = OxmlElement("w:pgNumType")
                        successors = (
                            "w:cols",
                            "w:formProt",
                            "w:vAlign",
                            "w:noEndnote",
                            "w:titlePg",
                            "w:textDirection",
                            "w:bidi",
                            "w:rtlGutter",
                            "w:docGrid",
                            "w:printerSettings",
                            "w:sectPrChange",
                        )
                        for successor_tag in successors:
                            successor = sect_pr.find(qn(successor_tag))
                            if successor is not None:
                                successor.addprevious(pg_num)
                                break
                        else:
                            sect_pr.append(pg_num)
                    if page_number_format_set:
                        if page_number_format_value is None:
                            pg_num.attrib.pop(qn("w:fmt"), None)
                        else:
                            pg_num.set(qn("w:fmt"), page_number_format_value)
                    if page_number_start_set:
                        if page_number_start_value is None:
                            pg_num.attrib.pop(qn("w:start"), None)
                        else:
                            pg_num.set(qn("w:start"), str(page_number_start_value))
                    if not any(pg_num.attrib):
                        sect_pr.remove(pg_num)
                updated_sections += 1
            page_setups_total += updated_sections
        elif op == "set_section_columns":
            from docx.oxml import OxmlElement
            from docx.oxml.ns import qn

            unknown_keys = set(raw_op) - {"op", "section", "columns", "spacing_cm", "separator"}
            if unknown_keys:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 set_section_columns 含未知字段: {sorted(unknown_keys)}",
                    operation=op_index,
                )
            if not any(key in raw_op for key in ("columns", "spacing_cm", "separator")):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 至少提供 columns/spacing_cm/separator 之一",
                    operation=op_index,
                )
            columns_value: int | None = None
            if "columns" in raw_op and raw_op.get("columns") is not None:
                raw_columns = raw_op.get("columns")
                if isinstance(raw_columns, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 columns 必须是整数", operation=op_index
                    )
                try:
                    columns_value = int(raw_columns)
                except (TypeError, ValueError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 columns 必须是整数", operation=op_index
                    )
                if isinstance(raw_columns, float) and raw_columns != columns_value:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 columns 必须是整数", operation=op_index
                    )
                if columns_value < 1 or columns_value > 6:
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的 columns 需在 1-6 之间",
                        operation=op_index,
                    )
            spacing_twips: int | None = None
            if "spacing_cm" in raw_op and raw_op.get("spacing_cm") is not None:
                raw_spacing = raw_op.get("spacing_cm")
                if isinstance(raw_spacing, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 spacing_cm 必须是厘米数字", operation=op_index
                    )
                try:
                    spacing_value = float(raw_spacing)
                except (TypeError, ValueError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 spacing_cm 必须是厘米数字", operation=op_index
                    )
                if spacing_value != spacing_value or spacing_value < 0 or spacing_value > 10:
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的 spacing_cm 需在 0-10 厘米之间",
                        operation=op_index,
                    )
                spacing_twips = int(round(spacing_value * 1440 / 2.54))
            separator_value: bool | None = None
            if "separator" in raw_op and raw_op.get("separator") is not None:
                if not isinstance(raw_op.get("separator"), bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 separator 必须是布尔值", operation=op_index
                    )
                separator_value = bool(raw_op.get("separator"))

            target_sections = list(doc.sections)
            if raw_op.get("section") is not None:
                raw_section = raw_op.get("section")
                if isinstance(raw_section, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 section 必须是整数", operation=op_index
                    )
                try:
                    section_index = int(raw_section)
                except (TypeError, ValueError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 section 必须是整数", operation=op_index
                    )
                if section_index < 1 or section_index > len(target_sections):
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的 section 超出范围（1-{len(target_sections)}）",
                        operation=op_index,
                    )
                target_sections = [target_sections[section_index - 1]]

            def existing_int(raw: str | None, default: int) -> int:
                if raw is None:
                    return default
                try:
                    return int(raw)
                except (TypeError, ValueError):
                    return default

            updated_columns = 0
            for section in target_sections:
                sect_pr = section._sectPr
                cols = sect_pr.find(qn("w:cols"))
                if cols is None:
                    cols = OxmlElement("w:cols")
                    successors = (
                        "w:formProt",
                        "w:vAlign",
                        "w:noEndnote",
                        "w:titlePg",
                        "w:textDirection",
                        "w:bidi",
                        "w:rtlGutter",
                        "w:docGrid",
                        "w:printerSettings",
                        "w:sectPrChange",
                    )
                    for successor_tag in successors:
                        successor = sect_pr.find(qn(successor_tag))
                        if successor is not None:
                            successor.addprevious(cols)
                            break
                    else:
                        sect_pr.append(cols)
                current_count = max(1, existing_int(cols.get(qn("w:num")), 1))
                current_space = existing_int(cols.get(qn("w:space")), 720)
                current_separator = cols.get(qn("w:sep")) in {"1", "true", "on"}
                final_count = columns_value if columns_value is not None else current_count
                final_space = spacing_twips if spacing_twips is not None else current_space
                final_separator = separator_value if separator_value is not None else current_separator
                if final_count > 1:
                    cols.set(qn("w:num"), str(final_count))
                else:
                    cols.attrib.pop(qn("w:num"), None)
                cols.set(qn("w:space"), str(final_space))
                if final_separator and final_count > 1:
                    cols.set(qn("w:sep"), "1")
                else:
                    cols.attrib.pop(qn("w:sep"), None)
                updated_columns += 1
            section_columns_total += updated_columns
        elif op == "insert_section_break":
            from docx.enum.section import WD_SECTION
            from docx.oxml.ns import qn

            unknown_keys = set(raw_op) - {"op", "index", "start_type"}
            if unknown_keys:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 insert_section_break 含未知字段: {sorted(unknown_keys)}",
                    operation=op_index,
                )
            start_type_map = {
                "continuous": WD_SECTION.CONTINUOUS,
                "next_page": WD_SECTION.NEW_PAGE,
                "even_page": WD_SECTION.EVEN_PAGE,
                "odd_page": WD_SECTION.ODD_PAGE,
            }
            raw_start_type = raw_op.get("start_type")
            start_type_key = "next_page"
            if raw_start_type is not None:
                if not isinstance(raw_start_type, str):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 start_type 仅支持 continuous/next_page/even_page/odd_page",
                        operation=op_index,
                    )
                start_type_key = raw_start_type.strip().lower()
                if start_type_key not in start_type_map:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 start_type 仅支持 continuous/next_page/even_page/odd_page",
                        operation=op_index,
                    )
            target_paragraph: Any = None
            if raw_op.get("index") is not None:
                raw_index = raw_op.get("index")
                if isinstance(raw_index, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 index 必须是整数", operation=op_index
                    )
                try:
                    break_index = int(raw_index)
                except (TypeError, ValueError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 index 必须是整数", operation=op_index
                    )
                if isinstance(raw_index, float) and raw_index != break_index:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 index 必须是整数", operation=op_index
                    )
                paragraphs_before = _word_body_paragraphs(doc)
                if break_index < 0 or break_index >= len(paragraphs_before):
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的 index 超出范围（0-{max(0, len(paragraphs_before) - 1)}）",
                        operation=op_index,
                    )
                target_paragraph = paragraphs_before[break_index]
            if target_paragraph is not None:
                body = doc.element.body
                containing_sect_pr = None
                seen_target = False
                for child in body:
                    if child is target_paragraph._p:
                        seen_target = True
                    if not seen_target:
                        continue
                    if child.tag == qn("w:p"):
                        p_pr = child.find(qn("w:pPr"))
                        para_sect_pr = p_pr.find(qn("w:sectPr")) if p_pr is not None else None
                        if para_sect_pr is not None:
                            containing_sect_pr = para_sect_pr
                            break
                    elif child.tag == qn("w:sectPr"):
                        containing_sect_pr = child
                        break
                if containing_sect_pr is None:
                    containing_sect_pr = body.sectPr
                break_para = doc.add_paragraph()
                break_para._p.set_sectPr(containing_sect_pr.clone())
                target_paragraph._p.addprevious(break_para._p)
                containing_sect_pr.start_type = start_type_map[start_type_key]
            else:
                doc.add_section(start_type_map[start_type_key])
            section_breaks_total += 1
        elif op in {"add_footnote", "add_endnote"}:
            note_kind = "footnote" if op == "add_footnote" else "endnote"
            note_label = "脚注" if note_kind == "footnote" else "尾注"
            raw_index = raw_op.get("index")
            if raw_index is None or isinstance(raw_index, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 index", operation=op_index
                )
            try:
                note_index = int(raw_index)
            except (TypeError, ValueError):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 index 必须是整数", operation=op_index
                )
            if isinstance(raw_index, float) and raw_index != note_index:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 index 必须是整数", operation=op_index
                )
            note_text = _as_text(raw_op.get("text"))
            if not note_text.strip():
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 缺少{note_label}内容 text", operation=op_index
                )
            if len(note_text) > 2000:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的{note_label}内容不能超过 2000 字", operation=op_index
                )
            paragraphs_now = _word_body_paragraphs(doc)
            if note_index < 0 or note_index >= len(paragraphs_now):
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"operations[{op_index}] 的段落索引 {note_index} 超出范围（当前非空段落数 {len(paragraphs_now)}）",
                    operation=op_index,
                )
            _word_add_note(doc, note_kind, paragraphs_now[note_index]._p, note_text)
            if note_kind == "footnote":
                footnotes_added += 1
            else:
                endnotes_added += 1
        elif op in {"update_footnote", "update_endnote", "delete_footnote", "delete_endnote"}:
            note_kind = "footnote" if op.endswith("_footnote") else "endnote"
            note_label = "脚注" if note_kind == "footnote" else "尾注"
            raw_note_id = raw_op.get("id")
            if raw_note_id is None:
                raw_note_id = raw_op.get("note")
            if raw_note_id is None or isinstance(raw_note_id, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 id", operation=op_index
                )
            try:
                target_note_id = int(raw_note_id)
            except (TypeError, ValueError):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 id 必须是整数", operation=op_index
                )
            if isinstance(raw_note_id, float) and raw_note_id != target_note_id:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 id 必须是整数", operation=op_index
                )
            if op.startswith("update_"):
                updated_note_text = _as_text(raw_op.get("text"))
                if not updated_note_text.strip():
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 缺少{note_label}内容 text", operation=op_index
                    )
                if len(updated_note_text) > 2000:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的{note_label}内容不能超过 2000 字",
                        operation=op_index,
                    )
                if not _word_update_note(doc, note_kind, target_note_id, updated_note_text):
                    return _error(
                        tool, "NOTE_NOT_FOUND", f"operations[{op_index}] 未找到{note_label} {target_note_id}", operation=op_index
                    )
                if note_kind == "footnote":
                    footnotes_updated += 1
                else:
                    endnotes_updated += 1
            else:
                if not _word_delete_note(doc, note_kind, target_note_id):
                    return _error(
                        tool, "NOTE_NOT_FOUND", f"operations[{op_index}] 未找到{note_label} {target_note_id}", operation=op_index
                    )
                if note_kind == "footnote":
                    footnotes_deleted += 1
                else:
                    endnotes_deleted += 1
        elif op == "set_track_changes":
            if "enabled" not in raw_op or not isinstance(raw_op.get("enabled"), bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 enabled 必须是布尔值", operation=op_index
                )
            _word_set_track_changes(doc, raw_op["enabled"])
            track_changes_updated += 1
        elif op == "track_replace":
            find_text = _as_text(raw_op.get("find"))
            if not find_text:
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 缺少 find", operation=op_index)
            replacement_text = (
                _as_text(raw_op.get("replace")) if raw_op.get("replace") is not None else ""
            )
            track_scope = _as_text(raw_op.get("scope") or "all").strip().lower()
            if track_scope not in {"all", "body", "tables"}:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 scope 仅支持 all/body/tables",
                    operation=op_index,
                )
            track_author = _as_text(raw_op.get("author") or "").strip() or "AI助手"
            if len(track_author) > 50:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 author 不能超过 50 字", operation=op_index
                )
            revision_date = _word_revision_now()
            track_id_counter = _word_revision_id_counter(doc)
            track_count = 0
            target_paragraphs: list[Any] = []
            if track_scope in {"all", "body"}:
                target_paragraphs.extend(doc.paragraphs)
            if track_scope in {"all", "tables"}:
                seen_paragraphs: set[int] = set()
                for table in doc.tables:
                    for row in table.rows:
                        for cell in row.cells:
                            for para in cell.paragraphs:
                                key = id(para._p)
                                if key in seen_paragraphs:
                                    continue
                                seen_paragraphs.add(key)
                                target_paragraphs.append(para)
            for para in target_paragraphs:
                if find_text not in para.text:
                    continue
                replaced_in_para = _word_tracked_replace_paragraph(
                    para._p,
                    find_text,
                    replacement_text,
                    track_author,
                    revision_date,
                    track_id_counter,
                )
                if replaced_in_para < 0:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 目标段落包含图片、制表符或超链接等复杂内容，暂不支持修订替换",
                        operation=op_index,
                    )
                track_count += replaced_in_para
            if track_count == 0:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 正文或表格中未找到要替换的文字: {find_text}",
                    operation=op_index,
                )
            tracked_replacements += track_count
        elif op in {"accept_changes", "reject_changes"}:
            accepted_flag = op == "accept_changes"
            processed_changes = _word_apply_changes(doc, accepted_flag)
            if accepted_flag:
                revisions_accepted += processed_changes
            else:
                revisions_rejected += processed_changes
        elif op == "compare_document":
            raw_compare = _as_text(raw_op.get("compare_path")).strip()
            if not raw_compare:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 缺少 compare_path", operation=op_index
                )
            compare_arguments = dict(arguments)
            compare_arguments["compare_path"] = raw_compare
            baseline_path, baseline_err = _resolve_read_path(
                compare_arguments, "compare_path", _WORD_EXTS, WORD_EDIT_TOOL
            )
            if baseline_err:
                return baseline_err
            compare_author = _as_text(raw_op.get("author") or "").strip() or "IHUI 文档比较"
            if len(compare_author) > 50:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 author 不能超过 50 字", operation=op_index
                )
            from docx import Document

            try:
                baseline_doc = Document(str(baseline_path))
            except Exception as exc:  # noqa: BLE001
                return _error(
                    tool, "READ_FAILED", f"operations[{op_index}] 比较基准文档读取失败: {exc}", operation=op_index
                )
            compare_stats = _word_compare_documents(
                doc, baseline_doc, compare_author, _word_revision_now()
            )
            compare_inserted += compare_stats["inserted"]
            compare_deleted += compare_stats["deleted"]
            compare_unchanged += compare_stats["unchanged"]
        elif op == "set_header_footer_image":
            from docx.enum.text import WD_ALIGN_PARAGRAPH as WD_ALIGN
            from docx.oxml.ns import qn
            from docx.shared import Cm
            from PIL import Image

            allowed_keys = {"op", "position", "image_path", "width", "height", "align", "section", "clear"}
            unknown_keys = set(raw_op) - allowed_keys
            if unknown_keys:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 含未知字段: {sorted(unknown_keys)}",
                    operation=op_index,
                )
            story_position = _as_text(raw_op.get("position") or "header").strip().lower()
            if story_position not in {"header", "footer"}:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 position 仅支持 header/footer",
                    operation=op_index,
                )
            clear_flag = raw_op.get("clear", False)
            if not isinstance(clear_flag, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 clear 必须是布尔值", operation=op_index
                )
            raw_image = _as_text(raw_op.get("image_path") or "").strip()
            if not raw_image and not clear_flag:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 需要 image_path，或传 clear=true 清除已有图片",
                    operation=op_index,
                )
            image_abs = None
            pixel_w = pixel_h = 0
            width_cm: float | None = None
            height_cm: float | None = None
            align_map = {"left": WD_ALIGN.LEFT, "center": WD_ALIGN.CENTER, "right": WD_ALIGN.RIGHT}
            align_key = _as_text(raw_op.get("align") or "center").strip().lower()
            if align_key not in align_map:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 align 仅支持 left/center/right",
                    operation=op_index,
                )
            if raw_image:
                image_abs, err = _resolve_read_path(
                    {"path": raw_image, "__tool_name": tool},
                    "path",
                    frozenset({".png", ".jpg", ".jpeg"}),
                    tool,
                )
                if err:
                    return err
                try:
                    with Image.open(str(image_abs)) as img:
                        pixel_w, pixel_h = img.size
                except Exception as exc:  # noqa: BLE001
                    return _error(tool, "READ_FAILED", f"图片无法读取: {exc}", operation=op_index)
                if pixel_w <= 0 or pixel_h <= 0:
                    return _error(tool, "READ_FAILED", "图片尺寸无效", operation=op_index)

                def parse_header_image_size(key: str) -> tuple[float | None, dict[str, Any] | None]:
                    if key not in raw_op or raw_op.get(key) is None:
                        return None, None
                    raw_size = raw_op.get(key)
                    if isinstance(raw_size, bool):
                        return None, _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是数字（厘米）", operation=op_index
                        )
                    try:
                        value = float(raw_size)
                    except (TypeError, ValueError, OverflowError):
                        return None, _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是数字（厘米）", operation=op_index
                        )
                    if value != value or value in (float("inf"), float("-inf")) or value < 0.5 or value > 30:
                        return None, _error(
                            tool,
                            "INDEX_OUT_OF_RANGE",
                            f"operations[{op_index}] 的 {key} 需在 0.5-30 之间（厘米）",
                            operation=op_index,
                        )
                    return value, None

                width_raw_cm, err = parse_header_image_size("width")
                if err:
                    return err
                height_raw_cm, err = parse_header_image_size("height")
                if err:
                    return err
                width_cm, height_cm = width_raw_cm, height_raw_cm
                if width_cm is None and height_cm is None:
                    natural_w_cm = max(0.05, pixel_w / 96.0 * 2.54)
                    natural_h_cm = max(0.05, pixel_h / 96.0 * 2.54)
                    scale = min(1.0, 10.0 / natural_w_cm, 4.0 / natural_h_cm)
                    width_cm = round(natural_w_cm * scale, 2)
                    height_cm = round(natural_h_cm * scale, 2)
            targets, err = _word_story_targets(
                doc, story_position, raw_op.get("section"), op_index, tool
            )
            if err:
                return err
            if not targets:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 未找到可设置的页眉或页脚",
                    operation=op_index,
                )
            for story in targets:
                _word_clear_story_images(story)
                if image_abs is not None:
                    story_paragraphs = list(story.paragraphs)
                    target_paragraph = next(
                        (
                            paragraph
                            for paragraph in story_paragraphs
                            if not paragraph.text.strip()
                            and paragraph._p.find(qn("w:drawing")) is None
                        ),
                        None,
                    )
                    if target_paragraph is None:
                        target_paragraph = story.add_paragraph()
                    target_paragraph.alignment = align_map[align_key]
                    picture_run = target_paragraph.add_run()
                    picture_kwargs: dict[str, Any] = {}
                    if width_cm is not None:
                        picture_kwargs["width"] = Cm(width_cm)
                    if height_cm is not None:
                        picture_kwargs["height"] = Cm(height_cm)
                    picture_run.add_picture(str(image_abs), **picture_kwargs)
            header_footer_images_set += 1
        elif op == "set_watermark":
            raw_text = raw_op.get("text")
            watermark_text = _as_text(raw_text).strip()
            if len(watermark_text) > 80:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的水印文字不能超过 80 字", operation=op_index
                )
            watermark_color = "C0C0C0"
            if watermark_text:
                if "color" in raw_op and raw_op.get("color") is not None:
                    raw_color = _as_text(raw_op.get("color")).strip().lstrip("#").upper()
                    if not re.fullmatch(r"[0-9A-F]{6}", raw_color):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 color 必须是 6 位十六进制颜色",
                            operation=op_index,
                        )
                    watermark_color = raw_color
                watermark_opacity: Any = 50
                if "opacity" in raw_op and raw_op.get("opacity") is not None:
                    raw_opacity = raw_op.get("opacity")
                    if isinstance(raw_opacity, bool) or not isinstance(raw_opacity, (int, float)):
                        return _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的 opacity 必须是 0-100 的数字", operation=op_index
                        )
                    if raw_opacity < 0 or raw_opacity > 100:
                        return _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的 opacity 必须在 0-100 之间", operation=op_index
                        )
                    watermark_opacity = int(raw_opacity) if float(raw_opacity).is_integer() else round(float(raw_opacity), 2)
                watermark_rotation: Any = -45
                if "rotation" in raw_op and raw_op.get("rotation") is not None:
                    raw_rotation = raw_op.get("rotation")
                    if isinstance(raw_rotation, bool) or not isinstance(raw_rotation, (int, float)):
                        return _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的 rotation 必须是 -180 到 180 的数字", operation=op_index
                        )
                    if raw_rotation < -180 or raw_rotation > 180:
                        return _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的 rotation 必须在 -180 到 180 之间", operation=op_index
                        )
                    watermark_rotation = int(raw_rotation) if float(raw_rotation).is_integer() else round(float(raw_rotation), 2)
                watermark_font_size: Any = 72
                if "font_size" in raw_op and raw_op.get("font_size") is not None:
                    raw_font_size = raw_op.get("font_size")
                    if isinstance(raw_font_size, bool) or not isinstance(raw_font_size, (int, float)):
                        return _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的 font_size 必须是 6-300 的数字", operation=op_index
                        )
                    if raw_font_size < 6 or raw_font_size > 300:
                        return _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的 font_size 必须在 6-300 之间", operation=op_index
                        )
                    watermark_font_size = int(raw_font_size) if float(raw_font_size).is_integer() else round(float(raw_font_size), 2)
            for header_part in _word_header_parts(doc):
                _word_remove_watermarks(_word_header_root(header_part))
            if watermark_text:
                specs = {
                    "text": watermark_text,
                    "color": watermark_color,
                    "opacity": watermark_opacity,
                    "rotation": watermark_rotation,
                    "font_size": watermark_font_size,
                }
                unique_headers: list[Any] = []
                seen_header_keys: set[str] = set()
                for section in doc.sections:
                    section_header = section.header
                    try:
                        _ = section_header.paragraphs
                        header_key = str(section_header.part.partname)
                    except Exception:  # noqa: BLE001
                        continue
                    if header_key in seen_header_keys:
                        continue
                    seen_header_keys.add(header_key)
                    unique_headers.append(section_header)
                for serial, section_header in enumerate(unique_headers, start=1):
                    if not _word_add_watermark(section_header, specs, serial):
                        return _error(
                            tool, "WRITE_FAILED", f"operations[{op_index}] 写入水印失败", operation=op_index
                        )
            watermarks_set += 1
        elif op == "add_comment":
            raw_index = raw_op.get("index")
            if raw_index is None or isinstance(raw_index, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 index", operation=op_index
                )
            try:
                comment_index = int(raw_index)
            except (TypeError, ValueError):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 index 必须是整数", operation=op_index
                )
            if isinstance(raw_index, float) and raw_index != comment_index:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 index 必须是整数", operation=op_index
                )
            paragraphs_now = _word_body_paragraphs(doc)
            if comment_index < 0 or comment_index >= len(paragraphs_now):
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"operations[{op_index}] 的段落索引 {comment_index} 超出范围（当前非空段落数 {len(paragraphs_now)}）",
                    operation=op_index,
                )
            comment_text = _as_text(raw_op.get("text"))
            if not comment_text.strip():
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 缺少批注内容 text", operation=op_index)
            if len(comment_text) > 2000:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的批注内容不能超过 2000 字", operation=op_index
                )
            comment_author = _as_text(raw_op.get("author") or "").strip() or "AI助手"
            if len(comment_author) > 50:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 author 不能超过 50 字", operation=op_index
                )
            if "initials" in raw_op and raw_op.get("initials") is not None:
                comment_initials = _as_text(raw_op.get("initials")).strip()
            else:
                comment_initials = "AI"
            if len(comment_initials) > 10:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 initials 不能超过 10 字", operation=op_index
                )
            target_paragraph = paragraphs_now[comment_index]
            new_comment = doc.comments.add_comment(
                comment_text, author=comment_author, initials=comment_initials
            )
            comment_id = new_comment.comment_id
            target_runs = target_paragraph.runs
            if target_runs:
                target_runs[0].mark_comment_range(target_runs[-1], comment_id)
            else:
                from docx.oxml import OxmlElement
                from docx.oxml.ns import qn

                p_el = target_paragraph._p
                start_el = OxmlElement("w:commentRangeStart")
                start_el.set(qn("w:id"), str(comment_id))
                p_el.insert(0, start_el)
                end_el = OxmlElement("w:commentRangeEnd")
                end_el.set(qn("w:id"), str(comment_id))
                ref_run = OxmlElement("w:r")
                ref_el = OxmlElement("w:commentReference")
                ref_el.set(qn("w:id"), str(comment_id))
                ref_run.append(ref_el)
                p_el.append(end_el)
                p_el.append(ref_run)
            comments_added += 1
        elif op == "reply_comment":
            raw_comment_id = raw_op.get("comment")
            if raw_comment_id is None:
                raw_comment_id = raw_op.get("id")
            if raw_comment_id is None or isinstance(raw_comment_id, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 comment", operation=op_index
                )
            try:
                reply_parent_id = int(raw_comment_id)
            except (TypeError, ValueError):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 comment 必须是整数", operation=op_index
                )
            if isinstance(raw_comment_id, float) and raw_comment_id != reply_parent_id:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 comment 必须是整数", operation=op_index
                )
            reply_text = _as_text(raw_op.get("text"))
            if not reply_text.strip():
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 缺少回复内容 text", operation=op_index
                )
            if len(reply_text) > 2000:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的回复内容不能超过 2000 字", operation=op_index
                )
            reply_author = _as_text(raw_op.get("author") or "").strip() or "AI助手"
            if len(reply_author) > 50:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 author 不能超过 50 字", operation=op_index
                )
            if "initials" in raw_op and raw_op.get("initials") is not None:
                reply_initials = _as_text(raw_op.get("initials")).strip()
            else:
                reply_initials = "AI"
            if len(reply_initials) > 10:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 initials 不能超过 10 字", operation=op_index
                )
            parent_elm = _word_comment_elm(doc, reply_parent_id)
            if parent_elm is None:
                return _error(
                    tool,
                    "COMMENT_NOT_FOUND",
                    f"operations[{op_index}] 未找到批注 {reply_parent_id}",
                    operation=op_index,
                )
            thread_meta = _word_comment_threads(doc).get(reply_parent_id, {})
            root_id = int(thread_meta.get("thread_id", reply_parent_id))
            root_elm = _word_comment_elm(doc, root_id)
            if root_elm is None:
                root_elm = parent_elm
            root_para_id = _word_comment_para_id(doc, root_elm)
            reply_comment = doc.comments.add_comment(
                reply_text, author=reply_author, initials=reply_initials
            )
            reply_elm = _word_comment_elm(doc, reply_comment.comment_id)
            reply_para_id = _word_comment_para_id(doc, reply_elm)
            ex_entry = _word_comment_ex_entry(doc, reply_para_id, create=True)
            if ex_entry is not None:
                ex_entry.set(f"{{{_WORD_W15_NS}}}paraIdParent", root_para_id)
            comments_replied += 1
        elif op == "resolve_comment":
            raw_comment_id = raw_op.get("comment")
            if raw_comment_id is None:
                raw_comment_id = raw_op.get("id")
            if raw_comment_id is None or isinstance(raw_comment_id, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 comment", operation=op_index
                )
            try:
                resolve_comment_id = int(raw_comment_id)
            except (TypeError, ValueError):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 comment 必须是整数", operation=op_index
                )
            if isinstance(raw_comment_id, float) and raw_comment_id != resolve_comment_id:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 comment 必须是整数", operation=op_index
                )
            if "resolved" in raw_op and not isinstance(raw_op.get("resolved"), bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 resolved 必须是布尔值", operation=op_index
                )
            resolve_flag = raw_op.get("resolved", True)
            target_elm = _word_comment_elm(doc, resolve_comment_id)
            if target_elm is None:
                return _error(
                    tool,
                    "COMMENT_NOT_FOUND",
                    f"operations[{op_index}] 未找到批注 {resolve_comment_id}",
                    operation=op_index,
                )
            thread_meta = _word_comment_threads(doc).get(resolve_comment_id, {})
            root_id = int(thread_meta.get("thread_id", resolve_comment_id))
            root_elm = _word_comment_elm(doc, root_id)
            if root_elm is None:
                root_elm = target_elm
            root_para_id = _word_comment_para_id(doc, root_elm)
            ex_entry = _word_comment_ex_entry(doc, root_para_id, create=True)
            if ex_entry is not None:
                if resolve_flag:
                    ex_entry.set(f"{{{_WORD_W15_NS}}}done", "1")
                else:
                    ex_entry.attrib.pop(f"{{{_WORD_W15_NS}}}done", None)
            comments_resolved += 1
        elif op == "delete_comment":
            raw_comment_id = raw_op.get("comment")
            if raw_comment_id is None:
                raw_comment_id = raw_op.get("id")
            if raw_comment_id is None or isinstance(raw_comment_id, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 comment", operation=op_index
                )
            try:
                comment_id = int(raw_comment_id)
            except (TypeError, ValueError):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 comment 必须是整数", operation=op_index
                )
            if isinstance(raw_comment_id, float) and raw_comment_id != comment_id:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 comment 必须是整数", operation=op_index
                )
            from docx.oxml.ns import qn

            comments_elm = doc.comments._comments_elm
            comment_elm = comments_elm.get_comment_by_id(comment_id)
            if comment_elm is None:
                return _error(
                    tool,
                    "COMMENT_NOT_FOUND",
                    f"operations[{op_index}] 未找到批注 {comment_id}",
                    operation=op_index,
                )
            thread_meta = _word_comment_threads(doc)
            delete_ids = [comment_id]
            own_meta = thread_meta.get(comment_id, {})
            if own_meta.get("parent_id") is None:
                delete_ids.extend(
                    cid
                    for cid, meta in thread_meta.items()
                    if cid != comment_id and meta.get("thread_id") == comment_id
                )
            for delete_id in delete_ids:
                target_elm = comments_elm.get_comment_by_id(delete_id)
                if target_elm is None:
                    continue
                target_para = _word_comment_last_para(target_elm)
                para_id = target_para.get(qn("w14:paraId")) if target_para is not None else ""
                comments_elm.remove(target_elm)
                _word_remove_comment_ex(doc, para_id)
                target_id = str(delete_id)
                for el in list(doc.element.body.iter()):
                    if el.tag in {qn("w:commentRangeStart"), qn("w:commentRangeEnd")}:
                        if el.get(qn("w:id")) == target_id and el.getparent() is not None:
                            el.getparent().remove(el)
                    elif el.tag == qn("w:commentReference") and el.get(qn("w:id")) == target_id:
                        run_el = el.getparent()
                        if run_el is not None and run_el.tag == qn("w:r") and run_el.getparent() is not None:
                            has_content = any(
                                child.tag in {qn("w:t"), qn("w:drawing"), qn("w:br"), qn("w:tab")}
                                for child in run_el
                            )
                            if not has_content:
                                run_el.getparent().remove(run_el)
                                continue
                        if el.getparent() is not None:
                            el.getparent().remove(el)
                comments_deleted += 1
        elif op == "update_comment":
            raw_comment_id = raw_op.get("comment")
            if raw_comment_id is None:
                raw_comment_id = raw_op.get("id")
            if raw_comment_id is None or isinstance(raw_comment_id, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 comment", operation=op_index
                )
            try:
                update_comment_id = int(raw_comment_id)
            except (TypeError, ValueError):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 comment 必须是整数", operation=op_index
                )
            if isinstance(raw_comment_id, float) and raw_comment_id != update_comment_id:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 comment 必须是整数", operation=op_index
                )
            update_fields: dict[str, Any] = {}
            if "text" in raw_op:
                update_text = _as_text(raw_op.get("text"))
                if not update_text.strip():
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的批注内容 text 不能为空", operation=op_index
                    )
                if len(update_text) > 2000:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的批注内容不能超过 2000 字", operation=op_index
                    )
                update_fields["text"] = update_text
            if "author" in raw_op:
                update_author = _as_text(raw_op.get("author")).strip()
                if len(update_author) > 50:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 author 不能超过 50 字", operation=op_index
                    )
                update_fields["author"] = update_author
            if "initials" in raw_op:
                update_initials = _as_text(raw_op.get("initials")).strip()
                if len(update_initials) > 10:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 initials 不能超过 10 字", operation=op_index
                    )
                update_fields["initials"] = update_initials
            if not update_fields:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 至少提供 text/author/initials 之一",
                    operation=op_index,
                )
            target_comment = doc.comments.get(update_comment_id)
            if target_comment is None:
                return _error(
                    tool,
                    "COMMENT_NOT_FOUND",
                    f"operations[{op_index}] 未找到批注 {update_comment_id}",
                    operation=op_index,
                )
            if "text" in update_fields:
                new_lines = update_fields["text"].split("\n")
                comment_paragraphs = list(target_comment.paragraphs)
                for extra_paragraph in comment_paragraphs[1:]:
                    parent = extra_paragraph._element.getparent()
                    if parent is not None:
                        parent.remove(extra_paragraph._element)
                if target_comment.paragraphs:
                    first_comment_para = target_comment.paragraphs[0]
                else:
                    first_comment_para = target_comment.add_paragraph("")
                _set_word_paragraph_text(first_comment_para, new_lines[0])
                for line in new_lines[1:]:
                    target_comment.add_paragraph(line)
            if "author" in update_fields:
                target_comment.author = update_fields["author"]
            if "initials" in update_fields:
                target_comment.initials = update_fields["initials"]
            comments_updated += 1
        elif op == "delete_hyperlink":
            raw_link_index = raw_op.get("index")
            if raw_link_index is None or isinstance(raw_link_index, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 index", operation=op_index
                )
            try:
                link_index = int(raw_link_index)
            except (TypeError, ValueError):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 index 必须是整数", operation=op_index
                )
            if isinstance(raw_link_index, float) and raw_link_index != link_index:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 index 必须是整数", operation=op_index
                )
            link_elements = _word_external_hyperlink_elements(doc)
            if link_index < 0 or link_index >= len(link_elements):
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"operations[{op_index}] 的超链接索引 {link_index} 超出范围（当前共 {len(link_elements)} 个）",
                    operation=op_index,
                )
            target_link = link_elements[link_index]
            link_parent = target_link.getparent()
            if link_parent is not None:
                for child in list(target_link):
                    target_link.addprevious(child)
                link_parent.remove(target_link)
            hyperlinks_deleted += 1
        elif op == "set_paragraph_shading":
            from docx.oxml import OxmlElement
            from docx.oxml.ns import qn

            raw_index = raw_op.get("index")
            if raw_index is None or isinstance(raw_index, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 index", operation=op_index
                )
            try:
                shading_index = int(raw_index)
            except (TypeError, ValueError):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 index 必须是整数", operation=op_index
                )
            if isinstance(raw_index, float) and raw_index != shading_index:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 index 必须是整数", operation=op_index
                )
            if "fill" not in raw_op:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 缺少 fill", operation=op_index
                )
            raw_fill = raw_op.get("fill")
            shading_none = False
            shading_hex: str | None = None
            if raw_fill is None or _as_text(raw_fill).strip().lower() in {"", "none"}:
                shading_none = True
            else:
                shading_hex = _as_text(raw_fill).strip().lstrip("#").upper()
                if not re.fullmatch(r"[0-9A-F]{6}", shading_hex):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 fill 必须是 6 位十六进制颜色或 none",
                        operation=op_index,
                    )
            shading_paragraphs = _word_body_paragraphs(doc)
            if shading_index < 0 or shading_index >= len(shading_paragraphs):
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"operations[{op_index}] 的段落索引 {shading_index} 超出范围（当前非空段落数 {len(shading_paragraphs)}）",
                    operation=op_index,
                )
            shading_p_pr = shading_paragraphs[shading_index]._p.get_or_add_pPr()
            existing_shading = shading_p_pr.find(qn("w:shd"))
            if shading_none:
                if existing_shading is not None:
                    shading_p_pr.remove(existing_shading)
            elif shading_hex is not None:
                if existing_shading is None:
                    existing_shading = OxmlElement("w:shd")
                    successor_tags = [
                        "w:tabs",
                        "w:suppressAutoHyphens",
                        "w:kinsoku",
                        "w:wordWrap",
                        "w:overflowPunct",
                        "w:topLinePunct",
                        "w:autoSpaceDE",
                        "w:autoSpaceDN",
                        "w:bidi",
                        "w:adjustRightInd",
                        "w:snapToGrid",
                        "w:spacing",
                        "w:ind",
                        "w:contextualSpacing",
                        "w:mirrorIndents",
                        "w:suppressOverlap",
                        "w:jc",
                        "w:textDirection",
                        "w:textAlignment",
                        "w:textboxTightWrap",
                        "w:outlineLvl",
                        "w:divId",
                        "w:cnfStyle",
                        "w:rPr",
                        "w:sectPr",
                        "w:pPrChange",
                    ]
                    inserted = False
                    for child in list(shading_p_pr):
                        if any(child.tag == qn(tag) for tag in successor_tags):
                            shading_p_pr.insert(shading_p_pr.index(child), existing_shading)
                            inserted = True
                            break
                    if not inserted:
                        shading_p_pr.append(existing_shading)
                existing_shading.set(qn("w:val"), "clear")
                existing_shading.set(qn("w:color"), "auto")
                existing_shading.set(qn("w:fill"), shading_hex)
            paragraph_shadings += 1
        elif op == "set_paragraph_border":
            from docx.oxml import OxmlElement
            from docx.oxml.ns import qn

            raw_index = raw_op.get("index")
            if raw_index is None or isinstance(raw_index, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 index", operation=op_index
                )
            try:
                border_index = int(raw_index)
            except (TypeError, ValueError):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 index 必须是整数", operation=op_index
                )
            if isinstance(raw_index, float) and raw_index != border_index:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 index 必须是整数", operation=op_index
                )
            parsed_paragraph_borders, border_error = _parse_word_borders(
                raw_op.get("borders"), tool, op_index
            )
            if border_error:
                return border_error
            border_paragraphs = _word_body_paragraphs(doc)
            if border_index < 0 or border_index >= len(border_paragraphs):
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"operations[{op_index}] 的段落索引 {border_index} 超出范围（当前非空段落数 {len(border_paragraphs)}）",
                    operation=op_index,
                )
            border_p_pr = border_paragraphs[border_index]._p.get_or_add_pPr()
            existing_p_bdr = border_p_pr.find(qn("w:pBdr"))
            existing_border_children: dict[str, Any] = {}
            if existing_p_bdr is not None:
                for child in list(existing_p_bdr):
                    existing_border_children[child.tag] = child
                for child in list(existing_p_bdr):
                    existing_p_bdr.remove(child)
            for side, spec in parsed_paragraph_borders.items():
                side_tag = qn(f"w:{side}")
                if spec is None:
                    existing_border_children.pop(side_tag, None)
                    continue
                side_element = OxmlElement(f"w:{side}")
                side_element.set(qn("w:val"), spec["val"])
                side_element.set(qn("w:sz"), spec["sz"])
                side_element.set(qn("w:space"), spec["space"])
                side_element.set(qn("w:color"), spec["color"])
                existing_border_children[side_tag] = side_element
            if existing_p_bdr is None and existing_border_children:
                existing_p_bdr = OxmlElement("w:pBdr")
                successor_tags = [
                    "w:shd",
                    "w:tabs",
                    "w:suppressAutoHyphens",
                    "w:kinsoku",
                    "w:wordWrap",
                    "w:overflowPunct",
                    "w:topLinePunct",
                    "w:autoSpaceDE",
                    "w:autoSpaceDN",
                    "w:bidi",
                    "w:adjustRightInd",
                    "w:snapToGrid",
                    "w:spacing",
                    "w:ind",
                    "w:contextualSpacing",
                    "w:mirrorIndents",
                    "w:suppressOverlap",
                    "w:jc",
                    "w:textDirection",
                    "w:textAlignment",
                    "w:textboxTightWrap",
                    "w:outlineLvl",
                    "w:divId",
                    "w:cnfStyle",
                    "w:rPr",
                    "w:sectPr",
                    "w:pPrChange",
                ]
                inserted = False
                for child in list(border_p_pr):
                    if any(child.tag == qn(tag) for tag in successor_tags):
                        border_p_pr.insert(border_p_pr.index(child), existing_p_bdr)
                        inserted = True
                        break
                if not inserted:
                    border_p_pr.append(existing_p_bdr)
            if existing_p_bdr is not None:
                for border_name in ("top", "left", "bottom", "right", "between", "bar"):
                    child = existing_border_children.pop(qn(f"w:{border_name}"), None)
                    if child is not None:
                        existing_p_bdr.append(child)
                for leftover in existing_border_children.values():
                    existing_p_bdr.append(leftover)
                if len(existing_p_bdr) == 0:
                    border_p_pr.remove(existing_p_bdr)
            paragraph_borders += 1
        elif op == "set_page_border":
            from docx.oxml import OxmlElement
            from docx.oxml.ns import qn

            parsed_page_borders, page_border_error = _parse_word_borders(
                raw_op.get("borders"), tool, op_index
            )
            if page_border_error:
                return page_border_error
            raw_section = raw_op.get("section")
            if raw_section is None:
                target_sections = list(doc.sections)
            else:
                if isinstance(raw_section, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 section 必须是整数", operation=op_index
                    )
                try:
                    section_number = int(raw_section)
                except (TypeError, ValueError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 section 必须是整数", operation=op_index
                    )
                if isinstance(raw_section, float) and raw_section != section_number:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 section 必须是整数", operation=op_index
                    )
                if section_number < 1 or section_number > len(doc.sections):
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的节索引 {section_number} 超出范围（共 {len(doc.sections)} 节）",
                        operation=op_index,
                    )
                target_sections = [doc.sections[section_number - 1]]
            offset_from: str | None = None
            if raw_op.get("offset_from") is not None:
                offset_text = _as_text(raw_op.get("offset_from")).strip().lower()
                if offset_text not in {"page", "text"}:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 offset_from 仅支持 page/text",
                        operation=op_index,
                    )
                offset_from = offset_text
            for section in target_sections:
                sect_pr = section._sectPr
                existing_pg_borders = sect_pr.find(qn("w:pgBorders"))
                existing_page_border_children: dict[str, Any] = {}
                existing_offset = ""
                if existing_pg_borders is not None:
                    existing_offset = existing_pg_borders.get(qn("w:offsetFrom")) or ""
                    for child in list(existing_pg_borders):
                        existing_page_border_children[child.tag] = child
                        existing_pg_borders.remove(child)
                for side, spec in parsed_page_borders.items():
                    side_tag = qn(f"w:{side}")
                    if spec is None:
                        existing_page_border_children.pop(side_tag, None)
                        continue
                    side_element = OxmlElement(f"w:{side}")
                    side_element.set(qn("w:val"), spec["val"])
                    side_element.set(qn("w:sz"), spec["sz"])
                    side_element.set(qn("w:space"), spec["space"])
                    side_element.set(qn("w:color"), spec["color"])
                    existing_page_border_children[side_tag] = side_element
                if existing_page_border_children:
                    if existing_pg_borders is None:
                        existing_pg_borders = OxmlElement("w:pgBorders")
                        page_border_successors = [
                            "w:lnNumType",
                            "w:pgNumType",
                            "w:cols",
                            "w:formProt",
                            "w:vAlign",
                            "w:noEndnote",
                            "w:titlePg",
                            "w:textDirection",
                            "w:bidi",
                            "w:rtlGutter",
                            "w:docGrid",
                            "w:printerSettings",
                            "w:sectPrChange",
                        ]
                        inserted = False
                        for child in list(sect_pr):
                            if any(child.tag == qn(tag) for tag in page_border_successors):
                                sect_pr.insert(sect_pr.index(child), existing_pg_borders)
                                inserted = True
                                break
                        if not inserted:
                            sect_pr.append(existing_pg_borders)
                    existing_pg_borders.set(
                        qn("w:offsetFrom"), offset_from or existing_offset or "page"
                    )
                    for border_name in ("top", "left", "bottom", "right"):
                        child = existing_page_border_children.pop(qn(f"w:{border_name}"), None)
                        if child is not None:
                            existing_pg_borders.append(child)
                    for leftover in existing_page_border_children.values():
                        existing_pg_borders.append(leftover)
                elif existing_pg_borders is not None:
                    sect_pr.remove(existing_pg_borders)
            page_borders += 1
        elif op == "set_page_background":
            from docx.oxml import OxmlElement
            from docx.oxml.ns import qn

            if "color" not in raw_op:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 缺少 color", operation=op_index
                )
            raw_background_color = raw_op.get("color")
            clear_background = False
            background_hex = ""
            if raw_background_color is None or _as_text(raw_background_color).strip().lower() in {
                "",
                "none",
            }:
                clear_background = True
            else:
                background_hex = (
                    _as_text(raw_background_color).strip().lstrip("#").upper()
                )
                if not re.fullmatch(r"[0-9A-F]{6}", background_hex):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 color 必须是 6 位十六进制颜色或 none",
                        operation=op_index,
                    )
            document_element = doc.element
            existing_background = document_element.find(qn("w:background"))
            settings_element = doc.settings.element
            display_background = settings_element.find(qn("w:displayBackgroundShape"))
            if clear_background:
                if existing_background is not None:
                    document_element.remove(existing_background)
                if display_background is not None:
                    settings_element.remove(display_background)
            else:
                if existing_background is None:
                    existing_background = OxmlElement("w:background")
                    document_element.insert(0, existing_background)
                existing_background.set(qn("w:color"), background_hex)
                if display_background is None:
                    display_background = OxmlElement("w:displayBackgroundShape")
                    preceding_tags = [
                        qn(tag)
                        for tag in (
                            "w:writeProtection",
                            "w:view",
                            "w:zoom",
                            "w:removePersonalInformation",
                            "w:removeDateAndTime",
                            "w:doNotDisplayPageBoundaries",
                        )
                    ]
                    insert_at = 0
                    while (
                        insert_at < len(settings_element)
                        and settings_element[insert_at].tag in preceding_tags
                    ):
                        insert_at += 1
                    settings_element.insert(insert_at, display_background)
            page_backgrounds += 1
        elif op == "set_document_properties":
            property_map = {
                "title": "title",
                "subject": "subject",
                "author": "author",
                "keywords": "keywords",
                "description": "comments",
                "category": "category",
                "language": "language",
                "version": "version",
                "last_modified_by": "last_modified_by",
            }
            updated_properties = 0
            for field, attr_name in property_map.items():
                if field not in raw_op:
                    continue
                value = raw_op.get(field)
                if value is None:
                    value = ""
                if not isinstance(value, str):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {field} 必须是文本", operation=op_index
                    )
                if len(value) > 1000:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {field} 不能超过 1000 字", operation=op_index
                    )
                setattr(doc.core_properties, attr_name, value)
                updated_properties += 1
            if updated_properties == 0:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 至少提供 title/subject/author/keywords/description/category/language/version/last_modified_by 之一",
                    operation=op_index,
                )
        else:
            return _error(tool, "INVALID_INPUT", f"不支持的 Word 编辑操作: {op or '(空)'}", operation=op_index)
        applied += 1

    def save(tmp: str) -> None:
        doc.save(tmp)

    try:
        _atomic_save(path, save)
    except Exception as exc:  # noqa: BLE001
        return _error(tool, "WRITE_FAILED", f"Word 保存失败: {exc}")
    paragraphs = _word_body_paragraphs(doc)
    return _ok(
        tool,
        file=str(path),
        applied=applied,
        replaced_texts=replaced_total,
        page_setups=page_setups_total,
        section_columns=section_columns_total,
        section_breaks_added=section_breaks_total,
        images_added=images_added,
        images_deleted=images_deleted,
        images_resized=images_resized,
        images_cropped=images_cropped,
        comments_added=comments_added,
        comments_deleted=comments_deleted,
        comments_updated=comments_updated,
        comments_replied=comments_replied,
        comments_resolved=comments_resolved,
        hyperlinks_deleted=hyperlinks_deleted,
        paragraph_shadings=paragraph_shadings,
        paragraph_borders=paragraph_borders,
        page_borders=page_borders,
        page_backgrounds=page_backgrounds,
        watermarks_set=watermarks_set,
        watermark_count=len(_word_watermarks(doc)),
        revisions_accepted=revisions_accepted,
        revisions_rejected=revisions_rejected,
        tracked_replacements=tracked_replacements,
        compare_inserted=compare_inserted,
        compare_deleted=compare_deleted,
        compare_unchanged=compare_unchanged,
        track_changes_updated=track_changes_updated,
        track_changes=_word_track_changes_enabled(doc),
        revision_count=len(_word_revisions_out(doc)),
        footnotes_added=footnotes_added,
        endnotes_added=endnotes_added,
        footnotes_updated=footnotes_updated,
        endnotes_updated=endnotes_updated,
        footnotes_deleted=footnotes_deleted,
        endnotes_deleted=endnotes_deleted,
        footnote_count=len(_word_notes_out(doc, "footnote")),
        endnote_count=len(_word_notes_out(doc, "endnote")),
        table_of_contents_inserted=table_of_contents_inserted,
        table_of_contents_count=len(_word_toc_out(doc)),
        table_cells_merged=table_cells_merged,
        table_cells_split=table_cells_split,
        header_footer_images_set=header_footer_images_set,
        hyperlink_count=len(_word_hyperlinks_out(doc)),
        comment_count=len(list(doc.comments)),
        image_count=len(doc.inline_shapes),
        paragraph_count=len(paragraphs),
        table_count=len(doc.tables),
        bytes=path.stat().st_size,
    )


async def _word_edit(arguments: dict[str, Any]) -> dict[str, Any]:
    path, err = _resolve_existing_edit_path(arguments, "path", _WORD_EXTS, WORD_EDIT_TOOL)
    if err:
        return err
    return await asyncio.to_thread(_word_edit_sync, path, arguments)


def _word_create_sync(path: Path, arguments: dict[str, Any]) -> dict[str, Any]:
    from docx import Document
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.oxml.ns import qn
    from docx.shared import Cm, Pt

    tool = WORD_CREATE_TOOL
    title = _as_text(arguments.get("title") or "").strip()
    blocks = _as_list(arguments.get("blocks")) or []
    content = _as_text(arguments.get("content") or "")
    if content.strip():
        blocks = _markdown_blocks(content) + blocks
    if not blocks and not title:
        return _error(tool, "INVALID_INPUT", "至少提供 title、blocks 或 content")

    doc = Document()
    _apply_ooxml_theme_font(doc.part.package, "/word/theme/")
    sections = doc.sections
    for section in sections:
        section.top_margin = Cm(2.2)
        section.bottom_margin = Cm(2.2)
        section.left_margin = Cm(2.4)
        section.right_margin = Cm(2.4)

    normal = doc.styles["Normal"]
    normal.font.name = "HarmonyOS Sans SC"
    normal.font.size = Pt(10.5)
    _rpr_fonts(normal.element).set(qn("w:eastAsia"), "HarmonyOS Sans SC")
    for style_name, size in (("Title", 22), ("Heading 1", 16), ("Heading 2", 14), ("Heading 3", 12)):
        style = doc.styles[style_name]
        style.font.name = "HarmonyOS Sans SC"
        style.font.size = Pt(size)
        _rpr_fonts(style.element).set(qn("w:eastAsia"), "HarmonyOS Sans SC")

    if title:
        doc.core_properties.title = title
        paragraph = doc.add_paragraph()
        paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
        _set_run_font(paragraph.add_run(title), "HarmonyOS Sans SC", 22, True, "1F4E79")
        paragraph.paragraph_format.space_after = Pt(14)

    align_map = {
        "left": WD_ALIGN_PARAGRAPH.LEFT,
        "center": WD_ALIGN_PARAGRAPH.CENTER,
        "right": WD_ALIGN_PARAGRAPH.RIGHT,
        "justify": WD_ALIGN_PARAGRAPH.JUSTIFY,
    }
    # 模型常把标题同时放进 title 和首个 paragraph；工具层去重，避免合同/报告
    # 开头出现两行同名标题。
    if title:
        while (
            blocks
            and isinstance(blocks[0], dict)
            and _as_text(blocks[0].get("type") or "paragraph").strip().lower()
            in {"paragraph", "heading", "title"}
            and _as_text(blocks[0].get("text") or "").strip() == title
        ):
            blocks = blocks[1:]
    paragraphs = tables = 0
    for block in blocks:
        if not isinstance(block, dict):
            continue
        btype = _as_text(block.get("type") or "paragraph").strip().lower()
        text = _as_text(block.get("text") or "")
        if btype == "heading":
            level = max(1, min(int(block.get("level") or 1), 3))
            doc.add_heading(text, level=level)
            paragraphs += 1
        elif btype in {"paragraph", "quote"}:
            paragraph = doc.add_paragraph()
            align = align_map.get(_as_text(block.get("align") or "left").lower())
            if align is not None:
                paragraph.alignment = align
            run = paragraph.add_run(text)
            _set_run_font(
                run,
                "HarmonyOS Sans SC",
                float(block.get("size") or 10.5),
                bool(block.get("bold", False)),
                _as_text(block.get("color") or "") or None,
            )
            if block.get("italic"):
                run.font.italic = True
            if btype == "quote":
                paragraph.paragraph_format.left_indent = Cm(0.8)
                run.font.italic = True
            paragraphs += 1
        elif btype in {"bullet", "numbered"}:
            items = block.get("items") or []
            if isinstance(items, str):
                items = [items]
            style = "List Bullet" if btype == "bullet" else "List Number"
            for item in items if isinstance(items, list) else []:
                doc.add_paragraph(_as_text(item), style=style)
                paragraphs += 1
        elif btype == "table":
            headers = block.get("headers") or []
            rows = block.get("rows") or []
            if not isinstance(headers, list) or not isinstance(rows, list):
                return _error(tool, "INVALID_INPUT", "table.headers/rows 必须是数组")
            cols = max([len(headers)] + [len(r) for r in rows if isinstance(r, list)] + [1])
            table = doc.add_table(rows=len(rows) + (1 if headers else 0), cols=cols)
            _apply_word_table_style(table, headers, rows)
            tables += 1
        elif btype == "page_break":
            doc.add_page_break()
        elif btype == "spacer":
            doc.add_paragraph("")

    def save(tmp: str) -> None:
        doc.save(tmp)

    try:
        _atomic_save(path, save)
    except Exception as exc:  # noqa: BLE001
        return _error(tool, "WRITE_FAILED", f"Word 保存失败: {exc}")
    return _ok(
        tool,
        file=str(path),
        paragraphs=paragraphs,
        tables=tables,
        blocks=len(blocks),
        bytes=path.stat().st_size,
    )


def _fit_image(path: str, max_w: float, max_h: float) -> tuple[float, float]:
    from PIL import Image

    with Image.open(path) as img:
        w, h = img.size
    ratio = min(max_w / max(w, 1), max_h / max(h, 1))
    return max(w * ratio, 1), max(h * ratio, 1)


def _ppt_create_sync(path: Path, arguments: dict[str, Any]) -> dict[str, Any]:
    from pptx import Presentation
    from pptx.dml.color import RGBColor
    from pptx.enum.shapes import MSO_SHAPE
    from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
    from pptx.util import Inches, Pt

    tool = PPT_CREATE_TOOL
    title = _as_text(arguments.get("title") or "").strip()
    subtitle = _as_text(arguments.get("subtitle") or "")
    slides = _as_list(arguments.get("slides"))
    if not slides:
        return _error(tool, "INVALID_INPUT", "slides 必须是非空数组")
    if len(slides) > _MAX_PPT_SLIDES:
        return _error(tool, "TOO_MANY_SLIDES", f"slides 超过 {_MAX_PPT_SLIDES} 页上限")

    prs = Presentation()
    _apply_ooxml_theme_font(prs.part.package, "/ppt/theme/")
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]
    navy = RGBColor(0x0F, 0x17, 0x2A)
    white = RGBColor(0xFF, 0xFF, 0xFF)
    gray = RGBColor(0x94, 0xA3, 0xB8)
    accent = RGBColor(0x38, 0xBD, 0xF8)

    def add_text(slide: Any, left: float, top: float, width: float, height: float,
                 text: str, size: float, bold: bool = False, color: RGBColor = white,
                 align: Any = PP_ALIGN.LEFT) -> Any:
        box = slide.shapes.add_textbox(Inches(left), Inches(top), Inches(width), Inches(height))
        frame = box.text_frame
        frame.clear()
        frame.word_wrap = True
        frame.vertical_anchor = MSO_ANCHOR.TOP
        paragraph = frame.paragraphs[0]
        paragraph.alignment = align
        run = paragraph.add_run()
        run.text = text
        _set_ppt_run_font(run)
        run.font.size = Pt(size)
        run.font.bold = bold
        run.font.color.rgb = color
        return box

    if title:
        slide = prs.slides.add_slide(blank)
        bg = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, prs.slide_width, prs.slide_height)
        bg.fill.solid()
        bg.fill.fore_color.rgb = navy
        bg.line.fill.background()
        bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0.9), Inches(2.05), Inches(0.12), Inches(1.9))
        bar.fill.solid()
        bar.fill.fore_color.rgb = accent
        bar.line.fill.background()
        add_text(slide, 1.2, 1.9, 10.8, 1.2, title, 34, True, white)
        if subtitle:
            add_text(slide, 1.2, 3.15, 10.8, 1.0, subtitle, 18, False, gray)
        add_text(slide, 1.2, 6.6, 11, 0.4, "IHUI-AI · 智汇AI", 11, False, gray)

    for idx, item in enumerate(slides, start=1):
        if not isinstance(item, dict):
            return _error(tool, "INVALID_INPUT", f"第 {idx} 页不是对象")
        slide = prs.slides.add_slide(blank)
        bg = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, prs.slide_width, prs.slide_height)
        bg.fill.solid()
        bg.fill.fore_color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
        bg.line.fill.background()
        bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, Inches(0.18), prs.slide_height)
        bar.fill.solid()
        bar.fill.fore_color.rgb = navy
        bar.line.fill.background()
        slide_title = _as_text(item.get("title") or f"第 {idx} 页")
        add_text(slide, 0.45, 0.28, 12.2, 0.7, slide_title, 24, True, navy)
        line = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0.45), Inches(1.02), Inches(12.3), Inches(0.02))
        line.fill.solid()
        line.fill.fore_color.rgb = accent
        line.line.fill.background()

        bullets = item.get("bullets") or item.get("points") or []
        if isinstance(bullets, str):
            bullets = [bullets]
        bullets = [str(x) for x in bullets] if isinstance(bullets, list) else []
        if len(bullets) > 9:
            bullets = bullets[:9]
        image_path = _as_text(item.get("image_path") or "").strip()
        table = item.get("table")
        body_width = 7.1 if image_path else 12.1
        body = slide.shapes.add_textbox(Inches(0.55), Inches(1.28), Inches(body_width), Inches(5.6))
        frame = body.text_frame
        frame.clear()
        frame.word_wrap = True
        size = 18 if len(bullets) <= 5 else 15
        for b_idx, text in enumerate(bullets):
            paragraph = frame.paragraphs[0] if b_idx == 0 else frame.add_paragraph()
            paragraph.space_after = Pt(8)
            paragraph.line_spacing = 1.15
            run = paragraph.add_run()
            run.text = f"• {text}"
            _set_ppt_run_font(run)
            run.font.size = Pt(size)
            run.font.color.rgb = RGBColor(0x1F, 0x29, 0x37)

        if image_path:
            image_abs, err = _resolve_read_path(
                {"path": image_path, "__tool_name": tool}, "path", frozenset({".png", ".jpg", ".jpeg"}), tool
            )
            if err:
                return err
            w, h = _fit_image(str(image_abs), 5.1, 4.9)
            slide.shapes.add_picture(str(image_abs), Inches(8.0), Inches(1.45), width=Inches(w), height=Inches(h))

        if isinstance(table, dict):
            headers = table.get("headers") or []
            rows = table.get("rows") or []
            if isinstance(headers, list) and isinstance(rows, list) and (headers or rows):
                cols = max([len(headers)] + [len(r) for r in rows if isinstance(r, list)] + [1])
                n_rows = len(rows) + (1 if headers else 0)
                shape = slide.shapes.add_table(n_rows, cols, Inches(0.6), Inches(3.0), Inches(12.0), Inches(0.4 * n_rows))
                tbl = shape.table
                for c, value in enumerate(headers[:cols]):
                    tbl.cell(0, c).text = _as_text(value)
                for r_off, row in enumerate(rows, start=1 if headers else 0):
                    if isinstance(row, list):
                        for c, value in enumerate(row[:cols]):
                            tbl.cell(r_off, c).text = _as_text(value)
                for table_row in tbl.rows:
                    for table_cell in table_row.cells:
                        for paragraph in table_cell.text_frame.paragraphs:
                            for run in paragraph.runs:
                                _set_ppt_run_font(run)

        notes = _as_text(item.get("notes") or "").strip()
        if notes:
            slide.notes_slide.notes_text_frame.text = notes
            _apply_ppt_notes_font(slide)
        add_text(slide, 12.2, 7.05, 0.8, 0.3, str(idx), 10, False, gray, PP_ALIGN.RIGHT)

    def save(tmp: str) -> None:
        prs.save(tmp)

    try:
        _atomic_save(path, save)
    except Exception as exc:  # noqa: BLE001
        return _error(tool, "WRITE_FAILED", f"PPT 保存失败: {exc}")
    return _ok(tool, file=str(path), slides=len(prs.slides), bytes=path.stat().st_size)


def _chart_create_sync(path: Path, arguments: dict[str, Any]) -> dict[str, Any]:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    tool = CHART_CREATE_TOOL
    chart_type = _as_text(arguments.get("chart_type") or "bar").strip().lower()
    if chart_type not in {"bar", "line", "pie"}:
        return _error(tool, "INVALID_INPUT", "chart_type 仅支持 bar/line/pie")
    title = _as_text(arguments.get("title") or "")
    categories = arguments.get("categories") or []
    series = arguments.get("series") or []
    if not isinstance(categories, list) or not categories:
        return _error(tool, "INVALID_INPUT", "categories 必须是非空数组")
    if not isinstance(series, list) or not series:
        return _error(tool, "INVALID_INPUT", "series 必须是非空数组")
    width = max(4.0, min(float(arguments.get("width") or 10), 30.0))
    height = max(3.0, min(float(arguments.get("height") or 6), 20.0))
    dpi = max(80, min(int(arguments.get("dpi") or 160), 300))

    try:
        from cycler import cycler
        from matplotlib import font_manager

        harmony_fonts_dir = Path(__file__).resolve().parents[3] / "web" / "public" / "fonts"
        for harmony_name in (
            "HarmonyOS_Sans_SC.ttf",
            "HarmonyOS_Sans_SC_Medium.ttf",
            "HarmonyOS_Sans_SC_Bold.ttf",
        ):
            harmony_font = harmony_fonts_dir / harmony_name
            if harmony_font.is_file():
                font_manager.fontManager.addfont(str(harmony_font))
        plt.rcParams["font.sans-serif"] = ["HarmonyOS Sans SC", "Microsoft YaHei", "SimHei", "Arial Unicode MS", "DejaVu Sans"]
        plt.rcParams["axes.unicode_minus"] = False
        palette = ["#0F172A", "#38BDF8", "#22C55E", "#F59E0B", "#EF4444", "#8B5CF6"]
        plt.rcParams["axes.prop_cycle"] = cycler(color=palette)
        plt.rcParams["axes.edgecolor"] = "#CBD5E1"
        plt.rcParams["axes.linewidth"] = 0.8
        fig, ax = plt.subplots(figsize=(width, height), dpi=dpi)
        labels = [str(x) for x in categories]
        if chart_type == "pie":
            first = series[0] if isinstance(series[0], dict) else {"values": series[0]}
            values = first.get("values")
            if not isinstance(values, list):
                return _error(tool, "INVALID_INPUT", "pie 的 series[0].values 必须是数组")
            nums = [float(v or 0) for v in values]
            pie_labels = labels[: len(nums)]
            total = sum(nums) or 1.0
            # 小切片(<4%)不直接标名称和百分比，避免饼图顶部文字互相压盖；
            # 所有类目仍进图例，信息不丢。
            shown_labels = [
                label if nums[idx] / total >= 0.04 else ""
                for idx, label in enumerate(pie_labels)
            ]
            wedges, _, _ = ax.pie(
                nums,
                labels=shown_labels,
                autopct=lambda pct: f"{pct:.1f}%" if pct >= 4.0 else "",
                startangle=90,
                colors=palette[: len(nums)],
                wedgeprops={"edgecolor": "white", "linewidth": 2},
                textprops={"fontsize": 10},
            )
            ax.legend(
                wedges,
                pie_labels,
                loc="center left",
                bbox_to_anchor=(1.0, 0.5),
                fontsize=9,
                frameon=False,
            )
            ax.axis("equal")
        else:
            for item in series:
                if not isinstance(item, dict):
                    return _error(tool, "INVALID_INPUT", "series 每项必须是对象")
                values = item.get("values") or []
                if not isinstance(values, list):
                    return _error(tool, "INVALID_INPUT", "series.values 必须是数组")
                nums = [float(v or 0) for v in values]
                label = str(item.get("name") or "系列")
                if chart_type == "bar":
                    bars = ax.bar(labels[: len(nums)], nums, label=label, width=0.62)
                    ax.bar_label(
                        bars,
                        labels=[f"{v:,.0f}" for v in nums],
                        padding=4,
                        fontsize=9,
                        color="#334155",
                    )
                else:
                    ax.plot(labels[: len(nums)], nums, label=label, marker="o", linewidth=2.2)
            ax.legend(frameon=False)
            ax.grid(axis="y", linestyle="--", alpha=0.35)
            ax.tick_params(axis="x", rotation=30 if len(labels) > 8 else 0)
            for side in ("top", "right"):
                ax.spines[side].set_visible(False)
        if title:
            ax.set_title(title, fontsize=16, fontweight="bold", pad=14)
        fig.tight_layout()

        def save(tmp: str) -> None:
            fig.savefig(tmp, dpi=dpi, bbox_inches="tight", facecolor="white")

        try:
            _atomic_save(path, save)
        finally:
            plt.close(fig)
    except Exception as exc:  # noqa: BLE001
        return _error(tool, "WRITE_FAILED", f"图表生成失败: {exc}")
    return _ok(tool, file=str(path), chart_type=chart_type, bytes=path.stat().st_size)


def _parse_pages(raw: Any) -> list[int] | None:
    if raw is None or raw == "":
        return None
    if isinstance(raw, int):
        return [raw]
    if isinstance(raw, list):
        return [int(x) for x in raw if str(x).isdigit()]
    text = _as_text(raw).strip()
    pages: set[int] = set()
    for part in text.split(","):
        part = part.strip()
        if "-" in part:
            start, end = part.split("-", 1)
            if start.isdigit() and end.isdigit():
                pages.update(range(int(start), int(end) + 1))
        elif part.isdigit():
            pages.add(int(part))
    return sorted(p for p in pages if p > 0) or None


def _pdf_read_sync(path: Path, arguments: dict[str, Any]) -> dict[str, Any]:
    import pdfplumber

    tool = PDF_READ_TOOL
    pages_arg = _parse_pages(arguments.get("pages"))
    max_pages = max(1, min(int(arguments.get("max_pages") or 100), 500))
    max_chars = max(1000, min(int(arguments.get("max_chars") or 300_000), 2_000_000))
    include_tables = bool(arguments.get("include_tables", True))
    password = _as_text(arguments.get("pdf_password") or arguments.get("password") or "") or None

    try:
        pdf = pdfplumber.open(str(path), password=password)
    except Exception as exc:  # noqa: BLE001
        return _error(tool, "READ_FAILED", f"PDF 打不开: {exc}")
    try:
        total = len(pdf.pages)
        wanted = pages_arg or list(range(1, min(total, max_pages) + 1))
        pages_out: list[dict[str, Any]] = []
        chars = 0
        truncated = False
        for page_no in wanted:
            if page_no > total:
                continue
            page = pdf.pages[page_no - 1]
            text = page.extract_text() or ""
            if chars + len(text) > max_chars:
                text = text[: max(0, max_chars - chars)]
                truncated = True
            chars += len(text)
            item: dict[str, Any] = {"page": page_no, "text": text}
            if include_tables:
                try:
                    item["tables"] = page.extract_tables()[:50]
                except Exception:  # noqa: BLE001
                    item["tables"] = []
            pages_out.append(item)
            if chars >= max_chars:
                truncated = True
                break
        text_all = "\n\n".join(f"[第 {p['page']} 页]\n{p['text']}" for p in pages_out)
        scanned = total > 0 and not any(p["text"].strip() for p in pages_out)
        return _ok(
            tool,
            file=str(path),
            page_count=total,
            pages=pages_out,
            text=text_all,
            char_count=chars,
            truncated=truncated or (pages_arg is None and total > max_pages),
            is_scanned_hint=scanned,
        )
    finally:
        pdf.close()


def _extract_invoice_hints(text: str) -> dict[str, str]:
    """从发票正文抽取常见字段；抽不到就留空，绝不猜。"""
    patterns = {
        "发票号码": r"发票号码\s*[：:]\s*([0-9A-Za-z]+)",
        "开票日期": r"开票日期\s*[：:]\s*([0-9]{4}\s*年\s*[0-9]{1,2}\s*月\s*[0-9]{1,2}\s*日)",
        "购买方": r"购买方(?:名称)?\s*[：:]\s*([^\n]{2,80})",
        "金额": r"(?:金额合计|金额)\s*[：:]\s*[￥¥]?\s*([0-9,]+\.\d{2})",
        "税额": r"税额\s*[：:]\s*[￥¥]?\s*([0-9,]+\.\d{2})",
        "价税合计": r"价税合计(?:\(小写\))?\s*[：:]\s*[￥¥]?\s*([0-9,]+\.\d{2})",
    }
    hints: dict[str, str] = {}
    for name, pattern in patterns.items():
        match = re.search(pattern, text, flags=re.MULTILINE)
        if match:
            hints[name] = match.group(1).strip()
    return hints


def _pdf_batch_read_sync(files: list[Path], arguments: dict[str, Any]) -> dict[str, Any]:
    import pdfplumber

    tool = PDF_BATCH_TOOL
    max_pages = max(1, min(int(arguments.get("max_pages_per_file") or 5), 50))
    max_chars = max(500, min(int(arguments.get("max_chars_per_file") or 5000), 30_000))
    include_hints = bool(arguments.get("include_invoice_hints", True))
    results: list[dict[str, Any]] = []
    errors: list[dict[str, Any]] = []
    total_chars = 0

    for path in files:
        try:
            pdf = pdfplumber.open(str(path))
        except Exception as exc:  # noqa: BLE001
            errors.append({"file": str(path), "error": f"PDF 打不开: {exc}"})
            continue
        try:
            total_pages = len(pdf.pages)
            wanted = range(1, min(total_pages, max_pages) + 1)
            texts: list[str] = []
            for page_no in wanted:
                texts.append(pdf.pages[page_no - 1].extract_text() or "")
            text = "\n".join(texts).strip()
            truncated = len(text) > max_chars
            if truncated:
                text = text[:max_chars] + "…[单文件文本已截断]"
            total_chars += len(text)
            item: dict[str, Any] = {
                "file": str(path),
                "name": path.name,
                "page_count": total_pages,
                "char_count": len(text),
                "truncated": truncated or total_pages > max_pages,
                "is_scanned_hint": total_pages > 0 and not text,
                "text": text,
            }
            if include_hints:
                item["invoice_hints"] = _extract_invoice_hints(text)
            results.append(item)
        finally:
            pdf.close()

    invoice_summary = {
        "invoice_count": 0,
        "amount_total": 0.0,
        "tax_total": 0.0,
        "total_total": 0.0,
    }
    for item in results:
        hints = item.get("invoice_hints") or {}
        if not hints.get("发票号码"):
            continue
        invoice_summary["invoice_count"] += 1
        for field, key in (
            ("amount_total", "金额"),
            ("tax_total", "税额"),
            ("total_total", "价税合计"),
        ):
            try:
                value = float(str(hints.get(key) or "0").replace(",", ""))
            except ValueError:
                value = 0.0
            invoice_summary[field] = round(float(invoice_summary[field]) + value, 2)

    return {
        "ok": not errors,
        "tool": tool,
        "count": len(results),
        "failed_count": len(errors),
        "errors": errors,
        "total_chars": total_chars,
        # 汇总放在 files 前面：批量结果很长，放末尾会被工具结果预览截断，
        # 模型看不到就又会自己口算。
        "invoice_summary": invoice_summary,
        "files": results,
    }


async def _pdf_batch_read(arguments: dict[str, Any]) -> dict[str, Any]:
    tool = PDF_BATCH_TOOL
    raw_paths = arguments.get("paths")
    raw_dir = _as_text(arguments.get("directory") or "").strip()
    pattern = _as_text(arguments.get("pattern") or "*.pdf").strip() or "*.pdf"
    limit = max(1, min(int(arguments.get("limit") or 50), 100))
    candidates: list[Path] = []

    if isinstance(raw_paths, list) and raw_paths:
        for raw in raw_paths[:limit]:
            path, err = _resolve_read_path(
                {"path": raw, "__tool_name": tool}, "path", _PDF_EXTS, tool
            )
            if err:
                return err
            if path:
                candidates.append(path)
    elif raw_dir:
        directory = Path(_with_workspace_root(raw_dir))
        ok, info = _validate_path_in_workspace(str(directory))
        if not ok:
            return _error(tool, "PATH_NOT_ALLOWED", str(info))
        directory = Path(info)
        if not directory.is_dir():
            return _error(tool, "FILE_NOT_FOUND", f"目录不存在: {directory}")
        for path in sorted(directory.glob(pattern)):
            if len(candidates) >= limit:
                break
            if path.is_file() and path.suffix.lower() in _PDF_EXTS:
                resolved, err = _resolve_read_path(
                    {"path": str(path), "__tool_name": tool}, "path", _PDF_EXTS, tool
                )
                if err:
                    return err
                if resolved:
                    candidates.append(resolved)
    else:
        return _error(tool, "INVALID_INPUT", "paths 或 directory 至少传一个")

    if not candidates:
        return _error(tool, "FILE_NOT_FOUND", f"没有匹配的 PDF: {pattern}")
    return await asyncio.to_thread(_pdf_batch_read_sync, candidates, arguments)


def _ppt_report_sync(path: Path, arguments: dict[str, Any]) -> dict[str, Any]:
    """在 ppt_create 之上把图表生成、排版、页数校验收成一次调用。"""
    tool = PPT_REPORT_TOOL
    title = _as_text(arguments.get("title") or "").strip()
    subtitle = _as_text(arguments.get("subtitle") or "")
    pages = _as_list(arguments.get("pages"))
    if not pages:
        return _error(tool, "INVALID_INPUT", "pages 必须是非空数组")
    expected = int(arguments.get("expected_slides") or 0)
    actual = len(pages) + (1 if title else 0)
    if expected and actual != expected:
        return _error(
            tool,
            "SLIDE_COUNT_MISMATCH",
            f"按 title + pages 计算共 {actual} 页，与 expected_slides={expected} 不一致",
        )

    charts_dir = path.parent / f"{path.stem}_charts"
    charts_dir.mkdir(parents=True, exist_ok=True)
    transformed: list[dict[str, Any]] = []
    chart_files: list[str] = []
    for idx, page in enumerate(pages, start=1):
        if not isinstance(page, dict):
            return _error(tool, "INVALID_INPUT", f"第 {idx} 页不是对象")
        item = dict(page)
        chart = item.pop("chart", None)
        # 每页结论最多两行，工具层直接收口，避免模型把整段分析塞进一页。
        bullets = item.get("bullets") or item.get("points") or []
        if isinstance(bullets, str):
            bullets = [bullets]
        if isinstance(bullets, list) and len(bullets) > 2:
            item["bullets"] = [str(x) for x in bullets[:2]]
        if isinstance(chart, dict):
            chart_path = charts_dir / f"chart-{idx}.png"
            chart_args = {
                "path": str(chart_path),
                "chart_type": chart.get("chart_type") or chart.get("type") or "bar",
                "title": chart.get("title") or item.get("title") or "",
                "categories": chart.get("categories") or [],
                "series": chart.get("series") or [],
                "width": chart.get("width") or 9,
                "height": chart.get("height") or 5.4,
                "dpi": chart.get("dpi") or 180,
            }
            chart_result = _chart_create_sync(chart_path, chart_args)
            if not chart_result.get("ok"):
                return chart_result
            item["image_path"] = str(chart_path)
            chart_files.append(str(chart_path))
        transformed.append(item)

    ppt_args = {
        "path": str(path),
        "title": title,
        "subtitle": subtitle,
        "slides": transformed,
        "overwrite": bool(arguments.get("overwrite", False)),
        "__tool_name": tool,
    }
    result = _ppt_create_sync(path, ppt_args)
    if result.get("ok"):
        result["tool"] = tool
        result["charts"] = chart_files
        result["expected_slides"] = expected or actual
    return result


async def _ppt_report(arguments: dict[str, Any]) -> dict[str, Any]:
    path, err = _resolve_write_path(arguments, "path", _PPT_EXTS, PPT_REPORT_TOOL)
    if err:
        return err
    return await asyncio.to_thread(_ppt_report_sync, path, arguments)


def _pptx_shape_geometry(shape: Any) -> dict[str, float]:
    geometry: dict[str, float] = {}
    for key in ("left", "top", "width", "height"):
        value = getattr(shape, key, None)
        if value is None:
            continue
        try:
            geometry[key] = round(float(value) / 914400.0, 2)
        except (TypeError, ValueError, OverflowError):
            continue
    rotation = getattr(shape, "rotation", None)
    if rotation is not None:
        try:
            geometry["rotation"] = round(float(rotation), 2)
        except (TypeError, ValueError, OverflowError):
            pass
    return geometry


def _pptx_is_line_chart_type(chart_type: Any) -> bool:
    from pptx.enum.chart import XL_CHART_TYPE

    line_types = set()
    for name in ("LINE", "LINE_MARKERS", "LINE_STACKED", "LINE_STACKED_100"):
        value = getattr(XL_CHART_TYPE, name, None)
        if value is not None:
            line_types.add(value)
    return chart_type in line_types


def _pptx_series_color(series: Any, is_line: bool) -> str:
    from pptx.enum.dml import MSO_FILL

    try:
        chart_format = series.format
        if is_line:
            try:
                rgb = chart_format.line.color.rgb
            except Exception:  # noqa: BLE001 - 未设置颜色时抛 AttributeError
                return ""
            return str(rgb).upper() if rgb is not None else ""
        if chart_format.fill.type != MSO_FILL.SOLID:
            return ""
        try:
            rgb = chart_format.fill.fore_color.rgb
        except Exception:  # noqa: BLE001
            return ""
        return str(rgb).upper() if rgb is not None else ""
    except Exception:  # noqa: BLE001
        return ""


def _pptx_is_point_color_chart_type(chart_type: Any) -> bool:
    from pptx.enum.chart import XL_CHART_TYPE

    point_types = set()
    for name in (
        "COLUMN_CLUSTERED",
        "COLUMN_STACKED",
        "COLUMN_STACKED_100",
        "BAR_CLUSTERED",
        "BAR_STACKED",
        "BAR_STACKED_100",
        "PIE",
        "PIE_EXPLODED",
        "DOUGHNUT",
        "DOUGHNUT_EXPLODED",
    ):
        value = getattr(XL_CHART_TYPE, name, None)
        if value is not None:
            point_types.add(value)
    return chart_type in point_types


def _pptx_point_color(series: Any, point_index: int) -> str:
    from pptx.enum.dml import MSO_FILL

    try:
        point_format = series.points[point_index].format
        if point_format.fill.type != MSO_FILL.SOLID:
            return ""
        rgb = point_format.fill.fore_color.rgb
        return str(rgb).upper() if rgb is not None else ""
    except Exception:  # noqa: BLE001
        return ""


def _pptx_point_colors(series: Any, chart_type: Any, count: int) -> list[str]:
    if not _pptx_is_point_color_chart_type(chart_type):
        return []
    colors = [_pptx_point_color(series, index) for index in range(count)]
    return colors if any(colors) else []


def _pptx_clear_point_color(series: Any, point_index: int) -> None:
    from pptx.oxml.ns import qn

    for point_element in series._element.findall(qn("c:dPt")):
        idx_element = point_element.find(qn("c:idx"))
        if idx_element is None or idx_element.get("val") != str(point_index):
            continue
        sp_pr = point_element.find(qn("c:spPr"))
        if sp_pr is not None:
            point_element.remove(sp_pr)


def _pptx_value_axis_number(value: Any) -> float | None:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    number = float(value)
    return number if math.isfinite(number) else None


def _pptx_value_axis_info(chart: Any) -> dict[str, Any]:
    try:
        axis = chart.value_axis
    except Exception:  # noqa: BLE001 - 饼图没有数值轴
        return {"min": None, "max": None, "major_unit": None, "gridlines": False}
    return {
        "min": _pptx_value_axis_number(getattr(axis, "minimum_scale", None)),
        "max": _pptx_value_axis_number(getattr(axis, "maximum_scale", None)),
        "major_unit": _pptx_value_axis_number(getattr(axis, "major_unit", None)),
        "gridlines": bool(getattr(axis, "has_major_gridlines", False)),
    }


def _pptx_chart_number_formats(chart: Any) -> dict[str, str]:
    axis_format = ""
    try:
        axis_format = _normalize_chart_number_format(chart.value_axis.tick_labels.number_format)
    except Exception:  # noqa: BLE001 - 饼图没有数值轴
        pass
    data_labels_format = ""
    try:
        if len(chart.plots) and chart.plots[0].has_data_labels:
            data_labels_format = _normalize_chart_number_format(
                chart.plots[0].data_labels.number_format
            )
    except Exception:  # noqa: BLE001
        pass
    return {"axis": axis_format, "data_labels": data_labels_format}


def _pptx_axis_title(chart: Any, attr: str) -> str:
    try:
        axis = getattr(chart, attr)
    except Exception:  # noqa: BLE001 - 饼图等无坐标轴图表会抛异常
        return ""
    if axis is None:
        return ""
    try:
        if not axis.has_title:
            return ""
        return _as_text(axis.axis_title.text_frame.text)
    except Exception:  # noqa: BLE001
        return ""


def _pptx_chart_data_labels(chart: Any) -> dict[str, Any]:
    flag_map = (
        ("show_value", "show_value"),
        ("show_series_name", "show_series_name"),
        ("show_category_name", "show_category_name"),
        ("show_percent", "show_percentage"),
        ("show_legend_key", "show_legend_key"),
    )
    result: dict[str, Any] = {"enabled": False, "position": ""}
    for key, _ in flag_map:
        result[key] = False
    try:
        if not len(chart.plots):
            return result
        plot = chart.plots[0]
        if not plot.has_data_labels:
            return result
        labels = plot.data_labels
        result["enabled"] = True
        for key, attr in flag_map:
            result[key] = bool(getattr(labels, attr, False))
        raw_position = getattr(labels, "position", None)
        if raw_position is not None:
            result["position"] = _as_text(getattr(raw_position, "name", raw_position)).lower()
    except Exception:  # noqa: BLE001
        return {"enabled": False, "position": "", **{key: False for key, _ in flag_map}}
    return result


def _ppt_cell_borders_info(cell: Any) -> dict[str, dict[str, Any]]:
    from pptx.oxml.ns import qn

    tc_pr = getattr(cell._tc, "tcPr", None)
    if tc_pr is None:
        return {}
    side_map = {"lnL": "left", "lnR": "right", "lnT": "top", "lnB": "bottom"}
    borders: dict[str, dict[str, Any]] = {}
    for tag_name, side in side_map.items():
        edge = tc_pr.find(qn(f"a:{tag_name}"))
        if edge is None:
            continue
        if edge.find(qn("a:noFill")) is not None:
            borders[side] = {"style": "none"}
            continue
        raw_width = edge.get("w")
        size_pt = 0.0
        if raw_width:
            try:
                size_pt = round(int(raw_width) / 12700, 2)
            except (TypeError, ValueError):
                size_pt = 0.0
        srgb = edge.find(".//" + qn("a:srgbClr"))
        color = ""
        if srgb is not None and srgb.get("val"):
            color = srgb.get("val").strip().upper()
        dash_element = edge.find(qn("a:prstDash"))
        dash_value = _as_text(dash_element.get("val") if dash_element is not None else "solid")
        compound = _as_text(edge.get("cmpd") or "sng").lower()
        if compound == "dbl":
            style = "double"
        elif dash_value in {"dash", "sysDash", "lgDash"}:
            style = "dashed"
        elif dash_value in {"dot", "sysDot"}:
            style = "dotted"
        elif "dash" in dash_value.lower() and "dot" in dash_value.lower():
            style = "dash_dot"
        else:
            style = "thick" if size_pt >= 2.0 else "single"
        info: dict[str, Any] = {"style": style}
        if size_pt:
            info["size"] = size_pt
        info["color"] = color
        borders[side] = info
    return borders


def _ppt_read_sync(path: Path, arguments: dict[str, Any]) -> dict[str, Any]:
    from pptx import Presentation
    from pptx.enum.shapes import MSO_SHAPE_TYPE

    tool = PPT_READ_TOOL
    max_chars = max(1000, min(int(arguments.get("max_chars") or 120_000), 500_000))
    try:
        prs = Presentation(str(path))
    except Exception as exc:  # noqa: BLE001
        return _error(tool, "READ_FAILED", f"PPT 读取失败: {exc}")
    slides_out: list[dict[str, Any]] = []
    chars = 0
    truncated = False
    for slide_index, slide in enumerate(prs.slides):
        if slide_index >= _MAX_PPT_SLIDES:
            truncated = True
            break
        shapes_out: list[dict[str, Any]] = []
        for shape_index, shape in enumerate(slide.shapes):
            if shape_index >= 100:
                truncated = True
                break
            item: dict[str, Any] = {
                "shape": shape_index,
                "name": _as_text(getattr(shape, "name", "")),
            }
            item.update(_pptx_shape_geometry(shape))
            if getattr(shape, "has_chart", False):
                item["kind"] = "chart"
                try:
                    from pptx.enum.chart import XL_CHART_TYPE

                    chart = shape.chart
                    chart_type_names = {
                        XL_CHART_TYPE.COLUMN_CLUSTERED: "column",
                        XL_CHART_TYPE.BAR_CLUSTERED: "bar",
                        XL_CHART_TYPE.LINE_MARKERS: "line",
                        XL_CHART_TYPE.LINE: "line",
                        XL_CHART_TYPE.PIE: "pie",
                        XL_CHART_TYPE.COLUMN_STACKED: "column_stacked",
                        XL_CHART_TYPE.COLUMN_STACKED_100: "column_stacked_100",
                        XL_CHART_TYPE.BAR_STACKED: "bar_stacked",
                        XL_CHART_TYPE.BAR_STACKED_100: "bar_stacked_100",
                        XL_CHART_TYPE.LINE_STACKED: "line_stacked",
                        XL_CHART_TYPE.LINE_STACKED_100: "line_stacked_100",
                        XL_CHART_TYPE.DOUGHNUT: "doughnut",
                        XL_CHART_TYPE.DOUGHNUT_EXPLODED: "doughnut",
                        XL_CHART_TYPE.AREA: "area",
                        XL_CHART_TYPE.AREA_STACKED: "area_stacked",
                        XL_CHART_TYPE.AREA_STACKED_100: "area_stacked_100",
                        XL_CHART_TYPE.RADAR: "radar",
                        XL_CHART_TYPE.RADAR_MARKERS: "radar",
                        XL_CHART_TYPE.RADAR_FILLED: "radar_filled",
                        XL_CHART_TYPE.XY_SCATTER: "scatter",
                    }
                    item["chart_type"] = chart_type_names.get(chart.chart_type) or _as_text(
                        str(chart.chart_type)
                    ).split(" ")[0].lower()
                    item["title"] = (
                        _as_text(chart.chart_title.text_frame.text) if chart.has_title else ""
                    )
                    item["x_title"] = _pptx_axis_title(chart, "category_axis")
                    item["y_title"] = _pptx_axis_title(chart, "value_axis")
                    item["data_labels"] = _pptx_chart_data_labels(chart)
                    item["value_axis"] = _pptx_value_axis_info(chart)
                    number_formats = _pptx_chart_number_formats(chart)
                    item["axis_number_format"] = number_formats["axis"]
                    item["data_labels_number_format"] = number_formats["data_labels"]
                    item["legend"] = bool(chart.has_legend)
                    categories: list[str] = []
                    series_out: list[dict[str, Any]] = []
                    if len(chart.plots):
                        plot = chart.plots[0]
                        categories = [_as_text(category) for category in list(plot.categories)[:50]]
                        for series in list(plot.series)[:10]:
                            values_out: list[float | str | None] = []
                            for value in list(series.values)[:50]:
                                if value is None:
                                    values_out.append(None)
                                    continue
                                try:
                                    values_out.append(float(value))
                                except (TypeError, ValueError, OverflowError):
                                    values_out.append(_as_text(value))
                            series_out.append(
                                {
                                    "name": _as_text(series.name),
                                    "values": values_out,
                                    "color": _pptx_series_color(
                                        series, _pptx_is_line_chart_type(chart.chart_type)
                                    ),
                                    "point_colors": _pptx_point_colors(
                                        series, chart.chart_type, len(values_out)
                                    ),
                                }
                            )
                    item["categories"] = categories
                    item["series"] = series_out
                except Exception:  # noqa: BLE001
                    pass
            elif getattr(shape, "has_table", False):
                item["kind"] = "table"
                table = shape.table
                rows = min(len(table.rows), 200)
                cols = min(len(table.columns), 50)
                item["rows"] = rows
                item["cols"] = cols
                item["values"] = [
                    [table.cell(r, c).text for c in range(cols)] for r in range(rows)
                ]
                cell_borders_map: dict[str, dict[str, dict[str, Any]]] = {}
                for r in range(rows):
                    for c in range(cols):
                        cell_borders = _ppt_cell_borders_info(table.cell(r, c))
                        if cell_borders:
                            cell_borders_map[f"{r},{c}"] = cell_borders
                if cell_borders_map:
                    item["cell_borders"] = cell_borders_map
            elif getattr(shape, "has_text_frame", False):
                item["kind"] = "text"
                text = _as_text(shape.text_frame.text)
                remaining = max_chars - chars
                if remaining <= 0:
                    truncated = True
                    break
                if len(text) > remaining:
                    text = text[:remaining]
                    truncated = True
                chars += len(text)
                item["text"] = text
            elif getattr(shape, "shape_type", None) == MSO_SHAPE_TYPE.PICTURE:
                item["kind"] = "picture"
                try:
                    item["crop"] = {
                        "left": round(float(getattr(shape, "crop_left", 0.0) or 0.0) * 100, 2),
                        "right": round(float(getattr(shape, "crop_right", 0.0) or 0.0) * 100, 2),
                        "top": round(float(getattr(shape, "crop_top", 0.0) or 0.0) * 100, 2),
                        "bottom": round(float(getattr(shape, "crop_bottom", 0.0) or 0.0) * 100, 2),
                    }
                except Exception:  # noqa: BLE001
                    pass
                try:
                    image_size = shape.image.size
                    item["image_width_px"] = int(image_size[0])
                    item["image_height_px"] = int(image_size[1])
                    item["image_format"] = _as_text(getattr(shape.image, "ext", "") or "")
                except Exception:  # noqa: BLE001
                    pass
            else:
                item["kind"] = "other"
            try:
                click_address = _as_text(shape.click_action.hyperlink.address or "")
                if click_address:
                    item["hyperlink"] = click_address
            except Exception:  # noqa: BLE001
                pass
            if getattr(shape, "has_text_frame", False):
                text_links: list[dict[str, str]] = []
                seen_links: set[tuple[str, str]] = set()
                try:
                    for paragraph in shape.text_frame.paragraphs:
                        for run in paragraph.runs:
                            try:
                                address = _as_text(run.hyperlink.address or "")
                            except Exception:  # noqa: BLE001
                                address = ""
                            key = (_as_text(run.text), address)
                            if address and key not in seen_links:
                                seen_links.add(key)
                                text_links.append({"text": key[0], "url": address})
                except Exception:  # noqa: BLE001
                    text_links = []
                if text_links:
                    item["text_hyperlinks"] = text_links[:30]
            shapes_out.append(item)
        notes = ""
        try:
            if slide.has_notes_slide:
                notes = _as_text(slide.notes_slide.notes_text_frame.text)
        except Exception:  # noqa: BLE001
            notes = ""
        slides_out.append(
            {
                "slide": slide_index,
                "shapes": shapes_out,
                "notes": notes,
                "hidden": slide._element.get("show") == "0",
            }
        )
    slide_width_in = round(float(prs.slide_width) / 914400.0, 2)
    slide_height_in = round(float(prs.slide_height) / 914400.0, 2)
    slide_ratio = slide_width_in / slide_height_in if slide_height_in else 0
    slide_size_preset = (
        "16:9"
        if abs(slide_ratio - 16 / 9) <= 0.02
        else "4:3"
        if abs(slide_ratio - 4 / 3) <= 0.02
        else "custom"
    )
    return _ok(
        tool,
        file=str(path),
        slide_count=len(prs.slides),
        slide_width_in=slide_width_in,
        slide_height_in=slide_height_in,
        slide_size_preset=slide_size_preset,
        slides=slides_out,
        truncated=truncated,
    )


async def _ppt_read(arguments: dict[str, Any]) -> dict[str, Any]:
    path, err = _resolve_read_path(arguments, "path", _PPT_EXTS, PPT_READ_TOOL)
    if err:
        return err
    return await asyncio.to_thread(_ppt_read_sync, path, arguments)


def _ppt_copy_run_font(source: Any, target: Any) -> None:
    font = getattr(source, "font", None)
    if font is None:
        return
    try:
        if font.name:
            target.font.name = font.name
        if font.size:
            target.font.size = font.size
        target.font.bold = font.bold
        target.font.italic = font.italic
        target.font.underline = font.underline
    except Exception:  # noqa: BLE001
        pass
    try:
        if font.color and font.color.type is not None and font.color.rgb is not None:
            target.font.color.rgb = font.color.rgb
    except Exception:  # noqa: BLE001
        pass


def _set_ppt_text_frame_text(frame: Any, text: str) -> None:
    """替换文本框/单元格文字，保留首段格式与原有项目符号前缀。"""
    from copy import deepcopy

    lines = text.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    paragraphs = list(frame.paragraphs)
    template = paragraphs[0] if paragraphs else frame.paragraphs[0]
    original_lines = [p.text for p in paragraphs if p.text.strip()]
    bullet_prefix = "• " if original_lines and all(line.startswith("• ") for line in original_lines) else ""
    if bullet_prefix and not any(line.startswith(bullet_prefix) for line in lines if line.strip()):
        lines = [f"{bullet_prefix}{line}" if line.strip() else line for line in lines]
    template_ppr = deepcopy(template._p.pPr) if template._p.pPr is not None else None
    template_run = template.runs[0] if template.runs else None

    for extra in paragraphs[1:]:
        extra._p.getparent().remove(extra._p)
    first = frame.paragraphs[0]
    for run in list(first.runs):
        first._p.remove(run._r)
    if template_ppr is not None:
        existing = first._p.pPr
        if existing is not None:
            first._p.remove(existing)
        first._p.insert(0, deepcopy(template_ppr))

    for index, line in enumerate(lines):
        paragraph = first if index == 0 else frame.add_paragraph()
        if index > 0 and template_ppr is not None:
            existing = paragraph._p.pPr
            if existing is not None:
                paragraph._p.remove(existing)
            paragraph._p.insert(0, deepcopy(template_ppr))
        run = paragraph.add_run()
        run.text = line
        if template_run is not None:
            _ppt_copy_run_font(template_run, run)


def _ppt_edit_sync(path: Path, arguments: dict[str, Any]) -> dict[str, Any]:
    from pptx import Presentation

    tool = PPT_EDIT_TOOL
    raw_operations = _as_list(arguments.get("operations"))
    if not raw_operations:
        return _error(tool, "INVALID_INPUT", "operations 必须是非空数组")
    if len(raw_operations) > 200:
        return _error(tool, "TOO_MANY_OPERATIONS", "单次最多 200 个编辑操作，请分批修改")
    try:
        prs = Presentation(str(path))
    except Exception as exc:  # noqa: BLE001
        return _error(tool, "READ_FAILED", f"PPT 读取失败: {exc}")

    def slide_at(raw: Any, op_index: int) -> tuple[Any | None, dict[str, Any] | None]:
        try:
            index = int(raw)
        except (TypeError, ValueError):
            return None, _error(tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 slide", operation=op_index)
        slides = list(prs.slides)
        if index < 0 or index >= len(slides):
            return None, _error(
                tool,
                "INDEX_OUT_OF_RANGE",
                f"幻灯片索引 {index} 超出范围（当前共 {len(slides)} 页）",
                operation=op_index,
            )
        return slides[index], None

    def shape_at(slide: Any, raw: Any, op_index: int) -> tuple[Any | None, dict[str, Any] | None]:
        try:
            index = int(raw)
        except (TypeError, ValueError):
            return None, _error(tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 shape", operation=op_index)
        shapes = list(slide.shapes)
        if index < 0 or index >= len(shapes):
            return None, _error(
                tool,
                "INDEX_OUT_OF_RANGE",
                f"形状索引 {index} 超出范围（当前页共 {len(shapes)} 个形状）",
                operation=op_index,
            )
        return shapes[index], None

    def pptx_inches(raw: Any, field: str, default: float, op_index: int) -> tuple[float | None, dict[str, Any] | None]:
        if raw is None:
            return default, None
        if isinstance(raw, bool):
            return None, _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的 {field} 必须是数字", operation=op_index)
        try:
            value = float(raw)
        except (TypeError, ValueError):
            return None, _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的 {field} 必须是数字", operation=op_index)
        if value != value or value in (float("inf"), float("-inf")):
            return None, _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的 {field} 必须是有效数字", operation=op_index)
        return value, None

    def pptx_chart_data_input(
        raw_op: dict[str, Any], op_index: int, *, pie_only_single: bool = False
    ) -> tuple[list[str] | None, list[tuple[str, list[float]]] | None, dict[str, Any] | None]:
        raw_categories = raw_op.get("categories")
        if not isinstance(raw_categories, (list, tuple)) or not raw_categories:
            return None, None, _error(
                tool, "INVALID_INPUT", f"operations[{op_index}] 的 categories 必须是非空数组", operation=op_index
            )
        if len(raw_categories) > 50:
            return None, None, _error(
                tool, "INVALID_INPUT", f"operations[{op_index}] 的分类最多 50 项", operation=op_index
            )
        categories: list[str] = []
        for item in raw_categories:
            if isinstance(item, (dict, list, tuple, set)) or item is None:
                return None, None, _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的分类只能是标量", operation=op_index
                )
            categories.append(_as_text(item))
        raw_series = raw_op.get("series")
        if not isinstance(raw_series, (list, tuple)) or not raw_series:
            return None, None, _error(
                tool, "INVALID_INPUT", f"operations[{op_index}] 的 series 必须是非空数组", operation=op_index
            )
        if len(raw_series) > 10:
            return None, None, _error(
                tool, "INVALID_INPUT", f"operations[{op_index}] 的数据系列最多 10 组", operation=op_index
            )
        if pie_only_single and len(raw_series) != 1:
            return None, None, _error(
                tool, "INVALID_INPUT", f"operations[{op_index}] 饼图只能提供 1 组数据系列", operation=op_index
            )
        chart_series: list[tuple[str, list[float]]] = []
        for series_index, raw_series_item in enumerate(raw_series):
            if not isinstance(raw_series_item, dict):
                return None, None, _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 series[{series_index}] 必须是对象",
                    operation=op_index,
                )
            unknown_series_keys = set(raw_series_item) - {"name", "values"}
            if unknown_series_keys:
                return None, None, _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 series[{series_index}] 含未知字段: {sorted(unknown_series_keys)}",
                    operation=op_index,
                )
            raw_name = raw_series_item.get("name")
            if raw_name is None:
                series_name = f"系列 {series_index + 1}"
            else:
                series_name = _as_text(raw_name).strip()
                if not series_name or len(series_name) > 100:
                    return None, None, _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 series[{series_index}].name 不能为空且不超过 100 字",
                        operation=op_index,
                    )
            raw_values = raw_series_item.get("values")
            if not isinstance(raw_values, (list, tuple)) or len(raw_values) != len(categories):
                return None, None, _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 series[{series_index}].values 必须是 {len(categories)} 个数值的数组",
                    operation=op_index,
                )
            values: list[float] = []
            for raw_value in raw_values:
                if isinstance(raw_value, bool) or not isinstance(raw_value, (int, float)):
                    return None, None, _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 series[{series_index}].values 只能包含数字",
                        operation=op_index,
                    )
                numeric = float(raw_value)
                if numeric != numeric or numeric in (float("inf"), float("-inf")) or abs(numeric) > 1e12:
                    return None, None, _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的 series[{series_index}].values 数值超出有效范围",
                        operation=op_index,
                    )
                values.append(raw_value)
            chart_series.append((series_name, values))
        return categories, chart_series, None

    def pptx_chart_shape_at(
        slide: Any, raw_shape: Any, op_index: int
    ) -> tuple[Any | None, dict[str, Any] | None]:
        shape, err = shape_at(slide, raw_shape, op_index)
        if err:
            return None, err
        if not getattr(shape, "has_chart", False):
            return None, _error(
                tool, "INVALID_INPUT", f"operations[{op_index}] 目标形状不是图表", operation=op_index
            )
        return shape, None

    applied = 0
    for op_index, raw_op in enumerate(raw_operations):
        if not isinstance(raw_op, dict):
            return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 不是对象")
        op = _as_text(raw_op.get("op")).strip().lower()
        if op == "set_shape_text":
            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            shape, err = shape_at(slide, raw_op.get("shape"), op_index)
            if err:
                return err
            if not getattr(shape, "has_text_frame", False):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 目标不是文本框", operation=op_index
                )
            text = _as_text(raw_op.get("text"))
            if not text.strip():
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 缺少 text", operation=op_index)
            _set_ppt_text_frame_text(shape.text_frame, text)
        elif op == "set_shape_rich_text":
            from pptx.dml.color import RGBColor
            from pptx.enum.text import PP_ALIGN
            from pptx.util import Pt

            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            shape, err = shape_at(slide, raw_op.get("shape"), op_index)
            if err:
                return err
            if not getattr(shape, "has_text_frame", False):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 目标不是文本框", operation=op_index
                )
            allowed_keys = {"op", "slide", "shape", "paragraphs"}
            unknown_keys = set(raw_op) - allowed_keys
            if unknown_keys:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 含未知字段: {sorted(unknown_keys)}",
                    operation=op_index,
                )
            raw_paragraphs = raw_op.get("paragraphs")
            if not isinstance(raw_paragraphs, list) or not raw_paragraphs:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 paragraphs 必须是非空数组",
                    operation=op_index,
                )
            if len(raw_paragraphs) > 50:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 paragraphs 最多 50 段",
                    operation=op_index,
                )
            align_map = {"left": PP_ALIGN.LEFT, "center": PP_ALIGN.CENTER, "right": PP_ALIGN.RIGHT}
            normalized_paragraphs: list[dict[str, Any]] = []
            total_chars = 0
            for paragraph_index, raw_paragraph in enumerate(raw_paragraphs):
                if not isinstance(raw_paragraph, dict):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 paragraphs[{paragraph_index}] 必须是对象",
                        operation=op_index,
                    )
                unknown_para_keys = set(raw_paragraph) - {"runs", "align", "level"}
                if unknown_para_keys:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 paragraphs[{paragraph_index}] 含未知字段: {sorted(unknown_para_keys)}",
                        operation=op_index,
                    )
                raw_runs = raw_paragraph.get("runs")
                if not isinstance(raw_runs, list) or not raw_runs:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 paragraphs[{paragraph_index}].runs 必须是非空数组",
                        operation=op_index,
                    )
                if len(raw_runs) > 50:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 paragraphs[{paragraph_index}].runs 最多 50 个",
                        operation=op_index,
                    )
                para_align = None
                if raw_paragraph.get("align") is not None:
                    align_key = _as_text(raw_paragraph.get("align")).strip().lower()
                    if align_key not in align_map:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 paragraphs[{paragraph_index}].align 仅支持 left/center/right",
                            operation=op_index,
                        )
                    para_align = align_map[align_key]
                para_level = None
                if raw_paragraph.get("level") is not None:
                    raw_level = raw_paragraph.get("level")
                    if isinstance(raw_level, bool) or not isinstance(raw_level, int) or raw_level < 0 or raw_level > 8:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 paragraphs[{paragraph_index}].level 必须是 0-8 的整数",
                            operation=op_index,
                        )
                    para_level = raw_level
                normalized_runs: list[dict[str, Any]] = []
                for run_index, raw_run in enumerate(raw_runs):
                    if not isinstance(raw_run, dict):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 paragraphs[{paragraph_index}].runs[{run_index}] 必须是对象",
                            operation=op_index,
                        )
                    unknown_run_keys = set(raw_run) - {
                        "text",
                        "bold",
                        "italic",
                        "underline",
                        "color",
                        "font_size",
                        "font_name",
                    }
                    if unknown_run_keys:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 paragraphs[{paragraph_index}].runs[{run_index}] 含未知字段: {sorted(unknown_run_keys)}",
                            operation=op_index,
                        )
                    run_text = _as_text(raw_run.get("text"))
                    if not run_text:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 paragraphs[{paragraph_index}].runs[{run_index}] 缺少 text",
                            operation=op_index,
                        )
                    total_chars += len(run_text)
                    if total_chars > 10000:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的富文本内容总长度不能超过 10000 字",
                            operation=op_index,
                        )
                    normalized_run: dict[str, Any] = {"text": run_text}
                    for flag_key in ("bold", "italic", "underline"):
                        if raw_run.get(flag_key) is not None:
                            if not isinstance(raw_run.get(flag_key), bool):
                                return _error(
                                    tool,
                                    "INVALID_INPUT",
                                    f"operations[{op_index}] 的 {flag_key} 必须是布尔值",
                                    operation=op_index,
                                )
                            normalized_run[flag_key] = raw_run[flag_key]
                    if raw_run.get("color") is not None:
                        run_color = _as_text(raw_run.get("color")).strip().lstrip("#").upper()
                        if not re.fullmatch(r"[0-9A-F]{6}", run_color):
                            return _error(
                                tool,
                                "INVALID_INPUT",
                                f"operations[{op_index}] 的 color 必须是 6 位十六进制颜色",
                                operation=op_index,
                            )
                        normalized_run["color"] = run_color
                    if raw_run.get("font_size") is not None:
                        raw_font_size = raw_run.get("font_size")
                        if isinstance(raw_font_size, bool) or not isinstance(raw_font_size, (int, float)):
                            return _error(
                                tool,
                                "INVALID_INPUT",
                                f"operations[{op_index}] 的 font_size 必须是 6-200 的数字",
                                operation=op_index,
                            )
                        if raw_font_size < 6 or raw_font_size > 200:
                            return _error(
                                tool,
                                "INVALID_INPUT",
                                f"operations[{op_index}] 的 font_size 需在 6-200 之间（磅）",
                                operation=op_index,
                            )
                        normalized_run["font_size"] = float(raw_font_size)
                    if raw_run.get("font_name") is not None:
                        font_name = _as_text(raw_run.get("font_name")).strip()
                        if not font_name or len(font_name) > 100:
                            return _error(
                                tool,
                                "INVALID_INPUT",
                                f"operations[{op_index}] 的 font_name 不能为空且不超过 100 字",
                                operation=op_index,
                            )
                        normalized_run["font_name"] = font_name
                    normalized_runs.append(normalized_run)
                normalized_paragraphs.append(
                    {"runs": normalized_runs, "align": para_align, "level": para_level}
                )
            text_frame = shape.text_frame
            while len(text_frame.paragraphs) > 1:
                extra_paragraph = text_frame.paragraphs[-1]
                parent_elm = extra_paragraph._p.getparent()
                if parent_elm is not None:
                    parent_elm.remove(extra_paragraph._p)
            for paragraph_index, paragraph_spec in enumerate(normalized_paragraphs):
                target_paragraph = (
                    text_frame.paragraphs[0]
                    if paragraph_index == 0
                    else text_frame.add_paragraph()
                )
                target_paragraph.clear()
                if paragraph_spec["align"] is not None:
                    target_paragraph.alignment = paragraph_spec["align"]
                if paragraph_spec["level"] is not None:
                    target_paragraph.level = paragraph_spec["level"]
                for run_spec in paragraph_spec["runs"]:
                    run = target_paragraph.add_run()
                    run.text = run_spec["text"]
                    font = run.font
                    if "bold" in run_spec:
                        font.bold = run_spec["bold"]
                    if "italic" in run_spec:
                        font.italic = run_spec["italic"]
                    if "underline" in run_spec:
                        font.underline = run_spec["underline"]
                    if "color" in run_spec:
                        font.color.rgb = RGBColor.from_string(run_spec["color"])
                    if "font_size" in run_spec:
                        font.size = Pt(run_spec["font_size"])
                    if "font_name" in run_spec:
                        font.name = run_spec["font_name"]
        elif op == "set_shape_style":
            from pptx.dml.color import RGBColor
            from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
            from pptx.util import Pt

            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            shape, err = shape_at(slide, raw_op.get("shape"), op_index)
            if err:
                return err
            if not getattr(shape, "has_text_frame", False):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 目标不是可设置样式的文本框或形状",
                    operation=op_index,
                )
            style_keys = (
                "fill",
                "fill_transparency",
                "line_color",
                "line_width",
                "line_dash",
                "line_transparency",
                "shadow",
                "line_spacing",
                "space_before",
                "space_after",
                "bullet",
                "bullet_color",
                "font_color",
                "font_size",
                "bold",
                "italic",
                "align",
                "vertical_align",
            )
            if not any(raw_op.get(key) is not None for key in style_keys):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 set_shape_style 至少提供一项样式字段",
                    operation=op_index,
                )

            def style_hex(key: str) -> tuple[str | None, dict[str, Any] | None]:
                text = _as_text(raw_op.get(key)).strip().lstrip("#").upper()
                if not re.fullmatch(r"[0-9A-F]{6}", text):
                    return None, _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 {key} 必须是 6 位十六进制颜色或 none",
                        operation=op_index,
                    )
                return text, None

            fill_none = False
            fill_hex: str | None = None
            if raw_op.get("fill") is not None:
                fill_text = _as_text(raw_op.get("fill")).strip()
                if fill_text.lower() == "none":
                    fill_none = True
                else:
                    fill_hex, err = style_hex("fill")
                    if err:
                        return err
            line_none = False
            line_hex: str | None = None
            if raw_op.get("line_color") is not None:
                line_text = _as_text(raw_op.get("line_color")).strip()
                if line_text.lower() == "none":
                    line_none = True
                else:
                    line_hex, err = style_hex("line_color")
                    if err:
                        return err
            line_width: float | None = None
            if raw_op.get("line_width") is not None:
                raw_width = raw_op.get("line_width")
                if isinstance(raw_width, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 line_width 必须是数字", operation=op_index
                    )
                try:
                    line_width = float(raw_width)
                except (TypeError, ValueError, OverflowError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 line_width 必须是数字", operation=op_index
                    )
                if line_width != line_width or line_width < 0.25 or line_width > 20:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 line_width 需在 0.25-20 之间（磅）", operation=op_index
                    )
            line_dash = None
            if raw_op.get("line_dash") is not None:
                from pptx.enum.dml import MSO_LINE_DASH_STYLE

                dash_map = {
                    "solid": MSO_LINE_DASH_STYLE.SOLID,
                    "dash": MSO_LINE_DASH_STYLE.DASH,
                    "dot": MSO_LINE_DASH_STYLE.SQUARE_DOT,
                    "square_dot": MSO_LINE_DASH_STYLE.SQUARE_DOT,
                    "round_dot": MSO_LINE_DASH_STYLE.ROUND_DOT,
                    "dash_dot": MSO_LINE_DASH_STYLE.DASH_DOT,
                    "dash_dot_dot": MSO_LINE_DASH_STYLE.DASH_DOT_DOT,
                    "long_dash": MSO_LINE_DASH_STYLE.LONG_DASH,
                    "long_dash_dot": MSO_LINE_DASH_STYLE.LONG_DASH_DOT,
                }
                dash_key = _as_text(raw_op.get("line_dash")).strip().lower()
                if dash_key not in dash_map:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 line_dash 仅支持 solid/dash/dot/square_dot/round_dot/dash_dot/dash_dot_dot/long_dash/long_dash_dot",
                        operation=op_index,
                    )
                line_dash = dash_map[dash_key]
            fill_transparency: float | None = None
            if raw_op.get("fill_transparency") is not None:
                raw_transparency = raw_op.get("fill_transparency")
                if isinstance(raw_transparency, bool):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 fill_transparency 必须是 0-100 的数字",
                        operation=op_index,
                    )
                try:
                    fill_transparency = float(raw_transparency)
                except (TypeError, ValueError, OverflowError):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 fill_transparency 必须是 0-100 的数字",
                        operation=op_index,
                    )
                if fill_transparency != fill_transparency or fill_transparency < 0 or fill_transparency > 100:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 fill_transparency 需在 0-100 之间",
                        operation=op_index,
                    )
                if fill_none:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 不能在 fill 为 none 时设置 fill_transparency",
                        operation=op_index,
                    )
            line_transparency: float | None = None
            if raw_op.get("line_transparency") is not None:
                raw_transparency = raw_op.get("line_transparency")
                if isinstance(raw_transparency, bool):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 line_transparency 必须是 0-100 的数字",
                        operation=op_index,
                    )
                try:
                    line_transparency = float(raw_transparency)
                except (TypeError, ValueError, OverflowError):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 line_transparency 必须是 0-100 的数字",
                        operation=op_index,
                    )
                if line_transparency != line_transparency or line_transparency < 0 or line_transparency > 100:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 line_transparency 需在 0-100 之间",
                        operation=op_index,
                    )
                if line_none:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 不能在 line_color 为 none 时设置 line_transparency",
                        operation=op_index,
                    )
            shadow: bool | None = None
            if raw_op.get("shadow") is not None:
                if not isinstance(raw_op.get("shadow"), bool):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 shadow 必须是布尔值",
                        operation=op_index,
                    )
                shadow = raw_op.get("shadow")
            line_spacing: float | None = None
            if raw_op.get("line_spacing") is not None:
                raw_spacing = raw_op.get("line_spacing")
                if isinstance(raw_spacing, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 line_spacing 必须是 0.5-5 的数字", operation=op_index
                    )
                try:
                    line_spacing = float(raw_spacing)
                except (TypeError, ValueError, OverflowError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 line_spacing 必须是 0.5-5 的数字", operation=op_index
                    )
                if line_spacing != line_spacing or line_spacing < 0.5 or line_spacing > 5:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 line_spacing 需在 0.5-5 之间", operation=op_index
                    )
            space_before: float | None = None
            space_after: float | None = None
            for spacing_key in ("space_before", "space_after"):
                if raw_op.get(spacing_key) is not None:
                    raw_spacing = raw_op.get(spacing_key)
                    if isinstance(raw_spacing, bool):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 {spacing_key} 必须是 0-200 的数字（磅）",
                            operation=op_index,
                        )
                    try:
                        spacing_value = float(raw_spacing)
                    except (TypeError, ValueError, OverflowError):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 {spacing_key} 必须是 0-200 的数字（磅）",
                            operation=op_index,
                        )
                    if spacing_value != spacing_value or spacing_value < 0 or spacing_value > 200:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 {spacing_key} 需在 0-200 之间（磅）",
                            operation=op_index,
                        )
                    if spacing_key == "space_before":
                        space_before = spacing_value
                    else:
                        space_after = spacing_value
            bullet_char: str | None = None
            bullet_clear = False
            if raw_op.get("bullet") is not None:
                raw_bullet = raw_op.get("bullet")
                if isinstance(raw_bullet, bool):
                    if raw_bullet:
                        bullet_char = "•"
                    else:
                        bullet_clear = True
                elif isinstance(raw_bullet, str):
                    bullet_text = raw_bullet.strip()
                    if bullet_text.lower() in {"", "none", "off", "false"}:
                        bullet_clear = True
                    elif len(bullet_text) == 1:
                        bullet_char = bullet_text
                    else:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 bullet 必须是布尔值或单个字符（none 清除）",
                            operation=op_index,
                        )
                else:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 bullet 必须是布尔值或单个字符（none 清除）",
                        operation=op_index,
                    )
            bullet_hex: str | None = None
            if raw_op.get("bullet_color") is not None:
                if bullet_char is None:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 bullet_color 需与 bullet 项目符号一起设置",
                        operation=op_index,
                    )
                bullet_hex, err = style_hex("bullet_color")
                if err:
                    return err
            font_hex: str | None = None
            if raw_op.get("font_color") is not None:
                font_hex, err = style_hex("font_color")
                if err:
                    return err
            font_size: float | None = None
            if raw_op.get("font_size") is not None:
                raw_size = raw_op.get("font_size")
                if isinstance(raw_size, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 font_size 必须是数字", operation=op_index
                    )
                try:
                    font_size = float(raw_size)
                except (TypeError, ValueError, OverflowError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 font_size 必须是数字", operation=op_index
                    )
                if font_size != font_size or font_size < 8 or font_size > 96:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 font_size 需在 8-96 之间", operation=op_index
                    )
            bold: bool | None = None
            italic: bool | None = None
            for flag_key in ("bold", "italic"):
                if raw_op.get(flag_key) is not None:
                    if not isinstance(raw_op.get(flag_key), bool):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 {flag_key} 必须是布尔值",
                            operation=op_index,
                        )
                    if flag_key == "bold":
                        bold = raw_op.get(flag_key)
                    else:
                        italic = raw_op.get(flag_key)
            align_map = {"left": PP_ALIGN.LEFT, "center": PP_ALIGN.CENTER, "right": PP_ALIGN.RIGHT}
            p_align = None
            if raw_op.get("align") is not None:
                align_key = _as_text(raw_op.get("align")).strip().lower()
                if align_key not in align_map:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 align 仅支持 left/center/right",
                        operation=op_index,
                    )
                p_align = align_map[align_key]
            anchor_map = {"top": MSO_ANCHOR.TOP, "middle": MSO_ANCHOR.MIDDLE, "bottom": MSO_ANCHOR.BOTTOM}
            v_anchor = None
            if raw_op.get("vertical_align") is not None:
                anchor_key = _as_text(raw_op.get("vertical_align")).strip().lower()
                if anchor_key not in anchor_map:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 vertical_align 仅支持 top/middle/bottom",
                        operation=op_index,
                    )
                v_anchor = anchor_map[anchor_key]

            if fill_none:
                shape.fill.background()
            elif fill_hex is not None:
                shape.fill.solid()
                shape.fill.fore_color.rgb = RGBColor.from_string(fill_hex)
            if line_width is not None:
                shape.line.width = Pt(line_width)
            if line_none:
                shape.line.fill.background()
            elif line_hex is not None:
                shape.line.color.rgb = RGBColor.from_string(line_hex)
            if line_dash is not None:
                if line_none:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 不能在 line_color 为 none 时设置 line_dash",
                        operation=op_index,
                    )
                shape.line.dash_style = line_dash

            from pptx.oxml.ns import qn
            from pptx.oxml.xmlchemy import OxmlElement

            sp_pr = shape._element.spPr

            def apply_solid_alpha(container, transparency: float, label: str):
                solid_fill = container.find(qn("a:solidFill")) if container is not None else None
                srgb = solid_fill.find(qn("a:srgbClr")) if solid_fill is not None else None
                if srgb is None:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的{label}当前不是纯色，无法设置透明度",
                        operation=op_index,
                    )
                alpha = srgb.find(qn("a:alpha"))
                if transparency <= 0:
                    if alpha is not None:
                        srgb.remove(alpha)
                else:
                    if alpha is None:
                        alpha = OxmlElement("a:alpha")
                        srgb.append(alpha)
                    alpha.set("val", str(int(round((100 - transparency) * 1000))))
                return None

            if fill_transparency is not None:
                err = apply_solid_alpha(sp_pr, fill_transparency, "填充")
                if err:
                    return err
            if line_transparency is not None:
                line_element = sp_pr.find(qn("a:ln"))
                err = apply_solid_alpha(line_element, line_transparency, "线条")
                if err:
                    return err
            if shadow is not None:
                effect_lst = sp_pr.find(qn("a:effectLst"))
                if not shadow:
                    if effect_lst is not None:
                        for shadow_tag in ("a:outerShdw", "a:prstShdw"):
                            existing = effect_lst.find(qn(shadow_tag))
                            while existing is not None:
                                effect_lst.remove(existing)
                                existing = effect_lst.find(qn(shadow_tag))
                        if len(effect_lst) == 0:
                            sp_pr.remove(effect_lst)
                else:
                    if effect_lst is None:
                        effect_lst = OxmlElement("a:effectLst")
                        anchor = None
                        for later_tag in ("a:scene3d", "a:sp3d", "a:extLst"):
                            anchor = sp_pr.find(qn(later_tag))
                            if anchor is not None:
                                break
                        if anchor is not None:
                            sp_pr.insert(list(sp_pr).index(anchor), effect_lst)
                        else:
                            sp_pr.append(effect_lst)
                    for shadow_tag in ("a:outerShdw", "a:prstShdw"):
                        existing = effect_lst.find(qn(shadow_tag))
                        while existing is not None:
                            effect_lst.remove(existing)
                            existing = effect_lst.find(qn(shadow_tag))
                    outer_shadow = OxmlElement("a:outerShdw")
                    outer_shadow.set("blurRad", "38100")
                    outer_shadow.set("dist", "25400")
                    outer_shadow.set("dir", "2700000")
                    outer_shadow.set("algn", "tl")
                    outer_shadow.set("rotWithShape", "0")
                    shadow_color = OxmlElement("a:srgbClr")
                    shadow_color.set("val", "000000")
                    shadow_alpha = OxmlElement("a:alpha")
                    shadow_alpha.set("val", "35000")
                    shadow_color.append(shadow_alpha)
                    outer_shadow.append(shadow_color)
                    effect_lst.append(outer_shadow)
            frame = shape.text_frame
            if v_anchor is not None:
                frame.vertical_anchor = v_anchor
            for paragraph in frame.paragraphs:
                if p_align is not None:
                    paragraph.alignment = p_align
                if line_spacing is not None:
                    paragraph.line_spacing = line_spacing
                if space_before is not None:
                    paragraph.space_before = Pt(space_before)
                if space_after is not None:
                    paragraph.space_after = Pt(space_after)
                if bullet_clear or bullet_char is not None:
                    paragraph_p_pr = paragraph._p.get_or_add_pPr()
                    for bullet_tag in (
                        "a:buNone",
                        "a:buChar",
                        "a:buAutoNum",
                        "a:buClr",
                        "a:buFont",
                        "a:buSzTx",
                        "a:buSzPct",
                        "a:buSzPts",
                    ):
                        existing_bullet = paragraph_p_pr.find(qn(bullet_tag))
                        while existing_bullet is not None:
                            paragraph_p_pr.remove(existing_bullet)
                            existing_bullet = paragraph_p_pr.find(qn(bullet_tag))

                    def insert_paragraph_bullet(element) -> None:
                        for later_child in paragraph_p_pr:
                            if later_child.tag in {
                                qn("a:tabLst"),
                                qn("a:defRPr"),
                                qn("a:extLst"),
                            }:
                                paragraph_p_pr.insert(
                                    paragraph_p_pr.index(later_child), element
                                )
                                return
                        paragraph_p_pr.append(element)

                    if bullet_clear:
                        insert_paragraph_bullet(OxmlElement("a:buNone"))
                    else:
                        if bullet_hex is not None:
                            bullet_color_element = OxmlElement("a:buClr")
                            bullet_srgb = OxmlElement("a:srgbClr")
                            bullet_srgb.set("val", bullet_hex)
                            bullet_color_element.append(bullet_srgb)
                            insert_paragraph_bullet(bullet_color_element)
                        bullet_font_element = OxmlElement("a:buFont")
                        bullet_font_element.set("typeface", "HarmonyOS Sans SC")
                        insert_paragraph_bullet(bullet_font_element)
                        bullet_char_element = OxmlElement("a:buChar")
                        bullet_char_element.set("char", bullet_char)
                        insert_paragraph_bullet(bullet_char_element)
                for run in paragraph.runs:
                    if font_hex is not None:
                        run.font.color.rgb = RGBColor.from_string(font_hex)
                    if font_size is not None:
                        run.font.size = Pt(font_size)
                    if bold is not None:
                        run.font.bold = bold
                    if italic is not None:
                        run.font.italic = italic
        elif op == "set_table_cell":
            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            shape, err = shape_at(slide, raw_op.get("shape"), op_index)
            if err:
                return err
            if not getattr(shape, "has_table", False):
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 目标不是表格", operation=op_index)
            table = shape.table
            try:
                row = int(raw_op.get("row"))
                col = int(raw_op.get("col"))
            except (TypeError, ValueError):
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 row/col", operation=op_index)
            if row < 0 or row >= len(table.rows) or col < 0 or col >= len(table.columns):
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"单元格 ({row}, {col}) 超出表格 {len(table.rows)}×{len(table.columns)} 范围",
                    operation=op_index,
                )
            _set_ppt_text_frame_text(table.cell(row, col).text_frame, _as_text(raw_op.get("text")))
        elif op == "set_table_cell_style":
            from pptx.dml.color import RGBColor
            from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
            from pptx.util import Pt

            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            shape, err = shape_at(slide, raw_op.get("shape"), op_index)
            if err:
                return err
            if not getattr(shape, "has_table", False):
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 目标不是表格", operation=op_index)
            table = shape.table
            raw_row = raw_op.get("row")
            raw_col = raw_op.get("col")
            if isinstance(raw_row, bool) or isinstance(raw_col, bool):
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的 row/col 必须是整数", operation=op_index)
            try:
                row = int(raw_row)
                col = int(raw_col)
            except (TypeError, ValueError):
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 row/col", operation=op_index)
            if row < 0 or row >= len(table.rows) or col < 0 or col >= len(table.columns):
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"单元格 ({row}, {col}) 超出表格 {len(table.rows)}×{len(table.columns)} 范围",
                    operation=op_index,
                )
            style_keys = {"fill", "font_color", "font_size", "bold", "italic", "align", "vertical_align"}
            if not any(key in raw_op for key in style_keys):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 至少提供 fill/font_color/font_size/bold/italic/align/vertical_align 之一",
                    operation=op_index,
                )
            bold: bool | None = None
            italic: bool | None = None
            for bool_key in ("bold", "italic"):
                if raw_op.get(bool_key) is not None:
                    if not isinstance(raw_op.get(bool_key), bool):
                        return _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的 {bool_key} 必须是布尔值", operation=op_index
                        )
                    if bool_key == "bold":
                        bold = raw_op.get(bool_key)
                    else:
                        italic = raw_op.get(bool_key)
            font_size: float | None = None
            if raw_op.get("font_size") is not None:
                raw_size = raw_op.get("font_size")
                if isinstance(raw_size, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 font_size 必须是数字", operation=op_index
                    )
                try:
                    font_size = float(raw_size)
                except (TypeError, ValueError, OverflowError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 font_size 必须是数字", operation=op_index
                    )
                if font_size != font_size or font_size < 6 or font_size > 96:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 font_size 需在 6-96 之间", operation=op_index
                    )
            font_hex: str | None = None
            if raw_op.get("font_color") is not None:
                font_hex = _as_text(raw_op.get("font_color")).strip().lstrip("#").upper()
                if not re.fullmatch(r"[0-9A-F]{6}", font_hex):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 font_color 必须是 6 位十六进制颜色",
                        operation=op_index,
                    )
            fill_none = False
            fill_hex: str | None = None
            if "fill" in raw_op:
                raw_fill = raw_op.get("fill")
                if raw_fill is None or _as_text(raw_fill).strip().lower() in {"", "none"}:
                    fill_none = True
                else:
                    fill_hex = _as_text(raw_fill).strip().lstrip("#").upper()
                    if not re.fullmatch(r"[0-9A-F]{6}", fill_hex):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 fill 必须是 6 位十六进制颜色或 none",
                            operation=op_index,
                        )
            align_map = {"left": PP_ALIGN.LEFT, "center": PP_ALIGN.CENTER, "right": PP_ALIGN.RIGHT}
            p_align = None
            if raw_op.get("align") is not None:
                align_key = _as_text(raw_op.get("align")).strip().lower()
                if align_key not in align_map:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 align 仅支持 left/center/right",
                        operation=op_index,
                    )
                p_align = align_map[align_key]
            anchor_map = {"top": MSO_ANCHOR.TOP, "middle": MSO_ANCHOR.MIDDLE, "bottom": MSO_ANCHOR.BOTTOM}
            v_anchor = None
            if raw_op.get("vertical_align") is not None:
                anchor_key = _as_text(raw_op.get("vertical_align")).strip().lower()
                if anchor_key not in anchor_map:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 vertical_align 仅支持 top/middle/bottom",
                        operation=op_index,
                    )
                v_anchor = anchor_map[anchor_key]
            cell = table.cell(row, col)
            if fill_none:
                cell.fill.background()
            elif fill_hex is not None:
                cell.fill.solid()
                cell.fill.fore_color.rgb = RGBColor.from_string(fill_hex)
            if v_anchor is not None:
                cell.vertical_anchor = v_anchor
            for paragraph in cell.text_frame.paragraphs:
                if p_align is not None:
                    paragraph.alignment = p_align
                for run in paragraph.runs:
                    if font_hex is not None:
                        run.font.color.rgb = RGBColor.from_string(font_hex)
                    if font_size is not None:
                        run.font.size = Pt(font_size)
                    if bold is not None:
                        run.font.bold = bold
                    if italic is not None:
                        run.font.italic = italic
        elif op == "set_table_cell_borders":
            from pptx.oxml import parse_xml
            from pptx.oxml.ns import nsdecls, qn

            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            shape, err = shape_at(slide, raw_op.get("shape"), op_index)
            if err:
                return err
            if not getattr(shape, "has_table", False):
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 目标不是表格", operation=op_index)
            table = shape.table
            raw_row = raw_op.get("row")
            raw_col = raw_op.get("col")
            if (
                isinstance(raw_row, bool)
                or isinstance(raw_col, bool)
                or not isinstance(raw_row, int)
                or not isinstance(raw_col, int)
            ):
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的 row/col 必须是整数", operation=op_index)
            row = raw_row
            col = raw_col
            if row < 0 or row >= len(table.rows) or col < 0 or col >= len(table.columns):
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"单元格 ({row}, {col}) 超出表格 {len(table.rows)}×{len(table.columns)} 范围",
                    operation=op_index,
                )
            allowed_keys = {"op", "slide", "shape", "row", "col", "borders"}
            unknown_keys = set(raw_op) - allowed_keys
            if unknown_keys:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 含未知字段: {sorted(unknown_keys)}",
                    operation=op_index,
                )
            raw_borders = raw_op.get("borders")
            if not isinstance(raw_borders, dict) or not raw_borders:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 borders 必须是非空对象",
                    operation=op_index,
                )
            side_order = ["top", "left", "bottom", "right"]
            unknown_sides = set(raw_borders) - set(side_order)
            if unknown_sides:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 borders 含未知边: {sorted(unknown_sides)}",
                    operation=op_index,
                )
            border_styles = {"single", "double", "dashed", "dotted", "thick", "dash_dot"}
            parsed_borders: dict[str, dict[str, Any]] = {}
            for side, raw_spec in raw_borders.items():
                if isinstance(raw_spec, str):
                    style_text = raw_spec.strip().lower()
                    if style_text in {"none", "nil", "off"}:
                        parsed_borders[side] = {"val": "none"}
                        continue
                    if style_text in border_styles:
                        parsed_borders[side] = {
                            "val": style_text,
                            "size": 2.25 if style_text == "thick" else 0.5,
                            "color": "000000",
                        }
                        continue
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 borders.{side} 样式仅支持 {', '.join(sorted(border_styles))} 或 none",
                        operation=op_index,
                    )
                if not isinstance(raw_spec, dict):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 borders.{side} 必须是对象或 none",
                        operation=op_index,
                    )
                unknown_spec_keys = set(raw_spec) - {"style", "size", "color"}
                if unknown_spec_keys:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 borders.{side} 含未知字段: {sorted(unknown_spec_keys)}",
                        operation=op_index,
                    )
                style_text = _as_text(raw_spec.get("style") or "single").strip().lower()
                if style_text in {"none", "nil", "off"}:
                    parsed_borders[side] = {"val": "none"}
                    continue
                if style_text not in border_styles:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 borders.{side}.style 仅支持 {', '.join(sorted(border_styles))} 或 none",
                        operation=op_index,
                    )
                size_pt = 2.25 if style_text == "thick" else 0.5
                if raw_spec.get("size") is not None:
                    raw_size = raw_spec.get("size")
                    if isinstance(raw_size, bool) or not isinstance(raw_size, (int, float)):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 borders.{side}.size 必须是数字（磅）",
                            operation=op_index,
                        )
                    size_pt = float(raw_size)
                    if not math.isfinite(size_pt) or size_pt < 0.25 or size_pt > 20:
                        return _error(
                            tool,
                            "INDEX_OUT_OF_RANGE",
                            f"operations[{op_index}] 的 borders.{side}.size 需在 0.25-20 磅之间",
                            operation=op_index,
                        )
                color_hex = "000000"
                if raw_spec.get("color") is not None:
                    color_hex = _as_text(raw_spec.get("color")).strip().lstrip("#").upper()
                    if not re.fullmatch(r"[0-9A-F]{6}", color_hex):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 borders.{side}.color 必须是 6 位十六进制颜色",
                            operation=op_index,
                        )
                parsed_borders[side] = {
                    "val": style_text,
                    "size": size_pt,
                    "color": color_hex,
                }
            edge_tags = {"top": "lnT", "left": "lnL", "bottom": "lnB", "right": "lnR"}
            edge_order = ["lnL", "lnR", "lnT", "lnB"]
            tc_pr = table.cell(row, col)._tc.get_or_add_tcPr()
            existing_edges: dict[str, Any] = {}
            for tag_name in edge_order:
                existing_edge = tc_pr.find(qn(f"a:{tag_name}"))
                if existing_edge is not None:
                    existing_edges[tag_name] = existing_edge
                    tc_pr.remove(existing_edge)
            dash_map = {
                "single": "solid",
                "double": "solid",
                "dashed": "dash",
                "dotted": "dot",
                "thick": "solid",
                "dash_dot": "dashDot",
            }
            for side, spec in parsed_borders.items():
                tag_name = edge_tags[side]
                if spec["val"] == "none":
                    edge_xml = (
                        f'<a:{tag_name} {nsdecls("a")} w="0" cap="flat" cmpd="sng" algn="ctr">'
                        f'<a:noFill/></a:{tag_name}>'
                    )
                else:
                    width_emu = max(1, int(round(spec["size"] * 12700)))
                    compound = "dbl" if spec["val"] == "double" else "sng"
                    dash_value = dash_map[spec["val"]]
                    edge_xml = (
                        f'<a:{tag_name} {nsdecls("a")} w="{width_emu}" cap="flat" '
                        f'cmpd="{compound}" algn="ctr">'
                        f'<a:solidFill><a:srgbClr val="{spec["color"]}"/></a:solidFill>'
                        f'<a:prstDash val="{dash_value}"/></a:{tag_name}>'
                    )
                existing_edges[tag_name] = parse_xml(edge_xml)
            ordered_edges = [
                existing_edges[tag_name] for tag_name in edge_order if tag_name in existing_edges
            ]
            for insert_index, edge_element in enumerate(ordered_edges):
                tc_pr.insert(insert_index, edge_element)
        elif op == "set_table_cell_margins":
            from pptx.util import Inches

            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            shape, err = shape_at(slide, raw_op.get("shape"), op_index)
            if err:
                return err
            if not getattr(shape, "has_table", False):
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 目标不是表格", operation=op_index)
            table = shape.table
            raw_row = raw_op.get("row")
            raw_col = raw_op.get("col")
            if isinstance(raw_row, bool) or isinstance(raw_col, bool):
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的 row/col 必须是整数", operation=op_index)
            try:
                row = int(raw_row)
                col = int(raw_col)
            except (TypeError, ValueError):
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 row/col", operation=op_index)
            if row < 0 or row >= len(table.rows) or col < 0 or col >= len(table.columns):
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"单元格 ({row}, {col}) 超出表格 {len(table.rows)}×{len(table.columns)} 范围",
                    operation=op_index,
                )
            raw_margins = raw_op.get("margins")
            if not isinstance(raw_margins, dict) or not raw_margins:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 margins 必须是非空对象", operation=op_index
                )
            unknown_sides = set(raw_margins) - {"left", "right", "top", "bottom"}
            if unknown_sides:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 margins 含未知字段: {sorted(unknown_sides)}",
                    operation=op_index,
                )
            parsed_margins: dict[str, float] = {}
            for side, raw_value in raw_margins.items():
                if isinstance(raw_value, bool):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 margins.{side} 必须是数字（英寸）",
                        operation=op_index,
                    )
                try:
                    value = float(raw_value)
                except (TypeError, ValueError, OverflowError):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 margins.{side} 必须是数字（英寸）",
                        operation=op_index,
                    )
                if value != value or value < 0 or value > 3:
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的 margins.{side} 需在 0-3 英寸之间",
                        operation=op_index,
                    )
                parsed_margins[side] = value
            cell = table.cell(row, col)
            if "left" in parsed_margins:
                cell.margin_left = Inches(parsed_margins["left"])
            if "right" in parsed_margins:
                cell.margin_right = Inches(parsed_margins["right"])
            if "top" in parsed_margins:
                cell.margin_top = Inches(parsed_margins["top"])
            if "bottom" in parsed_margins:
                cell.margin_bottom = Inches(parsed_margins["bottom"])
        elif op in {"set_table_row_height", "set_table_column_width"}:
            from pptx.util import Inches

            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            shape, err = shape_at(slide, raw_op.get("shape"), op_index)
            if err:
                return err
            if not getattr(shape, "has_table", False):
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 目标不是表格", operation=op_index)
            table = shape.table
            is_row = op == "set_table_row_height"
            index_key = "row" if is_row else "col"
            size_key = "height" if is_row else "width"
            raw_index = raw_op.get(index_key)
            if isinstance(raw_index, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 {index_key} 必须是整数", operation=op_index
                )
            try:
                target_index = int(raw_index)
            except (TypeError, ValueError):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 {index_key}", operation=op_index
                )
            count = len(table.rows) if is_row else len(table.columns)
            if target_index < 0 or target_index >= count:
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"{index_key} 索引 {target_index} 超出范围（当前共 {count} {'行' if is_row else '列'}）",
                    operation=op_index,
                )
            raw_size = raw_op.get(size_key)
            if isinstance(raw_size, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 {size_key} 必须是数字", operation=op_index
                )
            try:
                size_in = float(raw_size)
            except (TypeError, ValueError, OverflowError):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 {size_key} 必须是数字", operation=op_index
                )
            max_size = 10 if is_row else 30
            if size_in != size_in or size_in < 0.1 or size_in > max_size:
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"operations[{op_index}] 的 {size_key} 需在 0.1-{max_size} 英寸之间",
                    operation=op_index,
                )
            if is_row:
                table.rows[target_index].height = Inches(size_in)
            else:
                table.columns[target_index].width = Inches(size_in)
        elif op in {"add_table_row", "delete_table_row", "add_table_column", "delete_table_column"}:
            from copy import deepcopy

            from pptx.oxml.ns import qn
            from pptx.util import Inches

            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            shape, err = shape_at(slide, raw_op.get("shape"), op_index)
            if err:
                return err
            if not getattr(shape, "has_table", False):
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 目标不是表格", operation=op_index)
            table = shape.table
            tbl_element = table._tbl
            tbl_grid = tbl_element.find(qn("a:tblGrid"))
            tr_elements = tbl_element.findall(qn("a:tr"))
            if tbl_grid is None:
                return _error(tool, "READ_FAILED", f"operations[{op_index}] 表格结构缺少列定义", operation=op_index)
            grid_cols = tbl_grid.findall(qn("a:gridCol"))
            if len(grid_cols) != len(table.columns) or any(len(tr.findall(qn("a:tc"))) != len(table.columns) for tr in tr_elements):
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 表格结构不一致，无法调整行列", operation=op_index)
            def ppt_row_merge_groups(tr_element: Any) -> list[tuple[int, int, Any]]:
                row_tcs = tr_element.findall(qn("a:tc"))
                groups: list[tuple[int, int, Any]] = []
                cursor = 0
                while cursor < len(row_tcs):
                    cell_tc = row_tcs[cursor]
                    if cell_tc.get("hMerge") == "1":
                        cursor += 1
                        continue
                    try:
                        width = int(cell_tc.get("gridSpan") or "1")
                    except (TypeError, ValueError):
                        width = 1
                    if width < 1:
                        width = 1
                    groups.append((cursor, width, cell_tc))
                    cursor += width
                return groups

            def ppt_vertical_merge_regions() -> list[tuple[int, int, int, int]]:
                merge_regions: list[tuple[int, int, int, int]] = []
                for row_index, tr_element in enumerate(tr_elements):
                    row_tcs = tr_element.findall(qn("a:tc"))
                    for col_index, cell_tc in enumerate(row_tcs):
                        if cell_tc.get("hMerge") == "1":
                            continue
                        try:
                            row_span = int(cell_tc.get("rowSpan") or "1")
                            grid_span = int(cell_tc.get("gridSpan") or "1")
                        except (TypeError, ValueError):
                            continue
                        if row_span > 1:
                            merge_regions.append((row_index, col_index, grid_span, row_span))
                return merge_regions

            def ppt_copy_cell_text(source_tc: Any, target_tc: Any) -> None:
                source_tx = source_tc.find(qn("a:txBody"))
                if source_tx is None:
                    return
                target_tx = target_tc.find(qn("a:txBody"))
                copied_tx = deepcopy(source_tx)
                if target_tx is not None:
                    target_tc.replace(target_tx, copied_tx)
                else:
                    target_tc.append(copied_tx)
            if op in {"add_table_row", "delete_table_row"}:
                raw_row = raw_op.get("row")
                if raw_row is None and op == "delete_table_row":
                    return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 row", operation=op_index)
                if raw_row is not None and isinstance(raw_row, bool):
                    return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的 row 必须是整数", operation=op_index)
                if raw_row is not None:
                    try:
                        row_index = int(raw_row)
                    except (TypeError, ValueError):
                        return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的 row 必须是整数", operation=op_index)
                else:
                    row_index = len(table.rows) if op == "add_table_row" else -1
                if op == "add_table_row":
                    old_rows = len(table.rows)
                    if row_index < 0 or row_index > old_rows:
                        return _error(
                            tool,
                            "INDEX_OUT_OF_RANGE",
                            f"插入行位置 {row_index} 超出范围（当前共 {old_rows} 行）",
                            operation=op_index,
                        )
                    raw_values = raw_op.get("values")
                    values_list: list[str] = []
                    if raw_values is not None:
                        if not isinstance(raw_values, list):
                            return _error(
                                tool, "INVALID_INPUT", f"operations[{op_index}] 的 values 必须是数组", operation=op_index
                            )
                        if len(raw_values) > len(table.columns):
                            return _error(
                                tool,
                                "INVALID_INPUT",
                                f"values 长度 {len(raw_values)} 超过表格列数 {len(table.columns)}",
                                operation=op_index,
                            )
                        values_list = [_as_text(item) for item in raw_values]
                    height_in: float | None = None
                    if raw_op.get("height") is not None:
                        raw_height = raw_op.get("height")
                        if isinstance(raw_height, bool):
                            return _error(
                                tool, "INVALID_INPUT", f"operations[{op_index}] 的 height 必须是数字", operation=op_index
                            )
                        try:
                            height_in = float(raw_height)
                        except (TypeError, ValueError, OverflowError):
                            return _error(
                                tool, "INVALID_INPUT", f"operations[{op_index}] 的 height 必须是数字", operation=op_index
                            )
                        if height_in != height_in or height_in < 0.1 or height_in > 10:
                            return _error(
                                tool, "INDEX_OUT_OF_RANGE", f"operations[{op_index}] 的 height 需在 0.1-10 英寸之间", operation=op_index
                            )
                    template_tr = deepcopy(tr_elements[row_index if row_index < old_rows else old_rows - 1])
                    for region_row, _, _, region_span in ppt_vertical_merge_regions():
                        if region_row < row_index < region_row + region_span:
                            return _error(
                                tool,
                                "INVALID_INPUT",
                                f"operations[{op_index}] 插入位置位于纵向合并单元格内部，请先拆分该合并单元格",
                                operation=op_index,
                            )
                    for template_tc in template_tr.findall(qn("a:tc")):
                        for attr_name in ("rowSpan", "gridSpan", "hMerge", "vMerge"):
                            template_tc.attrib.pop(attr_name, None)
                    if row_index < old_rows:
                        tr_elements[row_index].addprevious(template_tr)
                    else:
                        tbl_element.append(template_tr)
                    for col_index in range(len(table.columns)):
                        value = values_list[col_index] if col_index < len(values_list) else ""
                        _set_ppt_text_frame_text(table.cell(row_index, col_index).text_frame, value)
                    if height_in is not None:
                        table.rows[row_index].height = Inches(height_in)
                else:
                    if row_index < 0 or row_index >= len(table.rows):
                        return _error(
                            tool,
                            "INDEX_OUT_OF_RANGE",
                            f"行索引 {row_index} 超出范围（当前共 {len(table.rows)} 行）",
                            operation=op_index,
                        )
                    if len(table.rows) <= 1:
                        return _error(tool, "INVALID_INPUT", "表格至少保留一行，不能删除最后一行", operation=op_index)
                    vertical_regions = ppt_vertical_merge_regions()
                    for region_row, region_col, region_width, region_span in vertical_regions:
                        if not (region_row <= row_index < region_row + region_span):
                            continue
                        new_row_span = region_span - 1
                        if row_index == region_row:
                            origin_row_tcs = tr_elements[region_row].findall(qn("a:tc"))
                            promoted_row_tcs = tr_elements[region_row + 1].findall(qn("a:tc"))
                            ppt_copy_cell_text(
                                origin_row_tcs[region_col], promoted_row_tcs[region_col]
                            )
                            for offset in range(region_width):
                                promoted_tc = promoted_row_tcs[region_col + offset]
                                promoted_tc.attrib.pop("vMerge", None)
                                if offset == 0:
                                    promoted_tc.attrib.pop("hMerge", None)
                                    if region_width > 1:
                                        promoted_tc.set("gridSpan", str(region_width))
                                    else:
                                        promoted_tc.attrib.pop("gridSpan", None)
                                else:
                                    promoted_tc.set("hMerge", "1")
                                if new_row_span > 1:
                                    promoted_tc.set("rowSpan", str(new_row_span))
                                else:
                                    promoted_tc.attrib.pop("rowSpan", None)
                        else:
                            origin_row_tcs = tr_elements[region_row].findall(qn("a:tc"))
                            for offset in range(region_width):
                                origin_tc = origin_row_tcs[region_col + offset]
                                if new_row_span > 1:
                                    origin_tc.set("rowSpan", str(new_row_span))
                                else:
                                    origin_tc.attrib.pop("rowSpan", None)
                    tbl_element.remove(tr_elements[row_index])
            else:
                raw_col = raw_op.get("col")
                if raw_col is None and op == "delete_table_column":
                    return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 col", operation=op_index)
                if raw_col is None:
                    col_index = len(table.columns)
                elif isinstance(raw_col, bool):
                    return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的 col 必须是整数", operation=op_index)
                else:
                    try:
                        col_index = int(raw_col)
                    except (TypeError, ValueError):
                        return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的 col 必须是整数", operation=op_index)
                if op == "add_table_column":
                    old_cols = len(table.columns)
                    if col_index < 0 or col_index > old_cols:
                        return _error(
                            tool,
                            "INDEX_OUT_OF_RANGE",
                            f"插入列位置 {col_index} 超出范围（当前共 {old_cols} 列）",
                            operation=op_index,
                        )
                    raw_values = raw_op.get("values")
                    values_list = []
                    if raw_values is not None:
                        if not isinstance(raw_values, list):
                            return _error(
                                tool, "INVALID_INPUT", f"operations[{op_index}] 的 values 必须是数组", operation=op_index
                            )
                        if len(raw_values) > len(table.rows):
                            return _error(
                                tool,
                                "INVALID_INPUT",
                                f"values 长度 {len(raw_values)} 超过表格行数 {len(table.rows)}",
                                operation=op_index,
                            )
                        values_list = [_as_text(item) for item in raw_values]
                    width_in: float | None = None
                    if raw_op.get("width") is not None:
                        raw_width = raw_op.get("width")
                        if isinstance(raw_width, bool):
                            return _error(
                                tool, "INVALID_INPUT", f"operations[{op_index}] 的 width 必须是数字", operation=op_index
                            )
                        try:
                            width_in = float(raw_width)
                        except (TypeError, ValueError, OverflowError):
                            return _error(
                                tool, "INVALID_INPUT", f"operations[{op_index}] 的 width 必须是数字", operation=op_index
                            )
                        if width_in != width_in or width_in < 0.1 or width_in > 30:
                            return _error(
                                tool, "INDEX_OUT_OF_RANGE", f"operations[{op_index}] 的 width 需在 0.1-30 英寸之间", operation=op_index
                            )
                    for check_tr in tr_elements:
                        for group_start, group_width, _ in ppt_row_merge_groups(check_tr):
                            if group_start < col_index < group_start + group_width:
                                return _error(
                                    tool,
                                    "INVALID_INPUT",
                                    f"operations[{op_index}] 插入位置位于横向合并单元格内部，请先拆分该合并单元格",
                                    operation=op_index,
                                )
                    reference_col = col_index if col_index < old_cols else old_cols - 1
                    new_grid_col = deepcopy(grid_cols[reference_col])
                    if width_in is not None:
                        new_grid_col.set("w", str(int(Inches(width_in))))
                    if col_index < old_cols:
                        grid_cols[col_index].addprevious(new_grid_col)
                    else:
                        tbl_grid.append(new_grid_col)
                    for current_tr in tr_elements:
                        tc_list = current_tr.findall(qn("a:tc"))
                        ref_tc = tc_list[col_index] if col_index < old_cols else tc_list[-1]
                        new_tc = deepcopy(ref_tc)
                        for attr_name in ("rowSpan", "gridSpan", "hMerge", "vMerge"):
                            new_tc.attrib.pop(attr_name, None)
                        if col_index < old_cols:
                            ref_tc.addprevious(new_tc)
                        else:
                            current_tr.append(new_tc)
                    for row_index in range(len(tr_elements)):
                        value = values_list[row_index] if row_index < len(values_list) else ""
                        _set_ppt_text_frame_text(table.cell(row_index, col_index).text_frame, value)
                else:
                    if col_index < 0 or col_index >= len(table.columns):
                        return _error(
                            tool,
                            "INDEX_OUT_OF_RANGE",
                            f"列索引 {col_index} 超出范围（当前共 {len(table.columns)} 列）",
                            operation=op_index,
                        )
                    if len(table.columns) <= 1:
                        return _error(tool, "INVALID_INPUT", "表格至少保留一列，不能删除最后一列", operation=op_index)
                    for current_tr in tr_elements:
                        tc_list = current_tr.findall(qn("a:tc"))
                        containing_group = next(
                            (
                                group
                                for group in ppt_row_merge_groups(current_tr)
                                if group[0] <= col_index < group[0] + group[1]
                            ),
                            None,
                        )
                        if containing_group is None:
                            return _error(
                                tool,
                                "INVALID_INPUT",
                                f"operations[{op_index}] 无法定位待删除列对应的单元格",
                                operation=op_index,
                            )
                        group_start, group_width, origin_tc = containing_group
                        target_tc = tc_list[col_index]
                        if group_width > 1:
                            if col_index == group_start:
                                promoted_tc = tc_list[col_index + 1]
                                ppt_copy_cell_text(target_tc, promoted_tc)
                                promoted_tc.attrib.pop("hMerge", None)
                                if group_width - 1 > 1:
                                    promoted_tc.set("gridSpan", str(group_width - 1))
                                else:
                                    promoted_tc.attrib.pop("gridSpan", None)
                            else:
                                if group_width - 1 > 1:
                                    origin_tc.set("gridSpan", str(group_width - 1))
                                else:
                                    origin_tc.attrib.pop("gridSpan", None)
                        current_tr.remove(target_tc)
                    tbl_grid.remove(grid_cols[col_index])
        elif op == "set_notes":
            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            text = _as_text(raw_op.get("text"))
            slide.notes_slide.notes_text_frame.text = text
            _apply_ppt_notes_font(slide)
        elif op == "set_slide_background":
            from pptx.dml.color import RGBColor

            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            if "color" not in raw_op:
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 缺少 color", operation=op_index)
            raw_color = raw_op.get("color")
            if raw_color is None or _as_text(raw_color).strip().lower() in {"", "none"}:
                slide.background.fill.background()
            else:
                color_hex = _as_text(raw_color).strip().lstrip("#").upper()
                if not re.fullmatch(r"[0-9A-F]{6}", color_hex):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 color 必须是 6 位十六进制颜色或 none",
                        operation=op_index,
                    )
                slide.background.fill.solid()
                slide.background.fill.fore_color.rgb = RGBColor.from_string(color_hex)
        elif op == "add_textbox":
            from pptx.dml.color import RGBColor
            from pptx.enum.text import PP_ALIGN
            from pptx.util import Inches, Pt

            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            text = _as_text(raw_op.get("text"))
            if not text.strip():
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 缺少 text", operation=op_index)

            slide_w_in = prs.slide_width / 914400
            slide_h_in = prs.slide_height / 914400

            def parse_inches(raw: Any, field: str) -> tuple[float | None, dict[str, Any] | None]:
                if isinstance(raw, bool):
                    return None, _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {field} 必须是数字", operation=op_index
                    )
                try:
                    value = float(raw)
                except (TypeError, ValueError):
                    return None, _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {field} 必须是数字", operation=op_index
                    )
                if value != value or value in (float("inf"), float("-inf")):
                    return None, _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {field} 必须是有效数字", operation=op_index
                    )
                return value, None

            left_in = 0.8
            top_in = 1.5
            if raw_op.get("left") is not None:
                left_in, err = parse_inches(raw_op.get("left"), "left")
                if err:
                    return err
            if raw_op.get("top") is not None:
                top_in, err = parse_inches(raw_op.get("top"), "top")
                if err:
                    return err
            if left_in < 0 or top_in < 0 or left_in >= slide_w_in or top_in >= slide_h_in:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的文本框位置超出页面范围", operation=op_index
                )
            width_in = slide_w_in - left_in - 0.8
            height_in = slide_h_in - top_in - 0.8
            if raw_op.get("width") is not None:
                width_in, err = parse_inches(raw_op.get("width"), "width")
                if err:
                    return err
            if raw_op.get("height") is not None:
                height_in, err = parse_inches(raw_op.get("height"), "height")
                if err:
                    return err
            if width_in <= 0 or height_in <= 0:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的文本框宽高必须大于 0", operation=op_index
                )
            if left_in + width_in > slide_w_in + 0.02 or top_in + height_in > slide_h_in + 0.02:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的文本框超出页面范围", operation=op_index
                )

            font_size = 18.0
            if raw_op.get("font_size") is not None:
                if isinstance(raw_op.get("font_size"), bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 font_size 必须是数字", operation=op_index
                    )
                try:
                    font_size = float(raw_op.get("font_size"))
                except (TypeError, ValueError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 font_size 必须是数字", operation=op_index
                    )
                if font_size != font_size or font_size < 8 or font_size > 96:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 font_size 需在 8-96 之间", operation=op_index
                    )

            bold = False
            if raw_op.get("bold") is not None:
                if not isinstance(raw_op.get("bold"), bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 bold 必须是布尔值", operation=op_index
                    )
                bold = raw_op.get("bold")

            color_hex = "1F2937"
            if raw_op.get("font_color") is not None:
                color_hex = _as_text(raw_op.get("font_color")).strip().lstrip("#").upper()
                if not re.fullmatch(r"[0-9A-F]{6}", color_hex):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 font_color 必须是 6 位十六进制颜色",
                        operation=op_index,
                    )
            color = RGBColor.from_string(color_hex)

            raw_align = _as_text(raw_op.get("align") or "left").strip().lower()
            align_map = {"left": PP_ALIGN.LEFT, "center": PP_ALIGN.CENTER, "right": PP_ALIGN.RIGHT}
            if raw_align not in align_map:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 align 仅支持 left/center/right", operation=op_index
                )

            box = slide.shapes.add_textbox(Inches(left_in), Inches(top_in), Inches(width_in), Inches(height_in))
            frame = box.text_frame
            frame.clear()
            frame.word_wrap = True
            lines = text.splitlines() or [text]
            for line_index, line in enumerate(lines):
                paragraph = frame.paragraphs[0] if line_index == 0 else frame.add_paragraph()
                paragraph.alignment = align_map[raw_align]
                paragraph.space_after = Pt(6)
                paragraph.line_spacing = 1.15
                run = paragraph.add_run()
                run.text = line
                _set_ppt_run_font(run)
                run.font.size = Pt(font_size)
                run.font.bold = bold
                run.font.color.rgb = color
        elif op == "add_shape":
            from pptx.dml.color import RGBColor
            from pptx.enum.shapes import MSO_SHAPE
            from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
            from pptx.util import Inches, Pt

            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            shape_map = {
                "rect": MSO_SHAPE.RECTANGLE,
                "rectangle": MSO_SHAPE.RECTANGLE,
                "rounded_rect": MSO_SHAPE.ROUNDED_RECTANGLE,
                "rounded_rectangle": MSO_SHAPE.ROUNDED_RECTANGLE,
                "rounded": MSO_SHAPE.ROUNDED_RECTANGLE,
                "oval": MSO_SHAPE.OVAL,
                "ellipse": MSO_SHAPE.OVAL,
                "circle": MSO_SHAPE.OVAL,
                "triangle": MSO_SHAPE.ISOSCELES_TRIANGLE,
                "diamond": MSO_SHAPE.DIAMOND,
                "arrow": MSO_SHAPE.RIGHT_ARROW,
                "arrow_right": MSO_SHAPE.RIGHT_ARROW,
                "chevron": MSO_SHAPE.CHEVRON,
                "star": MSO_SHAPE.STAR_5_POINT,
                "pentagon": MSO_SHAPE.PENTAGON,
                "hexagon": MSO_SHAPE.HEXAGON,
            }
            shape_type_key = _as_text(
                raw_op.get("shape_type") or raw_op.get("type") or "rounded_rect"
            ).strip().lower()
            if shape_type_key not in shape_map:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 shape_type 仅支持 {', '.join(sorted(shape_map))}",
                    operation=op_index,
                )

            def parse_shape_number(key: str, default: float, min_value: float, max_value: float) -> tuple[float, dict[str, Any] | None]:
                if raw_op.get(key) is None:
                    return default, None
                raw_value = raw_op.get(key)
                if isinstance(raw_value, bool):
                    return default, _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是数字", operation=op_index
                    )
                try:
                    value = float(raw_value)
                except (TypeError, ValueError, OverflowError):
                    return default, _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是数字", operation=op_index
                    )
                if value != value or value < min_value or value > max_value:
                    return default, _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的 {key} 需在 {min_value:g}-{max_value:g} 之间（英寸）",
                        operation=op_index,
                    )
                return value, None

            left_in, err = parse_shape_number("left", 0.8, -50, 100)
            if err:
                return err
            top_in, err = parse_shape_number("top", 1.5, -50, 100)
            if err:
                return err
            width_in, err = parse_shape_number("width", 3.0, 0.05, 100)
            if err:
                return err
            height_in, err = parse_shape_number("height", 1.5, 0.05, 100)
            if err:
                return err

            def parse_shape_color(key: str, allow_none: bool) -> tuple[bool, str | None, dict[str, Any] | None]:
                if raw_op.get(key) is None:
                    return False, None, None
                raw_value = _as_text(raw_op.get(key)).strip().lower()
                if allow_none and raw_value in {"", "none"}:
                    return True, None, None
                color_hex = raw_value.lstrip("#").upper()
                if not re.fullmatch(r"[0-9A-F]{6}", color_hex):
                    return False, None, _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 {key} 必须是 6 位十六进制颜色" + ("或 none" if allow_none else ""),
                        operation=op_index,
                    )
                return False, color_hex, None

            fill_none, fill_hex, err = parse_shape_color("fill", True)
            if err:
                return err
            line_none, line_hex, err = parse_shape_color("line_color", True)
            if err:
                return err
            _, font_hex, err = parse_shape_color("font_color", False)
            if err:
                return err
            line_width: float | None = None
            if raw_op.get("line_width") is not None:
                raw_line_width = raw_op.get("line_width")
                if isinstance(raw_line_width, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 line_width 必须是数字", operation=op_index
                    )
                try:
                    line_width = float(raw_line_width)
                except (TypeError, ValueError, OverflowError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 line_width 必须是数字", operation=op_index
                    )
                if line_width != line_width or line_width < 0 or line_width > 20:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 line_width 需在 0-20 之间", operation=op_index
                    )
            font_size: float | None = None
            if raw_op.get("font_size") is not None:
                raw_font_size = raw_op.get("font_size")
                if isinstance(raw_font_size, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 font_size 必须是数字", operation=op_index
                    )
                try:
                    font_size = float(raw_font_size)
                except (TypeError, ValueError, OverflowError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 font_size 必须是数字", operation=op_index
                    )
                if font_size != font_size or font_size < 6 or font_size > 96:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 font_size 需在 6-96 之间", operation=op_index
                    )
            bold = raw_op.get("bold", True)
            if not isinstance(bold, bool):
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的 bold 必须是布尔值", operation=op_index)
            align_map = {"left": PP_ALIGN.LEFT, "center": PP_ALIGN.CENTER, "right": PP_ALIGN.RIGHT}
            align_key = _as_text(raw_op.get("align") or "center").strip().lower()
            if align_key not in align_map:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 align 仅支持 left/center/right", operation=op_index
                )

            shape = slide.shapes.add_shape(
                shape_map[shape_type_key], Inches(left_in), Inches(top_in), Inches(width_in), Inches(height_in)
            )
            if fill_none:
                shape.fill.background()
            else:
                shape.fill.solid()
                shape.fill.fore_color.rgb = RGBColor.from_string(fill_hex or "2E75B6")
            if line_none:
                shape.line.fill.background()
            elif line_hex is not None:
                shape.line.color.rgb = RGBColor.from_string(line_hex)
                shape.line.width = Pt(line_width if line_width is not None else 1.0)
            elif line_width is not None:
                shape.line.width = Pt(line_width)
            text = _as_text(raw_op.get("text")).strip()
            if text:
                frame = shape.text_frame
                frame.clear()
                frame.word_wrap = True
                frame.vertical_anchor = MSO_ANCHOR.MIDDLE
                lines = text.splitlines() or [text]
                for line_index, line in enumerate(lines):
                    paragraph = frame.paragraphs[0] if line_index == 0 else frame.add_paragraph()
                    paragraph.alignment = align_map[align_key]
                    run = paragraph.add_run()
                    run.text = line
                    _set_ppt_run_font(run)
                    run.font.size = Pt(font_size if font_size is not None else 16)
                    run.font.bold = bold
                    run.font.color.rgb = RGBColor.from_string(font_hex or "FFFFFF")
        elif op == "set_shape_position":
            from pptx.util import Inches

            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            shape, err = shape_at(slide, raw_op.get("shape"), op_index)
            if err:
                return err
            updates: dict[str, float] = {}
            for key in ("left", "top", "width", "height"):
                if raw_op.get(key) is None:
                    continue
                raw_value = raw_op.get(key)
                if isinstance(raw_value, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是数字", operation=op_index
                    )
                try:
                    value = float(raw_value)
                except (TypeError, ValueError, OverflowError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是数字", operation=op_index
                    )
                if value != value or value < -50 or value > 100:
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的 {key} 需在 -50-100 之间（英寸）",
                        operation=op_index,
                    )
                if key in {"width", "height"} and value < 0.05:
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的 {key} 不能小于 0.05 英寸",
                        operation=op_index,
                    )
                updates[key] = value
            if not updates:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 至少提供 left/top/width/height 之一",
                    operation=op_index,
                )
            for key, value in updates.items():
                setattr(shape, key, Inches(value))
        elif op == "add_slide":
            from pptx.dml.color import RGBColor
            from pptx.util import Inches, Pt

            title = _as_text(raw_op.get("title") or "").strip()
            raw_bullets = raw_op.get("bullets") or raw_op.get("points") or []
            if isinstance(raw_bullets, str):
                parsed_bullets = _as_list(raw_bullets)
                raw_bullets = parsed_bullets if parsed_bullets is not None else [raw_bullets]
            bullets = (
                [str(item) for item in raw_bullets[:9]]
                if isinstance(raw_bullets, list)
                else []
            )
            notes = _as_text(raw_op.get("notes") or "").strip()
            if not title and not bullets and not notes:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 add_slide 至少提供 title/bullets/notes", operation=op_index
                )
            to_index: int | None = None
            if raw_op.get("to") is not None:
                if isinstance(raw_op.get("to"), bool):
                    return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的 to 必须是整数", operation=op_index)
                try:
                    to_index = int(raw_op.get("to"))
                except (TypeError, ValueError):
                    return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的 to 必须是整数", operation=op_index)
                old_count = len(prs.slides)
                if to_index < 0 or to_index > old_count:
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"目标位置 {to_index} 超出范围（当前共 {old_count} 页）",
                        operation=op_index,
                    )
            layouts = list(prs.slide_layouts)
            if not layouts:
                return _error(tool, "READ_FAILED", "演示文稿没有可用版式", operation=op_index)
            blank = layouts[6] if len(layouts) > 6 else layouts[-1]
            slide = prs.slides.add_slide(blank)
            if title:
                box = slide.shapes.add_textbox(
                    Inches(0.6), Inches(0.45), prs.slide_width - Inches(1.2), Inches(0.9)
                )
                frame = box.text_frame
                frame.clear()
                frame.word_wrap = True
                paragraph = frame.paragraphs[0]
                run = paragraph.add_run()
                run.text = title.replace("\n", " ")
                _set_ppt_run_font(run)
                run.font.size = Pt(28)
                run.font.bold = True
                run.font.color.rgb = RGBColor(0x1F, 0x29, 0x37)
            if bullets:
                top_in = 1.55 if title else 0.6
                box = slide.shapes.add_textbox(
                    Inches(0.7),
                    Inches(top_in),
                    prs.slide_width - Inches(1.4),
                    prs.slide_height - Inches(top_in + 0.5),
                )
                frame = box.text_frame
                frame.clear()
                frame.word_wrap = True
                size = 18 if len(bullets) <= 5 else 15
                for b_idx, item in enumerate(bullets):
                    paragraph = frame.paragraphs[0] if b_idx == 0 else frame.add_paragraph()
                    paragraph.space_after = Pt(8)
                    paragraph.line_spacing = 1.15
                    run = paragraph.add_run()
                    run.text = f"• {item}"
                    _set_ppt_run_font(run)
                    run.font.size = Pt(size)
                    run.font.color.rgb = RGBColor(0x1F, 0x29, 0x37)
            if notes:
                slide.notes_slide.notes_text_frame.text = notes
                _apply_ppt_notes_font(slide)
            if to_index is not None and to_index < len(prs.slides) - 1:
                slide_id_list = prs.slides._sldIdLst
                element = list(slide_id_list)[-1]
                slide_id_list.remove(element)
                remaining = list(slide_id_list)
                remaining[to_index].addprevious(element)
        elif op == "delete_slide":
            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            slide_count = len(prs.slides)
            if slide_count <= 1:
                return _error(tool, "INVALID_INPUT", "演示文稿至少保留一页，不能删除最后一页", operation=op_index)
            slide_id_list = prs.slides._sldIdLst
            element = list(slide_id_list)[int(raw_op.get("slide"))]
            r_id = element.get(
                "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"
            )
            slide_id_list.remove(element)
            if r_id:
                prs.part.drop_rel(r_id)
        elif op == "move_slide":
            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            try:
                to = int(raw_op.get("to"))
            except (TypeError, ValueError):
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 to", operation=op_index)
            slide_count = len(prs.slides)
            if to < 0 or to >= slide_count:
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"目标位置 {to} 超出范围（当前共 {slide_count} 页）",
                    operation=op_index,
                )
            slide_id_list = prs.slides._sldIdLst
            elements = list(slide_id_list)
            element = elements[int(raw_op.get("slide"))]
            slide_id_list.remove(element)
            remaining = list(slide_id_list)
            if to >= len(remaining):
                slide_id_list.append(element)
            else:
                remaining[to].addprevious(element)
        elif op == "set_picture_crop":
            from pptx.enum.shapes import MSO_SHAPE_TYPE

            unknown_keys = set(raw_op) - {"op", "slide", "shape", "crop"}
            if unknown_keys:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 set_picture_crop 含未知字段: {sorted(unknown_keys)}",
                    operation=op_index,
                )
            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            shape, err = shape_at(slide, raw_op.get("shape"), op_index)
            if err:
                return err
            if getattr(shape, "shape_type", None) != MSO_SHAPE_TYPE.PICTURE:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 目标形状不是图片", operation=op_index
                )
            raw_crop = raw_op.get("crop")
            if not isinstance(raw_crop, dict):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 crop 必须是对象", operation=op_index
                )
            unknown_sides = set(raw_crop) - {"left", "right", "top", "bottom"}
            if unknown_sides:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 crop 含未知字段: {sorted(unknown_sides)}",
                    operation=op_index,
                )
            crop_values: dict[str, float] = {}
            for side in ("left", "right", "top", "bottom"):
                if side not in raw_crop or raw_crop.get(side) is None:
                    continue
                raw_value = raw_crop.get(side)
                if isinstance(raw_value, bool):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 crop.{side} 必须是 0-100 的百分比数字",
                        operation=op_index,
                    )
                try:
                    value = float(raw_value)
                except (TypeError, ValueError, OverflowError):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 crop.{side} 必须是 0-100 的百分比数字",
                        operation=op_index,
                    )
                if value != value or value < 0 or value >= 100:
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"operations[{op_index}] 的 crop.{side} 需在 0 到小于 100 之间（百分比）",
                        operation=op_index,
                    )
                crop_values[side] = value
            if not crop_values:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 crop 至少提供 left/right/top/bottom 之一",
                    operation=op_index,
                )
            current_crop = {
                "left": float(getattr(shape, "crop_left", 0.0) or 0.0) * 100,
                "right": float(getattr(shape, "crop_right", 0.0) or 0.0) * 100,
                "top": float(getattr(shape, "crop_top", 0.0) or 0.0) * 100,
                "bottom": float(getattr(shape, "crop_bottom", 0.0) or 0.0) * 100,
            }
            final_crop = {**current_crop, **crop_values}
            if final_crop["left"] + final_crop["right"] >= 100:
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"operations[{op_index}] 的左右裁剪合计必须小于 100%",
                    operation=op_index,
                )
            if final_crop["top"] + final_crop["bottom"] >= 100:
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"operations[{op_index}] 的上下裁剪合计必须小于 100%",
                    operation=op_index,
                )
            if "left" in crop_values:
                shape.crop_left = crop_values["left"] / 100.0
            if "right" in crop_values:
                shape.crop_right = crop_values["right"] / 100.0
            if "top" in crop_values:
                shape.crop_top = crop_values["top"] / 100.0
            if "bottom" in crop_values:
                shape.crop_bottom = crop_values["bottom"] / 100.0
        elif op == "replace_picture_image":
            from PIL import Image
            from pptx.enum.shapes import MSO_SHAPE_TYPE
            from pptx.oxml.ns import qn

            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            shape, err = shape_at(slide, raw_op.get("shape"), op_index)
            if err:
                return err
            if shape.shape_type != MSO_SHAPE_TYPE.PICTURE:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的目标 shape 不是图片形状",
                    operation=op_index,
                )
            raw_image = _as_text(raw_op.get("image_path") or raw_op.get("path")).strip()
            if not raw_image:
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 缺少 image_path", operation=op_index)
            image_abs, err = _resolve_read_path(
                {"path": raw_image, "__tool_name": tool},
                "path",
                frozenset({".png", ".jpg", ".jpeg"}),
                tool,
            )
            if err:
                return err
            try:
                with Image.open(str(image_abs)) as img:
                    pixel_w, pixel_h = img.size
            except Exception as exc:  # noqa: BLE001
                return _error(tool, "READ_FAILED", f"图片无法读取: {exc}", operation=op_index)
            if pixel_w <= 0 or pixel_h <= 0:
                return _error(tool, "READ_FAILED", "图片尺寸无效", operation=op_index)
            blip = shape._pic.blipFill.blip
            old_rid = blip.rEmbed
            try:
                _, new_rid = slide.part.get_or_add_image_part(str(image_abs))
            except Exception as exc:  # noqa: BLE001
                return _error(tool, "WRITE_FAILED", f"图片写入失败: {exc}", operation=op_index)
            blip.rEmbed = new_rid
            if old_rid and old_rid != new_rid:
                still_used = any(
                    node.get(qn("r:embed")) == old_rid for node in slide._element.iter(qn("a:blip"))
                )
                if not still_used:
                    try:
                        slide.part.drop_rel(old_rid)
                    except Exception:  # noqa: BLE001
                        pass
        elif op == "delete_shape":
            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            shape, err = shape_at(slide, raw_op.get("shape"), op_index)
            if err:
                return err
            element = shape._element
            element.getparent().remove(element)
        elif op == "duplicate_slide":
            from copy import deepcopy

            from pptx.enum.dml import MSO_FILL

            raw_slide = raw_op.get("slide")
            if isinstance(raw_slide, bool):
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的 slide 必须是整数", operation=op_index)
            try:
                source_index = int(raw_slide)
            except (TypeError, ValueError):
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 缺少整数 slide", operation=op_index)
            slides_list = list(prs.slides)
            old_count = len(slides_list)
            if source_index < 0 or source_index >= old_count:
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"幻灯片索引 {source_index} 超出范围（当前共 {old_count} 页）",
                    operation=op_index,
                )
            target_pos = source_index + 1
            if raw_op.get("to") is not None:
                raw_to = raw_op.get("to")
                if isinstance(raw_to, bool):
                    return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的 to 必须是整数", operation=op_index)
                try:
                    target_pos = int(raw_to)
                except (TypeError, ValueError):
                    return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的 to 必须是整数", operation=op_index)
                if target_pos < 0 or target_pos > old_count:
                    return _error(
                        tool,
                        "INDEX_OUT_OF_RANGE",
                        f"目标位置 {target_pos} 超出范围（当前共 {old_count} 页）",
                        operation=op_index,
                    )
            source = slides_list[source_index]
            new_slide = prs.slides.add_slide(source.slide_layout)
            for default_shape in list(new_slide.shapes):
                default_element = default_shape._element
                default_element.getparent().remove(default_element)
            rel_attr_prefix = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
            for source_shape in source.shapes:
                new_element = deepcopy(source_shape._element)
                for element in new_element.iter():
                    for attr_name, attr_value in list(element.attrib.items()):
                        if not attr_name.startswith(rel_attr_prefix) or not attr_value:
                            continue
                        relation = source.part.rels.get(attr_value)
                        if relation is None:
                            continue
                        if relation.is_external:
                            new_rid = new_slide.part.relate_to(
                                relation.target_ref, relation.reltype, is_external=True
                            )
                        else:
                            new_rid = new_slide.part.relate_to(relation.target_part, relation.reltype)
                        element.set(attr_name, new_rid)
                new_slide.shapes._spTree.append(new_element)
            try:
                if source.background.fill.type == MSO_FILL.SOLID:
                    background_rgb = source.background.fill.fore_color.rgb
                    new_slide.background.fill.solid()
                    new_slide.background.fill.fore_color.rgb = background_rgb
            except Exception:  # noqa: BLE001
                pass
            try:
                if source.has_notes_slide:
                    new_slide.notes_slide.notes_text_frame.text = source.notes_slide.notes_text_frame.text
            except Exception:  # noqa: BLE001
                pass
            if target_pos != old_count:
                slide_id_list = prs.slides._sldIdLst
                new_id_element = list(slide_id_list)[-1]
                slide_id_list.remove(new_id_element)
                remaining_ids = list(slide_id_list)
                remaining_ids[target_pos].addprevious(new_id_element)
        elif op == "set_slide_size":
            from pptx.util import Inches

            raw_preset = raw_op.get("preset")
            preset_key = ""
            if raw_preset is not None:
                preset_key = _as_text(raw_preset).strip().lower().replace("：", ":")
            size_presets = {
                "16:9": (13.333, 7.5),
                "4:3": (10.0, 7.5),
            }
            raw_width = raw_op.get("width")
            raw_height = raw_op.get("height")
            has_width = raw_width is not None
            has_height = raw_height is not None
            if preset_key and (has_width or has_height):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 preset 与 width/height 不能同时设置",
                    operation=op_index,
                )
            if preset_key:
                if preset_key not in size_presets:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 preset 仅支持 16:9 或 4:3",
                        operation=op_index,
                    )
                target_width, target_height = size_presets[preset_key]
            else:
                if not has_width and not has_height:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 需要 preset 或 width/height",
                        operation=op_index,
                    )

                def slide_size_value(key: str, raw_value: Any, fallback: float) -> tuple[float | None, dict[str, Any] | None]:
                    if raw_value is None:
                        return fallback, None
                    if isinstance(raw_value, bool):
                        return None, _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 {key} 必须是数字（英寸）",
                            operation=op_index,
                        )
                    try:
                        number = float(raw_value)
                    except (TypeError, ValueError):
                        return None, _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 {key} 必须是数字（英寸）",
                            operation=op_index,
                        )
                    if number != number or number < 1 or number > 60:
                        return None, _error(
                            tool,
                            "INDEX_OUT_OF_RANGE",
                            f"operations[{op_index}] 的 {key} 需在 1-60 英寸之间",
                            operation=op_index,
                        )
                    return number, None

                current_width = float(prs.slide_width) / 914400.0
                current_height = float(prs.slide_height) / 914400.0
                target_width, err = slide_size_value("width", raw_width, current_width)
                if err:
                    return err
                target_height, err = slide_size_value("height", raw_height, current_height)
                if err:
                    return err
            prs.slide_width = Inches(target_width)
            prs.slide_height = Inches(target_height)
        elif op == "set_chart_data":
            from pptx.chart.data import CategoryChartData
            from pptx.enum.chart import XL_CHART_TYPE

            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            shape, err = pptx_chart_shape_at(slide, raw_op.get("shape"), op_index)
            if err:
                return err
            chart = shape.chart
            categories, chart_series, chart_err = pptx_chart_data_input(
                raw_op,
                op_index,
                pie_only_single=chart.chart_type
                in {XL_CHART_TYPE.PIE, XL_CHART_TYPE.DOUGHNUT, XL_CHART_TYPE.DOUGHNUT_EXPLODED},
            )
            if chart_err:
                return chart_err
            chart_data = CategoryChartData()
            chart_data.categories = categories
            for series_name, values in chart_series:
                chart_data.add_series(series_name, values)
            chart.replace_data(chart_data)
        elif op == "set_chart_title":
            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            shape, err = pptx_chart_shape_at(slide, raw_op.get("shape"), op_index)
            if err:
                return err
            if raw_op.get("title") is None:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 缺少 title", operation=op_index
                )
            title = _as_text(raw_op.get("title")).strip()
            if len(title) > 200:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的图表标题不能超过 200 字",
                    operation=op_index,
                )
            chart = shape.chart
            if title:
                chart.has_title = True
                chart.chart_title.text_frame.text = title
            else:
                chart.has_title = False
        elif op == "set_chart_legend":
            from pptx.enum.chart import XL_LEGEND_POSITION

            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            shape, err = pptx_chart_shape_at(slide, raw_op.get("shape"), op_index)
            if err:
                return err
            legend = raw_op.get("legend")
            if not isinstance(legend, bool):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 legend 必须是布尔值",
                    operation=op_index,
                )
            raw_position = raw_op.get("position")
            position_map = {
                "bottom": XL_LEGEND_POSITION.BOTTOM,
                "corner": XL_LEGEND_POSITION.CORNER,
                "left": XL_LEGEND_POSITION.LEFT,
                "right": XL_LEGEND_POSITION.RIGHT,
                "top": XL_LEGEND_POSITION.TOP,
            }
            chart = shape.chart
            if not legend:
                if raw_position is not None:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 隐藏图例时不能设置 position",
                        operation=op_index,
                    )
                chart.has_legend = False
            else:
                chart.has_legend = True
                chart.legend.include_in_layout = False
                if raw_position is not None:
                    position_key = _as_text(raw_position).strip().lower()
                    if position_key not in position_map:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 position 仅支持 bottom/corner/left/right/top",
                            operation=op_index,
                        )
                    chart.legend.position = position_map[position_key]
        elif op == "set_chart_axis_titles":
            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            shape, err = pptx_chart_shape_at(slide, raw_op.get("shape"), op_index)
            if err:
                return err
            if "x_title" not in raw_op and "y_title" not in raw_op:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 至少提供 x_title 或 y_title",
                    operation=op_index,
                )
            chart = shape.chart
            x_axis = None
            y_axis = None
            try:
                x_axis = chart.category_axis
            except Exception:  # noqa: BLE001 - 饼图无分类轴
                x_axis = None
            try:
                y_axis = chart.value_axis
            except Exception:  # noqa: BLE001 - 饼图无数值轴
                y_axis = None
            if x_axis is None and y_axis is None:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 该图表类型不支持坐标轴标题",
                    operation=op_index,
                )
            if "x_title" in raw_op and x_axis is not None:
                x_title = _as_text(raw_op.get("x_title")).strip()
                if len(x_title) > 200:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 x_title 不能超过 200 字",
                        operation=op_index,
                    )
                if x_title:
                    x_axis.has_title = True
                    x_axis.axis_title.text_frame.text = x_title
                else:
                    x_axis.has_title = False
            if "y_title" in raw_op and y_axis is not None:
                y_title = _as_text(raw_op.get("y_title")).strip()
                if len(y_title) > 200:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 y_title 不能超过 200 字",
                        operation=op_index,
                    )
                if y_title:
                    y_axis.has_title = True
                    y_axis.axis_title.text_frame.text = y_title
                else:
                    y_axis.has_title = False
        elif op == "set_chart_data_labels":
            from pptx.enum.chart import XL_LABEL_POSITION

            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            shape, err = pptx_chart_shape_at(slide, raw_op.get("shape"), op_index)
            if err:
                return err
            show_labels = raw_op.get("show")
            if not isinstance(show_labels, bool):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 show 必须是布尔值",
                    operation=op_index,
                )
            chart = shape.chart
            if not len(chart.plots):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 图表没有可设置的数据系列",
                    operation=op_index,
                )
            position_map = {
                "best_fit": XL_LABEL_POSITION.BEST_FIT,
                "center": XL_LABEL_POSITION.CENTER,
                "inside_base": XL_LABEL_POSITION.INSIDE_BASE,
                "inside_end": XL_LABEL_POSITION.INSIDE_END,
                "outside_end": XL_LABEL_POSITION.OUTSIDE_END,
                "left": XL_LABEL_POSITION.LEFT,
                "right": XL_LABEL_POSITION.RIGHT,
                "above": XL_LABEL_POSITION.ABOVE,
                "below": XL_LABEL_POSITION.BELOW,
                "top": XL_LABEL_POSITION.ABOVE,
                "bottom": XL_LABEL_POSITION.BELOW,
            }
            label_flags = {
                "show_value": "show_value",
                "show_series_name": "show_series_name",
                "show_category_name": "show_category_name",
                "show_percent": "show_percentage",
                "show_legend_key": "show_legend_key",
            }
            plot = chart.plots[0]
            if not show_labels:
                if raw_op.get("position") is not None:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 隐藏数据标签时不能设置 position",
                        operation=op_index,
                    )
                plot.has_data_labels = False
            else:
                explicit_flags = [key for key in label_flags if key in raw_op]
                for key in explicit_flags:
                    if not isinstance(raw_op.get(key), bool):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 {key} 必须是布尔值",
                            operation=op_index,
                        )
                position_key = ""
                if raw_op.get("position") is not None:
                    position_key = _as_text(raw_op.get("position")).strip().lower()
                    if position_key not in position_map:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 position 不支持: {position_key}",
                            operation=op_index,
                        )
                plot.has_data_labels = True
                labels = plot.data_labels
                if explicit_flags:
                    for key, attr in label_flags.items():
                        setattr(labels, attr, bool(raw_op.get(key, False)))
                elif not position_key:
                    labels.show_value = True
                if position_key:
                    labels.position = position_map[position_key]
        elif op == "set_chart_series_color":
            from pptx.dml.color import RGBColor

            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            shape, err = pptx_chart_shape_at(slide, raw_op.get("shape"), op_index)
            if err:
                return err
            chart = shape.chart
            if not len(chart.plots):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 图表没有可设置的数据系列",
                    operation=op_index,
                )
            raw_series_index = raw_op.get("series")
            if isinstance(raw_series_index, bool) or not isinstance(raw_series_index, int):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 缺少整数 series",
                    operation=op_index,
                )
            series_index = raw_series_index
            series_list = list(chart.plots[0].series)
            if series_index < 0 or series_index >= len(series_list):
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"系列索引 {series_index} 超出范围（当前共 {len(series_list)} 个系列）",
                    operation=op_index,
                )
            if "color" not in raw_op or raw_op.get("color") is None:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 缺少 color（清除可传 none 或空字符串）",
                    operation=op_index,
                )
            raw_color = _as_text(raw_op.get("color")).strip()
            series = series_list[series_index]
            is_line = _pptx_is_line_chart_type(chart.chart_type)
            if raw_color.lower() in {"", "none"}:
                if is_line:
                    series.format.line.fill.background()
                else:
                    series.format.fill.background()
            else:
                color_text = raw_color.lstrip("#").upper()
                if not re.fullmatch(r"[0-9A-F]{6}", color_text):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 color 必须是 6 位十六进制颜色",
                        operation=op_index,
                    )
                rgb = RGBColor(
                    int(color_text[0:2], 16), int(color_text[2:4], 16), int(color_text[4:6], 16)
                )
                if is_line:
                    series.format.line.color.rgb = rgb
                else:
                    series.format.fill.solid()
                    series.format.fill.fore_color.rgb = rgb
        elif op == "set_chart_point_color":
            from pptx.dml.color import RGBColor

            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            shape, err = pptx_chart_shape_at(slide, raw_op.get("shape"), op_index)
            if err:
                return err
            chart = shape.chart
            if not len(chart.plots):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 图表没有可设置的数据系列",
                    operation=op_index,
                )
            if not _pptx_is_point_color_chart_type(chart.chart_type):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 仅柱状/条形/饼图支持设置数据点颜色（折线图请使用 set_chart_series_color）",
                    operation=op_index,
                )
            raw_series_index = raw_op.get("series")
            if isinstance(raw_series_index, bool) or not isinstance(raw_series_index, int):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 缺少整数 series",
                    operation=op_index,
                )
            series_list = list(chart.plots[0].series)
            if raw_series_index < 0 or raw_series_index >= len(series_list):
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"系列索引 {raw_series_index} 超出范围（当前共 {len(series_list)} 个系列）",
                    operation=op_index,
                )
            series = series_list[raw_series_index]
            raw_point_index = raw_op.get("point")
            if isinstance(raw_point_index, bool) or not isinstance(raw_point_index, int):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 缺少整数 point",
                    operation=op_index,
                )
            point_count = len(series.points)
            if raw_point_index < 0 or raw_point_index >= point_count:
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"数据点索引 {raw_point_index} 超出范围（当前共 {point_count} 个数据点）",
                    operation=op_index,
                )
            if "color" not in raw_op or raw_op.get("color") is None:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 缺少 color（清除可传 none 或空字符串）",
                    operation=op_index,
                )
            raw_color = _as_text(raw_op.get("color")).strip()
            if raw_color.lower() in {"", "none"}:
                _pptx_clear_point_color(series, raw_point_index)
            else:
                color_text = raw_color.lstrip("#").upper()
                if not re.fullmatch(r"[0-9A-F]{6}", color_text):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 color 必须是 6 位十六进制颜色",
                        operation=op_index,
                    )
                rgb = RGBColor(
                    int(color_text[0:2], 16), int(color_text[2:4], 16), int(color_text[4:6], 16)
                )
                point = series.points[raw_point_index]
                point.format.fill.solid()
                point.format.fill.fore_color.rgb = rgb
        elif op == "set_chart_value_axis":
            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            shape, err = pptx_chart_shape_at(slide, raw_op.get("shape"), op_index)
            if err:
                return err
            chart = shape.chart
            try:
                axis = chart.value_axis
            except Exception:  # noqa: BLE001 - 饼图没有数值轴
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 饼图没有数值轴刻度",
                    operation=op_index,
                )
            allowed_keys = {"op", "slide", "shape", "min", "max", "major_unit", "gridlines"}
            unknown_keys = set(raw_op) - allowed_keys
            if unknown_keys:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 含未知字段: {sorted(unknown_keys)}",
                    operation=op_index,
                )
            if not any(key in raw_op for key in ("min", "max", "major_unit", "gridlines")):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 至少提供 min、max、major_unit、gridlines 之一",
                    operation=op_index,
                )
            new_min = getattr(axis, "minimum_scale", None)
            new_max = getattr(axis, "maximum_scale", None)
            new_unit = getattr(axis, "major_unit", None)
            if "min" in raw_op:
                new_min, err = _parse_chart_axis_number(raw_op.get("min"), "min", op_index, tool)
                if err:
                    return err
            if "max" in raw_op:
                new_max, err = _parse_chart_axis_number(raw_op.get("max"), "max", op_index, tool)
                if err:
                    return err
            if "major_unit" in raw_op:
                new_unit, err = _parse_chart_axis_number(
                    raw_op.get("major_unit"), "major_unit", op_index, tool
                )
                if err:
                    return err
                if new_unit is not None and new_unit <= 0:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 major_unit 必须大于 0",
                        operation=op_index,
                    )
            if "gridlines" in raw_op and not isinstance(raw_op.get("gridlines"), bool):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 gridlines 必须是布尔值",
                    operation=op_index,
                )
            current_min = (
                float(new_min)
                if isinstance(new_min, (int, float)) and not isinstance(new_min, bool)
                else None
            )
            current_max = (
                float(new_max)
                if isinstance(new_max, (int, float)) and not isinstance(new_max, bool)
                else None
            )
            if current_min is not None and current_max is not None and current_min >= current_max:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的数值轴 min 必须小于 max",
                    operation=op_index,
                )
            if "min" in raw_op:
                axis.minimum_scale = new_min
            if "max" in raw_op:
                axis.maximum_scale = new_max
            if "major_unit" in raw_op:
                axis.major_unit = new_unit
            if "gridlines" in raw_op:
                axis.has_major_gridlines = bool(raw_op.get("gridlines"))
        elif op == "set_chart_number_format":
            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            shape, err = pptx_chart_shape_at(slide, raw_op.get("shape"), op_index)
            if err:
                return err
            chart = shape.chart
            allowed_keys = {
                "op",
                "slide",
                "shape",
                "axis_format",
                "data_labels_format",
            }
            unknown_keys = set(raw_op) - allowed_keys
            if unknown_keys:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 含未知字段: {sorted(unknown_keys)}",
                    operation=op_index,
                )
            if not any(key in raw_op for key in ("axis_format", "data_labels_format")):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 至少提供 axis_format、data_labels_format 之一",
                    operation=op_index,
                )
            axis = None
            labels = None
            axis_format: str | None = None
            labels_format: str | None = None
            if "axis_format" in raw_op:
                try:
                    axis = chart.value_axis
                except Exception:  # noqa: BLE001 - 饼图没有数值轴
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 饼图没有数值轴格式",
                        operation=op_index,
                    )
                axis_format, err = _parse_chart_number_format(
                    raw_op.get("axis_format"), "axis_format", op_index, tool
                )
                if err:
                    return err
            if "data_labels_format" in raw_op:
                if not len(chart.plots) or not chart.plots[0].has_data_labels:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 尚未启用数据标签，请先用 set_chart_data_labels 启用",
                        operation=op_index,
                    )
                labels = chart.plots[0].data_labels
                labels_format, err = _parse_chart_number_format(
                    raw_op.get("data_labels_format"), "data_labels_format", op_index, tool
                )
                if err:
                    return err
            if "axis_format" in raw_op and axis is not None:
                tick_labels = axis.tick_labels
                if axis_format is None:
                    tick_labels.number_format = "General"
                    tick_labels.number_format_is_linked = True
                else:
                    tick_labels.number_format = axis_format
                    tick_labels.number_format_is_linked = False
            if "data_labels_format" in raw_op and labels is not None:
                if labels_format is None:
                    labels.number_format = "General"
                    labels.number_format_is_linked = True
                else:
                    labels.number_format = labels_format
                    labels.number_format_is_linked = False
        elif op == "add_chart":
            from pptx.chart.data import CategoryChartData
            from pptx.enum.chart import XL_CHART_TYPE
            from pptx.util import Inches

            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            chart_type = _as_text(raw_op.get("chart_type")).strip().lower()
            chart_type_map = {
                "column": XL_CHART_TYPE.COLUMN_CLUSTERED,
                "bar": XL_CHART_TYPE.BAR_CLUSTERED,
                "line": XL_CHART_TYPE.LINE_MARKERS,
                "pie": XL_CHART_TYPE.PIE,
                "area": XL_CHART_TYPE.AREA,
                "radar": XL_CHART_TYPE.RADAR_MARKERS,
                "doughnut": XL_CHART_TYPE.DOUGHNUT,
                "column_stacked": XL_CHART_TYPE.COLUMN_STACKED,
                "column_percent": XL_CHART_TYPE.COLUMN_STACKED_100,
                "bar_stacked": XL_CHART_TYPE.BAR_STACKED,
                "bar_percent": XL_CHART_TYPE.BAR_STACKED_100,
                "line_stacked": XL_CHART_TYPE.LINE_MARKERS_STACKED,
                "line_percent": XL_CHART_TYPE.LINE_MARKERS_STACKED_100,
                "area_stacked": XL_CHART_TYPE.AREA_STACKED,
                "area_percent": XL_CHART_TYPE.AREA_STACKED_100,
            }
            if chart_type not in chart_type_map:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 chart_type 仅支持 column/bar/line/pie/area/radar/doughnut 及 stacked/percent 变体",
                    operation=op_index,
                )
            categories, chart_series, chart_err = pptx_chart_data_input(
                raw_op, op_index, pie_only_single=(chart_type in {"pie", "doughnut"})
            )
            if chart_err:
                return chart_err
            title = _as_text(raw_op.get("title") or "").strip()
            if len(title) > 200:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的图表标题不能超过 200 字",
                    operation=op_index,
                )
            legend = raw_op.get("legend", True)
            if not isinstance(legend, bool):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 legend 必须是布尔值",
                    operation=op_index,
                )
            slide_w_in = prs.slide_width / 914400
            slide_h_in = prs.slide_height / 914400
            left_in, err = pptx_inches(raw_op.get("left"), "left", 0.6, op_index)
            if err:
                return err
            top_in, err = pptx_inches(raw_op.get("top"), "top", 1.5, op_index)
            if err:
                return err
            width_in, err = pptx_inches(raw_op.get("width"), "width", slide_w_in - 1.2, op_index)
            if err:
                return err
            default_height = max(1.0, min(4.5, slide_h_in - (top_in or 0) - 0.4))
            height_in, err = pptx_inches(raw_op.get("height"), "height", default_height, op_index)
            if err:
                return err
            if left_in is None or top_in is None or width_in is None or height_in is None:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的图表位置尺寸无效", operation=op_index
                )
            if left_in < 0 or top_in < 0 or width_in <= 0 or height_in <= 0:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的图表位置不能为负且宽高必须大于 0",
                    operation=op_index,
                )
            if left_in + width_in > slide_w_in + 0.02 or top_in + height_in > slide_h_in + 0.02:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的图表超出页面范围", operation=op_index
                )
            chart_data = CategoryChartData()
            chart_data.categories = categories
            for series_name, values in chart_series:
                chart_data.add_series(series_name, values)
            graphic_frame = slide.shapes.add_chart(
                chart_type_map[chart_type],
                Inches(left_in),
                Inches(top_in),
                Inches(width_in),
                Inches(height_in),
                chart_data,
            )
            chart = graphic_frame.chart
            chart.has_title = bool(title)
            if title:
                chart.chart_title.text_frame.text = title
            chart.has_legend = legend
        elif op == "add_table":
            from pptx.dml.color import RGBColor
            from pptx.util import Inches, Pt

            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            raw_headers = raw_op.get("headers")
            raw_rows = raw_op.get("rows")
            headers_input = [] if raw_headers is None else raw_headers
            rows_input = [] if raw_rows is None else raw_rows
            if not isinstance(headers_input, (list, tuple)) or not isinstance(rows_input, (list, tuple)):
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 headers 与 rows 必须是数组",
                    operation=op_index,
                )

            def table_cell_text(value: Any) -> str | None:
                if isinstance(value, (dict, list, tuple, set)):
                    return None
                return _as_text(value)

            headers: list[str] = []
            for value in headers_input:
                text = table_cell_text(value)
                if text is None:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的表格单元格只能是标量", operation=op_index
                    )
                headers.append(text)
            rows: list[list[str]] = []
            for row_value in rows_input:
                if not isinstance(row_value, (list, tuple)):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 rows 每行必须是数组", operation=op_index
                    )
                converted: list[str] = []
                for value in row_value:
                    text = table_cell_text(value)
                    if text is None:
                        return _error(
                            tool, "INVALID_INPUT", f"operations[{op_index}] 的表格单元格只能是标量", operation=op_index
                        )
                    converted.append(text)
                rows.append(converted)
            if not headers and not rows:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 add_table 至少提供 headers 或 rows", operation=op_index
                )
            cols = max([len(headers)] + [len(row) for row in rows] + [1])
            has_header = bool(headers)
            n_rows = len(rows) + (1 if has_header else 0)
            if cols > 12 or n_rows > 30:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 表格最多 30 行、12 列",
                    operation=op_index,
                )
            headers = headers + [""] * (cols - len(headers))
            rows = [row + [""] * (cols - len(row)) for row in rows]
            slide_w_in = prs.slide_width / 914400
            slide_h_in = prs.slide_height / 914400
            left_in, err = pptx_inches(raw_op.get("left"), "left", 0.6, op_index)
            if err:
                return err
            top_in, err = pptx_inches(raw_op.get("top"), "top", 1.6, op_index)
            if err:
                return err
            width_in, err = pptx_inches(raw_op.get("width"), "width", slide_w_in - 1.2, op_index)
            if err:
                return err
            default_height = min(0.42 * n_rows, slide_h_in - (top_in or 0) - 0.3)
            height_in, err = pptx_inches(raw_op.get("height"), "height", default_height, op_index)
            if err:
                return err
            if left_in is None or top_in is None or width_in is None or height_in is None:
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的表格位置尺寸无效", operation=op_index)
            if left_in < 0 or top_in < 0 or width_in <= 0 or height_in <= 0:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的表格位置不能为负且宽高必须大于 0",
                    operation=op_index,
                )
            if left_in + width_in > slide_w_in + 0.02 or top_in + height_in > slide_h_in + 0.02:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的表格超出页面范围", operation=op_index
                )
            table_shape = slide.shapes.add_table(
                n_rows, cols, Inches(left_in), Inches(top_in), Inches(width_in), Inches(height_in)
            )
            table = table_shape.table
            for c_idx, value in enumerate(headers):
                table.cell(0, c_idx).text = value
            for r_idx, row in enumerate(rows, start=1 if has_header else 0):
                for c_idx, value in enumerate(row):
                    table.cell(r_idx, c_idx).text = value
            if has_header:
                for c_idx in range(cols):
                    cell = table.cell(0, c_idx)
                    cell.fill.solid()
                    cell.fill.fore_color.rgb = RGBColor(0x1F, 0x29, 0x37)
                    for paragraph in cell.text_frame.paragraphs:
                        for run in paragraph.runs:
                            _set_ppt_run_font(run)
                            run.font.bold = True
                            run.font.size = Pt(12)
                            run.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
            body_start = 1 if has_header else 0
            for r_idx in range(body_start, n_rows):
                for c_idx in range(cols):
                    cell = table.cell(r_idx, c_idx)
                    for paragraph in cell.text_frame.paragraphs:
                        for run in paragraph.runs:
                            _set_ppt_run_font(run)
                            run.font.size = Pt(11)
                            run.font.color.rgb = RGBColor(0x1F, 0x29, 0x37)
        elif op == "add_image":
            from PIL import Image
            from pptx.util import Inches

            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            raw_image = _as_text(raw_op.get("image_path") or raw_op.get("path")).strip()
            if not raw_image:
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 缺少 image_path", operation=op_index)
            image_abs, err = _resolve_read_path(
                {"path": raw_image, "__tool_name": tool},
                "path",
                frozenset({".png", ".jpg", ".jpeg"}),
                tool,
            )
            if err:
                return err
            try:
                with Image.open(str(image_abs)) as img:
                    pixel_w, pixel_h = img.size
            except Exception as exc:  # noqa: BLE001
                return _error(tool, "READ_FAILED", f"图片无法读取: {exc}", operation=op_index)
            if pixel_w <= 0 or pixel_h <= 0:
                return _error(tool, "READ_FAILED", "图片尺寸无效", operation=op_index)
            slide_w_in = prs.slide_width / 914400
            slide_h_in = prs.slide_height / 914400
            raw_width = raw_op.get("width")
            raw_height = raw_op.get("height")
            width_in: float | None = None
            height_in: float | None = None
            if raw_width is not None:
                width_in, err = pptx_inches(raw_width, "width", 0.0, op_index)
                if err:
                    return err
                if width_in is not None and width_in <= 0:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 width 必须大于 0", operation=op_index
                    )
            if raw_height is not None:
                height_in, err = pptx_inches(raw_height, "height", 0.0, op_index)
                if err:
                    return err
                if height_in is not None and height_in <= 0:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 height 必须大于 0", operation=op_index
                    )
            if width_in is None and height_in is None:
                max_w = max(slide_w_in - 1.6, 0.2)
                max_h = max(slide_h_in - 1.6, 0.2)
                scale = min(max_w / pixel_w, max_h / pixel_h)
                width_in = pixel_w * scale
                height_in = pixel_h * scale
            elif width_in is not None and height_in is None:
                height_in = width_in * pixel_h / pixel_w
            elif height_in is not None and width_in is None:
                width_in = height_in * pixel_w / pixel_h
            if width_in is None or height_in is None:
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的图片尺寸无效", operation=op_index)
            left_in, err = pptx_inches(raw_op.get("left"), "left", (slide_w_in - width_in) / 2, op_index)
            if err:
                return err
            top_in, err = pptx_inches(raw_op.get("top"), "top", (slide_h_in - height_in) / 2, op_index)
            if err:
                return err
            if left_in is None or top_in is None:
                return _error(tool, "INVALID_INPUT", f"operations[{op_index}] 的图片位置无效", operation=op_index)
            if left_in < 0 or top_in < 0:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的图片位置不能为负", operation=op_index
                )
            if left_in + width_in > slide_w_in + 0.02 or top_in + height_in > slide_h_in + 0.02:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的图片超出页面范围", operation=op_index
                )
            picture = slide.shapes.add_picture(
                str(image_abs), Inches(left_in), Inches(top_in), width=Inches(width_in), height=Inches(height_in)
            )
            alt_text = _as_text(raw_op.get("alt")).strip()
            if alt_text:
                picture._element.nvPicPr.cNvPr.set("descr", alt_text[:500])
        elif op == "merge_table_cells":
            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            shape, err = shape_at(slide, raw_op.get("shape"), op_index)
            if err:
                return err
            if not getattr(shape, "has_table", False):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 目标不是表格", operation=op_index
                )
            table = shape.table
            parsed: dict[str, int] = {}
            for key in ("row", "col", "row_span", "col_span"):
                default = 1 if key in {"row_span", "col_span"} else None
                raw_value = raw_op.get(key, default)
                if raw_value is None or isinstance(raw_value, bool):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是整数", operation=op_index
                    )
                try:
                    parsed[key] = int(raw_value)
                except (TypeError, ValueError):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 {key} 必须是整数", operation=op_index
                    )
            row = parsed["row"]
            col = parsed["col"]
            row_span = parsed["row_span"]
            col_span = parsed["col_span"]
            if row_span < 1 or col_span < 1 or row_span > 100 or col_span > 100:
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"operations[{op_index}] 的 row_span/col_span 需在 1-100 之间",
                    operation=op_index,
                )
            if row_span == 1 and col_span == 1:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 至少合并两格（row_span 或 col_span 大于 1）", operation=op_index
                )
            row_count = len(table.rows)
            col_count = len(table.columns)
            if row < 0 or col < 0 or row >= row_count or col >= col_count:
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"起始单元格 ({row}, {col}) 超出表格 {row_count}×{col_count} 范围",
                    operation=op_index,
                )
            end_row = row + row_span - 1
            end_col = col + col_span - 1
            if end_row >= row_count or end_col >= col_count:
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"合并范围 ({row},{col})-({end_row},{end_col}) 超出表格 {row_count}×{col_count} 范围",
                    operation=op_index,
                )
            for check_row in range(row, end_row + 1):
                for check_col in range(col, end_col + 1):
                    target_cell = table.cell(check_row, check_col)
                    if target_cell.is_spanned or target_cell.is_merge_origin:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"合并范围包含已合并单元格 ({check_row}, {check_col})",
                            operation=op_index,
                        )
            table.cell(row, col).merge(table.cell(end_row, end_col))
        elif op == "split_table_cells":
            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            shape, err = shape_at(slide, raw_op.get("shape"), op_index)
            if err:
                return err
            if not getattr(shape, "has_table", False):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 目标不是表格", operation=op_index
                )
            allowed_keys = {"op", "slide", "shape", "row", "col"}
            unknown_keys = set(raw_op) - allowed_keys
            if unknown_keys:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 含未知字段: {sorted(unknown_keys)}",
                    operation=op_index,
                )
            raw_row = raw_op.get("row")
            raw_col = raw_op.get("col")
            if (
                isinstance(raw_row, bool)
                or isinstance(raw_col, bool)
                or not isinstance(raw_row, int)
                or not isinstance(raw_col, int)
            ):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 row/col 必须是整数", operation=op_index
                )
            table = shape.table
            row_count = len(table.rows)
            col_count = len(table.columns)
            if raw_row < 0 or raw_row >= row_count or raw_col < 0 or raw_col >= col_count:
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"单元格 ({raw_row}, {raw_col}) 超出表格 {row_count}×{col_count} 范围",
                    operation=op_index,
                )
            anchor_row: int | None = None
            anchor_col: int | None = None
            for scan_row in range(row_count):
                for scan_col in range(col_count):
                    candidate = table.cell(scan_row, scan_col)
                    if not candidate.is_merge_origin:
                        continue
                    span_h = int(candidate.span_height or 1)
                    span_w = int(candidate.span_width or 1)
                    if (
                        scan_row <= raw_row < scan_row + span_h
                        and scan_col <= raw_col < scan_col + span_w
                    ):
                        anchor_row = scan_row
                        anchor_col = scan_col
                        break
                if anchor_row is not None:
                    break
            if anchor_row is None or anchor_col is None:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 单元格 ({raw_row}, {raw_col}) 不是合并单元格",
                    operation=op_index,
                )
            origin_cell = table.cell(anchor_row, anchor_col)
            span_height = int(origin_cell.span_height or 1)
            span_width = int(origin_cell.span_width or 1)
            for split_row in range(anchor_row, anchor_row + span_height):
                for split_col in range(anchor_col, anchor_col + span_width):
                    cell_tc = table.cell(split_row, split_col)._tc
                    for attr_name in ("rowSpan", "gridSpan", "hMerge", "vMerge"):
                        cell_tc.attrib.pop(attr_name, None)
        elif op == "set_slide_transition":
            from lxml import etree
            from pptx.oxml.ns import qn

            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            effect = _as_text(raw_op.get("effect")).strip().lower()
            if effect not in {"none", "fade", "push", "wipe", "cover"}:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 effect 仅支持 none/fade/push/wipe/cover",
                    operation=op_index,
                )
            speed = _as_text(raw_op.get("speed") or "med").strip().lower()
            if speed not in {"slow", "med", "fast"}:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 speed 仅支持 slow/med/fast",
                    operation=op_index,
                )
            direction = _as_text(raw_op.get("direction") or "left").strip().lower()
            direction_map = {"left": "l", "right": "r", "up": "u", "down": "d"}
            if direction not in direction_map:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 direction 仅支持 left/right/up/down",
                    operation=op_index,
                )
            slide_element = slide._element
            for existing in list(slide_element.findall(qn("p:transition"))):
                slide_element.remove(existing)
            if effect != "none":
                transition = etree.Element(qn("p:transition"))
                transition.set("spd", speed)
                effect_element = etree.SubElement(transition, qn(f"p:{effect}"))
                if effect in {"push", "wipe", "cover"}:
                    effect_element.set("dir", direction_map[direction])
                color_map_override = slide_element.find(qn("p:clrMapOvr"))
                if color_map_override is not None:
                    color_map_override.addnext(transition)
                else:
                    common_slide_data = slide_element.find(qn("p:cSld"))
                    if common_slide_data is not None:
                        common_slide_data.addnext(transition)
                    else:
                        slide_element.insert(0, transition)
        elif op == "set_slide_hidden":
            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            hidden = raw_op.get("hidden", True)
            if not isinstance(hidden, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 hidden 必须是布尔值", operation=op_index
                )
            if hidden:
                slide._element.set("show", "0")
            else:
                slide._element.attrib.pop("show", None)
        elif op == "set_shape_rotation":
            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            shape, err = shape_at(slide, raw_op.get("shape"), op_index)
            if err:
                return err
            raw_rotation = raw_op.get("rotation")
            if raw_rotation is None or isinstance(raw_rotation, bool):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 rotation 必须是数字", operation=op_index
                )
            try:
                rotation = float(raw_rotation)
            except (TypeError, ValueError, OverflowError):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 rotation 必须是数字", operation=op_index
                )
            if rotation != rotation or rotation in (float("inf"), float("-inf")):
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 rotation 必须是有效数字", operation=op_index
                )
            if rotation < -360 or rotation > 360:
                return _error(
                    tool,
                    "INDEX_OUT_OF_RANGE",
                    f"operations[{op_index}] 的 rotation 需在 -360-360 之间（度）",
                    operation=op_index,
                )
            shape.rotation = rotation % 360
        elif op == "set_shape_order":
            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            shape, err = shape_at(slide, raw_op.get("shape"), op_index)
            if err:
                return err
            position = _as_text(raw_op.get("position")).strip().lower()
            if position not in {"front", "back", "forward", "backward"}:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 的 position 仅支持 front/back/forward/backward",
                    operation=op_index,
                )
            shapes = list(slide.shapes)
            shape_index = next(i for i, item in enumerate(shapes) if item._element is shape._element)
            element = shape._element
            if position == "front" and shape_index < len(shapes) - 1:
                element.getparent().remove(element)
                shapes[-1]._element.addnext(element)
            elif position == "back" and shape_index > 0:
                element.getparent().remove(element)
                shapes[0]._element.addprevious(element)
            elif position == "forward" and shape_index < len(shapes) - 1:
                element.getparent().remove(element)
                shapes[shape_index + 1]._element.addnext(element)
            elif position == "backward" and shape_index > 0:
                element.getparent().remove(element)
                shapes[shape_index - 1]._element.addprevious(element)
        elif op == "set_shape_hyperlink":
            from urllib.parse import urlparse

            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            shape, err = shape_at(slide, raw_op.get("shape"), op_index)
            if err:
                return err
            if "url" not in raw_op or raw_op.get("url") is None:
                url = ""
            else:
                if not isinstance(raw_op.get("url"), str):
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 url 必须是文本", operation=op_index
                    )
                url = raw_op["url"].strip()
            if len(url) > 2000:
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 的 url 不能超过 2000 字", operation=op_index
                )
            if url:
                parsed = urlparse(url)
                scheme = parsed.scheme.lower()
                if scheme not in {"http", "https", "mailto"}:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 url 仅支持 http/https/mailto 链接",
                        operation=op_index,
                    )
                if scheme in {"http", "https"} and not parsed.netloc:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 url 缺少域名", operation=op_index
                    )
                if scheme == "mailto" and "@" not in parsed.path:
                    return _error(
                        tool, "INVALID_INPUT", f"operations[{op_index}] 的 mailto 链接缺少邮箱地址", operation=op_index
                    )
            try:
                shape.click_action.hyperlink.address = url
            except Exception as exc:  # noqa: BLE001
                return _error(
                    tool, "INVALID_INPUT", f"operations[{op_index}] 该形状不支持设置超链接: {exc}", operation=op_index
                )
        elif op in {"align_shapes", "distribute_shapes"}:
            slide, err = slide_at(raw_op.get("slide"), op_index)
            if err:
                return err
            slide_shapes = list(slide.shapes)
            raw_shapes = raw_op.get("shapes")
            selected_indices: list[int] = []
            if raw_shapes is None:
                selected_indices = list(range(len(slide_shapes)))
            else:
                if not isinstance(raw_shapes, list):
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 shapes 必须是形状序号数组",
                        operation=op_index,
                    )
                for raw_shape_index in raw_shapes:
                    if isinstance(raw_shape_index, bool) or not isinstance(raw_shape_index, int):
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 shapes 数组元素必须是整数",
                            operation=op_index,
                        )
                    if raw_shape_index in selected_indices:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 的 shapes 不能包含重复序号",
                            operation=op_index,
                        )
                    if raw_shape_index < 0 or raw_shape_index >= len(slide_shapes):
                        return _error(
                            tool,
                            "INDEX_OUT_OF_RANGE",
                            f"operations[{op_index}] 的形状索引 {raw_shape_index} 超出范围（当前页共 {len(slide_shapes)} 个形状）",
                            operation=op_index,
                        )
                    selected_indices.append(raw_shape_index)
            minimum_shapes = 2 if op == "align_shapes" else 3
            if len(selected_indices) < minimum_shapes:
                return _error(
                    tool,
                    "INVALID_INPUT",
                    f"operations[{op_index}] 至少需要选择 {minimum_shapes} 个形状",
                    operation=op_index,
                )
            selected_shapes = [(idx, slide_shapes[idx]) for idx in selected_indices]
            if op == "align_shapes":
                allowed_keys = {"op", "slide", "shapes", "align", "relative_to"}
                unknown_keys = set(raw_op) - allowed_keys
                if unknown_keys:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 含未知字段: {sorted(unknown_keys)}",
                        operation=op_index,
                    )
                align_mode = _as_text(raw_op.get("align")).strip().lower()
                if align_mode not in {"left", "center", "right", "top", "middle", "bottom"}:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 align 仅支持 left/center/right/top/middle/bottom",
                        operation=op_index,
                    )
                relative_to = _as_text(raw_op.get("relative_to") or "shapes").strip().lower()
                if relative_to not in {"shapes", "slide"}:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 relative_to 仅支持 shapes/slide",
                        operation=op_index,
                    )
                if relative_to == "slide":
                    bound_left = 0
                    bound_top = 0
                    bound_right = int(prs.slide_width)
                    bound_bottom = int(prs.slide_height)
                else:
                    bound_left = min(int(shape.left) for _, shape in selected_shapes)
                    bound_top = min(int(shape.top) for _, shape in selected_shapes)
                    bound_right = max(int(shape.left) + int(shape.width) for _, shape in selected_shapes)
                    bound_bottom = max(int(shape.top) + int(shape.height) for _, shape in selected_shapes)
                for _, shape in selected_shapes:
                    if align_mode == "left":
                        shape.left = bound_left
                    elif align_mode == "center":
                        shape.left = int(round((bound_left + bound_right) / 2 - int(shape.width) / 2))
                    elif align_mode == "right":
                        shape.left = int(bound_right - int(shape.width))
                    elif align_mode == "top":
                        shape.top = bound_top
                    elif align_mode == "middle":
                        shape.top = int(round((bound_top + bound_bottom) / 2 - int(shape.height) / 2))
                    elif align_mode == "bottom":
                        shape.top = int(bound_bottom - int(shape.height))
            else:
                allowed_keys = {"op", "slide", "shapes", "direction"}
                unknown_keys = set(raw_op) - allowed_keys
                if unknown_keys:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 含未知字段: {sorted(unknown_keys)}",
                        operation=op_index,
                    )
                direction = _as_text(raw_op.get("direction") or "horizontal").strip().lower()
                if direction not in {"horizontal", "vertical"}:
                    return _error(
                        tool,
                        "INVALID_INPUT",
                        f"operations[{op_index}] 的 direction 仅支持 horizontal/vertical",
                        operation=op_index,
                    )
                if direction == "horizontal":
                    ordered = sorted(selected_shapes, key=lambda item: (int(item[1].left), item[0]))
                    first_shape = ordered[0][1]
                    last_shape = ordered[-1][1]
                    span = (int(last_shape.left) + int(last_shape.width)) - int(first_shape.left)
                    total_size = sum(int(shape.width) for _, shape in ordered)
                    if total_size > span:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 所选形状总宽度超过分布范围，无法等距分布",
                            operation=op_index,
                        )
                    gap = (span - total_size) / (len(ordered) - 1)
                    cursor = float(first_shape.left) + float(first_shape.width) + gap
                    for _, shape in ordered[1:-1]:
                        shape.left = int(round(cursor))
                        cursor += float(shape.width) + gap
                else:
                    ordered = sorted(selected_shapes, key=lambda item: (int(item[1].top), item[0]))
                    first_shape = ordered[0][1]
                    last_shape = ordered[-1][1]
                    span = (int(last_shape.top) + int(last_shape.height)) - int(first_shape.top)
                    total_size = sum(int(shape.height) for _, shape in ordered)
                    if total_size > span:
                        return _error(
                            tool,
                            "INVALID_INPUT",
                            f"operations[{op_index}] 所选形状总高度超过分布范围，无法等距分布",
                            operation=op_index,
                        )
                    gap = (span - total_size) / (len(ordered) - 1)
                    cursor = float(first_shape.top) + float(first_shape.height) + gap
                    for _, shape in ordered[1:-1]:
                        shape.top = int(round(cursor))
                        cursor += float(shape.height) + gap
        else:
            return _error(tool, "INVALID_INPUT", f"不支持的 PPT 编辑操作: {op or '(空)'}", operation=op_index)
        applied += 1

    def save(tmp: str) -> None:
        prs.save(tmp)

    try:
        _atomic_save(path, save)
    except Exception as exc:  # noqa: BLE001
        return _error(tool, "WRITE_FAILED", f"PPT 保存失败: {exc}")
    return _ok(
        tool,
        file=str(path),
        applied=applied,
        slide_count=len(prs.slides),
        bytes=path.stat().st_size,
    )


async def _ppt_edit(arguments: dict[str, Any]) -> dict[str, Any]:
    path, err = _resolve_existing_edit_path(arguments, "path", _PPT_EXTS, PPT_EDIT_TOOL)
    if err:
        return err
    return await asyncio.to_thread(_ppt_edit_sync, path, arguments)


async def _excel_read(arguments: dict[str, Any]) -> dict[str, Any]:
    path, err = _resolve_read_path(arguments, "path", _EXCEL_EXTS, EXCEL_READ_TOOL)
    if err:
        return err
    return await asyncio.to_thread(_excel_read_sync, path, arguments)


async def _excel_aggregate(arguments: dict[str, Any]) -> dict[str, Any]:
    path, err = _resolve_read_path(arguments, "path", _EXCEL_EXTS, EXCEL_AGGREGATE_TOOL)
    if err:
        return err
    return await asyncio.to_thread(_excel_aggregate_sync, path, arguments)


async def _excel_report(arguments: dict[str, Any]) -> dict[str, Any]:
    source, err = _resolve_read_path(arguments, "source_path", _EXCEL_EXTS, EXCEL_REPORT_TOOL)
    if err:
        return err
    out, err = _resolve_write_path(arguments, "output_path", _EXCEL_EXTS, EXCEL_REPORT_TOOL)
    if err:
        return err
    return await asyncio.to_thread(_excel_report_sync, source, out, arguments)


async def _excel_filter_write(arguments: dict[str, Any]) -> dict[str, Any]:
    source, err = _resolve_read_path(arguments, "source_path", _EXCEL_EXTS, EXCEL_FILTER_TOOL)
    if err:
        return err
    out, err = _resolve_write_path(arguments, "output_path", _EXCEL_EXTS, EXCEL_FILTER_TOOL)
    if err:
        return err
    return await asyncio.to_thread(_excel_filter_write_sync, source, out, arguments)


async def _excel_edit(arguments: dict[str, Any]) -> dict[str, Any]:
    path, err = _resolve_existing_edit_path(arguments, "path", _EXCEL_EDIT_EXTS, EXCEL_EDIT_TOOL)
    if err:
        return err
    return await asyncio.to_thread(_excel_edit_sync, path, arguments)


async def _excel_write(arguments: dict[str, Any]) -> dict[str, Any]:
    write_args = dict(arguments)
    if _as_text(arguments.get("mode") or "create").strip().lower() == "update":
        # update 本来就是改已有文件，不把“已存在”当成覆盖事故；
        # 是否替换工作表仍由 sheets[].replace 控制。
        write_args["overwrite"] = True
    path, err = _resolve_write_path(write_args, "path", _EXCEL_EXTS, EXCEL_WRITE_TOOL)
    if err:
        return err
    return await asyncio.to_thread(_excel_write_sync, path, arguments)


async def _word_create(arguments: dict[str, Any]) -> dict[str, Any]:
    path, err = _resolve_write_path(arguments, "path", _WORD_EXTS, WORD_CREATE_TOOL)
    if err:
        return err
    return await asyncio.to_thread(_word_create_sync, path, arguments)


async def _ppt_create(arguments: dict[str, Any]) -> dict[str, Any]:
    path, err = _resolve_write_path(arguments, "path", _PPT_EXTS, PPT_CREATE_TOOL)
    if err:
        return err
    return await asyncio.to_thread(_ppt_create_sync, path, arguments)


async def _chart_create(arguments: dict[str, Any]) -> dict[str, Any]:
    path, err = _resolve_write_path(arguments, "path", _CHART_EXTS, CHART_CREATE_TOOL)
    if err:
        return err
    return await asyncio.to_thread(_chart_create_sync, path, arguments)


async def _pdf_read(arguments: dict[str, Any]) -> dict[str, Any]:
    path, err = _resolve_read_path(arguments, "path", _PDF_EXTS, PDF_READ_TOOL)
    if err:
        return err
    return await asyncio.to_thread(_pdf_read_sync, path, arguments)


def _excel_read_tool() -> MCPTool:
    return MCPTool(
        name=EXCEL_READ_TOOL,
        description=(
            "读取本地 Excel(.xlsx/.xlsm)或 CSV。返回每张工作表的 headers、values、公式清单和截断标记，xlsx 还会返回每表 charts 元数据（含数值轴刻度 value_axis、次坐标轴 secondary_axis（enabled/series/title/min/max/major_unit/gridlines）、数值轴数字格式 axis_number_format、数据标签数字格式 data_labels_number_format、系列 color、单点配色 point_colors 与 secondary_axis 标记），以及 pivot_tables 数据透视表列表（name、location、source_sheet、source_range、row_fields、column_fields、value_fields）。"
            "默认第一条为表头；读大表先传 max_rows/max_cols。只读，不需要审批。"
        ),
        input_schema={
            "type": "object",
            "properties": {
                "path": {"type": "string", "description": "工作簿绝对路径或工作区内相对路径"},
                "sheet": {"type": "string", "description": "工作表名或从 1 开始的序号；不传读全部"},
                "range": {"type": "string", "description": "可选 A1:C10；传了 range 时 sheet 也需匹配"},
                "header": {"type": "boolean", "description": "是否把第一行当表头，默认 true"},
                "include_formulas": {"type": "boolean", "description": "是否返回公式与缓存值，默认 true"},
                "max_rows": {"type": "integer", "description": "最多读取行数，默认 5000"},
                "max_cols": {"type": "integer", "description": "最多读取列数，默认 100"},
                "encoding": {"type": "string", "description": "CSV 编码，默认 utf-8-sig，可传 gbk"},
            },
            "required": ["path"],
            "additionalProperties": False,
        },
    )


def _excel_aggregate_tool() -> MCPTool:
    return MCPTool(
        name=EXCEL_AGGREGATE_TOOL,
        description=(
            "对 Excel/CSV 做分组统计，只返回结果行，不把原始大表塞进上下文。"
            "支持 filters 精确筛选、group_by 分组、sum/count/count_distinct/avg/min/max 聚合、排序和 limit。"
            "传 detail=true 可同时拿筛选后的明细行（缺勤清单/差异清单），只读，不需要审批。"
        ),
        input_schema={
            "type": "object",
            "properties": {
                "path": {"type": "string", "description": "工作簿绝对路径或工作区内相对路径"},
                "sheet": {"type": "string", "description": "工作表名或从 1 开始的序号；不传用第一张"},
                "filters": {
                    "type": "object",
                    "description": "精确筛选，键为列名，值为单值或数组；如 {'状态':'absent'}",
                    "additionalProperties": True,
                },
                "group_by": {
                    "type": "array",
                    "items": {"type": "string"},
                    "description": "分组列名数组；不传则全表汇总成一行",
                },
                "aggregations": {
                    "type": "array",
                    "description": "聚合数组；不传默认统计行数",
                    "items": {
                        "type": "object",
                        "properties": {
                            "column": {"type": "string", "description": "参与聚合的列名"},
                            "op": {
                                "type": "string",
                                "enum": ["sum", "count", "count_distinct", "avg", "min", "max"],
                            },
                            "as": {"type": "string", "description": "结果列名"},
                        },
                        "required": ["op"],
                        "additionalProperties": False,
                    },
                },
                "sort_by": {"type": "string", "description": "按哪个结果列排序"},
                "sort_desc": {"type": "boolean", "description": "是否降序，默认升序"},
                "limit": {"type": "integer", "description": "最多返回多少组，默认 200，上限 5000"},
                "detail": {
                    "type": "boolean",
                    "description": "是否同时返回筛选后的明细行；做缺勤清单/差异清单时用，默认 false",
                },
                "detail_limit": {
                    "type": "integer",
                    "description": "明细最多返回多少行，默认 5000，上限 10000",
                },
            },
            "required": ["path"],
            "additionalProperties": False,
        },
    )


def _excel_report_tool() -> MCPTool:
    return MCPTool(
        name=EXCEL_REPORT_TOOL,
        description=(
            "从一张明细表一次性生成多页 Excel 报表：总览、明细、按任意列分组汇总、过滤清单，汇总行自带 SUM/AVERAGE 公式。"
            "适合把 139 条缴费流水做成对账工作簿、把 2458 条出勤做成月报；只写 output_path，不修改源表。"
        ),
        input_schema={
            "type": "object",
            "properties": {
                "source_path": {"type": "string", "description": "源工作簿绝对路径或工作区内相对路径"},
                "source_sheet": {"type": "string", "description": "源工作表名或序号；不传用第一张"},
                "output_path": {"type": "string", "description": "生成的报表工作簿路径"},
                "overwrite": {"type": "boolean", "description": "覆盖已有输出文件时必须显式 true"},
                "detail": {
                    "type": "object",
                    "description": "明细页设置；不传则输出全部行",
                    "properties": {
                        "sheet_name": {"type": "string", "description": "明细页名，默认 明细"},
                        "filters": {"type": "object", "description": "只保留匹配行，键为列名"},
                        "columns": {"type": "array", "items": {"type": "string"}, "description": "明细只保留哪些列"},
                    },
                    "additionalProperties": False,
                },
                "summaries": {
                    "type": "array",
                    "description": "分组汇总页数组",
                    "items": {
                        "type": "object",
                        "properties": {
                            "sheet_name": {"type": "string"},
                            "group_by": {"type": "array", "items": {"type": "string"}},
                            "aggregations": {
                                "type": "array",
                                "items": {
                                    "type": "object",
                                    "properties": {
                                        "column": {"type": "string"},
                                        "op": {
                                            "type": "string",
                                            "enum": [
                                                "sum",
                                                "count",
                                                "count_where",
                                                "count_distinct",
                                                "avg",
                                                "min",
                                                "max",
                                                "ratio",
                                            ],
                                        },
                                        "equals": {"description": "count_where/ratio 的匹配值"},
                                        "as": {"type": "string"},
                                    },
                                    "required": ["op"],
                                    "additionalProperties": False,
                                },
                            },
                            "total_row": {"type": "boolean", "description": "是否加合计行，默认 true"},
                            "money_columns": {"type": "array", "items": {"type": "string"}},
                            "percent_columns": {"type": "array", "items": {"type": "string"}},
                        },
                        "required": ["sheet_name", "group_by"],
                        "additionalProperties": False,
                    },
                },
                "extra_details": {
                    "type": "array",
                    "description": "额外过滤明细页，如“未匹配流水”“缺勤清单”",
                    "items": {
                        "type": "object",
                        "properties": {
                            "sheet_name": {"type": "string"},
                            "filters": {"type": "object"},
                            "columns": {"type": "array", "items": {"type": "string"}},
                            "money_columns": {"type": "array", "items": {"type": "string"}},
                        },
                        "required": ["sheet_name"],
                        "additionalProperties": False,
                    },
                },
                "overview": {"type": "boolean", "description": "是否生成总览页，默认 true"},
                "overview_sum_columns": {
                    "type": "array",
                    "items": {"type": "string"},
                    "description": "总览页用公式求和的金额列，如 ['金额']",
                },
                "money_columns": {"type": "array", "items": {"type": "string"}, "description": "金额列名，套两位小数"},
                "percent_columns": {"type": "array", "items": {"type": "string"}, "description": "百分比列名，套 0.00%"},
            },
            "required": ["source_path", "output_path"],
            "additionalProperties": False,
        },
    )


def _excel_filter_write_tool() -> MCPTool:
    return MCPTool(
        name=EXCEL_FILTER_TOOL,
        description=(
            "把源表按条件筛出明细，另存成新的 Excel；不修改源表。"
            "例如出勤表筛 状态=absent 生成缺勤清单，缴费表筛 报名匹配=未匹配 生成差异清单。"
        ),
        input_schema={
            "type": "object",
            "properties": {
                "source_path": {"type": "string", "description": "源工作簿路径"},
                "source_sheet": {"type": "string", "description": "源工作表名或序号"},
                "output_path": {"type": "string", "description": "输出工作簿路径"},
                "overwrite": {"type": "boolean", "description": "覆盖已有文件时必须显式 true"},
                "filters": {"type": "object", "description": "精确筛选，键为列名，值为单值或数组"},
                "columns": {"type": "array", "items": {"type": "string"}, "description": "只保留哪些列"},
                "sheet_name": {"type": "string", "description": "输出工作表名，默认 明细"},
                "money_columns": {"type": "array", "items": {"type": "string"}},
            },
            "required": ["source_path", "output_path"],
            "additionalProperties": False,
        },
    )


def _excel_edit_tool() -> MCPTool:
    return MCPTool(
        name=EXCEL_EDIT_TOOL,
        description=(
            "原地编辑已有 Excel(.xlsx/.xlsm)：先用 excel_read 读清工作表名与单元格，再用 operations 批次修改。"
            "支持 set_cell（可带 number_format）、set_cell_rich_text（runs 分段设置同一单元格内局部字体、加粗、斜体、下划线、删除线、颜色、字号与字体）、set_cell_style（cell 或 range，可设 bold/italic/font_color/fill/horizontal/vertical/wrap_text/border/border_color/number_format/locked/formula_hidden）、"
            "set_range（A1:C3 二维 values）、clear_range（清空 contents 内容或 all 内容与格式）、"
            "fill_range（单行/单列按源单元格自动填充，公式自动平移引用）、fill_series（按 start/step 填数字序列）、"
            "sort_range（按 keys 多列排序，header 默认首行表头，列可写字母或表头名）、remove_duplicates（按 keys 去重保留首次出现）、"
            "find_replace（不指定 sheet 时全工作簿查找替换，可配 range/match_case/whole_cell）、"
            "set_data_validation（list 下拉、whole/decimal/textLength/date/time/custom 校验）、"
            "set_conditional_format（cellIs/formula/textContains/duplicate/unique/colorScale/dataBar 条件格式）、"
            "set_hyperlink（cell 或 range 设超链接，url 为空清除）、set_visibility（rows/cols 隐藏或取消隐藏）、"
            "add_chart（原生柱状/条形/折线/饼图/面积图/雷达图/圆环图及堆积变体：chart_type 支持 column/bar/line/pie/area/radar/doughnut，以及 column_stacked/column_percent/bar_stacked/bar_percent/line_stacked/line_percent/area_stacked/area_percent，range 自动推断首行表头首列分类，或用 data_range+categories_range 指定）、add_combo_chart（组合图：chart_type 主图类型支持 column/bar/line/area 默认 column，secondary_chart_type 次图类型支持 line/column/bar 默认 line 且不能与主图相同（面积图仅支持作为主图）；range/data_range/categories_range/titles_from_data 解析同 add_chart，至少 2 个数据系列；secondary_series 为放到次坐标轴的 0 起系列序号数组，缺省将最后一个系列放次坐标轴，至少保留一个主系列；可设 title/x_title/y_title/secondary_y_title、legend、anchor、width/height 厘米 2-60）、"
            "delete_chart（按 0 起 index 删除本表图表）、add_chart_series（给柱状/条形/折线/面积/雷达图按 index 追加数据系列：name 系列名可选，缺省自动命名；values_range 为单行或单列数据范围，支持 D2:D5 或 数据!D2:D5（可带 $ 绝对引用），数据点数需与现有系列一致；饼图不支持追加）、delete_chart_series（按 index 与从 0 起 series 序号删除数据系列，至少保留一个系列）、set_chart_title（按 index 改/清标题）、set_chart_legend（按 index 显示或隐藏图例，可设 bottom/top/left/right/corner）、"
            "set_chart_position（按 index 移动/缩放图表：anchor 单元格、width/height 厘米 2-60）、set_chart_grouping（按 index 切换柱状/条形/折线/面积图的分组方式：grouping 支持 clustered/grouped/standard、stacked、percent_stacked，同类型次图同步调整；excel_read 的 grouping 返回当前分组）、set_chart_axis_titles（按 index 设或清 x_title/y_title）、set_chart_data_labels（按 index 开关 show，可设 show_value/show_series_name/show_category_name/show_percent/show_legend_key 与 position）、set_chart_series_color（按 index 与 series 0 起序号设置系列颜色，柱/条/饼设置填充色，折线设置线条色，color 为 6 位十六进制，none 或空字符串清除）、set_chart_trendline（按 index 与 series 0 起序号设置或清除趋势线：enabled 默认 true 传 false 清除；trendline_type 支持 linear/polynomial/moving_average/exponential/logarithmic/power 默认 linear；多项式可设 order 2-6 默认 2，移动平均可设 period 2-255 默认 2；可设 forward/backward 0-1000、intercept、display_equation、display_r_squared、color 6 位十六进制或 none；仅柱状/条形/折线/面积图支持，excel_read 的 series 在已设置时返回 trendline 对象）、set_chart_point_color（按 index、series 与 point 0 起序号设置单个数据点颜色，仅柱/条/饼图，color 为 6 位十六进制，none 或空字符串清除）、set_chart_value_axis（按 index 设置数值轴刻度：min/max 最小最大值、major_unit 主要刻度单位、gridlines 是否显示主要网格线，数值传 auto/null 恢复自动）、set_chart_error_bars（按 index 与 series 0 起序号设置或清除误差线：enabled 默认 true 传 false 清除；error_type 支持 fixed/percentage/standard_deviation/standard_error 默认 standard_error；fixed/percentage 需提供 value（百分比 0-100，固定值 0-1000000000），standard_deviation 可设倍数 value 默认 1（0-100，不含 0），standard_error 不接受 value；direction 支持 both/plus/minus 默认 both；no_end_cap 布尔值控制是否无端帽；color 6 位十六进制或 none；仅柱状/条形/折线/面积图支持，excel_read 的 series 在已设置时返回 error_bars 对象）、set_chart_secondary_axis（按 index 为柱状/条形/折线/面积图及组合图设置次坐标轴：series 为放到次坐标轴的数据系列序号数组（从 0 起，按 excel_read 的 series 顺序），至少保留一个主坐标轴系列；传空数组清除次坐标轴并把全部系列合并回主图类型；组合图调整时保留次图原有图表类型与次轴标题）、set_chart_number_format（按 index 设置数值轴刻度格式 axis_format 与数据标签数字格式 data_labels_format，格式代码如 0.0%、#,##0.00，传空字符串或 general 恢复常规）、"
            "add_image（插入本地 PNG/JPG 图片：image_path、anchor 默认 E2、width/height 像素 16-2000，等比缩放）、"
            "delete_image（按 index 0 起的图片序号删除本表图片）、"
            "set_print_setup（纸张/横向纵向/缩放或适应页宽/打印区域/打印标题行列/页边距/居中/打印网格线/页眉页脚含 {page}、{pages}）、"
            "set_page_breaks（手动分页符：row_breaks 为行号数组，在该行之后分页；col_breaks 为列字母或列号数组，在该列之后分页；传空数组清除对应方向分页符）、"
            "set_comment（cell 批注，可设 author/width/height，text 为空清除）、"
            "set_table_totals（为已有 Excel 表格按 name 开启或关闭合计行：enabled 默认 true；开启时 columns 为非空对象，键为表头名称、值为汇总函数 sum/average/count/count_numbers/max/min，可设 label 与 label_column（默认首列表头）；合计行自动扩展表格区域并写入 SUBTOTAL 公式，与其它表格或合并单元格冲突会报错；关闭时清除合计行并收缩表格区域）、"
            "create_pivot_table（在源数据表创建原生数据透视表并同时写入汇总结果：source_range 默认从 A1 连续区域推断，row_fields 为 1 个行字段列名，column_fields 可选 1 个列字段列名，value_fields 为 1-5 个汇总值对象 {column 汇总列, aggregate 支持 sum/count/average/max/min, name 可选汇总值标题}，多个汇总值时每列分别汇总并自动列出各汇总值标题（此时不支持 column_fields），target_sheet 可选目标工作表默认同源表，destination 目标起始单元格如 F2（默认源表右侧空两列），name 透视表名称默认自动编号；源表与目标表同表时目标区域不能与源区域重叠）、"
            "merge_cells/unmerge_cells、set_column_width/set_row_height、"
            "set_freeze_panes（冻结窗格，cell 为空/none 取消）、set_auto_filter（自动筛选，range 为空取消）、"
            "set_sheet_view（gridlines 网格线显示、zoom 缩放 10-400）、"
            "set_tab_color（工作表标签颜色，color 为空/none 清除）、"
            "set_sheet_protection（protected 默认 true，可设 password 与允许动作 format_cells/format_columns/format_rows/insert_columns/insert_rows/insert_hyperlinks/delete_columns/delete_rows/sort/auto_filter/select_locked_cells/select_unlocked_cells，未列出的动作默认禁止；protected=false 取消保护）、"
            "set_workbook_protection（工作簿结构/窗口保护：protected 默认 true，可设 password、lock_structure、lock_windows；protected=false 取消）、"
            "set_workbook_properties（文档属性：title/subject/creator/keywords/description/category/language/version/last_modified_by，空值可清除）、"
            "set_sheet_visibility（工作表显示状态 state：visible/hidden/very_hidden，或 visible 布尔值；至少保留一张可见表）、"
            "set_named_range（定义或更新命名区域：name 与 range，可指定 sheet 默认当前表）、delete_named_range（按 name 删除）、"
            "group_rows/group_cols（按范围或列表分组：rows/cols 如 '2:5' 或 ['B','D']，可设 level 1-7、collapsed 折叠隐藏）、ungroup_rows/ungroup_cols（取消分组）、"
            "copy_sheet（复制工作表：sheet 源表、new_name 新表名，缺省加“副本”）、move_sheet（调整工作表顺序：sheet 与 to 最终位置 0 起）、"
            "insert_rows / delete_rows、insert_cols / delete_cols、rename_sheet、add_sheet、delete_sheet。"
            "字符串以 = 开头写成公式；插入/删除行列不会自动改写已有公式引用，涉及公式请随后 set_cell 更新。"
            "会直接改原文件（先写临时件再原子替换），属于高危写操作；不支持 .csv/.xls。"
        ),
        input_schema={
            "type": "object",
            "properties": {
                "path": {"type": "string", "description": "已存在的 .xlsx/.xlsm 路径，工作区内相对路径或绝对路径"},
                "operations": {
                    "type": "array",
                    "description": (
                        "编辑操作数组，最多 200 项。示例："
                        "[{op:'set_cell',sheet:'Sheet1',cell:'C2',value:'=B2*100',number_format:'#,##0.00'},"
                        "{op:'set_cell_rich_text',sheet:'Sheet1',cell:'A1',runs:[{text:'重点',bold:true,color:'1F4E79',font_size:12},{text:'说明',italic:true,underline:true}]},"
                        "{op:'set_range',sheet:'Sheet1',range:'A2:B3',values:[['1月',10],['2月',20]]},"
                        "{op:'clear_range',sheet:'Sheet1',range:'B2:B3',mode:'contents'},"
                        "{op:'fill_range',sheet:'Sheet1',range:'C2:C10',source:'C2'},"
                        "{op:'fill_series',sheet:'Sheet1',range:'A2:A10',start:1,step:1},"
                        "{op:'sort_range',sheet:'Sheet1',range:'A1:C10',keys:[{col:'B',order:'desc'}],header:true},"
                        "{op:'remove_duplicates',sheet:'Sheet1',range:'A1:C10',keys:['A'],header:true},"
                        "{op:'find_replace',sheet:'Sheet1',range:'A2:C10',find:'旧名称',replace:'新名称',whole_cell:true},"
                        "{op:'set_data_validation',sheet:'Sheet1',range:'B2:B10',type:'list',source:['低','中','高']},"
                        "{op:'set_conditional_format',sheet:'Sheet1',range:'C2:C10',rule:'cellIs',operator:'greaterThan',value1:1000,fill:'FDE9E7',font_color:'C0392B'},"
                        "{op:'set_hyperlink',sheet:'Sheet1',cell:'A2',url:'https://example.com',text:'查看详情'},"
                        "{op:'set_visibility',sheet:'Sheet1',rows:'2:4',cols:['C'],hidden:true},"
                        "{op:'add_chart',sheet:'Sheet1',range:'A1:C5',chart_type:'column',title:'月度经营',anchor:'F2'},"
                        "{op:'set_chart_grouping',sheet:'Sheet1',index:0,grouping:'percent_stacked'},"
                        "{op:'add_combo_chart',sheet:'Sheet1',range:'A1:C5',chart_type:'column',secondary_chart_type:'line',secondary_series:[1],title:'收入与利润',secondary_y_title:'利润率',anchor:'F40'},"
                        "{op:'add_chart',sheet:'Sheet1',data_range:'B1:C5',categories_range:'A2:A5',chart_type:'line',anchor:'F20'},"
                        "{op:'add_chart',sheet:'Sheet1',range:'A1:C5',chart_type:'area',title:'趋势面积',anchor:'F40'},"
                        "{op:'add_chart',sheet:'Sheet1',range:'A1:C5',chart_type:'radar',title:'能力雷达',anchor:'F58'},"
                        "{op:'set_chart_secondary_axis',sheet:'Sheet1',index:0,series:[1]},"
                        "{op:'set_chart_trendline',sheet:'Sheet1',index:0,series:0,trendline_type:'linear',display_equation:true,display_r_squared:true,color:'C00000'},"
                        "{op:'set_chart_error_bars',sheet:'Sheet1',index:0,series:0,error_type:'percentage',value:5,direction:'both',color:'C00000'},"
                        "{op:'create_pivot_table',sheet:'Sheet1',source_range:'A1:C5',row_fields:['部门'],column_fields:['月份'],value_fields:[{column:'金额',aggregate:'sum'}],destination:'F24',name:'部门月度汇总'},"
                        "{op:'add_image',sheet:'Sheet1',image_path:'logo.png',anchor:'E2',width:240},"
                        "{op:'delete_image',sheet:'Sheet1',index:0},"
                        "{op:'set_print_setup',sheet:'Sheet1',paper:'A4',orientation:'landscape',fit_to_width:1,print_area:'A1:C5',print_title_rows:'1:1',header_text:'内部资料',footer_text:'第 {page} 页 / 共 {pages} 页'},"
                        "{op:'set_page_breaks',sheet:'Sheet1',row_breaks:[20,40],col_breaks:['D']},"
                        "{op:'set_comment',sheet:'Sheet1',cell:'B2',text:'请核对金额',author:'智汇AI',width:260,height:120},"
                        "{op:'set_table_totals',sheet:'Sheet1',name:'Table1',enabled:true,columns:{'收入':'sum','成本':'average'},label:'合计'},"
                        "{op:'set_table_totals',sheet:'Sheet1',name:'Table1',enabled:false},"
                        "{op:'set_cell_style',sheet:'Sheet1',range:'A1:B1',bold:true,fill:'1F4E79',font_color:'FFFFFF',horizontal:'center',border:'thin'},"
                        "{op:'set_freeze_panes',sheet:'Sheet1',cell:'A2'},"
                        "{op:'set_auto_filter',sheet:'Sheet1',range:'A1:B3'},"
                        "{op:'set_sheet_view',sheet:'Sheet1',gridlines:false,zoom:120},"
                        "{op:'set_tab_color',sheet:'Sheet1',color:'1F4E79'},"
                        "{op:'set_sheet_protection',sheet:'Sheet1',protected:true,password:'1234',format_cells:true,auto_filter:true},"
                        "{op:'set_workbook_protection',protected:true,password:'1234',lock_structure:true},"
                        "{op:'set_workbook_properties',title:'2026 经营报表',creator:'智汇AI',keywords:'经营,月报'},"
                        "{op:'set_sheet_visibility',sheet:'Sheet1',state:'visible'},"
                        "{op:'set_named_range',name:'销售数据',sheet:'Sheet1',range:'A1:B10'},"
                        "{op:'group_rows',sheet:'Sheet1',rows:'2:5',level:1},"
                        "{op:'group_cols',sheet:'Sheet1',cols:['B','D'],collapsed:true},"
                        "{op:'ungroup_rows',sheet:'Sheet1',rows:'2:5'},"
                        "{op:'delete_named_range',name:'销售数据'},"
                        "{op:'copy_sheet',sheet:'Sheet1',new_name:'明细副本'},"
                        "{op:'move_sheet',sheet:'明细副本',to:0},"
                        "{op:'set_cell_style',sheet:'Sheet1',cell:'B2',locked:false},"
                        "{op:'insert_rows',sheet:'Sheet1',row:3,amount:1},"
                        "{op:'delete_cols',sheet:'Sheet1',col:'D'},"
                        "{op:'add_sheet',name:'汇总'},{op:'rename_sheet',sheet:'Sheet1',new_name:'明细'},"
                        "{op:'delete_sheet',sheet:'汇总'}]"
                    ),
                    "items": {"type": "object"},
                },
            },
            "required": ["path", "operations"],
            "additionalProperties": False,
        },
    )


def _excel_write_tool() -> MCPTool:
    return MCPTool(
        name=EXCEL_WRITE_TOOL,
        description=(
            "生成或更新 Excel 工作簿。rows 是二维数组，字符串以 = 开头会写成公式；"
            "money_columns 对指定列套两位小数格式；formats 可按 B 或 D2:D10 套数字格式。"
            "默认新建且拒绝覆盖已有文件；更新已有文件传 mode=update。"
        ),
        input_schema={
            "type": "object",
            "properties": {
                "path": {"type": "string", "description": "输出 .xlsx 绝对路径或工作区内相对路径"},
                "mode": {"type": "string", "enum": ["create", "update"], "description": "默认 create"},
                "rows": {
                    "type": "array",
                    "description": "单工作表的二维数组；与 sheets 二选一",
                    "items": {"type": "array", "items": {}},
                },
                "sheet_name": {"type": "string", "description": "单表模式的工作表名，默认 Sheet1"},
                "sheets": {
                    "type": "array",
                    "description": "多工作表：[{name, rows, replace?, header?, money_columns?, formats?, column_widths?}]",
                    "items": {"type": "object"},
                },
                "header": {"type": "boolean", "description": "是否格式化表头并冻结，默认 true"},
                "overwrite": {"type": "boolean", "description": "create 模式下确认覆盖已有文件"},
                "money_columns": {
                    "type": "array",
                    "description": "需要两位小数格式的列字母，如 ['C','F']",
                    "items": {"type": "string"},
                },
                "formats": {
                    "type": "object",
                    "description": "数字格式映射，如 {'B':'0.00%','D2:D10':'#,##0.00'}",
                },
                "column_widths": {
                    "type": "object",
                    "description": "列宽映射，如 {'A': 18, 'B': 30}；也可传数组按列顺序",
                },
            },
            "required": ["path"],
            "additionalProperties": False,
        },
    )


def _word_read_tool() -> MCPTool:
    return MCPTool(
        name=WORD_READ_TOOL,
        description=(
            "读取 Word(.docx) 的段落（含样式、底纹 shading 与段落边框 borders）、表格、批注（id/作者/批注内容/时间/锚定文字，以及线程字段 parent_id 父批注、thread_id 根批注、resolved 是否已解决）、外部超链接列表 hyperlinks（index/text/url/所在非空段落 paragraph_index）、文档属性（标题/主题/作者/关键词/说明/分类/语言/版本/最后修改人）和正文，顶部返回页面背景色 page_background（未设置时为空字符串）、每页文字水印列表 watermarks（text/color/opacity/rotation/font_size）、未处理修订列表 revisions（id/type insert 或 delete/text/author/date/paragraph）、修订模式开关 track_changes，脚注 footnotes 与尾注 endnotes（id/type/text/所在非空段落 paragraph/anchor_text），正文目录域列表 table_of_contents（instruction 域代码、levels 目录层级、paragraph 所在非空段落索引），内联图片返回宽高与裁剪 crop（四边百分比），以及每节页面设置（纸张、方向、页宽页高、页边距、页眉页脚与链接状态、首页不同开关与首页页眉页脚文本、奇偶页不同开关与偶数页页眉页脚文本、页码格式与起始页码、分栏、页面边框 page_borders 与 page_border_offset_from）；用于按公司模板改合同/报告。"
            "只读，不需要审批；不处理 .doc 旧格式。"
        ),
        input_schema={
            "type": "object",
            "properties": {
                "path": {"type": "string", "description": "docx 绝对路径或工作区内相对路径"},
                "include_tables": {"type": "boolean", "description": "是否返回表格，默认 true"},
                "max_chars": {"type": "integer", "description": "最多返回字符数，默认 200000"},
            },
            "required": ["path"],
            "additionalProperties": False,
        },
    )


def _word_edit_tool() -> MCPTool:
    return MCPTool(
        name=WORD_EDIT_TOOL,
        description=(
            "原地编辑已有 Word(.docx)：先 word_read 看清非空段落 index 与表格索引，再用 operations 批次修改。"
            "支持 replace_paragraph / insert_paragraph / delete_paragraph / append_paragraph / "
            "replace_text（按原文批量替换，scope 可选 all/body/tables；段落为普通文本 run 时保留未改动文字的局部字体格式，跨 run 匹配使用首字样式）/ add_table（末尾追加带表头表格）/ delete_table（按 table 索引删除整张表格）/ "
            "add_hyperlink（添加外部链接：url 支持 http/https/mailto，text 可自定义链接文字，index 指定追加到非空段落末尾，缺省新建段落）/ delete_hyperlink（按 word_read 返回的超链接 index 移除链接并保留显示文字）/ "
            "set_paragraph_style（style 段落样式名如 Heading 1/Title/Quote/List Bullet，bold/italic/underline/font_size/font_color/font_name/align，以及段落格式 line_spacing/space_before/space_after/first_line_indent/left_indent/keep_with_next/page_break_before）/ "
            "set_paragraph_shading（给指定非空段落设底纹：index、fill 为 6 位十六进制颜色或 none 清除）/ "
            "set_paragraph_border（给指定非空段落设边框：index、borders 对象按 top/left/bottom/right 指定，样式 single/double/dashed/dotted/thick 或 none，size 磅 0.25-6，color 十六进制，space 间距 0-31 磅）/ "
            "set_page_border（设置页面边框：borders 同段落边框规则，可用 section 指定第几节（从 1 起，缺省全部节），offset_from 支持 page/text）/ "
            "set_page_background（设置页面背景色：color 为 6 位十六进制颜色或 none 清除）/ "
            "set_watermark（设置或清除每页文字水印：text 水印文字，空字符串清除已有水印；可选 color 6 位十六进制默认 C0C0C0、opacity 0-100 默认 50、rotation -180 到 180 默认 -45、font_size 6-300 磅默认 72）/ "
            "set_header_footer_image（设置或清除页眉/页脚图片：position 支持 header 默认或 footer，image_path 为本地 PNG/JPG（传新图会替换已有页眉页脚图片），可设 width/height 厘米 0.5-30、align 支持 left/center/right 默认 center、section 指定第几节（从 1 起，缺省全部节），clear 传 true 可仅清除已有图片）/ "
            "set_track_changes（开关修订模式：enabled 布尔值）/ track_replace（带修订留痕替换文字：find、replace 默认空串、scope 可选 all/body/tables、author 默认 AI助手；生成 w:del 删除与 w:ins 插入修订，原文字样式保留）/ accept_changes（接受文档全部修订）/ reject_changes（拒绝文档全部修订并还原原文）/ compare_document（把当前文档视为修订稿、compare_path 指向原稿，按段落差异写入修订标记，可设 author 默认 IHUI 文档比较）/ "
            "add_footnote（在指定非空段落末尾插入脚注：index、text 脚注内容）/ update_footnote（按 id 修改脚注内容 text）/ delete_footnote（按 id 删除脚注及正文引用）/ add_endnote（在指定非空段落末尾插入尾注：index、text 尾注内容）/ update_endnote（按 id 修改尾注内容 text）/ delete_endnote（按 id 删除尾注及正文引用）/ "
            "add_image（插入本地 PNG/JPG：image_path、width/height 厘米 0.5-30、align、caption 图注、index 指定插在非空段落前，缺省追加末尾）/ "
            "set_image_size（按 index 调整内联图片宽高：width/height 厘米 0.5-30，至少一项；只给一项时等比缩放）/ "
            "set_image_crop（按 index 裁剪内联图片：crop 含 left/right/top/bottom 百分比 0 到小于 100，至少一项，未给出的边保留原值，左右与上下裁剪合计须分别小于 100%）/ "
            "delete_image（按 index 0 起序号删除内联图片）/ "
            "replace_table_cell / append_table_row / insert_table_row / delete_table_row / add_table_column（按位置插入列，可设列宽与各行初始值；支持表格其他位置已有合并单元格，插入点不能位于合并单元格内部）/ delete_table_column（按列序号删除列，支持含合并单元格的表格，自动缩减横向合并跨度或移除对应列并保持纵向合并关系）/ "
            "set_table_cell_style（表格单元格字体、加粗/斜体、字号、颜色、底纹填充、水平/垂直对齐，fill 填 none 清除底纹）/ "
            "set_table_cell_borders（设置单元格四边边框：borders 对象按 top/left/bottom/right 指定，样式 single/double/dashed/dotted/thick 或 none，size 磅 0.25-6，color 十六进制）/ set_table_borders（设置整张表格边框：borders 对象可按 top/left/bottom/right/inside_horizontal/inside_vertical 指定，样式与单元格一致，size 磅 0.25-6，space 0-31，color 十六进制，未列出的边保持原样；word_read 返回 table_borders 列表）/ "
            "插入分页符（insert_page_break：可用 index 指定插在对应非空段落之前，缺省追加末尾）/ "
            "insert_table_of_contents（在文档中插入自动目录域：levels 目录层级 1-6 默认 3，title 目录标题默认“目录”（传空字符串不生成标题），index 指定插在对应非空段落之前、缺省追加末尾；写入后设置打开文档时自动更新目录域）/ "
            "merge_table_cells（合并 Word 表格矩形区域单元格：table、row/col 起始行列（从 0 起）、row_span 行数默认 1、col_span 列数默认 1，至少合并 2 个单元格；保留被合并单元格中的文字并写入 gridSpan/vMerge；合并区域不能包含已有合并单元格，表格其他位置的合并区域不受影响）/ split_table_cells（拆分 Word 表格中已合并的单元格：table、row/col 指向合并区域内任意单元格，支持横向与纵向合并；首格保留原内容，其余拆分出的单元格清空并恢复各网格列宽，其他合并区域不受影响，响应返回 table_cells_split）/ "
            "add_comment（给指定非空段落加批注：index、text 批注内容、author 作者默认 AI助手、initials 缩写默认 AI，按整段文字锚定）/ reply_comment（按批注 comment 追加线程回复：text 回复内容、author、initials，可回复主批注或已有回复，统一归入该批注线程）/ resolve_comment（按 comment 将批注线程标记为已解决，resolved 传 false 可重新打开；对线程内任一回复操作均作用于整个线程）/ update_comment（按批注 id 修改批注内容 text、作者 author 或缩写 initials，至少提供一项）/ delete_comment（按批注 id 删除批注及其锚点；删除主批注时连同线程内所有回复一并删除）/ "
            "set_document_properties（文档属性：title/subject/author/keywords/description/category/language/version/last_modified_by，空值可清除）/ "
            "set_page_setup（纸张 A4/A3/A5/B5/Letter、横向/纵向、页边距、页眉页脚文本、首页不同 different_first_page 与首页页眉页脚文本 first_page_header_text/first_page_footer_text、奇偶页不同 odd_and_even_pages 与偶数页页眉页脚文本 even_page_header_text/even_page_footer_text、{page}/{pages} 页码域、页码格式 page_number_format 支持 decimal/lower_roman/upper_roman/lower_letter/upper_letter/auto、起始页码 page_number_start 1-9999 或 auto）/ "
            "set_section_columns（分栏：columns 1-6、spacing_cm 栏间距 0-10、separator 分隔线，可用 section 指定节）/ "
            "insert_section_break（插入分节符，可用 index 指定插在对应非空段落之前，缺省追加末尾；start_type 支持 continuous/next_page/even_page/odd_page，默认 next_page）；"
            "段落 index 只数非空段落，操作按顺序逐个生效。"
            "会直接改原文件（先写临时件再原子替换），属于高危写操作。"
        ),
        input_schema={
            "type": "object",
            "properties": {
                "path": {"type": "string", "description": "已存在的 .docx 路径，工作区内相对路径或绝对路径"},
                "operations": {
                    "type": "array",
                    "description": (
                        "编辑操作数组，最多 200 项。示例："
                        "[{op:'replace_paragraph',index:1,text:'新正文',style:'Heading 1'},"
                        "{op:'insert_paragraph',index:2,text:'插入段'},"
                        "{op:'delete_paragraph',index:3},"
                        "{op:'append_paragraph',text:'追加段'},"
                        "{op:'replace_text',find:'旧公司名',replace:'新公司名',scope:'all'},"
                        "{op:'add_hyperlink',url:'https://example.com',text:'访问官网'},"
                        "{op:'add_hyperlink',index:0,url:'mailto:service@example.com',text:'联系邮箱'},"
                        "{op:'delete_hyperlink',index:0},"
                        "{op:'add_table',headers:['项目','金额'],rows:[['课程费','1000']]},"
                        "{op:'delete_table',table:1},"
                        "{op:'set_paragraph_style',index:1,style:'Heading 1',font_size:14,font_color:'1F4E79',align:'center'},"
                        "{op:'set_paragraph_style',index:2,style:'List Bullet'},"
                        "{op:'set_paragraph_style',index:1,line_spacing:1.5,space_before:12,space_after:6,first_line_indent:21,keep_with_next:true},"
                        "{op:'set_paragraph_shading',index:1,fill:'FFF2CC'},"
                        "{op:'set_paragraph_border',index:1,borders:{bottom:{style:'single',size:1.5,color:'1F4E79',space:2},left:'none'}},"
                        "{op:'set_page_border',borders:{top:{style:'double',size:1.5,color:'1F4E79'},bottom:{style:'double',size:1.5,color:'1F4E79'}},offset_from:'page'},"
                        "{op:'set_page_background',color:'F7F9FC'},"
                        "{op:'set_watermark',text:'内部机密',color:'C0C0C0',opacity:35,rotation:-45,font_size:60},"
                        "{op:'set_header_footer_image',position:'header',image_path:'logo.png',width:3,align:'center'},"
                        "{op:'set_header_footer_image',position:'footer',clear:true},"
                        "{op:'add_image',image_path:'chart.png',width:12,align:'center',caption:'图 1 销售趋势'},"
                        "{op:'set_image_size',index:0,width:8},"
                        "{op:'set_image_crop',index:0,crop:{left:10,right:5,top:2,bottom:3}},"
                        "{op:'delete_image',index:1},"
                        "{op:'replace_table_cell',table:0,row:1,col:1,text:'新值'},"
                        "{op:'append_table_row',table:0,values:['新行','100']},"
                        "{op:'insert_table_row',table:0,row:1,values:['插入行','90']},"
                        "{op:'delete_table_row',table:0,row:2},"
                        "{op:'set_table_cell_style',table:0,row:0,col:1,bold:true,font_size:11,font_color:'FFFFFF',fill:'1F4E79',align:'center',vertical_align:'center'},"
                        "{op:'set_table_cell_borders',table:0,row:0,col:1,borders:{top:{style:'single',size:1,color:'1F4E79'},bottom:'none'}},"
                        "{op:'merge_table_cells',table:0,row:1,col:0,row_span:2,col_span:2},"
                        "{op:'insert_table_of_contents',levels:3,title:'目录',index:1},"
                        "{op:'add_table_column',table:0,col:1,values:['备注','首单'],width:4.5},"
                        "{op:'delete_table_column',table:0,col:1},"
                        "{op:'insert_page_break',index:2},"
                        "{op:'add_comment',index:1,text:'请核对金额',author:'审阅人'},"
                        "{op:'reply_comment',comment:0,text:'已核对，金额无误',author:'财务'},"
                        "{op:'resolve_comment',comment:0,resolved:true},"
                        "{op:'update_comment',comment:0,text:'已核对无误',author:'审阅人'},"
                        "{op:'delete_comment',comment:0},"
                        "{op:'set_track_changes',enabled:true},"
                        "{op:'track_replace',find:'一百元',replace:'二百元',author:'审阅人'},"
                        "{op:'accept_changes'},"
                        "{op:'compare_document',compare_path:'原稿.docx',author:'比对员'},"
                        "{op:'add_footnote',index:1,text:'数据来源说明'},"
                        "{op:'add_endnote',index:2,text:'术语解释'},"
                        "{op:'set_document_properties',title:'2026 年度报告',author:'智汇AI',keywords:'年度,报告'},"
                        "{op:'set_page_setup',paper:'A4',orientation:'landscape',margins:{top:2.2,bottom:2.2,left:2.4,right:2.4},header_text:'公司内部资料',footer_text:'第 {page} 页 / 共 {pages} 页',page_number:true,page_number_format:'decimal',page_number_start:1},"
                        "{op:'set_section_columns',columns:2,spacing_cm:1.27,separator:true},"
                        "{op:'insert_section_break',index:2,start_type:'next_page'}]"
                    ),
                    "items": {"type": "object"},
                },
            },
            "required": ["path", "operations"],
            "additionalProperties": False,
        },
    )


def _ppt_read_tool() -> MCPTool:
    return MCPTool(
        name=PPT_READ_TOOL,
        description=(
            "读取已有 PowerPoint(.pptx)。返回每页 slide 索引、各 shape 的索引/名称/类型/位置宽高（left/top/width/height，英寸）/旋转角度 rotation/文字或表格内容，形状点击超链接返回 hyperlink、文字内超链接返回 text_hyperlinks（text 与 url 列表）、图片形状返回裁剪 crop（四边百分比）与 image_width_px/image_height_px/image_format，"
            "以及备注 notes 与隐藏标记 hidden，表格单元格显式边框返回 cell_borders（按“行,列”映射四边样式/磅值/颜色），图表系列返回 name/values/color/point_colors（point_colors 为显式单点配色列表，未设置时为空），数值轴刻度和网格线返回 value_axis（min/max/major_unit/gridlines），数字格式返回 axis_number_format 与 data_labels_number_format；并返回幻灯片尺寸 slide_width_in/slide_height_in（英寸）与预设 slide_size_preset（16:9/4:3/custom）。改已有 PPT 前先用它看清 slide 与 shape，再调 ppt_edit。只读，不需要审批。"
        ),
        input_schema={
            "type": "object",
            "properties": {
                "path": {"type": "string", "description": "已存在的 .pptx 路径，工作区内相对路径或绝对路径"},
                "max_chars": {"type": "integer", "description": "最多返回的正文字符数，默认 120000"},
            },
            "required": ["path"],
            "additionalProperties": False,
        },
    )


def _ppt_edit_tool() -> MCPTool:
    return MCPTool(
        name=PPT_EDIT_TOOL,
        description=(
            "原地编辑已有 PowerPoint(.pptx)：先用 ppt_read 看清 slide/shape 索引，再用 operations 批次修改。"
            "支持 set_shape_text（文本框按换行分段，保留首段字体与原项目符号）、set_shape_rich_text（设置文本框富文本：paragraphs 段落数组，每段含 runs 运行数组及可选 align/level；每个 run 可设 text 与 bold/italic/underline/color/font_size/font_name，实现同一段落内局部强调）、"
            "set_shape_style（文本框/形状设填充色、填充透明度 fill_transparency 0-100、边框色/粗细/透明度 line_transparency 0-100、边框虚线样式 line_dash 支持 solid/dash/dot/square_dot/round_dot/dash_dot/dash_dot_dot/long_dash/long_dash_dot、阴影开关 shadow、字体色/字号/加粗/斜体、水平与垂直对齐、段落行距 line_spacing 0.5-5、段前/段后间距 space_before/space_after 0-200 磅、项目符号 bullet 布尔值或单个字符与符号颜色 bullet_color，颜色填 none 清除）、"
            "set_table_cell、set_table_cell_style（表格单元格填充色或 none、字体色/字号/加粗/斜体、水平与垂直对齐）、set_table_cell_borders（设置表格单元格四边边框 borders，按 top/left/bottom/right 指定样式 single/double/dashed/dotted/thick/dash_dot 或 none，size 磅 0.25-20，color 六位十六进制）、set_table_cell_margins（单元格内边距 margins：left/right/top/bottom 英寸 0-3）、merge_table_cells（合并连续单元格：row/col 起点、row_span/col_span 行数与列数）、split_table_cells（拆分已合并单元格：row/col 指向合并区域内任意单元格，清除合并跨度标记，首格保留原内容、其余拆分格清空，其他单元格不受影响）、set_table_row_height、set_table_column_width、"
            "add_table_row（在指定位置插入或末尾追加行，可设行高与各行初值；支持已有合并单元格，插入点不能位于纵向合并内部）、delete_table_row（支持含合并单元格的表格，删除时同步收缩纵向合并跨度或提升新的合并起始单元格）、add_table_column（插入列，可设列宽与各行初值；支持已有合并单元格，插入点不能位于横向合并内部）、delete_table_column（支持含合并单元格的表格，删除时同步收缩横向合并跨度或提升新的合并起始单元格）、set_notes、"
            "set_slide_background（设置指定页纯色背景 color，填 none 清除）、set_slide_transition（设置或清除切换动画：effect 支持 none/fade/push/wipe/cover，speed 支持 slow/med/fast，push/wipe/cover 可设 direction left/right/up/down）、"
            "add_textbox（在指定页新增文本框，可设位置/宽高/字号/加粗/颜色/对齐）、"
            "add_shape（新增矩形/圆角矩形/椭圆/三角/菱形/箭头/箭头条/星形/五边形/六边形等矢量形状，可设位置/宽高/填充/边框/文字与字体）、"
            "set_shape_position（调整已有形状的位置与宽高，按需给 left/top/width/height 英寸）、"
            "set_shape_rotation（旋转已有形状，rotation 为角度 -360-360，按 360 度归一）、"
            "set_shape_order（调整形状叠放顺序，position 支持 front/back/forward/backward）、"
            "align_shapes（对齐同一页多个形状：shapes 为形状序号数组，缺省全选当前页；align 支持 left/center/right 水平对齐与 top/middle/bottom 垂直对齐；relative_to 支持 shapes 按所选形状整体边界对齐（默认）或 slide 按幻灯片页面边界对齐）、"
            "distribute_shapes（等距分布同一页至少 3 个形状：shapes 为形状序号数组，缺省全选当前页；direction 支持 horizontal 水平或 vertical 垂直，固定首尾形状位置并让中间形状间距相等）、"
            "set_shape_hyperlink（给已有形状/文本框设点击超链接 url 支持 http/https/mailto，传空字符串清除）、"
            "add_table（headers/rows 新增原生表格，可设位置/宽高，表头深色加粗）、"
            "add_chart（原生柱状/条形/折线/饼图/面积图/雷达图/圆环图及堆积变体：chart_type 支持 column/bar/line/pie/area/radar/doughnut，以及 column_stacked/column_percent/bar_stacked/bar_percent/line_stacked/line_percent/area_stacked/area_percent，categories 1-50 项，series 1-10 组且饼图/圆环图限单系列，可设 title/legend/left/top/width/height）、"
            "set_chart_data（按 shape 修改图表数据）、set_chart_title（按 shape 改或清标题）、set_chart_legend（显示或隐藏图例，显示时可设 bottom/corner/left/right/top）、"
            "set_chart_axis_titles（按 shape 设或清 x_title/y_title，空值清除）、set_chart_data_labels（按 shape 开关数据标签 show，可设 show_value/show_series_name/show_category_name/show_percent/show_legend_key 与 position）、set_chart_series_color（按 shape 与 series 0 起序号设置系列颜色，柱/条/饼设置填充色、折线设置线条色，color 为 6 位十六进制，none 或空字符串清除）、set_chart_point_color（按 shape、series 与 point 0 起序号设置单个数据点颜色，仅柱/条/饼图，color 为 6 位十六进制，none 或空字符串清除）、set_chart_value_axis（按 shape 设置数值轴刻度：min/max 最小最大值、major_unit 主要刻度单位、gridlines 是否显示主要网格线，数值传 auto/null 恢复自动）、set_chart_number_format（按 shape 设置数值轴刻度格式 axis_format 与数据标签数字格式 data_labels_format，格式代码如 0.0%、#,##0.00，传空字符串或 general 恢复常规）、"
            "add_image（本地 PNG/JPG 图片，可设位置/宽高/等比适配/alt 替代文字）、set_picture_crop（按 slide/shape 设置图片裁剪，crop 含 left/right/top/bottom 百分比 0 到小于 100，至少一项，未给出的边保留原值，左右与上下裁剪合计须分别小于 100%）、replace_picture_image（替换已有图片内容：按 slide/shape 和本地 PNG/JPG image_path，保留原位置宽高、裁剪、替代文字与叠放顺序）、"
            "add_slide（title/bullets/notes/to 新增文字页）、duplicate_slide（复制指定页的形状/图片/背景/备注，默认插在原页之后，可用 to 指定最终位置）、delete_slide、move_slide、delete_shape（删除指定形状）、"
            "set_slide_size（调整整份幻灯片尺寸：preset 支持 16:9 或 4:3，或用 width/height 指定英寸 1-60，至少一项）、"
            "set_slide_hidden（隐藏或取消隐藏幻灯片，hidden 默认 true）。"
            "会直接改原文件（先写临时件再原子替换），属于高危写操作。"
        ),
        input_schema={
            "type": "object",
            "properties": {
                "path": {"type": "string", "description": "已存在的 .pptx 路径，工作区内相对路径或绝对路径"},
                "operations": {
                    "type": "array",
                    "description": (
                        "编辑操作数组，最多 200 项。示例："
                        "[{op:'set_shape_text',slide:1,shape:4,text:'新标题'},"
                        "{op:'set_shape_style',slide:1,shape:4,fill:'1F4E79',line_color:'FFFFFF',line_width:1.5,font_color:'FFFFFF',font_size:24,bold:true,align:'center',vertical_align:'middle'},"
                        "{op:'set_table_cell',slide:1,shape:6,row:1,col:2,text:'新值'},"
                        "{op:'set_table_cell_style',slide:1,shape:6,row:0,col:1,fill:'1F2937',font_color:'FFFFFF',bold:true,font_size:14,align:'center',vertical_align:'middle'},"
                        "{op:'set_table_cell_borders',slide:1,shape:6,row:0,col:1,borders:{top:{style:'single',size:1.5,color:'1F4E79'},bottom:'none',left:'dotted'}},"
                        "{op:'set_table_cell_margins',slide:1,shape:6,row:0,col:1,margins:{left:0.12,right:0.12,top:0.06,bottom:0.06}},"
                        "{op:'merge_table_cells',slide:1,shape:6,row:0,col:0,row_span:1,col_span:2},"
                        "{op:'set_table_row_height',slide:1,shape:6,row:1,height:0.5},"
                        "{op:'set_table_column_width',slide:1,shape:6,col:1,width:2.2},"
                        "{op:'add_table_row',slide:1,shape:6,row:2,values:['服务费','30'],height:0.5},"
                        "{op:'add_table_column',slide:1,shape:6,col:2,values:['备注','首期'],width:2},"
                        "{op:'delete_table_column',slide:1,shape:6,col:2},"
                        "{op:'set_notes',slide:1,text:'讲稿备注'},"
                        "{op:'set_slide_background',slide:1,color:'F7F9FC'},"
                        "{op:'set_slide_transition',slide:1,effect:'fade',speed:'med'},"
                        "{op:'set_slide_transition',slide:1,effect:'push',direction:'left',speed:'fast'},"
                        "{op:'set_slide_transition',slide:1,effect:'none'},"
                        "{op:'add_textbox',slide:1,text:'补充说明',left:1,top:5,width:6,height:1.2,font_size:16,bold:true},"
                        "{op:'add_shape',slide:1,shape_type:'rounded_rect',text:'关键节点',left:1,top:5,width:3,height:1.2,fill:'E8F1FB',line_color:'2E75B6',font_color:'1F4E79',font_size:16,bold:true},"
                        "{op:'set_shape_position',slide:1,shape:5,left:2,top:4.5,width:4,height:1.4},"
                        "{op:'set_shape_rotation',slide:1,shape:5,rotation:15},"
                        "{op:'set_shape_order',slide:1,shape:5,position:'front'},"
                        "{op:'align_shapes',slide:1,shapes:[2,3,4],align:'top',relative_to:'shapes'},"
                        "{op:'distribute_shapes',slide:1,shapes:[2,3,4],direction:'horizontal'},"
                        "{op:'set_shape_hyperlink',slide:1,shape:5,url:'https://example.com'},"
                        "{op:'add_table',slide:1,headers:['项目','金额'],rows:[['课程',100],['资料',50]],left:0.6,top:4,width:8,height:1.4},"
                        "{op:'add_image',slide:1,image_path:'chart.png',left:9,top:4,width:3,alt:'销售趋势图'},"
                        "{op:'set_picture_crop',slide:1,shape:5,crop:{left:10,right:5,top:2,bottom:3}},"
                        "{op:'replace_picture_image',slide:1,shape:5,image_path:'new-chart.png'},"
                        "{op:'add_slide',title:'下一步计划',bullets:['动作一','动作二'],notes:'补充说明',to:2},"
                        "{op:'duplicate_slide',slide:1,to:3},"
                        "{op:'move_slide',slide:2,to:1},"
                        "{op:'set_slide_hidden',slide:2,hidden:true},"
                        "{op:'delete_shape',slide:1,shape:3},"
                        "{op:'delete_slide',slide:3}]"
                    ),
                    "items": {"type": "object"},
                },
            },
            "required": ["path", "operations"],
            "additionalProperties": False,
        },
    )


def _word_create_tool() -> MCPTool:
    return MCPTool(
        name=WORD_CREATE_TOOL,
        description=(
            "生成 Word(.docx)。传 title 与 blocks；blocks 支持 heading/paragraph/bullet/numbered/"
            "table/page_break/spacer。也可直接传 Markdown 风格 content。默认拒绝覆盖。"
        ),
        input_schema={
            "type": "object",
            "properties": {
                "path": {"type": "string", "description": "输出 .docx 绝对路径或工作区内相对路径"},
                "title": {"type": "string", "description": "文档标题，可空"},
                "content": {"type": "string", "description": "Markdown 风格正文（# 标题、- 列表、1. 编号）"},
                "blocks": {
                    "type": "array",
                    "description": "结构化内容块，兼容 content",
                    "items": {"type": "object"},
                },
                "overwrite": {"type": "boolean", "description": "确认覆盖已有文件"},
            },
            "required": ["path"],
            "additionalProperties": False,
        },
    )


def _ppt_create_tool() -> MCPTool:
    return MCPTool(
        name=PPT_CREATE_TOOL,
        description=(
            "生成 16:9 PowerPoint(.pptx)。slides 每页支持 title/bullets/table/image_path/notes；"
            "image_path 可传 chart_create 生成的 PNG。默认拒绝覆盖。"
        ),
        input_schema={
            "type": "object",
            "properties": {
                "path": {"type": "string", "description": "输出 .pptx 绝对路径或工作区内相对路径"},
                "title": {"type": "string", "description": "封面标题；传了会额外生成封面页"},
                "subtitle": {"type": "string", "description": "封面副标题"},
                "slides": {
                    "type": "array",
                    "description": "正文页：[{title, bullets, table?, image_path?, notes?}]",
                    "items": {"type": "object"},
                },
                "overwrite": {"type": "boolean", "description": "确认覆盖已有文件"},
            },
            "required": ["path", "slides"],
            "additionalProperties": False,
        },
    )


def _chart_create_tool() -> MCPTool:
    return MCPTool(
        name=CHART_CREATE_TOOL,
        description=(
            "把数据画成 PNG 图表。chart_type 支持 bar/line/pie；categories 是横轴标签，"
            "series 是 [{name, values}]。输出路径可直接传给 ppt_create 的 image_path。"
        ),
        input_schema={
            "type": "object",
            "properties": {
                "path": {"type": "string", "description": "输出 .png 绝对路径或工作区内相对路径"},
                "chart_type": {"type": "string", "enum": ["bar", "line", "pie"], "description": "默认 bar"},
                "title": {"type": "string", "description": "图表标题"},
                "categories": {"type": "array", "description": "横轴标签", "items": {}},
                "series": {
                    "type": "array",
                    "description": "[{name:'系列名', values:[...]}]",
                    "items": {"type": "object"},
                },
                "width": {"type": "number", "description": "英寸宽，默认 10"},
                "height": {"type": "number", "description": "英寸高，默认 6"},
                "dpi": {"type": "integer", "description": "清晰度，默认 160"},
                "overwrite": {"type": "boolean", "description": "确认覆盖已有文件"},
            },
            "required": ["path", "categories", "series"],
            "additionalProperties": False,
        },
    )


def _pdf_read_tool() -> MCPTool:
    return MCPTool(
        name=PDF_READ_TOOL,
        description=(
            "读取 PDF 文本与表格。pages 可传 1、'1-5,8' 或数组；返回逐页 text/tables 和汇总 text。"
            "扫描版没有文本层时 is_scanned_hint=true，不要编造发票字段。只读，不需要审批。"
        ),
        input_schema={
            "type": "object",
            "properties": {
                "path": {"type": "string", "description": "PDF 绝对路径或工作区内相对路径"},
                "pages": {"description": "页码：整数、'1-5,8' 或数组；不传读前 max_pages 页"},
                "include_tables": {"type": "boolean", "description": "是否抽表格，默认 true"},
                "pdf_password": {"type": "string", "description": "加密 PDF 的密码，可空"},
                "max_pages": {"type": "integer", "description": "最多页数，默认 100"},
                "max_chars": {"type": "integer", "description": "最多字符数，默认 300000"},
            },
            "required": ["path"],
            "additionalProperties": False,
        },
    )


def _ppt_report_tool() -> MCPTool:
    return MCPTool(
        name=PPT_REPORT_TOOL,
        description=(
            "一次生成经营复盘/汇报 PPT：按 pages 逐页排版，可内嵌 chart 自动生成 PNG 图表，"
            "并用 expected_slides 强制校验总页数。比 ppt_create + chart_create 多轮拼装更稳。"
        ),
        input_schema={
            "type": "object",
            "properties": {
                "path": {"type": "string", "description": "输出 .pptx 绝对路径或工作区内相对路径"},
                "title": {"type": "string", "description": "封面标题；传了会额外生成封面页"},
                "subtitle": {"type": "string", "description": "封面副标题"},
                "pages": {
                    "type": "array",
                    "description": (
                        "正文页：[{title, bullets, chart?, table?, notes?}]。"
                        "chart={chart_type,title,categories,series}，工具会生成 PNG 并插入本页。"
                    ),
                    "items": {"type": "object"},
                },
                "expected_slides": {
                    "type": "integer",
                    "description": "期望总页数，含封面；不一致直接报错，避免交少页。",
                },
                "overwrite": {"type": "boolean", "description": "确认覆盖已有文件"},
            },
            "required": ["path", "pages"],
            "additionalProperties": False,
        },
    )


def _pdf_batch_tool() -> MCPTool:
    return MCPTool(
        name=PDF_BATCH_TOOL,
        description=(
            "批量读取 PDF 文本：传 paths 数组或 directory+pattern，一次返回每个文件的正文、"
            "页数、扫描件提示、发票常见字段（发票号/金额/税额/日期/购买方）和跨文件合计。只读，不需要审批。"
        ),
        input_schema={
            "type": "object",
            "properties": {
                "paths": {
                    "type": "array",
                    "description": "PDF 路径数组；与 directory 二选一",
                    "items": {"type": "string"},
                },
                "directory": {"type": "string", "description": "PDF 所在目录；与 paths 二选一"},
                "pattern": {"type": "string", "description": "目录内匹配规则，默认 *.pdf"},
                "limit": {"type": "integer", "description": "最多读取文件数，默认 50，上限 100"},
                "max_pages_per_file": {"type": "integer", "description": "每个文件最多读几页，默认 5"},
                "max_chars_per_file": {"type": "integer", "description": "每个文件最多返回字符数，默认 5000"},
                "include_invoice_hints": {
                    "type": "boolean",
                    "description": "是否抽取发票常见字段，默认 true",
                },
            },
            "additionalProperties": False,
        },
    )


async def _content_plan(arguments: dict[str, Any]) -> dict[str, Any]:
    """校验 8 账号选题矩阵并补齐排期。

    这个入口只做“结构化规划”的可验证收口：账号数、选题数、主题唯一性、
    每条钩子/口播结构/配图要求/发布时间是否齐全。它不替模型编选题，
    避免把模板文案冒充真实内容规划。
    """
    accounts = arguments.get("accounts")
    topics = arguments.get("topics")
    if not isinstance(accounts, list) or not accounts:
        return {"tool": CONTENT_PLAN_TOOL, "ok": False, "error": "accounts 必须是非空数组"}
    if not isinstance(topics, list) or not topics:
        return {"tool": CONTENT_PLAN_TOOL, "ok": False, "error": "topics 必须是非空数组"}
    if len(accounts) != len(topics):
        return {
            "tool": CONTENT_PLAN_TOOL,
            "ok": False,
            "error": f"账号数与选题数不一致: accounts={len(accounts)} topics={len(topics)}",
        }
    plan: list[dict[str, Any]] = []
    seen_topics: set[str] = set()
    seen_accounts: set[str] = set()
    for index, item in enumerate(topics):
        if not isinstance(item, dict):
            return {"tool": CONTENT_PLAN_TOOL, "ok": False, "error": f"topics[{index}] 不是对象"}
        account = str(item.get("account") or accounts[index]).strip()
        topic = str(item.get("topic") or item.get("title") or "").strip()
        hook = str(item.get("hook") or "").strip()
        structure = str(item.get("structure") or "").strip()
        image = str(item.get("image") or item.get("image_requirement") or "").strip()
        publish_time = str(item.get("publish_time") or item.get("time") or "").strip()
        if not topic:
            return {"tool": CONTENT_PLAN_TOOL, "ok": False, "error": f"topics[{index}] 缺 topic"}
        if not hook:
            return {"tool": CONTENT_PLAN_TOOL, "ok": False, "error": f"topics[{index}] 缺 hook"}
        if not structure:
            return {"tool": CONTENT_PLAN_TOOL, "ok": False, "error": f"topics[{index}] 缺 structure"}
        if not image:
            return {"tool": CONTENT_PLAN_TOOL, "ok": False, "error": f"topics[{index}] 缺 image"}
        key = re.sub(r"\s+", "", topic).lower()
        if key in seen_topics:
            return {"tool": CONTENT_PLAN_TOOL, "ok": False, "error": f"选题重复: {topic}"}
        if account in seen_accounts:
            return {"tool": CONTENT_PLAN_TOOL, "ok": False, "error": f"账号重复: {account}"}
        seen_topics.add(key)
        seen_accounts.add(account)
        plan.append(
            {
                "account": account,
                "topic": topic,
                "hook": hook,
                "structure": structure,
                "image": image,
                "publish_time": publish_time or f"第{index + 1}天 19:00",
                "status": "待发布",
            }
        )
    return {
        "tool": CONTENT_PLAN_TOOL,
        "ok": True,
        "accounts_count": len(accounts),
        "topics_count": len(plan),
        "unique_topics": len(seen_topics),
        "plan": plan,
        "message": "8 账号选题矩阵校验通过，可写入排期表。",
    }


def _content_plan_tool() -> MCPTool:
    return MCPTool(
        name=CONTENT_PLAN_TOOL,
        description=(
            "校验 8 账号内容矩阵：账号数、选题数、主题唯一性，以及每条选题的钩子、"
            "口播结构、配图要求、发布时间是否齐全；返回可直接写排期表的结构化 plan。"
            "它不替模型编选题，只负责把内容规划收口成可验收结构。"
        ),
        input_schema={
            "type": "object",
            "properties": {
                "accounts": {
                    "type": "array",
                    "description": "账号名数组，如 8 个矩阵账号",
                    "items": {"type": "string"},
                },
                "topics": {
                    "type": "array",
                    "description": (
                        "每个账号一条选题：[{account,topic,hook,structure,image,publish_time}]；"
                        "account 可省略，按 accounts 顺序对应"
                    ),
                    "items": {"type": "object"},
                },
                "theme": {"type": "string", "description": "本周主题，可选"},
            },
            "required": ["accounts", "topics"],
            "additionalProperties": False,
        },
    )


_TOOL_DEFS: tuple[tuple[MCPTool, Callable[[dict[str, Any]], Awaitable[dict[str, Any]]]], ...] = (
    (_excel_read_tool(), _excel_read),
    (_excel_aggregate_tool(), _excel_aggregate),
    (_excel_report_tool(), _excel_report),
    (_excel_filter_write_tool(), _excel_filter_write),
    (_excel_edit_tool(), _excel_edit),
    (_excel_write_tool(), _excel_write),
    (_word_read_tool(), _word_read),
    (_word_create_tool(), _word_create),
    (_word_edit_tool(), _word_edit),
    (_ppt_create_tool(), _ppt_create),
    (_ppt_read_tool(), _ppt_read),
    (_ppt_edit_tool(), _ppt_edit),
    (_ppt_report_tool(), _ppt_report),
    (_chart_create_tool(), _chart_create),
    (_pdf_read_tool(), _pdf_read),
    (_pdf_batch_tool(), _pdf_batch_read),
    (_content_plan_tool(), _content_plan),
)


def setup_office_skill_tools() -> int:
    """注册十七个 Office 高层工具，返回成功注册数（幂等，失败降级）。"""
    count = 0
    for tool, handler in _TOOL_DEFS:
        try:
            if register_external_tool(tool, handler):
                count += 1
        except Exception as exc:  # noqa: BLE001 - 单工具失败不影响其余
            logger.warning("[office-skill] 注册失败 %s: %s", tool.name, exc)
    logger.info("[office-skill] 工具注册完成: %d/%d", count, len(_TOOL_DEFS))
    return count


__all__ = [
    "EXCEL_READ_TOOL",
    "EXCEL_AGGREGATE_TOOL",
    "EXCEL_WRITE_TOOL",
    "EXCEL_EDIT_TOOL",
    "EXCEL_REPORT_TOOL",
    "EXCEL_FILTER_TOOL",
    "WORD_CREATE_TOOL",
    "WORD_READ_TOOL",
    "WORD_EDIT_TOOL",
    "PPT_CREATE_TOOL",
    "PPT_READ_TOOL",
    "PPT_EDIT_TOOL",
    "PPT_REPORT_TOOL",
    "CHART_CREATE_TOOL",
    "PDF_READ_TOOL",
    "PDF_BATCH_TOOL",
    "CONTENT_PLAN_TOOL",
    "OFFICE_READ_TOOLS",
    "OFFICE_WRITE_TOOLS",
    "OFFICE_ALL_TOOLS",
    "setup_office_skill_tools",
]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
