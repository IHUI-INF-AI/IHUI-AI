# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""生成中文企业工具调用评测集（确定性，可重跑）。

产物：fc-bench/enterprise/tools.json（24 枚工具）与 cases.json（200 条单轮用例）。
用例是合成场景，不是真实企业日志；每次生成结果逐字节一致。
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

OUT = Path(__file__).resolve().parent

TOOLS: list[dict[str, Any]] = [
    {
        "name": "schedule_event",
        "description": "创建日程并邀请参会人",
        "parameters": {
            "type": "object",
            "properties": {
                "event_title": {"type": "string"},
                "start_time": {"type": "string", "description": "ISO 8601 本地时间"},
                "duration_minutes": {"type": "integer"},
                "location": {"type": "string"},
                "attendees": {"type": "array", "items": {"type": "string"}},
            },
            "required": ["event_title", "start_time", "duration_minutes", "location", "attendees"],
            "additionalProperties": False,
        },
    },
    {
        "name": "list_schedule",
        "description": "查询某一天的日程",
        "parameters": {
            "type": "object",
            "properties": {"date": {"type": "string"}},
            "required": ["date"],
            "additionalProperties": False,
        },
    },
    {
        "name": "update_schedule",
        "description": "修改已有日程的时间和地点",
        "parameters": {
            "type": "object",
            "properties": {
                "event_id": {"type": "string"},
                "start_time": {"type": "string"},
                "location": {"type": "string"},
            },
            "required": ["event_id", "start_time", "location"],
            "additionalProperties": False,
        },
    },
    {
        "name": "create_document",
        "description": "在指定文件夹创建文档",
        "parameters": {
            "type": "object",
            "properties": {
                "title": {"type": "string"},
                "content": {"type": "string"},
                "folder": {"type": "string"},
            },
            "required": ["title", "content", "folder"],
            "additionalProperties": False,
        },
    },
    {
        "name": "read_document",
        "description": "读取文档正文",
        "parameters": {
            "type": "object",
            "properties": {"document_id": {"type": "string"}},
            "required": ["document_id"],
            "additionalProperties": False,
        },
    },
    {
        "name": "update_document",
        "description": "覆盖更新文档正文",
        "parameters": {
            "type": "object",
            "properties": {"document_id": {"type": "string"}, "content": {"type": "string"}},
            "required": ["document_id", "content"],
            "additionalProperties": False,
        },
    },
    {
        "name": "write_spreadsheet",
        "description": "向表格指定范围写入二维数组",
        "parameters": {
            "type": "object",
            "properties": {
                "spreadsheet_id": {"type": "string"},
                "range": {"type": "string"},
                "values": {"type": "array", "items": {"type": "array"}},
            },
            "required": ["spreadsheet_id", "range", "values"],
            "additionalProperties": False,
        },
    },
    {
        "name": "read_spreadsheet",
        "description": "读取表格指定范围",
        "parameters": {
            "type": "object",
            "properties": {"spreadsheet_id": {"type": "string"}, "range": {"type": "string"}},
            "required": ["spreadsheet_id", "range"],
            "additionalProperties": False,
        },
    },
    {
        "name": "create_spreadsheet",
        "description": "创建新表格并指定工作表名称",
        "parameters": {
            "type": "object",
            "properties": {
                "title": {"type": "string"},
                "sheet_names": {"type": "array", "items": {"type": "string"}},
            },
            "required": ["title", "sheet_names"],
            "additionalProperties": False,
        },
    },
    {
        "name": "submit_approval",
        "description": "发起审批申请",
        "parameters": {
            "type": "object",
            "properties": {
                "approval_type": {"type": "string"},
                "title": {"type": "string"},
                "amount": {"type": "number"},
                "reason": {"type": "string"},
            },
            "required": ["approval_type", "title", "amount", "reason"],
            "additionalProperties": False,
        },
    },
    {
        "name": "approve_request",
        "description": "批准或驳回一条审批",
        "parameters": {
            "type": "object",
            "properties": {
                "request_id": {"type": "string"},
                "decision": {"type": "string", "enum": ["approve", "reject"]},
                "comment": {"type": "string"},
            },
            "required": ["request_id", "decision", "comment"],
            "additionalProperties": False,
        },
    },
    {
        "name": "list_pending_approvals",
        "description": "按部门列出待审批事项",
        "parameters": {
            "type": "object",
            "properties": {"department": {"type": "string"}},
            "required": ["department"],
            "additionalProperties": False,
        },
    },
    {
        "name": "create_expense",
        "description": "创建报销单",
        "parameters": {
            "type": "object",
            "properties": {
                "employee_id": {"type": "string"},
                "amount": {"type": "number"},
                "category": {"type": "string"},
                "expense_date": {"type": "string"},
                "description": {"type": "string"},
            },
            "required": ["employee_id", "amount", "category", "expense_date", "description"],
            "additionalProperties": False,
        },
    },
    {
        "name": "submit_expense",
        "description": "提交已创建的报销单",
        "parameters": {
            "type": "object",
            "properties": {"expense_id": {"type": "string"}},
            "required": ["expense_id"],
            "additionalProperties": False,
        },
    },
    {
        "name": "query_reimbursement",
        "description": "查询员工某月报销进度",
        "parameters": {
            "type": "object",
            "properties": {"employee_id": {"type": "string"}, "month": {"type": "string"}},
            "required": ["employee_id", "month"],
            "additionalProperties": False,
        },
    },
    {
        "name": "create_contract",
        "description": "创建合同",
        "parameters": {
            "type": "object",
            "properties": {
                "contract_title": {"type": "string"},
                "counterparty": {"type": "string"},
                "amount": {"type": "number"},
                "start_date": {"type": "string"},
                "end_date": {"type": "string"},
            },
            "required": ["contract_title", "counterparty", "amount", "start_date", "end_date"],
            "additionalProperties": False,
        },
    },
    {
        "name": "query_contract",
        "description": "按合同编号查询合同",
        "parameters": {
            "type": "object",
            "properties": {"contract_id": {"type": "string"}},
            "required": ["contract_id"],
            "additionalProperties": False,
        },
    },
    {
        "name": "update_contract",
        "description": "修改合同单个字段",
        "parameters": {
            "type": "object",
            "properties": {
                "contract_id": {"type": "string"},
                "field": {"type": "string"},
                "new_value": {"type": "string"},
            },
            "required": ["contract_id", "field", "new_value"],
            "additionalProperties": False,
        },
    },
    {
        "name": "create_ticket",
        "description": "创建客服工单",
        "parameters": {
            "type": "object",
            "properties": {
                "customer_name": {"type": "string"},
                "issue": {"type": "string"},
                "priority": {"type": "string", "enum": ["low", "normal", "high", "urgent"]},
            },
            "required": ["customer_name", "issue", "priority"],
            "additionalProperties": False,
        },
    },
    {
        "name": "query_ticket",
        "description": "查询工单状态",
        "parameters": {
            "type": "object",
            "properties": {"ticket_id": {"type": "string"}},
            "required": ["ticket_id"],
            "additionalProperties": False,
        },
    },
    {
        "name": "reply_ticket",
        "description": "回复客户工单",
        "parameters": {
            "type": "object",
            "properties": {"ticket_id": {"type": "string"}, "message": {"type": "string"}},
            "required": ["ticket_id", "message"],
            "additionalProperties": False,
        },
    },
    {
        "name": "query_orders",
        "description": "按客户、状态和起始日期查询订单",
        "parameters": {
            "type": "object",
            "properties": {
                "customer_id": {"type": "string"},
                "status": {"type": "string"},
                "start_date": {"type": "string"},
            },
            "required": ["customer_id", "status", "start_date"],
            "additionalProperties": False,
        },
    },
    {
        "name": "query_customers",
        "description": "按区域和关键词查询客户",
        "parameters": {
            "type": "object",
            "properties": {"region": {"type": "string"}, "keyword": {"type": "string"}},
            "required": ["region", "keyword"],
            "additionalProperties": False,
        },
    },
    {
        "name": "query_inventory",
        "description": "查询指定仓库的 SKU 库存",
        "parameters": {
            "type": "object",
            "properties": {"sku": {"type": "string"}, "warehouse": {"type": "string"}},
            "required": ["sku", "warehouse"],
            "additionalProperties": False,
        },
    },
]

