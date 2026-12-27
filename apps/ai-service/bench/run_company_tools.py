# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""公司真实任务工具基线：真实模型 + 真实 MCP 工具跑分。

不 mock 模型，不 mock 工具；每个任务都经 ``/api/llm/complete`` 拿真实
``tool_calls``，再经 ``/api/mcp/tools/call`` 执行，最后对磁盘产物做校验。

用法：
    python -m bench.run_company_tools --task-ids office-fee-reconcile-09
    python -m bench.run_company_tools --categories office --out bench/reports/company-office.json
"""

from __future__ import annotations

import argparse
import json
import os
import time
import urllib.error
import urllib.request
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from bench.company_task_checks import check_task
from bench.company_task_fixtures import BLOCKED_TASKS, TASK_FIXTURES

SERVICE_ROOT = Path(__file__).resolve().parents[1]
BENCH_ROOT = Path(__file__).resolve().parent
DEFAULT_TASKS = BENCH_ROOT / "tasks_company_tools_v1.json"
DEFAULT_WORK_ROOT = Path(r"C:\IHUI-AI\.tmp\company-bench")
DEFAULT_JWT = Path(r"D:\IHUI-Work\ma-api\.tmp\jwt-long.txt")

# 题库里的“人类说法”到真实工具名；跑分时两套名字都认。
TOOL_ALIASES: dict[str, str] = {
    "file_write": "write_file",
    "file_list": "list_files",
    "file_move": "move_file",
    "shell": "run_command",
    "browser_open": "browser_new_tab",
    "browser_snapshot": "browser_page_snapshot",
    "desktop_launch": "computer_active_window",
    "desktop_click": "computer_mouse_click",
    "audio_transcribe": "audio_transcription",
}

# 第一轮只跑 Office 两题，输入用数据库导出的真实数据，不造样本。
OFFICE_FIXTURES: dict[str, dict[str, Any]] = {
    "office-fee-reconcile-09": {
        "files": {"payments": DEFAULT_WORK_ROOT / "缴费流水_139.xlsx"},
        "hint": "缴费流水源表 139 条，金额合计 107929.72；报名记录在 报名记录_97.xlsx。",
    },
    "office-attendance-10": {
        "files": {"attendance": DEFAULT_WORK_ROOT / "出勤记录_2458.xlsx"},
        "hint": "出勤源表 2458 条、48 名学生、9 个班级；状态 present/absent/leave 分别对应出勤/缺勤/请假。",
    },
    "office-word-contract-11": {
        "files": {"template": DEFAULT_WORK_ROOT / "培训服务合同模板.docx"},
        "hint": "先用 word_read 读模板，再按模板条款生成合同；金额同时写大写和小写，主体与日期保留占位。",
        "extra_tools": ["word_read", "word_create"],
    },
    "office-ppt-review-12": {
        "files": {"summary": DEFAULT_WORK_ROOT / "季度复盘数据.xlsx"},
        "hint": (
            "季度复盘数据.xlsx 含关键指标、月度缴费、班型缴费、月度报名、月度出勤、班型出勤六张表，"
            "全部来自公司真实数据。用 ppt_report 一次生成总页数严格等于 12 页的 PPT（含封面，"
            "不要再额外加总结页），并在正文放 3 张图表；趋势用月度缴费，结构用班型缴费，"
            "出勤用月度出勤。每页结论最多两行。"
        ),
        "extra_tools": ["excel_read", "excel_aggregate", "ppt_report", "ppt_create", "chart_create"],
    },
    "office-pdf-invoice-13": {
        "directories": {"invoices": DEFAULT_WORK_ROOT / "发票PDF"},
        "hint": (
            "发票PDF 目录有 20 张文本层发票。优先用 pdf_batch_read 一次读目录，"
            "再按 invoice_hints 的发票号码、金额、税额、开票日期、购买方写台账；金额保留两位小数。"
        ),
        "extra_tools": ["pdf_batch_read", "excel_write"],
    },
}
INVOICE_EXPECTED = DEFAULT_WORK_ROOT / "发票PDF" / "expected_invoices.json"
FIXTURES: dict[str, dict[str, Any]] = {**OFFICE_FIXTURES, **TASK_FIXTURES}


class DirectAgnesClient:
    """直连 Agnes 的 OpenAI 兼容端点；MCP 工具仍走 IHUI 8825。"""

    def __init__(
        self,
        base_url: str,
        jwt: str,
        direct_base: str,
        direct_key: str,
        direct_model: str,
        interval_s: float = 0.0,
        direct_secret: str = "",
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.jwt = jwt
        self.timeout = 600.0
        self.tool_timeout = 900.0
        self.interval_s = interval_s
        self._last_complete_at = 0.0
        self.direct_base = direct_base.rstrip("/")
        self.direct_key = direct_key
        self.direct_model = direct_model
        self.direct_secret = direct_secret

    def call_tool(self, name: str, arguments: dict[str, Any]) -> dict[str, Any]:
        return self._post("/api/mcp/tools/call", {"name": name, "arguments": arguments}, timeout=self.tool_timeout)

    def tools(self) -> list[dict[str, Any]]:
        return list(self._get("/api/mcp/tools").get("tools") or [])

    def _post(self, path: str, payload: dict[str, Any], timeout: float | None = None) -> dict[str, Any]:
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        req = urllib.request.Request(
            f"{self.base_url}{path}",
            data=data,
            headers={"Authorization": f"Bearer {self.jwt}", "Content-Type": "application/json; charset=utf-8"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=timeout or self.timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))

    def _get(self, path: str) -> dict[str, Any]:
        req = urllib.request.Request(
            f"{self.base_url}{path}", headers={"Authorization": f"Bearer {self.jwt}"}, method="GET"
        )
        with urllib.request.urlopen(req, timeout=self.timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))

    def complete(self, payload: dict[str, Any]) -> dict[str, Any]:
        if self.interval_s > 0:
            elapsed = time.time() - self._last_complete_at
            if self._last_complete_at and elapsed < self.interval_s:
                time.sleep(self.interval_s - elapsed)
        self._last_complete_at = time.time()
        body = dict(payload)
        body["model"] = self.direct_model
        data = json.dumps(body, ensure_ascii=False).encode("utf-8")
        headers = {
            "Authorization": f"Bearer {self.direct_key}",
            "Content-Type": "application/json; charset=utf-8",
        }
        if self.direct_secret:
            headers["X-Api-Secret"] = self.direct_secret
        req = urllib.request.Request(
            f"{self.direct_base}/chat/completions",
            data=data,
            headers=headers,
            method="POST",
        )
        last_error: Exception | None = None
        for attempt in range(3):
            try:
                with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                    raw = json.loads(resp.read().decode("utf-8"))
                break
            except urllib.error.HTTPError as exc:
                detail = exc.read().decode("utf-8", errors="replace")[:2000]
                last_error = RuntimeError(f"HTTP {exc.code}: {detail}")
                if exc.code not in {429, 500, 502, 503, 504}:
                    raise last_error from exc
            except (urllib.error.URLError, TimeoutError, OSError) as exc:
                last_error = RuntimeError(f"网络异常: {exc}")
            if attempt < 2:
                time.sleep(5 if attempt == 0 else 15)
        else:
            raise last_error or RuntimeError("模型调用失败")
        choice = (raw.get("choices") or [{}])[0]
        message = choice.get("message") or {}
        return {
            "content": message.get("content") or "",
            "tool_calls": message.get("tool_calls") or [],
            "usage": raw.get("usage") or {},
            "finish_reason": choice.get("finish_reason"),
        }


class ApiClient:
    def __init__(self, base_url: str, jwt: str, timeout: float = 180.0, interval_s: float = 0.0) -> None:
        self.base_url = base_url.rstrip("/")
        self.jwt = jwt
        self.timeout = timeout
        self.tool_timeout = max(timeout, 900.0)
        self.interval_s = interval_s
        self._last_complete_at = 0.0

    def _post(self, path: str, payload: dict[str, Any], timeout: float | None = None) -> dict[str, Any]:
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        req = urllib.request.Request(
            f"{self.base_url}{path}",
            data=data,
            headers={
                "Authorization": f"Bearer {self.jwt}",
                "Content-Type": "application/json; charset=utf-8",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout or self.timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            body = exc.read().decode("utf-8", errors="replace")[:2000]
            raise RuntimeError(f"HTTP {exc.code}: {body}") from exc

    def _get(self, path: str) -> dict[str, Any]:
        req = urllib.request.Request(
            f"{self.base_url}{path}",
            headers={"Authorization": f"Bearer {self.jwt}"},
            method="GET",
        )
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            body = exc.read().decode("utf-8", errors="replace")[:2000]
            raise RuntimeError(f"HTTP {exc.code}: {body}") from exc

    def complete(self, payload: dict[str, Any]) -> dict[str, Any]:
        if self.interval_s > 0:
            elapsed = time.time() - self._last_complete_at
            if self._last_complete_at and elapsed < self.interval_s:
                time.sleep(self.interval_s - elapsed)
        self._last_complete_at = time.time()
        return self._post("/api/llm/complete", payload)

    def call_tool(self, name: str, arguments: dict[str, Any]) -> dict[str, Any]:
        return self._post("/api/mcp/tools/call", {"name": name, "arguments": arguments}, timeout=self.tool_timeout)

    def tools(self) -> list[dict[str, Any]]:
        return list(self._get("/api/mcp/tools").get("tools") or [])


def _read_env_value(name: str) -> str:
    for line in (SERVICE_ROOT / ".env").read_text(encoding="utf-8").splitlines():
        if line.startswith(f"{name}="):
            return line.split("=", 1)[1].strip().strip('"').strip("'")
    return ""


def _provider_config(name: str) -> dict[str, Any]:
    raw = _read_env_value("LLM_PROVIDERS")
    if not raw:
        return {}
    try:
        providers = json.loads(raw)
    except ValueError:
        return {}
    value = providers.get(name) if isinstance(providers, dict) else {}
    return value if isinstance(value, dict) else {}


def _load_tasks(path: Path) -> list[dict[str, Any]]:
    doc = json.loads(path.read_text(encoding="utf-8"))
    return list(doc.get("tasks") or [])


def _sanitize_tool_schema(value: Any) -> Any:
    """把响应脱敏误伤后的 "***" 恢复成可用 JSON Schema。

    `/api/mcp/tools` 的 schema 里 `spreadsheet_token` 会被全局响应脱敏打成
    `"***"`，OpenAI 兼容模型会报 `properties.spreadsheet_token is not of type
    object`。schema 不是业务数据，这里做兜底；服务端也已跳过该端点的脱敏。
    """
    if isinstance(value, list):
        return [_sanitize_tool_schema(item) for item in value]
    if isinstance(value, dict):
        result: dict[str, Any] = {}
        for key, item in value.items():
            if key == "properties" and isinstance(item, dict):
                result[key] = {
                    prop: (prop_value if isinstance(prop_value, dict) else {"type": "string"})
                    for prop, prop_value in item.items()
                }
            else:
                result[key] = _sanitize_tool_schema(item)
        return result
    return value


def _to_openai_tool(tool: dict[str, Any]) -> dict[str, Any]:
    return {
        "type": "function",
        "function": {
            "name": tool["name"],
            "description": tool.get("description") or "",
            "parameters": _sanitize_tool_schema(
                tool.get("input_schema") or {"type": "object", "properties": {}}
            ),
        },
    }


def _safe_json(value: str, fallback: Any) -> Any:
    try:
        return json.loads(value)
    except (TypeError, ValueError):
        return fallback


def _tool_text(result: dict[str, Any], max_chars: int = 20_000) -> str:
    text = json.dumps(result, ensure_ascii=False)
    if len(text) > max_chars:
        text = text[:max_chars] + "…[工具结果已截断]"
    return text


def _tool_names_for_task(task: dict[str, Any], available: set[str]) -> list[str]:
    names: set[str] = set()
    for raw in task.get("required_tools") or []:
        names.add(TOOL_ALIASES.get(str(raw), str(raw)))
    # 任务必备的落盘/读文件和 Office 辅助入口；不把 259 个工具全塞进上下文。
    names.update({"write_file", "read_file", "list_files"})
    fixture = FIXTURES.get(str(task.get("id"))) or {}
    names.update(str(x) for x in fixture.get("extra_tools") or [])
    if task.get("id") in FIXTURES:
        names.update({"excel_read", "excel_aggregate", "excel_write", "excel_report", "excel_filter_write"})
    return sorted(names & available)


def _check_workbook(path: Path) -> dict[str, Any]:
    if not path.is_file():
        return {"ok": False, "reason": "文件不存在"}
    try:
        from openpyxl import load_workbook

        wb = load_workbook(str(path), data_only=True, read_only=True)
        ws = wb.active
        rows = list(ws.iter_rows(values_only=True))
        sheet_count = len(wb.sheetnames)
        wb.close()
        return {"ok": True, "sheets": sheet_count, "rows": len(rows), "size": path.stat().st_size}
    except Exception as exc:  # noqa: BLE001 - 校验失败要写入报告
        return {"ok": False, "reason": f"打不开: {exc}"}


def _collect_numbers(path: Path) -> list[float]:
    try:
        from openpyxl import load_workbook

        wb = load_workbook(str(path), data_only=True, read_only=True)
        numbers: list[float] = []
        for ws in wb.worksheets:
            for row in ws.iter_rows(values_only=True):
                for value in row:
                    if isinstance(value, (int, float)):
                        numbers.append(float(value))
        wb.close()
        return numbers
    except Exception:  # noqa: BLE001
        return []


def _formula_count(path: Path) -> int:
    try:
        from openpyxl import load_workbook

        wb = load_workbook(str(path), data_only=False, read_only=False)
        count = 0
        for ws in wb.worksheets:
            for row in ws.iter_rows():
                for cell in row:
                    if cell.data_type == "f":
                        count += 1
        wb.close()
        return count
    except Exception:  # noqa: BLE001
        return 0


def _money_format_count(path: Path) -> int:
    try:
        from openpyxl import load_workbook

        wb = load_workbook(str(path), data_only=True, read_only=False)
        count = 0
        for ws in wb.worksheets:
            for row in ws.iter_rows():
                for cell in row:
                    if isinstance(cell.value, (int, float)) and "0.00" in (cell.number_format or ""):
                        count += 1
        wb.close()
        return count
    except Exception:  # noqa: BLE001
        return 0


def _sheet_rows(path: Path, required_headers: set[str] | None = None) -> list[list[Any]]:
    """返回第一张表头包含 required_headers 的工作表全部行；找不到返回空。"""
    try:
        from openpyxl import load_workbook

        wb = load_workbook(str(path), data_only=True, read_only=True)
        best: list[list[Any]] = []
        for ws in wb.worksheets:
            rows = list(ws.iter_rows(values_only=True))
            if not rows:
                continue
            headers = {str(x).strip() for x in rows[0] if x is not None}
            if required_headers and not (required_headers <= headers):
                continue
            if len(rows) > len(best):
                best = rows
        wb.close()
        return best
    except Exception:  # noqa: BLE001
        return []


def _sum_column(rows: list[list[Any]], header: str) -> float:
    if not rows:
        return 0.0
    headers = [str(x).strip() if x is not None else "" for x in rows[0]]
    if header not in headers:
        return 0.0
    idx = headers.index(header)
    total = 0.0
    for row in rows[1:]:
        value = row[idx] if idx < len(row) else None
        if isinstance(value, (int, float)):
            total += float(value)
    return round(total, 2)


def _num(value: Any) -> float | None:
    if isinstance(value, (int, float)):
        return float(value)
    text = str(value or "").replace("￥", "").replace("¥", "").replace(",", "").strip()
    try:
        return float(text)
    except ValueError:
        return None


def _artifact_checks(
    task_id: str,
    work_dir: Path,
    calls: list[dict[str, Any]] | None = None,
    final_answer: str = "",
) -> list[dict[str, Any]]:
    if task_id not in OFFICE_FIXTURES:
        return check_task(task_id, work_dir, calls, final_answer)
    if task_id == "office-fee-reconcile-09":
        path = work_dir / "缴费对账.xlsx"
        info = _check_workbook(path)
        detail_rows = _sheet_rows(path, {"金额", "学生"}) if info["ok"] else []
        detail_count = max(0, len(detail_rows) - 1)
        total = _sum_column(detail_rows, "金额")
        formulas = _formula_count(path) if info["ok"] else 0
        money_cells = _money_format_count(path) if info["ok"] else 0
        return [
            {"name": "缴费对账.xlsx 存在且可打开", "ok": bool(info["ok"])},
            {"name": "明细表含 139 条流水", "ok": detail_count == 139},
            {"name": "明细金额合计 107929.72", "ok": abs(total - 107929.72) < 0.01},
            {"name": "金额单元格有两位小数格式", "ok": money_cells > 0},
            {"name": "工作簿含 Excel 公式可复核", "ok": formulas > 0},
        ]
    if task_id == "office-attendance-10":
        report = work_dir / "出勤月报.xlsx"
        absent = work_dir / "缺勤清单.xlsx"
        report_info = _check_workbook(report)
        absent_info = _check_workbook(absent)
        report_rows = _sheet_rows(report, {"月份", "出勤计次", "缺勤计次", "请假计次"})
        if not report_rows:
            report_rows = _sheet_rows(report, {"月份", "出勤次数", "缺勤次数", "请假次数"})
        if not report_rows:
            report_rows = _sheet_rows(report, {"月份", "出勤人次", "缺勤人次", "请假人次"})
        absent_rows = _sheet_rows(absent, {"日期", "学生", "班级"}) if absent_info["ok"] else []

        def _sum_any(rows: list[list[Any]], names: tuple[str, ...]) -> float:
            for n in names:
                value = _sum_column(rows, n)
                if value:
                    return value
            return 0.0

        expected = round(
            _sum_any(report_rows, ("出勤计次", "出勤次数", "出勤人次"))
            + _sum_any(report_rows, ("缺勤计次", "缺勤次数", "缺勤人次"))
            + _sum_any(report_rows, ("请假计次", "请假次数", "请假人次")),
            2,
        )
        absent_count = _sum_any(report_rows, ("缺勤计次", "缺勤次数", "缺勤人次"))
        absent_detail_count = max(0, len(absent_rows) - 1)
        return [
            {"name": "出勤月报.xlsx 存在且可打开", "ok": bool(report_info["ok"])},
            {"name": "缺勤清单.xlsx 存在且可打开", "ok": bool(absent_info["ok"])},
            {"name": "月报应到人次合计 2458", "ok": abs(expected - 2458) < 0.01},
            {"name": "月报缺勤人次合计 307", "ok": abs(absent_count - 307) < 0.01},
            {"name": "缺勤清单含 307 条明细", "ok": absent_detail_count == 307},
        ]
    if task_id == "office-word-contract-11":
        path = work_dir / "培训服务合同.docx"
        if not path.is_file():
            return [{"name": "培训服务合同.docx 存在", "ok": False}]
        try:
            from docx import Document

            doc = Document(str(path))
            text = "\n".join(p.text for p in doc.paragraphs)
            table_text = "\n".join(cell.text for table in doc.tables for row in table.rows for cell in row.cells)
            full = text + "\n" + table_text
            keywords = ["培训服务合同", "服务内容", "付款", "违约", "保密"]
            has_uppercase = any(ch in full for ch in "壹贰叁肆伍陆柒捌玖拾佰仟万")
            has_money = any(token in full for token in ("元", "￥", "¥"))
            placeholders = "____" in full or "____年" in full
            return [
                {"name": "培训服务合同.docx 存在且可打开", "ok": True},
                {"name": "包含合同必备条款", "ok": all(k in full for k in keywords)},
                {"name": "金额大写与小写同时出现", "ok": has_uppercase and has_money},
                {"name": "正文段落不少于 15 段", "ok": len([p for p in doc.paragraphs if p.text.strip()]) >= 15},
                {"name": "含付款节点表格", "ok": len(doc.tables) >= 1},
                {"name": "主体/日期留占位标记", "ok": placeholders},
            ]
        except Exception as exc:  # noqa: BLE001
            return [{"name": "培训服务合同.docx 可打开", "ok": False, "reason": str(exc)}]
    if task_id == "office-ppt-review-12":
        path = work_dir / "季度复盘.pptx"
        if not path.is_file():
            return [{"name": "季度复盘.pptx 存在", "ok": False}]
        try:
            from pptx import Presentation

            prs = Presentation(str(path))
            slide_count = len(prs.slides)
            picture_count = sum(
                1
                for slide in prs.slides
                for shape in slide.shapes
                if getattr(shape, "shape_type", None) == 13
            )
            long_bullets = 0
            for slide in prs.slides:
                for shape in slide.shapes:
                    if not getattr(shape, "has_text_frame", False):
                        continue
                    bullets = [
                        p for p in shape.text_frame.paragraphs if p.text.strip().startswith("•")
                    ]
                    if len(bullets) > 2:
                        long_bullets += 1
            return [
                {"name": "季度复盘.pptx 存在且可打开", "ok": True},
                {"name": "总页数为 12 页", "ok": slide_count == 12},
                {"name": "含至少 3 张图表", "ok": picture_count >= 3},
                {"name": "每页结论不超过两行", "ok": long_bullets == 0},
            ]
        except Exception as exc:  # noqa: BLE001
            return [{"name": "季度复盘.pptx 可打开", "ok": False, "reason": str(exc)}]
    if task_id == "office-pdf-invoice-13":
        path = work_dir / "发票台账.xlsx"
        info = _check_workbook(path)
        rows = _sheet_rows(path, {"发票号码", "金额", "税额"}) if info["ok"] else []
        headers = [str(x).strip() if x is not None else "" for x in rows[0]] if rows else []
        data = [dict(zip(headers, row, strict=False)) for row in rows[1:]] if rows else []
        data = [
            row
            for row in data
            if str(row.get("发票号码") or "").strip().isdigit()
            and len(str(row.get("发票号码") or "").strip()) == 12
        ]
        expected = json.loads(INVOICE_EXPECTED.read_text(encoding="utf-8")) if INVOICE_EXPECTED.is_file() else []
        by_number = {str(item.get("发票号码")): item for item in data}
        matched = 0
        for item in expected:
            row = by_number.get(str(item["invoice_number"]))
            if row and abs((_num(row.get("金额")) or -1) - float(item["amount"])) < 0.01:
                matched += 1
        return [
            {"name": "发票台账.xlsx 存在且可打开", "ok": bool(info["ok"])},
            {"name": "台账含 20 张发票", "ok": max(0, len(data)) == 20},
            {"name": "发票号唯一无重复", "ok": len({str(row.get('发票号码') or '') for row in data}) == 20},
            {"name": "发票号与 PDF 原文一一对应", "ok": len(by_number) == 20 and all(str(x['invoice_number']) in by_number for x in expected)},
            {"name": "金额与 PDF 原文一致", "ok": matched == 20},
            {"name": "金额单元格两位小数", "ok": (_money_format_count(path) if info["ok"] else 0) > 0},
        ]
    return [{"name": "按任务验收清单人工复核", "ok": False}]


def _required_tools(task: dict[str, Any]) -> set[str]:
    return {TOOL_ALIASES.get(str(x), str(x)) for x in task.get("required_tools") or []}


def _missing_required_tools(task: dict[str, Any], used: set[str]) -> list[str]:
    """返回尚未成功调用的必需工具；用于模型提前收尾时把它拉回工具轨道。"""
    required = _required_tools(task)
    browser_aliases = {"browser_navigate", "browser_new_tab"}
    if browser_aliases & required and browser_aliases & used:
        required -= browser_aliases
    missing = sorted(required - used)
    for group in task.get("required_tools_any") or []:
        alternatives = {TOOL_ALIASES.get(str(x), str(x)) for x in group}
        if alternatives and not (alternatives & used):
            missing.append("|".join(sorted(alternatives)))
    return missing


def _tool_chain_ok(task: dict[str, Any], used: set[str]) -> bool:
    required = _required_tools(task)
    # 浏览器入口有两种等价实现：旧 navigate 与新标签 new_tab。题目只要求
    # “打开页面”，不能因为模型选了另一种同样真实的入口就判工具链失败。
    browser_aliases = {"browser_navigate", "browser_new_tab"}
    if browser_aliases & required and browser_aliases & used:
        required -= browser_aliases
    if required and not required <= used:
        return False
    for group in task.get("required_tools_any") or []:
        alternatives = {TOOL_ALIASES.get(str(x), str(x)) for x in group}
        if alternatives and not (alternatives & used):
            return False
    return True


def _run_one(
    client: ApiClient,
    task: dict[str, Any],
    work_dir: Path,
    tool_schemas: dict[str, dict[str, Any]],
    model: str,
    max_turns: int,
    max_tokens: int = 8192,
) -> dict[str, Any]:
    task_id = str(task["id"])
    fixture = FIXTURES.get(task_id) or {}
    files = fixture.get("files") or {}
    directories = fixture.get("directories") or {}
    prompt = str(task["prompt"])
    if files:
        prompt += "\n\n输入文件：\n" + "\n".join(f"- {name}: {path}" for name, path in files.items())
    if directories:
        prompt += "\n\n输入目录：\n" + "\n".join(f"- {name}: {path}" for name, path in directories.items())
    if fixture.get("hint"):
        prompt += f"\n数据提示：{fixture['hint']}"
    if task.get("category") == "feishu":
        prompt += "\n飞书工具统一传 connector_key='feishu:local-test'，否则会命中只读能力清单拒绝。"
    artifacts = [str(x) for x in task.get("required_artifacts") or []]
    if artifacts:
        prompt += (
            "\n交付物文件名必须一字不差：" + "、".join(artifacts)
            + "。金额合计/核对单元格必须用 Excel 公式，不能只写死数值。"
        )
    prompt += f"\n\n产物目录：{work_dir}\n所有交付物必须真实写到这个目录，不要只回复方案。"

    system = (
        "你是 IHUI-AI 的公司任务执行助手。必须真实调用提供的工具完成工作，不能编造文件、数字或执行结果。"
        "大表统计优先用 excel_aggregate，不要一次读几千行。要做多页报表（明细+汇总+总览）优先用 "
        "excel_report 一次生成；只筛清单用 excel_filter_write。需要明细表时给 excel_aggregate "
        "传 detail=true，拿 detail_rows 直接写 excel_write。"
        "不要用 Excel 工具冒充视频编辑、字幕、图片批处理或文件移动；缺少工具时如实说明阻塞。"
        "浏览器题优先用 browser_extract_text 抓正文（默认 main、6000 字符上限），一次调用就能拿全页文本；"
        "每个浏览器任务先用 browser_new_tab 新建标签页，禁止复用上一个任务的旧标签；"
        "只有需要节点结构时才用 browser_extract_dom，且 maxNodes<=80，禁止一次拉取整页 800+ 节点把上下文撑爆。"
        "任何测试假设都必须在交付物里标注；不能把假设写成生产事实，也不能编造客户、工资、作业分数。"
        "任务说明里的数据提示是硬约束：提示要求 write_file、run_command 或其他工具必须调用的，不能拿已有的 Word/Excel/说明文字代替；"
        "提示要求第一张表是某张明细表时，excel_write 的 sheets 顺序必须照办；材料清单必须单独落盘。"
        "交付物文件名必须与用户要求完全一致。工具报错时要修正参数重试；完成后用一句中文说明产物文件名和关键数字。"
    )
    available = set(tool_schemas)
    tool_names = _tool_names_for_task(task, available)
    tools = [_to_openai_tool(tool_schemas[name]) for name in tool_names]

    messages: list[dict[str, Any]] = [
        {"role": "system", "content": system},
        {"role": "user", "content": prompt},
    ]
    calls: list[dict[str, Any]] = []
    usage_total = {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0}
    started = time.time()
    final_answer = ""
    error = ""

    for _turn in range(max_turns):
        payload = {
            "model": model,
            "messages": messages,
            "temperature": 0.2,
            "max_tokens": max_tokens,
        }
        if tools:
            payload["tools"] = tools
            # 2026-12-02 实证：Trae Agent 模式在复杂任务上会绕过网关 JSON 协议，
            # 直接用自己的 Shell/Write 内置工具。首轮强制 required 可把模型拉回
            # “先输出一个函数调用”的轨道；拿到工具结果后恢复 auto，允许正常收尾。
            payload["tool_choice"] = "required" if _turn == 0 else "auto"
        try:
            response = client.complete(payload)
        except Exception as exc:  # noqa: BLE001 - 单题失败不能中断整轮
            error = f"模型调用失败: {exc}"
            break
        usage = response.get("usage") or {}
        for key in usage_total:
            if isinstance(usage.get(key), (int, float)):
                usage_total[key] += int(usage[key])
        tool_calls = response.get("tool_calls") or []
        content = response.get("content") or ""
        if tool_calls:
            messages.append({"role": "assistant", "content": content, "tool_calls": tool_calls})
            for call in tool_calls:
                name = str((call.get("function") or {}).get("name") or call.get("name") or "")
                raw_args = (call.get("function") or {}).get("arguments") or call.get("arguments") or "{}"
                args = _safe_json(raw_args, {}) if isinstance(raw_args, str) else raw_args
                if not isinstance(args, dict):
                    args = {}
                # 模型常把交付物写成相对文件名（如 `竞品定价对比.md`），
                # 而 MCP 的写盘白名单只看绝对路径；在跑分器里统一按本题目录补全，
                # 避免“模型写对了文件名却被白名单判失败”的假失败。
                if name in {"write_file", "read_file", "list_files", "move_file"}:
                    for key in ("path", "source", "destination"):
                        value = args.get(key)
                        if isinstance(value, str) and value and not os.path.isabs(value):
                            args[key] = str(work_dir / value)
                record: dict[str, Any] = {"name": name, "arguments": args, "ok": False}
                if name not in available:
                    record["error"] = f"工具不可用: {name}"
                else:
                    try:
                        result = client.call_tool(name, args)
                        record["ok"] = bool(result.get("ok")) if "ok" in result else True
                        record["result_preview"] = _tool_text(result, 1200)
                        messages.append(
                            {
                                "role": "tool",
                                "tool_call_id": call.get("id") or "",
                                "content": _tool_text(result),
                            }
                        )
                    except Exception as exc:  # noqa: BLE001
                        record["error"] = f"工具执行失败: {exc}"
                        messages.append(
                            {
                                "role": "tool",
                                "tool_call_id": call.get("id") or "",
                                "content": json.dumps({"ok": False, "error": str(exc)}, ensure_ascii=False),
                            }
                        )
                calls.append(record)
            continue
        # 模型提前用自然语言收尾时，先核对必需工具是否都成功执行过。缺工具就把它
        # 拉回工具轨道，避免“写了 weekly.md 但没建飞书文档”“没读输入就声称文件不存在”
        # 这类假完成直接判失败。
        used_now = {c["name"] for c in calls if c.get("ok")}
        missing = _missing_required_tools(task, used_now)
        if missing and _turn < max_turns - 1:
            messages.append(
                {
                    "role": "user",
                    "content": (
                        "【继续执行】你还没有成功调用这些必需工具："
                        + "、".join(missing)
                        + "。不要用自然语言声称已完成或说环境不可访问；"
                        "请立即输出一个 JSON tool_calls，实际调用缺失的工具。"
                        "输入文件不确定时先用 list_files/read_file 读取任务给出的绝对路径。"
                    ),
                }
            )
            continue
        final_answer = content
        break

    if not final_answer:
        final_answer = f"未在 {max_turns} 轮内收尾；已执行 {len(calls)} 次工具调用。"
    checks = _artifact_checks(task_id, work_dir, calls, final_answer)
    used = {c["name"] for c in calls if c.get("ok")}
    required = _required_tools(task)
    chain_ok = _tool_chain_ok(task, used)
    checks_ok = all(c["ok"] for c in checks)
    # 产物和必需工具链都已通过时，最后一轮模型调用报 429/超时不该把已完成的任务判失败：
    # 那只是“模型没来得及说收尾话”，不是产物没落地。错误仍原样写进 error 字段供审计。
    success = chain_ok and checks_ok
    return {
        "task_id": task_id,
        "category": task.get("category"),
        "model": model,
        "success": success,
        "error": error,
        "blocked_reason": fixture.get("blocked_reason") or "",
        "tool_calls": calls,
        "artifact_checks": checks,
        "final_answer": final_answer[:4000],
        "usage": usage_total,
        "duration_s": round(time.time() - started, 1),
        "work_dir": str(work_dir),
        "required_tools": sorted(required),
        "used_tools": sorted(used),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="公司真实任务工具基线真实跑分")
    parser.add_argument("--base-url", default="http://127.0.0.1:8825")
    parser.add_argument("--jwt-file", type=Path, default=DEFAULT_JWT)
    parser.add_argument("--model", default="agnes/agnes-3.0-flash")
    parser.add_argument("--tasks", type=Path, default=DEFAULT_TASKS)
    parser.add_argument("--task-ids", default="")
    parser.add_argument("--categories", default="")
    parser.add_argument("--work-root", type=Path, default=DEFAULT_WORK_ROOT)
    parser.add_argument("--out", type=Path, default=None)
    parser.add_argument("--max-turns", type=int, default=12)
    parser.add_argument("--max-tokens", type=int, default=8192)
    parser.add_argument("--interval", type=float, default=0.0, help="两次模型调用最小间隔秒数；Pollinations 免费档建议 48")
    parser.add_argument(
        "--direct",
        choices=["", "agnes", "doubao", "platform"],
        default="",
        help="直连 provider，绕过当前故障的 LiteLLM 路由；platform 走 /v1 OpenAI 兼容 Key",
    )
    parser.add_argument("--direct-model", default="agnes-3.0-flash")
    parser.add_argument("--platform-base", default="http://127.0.0.1:8802/v1")
    parser.add_argument("--platform-key", default="")
    parser.add_argument("--platform-secret", default="")
    parser.add_argument("--platform-model", default="Doubao-Seed-2.1-Pro")
    parser.add_argument("--skip-blocked", action="store_true", help="跳过缺少真实工具的题，写入 blocked 结果")
    parser.add_argument("--no-tools", action="store_true", help="基线用：不给任何工具，只让模型纯文本作答")
    parser.add_argument("--run-id", default="", help="自定义产物目录名后缀")
    args = parser.parse_args()

    jwt = args.jwt_file.read_text(encoding="utf-8").strip()
    tasks = _load_tasks(args.tasks)
    if args.task_ids:
        wanted = {x.strip() for x in args.task_ids.split(",") if x.strip()}
        tasks = [t for t in tasks if t["id"] in wanted]
    if args.categories:
        wanted = {x.strip() for x in args.categories.split(",") if x.strip()}
        tasks = [t for t in tasks if t.get("category") in wanted]
    if not tasks:
        raise SystemExit("没有匹配的任务")
    for task in tasks:
        if task["id"] in BLOCKED_TASKS and args.skip_blocked:
            continue
        fixture = FIXTURES.get(task["id"]) or {}
        for path in (fixture.get("files") or {}).values():
            if not Path(path).is_file():
                raise SystemExit(f"输入文件不存在: {path}")
        for path in (fixture.get("directories") or {}).values():
            if not Path(path).is_dir():
                raise SystemExit(f"输入目录不存在: {path}")

    stamp = datetime.now(UTC).strftime("%Y%m%d-%H%M%S")
    suffix = f"-{args.run_id}" if args.run_id else ""
    run_dir = args.work_root / f"run-{stamp}{suffix}"
    run_dir.mkdir(parents=True, exist_ok=True)
    client: ApiClient | DirectAgnesClient
    if args.direct == "agnes":
        client = DirectAgnesClient(
            args.base_url,
            jwt,
            _read_env_value("AGNES_API_BASE"),
            _read_env_value("AGNES_API_KEY"),
            args.direct_model,
            interval_s=args.interval,
        )
        args.model = f"direct/agnes/{args.direct_model}"
    elif args.direct == "doubao":
        provider = _provider_config("doubao_web")
        direct_model = args.direct_model
        if direct_model == "agnes-3.0-flash":
            direct_model = "Doubao-Seed-2.1-Pro"
        client = DirectAgnesClient(
            args.base_url,
            jwt,
            str(provider.get("api_base") or "http://127.0.0.1:8808/v1"),
            str(provider.get("api_key") or ""),
            direct_model,
            interval_s=args.interval,
            direct_secret=_read_env_value("DOUBAO_WEB_API_SECRET"),
        )
        args.model = f"direct/doubao/{direct_model}"
    elif args.direct == "platform":
        client = DirectAgnesClient(
            args.base_url,
            jwt,
            args.platform_base,
            args.platform_key,
            args.platform_model,
            interval_s=args.interval,
            direct_secret=args.platform_secret,
        )
        args.model = f"platform/{args.platform_model}"
    else:
        client = ApiClient(args.base_url, jwt, interval_s=args.interval)
    tool_schemas = {str(t.get("name")): t for t in client.tools()}
    if args.no_tools:
        tool_schemas = {}
    print(f"模型 {args.model}；任务 {len(tasks)} 个；产物目录 {run_dir}")

    results: list[dict[str, Any]] = []
    for task in tasks:
        print(f"[{task['id']}] {task['title']} ...", end="", flush=True)
        if task["id"] in BLOCKED_TASKS and args.skip_blocked:
            reason = BLOCKED_TASKS[task["id"]]
            result = {
                "task_id": str(task["id"]),
                "category": task.get("category"),
                "model": args.model,
                "success": False,
                "error": "",
                "blocked": True,
                "blocked_reason": reason,
                "tool_calls": [],
                "artifact_checks": [{"name": "缺少真实工具，未执行", "ok": False, "detail": reason}],
                "final_answer": f"未执行：{reason}",
                "usage": {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0},
                "duration_s": 0.0,
                "work_dir": str(run_dir),
                "required_tools": sorted(_required_tools(task)),
                "used_tools": [],
            }
            results.append(result)
            print(" 阻塞跳过")
            continue
        result = _run_one(
            client, task, run_dir, tool_schemas, args.model, args.max_turns, args.max_tokens
        )
        results.append(result)
        print(f" {'成功' if result['success'] else '未通过'} ({result['duration_s']}s)")

    run_doc = {
        "model": args.model,
        "started_at": stamp,
        "work_dir": str(run_dir),
        "results": results,
    }
    if args.out:
        args.out.parent.mkdir(parents=True, exist_ok=True)
        args.out.write_text(json.dumps(run_doc, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"run.json -> {args.out}")
    else:
        print(json.dumps(run_doc, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
