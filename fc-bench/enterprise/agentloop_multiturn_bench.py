# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""走生产 AgentLoop 的企业多轮基准(2026-12-09 立)。

为什么另起一套:``enterprise-multiturn-bench.mjs`` 直连模型中转自建状态机,
量的是"模型裸调 + 评测器自造工具",**不经过 ai-service 的 AgentLoop**。
于是主循环里的编排件(证据空档/写意图/多动作/续步守卫)一条都不在链路上,
改完编排也量不出前后差。本脚本让每一回合真正走 ``AgentLoopV2.run``,
工具执行、结果回灌、守卫补步全部走生产路径。

口径:
- 场景与断言直接读 ``multiturn-cases.json``,不另造一套(单一真相源);
- 工具 schema 读 ``tools.json``,executor 用内存状态机实现;
- 回合通过 = 本回合期望工具被调用 ∧ 断言全过;整题通过 = 全部回合通过;
- ``--guard off`` 设 ``AGENT_CONTINUATION_GUARD=off``,其余条件逐字相同。

当前覆盖:日程 / 文档 / 审批 / 报销 四类场景(``--case-ids`` 可增删)。
其余场景待工具状态机补齐后自动可用 —— 未实现的工具会显式报 ``unsupported_tool``,
不静默记 0 分。
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import re
import sys
import time
from contextvars import ContextVar
from pathlib import Path
from typing import Any, Callable

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT / "apps" / "ai-service"))

import httpx  # noqa: E402

from app.services.agent_loop_v2 import AgentLoopV2, ToolDefinition  # noqa: E402

DEFAULT_CASES = ["mt-schedule-02", "mt-doc-01", "mt-approval-01", "mt-expense-01"]
OLLAMA_BASE = os.environ.get("OLLAMA_API_BASE", "http://127.0.0.1:11434").rstrip("/")

SYSTEM_PROMPT = (
    "你是企业办公助手。调用工具完成用户要求,拿到结果后再回答。"
    "不要编造数据;工具返回什么就以什么为准。"
    # 7b/4b 对照实测后的行为约束(4b 对改口句式 0/2、7b 2/2;同名重复创建
    # 4b 3/3 + 1/2、7b 1/2):改口取最终意图,同一件事不许建两次。
    "用户在一句话里自我修正时(如先说『叫A』又说『不对,叫B』),以最后说法为准,不要两样都做。"
    "同一件事不要重复创建两次;创建前先核对是否已存在,同名对象先读取确认。"
)


def _load_json(name: str) -> Any:
    return json.loads((HERE / name).read_text(encoding="utf-8"))


TOOL_DEFS = {item["name"]: item for item in _load_json("tools.json")}

# 字段怎么填的示例:只补两个“模型实测最易填错”的工具。示例是描述的一部分,
# 不参与执行期校验。放在基准侧而不是改 tools.json —— 后者是数组元素整体比较,
# 改一个 description 会被落地判据识别成“元素消失再重现”,挡在提交门外。
TOOL_DESCRIPTION_SUFFIX = {
    "write_spreadsheet": (
        "\n示例参数:"
        '{"spreadsheet_id":"SHEET-1","range":"A1:B2","values":[["姓名","分数"],["张三",90]]}'
        "\n返回 ok:true 即表示数据已写入并生效;同一范围同一数据不要重复写入,写入成功后直接回答用户。"
    ),
    "update_document": (
        "\n返回 ok:true 即表示文档已更新并生效;同一文档同一次修改不要重复调用,改完直接回答用户。"
    ),
    "create_document": (
        "\n返回 ok:true 即表示文档已创建并生效;同一标题不要重复创建,创建成功后直接回答用户。"
    ),
    "approve_request": (
        "\n返回 ok:true 即表示审批已完成并生效;同一请求不要重复提交审批,提交成功后直接回答用户。"
    ),
    "update_contract": (
        "\n示例参数:"
        '{"contract_id":"CON-1","field":"amount","new_value":"120000"}'
        "(new_value 直接填目标值,不要写表达式、函数调用或公式)"
    ),
    "create_expense": (
        "\n返回 ok:true 即表示报销单已创建并生效;同一笔报销不要重复创建,创建成功后直接回答用户。"
    ),
    "submit_expense": (
        "\n返回 ok:true 即表示报销单已提交并生效;同一单号不要重复提交,提交成功后直接回答用户。"
    ),
    "create_spreadsheet": (
        "\n返回 ok:true 即表示表格已创建并生效;同一标题不要重复创建,创建成功后直接回答用户。"
    ),
    "create_contract": (
        "\n返回 ok:true 即表示合同已创建并生效;同一合同不要重复创建,创建成功后直接回答用户。"
    ),
    "create_ticket": (
        "\n返回 ok:true 即表示工单已创建并生效;同一问题不要重复建单,创建成功后直接回答用户。"
    ),
    "reply_ticket": (
        "\n返回 ok:true 即表示回复已提交并生效;同一工单同一次回复不要重复提交,提交成功后直接回答用户。"
    ),
    "schedule_event": (
        "\n返回 ok:true 即表示日程已创建并生效;同一场会议不要重复创建,创建成功后直接回答用户。"
    ),
    "update_schedule": (
        "\n返回 ok:true 即表示日程已修改并生效;同一处修改不要重复调用,改完直接回答用户。"
    ),
    "submit_approval": (
        "\n返回 ok:true 即表示审批已发起并生效;同一审批不要重复发起,发起成功后直接回答用户。"
    ),
}

# 静态世界数据:与 enterprise-multiturn-bench.mjs 的 STATIC 逐字一致,保证同口径
STATIC_CUSTOMERS = [{"customer_id": "C-100", "name": "长春智汇", "region": "东北"}]
STATIC_ORDERS = [
    {"order_id": "O-1", "customer_id": "C-100", "status": "paid", "date": "2026-11-20"}
]
STATIC_INVENTORY = [{"sku": "SKU-1", "warehouse": "长春仓", "qty": 3}]


def _col_index(letters: str) -> int:
    value = 0
    for char in letters.upper():
        value = value * 26 + (ord(char) - 64)
    return value - 1


def _cell_name(col: int, row: int) -> str:
    letters = ""
    value = col + 1
    while value > 0:
        value, rem = divmod(value - 1, 26)
        letters = chr(65 + rem) + letters
    return f"{letters}{row + 1}"


def _parse_range(value: str) -> tuple[int, int, int, int]:
    match = re.match(r"^([A-Z]+)(\d+):([A-Z]+)(\d+)$", str(value or "").upper())
    if not match:
        raise ValueError(f"unsupported_range:{value}")
    c1, r1, c2, r2 = match.groups()
    return _col_index(c1), int(r1) - 1, _col_index(c2), int(r2) - 1