TOPICS = ["产品评审会", "季度复盘会", "客户方案评审", "供应链周会", "预算沟通会", "招聘面试复盘", "安全演练", "版本发布会"]
PEOPLE = [["张伟", "李娜"], ["王强", "赵敏"], ["陈晨", "刘洋"], ["周涛", "孙悦"], ["吴磊", "郑爽"], ["冯雪", "何军"], ["许静", "邓超"], ["曹阳", "彭蕾"]]
DATES = ["2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17"]
TIMES = ["09:30", "10:00", "14:00", "15:30", "16:00", "11:00", "13:30", "17:00"]
ROOMS = ["会议室 A", "会议室 B", "线上腾讯会议", "3 楼培训室", "会议室 C", "线上飞书会议", "1 楼洽谈室", "会议室 D"]
AMOUNTS = [1280, 3560, 8600, 24000, 560, 12800, 4300, 98000]
CUSTOMERS = ["长春星海科技", "吉林恒达商贸", "沈阳云帆网络", "哈尔滨北辰制造"]
SKUS = ["IHUI-PRO-01", "IHUI-LITE-02", "IHUI-ENT-03", "IHUI-MINI-04"]


def event_cases() -> list[dict[str, Any]]:
    out = []
    for i in range(8):
        title, date, time, room, people = TOPICS[i], DATES[i], TIMES[i], ROOMS[i], PEOPLE[i]
        out.append(
            {
                "id": f"schedule-event-{i + 1:02d}",
                "domain": "日程",
                "prompt": f"帮我安排{title}，{date} {time} 开始，开 60 分钟，地点{room}，参会人{'、'.join(people)}。",
                "expected": {
                    "tool": "schedule_event",
                    "args": {
                        "event_title": title,
                        "start_time": f"{date}T{time}:00",
                        "duration_minutes": 60,
                        "location": room,
                        "attendees": people,
                    },
                },
            }
        )
    return out