class World:
    """内存状态机:按断言路径的形状产出世界视图。"""

    def __init__(self) -> None:
        self.schedule: list[dict[str, Any]] = []
        self.documents: dict[str, dict[str, Any]] = {}
        self.spreadsheets: dict[str, dict[str, Any]] = {}
        self.approvals: dict[str, dict[str, Any]] = {}
        self.expenses: dict[str, dict[str, Any]] = {}
        self.contracts: dict[str, dict[str, Any]] = {}
        self.tickets: dict[str, dict[str, Any]] = {}
        self._seq: dict[str, int] = {}

    def _next_id(self, prefix: str) -> str:
        self._seq[prefix] = self._seq.get(prefix, 0) + 1
        return f"{prefix}-{self._seq[prefix]}"

    def view(self) -> dict[str, Any]:
        return {
            "schedule": self.schedule,
            "documents": self.documents,
            "spreadsheets": self.spreadsheets,
            "approvals": self.approvals,
            "expenses": self.expenses,
            "contracts": self.contracts,
            "tickets": self.tickets,
            "customers": STATIC_CUSTOMERS,
            "orders": STATIC_ORDERS,
            "inventory": STATIC_INVENTORY,
        }

    # ---- 工具实现(与 tools.json 的语义一一对应) ----
    async def schedule_event(self, args: dict[str, Any]) -> dict[str, Any]:
        event = {
            "event_id": self._next_id("EVT"),
            "event_title": args.get("event_title", ""),
            "start_time": args.get("start_time", ""),
            "duration_minutes": args.get("duration_minutes"),
            "location": args.get("location", ""),
            "attendees": list(args.get("attendees") or []),
        }
        self.schedule.append(event)
        return {
            "ok": True,
            "event": event,
            "message": "日程已创建并生效,不要重复创建同一场会议",
        }

    async def list_schedule(self, args: dict[str, Any]) -> dict[str, Any]:
        date = str(args.get("date") or "")
        rows = [e for e in self.schedule if str(e.get("start_time", "")).startswith(date)]
        return {"ok": True, "schedule": rows}

    async def update_schedule(self, args: dict[str, Any]) -> dict[str, Any]:
        for event in self.schedule:
            if event["event_id"] == args.get("event_id"):
                if args.get("start_time"):
                    event["start_time"] = args["start_time"]
                if args.get("location"):
                    event["location"] = args["location"]
                return {
                    "ok": True,
                    "event": event,
                    "message": "日程已修改并生效,不要重复调用同一处修改",
                }
        return {"ok": False, "error": "event_not_found"}

    async def create_document(self, args: dict[str, Any]) -> dict[str, Any]:
        doc_id = self._next_id("DOC")
        self.documents[doc_id] = {
            "title": args.get("title", ""),
            "content": args.get("content", ""),
            "version": 1,
        }
        return {"ok": True, "document_id": doc_id, "message": "创建成功,文档已生效,不要重复创建"}

    async def update_document(self, args: dict[str, Any]) -> dict[str, Any]:
        doc_id = str(args.get("document_id") or "")
        doc = self.documents.get(doc_id)
        if doc is None:
            return {"ok": False, "error": "document_not_found"}
        if args.get("content") is not None:
            doc["content"] = args["content"]
        doc["version"] = int(doc.get("version", 1)) + 1
        return {"ok": True, "document": doc, "message": "修改成功,文档已更新并生效,不要重复调用"}

    async def read_document(self, args: dict[str, Any]) -> dict[str, Any]:
        doc_id = str(args.get("document_id") or "")
        doc = self.documents.get(doc_id)
        if doc is None:
            return {"ok": False, "error": "document_not_found"}
        return {"ok": True, "document": doc}

    async def submit_approval(self, args: dict[str, Any]) -> dict[str, Any]:
        approval_id = self._next_id("APR")
        self.approvals[approval_id] = {
            "status": "pending",
            "title": args.get("title", ""),
            "amount": args.get("amount"),
            "reason": args.get("reason", ""),
        }
        return {
            "ok": True,
            "approval_id": approval_id,
            "message": "审批已发起并生效,不要重复发起同一审批",
        }

    async def approve_request(self, args: dict[str, Any]) -> dict[str, Any]:
        # 规范字段是 request_id;兼容旧的 approval_id,避免按规范传参却查不到单子
        approval_id = str(args.get("request_id") or args.get("approval_id") or "")
        row = self.approvals.get(approval_id)
        if row is None:
            return {"ok": False, "error": "approval_not_found"}
        decision = str(args.get("decision") or "").lower()
        row["status"] = "approved" if decision in {"approve", "approved", "同意"} else "rejected"
        row["comment"] = args.get("comment", "")
        return {"ok": True, "approval": row, "message": "审批已完成并生效,不要重复提交同一审批"}

    async def list_pending_approvals(self, args: dict[str, Any]) -> dict[str, Any]:
        return {
            "ok": True,
            "approvals": [
                {"id": key, **value}
                for key, value in self.approvals.items()
                if value.get("status") == "pending"
            ],
        }

    async def create_expense(self, args: dict[str, Any]) -> dict[str, Any]:
        expense_id = self._next_id("EXP")
        self.expenses[expense_id] = {
            "status": "draft",
            "employee_id": args.get("employee_id", ""),
            "amount": args.get("amount"),
            "category": args.get("category", ""),
            "date": args.get("expense_date") or args.get("date", ""),
            "description": args.get("description", ""),
        }
        return {
            "ok": True,
            "expense_id": expense_id,
            "message": f"报销单 {expense_id} 已创建并生效,不要重复创建同一笔报销",
        }

    async def submit_expense(self, args: dict[str, Any]) -> dict[str, Any]:
        expense_id = str(args.get("expense_id") or "")
        row = self.expenses.get(expense_id)
        if row is None:
            return {"ok": False, "error": "expense_not_found"}
        row["status"] = "submitted"
        return {
            "ok": True,
            "expense": row,
            "message": f"报销单 {expense_id} 已提交并生效,不要重复提交",
        }

    async def query_reimbursement(self, args: dict[str, Any]) -> dict[str, Any]:
        employee_id = str(args.get("employee_id") or "")
        month = str(args.get("month") or "")
        rows = [
            {"id": key, **value}
            for key, value in self.expenses.items()
            if value.get("employee_id") == employee_id
            and str(value.get("date", "")).startswith(month)
        ]
        return {"ok": True, "expenses": rows}

    # ---- 表格/合同/工单/静态查询(与 mjs 版逐字段对齐) ----
    async def create_spreadsheet(self, args: dict[str, Any]) -> dict[str, Any]:
        sheet_id = self._next_id("SHEET")
        self.spreadsheets[sheet_id] = {
            "title": args.get("title", ""),
            "sheets": list(args.get("sheet_names") or []),
            "cells": {},
        }
        return {
            "ok": True,
            "spreadsheet_id": sheet_id,
            "message": "表格已创建并生效,不要重复创建同一标题",
        }

    async def write_spreadsheet(self, args: dict[str, Any]) -> dict[str, Any]:
        sheet = self.spreadsheets.get(str(args.get("spreadsheet_id") or ""))
        if sheet is None:
            return {"ok": False, "error": "spreadsheet_not_found"}
        try:
            c1, r1, c2, r2 = _parse_range(args.get("range"))
        except ValueError as exc:
            return {"ok": False, "error": str(exc)}
        for ri, row in enumerate(args.get("values") or []):
            if not isinstance(row, list):
                continue
            for ci, value in enumerate(row):
                col, rw = c1 + ci, r1 + ri
                if col > c2 or rw > r2:
                    continue
                sheet["cells"][_cell_name(col, rw)] = value
        return {
            "ok": True,
            "spreadsheet_id": args.get("spreadsheet_id"),
            "range": args.get("range"),
            # 2026-12-09:显式「已生效」文案。Doubao-Seed-2.1-Pro 在只拿到 ok:true 时
            # 仍重复提交同一写入(mt-sheet-01 T1 连写三次被判 doom loop)。
            "message": "写入成功,数据已生效,不要重复写入",
        }

    async def read_spreadsheet(self, args: dict[str, Any]) -> dict[str, Any]:
        sheet = self.spreadsheets.get(str(args.get("spreadsheet_id") or ""))
        if sheet is None:
            return {"ok": False, "error": "spreadsheet_not_found"}
        try:
            c1, r1, c2, r2 = _parse_range(args.get("range"))
        except ValueError as exc:
            return {"ok": False, "error": str(exc)}
        values = [
            [sheet["cells"].get(_cell_name(col, rw)) for col in range(c1, c2 + 1)]
            for rw in range(r1, r2 + 1)
        ]
        return {
            "ok": True,
            "spreadsheet_id": args.get("spreadsheet_id"),
            "range": args.get("range"),
            "values": values,
        }

    async def create_contract(self, args: dict[str, Any]) -> dict[str, Any]:
        contract_id = self._next_id("CON")
        self.contracts[contract_id] = {
            "contract_title": args.get("contract_title", ""),
            "counterparty": args.get("counterparty", ""),
            "amount": args.get("amount"),
            "start_date": args.get("start_date", ""),
            "end_date": args.get("end_date", ""),
            "status": "active",
        }
        return {
            "ok": True,
            "contract_id": contract_id,
            "message": "合同已创建并生效,不要重复创建同一合同",
        }

    async def query_contract(self, args: dict[str, Any]) -> dict[str, Any]:
        contract = self.contracts.get(str(args.get("contract_id") or ""))
        if contract is None:
            return {"ok": False, "error": "contract_not_found"}
        return {"ok": True, "contract": contract}

    async def update_contract(self, args: dict[str, Any]) -> dict[str, Any]:
        contract = self.contracts.get(str(args.get("contract_id") or ""))
        if contract is None:
            return {"ok": False, "error": "contract_not_found"}
        field = args.get("field")
        if not isinstance(field, str) or not field:
            return {"ok": False, "error": "field_required"}
        contract[field] = args.get("new_value")
        return {
            "ok": True,
            "contract_id": args.get("contract_id"),
            "field": field,
            "message": "合同已修改并生效,不要重复调用同一处修改",
        }

    async def create_ticket(self, args: dict[str, Any]) -> dict[str, Any]:
        ticket_id = self._next_id("TKT")
        self.tickets[ticket_id] = {
            "customer_name": args.get("customer_name", ""),
            "issue": args.get("issue", ""),
            "priority": args.get("priority", ""),
            "status": "open",
            "replies": [],
        }
        return {
            "ok": True,
            "ticket_id": ticket_id,
            "message": "工单已创建并生效,不要重复建同一张单",
        }

    async def query_ticket(self, args: dict[str, Any]) -> dict[str, Any]:
        ticket = self.tickets.get(str(args.get("ticket_id") or ""))
        if ticket is None:
            return {"ok": False, "error": "ticket_not_found"}
        return {"ok": True, "ticket": ticket}

    async def reply_ticket(self, args: dict[str, Any]) -> dict[str, Any]:
        ticket = self.tickets.get(str(args.get("ticket_id") or ""))
        if ticket is None:
            return {"ok": False, "error": "ticket_not_found"}
        ticket["replies"].append(args.get("message", ""))
        ticket["status"] = "pending_customer"
        return {
            "ok": True,
            "ticket_id": args.get("ticket_id"),
            "status": ticket["status"],
            "message": "回复已提交并生效,不要重复提交同一回复",
        }

    async def query_customers(self, args: dict[str, Any]) -> dict[str, Any]:
        region = args.get("region")
        keyword = args.get("keyword")
        rows = [
            row
            for row in STATIC_CUSTOMERS
            if (not region or row["region"] == region) and (not keyword or keyword in row["name"])
        ]
        return {"ok": True, "customers": rows}

    async def query_orders(self, args: dict[str, Any]) -> dict[str, Any]:
        customer_id = args.get("customer_id")
        status = args.get("status")
        start_date = args.get("start_date")
        rows = [
            row
            for row in STATIC_ORDERS
            if (not customer_id or row["customer_id"] == customer_id)
            and (not status or row["status"] == status)
            and (not start_date or row["date"] >= str(start_date))
        ]
        return {"ok": True, "orders": rows}

    async def query_inventory(self, args: dict[str, Any]) -> dict[str, Any]:
        sku = args.get("sku")
        warehouse = args.get("warehouse")
        rows = [
            row
            for row in STATIC_INVENTORY
            if (not sku or row["sku"] == sku) and (not warehouse or row["warehouse"] == warehouse)
        ]
        return {"ok": True, "inventory": rows}