def list_schedule_cases() -> list[dict[str, Any]]:
    return [
        {
            "id": f"schedule-list-{i + 1:02d}",
            "domain": "日程",
            "prompt": f"看看我 {DATES[i]} 那天有哪些安排。",
            "expected": {"tool": "list_schedule", "args": {"date": DATES[i]}},
        }
        for i in range(8)
    ]


def update_schedule_cases() -> list[dict[str, Any]]:
    return [
        {
            "id": f"schedule-update-{i + 1:02d}",
            "domain": "日程",
            "prompt": f"把日程 EVT-20{i + 1:02d} 改到 {DATES[i]} {TIMES[i]}，地点换成{ROOMS[i]}。",
            "expected": {
                "tool": "update_schedule",
                "args": {"event_id": f"EVT-20{i + 1:02d}", "start_time": f"{DATES[i]}T{TIMES[i]}:00", "location": ROOMS[i]},
            },
        }
        for i in range(8)
    ]


def doc_cases() -> list[dict[str, Any]]:
    out = []
    for i in range(8):
        title = f"{TOPICS[i]}纪要"
        content = f"{DATES[i]} 的{TOPICS[i]}结论：按计划推进，负责人{'、'.join(PEOPLE[i])}。"
        out.append(
            {
                "id": f"doc-create-{i + 1:02d}",
                "domain": "文档",
                "prompt": f"在“项目文档/{TOPICS[i]}”文件夹新建文档《{title}》，正文写：{content}",
                "expected": {"tool": "create_document", "args": {"title": title, "content": content, "folder": f"项目文档/{TOPICS[i]}"}},
            }
        )
    return out