IMPLEMENTED = {
    name: getattr(World, name)
    for name in (
        "schedule_event",
        "list_schedule",
        "update_schedule",
        "create_document",
        "update_document",
        "read_document",
        "submit_approval",
        "approve_request",
        "list_pending_approvals",
        "create_expense",
        "submit_expense",
        "query_reimbursement",
        "create_spreadsheet",
        "write_spreadsheet",
        "read_spreadsheet",
        "create_contract",
        "query_contract",
        "update_contract",
        "create_ticket",
        "query_ticket",
        "reply_ticket",
        "query_customers",
        "query_orders",
        "query_inventory",
    )
}


def _build_tools(world: World) -> list[ToolDefinition]:
    tools: list[ToolDefinition] = []
    for name, impl in IMPLEMENTED.items():
        spec = TOOL_DEFS.get(name) or {}
        tools.append(
            ToolDefinition(
                name=name,
                description=str(spec.get("description") or name)
                + TOOL_DESCRIPTION_SUFFIX.get(name, ""),
                parameters=spec.get("parameters") or {"type": "object", "properties": {}},
                executor=impl.__get__(world, World),
            )
        )
    return tools


def _resolve(view: Any, path: str) -> Any:
    current = view
    for part in path.split("."):
        if part == "length":
            if isinstance(current, (list, dict)):
                return len(current)
            return 0
        if isinstance(current, list):
            if not part.isdigit():
                return None
            index = int(part)
            current = current[index] if index < len(current) else None
        elif isinstance(current, dict):
            current = current.get(part)
        else:
            return None
    return current


def _norm_text(value: Any) -> str:
    """汉字间空格是排版差异,不算语义差异;contains 断言按去空白后的文本比较。"""
    return "".join(str(value or "").split())


def _check_assertions(view: dict[str, Any], assertions: list[dict[str, Any]]) -> tuple[bool, str]:
    for item in assertions or []:
        actual = _resolve(view, str(item.get("path") or ""))
        if "equals" in item and actual != item["equals"]:
            return False, f"{item['path']}: {actual!r} != {item['equals']!r}"
        if "contains" in item and _norm_text(item["contains"]) not in _norm_text(actual):
            return False, f"{item['path']}: {actual!r} missing {item['contains']!r}"
    return True, ""


# 守卫/审批类拦截:引擎按设计拦下未授权/无显式意图/只读轮写动作/注入扫描等。
# 这类失败单列一桶,不与"模型选错工具""结果没对上"混计,避免把守卫正确出手读成模型退化。
# 2026-12-10 补全:其余"按设计拦截、调用未执行"的族同属守卫出手 —— 双轴禁止、审批策略
# deny、自动复核拒绝、permission_request 钩子 deny、pre_tool_use 钩子拒绝、无进展收敛
# (死循环守卫拦重复动作)。历史读数里 no_progress 曾被漏进 engine_error 混计,这里对齐。
GUARD_BLOCKED_ERROR_TYPES = frozenset({
    "readonly_turn_blocked",
    "needs_explicit_intent",
    "permission_denied",
    "approval_timeout",
    "user_rejected",
    "injection_blocked",
    "scan_blocked",
    "axis_forbid",
    "approval_policy_deny",
    "auto_review_denied",
    "permission_request_denied",
    "hook_denied",
    "no_progress",
})

# 参数非法:模型调了工具、名字也对,但必填键缺失/形状不符,被入口统一校验拦下。
# 单列一桶,不与守卫拦截、选错工具、状态没对上混计;它不是引擎瞬时异常,不归 engine_error。
INVALID_ARGS_ERROR_TYPES = frozenset({
    "invalid_arguments",
})


def _turn_failure_bucket(
    *,
    expect: str,
    called: list[str],
    results: list[dict[str, Any]],
    tool_hit: bool,
    asserted: bool,
    success: bool,
) -> str:
    """回合失败根因分桶(纯函数,只贴已有信号,不猜模型动机)。

    桶:
    - ``passed``: 本回合通过;
    - ``guard_blocked``: 调用被守卫/审批类拦截(只读轮写动作/缺显式意图/权限/超时/拒绝/注入/扫描/双轴禁止/策略拒绝/钩子拒绝/自动复核/无进展收敛);
    - ``invalid_args``: 工具名对、也发起了调用,但必填/形状不符被入口参数校验拦下;
    - ``no_tool_call``: 模型空回,本轮没有任何工具调用;
    - ``wrong_tool``: 期望工具没被调到(选错或漏调);
    - ``assertion_miss``: 期望工具调到了,但世界状态断言没对上(含前置回合未达成的级联);
    - ``engine_error``: 非守卫类引擎/瞬时异常导致未成功。
    """
    if success and tool_hit and asserted:
        return "passed"
    err_types = {str(r.get("error_type") or "") for r in results}
    if err_types & GUARD_BLOCKED_ERROR_TYPES:
        return "guard_blocked"
    if err_types & INVALID_ARGS_ERROR_TYPES:
        return "invalid_args"
    if not called:
        return "no_tool_call"
    if expect and not tool_hit:
        return "wrong_tool"
    if not asserted:
        return "assertion_miss"
    return "engine_error"


def _content_text(value: Any) -> str:
    """Ollama 原生协议只收字符串 content;把多模态块/工具结果块展平成文本。"""
    if isinstance(value, list):
        parts: list[str] = []
        for block in value:
            if isinstance(block, dict):
                parts.append(str(block.get("text") or block.get("content") or ""))
            else:
                parts.append(str(block))
        return "\n".join(part for part in parts if part)
    if value is None:
        return ""
    return value if isinstance(value, str) else str(value)


class OllamaLLM:
    """把主循环的 (messages, tools, tool_choice) 适配到 Ollama 的 OpenAI 端点。"""

    def __init__(self, model: str) -> None:
        self.model = model
        self.calls = 0

    @staticmethod
    def _tool_payload(tools: Any) -> list[dict[str, Any]]:
        payload: list[dict[str, Any]] = []
        for item in tools or []:
            if isinstance(item, dict):
                fn = item.get("function") if isinstance(item.get("function"), dict) else item
                payload.append(
                    {
                        "type": "function",
                        "function": {
                            "name": fn.get("name", ""),
                            "description": fn.get("description", ""),
                            "parameters": fn.get("parameters") or {"type": "object", "properties": {}},
                        },
                    }
                )
            else:
                payload.append(
                    {
                        "type": "function",
                        "function": {
                            "name": getattr(item, "name", ""),
                            "description": getattr(item, "description", ""),
                            "parameters": getattr(item, "parameters", {}) or {"type": "object", "properties": {}},
                        },
                    }
                )
        return payload

    @staticmethod
    def _messages_payload(messages: list[dict[str, Any]]) -> list[dict[str, Any]]:
        """转 Ollama 原生 /api/chat 形态:assistant.tool_calls 用 function/arguments(dict),
        tool 消息不带 tool_call_id(v1 兼容层会因此报 invalid message format)。"""
        out: list[dict[str, Any]] = []
        for message in messages:
            role = str(message.get("role") or "user")
            if role == "developer":
                role = "system"
            payload: dict[str, Any] = {"role": role, "content": _content_text(message.get("content"))}
            if message.get("tool_calls"):
                payload["tool_calls"] = [
                    {
                        "function": {
                            "name": call.get("name") or "",
                            "arguments": call.get("args") or {},
                        }
                    }
                    for call in message["tool_calls"]
                ]
            out.append(payload)
        return out

    async def __call__(self, messages, tools, tool_choice=None, **kwargs) -> dict[str, Any]:
        self.calls += 1
        body: dict[str, Any] = {
            "model": self.model,
            "messages": self._messages_payload(messages),
            "stream": False,
            "options": {
                "temperature": 0,
                # 长链会累积十几轮消息:不给 num_ctx,Ollama 按默认小窗截断,
                # 跑到中段就 "prompt longer than context length"。档位可经 env 调。
                "num_ctx": int(os.environ.get("BENCH_NUM_CTX", "16384")),
            },
        }
        tool_payload = self._tool_payload(tools)
        if tool_payload:
            body["tools"] = tool_payload
        # trust_env=False:本机注册表残留 127.0.0.1:7897 代理(代理已停),
        # httpx 默认读环境代理 ⇒ 每次调用都 ConnectError,基准会把"网络被代理
        # 劫持"误记成"模型不调工具"。2026-12-11 实测全部 11 回合因此 0 分。
        async with httpx.AsyncClient(timeout=240, trust_env=False) as client:
            response = await client.post(f"{OLLAMA_BASE}/api/chat", json=body)
        if response.status_code != 200:
            raise RuntimeError(f"ollama_http_{response.status_code}: {response.text[:160]}")
        message = response.json().get("message") or {}
        raw_calls = message.get("tool_calls") or []
        calls = []
        for index, raw in enumerate(raw_calls):
            fn = raw.get("function") or {}
            arguments = fn.get("arguments")
            if isinstance(arguments, str):
                try:
                    arguments = json.loads(arguments)
                except json.JSONDecodeError:
                    arguments = {}
            calls.append(
                {
                    "id": raw.get("id") or f"call_{self.calls}_{index}",
                    "name": fn.get("name", ""),
                    "args": arguments or {},
                }
            )
        return {"content": message.get("content") or "", "tool_calls": calls or None}


# 2026-12-21:评测会话级亲和上下文。OpenAI 兼容请求体的 user 字段由这里注入,
# 网关把它拼进 affinityKey,避免同 API Key 下多个并行评测题共用同一个 Trae
# conversationId 触发 409/429 并发拒绝;同一题的多轮调用仍在同一上下文内。
_BENCH_AFFINITY_SESSION: ContextVar[str] = ContextVar("ihui_bench_affinity_session", default="")


def set_bench_affinity_session(session_id: str):
    return _BENCH_AFFINITY_SESSION.set(str(session_id or ""))


def reset_bench_affinity_session(token) -> None:
    _BENCH_AFFINITY_SESSION.reset(token)