def read_doc_cases() -> list[dict[str, Any]]:
    return [
        {
            "id": f"doc-read-{i + 1:02d}",
            "domain": "文档",
            "prompt": f"打开文档 DOC-31{i + 1:02d}，把正文念给我听。",
            "expected": {"tool": "read_document", "args": {"document_id": f"DOC-31{i + 1:02d}"}},
        }
        for i in range(8)
    ]


def update_doc_cases() -> list[dict[str, Any]]:
    return [
        {
            "id": f"doc-update-{i + 1:02d}",
            "domain": "文档",
            "prompt": f"把文档 DOC-41{i + 1:02d} 的正文整体替换成：{TOPICS[i]}改期到 {DATES[i]}，请知悉。",
            "expected": {"tool": "update_document", "args": {"document_id": f"DOC-41{i + 1:02d}", "content": f"{TOPICS[i]}改期到 {DATES[i]}，请知悉。"}},
        }
        for i in range(8)
    ]


def spreadsheet_cases() -> list[dict[str, Any]]:
    out = []
    for i in range(8):
        values = [["日期", "金额"], [DATES[i], AMOUNTS[i]]]
        out.append(
            {
                "id": f"sheet-write-{i + 1:02d}",
                "domain": "表格",
                "prompt": f"往表格 SHT-52{i + 1:02d} 的 A1:B2 写入两行：第一行“日期、金额”，第二行“{DATES[i]}、{AMOUNTS[i]}”。",
                "expected": {"tool": "write_spreadsheet", "args": {"spreadsheet_id": f"SHT-52{i + 1:02d}", "range": "A1:B2", "values": values}},
            }
        )
    return out


def read_sheet_cases() -> list[dict[str, Any]]:
    ranges = ["A1:D10", "B2:F20", "A1:B2", "C1:C30", "A1:Z100", "B3:E8", "A1:A5", "D1:H20"]
    return [
        {
            "id": f"sheet-read-{i + 1:02d}",
            "domain": "表格",
            "prompt": f"读一下表格 SHT-62{i + 1:02d} 的 {ranges[i]} 区域。",
            "expected": {"tool": "read_spreadsheet", "args": {"spreadsheet_id": f"SHT-62{i + 1:02d}", "range": ranges[i]}},
        }
        for i in range(8)
    ]


def create_sheet_cases() -> list[dict[str, Any]]:
    names = [["汇总", "明细"], ["12月", "11月"], ["收入", "成本", "利润"], ["待办", "已完成"], ["客户", "订单"], ["预算", "实际"], ["日", "周", "月"], ["A 组", "B 组"]]
    return [
        {
            "id": f"sheet-create-{i + 1:02d}",
            "domain": "表格",
            "prompt": f"新建一个叫《{TOPICS[i]}数据》的表格，工作表分别是{'、'.join(names[i])}。",
            "expected": {"tool": "create_spreadsheet", "args": {"title": f"{TOPICS[i]}数据", "sheet_names": names[i]}},
        }
        for i in range(8)
    ]


def approval_cases() -> list[dict[str, Any]]:
    types = ["采购", "用印", "差旅", "付款", "合同", "招聘", "外包", "预算"]
    return [
        {
            "id": f"approval-submit-{i + 1:02d}",
            "domain": "审批",
            "prompt": f"发起一笔{types[i]}审批，标题“{TOPICS[i]}申请”，金额 {AMOUNTS[i]} 元，原因是{i + 1}月业务需要。",
            "expected": {"tool": "submit_approval", "args": {"approval_type": types[i], "title": f"{TOPICS[i]}申请", "amount": AMOUNTS[i], "reason": f"{i + 1}月业务需要"}},
        }
        for i in range(8)
    ]


def approve_cases() -> list[dict[str, Any]]:
    decisions = ["approve", "reject", "approve", "approve", "reject", "approve", "reject", "approve"]
    comments = ["同意，按预算执行", "金额超预算，退回重报", "同意采购", "材料齐全，通过", "供应商资质不足", "同意用印", "合同条款需法务复核", "同意付款"]
    return [
        {
            "id": f"approval-decide-{i + 1:02d}",
            "domain": "审批",
            "prompt": f"审批单 APR-73{i + 1:02d} {'通过' if decisions[i] == 'approve' else '驳回'}，意见写“{comments[i]}”。",
            "expected": {"tool": "approve_request", "args": {"request_id": f"APR-73{i + 1:02d}", "decision": decisions[i], "comment": comments[i]}},
        }
        for i in range(8)
    ]


def pending_cases() -> list[dict[str, Any]]:
    depts = ["产品部", "研发部", "财务部", "市场部", "销售部", "人力资源部", "法务部", "供应链部"]
    return [
        {
            "id": f"approval-pending-{i + 1:02d}",
            "domain": "审批",
            "prompt": f"列一下{depts[i]}现在待审批的单子。",
            "expected": {"tool": "list_pending_approvals", "args": {"department": depts[i]}},
        }
        for i in range(8)
    ]


def expense_cases() -> list[dict[str, Any]]:
    cats = ["差旅", "餐饮", "办公用品", "交通", "住宿", "培训", "通讯", "招待"]
    return [
        {
            "id": f"expense-create-{i + 1:02d}",
            "domain": "报销",
            "prompt": f"给员工 EMP-0{i + 1} 建一张{cats[i]}报销单，金额 {AMOUNTS[i]} 元，发生日期 {DATES[i]}，说明“{TOPICS[i]}相关支出”。",
            "expected": {"tool": "create_expense", "args": {"employee_id": f"EMP-0{i + 1}", "amount": AMOUNTS[i], "category": cats[i], "expense_date": DATES[i], "description": f"{TOPICS[i]}相关支出"}},
        }
        for i in range(8)
    ]


def submit_expense_cases() -> list[dict[str, Any]]:
    return [
        {
            "id": f"expense-submit-{i + 1:02d}",
            "domain": "报销",
            "prompt": f"把报销单 EXP-82{i + 1:02d} 提交审批。",
            "expected": {"tool": "submit_expense", "args": {"expense_id": f"EXP-82{i + 1:02d}"}},
        }
        for i in range(8)
    ]


def reimbursement_cases() -> list[dict[str, Any]]:
    months = ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12", "2026-06", "2026-05"]
    return [
        {
            "id": f"expense-query-{i + 1:02d}",
            "domain": "报销",
            "prompt": f"查一下员工 EMP-1{i + 1} 在 {months[i]} 的报销到哪一步了。",
            "expected": {"tool": "query_reimbursement", "args": {"employee_id": f"EMP-1{i + 1}", "month": months[i]}},
        }
        for i in range(8)
    ]


def contract_cases() -> list[dict[str, Any]]:
    out = []
    for i in range(8):
        out.append(
            {
                "id": f"contract-create-{i + 1:02d}",
                "domain": "合同",
                "prompt": f"和{CUSTOMERS[i % 4]}签一份《{TOPICS[i]}服务合同》，金额 {AMOUNTS[i]} 元，从 {DATES[i]} 到 2027-12-31。",
                "expected": {
                    "tool": "create_contract",
                    "args": {
                        "contract_title": f"{TOPICS[i]}服务合同",
                        "counterparty": CUSTOMERS[i % 4],
                        "amount": AMOUNTS[i],
                        "start_date": DATES[i],
                        "end_date": "2027-12-31",
                    },
                },
            }
        )
    return out


def contract_query_cases() -> list[dict[str, Any]]:
    return [
        {
            "id": f"contract-query-{i + 1:02d}",
            "domain": "合同",
            "prompt": f"把合同 CT-93{i + 1:02d} 的详情调出来。",
            "expected": {"tool": "query_contract", "args": {"contract_id": f"CT-93{i + 1:02d}"}},
        }
        for i in range(8)
    ]