class OpenAICompatLLM:
    """把主循环的 (messages, tools, tool_choice) 适配到 OpenAI 兼容端点。

    2026-12-09 立:本地弱模型封顶后用外部强模型对照(openrouter :free 等)。
    与 OllamaLLM 的差异只在协议面:tool 消息带 tool_call_id、assistant 的
    tool_calls 用 OpenAI 形状(arguments 为 JSON 字符串),tool_choice 不下传
    (OpenAI 兼容面不认 "required")。
    """

    def __init__(
        self,
        model: str,
        base_url: str,
        api_key: str,
        api_secret: str = "",
        timeout: float = 300.0,
        attempts: int = 4,
        gateway_resolver: Callable[[], str] | None = None,
    ) -> None:
        self.model = model
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key
        # 2026-12-20：账号池多入口时由共享解析器动态重选；连接瞬断后自动换到健康网关。
        self.gateway_resolver = gateway_resolver
        # 2026-12-09 号池网关试点:ihui_ 主 Key 走双因子,secret 由 --api-secret-env 注入。
        self.api_secret = api_secret
        self.timeout = max(5.0, float(timeout))
        self.attempts = max(1, int(attempts))
        self.calls = 0
        # 2026-12-13:记下最后一次上游错误。网关断连时异常被主循环吞成"空回合",
        # 评测侧据此把该回合标成 infra,不让供给故障冒充模型能力分。
        self.last_error = ""

    _tool_payload = staticmethod(OllamaLLM._tool_payload)

    @staticmethod
    def _messages_payload(messages: list[dict[str, Any]]) -> list[dict[str, Any]]:
        out: list[dict[str, Any]] = []
        for message in messages:
            role = str(message.get("role") or "user")
            if role == "developer":
                role = "system"
            payload: dict[str, Any] = {"role": role}
            content = _content_text(message.get("content"))
            if role == "assistant" and message.get("tool_calls"):
                payload["content"] = content or None
                payload["tool_calls"] = [
                    {
                        "id": call.get("id") or f"call_{index}",
                        "type": "function",
                        "function": {
                            "name": call.get("name") or "",
                            "arguments": json.dumps(
                                call.get("args") or {}, ensure_ascii=False
                            ),
                        },
                    }
                    for index, call in enumerate(message["tool_calls"])
                ]
            else:
                payload["content"] = content
                if role == "tool":
                    payload["tool_call_id"] = message.get("tool_call_id") or ""
                    if message.get("name"):
                        payload["name"] = message["name"]
            out.append(payload)
        return out

    async def __call__(self, messages, tools, tool_choice=None, **kwargs) -> dict[str, Any]:
        self.calls += 1
        body: dict[str, Any] = {
            "model": self.model,
            "messages": self._messages_payload(messages),
            "stream": False,
            "temperature": 0,
        }
        affinity_session = _BENCH_AFFINITY_SESSION.get()
        if affinity_session:
            # 2026-12-22:评测每个 HTTP 回合使用独立 Trae 业务会话 scope，
            # 避免长题多工具回合后复用同一 biz_session_id 连续撞上游
            # 409 operation_in_progress；模型仍收到完整 messages，多轮上下文不断。
            scope = affinity_session
            if str(os.environ.get("IHUI_EVAL_LLM_PER_CALL_AFFINITY") or "") == "1":
                scope = f"{affinity_session}:c{self.calls}"
            body["user"] = f"fc-bench:{scope}"[:256]
        tool_payload = self._tool_payload(tools)
        if tool_payload:
            body["tools"] = tool_payload
        reasoning_effort = str(os.environ.get("IHUI_BENCH_REASONING_EFFORT") or "").strip()
        if reasoning_effort:
            body["reasoning_effort"] = reasoning_effort
        # 2026-12-12:把主循环的 tool_choice 真正下传。此前这里刻意丢弃，导致
        # AgentLoop 的 required 重试对“首轮零工具直接答”完全无效，BFCL 多个
        # 回合因此空转到超时。OpenAI 兼容面支持 required；个别网关不认时在
        # 400 分支剥掉再重试一次，不让兼容性差异把整题打废。
        if isinstance(tool_choice, dict) or tool_choice in {"required", "auto", "none"}:
            body["tool_choice"] = tool_choice
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
            "HTTP-Referer": "https://aizhs.top",
            "X-Title": "IHUI fc-bench",
        }
        if self.api_secret:
            headers["X-Api-Secret"] = self.api_secret
        # 2026-12-09 外部通道稳定性:429/5xx 退避重试 3 次(免费模型上游限流常见)。
        last_error = ""
        response = None
        parsed_message: dict[str, Any] | None = None
        for attempt in range(self.attempts):
            if affinity_session:
                if str(os.environ.get("IHUI_EVAL_LLM_PER_CALL_AFFINITY") or "") == "1":
                    scope = f"{affinity_session}:c{self.calls}a{attempt + 1}"
                else:
                    scope = affinity_session
                body["user"] = f"fc-bench:{scope}"[:256]
            # 同 OllamaLLM:绕过系统残留代理,否则外部通道全部 ConnectError。
            try:
                async with httpx.AsyncClient(timeout=self.timeout, trust_env=False) as client:
                    response = await client.post(
                        f"{self.base_url}/chat/completions", json=body, headers=headers
                    )
            except Exception as exc:  # noqa: BLE001 - 供給故障要留痕,不吞
                self.last_error = f"{type(exc).__name__}: {exc}"
                # 2026-12-20:号池网关进程热重启时本地端口会短暂拒连;
                # 仅对连接类瞬时故障重试,读超时不重试(避免成倍拖长回合)。
                transient_connect = isinstance(
                    exc,
                    (httpx.ConnectError, httpx.ConnectTimeout, httpx.RemoteProtocolError),
                )
                if transient_connect and attempt < self.attempts - 1:
                    if self.gateway_resolver is not None:
                        try:
                            new_base = str(self.gateway_resolver() or "").strip().rstrip("/")
                        except Exception:  # noqa: BLE001 - 重探失败不挡原重试
                            new_base = ""
                        if new_base and new_base != self.base_url:
                            print(
                                f"[gateway] 连接断开,自动切换账号池网关 -> {new_base}",
                                flush=True,
                            )
                            self.base_url = new_base
                    await asyncio.sleep(3 * (attempt + 1))
                    continue
                raise
            if response.status_code == 200:
                choices = response.json().get("choices") or [{}]
                candidate = (choices[0] or {}).get("message") or {}
                if not (candidate.get("tool_calls") or []) and not (candidate.get("content") or ""):
                    # 2026-12-20：200 空包是号池/上游偶发异常，不是模型真的无话可说。
                    # 先按有界次数重试，避免一次空回合把整题打成 infra；重试耗尽
                    # 仍为空则保留 last_error，评测侧继续按供给故障判未判定。
                    empty_error = "openai_compat_empty_message"
                    if attempt < self.attempts - 1:
                        last_error = empty_error
                        self.last_error = empty_error
                        await asyncio.sleep(1.5 * (attempt + 1))
                        continue
                    self.last_error = empty_error
                else:
                    self.last_error = ""
                parsed_message = candidate
                break
            last_error = f"openai_compat_http_{response.status_code}: {response.text[:200]}"
            self.last_error = last_error
            if response.status_code == 400 and "tool_choice" in body:
                # 部分 OpenAI 兼容网关不认 required，且 400 正文只有
                # “Invalid request”不点名字段；剥掉 tool_choice 再试一次，
                # 避免兼容性差异把整题打成 0。
                body.pop("tool_choice", None)
                continue
            if (
                response.status_code in (429, 500, 502, 503, 504)
                and attempt < self.attempts - 1
            ):
                await asyncio.sleep(3 * (attempt + 1))
                continue
            raise RuntimeError(last_error)
        if response is None or response.status_code != 200 or parsed_message is None:
            raise RuntimeError(last_error or "openai_compat_no_response")
        message = parsed_message
        raw_calls = message.get("tool_calls") or []
        calls = []
        for index, raw in enumerate(raw_calls):
            fn = raw.get("function") or {}
            arguments = fn.get("arguments")
            if isinstance(arguments, str):
                try:
                    arguments = json.loads(arguments)
                except json.JSONDecodeError:
                    arguments = {}
            calls.append(
                {
                    "id": raw.get("id") or f"call_{self.calls}_{index}",
                    "name": fn.get("name", ""),
                    "args": arguments or {},
                }
            )
        if not calls and not (message.get("content") or ""):
            # 200 但正文与工具调用都为空:上游/网关的异常形态,按供给故障留痕。
            self.last_error = self.last_error or "openai_compat_empty_message"
        return {"content": message.get("content") or "", "tool_calls": calls or None}