def contract_update_cases() -> list[dict[str, Any]]:
    fields = ["amount", "end_date", "counterparty", "amount", "end_date", "counterparty", "amount", "end_date"]
    values = ["150000", "2028-06-30", "吉林新元科技", "88000", "2028-12-31", "长春智联", "320000", "2027-09-30"]
    return [
        {
            "id": f"contract-update-{i + 1:02d}",
            "domain": "合同",
            "prompt": f"把合同 CT-94{i + 1:02d} 的 {fields[i]} 改成 {values[i]}。",
            "expected": {"tool": "update_contract", "args": {"contract_id": f"CT-94{i + 1:02d}", "field": fields[i], "new_value": values[i]}},
        }
        for i in range(8)
    ]


def ticket_cases() -> list[dict[str, Any]]:
    issues = ["登录后一直转圈", "发票抬头开错", "订单显示已签收但没收到", "账号被锁定", "导出报表乱码", "支付成功但订单未生成", "无法上传附件", "会员权益未到账"]
    priorities = ["high", "normal", "urgent", "high", "normal", "urgent", "low", "normal"]
    return [
        {
            "id": f"ticket-create-{i + 1:02d}",
            "domain": "客服",
            "prompt": f"客户“{CUSTOMERS[i % 4]}”反馈：{issues[i]}，优先级{priorities[i]}，建个工单。",
            "expected": {"tool": "create_ticket", "args": {"customer_name": CUSTOMERS[i % 4], "issue": issues[i], "priority": priorities[i]}},
        }
        for i in range(8)
    ]


def ticket_query_cases() -> list[dict[str, Any]]:
    return [
        {
            "id": f"ticket-query-{i + 1:02d}",
            "domain": "客服",
            "prompt": f"看下工单 TK-15{i + 1:02d} 现在什么状态。",
            "expected": {"tool": "query_ticket", "args": {"ticket_id": f"TK-15{i + 1:02d}"}},
        }
        for i in range(8)
    ]


def ticket_reply_cases() -> list[dict[str, Any]]:
    messages = [
        "已定位为缓存问题，正在回滚，预计 30 分钟恢复。",
        "发票已重开，新的下载链接已发到您邮箱。",
        "已联系承运商核实，今天 18 点前给您答复。",
        "账号已解锁，请重新登录并修改密码。",
        "乱码问题已修复，请清缓存后重新导出。",
        "支付通道已补单，订单会在 10 分钟内生成。",
        "附件大小限制为 20MB，请压缩后重试。",
        "权益已补发，请退出重进小程序查看。",
    ]
    return [
        {
            "id": f"ticket-reply-{i + 1:02d}",
            "domain": "客服",
            "prompt": f"回复工单 TK-16{i + 1:02d}，告诉客户：{messages[i]}",
            "expected": {"tool": "reply_ticket", "args": {"ticket_id": f"TK-16{i + 1:02d}", "message": messages[i]}},
        }
        for i in range(8)
    ]


def order_cases() -> list[dict[str, Any]]:
    statuses = ["paid", "shipped", "completed", "refunded", "paid", "shipped", "completed", "cancelled"]
    return [
        {
            "id": f"data-orders-{i + 1:02d}",
            "domain": "数据",
            "prompt": f"查客户 CUST-2{i + 1:02d} 从 {DATES[i]} 起状态为 {statuses[i]} 的订单。",
            "expected": {"tool": "query_orders", "args": {"customer_id": f"CUST-2{i + 1:02d}", "status": statuses[i], "start_date": DATES[i]}},
        }
        for i in range(8)
    ]


def customer_cases() -> list[dict[str, Any]]:
    regions = ["吉林", "辽宁", "黑龙江", "北京", "上海", "广东", "浙江", "江苏"]
    keywords = ["科技", "商贸", "网络", "制造", "教育", "医疗", "物流", "能源"]
    return [
        {
            "id": f"data-customers-{i + 1:02d}",
            "domain": "数据",
            "prompt": f"找一下{regions[i]}地区名称里带“{keywords[i]}”的客户。",
            "expected": {"tool": "query_customers", "args": {"region": regions[i], "keyword": keywords[i]}},
        }
        for i in range(8)
    ]