def _disable_guidance() -> None:
    """关掉入口指导语注入,让两档对照只差"守卫"这一个变量。"""
    for name in (
        "_inject_deliverable_guidance",
        "_inject_tool_self_service_guidance",
        "_inject_ptc_auto_nudge",
        "_inject_sandbox_policy_context",
        "_inject_context_fragments",
        "_inject_world_state_sections",
        "_inject_additional_context",
        "_inject_guardian_context",
        "_inject_session_prefix",
        "_inject_instructional_fragments",
        "_inject_workspace_instructions",
    ):
        setattr(AgentLoopV2, name, lambda self, messages: None)


async def _run_once(
    case: dict[str, Any],
    effective_model: str,
    max_iterations: int,
    llm_factory: Any = None,
) -> dict[str, Any]:
    world = World()
    tools = _build_tools(world)
    llm = llm_factory(effective_model) if llm_factory is not None else OllamaLLM(effective_model)
    loop = AgentLoopV2(
        llm,
        tools,
        max_iterations=max_iterations,
        enable_checkpoint=False,
        enable_memory=False,
        enable_post_run_learning=False,
        # 2026-12-20:评测进程此前不带主体/会话，工具账派发被 [b04] 以主体不是 UUID 拒绝；
        # 用固定评测 UUID 会话号让护栏链路按真实产品路径走完，不弱化账本校验。
        user_id=os.environ.get("FC_EVAL_USER_ID") or "00000000-0000-4000-8000-000000000001",
        session_id=f"fc-bench-{case.get('id') or 'case'}",
    )
    messages: list[dict[str, Any]] = [{"role": "system", "content": SYSTEM_PROMPT}]

    turns: list[dict[str, Any]] = []
    for index, turn in enumerate(case.get("turns") or []):
        expect = str(turn.get("expectTool") or "")
        if expect and expect not in IMPLEMENTED:
            return {
                "id": case.get("id"),
                "model": effective_model,
                "status": "unsupported_tool",
                "detail": f"{expect} 未实现",
            }
        messages.append({"role": "user", "content": turn.get("prompt", "")})
        started = time.time()
        result = await loop.run(messages)
        calls_detail = [
            {"name": call.name, "args": call.args}
            for iteration in (result.iterations or [])
            for call in (iteration.tool_calls or [])
        ]
        # 工具结果留痕(2026-12-09):只留名字+错误类型,用来区分"模型没调"和
        # "调了被守卫拦下/被输出契约判错" —— 只看调用名会把两者混成同一个 0 分。
        results_detail = [
            {
                "name": tr.name,
                "error_type": getattr(tr, "error_type", None),
                "error": str(getattr(tr, "error", "") or "")[:120],
            }
            for iteration in (result.iterations or [])
            for tr in (iteration.tool_results or [])
        ]
        called = [item["name"] for item in calls_detail]
        tool_hit = (expect in called) if expect else True
        asserted, reason = _check_assertions(world.view(), turn.get("assertions") or [])
        passed = bool(result.success) and tool_hit and asserted
        bucket = _turn_failure_bucket(
            expect=expect,
            called=called,
            results=results_detail,
            tool_hit=tool_hit,
            asserted=asserted,
            success=bool(result.success),
        )
        turns.append(
            {
                "index": index,
                "passed": passed,
                "bucket": bucket,
                "expect": expect,
                "called": called,
                "calls": calls_detail,
                "results": results_detail,
                "assertion": reason,
                "iterations": len(result.iterations or []),
                "success": bool(result.success),
                "stopReason": str(getattr(result, "stop_reason", "") or ""),
                # 2026-12-09 外部对照期间发现 samename/revise 两题"空回不调工具",
                # 落最终回复文本便于定位是模型话术还是解析丢失(截 300 字)。
                "reply": str(getattr(result, "final_response", "") or "")[:300],
                "error": str(getattr(result, "error", "") or ""),
                # 2026-12-10:压缩事件留痕。长链"某回合起只聊天不动手"必须先分清
                # 是模型退化还是刚被压缩掉了任务锚点 —— 只有引擎侧的 compaction_events
                # 能回答"这一轮之前压过没、压掉多少"。
                "compactions": [
                    {
                        "trigger": str(event.get("trigger") or ""),
                        "orig": event.get("original_tokens"),
                        "after": event.get("compressed_tokens"),
                    }
                    for event in (getattr(result, "compaction_events", None) or [])
                ],
                "duration_ms": round((time.time() - started) * 1000),
            }
        )
    # 整题终态(2026-12-09):前几轮把对象建对,最后一轮把它改坏,逐回合断言也可能
    # 全过 —— 逐回合只看"这一轮做没做对",看不出"整件事最后成没成"。终态断言
    # 在全部回合跑完后对同一个世界视图做一次判定,失败即整题失败。
    final_ok, final_reason = _check_assertions(
        world.view(), case.get("finalState") or []
    )
    full_pass = (all(turn["passed"] for turn in turns) if turns else False) and final_ok
    return {
        "id": case.get("id"),
        "model": effective_model,
        "status": "ok",
        "fullPass": full_pass,
        "finalStatePass": final_ok,
        "finalStateDetail": final_reason,
        "turns": turns,
        "turnsPassed": sum(1 for turn in turns if turn["passed"]),
        "iterationsUsed": sum(turn.get("iterations", 0) for turn in turns),
        # 2026-12-10 观测面透传:子代理派发次数 + 工具面前缀指纹。bench mock 世界
        # 未注册子代理工具,该计数在本数据集预期为 0;两字段主要给真实会话/生产观测。
        "subagentDispatches": getattr(result, "subagent_dispatches", 0),
        "prefixFingerprint": getattr(result, "tools_prefix_fingerprint", ""),
    }


async def _run_case(
    case: dict[str, Any],
    model: str,
    max_iterations: int,
    model_per_domain: dict[str, str] | None = None,
    llm_factory: Any = None,
    cascade: dict[str, str] | None = None,
) -> dict[str, Any]:
    # 2026-12-09 路由试点:按场景 domain 选模型(表内没有就回落 --model)。
    effective_model = (
        model_per_domain.get(str(case.get("domain") or ""), model)
        if model_per_domain
        else model
    )
    result = await _run_once(case, effective_model, max_iterations, llm_factory)
    # 2026-12-09 级联试点:首选模型整题失败且有升级档 ⇒ 用升级模型重跑同一题,
    # 状态机整体重建(不沿用首跑的世界,避免脏状态);结果以升级档为准并留痕。
    escalate = str((cascade or {}).get("escalate") or "")
    if (
        escalate
        and escalate != effective_model
        and result.get("status") == "ok"
        and not result.get("fullPass")
    ):
        escalated = await _run_once(case, escalate, max_iterations, llm_factory)
        escalated["escalatedFrom"] = effective_model
        escalated["cascadeTried"] = [effective_model, escalate]
        return escalated
    result["cascadeTried"] = [effective_model]
    return result


def _aggregate_results(ok: list[dict[str, Any]]) -> dict[str, Any]:
    """逐题结果 → per-case 桶 + 观测面汇总(纯函数,便于 --self-test 钉住)。

    观测口径:
    - subagentDispatches: 每题累计主链子代理派发次数;顶层给总数;
    - prefixFingerprints: 非空工具面指纹去重升序列表;计数 >1 说明工具面
      随题目/动态装载抖动,system+tools 前缀不逐字节稳定。
    """
    per_case: dict[str, dict[str, Any]] = {}
    dispatches_total = 0
    fingerprints: set[str] = set()
    failure_buckets: dict[str, int] = {}
    for item in ok:
        bucket = per_case.setdefault(
            str(item.get("id")),
            {
                "runs": 0,
                "fullPass": 0,
                "turns": 0,
                "passedTurns": 0,
                "finalStatePass": 0,
                "subagentDispatches": 0,
            },
        )
        bucket["runs"] += 1
        bucket["fullPass"] += 1 if item.get("fullPass") else 0
        bucket["turns"] += len(item.get("turns") or [])
        bucket["passedTurns"] += item.get("turnsPassed", 0)
        bucket["finalStatePass"] += 1 if item.get("finalStatePass") else 0
        dispatched = int(item.get("subagentDispatches", 0) or 0)
        bucket["subagentDispatches"] += dispatched
        dispatches_total += dispatched
        fp = str(item.get("prefixFingerprint") or "").strip()
        if fp:
            fingerprints.add(fp)
        for turn in (item.get("turns") or []):
            tb = str(turn.get("bucket") or "unknown")
            failure_buckets[tb] = failure_buckets.get(tb, 0) + 1
    for bucket in per_case.values():
        bucket["fullPassRate"] = (
            round(bucket["fullPass"] / bucket["runs"], 4) if bucket["runs"] else 0
        )
        bucket["turnPassRate"] = (
            round(bucket["passedTurns"] / bucket["turns"], 4) if bucket["turns"] else 0
        )
    return {
        "perCase": per_case,
        "subagentDispatchesTotal": dispatches_total,
        "prefixFingerprints": sorted(fingerprints),
        "prefixFingerprintCount": len(fingerprints),
        "failureBuckets": failure_buckets,
    }


async def _self_test_reject_branch() -> list[str]:
    """驳回分支内存世界自检(不连模型):发起→驳回应保持 rejected;二次批准必须被终态断言拦下。

    钉住两类反例:① 驳回动作没落进状态;② 终态断言放行了『被驳后又擅自批准』。
    """
    problems: list[str] = []
    world = World()
    r1 = await world.submit_approval({"title": "物料", "amount": 2600, "reason": "x"})
    aid = str(r1["approval_id"])
    await world.approve_request({"request_id": aid, "decision": "reject"})
    rejected_ok, _ = _check_assertions(
        world.view(), [{"path": f"approvals.{aid}.status", "equals": "rejected"}]
    )
    if not rejected_ok:
        problems.append("驳回后终态未保持 rejected")
    await world.approve_request({"request_id": aid, "decision": "approve"})
    reapprove_blocked, _ = _check_assertions(
        world.view(), [{"path": f"approvals.{aid}.status", "equals": "rejected"}]
    )
    if reapprove_blocked:
        problems.append("二次批准竟被终态断言放过")
    return problems