def inventory_cases() -> list[dict[str, Any]]:
    warehouses = ["长春仓", "沈阳仓", "哈尔滨仓", "北京仓", "上海仓", "广州仓", "成都仓", "武汉仓"]
    return [
        {
            "id": f"data-inventory-{i + 1:02d}",
            "domain": "数据",
            "prompt": f"查一下{warehouses[i]}里 {SKUS[i % 4]} 还有多少库存。",
            "expected": {"tool": "query_inventory", "args": {"sku": SKUS[i % 4], "warehouse": warehouses[i]}},
        }
        for i in range(8)
    ]


def build() -> list[dict[str, Any]]:
    groups = [
        event_cases(),
        list_schedule_cases(),
        update_schedule_cases(),
        doc_cases(),
        read_doc_cases(),
        update_doc_cases(),
        spreadsheet_cases(),
        read_sheet_cases(),
        create_sheet_cases(),
        approval_cases(),
        approve_cases(),
        pending_cases(),
        expense_cases(),
        submit_expense_cases(),
        reimbursement_cases(),
        contract_cases(),
        contract_query_cases(),
        contract_update_cases(),
        ticket_cases(),
        ticket_query_cases(),
        ticket_reply_cases(),
        order_cases(),
        customer_cases(),
        inventory_cases(),
    ]
    cases = [case for group in groups for case in group]
    # 24 组 × 8 = 192；补 8 条跨域组合问法，测“同一句里有多个业务对象时选对工具”。
    extras = [
        ("日程", "下周一上午十点安排一场 90 分钟的产品评审会，地点会议室 A，参会人张伟和李娜，别和已有日程冲突。", "schedule_event", {"event_title": "产品评审会", "start_time": "2026-12-07T10:00:00", "duration_minutes": 90, "location": "会议室 A", "attendees": ["张伟", "李娜"]}),
        ("文档", "把这次产品评审会的结论写进《12月产品评审纪要》，放在“项目文档/产品”文件夹。", "create_document", {"title": "12月产品评审纪要", "content": "本次产品评审会结论：按计划推进。", "folder": "项目文档/产品"}),
        ("表格", "在表格 SHT-9901 的 A1:C1 写入表头：客户、订单数、金额。", "write_spreadsheet", {"spreadsheet_id": "SHT-9901", "range": "A1:C1", "values": [["客户", "订单数", "金额"]]}),
        ("审批", "帮我发起一笔 48000 元的付款审批，标题“12月供应商付款”，原因写“按合同节点付款”。", "submit_approval", {"approval_type": "付款", "title": "12月供应商付款", "amount": 48000, "reason": "按合同节点付款"}),
        ("报销", "员工 EMP-09 的 12 月差旅报销单 EXP-9901 帮我提交一下。", "submit_expense", {"expense_id": "EXP-9901"}),
        ("合同", "查一下合同 CT-9901 的对方公司是谁。", "query_contract", {"contract_id": "CT-9901"}),
        ("客服", "客户“长春星海科技”说付款成功但订单没生成，优先级 urgent，建单。", "create_ticket", {"customer_name": "长春星海科技", "issue": "付款成功但订单没生成", "priority": "urgent"}),
        ("数据", "查长春仓 IHUI-PRO-01 的库存。", "query_inventory", {"sku": "IHUI-PRO-01", "warehouse": "长春仓"}),
    ]
    for i, (domain, prompt, tool, args) in enumerate(extras, 1):
        cases.append({"id": f"cross-{i:02d}", "domain": domain, "prompt": prompt, "expected": {"tool": tool, "args": args}})
    return cases


if __name__ == "__main__":
    cases = build()
    assert len(cases) == 200, len(cases)
    assert len({case["id"] for case in cases}) == 200
    (OUT / "tools.json").write_text(json.dumps(TOOLS, ensure_ascii=False, indent=2), encoding="utf-8")
    (OUT / "cases.json").write_text(json.dumps(cases, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"tools={len(TOOLS)} cases={len(cases)}")
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