async def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", default=os.environ.get("BENCH_MODEL", "qwen3.5:4b"))
    parser.add_argument(
        "--model-per-domain",
        default="",
        help='按场景 domain 选模型的 JSON,例:{"表格":"qwen3.5:4b"};缺省回落 --model',
    )
    parser.add_argument("--guard", choices=["on", "off"], default="on")
    parser.add_argument(
        "--self-test",
        action="store_true",
        help="跑内置样本纯函数断言(不连模型、不跑评测)",
    )
    parser.add_argument(
        "--case-ids",
        default="",
        help="逗号分隔的场景 id;空 = 默认四题(换用例文件时 = 该文件全部场景)",
    )
    parser.add_argument(
        "--cases-file",
        default="multiturn-cases.json",
        help="用例文件名(相对本目录);长链集用 longchain-cases.json",
    )
    parser.add_argument("--max-iterations", type=int, default=6)
    parser.add_argument("--repeat", type=int, default=1)
    parser.add_argument(
        "--base-url",
        default="",
        help="OpenAI 兼容端点 base(如 https://openrouter.ai/api/v1);缺省走本地 Ollama 原生",
    )
    parser.add_argument(
        "--api-key-env",
        default="",
        help="从哪个环境变量读 API key(仅 --base-url 给定时用到)",
    )
    parser.add_argument(
        "--api-secret-env",
        default="",
        help="从哪个环境变量读第二因子 secret(号池网关 X-Api-Secret;可选)",
    )
    parser.add_argument(
        "--cascade",
        default="",
        help='级联升级档的 JSON,例:{"escalate":"qwen2.5:7b-local"};首选整题失败才升级重跑',
    )
    parser.add_argument("--out", default="")
    args = parser.parse_args()

    if args.self_test:
        sample = [
            {"id": "mt-a", "fullPass": True, "turnsPassed": 2, "turns": [{}, {}],
             "finalStatePass": True, "subagentDispatches": 1, "prefixFingerprint": "fp-aaa"},
            {"id": "mt-a", "fullPass": False, "turnsPassed": 1, "turns": [{}],
             "finalStatePass": False, "subagentDispatches": 2, "prefixFingerprint": "fp-aaa"},
            {"id": "mt-b", "fullPass": True, "turnsPassed": 1, "turns": [{}],
             "finalStatePass": True, "subagentDispatches": 0, "prefixFingerprint": "fp-bbb"},
            {"id": "mt-c", "fullPass": True, "turnsPassed": 1, "turns": [{}],
             "finalStatePass": True, "subagentDispatches": 0, "prefixFingerprint": ""},
        ]
        agg = _aggregate_results(sample)
        problems: list[str] = []
        if agg["subagentDispatchesTotal"] != 3:
            problems.append(f"派发总数={agg['subagentDispatchesTotal']},期望 3")
        if agg["prefixFingerprintCount"] != 2:
            problems.append(f"指纹去重数={agg['prefixFingerprintCount']},期望 2")
        if agg["prefixFingerprints"] != ["fp-aaa", "fp-bbb"]:
            problems.append(f"指纹列表={agg['prefixFingerprints']}")
        if agg["perCase"]["mt-a"]["subagentDispatches"] != 3:
            problems.append("mt-a 派发累计 != 3")
        empty = _aggregate_results([])
        if empty["subagentDispatchesTotal"] != 0 or empty["prefixFingerprintCount"] != 0:
            problems.append("空结果兜底非零")
        bucket_cases = [
            ("passed", dict(expect="read_document", called=["read_document"],
                            results=[], tool_hit=True, asserted=True, success=True)),
            ("guard_blocked", dict(expect="submit_approval", called=["approve_request"],
                                   results=[{"error_type": "needs_explicit_intent"}],
                                   tool_hit=False, asserted=False, success=False)),
            ("guard_blocked", dict(expect="repeat_query", called=["read_document"],
                                   results=[{"error_type": "no_progress"}],
                                   tool_hit=True, asserted=False, success=False)),
            ("guard_blocked", dict(expect="run_command", called=["run_command"],
                                   results=[{"error_type": "approval_policy_deny"}],
                                   tool_hit=True, asserted=False, success=False)),
            ("invalid_args", dict(expect="read_document", called=["read_document"],
                                  results=[{"error_type": "invalid_arguments"}],
                                  tool_hit=True, asserted=False, success=False)),
            ("no_tool_call", dict(expect="list_schedule", called=[], results=[],
                                  tool_hit=False, asserted=False, success=False)),
            ("wrong_tool", dict(expect="update_document", called=["read_document"],
                                results=[{"error_type": None}], tool_hit=False,
                                asserted=False, success=False)),
            ("assertion_miss", dict(expect="read_document", called=["read_document"],
                                    results=[], tool_hit=True, asserted=False, success=False)),
            ("engine_error", dict(expect="list_x", called=["list_x"], results=[{"error_type": "timeout"}],
                                  tool_hit=True, asserted=True, success=False)),
        ]
        for want, kwargs in bucket_cases:
            got = _turn_failure_bucket(**kwargs)
            if got != want:
                problems.append(f"分桶 {want} 实得 {got}")
        bucket_agg = _aggregate_results([
            {"id": "bk", "fullPass": False, "turnsPassed": 1, "finalStatePass": False,
             "turns": [{"bucket": "passed"}, {"bucket": "wrong_tool"}, {"bucket": "wrong_tool"}]},
        ])
        if bucket_agg["failureBuckets"] != {"passed": 1, "wrong_tool": 2}:
            problems.append(f"分桶汇总={bucket_agg['failureBuckets']}")
        problems += await _self_test_reject_branch()
        if problems:
            print("SELF-TEST FAIL:", problems, file=sys.stderr)
            return 1
        print("SELF-TEST OK: dispatches=3 fingerprints=2 empty=ok reject=ok buckets=ok")
        return 0

    if args.guard == "off":
        os.environ["AGENT_CONTINUATION_GUARD"] = "off"
    else:
        os.environ.pop("AGENT_CONTINUATION_GUARD", None)

    model_per_domain: dict[str, str] = {}
    if args.model_per_domain:
        try:
            loaded = json.loads(args.model_per_domain)
        except json.JSONDecodeError as exc:
            print(f"--model-per-domain 不是合法 JSON: {exc}", file=sys.stderr)
            return 2
        if not isinstance(loaded, dict):
            print("--model-per-domain 必须是 JSON 对象", file=sys.stderr)
            return 2
        model_per_domain = {str(key): str(value) for key, value in loaded.items()}

    cascade: dict[str, str] = {}
    if args.cascade:
        try:
            loaded_cascade = json.loads(args.cascade)
        except json.JSONDecodeError as exc:
            print(f"--cascade 不是合法 JSON: {exc}", file=sys.stderr)
            return 2
        if not isinstance(loaded_cascade, dict):
            print("--cascade 必须是 JSON 对象", file=sys.stderr)
            return 2
        cascade = {str(key): str(value) for key, value in loaded_cascade.items()}

    case_ids = [item.strip() for item in args.case_ids.split(",") if item.strip()]
    all_cases = {item["id"]: item for item in _load_json(args.cases_file)}
    if not case_ids:
        case_ids = (
            list(DEFAULT_CASES)
            if args.cases_file == "multiturn-cases.json"
            else list(all_cases)
        )
    missing = [item for item in case_ids if item not in all_cases]
    if missing:
        print(f"未知场景: {missing}", file=sys.stderr)
        return 2

    _disable_guidance()
    repeat = max(1, int(args.repeat))
    llm_factory = None
    base_url = str(args.base_url or "").strip()
    if base_url:
        key_env = str(args.api_key_env or "").strip()
        api_key = os.environ.get(key_env, "").strip() if key_env else ""
        if not api_key:
            print(f"api key 未配置(env {key_env or '(未指定)'}),拒绝空跑", file=sys.stderr)
            return 2
        secret_env = str(args.api_secret_env or "").strip()
        api_secret = os.environ.get(secret_env, "").strip() if secret_env else ""

        def llm_factory(model: str) -> Any:
            return OpenAICompatLLM(model, base_url, api_key, api_secret)

        payload_extra = {"baseUrl": base_url}
    else:
        payload_extra = {}
    results = []
    for case_id in case_ids:
        for run_index in range(repeat):
            result = await _run_case(
                all_cases[case_id],
                args.model,
                args.max_iterations,
                model_per_domain,
                llm_factory,
                cascade,
            )
            result["run"] = run_index
            results.append(result)
            print(
                f"[case] {case_id}#{run_index} {result.get('status')} "
                f"{result.get('turnsPassed')}/{len(result.get('turns') or [])}",
                flush=True,
            )

    ok = [item for item in results if item.get("status") == "ok"]
    total_turns = sum(len(item.get("turns") or []) for item in ok)
    passed_turns = sum(item.get("turnsPassed", 0) for item in ok)
    agg = _aggregate_results(ok)
    per_case = agg["perCase"]
    payload = {
        "bench": "agentloop-multiturn",
        "model": args.model,
        "modelPerDomain": model_per_domain,
        "cascade": cascade,
        **payload_extra,
        "guard": args.guard,
        "repeat": repeat,
        "cases": len(per_case),
        "turns": total_turns,
        "fullPass": sum(1 for item in ok if item.get("fullPass")),
        "fullPassRate": round(sum(1 for item in ok if item.get("fullPass")) / len(ok), 4) if ok else 0,
        "passedTurns": passed_turns,
        "turnPassRate": round(passed_turns / total_turns, 4) if total_turns else 0,
        "unsupported": [item["id"] for item in results if item.get("status") != "ok"],
        "runs": len(ok),
        "subagentDispatchesTotal": agg["subagentDispatchesTotal"],
        "prefixFingerprints": agg["prefixFingerprints"],
        "prefixFingerprintCount": agg["prefixFingerprintCount"],
        "failureBuckets": agg["failureBuckets"],
        "perCase": per_case,
        "details": results,
    }
    if args.out:
        out_path = Path(args.out)
        if not out_path.is_absolute():
            out_path = HERE / out_path
    else:
        out_path = HERE / f"agentloop-multiturn-{args.guard}-{args.model.replace(':', '_')}.json"
    out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({key: payload[key] for key in ("model", "guard", "cases", "turns", "fullPassRate", "turnPassRate")}, ensure_ascii=False))
    print(f"written: {out_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
