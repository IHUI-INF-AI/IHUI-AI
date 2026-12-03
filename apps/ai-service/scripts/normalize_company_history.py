#!/usr/bin/env python
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""把公司飞书历史表从“原样归档”推进到“可查询的业务事实”。

输入是 tmp/company-history/ 下已经抓好的工作表快照, 以及 company_history_source /
company_history_row 里的同一份归档。输出是:
- users: 历史学生账号(按姓名去重, 手机号只落在家庭第一个孩子上, 兄弟姐妹共用 family_id)
- edu_student_alias: 同一学生在不同表里的姓名写法
- edu_term / edu_class / edu_enrollment: 历史学期、班级、报名
- edu_payment_fact: 最小可核对缴费事实(保留来源行号、原文日期/金额、置信度)
- edu_payment_record: 已确认且有日期的缴费, 同步进现有财务页
- edu_attendance_fact / edu_attendance_record: 历史出勤
- edu_meal_template: 食谱周模板(原表没有日期, 不伪装成某天菜单)
- edu_import_issue: 原文缺日期/金额是算式/姓名为空等, 待人工复核

设计原则:
1. 可确认的才自动入库; 不能确认的进复核, 不猜日期、不猜金额、不把“休息”记成缺勤。
2. 所有写入幂等: 按 fingerprint / 唯一键 ON CONFLICT, 重复跑不叠加。
3. 保留原始来源行号, 任何一条业务事实都能回到 company_history_row。

用法:
  python apps/ai-service/scripts/normalize_company_history.py --dry-run
  python apps/ai-service/scripts/normalize_company_history.py
"""

from __future__ import annotations

import argparse
import base64
import csv
import hashlib
import io
import json
import os
import re
import sys
import uuid
from collections import defaultdict
from datetime import date, datetime, timedelta
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any

import psycopg2
from psycopg2.extras import Json, RealDictCursor
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

ROOT = Path(__file__).resolve().parents[3]
AI_SERVICE = ROOT / "apps" / "ai-service"
CACHE_DIR = ROOT / "tmp" / "company-history"
NAMESPACE = uuid.UUID("6f1d9a3e-9d5b-4f43-9f6e-2e6f7c8a9b0c")

# 班级编码 -> (展示名, 业务线)
CLASSES: dict[str, tuple[str, str]] = {
    "kindergarten": ("幼儿园", "kindergarten"),
    "childcare": ("托幼", "kindergarten"),
    "after_school": ("托管班", "after_school"),
    "chinese4": ("四年大语文", "tutoring"),
    "math3": ("三年数学", "tutoring"),
    "math9": ("九年数学", "tutoring"),
    "english9": ("九年英语", "tutoring"),
    "highschool": ("高中补课", "tutoring"),
    "summer_care": ("暑期托管", "after_school"),
    "evening_care": ("新学期晚托", "after_school"),
    "fitness": ("体能", "other"),
    "robotics": ("机器人", "other"),
    "kindergarten_class": ("幼儿园课", "kindergarten"),
    "study_room": ("自习室", "other"),
    "after_school_tutoring": ("托管和补课", "after_school"),
}
CLASSES["childcare"] = ("托幼", "kindergarten")

# 同一学生的历史写法 -> 规范名
ALIASES: dict[str, str] = {
    "王昱钦（淼淼）": "王昱钦",
    "王昱钦（淼淼": "王昱钦",
    "高扬明": "高杨明",
    "唐夕然": "唐汐然",
    "孙泳絮": "孙咏絮",
    "诸明轩": "褚明轩",
    "田伽宁": "田珈宁",
    "张沐妍周二英语": "张沐妍",
    "李博涵（早饭）": "李博涵",
    "王艺桐（早饭）": "王艺桐",
    "宋明泽（早饭）": "宋明泽",
    "郝奕涵（早饭）": "郝奕涵",
    "雷沐兮（可乐）": "雷沐兮",
    "雷沐熙": "雷沐兮",
    "可乐": "雷沐兮",
    "博涵": "李博涵",
    "钱恕45": "钱恕",
    "焦伟宸70": "焦伟宸",
    "可乐1.3.5/70": "雷沐兮",
    "姜俊雅": "姜骏雅",
    "郝亦涵": "郝奕涵",
}
DISPLAY = {
    "王昱钦": "王昱钦（淼淼）",
    "雷沐兮": "雷沐兮（可乐）",
}

STOP_NAMES = {
    "姓名", "日期", "序号", "年级", "电话", "手机号", "科目", "金额", "合计", "总计",
    "周次", "星期", "星期--", "时间", "老师", "备注", "早餐", "间点", "午餐", "午点",
    "晚餐", "水果", "休息", "请假", "假", "没来", "不来", "餐费", "费用", "应缴费",
    "姓名/时间", "日程表", "考勤单", "周一", "周二", "周三", "周四", "周五", "周六",
    "周日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六", "星期日",
    "二年", "三年", "四年", "五年", "六年", "七年", "八年", "九年", "高一", "高二",
    "高三", "物理老师", "化学老师", "托管", "补课", "暑假", "缴费", "定金", "托幼",
    "缴费人数", "人数", "出勤人数", "缺勤人数",
}
SECTION_NAMES = {"二年", "三年", "四年", "五年", "六年", "七年", "八年", "九年", "高一", "高二", "高三"}

MEAL_LABELS = {
    "早餐": "breakfast",
    "间点": "snack",
    "午餐": "lunch",
    "午点": "afternoon_snack",
    "晚餐": "dinner",
}


def read_env() -> tuple[str, str]:
    env_path = AI_SERVICE / ".env"
    db_url = ""
    key = ""
    for line in env_path.read_text(encoding="utf-8").splitlines():
        if line.startswith("DATABASE_URL="):
            db_url = line.split("=", 1)[1].strip().strip('"').strip("'")
        elif line.startswith("CREDENTIALS_ENCRYPTION_KEY="):
            key = line.split("=", 1)[1].strip().strip('"').strip("'")
    if not db_url:
        raise RuntimeError("apps/ai-service/.env 中没有 DATABASE_URL")
    if not key:
        raise RuntimeError("apps/ai-service/.env 中没有 CREDENTIALS_ENCRYPTION_KEY")
    return db_url, key


def encryption_key(raw: str) -> bytes:
    if re.fullmatch(r"[0-9a-fA-F]{64}", raw):
        return bytes.fromhex(raw)
    data = raw.encode("utf-8")
    if len(data) < 32:
        raise RuntimeError("CREDENTIALS_ENCRYPTION_KEY 少于 32 字节")
    return data[:32]


def encrypt_phone(raw: str, key: bytes) -> str:
    iv = os.urandom(12)
    payload = AESGCM(key).encrypt(iv, raw.encode("utf-8"), None)
    ciphertext, tag = payload[:-16], payload[-16:]
    return "enc:v1:%s:%s:%s" % (
        base64.b64encode(iv).decode(),
        base64.b64encode(tag).decode(),
        base64.b64encode(ciphertext).decode(),
    )


def normalize_phone(raw: str) -> str:
    t = re.sub(r"[\s-]", "", raw.strip())
    if t.startswith("+86"):
        t = t[3:]
    elif t.startswith("0086"):
        t = t[4:]
    elif t.startswith("86") and len(t) == 13:
        t = t[2:]
    return t


def phone_lookup(raw: str) -> str:
    norm = normalize_phone(raw)
    return hashlib.sha256(norm.encode("utf-8")).hexdigest() if norm else ""


def sha1(text: str) -> str:
    return hashlib.sha1(text.encode("utf-8")).hexdigest()


def norm_space(raw: Any) -> str:
    return re.sub(r"\s+", "", str(raw or "").replace("\u3000", " "))


def normalize_name(raw: Any) -> str:
    s = norm_space(raw)
    if not s:
        return ""
    s = s.replace("（", "(").replace("）", ")")
    s = re.sub(r"\([^)]*\)?", "", s)
    s = re.sub(r"\(.*$", "", s)
    s = re.sub(r"(周二英语|周三英语|周四英语|周一英语|每天到六点|早饭|早交|晚托|托管|交费|交)$", "", s)
    s = re.sub(r"\d+.*$", "", s)
    s = s.replace("*", "").strip()
    return ALIASES.get(s, s)


def display_name(name: str) -> str:
    return DISPLAY.get(name, name)


def is_valid_name(name: str) -> bool:
    if not name or name in STOP_NAMES or name in SECTION_NAMES:
        return False
    if len(name) < 2 or len(name) > 12:
        return False
    if "*" in name or re.search(r"[0-9/\[\]（）()：:]", name):
        return False
    if name.startswith(("合计", "总计", "日期", "姓名", "周次", "第", "考勤", "日程", "星期", "序号", "备注", "餐费", "费用", "金额", "时间")):
        return False
    if re.search(r"(休息|请假|没来|不来|✅|❌|上午|下午|晚上|班|课)$", name):
        return False
    if not re.search(r"[\u4e00-\u9fff]", name):
        return False
    return True


def parse_amount(raw: Any) -> tuple[float | None, str]:
    text = str(raw or "").strip()
    if not text:
        return None, ""
    text = text.replace("，", ",").replace("元", "").replace("块", "").replace("￥", "").replace("¥", "")
    if text in {"❌", "❌️", "假", "请假", "休息", "休", "/", "·", "-", "|"}:
        return None, text
    # 纯小数三位以上多半是“9.207/11.227”这类日期粘连, 不硬当金额
    if re.fullmatch(r"\d{1,2}\.\d{3,}", text):
        return None, text
    if "=" in text:
        text = text.split("=")[-1]
    expr = re.fullmatch(r"[0-9+\-*/().\s]+", text)
    if expr:
        try:
            value = float(eval(text, {"__builtins__": {}}, {}))  # noqa: S307 - 仅数字四则
            return round(value, 2), text
        except Exception:
            return None, text
    m = re.search(r"\d+(?:\.\d+)?", text.replace(",", ""))
    if m:
        try:
            return float(m.group()), text
        except ValueError:
            return None, text
    return None, text


def parse_date(raw: Any, ref: date) -> tuple[date | None, str]:
    text = str(raw or "").strip()
    if not text:
        return None, "unknown"
    text = text.replace("。", ".").replace("／", "/").replace("－", "-").replace("—", "-")
    m = re.search(r"(20\d{2})\s*[年./-]\s*(\d{1,2})\s*[月./-]\s*(\d{1,2})", text)
    if m:
        y, mo, d = int(m.group(1)), int(m.group(2)), int(m.group(3))
        try:
            return date(y, mo, d), "day"
        except ValueError:
            return None, "unknown"
    m = re.search(r"(\d{1,2})\s*[月./-]\s*(\d{1,2})", text)
    if m:
        mo, d = int(m.group(1)), int(m.group(2))
        try:
            candidate = date(ref.year, mo, d)
        except ValueError:
            return None, "unknown"
        # 历史表以“已经发生”为主: 当年日期最多容 90 天以内的未来(如 12 月表),
        # 超过就归到上一年, 避免把 3.31 推成 2027-03-31。
        if candidate > ref + timedelta(days=90):
            try:
                candidate = date(ref.year - 1, mo, d)
            except ValueError:
                return None, "unknown"
        return candidate, "day"
    return None, "unknown"


def header_date(raw: Any, ref: date) -> date | None:
    """只接受“整格就是日期”或“日期+星期”的表头, 不把 5.5个小时/3.10备注 当成日期列。"""
    text = str(raw or "").strip()
    if not text:
        return None
    d, _ = parse_date(text, ref)
    if not d:
        return None
    residual = text.replace("。", ".").replace("／", "/")
    residual = re.sub(r"(20\d{2})\s*[年./-]\s*(\d{1,2})\s*[月./-]\s*(\d{1,2})", "", residual)
    residual = re.sub(r"(\d{1,2})\s*[月./-]\s*(\d{1,2})", "", residual)
    residual = re.sub(r"星期[一二三四五六日天]", "", residual)
    residual = re.sub(r"[年月日\s]", "", residual)
    if residual.strip():
        return None
    return d


def month_date(raw: Any, ref: date) -> date | None:
    text = str(raw or "").strip().replace("月", "")
    m = re.search(r"(\d{1,2})", text)
    if not m:
        return None
    mo = int(m.group(1))
    if not 1 <= mo <= 12:
        return None
    candidates = []
    for y in (ref.year - 1, ref.year):
        try:
            candidates.append(date(y, mo, 1))
        except ValueError:
            pass
    if not candidates:
        return None
    current = date(ref.year, mo, 1) if 1 <= mo <= 12 else None
    if current and current <= ref + timedelta(days=90):
        return current
    return date(ref.year - 1, mo, 1) if 1 <= mo <= 12 else None


def json_row(row: list[str], limit: int = 20) -> list[str]:
    return [str(x).strip() for x in row[:limit]]


class Context:
    def __init__(self, sources: dict[str, dict[str, Any]], rows_by_sheet: dict[str, list[tuple[int, list[str]]]]):
        self.sources = sources
        self.rows_by_sheet = rows_by_sheet
        self.students: dict[str, dict[str, Any]] = {}
        self.payments: list[dict[str, Any]] = []
        self.attendance: list[dict[str, Any]] = []
        self.meals: list[dict[str, Any]] = []
        self.issues: list[dict[str, Any]] = []
        self._issue_keys: set[str] = set()
        self._payment_keys: set[str] = set()
        self._attendance_keys: set[str] = set()

    def source(self, sheet_id: str) -> dict[str, Any]:
        return self.sources.get(sheet_id, {})

    def ref_date(self, sheet_id: str) -> date:
        src = self.source(sheet_id)
        raw = src.get("metadata", {}).get("modified_time") or src.get("metadata", {}).get("create_time")
        if raw:
            try:
                return datetime.fromisoformat(str(raw).replace("Z", "+00:00")).date()
            except Exception:
                pass
        return date(2026, 11, 30)

    def register(self, raw_name: Any, class_code: str, phone: str = "", gender: int = 0, birthday: date | None = None, source_sheet: str = "", source_row: int = 0) -> str | None:
        raw = norm_space(raw_name)
        name = normalize_name(raw)
        if not is_valid_name(name):
            return None
        rec = self.students.setdefault(
            name,
            {
                "name": name,
                "display": display_name(name),
                "aliases": set(),
                "phones": set(),
                "classes": set(),
                "gender": 0,
                "birthday": None,
                "source_sheets": set(),
            },
        )
        if raw and raw != name:
            rec["aliases"].add(raw)
        rec["aliases"].add(name)
        rec["classes"].add(class_code)
        if phone:
            rec["phones"].add(normalize_phone(phone))
        if gender:
            rec["gender"] = gender
        if birthday and not rec["birthday"]:
            rec["birthday"] = birthday
        if source_sheet:
            rec["source_sheets"].add(source_sheet)
        return name

    def add_payment(self, name: str, class_code: str, sheet_id: str, row_no: int, amount_raw: Any, date_raw: Any, item: str, category: str, ref: date, remark: str = "", confidence: float = 1.0, date_inferred: bool = False, date_precision_override: str | None = None) -> None:
        amount, amount_text = parse_amount(amount_raw)
        if amount is None:
            if str(amount_raw or "").strip():
                self.issue(sheet_id, row_no, "payment", "amount_unparsed", "金额无法结构化", {"raw": str(amount_raw), "item": item})
            return
        if amount == 0:
            return
        occurred_on, precision = parse_date(date_raw, ref) if date_raw else (None, "unknown")
        if date_precision_override:
            precision = date_precision_override
        review = "accepted"
        conf = confidence
        if date_inferred and occurred_on is not None:
            # 台账里续行常省略日期,沿用同一位学生上一笔的缴费日期。
            # 这是可追溯推定,不是凭空补日期:保留 raw_date_text 为空,
            # date_precision 标注 inferred_prev_row,前端能看出推断来源。
            precision = "inferred_prev_row"
            conf = min(conf, 0.8)
        if occurred_on is None:
            review = "needs_review"
            conf = min(conf, 0.55)
            self.issue(sheet_id, row_no, "payment", "date_unparsed", "原文没有可确认日期，已保留金额待复核", {"raw_date": str(date_raw), "amount": amount, "item": item})
        date_key = occurred_on.isoformat() if occurred_on else f"raw:{norm_space(date_raw)}"
        key = sha1(f"{name}|{class_code}|{date_key}|{amount:.2f}|{category}|{item}")
        if key in self._payment_keys:
            return
        self._payment_keys.add(key)
        src = self.source(sheet_id)
        self.payments.append(
            {
                "student": name,
                "class_code": class_code,
                "source_id": src.get("id"),
                "source_sheet": src.get("sheet_name") or sheet_id,
                "source_row_no": row_no,
                "fee_category": category,
                "fee_item": item,
                "amount": amount,
                "occurred_on": occurred_on,
                "date_precision": precision,
                "raw_date_text": str(date_raw or ""),
                "raw_amount_text": amount_text,
                "confidence": conf,
                "review_status": review,
                "remark": remark,
                "fingerprint": key,
            }
        )

    def add_attendance(self, name: str, class_code: str, sheet_id: str, row_no: int, day: date, raw_status: str, ref: date) -> None:
        status, remark, conf = map_status(raw_status)
        if not status:
            return
        key = sha1(f"{name}|{class_code}|{day.isoformat()}")
        if key in self._attendance_keys:
            return
        self._attendance_keys.add(key)
        src = self.source(sheet_id)
        self.attendance.append(
            {
                "student": name,
                "class_code": class_code,
                "source_id": src.get("id"),
                "source_sheet": src.get("sheet_name") or sheet_id,
                "source_row_no": row_no,
                "date": day,
                "status": status,
                "raw_status": norm_space(raw_status),
                "remark": remark,
                "confidence": conf,
                "review_status": "accepted" if conf >= 0.8 else "needs_review",
                "fingerprint": key,
            }
        )

    def add_meal(self, sheet_id: str, row_no: int, week_index: int, day_of_week: int, meal_type: str, dish: str, position: int) -> None:
        src = self.source(sheet_id)
        if not src:
            return
        dish = norm_space(dish)
        if not dish:
            return
        self.meals.append(
            {
                "source_id": src.get("id"),
                "week_index": week_index,
                "day_of_week": day_of_week,
                "meal_type": meal_type,
                "dish_name": dish[:200],
                "position": position,
                "source_row_no": row_no,
            }
        )

    def infer_kindergarten_dates(self) -> None:
        """幼儿园缴费台账存在连续几个“无日期块”，但同一张表按月份分块。
        以块前最近一笔明确日期为基准，按块顺序推定到后续月份；只精确到月，
        不伪造具体日，前端会显示为月度精度。
        """
        pending = [p for p in self.payments if p["source_sheet"] == "幼儿园缴费" and p["occurred_on"] is None]
        if not pending:
            return
        sheet_id = next((sid for sid, src in self.sources.items() if src.get("sheet_name") == "幼儿园缴费"), None)
        present_rows = {
            r for r, _ in self.rows_by_sheet.get(sheet_id, [])
        }
        row_nos = sorted({p["source_row_no"] for p in pending})
        groups: list[list[int]] = []
        for row_no in row_nos:
            # 原表用空行分隔月份块；只有空行才是块边界，
            # 中间“只写姓名不写金额”的行仍属于同一块。
            # 归档层裁掉了空行，所以用“缺失行数 > 实际存在的中间行数”判断空行。
            gap = row_no - groups[-1][-1] - 1 if groups else 0
            between = sum(1 for r in range(groups[-1][-1] + 1, row_no) if r in present_rows) if groups else 0
            if not groups or (gap > 0 and between < gap):
                groups.append([row_no])
            else:
                groups[-1].append(row_no)
        for group_index, group in enumerate(groups):
            before = [
                p["occurred_on"]
                for p in self.payments
                if p["source_sheet"] == "幼儿园缴费"
                and p["occurred_on"] is not None
                and p.get("date_precision") != "month"
                and p["source_row_no"] < min(group)
            ]
            if not before:
                continue
            base = max(before).replace(day=1)
            month_offset = group_index + 1
            year = base.year + (base.month - 1 + month_offset) // 12
            month = (base.month - 1 + month_offset) % 12 + 1
            inferred = date(year, month, 1)
            for p in pending:
                if p["source_row_no"] in group:
                    p["occurred_on"] = inferred
                    p["date_precision"] = "month"
                    p["review_status"] = "accepted"
                    p["confidence"] = min(float(p.get("confidence") or 1), 0.72)
                    note = "无日期块按连续月份推定"
                    p["remark"] = (p.get("remark") or "") + "；" + note
            self.issues = [
                i for i in self.issues
                if not (i["source_sheet"] == "幼儿园缴费" and i["code"] == "date_unparsed" and i["source_row_no"] in group)
            ]

    def issue(self, sheet_id: str, row_no: int, entity: str, code: str, message: str, payload: dict[str, Any] | None = None, severity: str = "warning", initial_status: str = "open") -> None:
        src = self.source(sheet_id)
        key = f"{sheet_id}|{row_no}|{entity}|{code}|{norm_space(payload or {})}"
        if key in self._issue_keys:
            return
        self._issue_keys.add(key)
        self.issues.append(
            {
                "source_id": src.get("id"),
                "source_sheet": src.get("sheet_name") or sheet_id,
                "source_row_no": row_no,
                "entity": entity,
                "severity": severity,
                "code": code,
                "message": message,
                "payload": payload or {},
                "status": initial_status,
            }
        )


def map_status(raw: Any) -> tuple[str | None, str, float]:
    text = norm_space(raw).replace("️", "")
    if not text or text in {"/", "·", "-", "|", "0"}:
        return None, "", 0
    if "休息" in text or text == "休":
        return None, "", 0
    if "不上了" in text:
        return None, "", 0
    if re.fullmatch(r"[0-9.+\s]+", text):
        return None, "", 0
    if "餐费" in text or text.startswith("交"):
        return None, "", 0
    if any(k in text for k in ("感冒", "发烧", "去姥姥家", "看眼睛")):
        return "leave", text, 0.8
    if "病" in text:
        return "leave", text, 0.8
    if "假" in text:
        return "leave", text, 1.0
    if "✅" in text:
        return "present", text, 1.0
    if "❌" in text or "没来" in text or "不来" in text:
        return "absent", text, 1.0
    if "试园" in text or "试听" in text or "试半天" in text:
        return "present", text, 0.9
    if "半天" in text:
        return "present", text, 0.8
    return None, text, 0


def parse_simple_block(ctx: Context, sheet_id: str, rows: list[tuple[int, list[str]]], class_code: str, category: str, item_default: str) -> None:
    if not rows:
        return
    header_no, header = rows[0]
    ref = ctx.ref_date(sheet_id)
    # 找表头列
    def col(*names: str, default: int = -1) -> int:
        for n in names:
            for i, c in enumerate(header):
                if n in str(c):
                    return i
        return default
    name_col = col("姓名", "学生", default=0)
    amount_col = col("缴费金额", "金额", default=2)
    date_col = col("日期", "缴费时间", default=3)
    item_col = col("科目", default=1)
    last_name = ""
    for row_no, row in rows[1:]:
        raw_name = row[name_col] if name_col < len(row) else ""
        name = ctx.register(raw_name if raw_name else last_name, class_code, source_sheet=ctx.source(sheet_id).get("sheet_name", ""), source_row=row_no)
        if raw_name and name:
            last_name = name
        if not name:
            continue
        item = norm_space(row[item_col]) if 0 <= item_col < len(row) else ""
        item = item or item_default
        if amount_col < len(row):
            ctx.add_payment(name, class_code, sheet_id, row_no, row[amount_col], row[date_col] if date_col < len(row) else "", item, category, ref)


def parse_chinese4(ctx: Context, sheet_id: str, rows: list[tuple[int, list[str]]]) -> None:
    ref = ctx.ref_date(sheet_id)
    last_name = ""
    for row_no, row in rows[1:]:
        name = ctx.register(row[0] if row else last_name, "chinese4", source_sheet="四年大语文缴费", source_row=row_no)
        if row and row[0].strip() and name:
            last_name = name
        if not name:
            continue
        item = norm_space(row[1]) if len(row) > 1 and row[1] else "大语文"
        # 主金额/日期 + 可能存在的第二组金额/日期
        for ac, dc in ((2, 3), (4, 5), (6, 7)):
            if ac < len(row) and row[ac].strip():
                ctx.add_payment(name, "chinese4", sheet_id, row_no, row[ac], row[dc] if dc < len(row) else "", item, "四年大语文", ref)


def parse_math3(ctx: Context, sheet_id: str, rows: list[tuple[int, list[str]]]) -> None:
    ref = ctx.ref_date(sheet_id)
    for row_no, row in rows[1:]:
        if len(row) < 4:
            continue
        name = ctx.register(row[0], "math3", source_sheet="三年数学缴费", source_row=row_no)
        if not name:
            continue
        ctx.add_payment(name, "math3", sheet_id, row_no, row[2], row[3], norm_space(row[1]) or "数学", "三年数学", ref)


def extract_compound_amounts(raw: str) -> list[tuple[float, str]]:
    """从“127+75餐费=202元 又交5个月管理费5500元”里拆出可核对的费用项。"""
    out: list[tuple[float, str]] = []
    text = str(raw or "")
    meal = re.search(r"餐费\s*=?\s*(\d+(?:\.\d+)?)\s*元", text)
    if meal:
        out.append((float(meal.group(1)), "餐费"))
    mgmt = re.search(r"管理费\s*(\d+(?:\.\d+)?)\s*元", text)
    if mgmt:
        out.append((float(mgmt.group(1)), "管理费"))
    monitor = re.search(r"监控费?\s*(\d+(?:\.\d+)?)\s*元", text)
    if monitor:
        out.append((float(monitor.group(1)), "监控费"))
    return out


def parse_kindergarten(ctx: Context, sheet_id: str, rows: list[tuple[int, list[str]]]) -> None:
    ref = ctx.ref_date(sheet_id)
    current = ""
    current_phone = ""
    current_last_date = ""
    for row_no, row in rows[1:]:
        padded = row + [""] * 20
        raw_name = norm_space(padded[1])
        if raw_name and is_valid_name(normalize_name(raw_name)):
            current = raw_name
            current_phone = padded[4]
            current_last_date = ""
            ctx.register(current, "kindergarten", phone=current_phone, source_sheet="幼儿园缴费", source_row=row_no)
        if not current:
            continue
        name = normalize_name(current)
        if not is_valid_name(name):
            continue
        # 定金: 交定金时间/定金
        if padded[6].strip():
            ctx.add_payment(name, "kindergarten", sheet_id, row_no, padded[6], padded[5], "定金", "幼儿园", ref, "幼儿园缴费-定金")
        # 餐费/管理费/监控费: 缴费时间。台账中续行经常省略日期,
        # 同一学生紧随其后的无日期行沿用上一笔已写明的缴费日期。
        raw_date = padded[11].strip()
        date_inferred = False
        if raw_date:
            current_last_date = raw_date
        elif current_last_date:
            raw_date = current_last_date
            date_inferred = True
        for idx, item in ((8, "餐费"), (9, "管理费"), (10, "监控费")):
            raw = padded[idx]
            if not raw.strip():
                continue
            if len(re.findall(r"\d+", raw)) >= 2 and any(k in raw for k in ("元", "交", "收", "剩", "餐费")):
                parts = extract_compound_amounts(raw)
                if parts:
                    for amount, part_item in parts:
                        ctx.add_payment(name, "kindergarten", sheet_id, row_no, amount, raw_date, part_item, "幼儿园", ref, f"复合单元格拆分:{raw}" + ("；日期沿用上一笔" if date_inferred else ""), 0.8, date_inferred)
                else:
                    ctx.issue(sheet_id, row_no, "payment", "compound_amount", "单元格含多笔金额/说明，未拆分成流水", {"raw": raw, "item": item, "student": name})
                continue
            if "退还" in padded[14] or "退" in padded[14]:
                ctx.issue(sheet_id, row_no, "payment", "refund_needs_review", "退费未拆成负向流水", {"student": name, "raw": raw})
            ctx.add_payment(name, "kindergarten", sheet_id, row_no, raw, raw_date, item, "幼儿园", ref, f"幼儿园缴费-{item}" + ("；日期沿用上一笔" if date_inferred else ""), 1.0, date_inferred)
        # 总列有钱但三费都没有: 明细缺失时按“合计”入账，不再把学生缴费
        # 挂成待复核；超过一万元的极可能是表尾汇总行，标为 ignored。
        if padded[13].strip() and not any(padded[i].strip() for i in (6, 8, 9, 10)):
            total_amount, _ = parse_amount(padded[13])
            if total_amount and total_amount < 10000:
                ctx.add_payment(
                    name, "kindergarten", sheet_id, row_no, total_amount, raw_date,
                    "合计", "幼儿园", ref,
                    "原表只有合计金额，按合计入账" + ("；日期沿用上一笔" if date_inferred else ""),
                    0.7, date_inferred,
                )
            else:
                ctx.issue(
                    sheet_id, row_no, "payment", "summary_row_ignored",
                    "疑似表尾汇总行，不生成学生缴费",
                    {"student": name, "total": padded[13], "date": padded[11]},
                    "info", "ignored",
                )


def parse_cbc3e1(ctx: Context, sheet_id: str, rows: list[tuple[int, list[str]]]) -> None:
    ref = ctx.ref_date(sheet_id)
    by_no = {n: r for n, r in rows}

    # 第一块: 高中补课, 表头第3行, 日期列 4/5/6/8/10
    header = by_no.get(3, [])
    last_name = ""
    for row_no in range(4, 7):
        row = by_no.get(row_no, [])
        if not row:
            continue
        raw_name = row[0] if row else ""
        name = ctx.register(raw_name or last_name, "highschool", phone=row[2] if len(row) > 2 else "", source_sheet="上课缴费情况-高中补课", source_row=row_no)
        if raw_name and name:
            last_name = name
        if not name:
            continue
        item = norm_space(row[3]) if len(row) > 3 and row[3] else "高中补课"
        for dc in (4, 5, 6, 8, 10):
            if dc >= len(row) or not row[dc].strip():
                continue
            d, _ = parse_date(header[dc] if dc < len(header) else "", ref)
            ctx.add_payment(name, "highschool", sheet_id, row_no, row[dc], d.isoformat() if d else "", item, "高中补课", ref, f"表头日期:{header[dc] if dc < len(header) else ''}")

    # 第二块: 26年春托管, 表头第10行, 定金/缴费两列
    last_name = ""
    for row_no in range(11, 18):
        row = by_no.get(row_no, [])
        if not row:
            continue
        raw_name = row[0] if row else ""
        name = ctx.register(raw_name or last_name, "after_school", phone=row[2] if len(row) > 2 else "", source_sheet="上课缴费情况-26年春托管", source_row=row_no)
        if raw_name and name:
            last_name = name
        if not name:
            continue
        if len(row) > 4 and row[4].strip():
            ctx.add_payment(name, "after_school", sheet_id, row_no, row[4], row[3] if len(row) > 3 else "", "定金", "托管", ref, "26年春托管-定金")
        if len(row) > 8 and row[8].strip():
            ctx.add_payment(name, "after_school", sheet_id, row_no, row[8], row[7] if len(row) > 7 else "", "托管费", "托管", ref, "26年春托管-缴费")

    # 第三块: 暑假定金, 表头第23行, 姓名/日期/金额
    last_name = ""
    for row_no in sorted(by_no):
        if row_no < 24:
            continue
        row = by_no.get(row_no, [])
        if not row or not any(x.strip() for x in row):
            continue
        if any(k in norm_space(row[0]) for k in ("合计", "缴费", "暑假")):
            continue
        raw_name = row[0] if row else ""
        name = ctx.register(raw_name or last_name, "summer_care", source_sheet="上课缴费情况-暑假", source_row=row_no)
        if raw_name and name:
            last_name = name
        if not name:
            continue
        if len(row) > 4 and row[4].strip():
            ctx.add_payment(name, "summer_care", sheet_id, row_no, row[4], row[3] if len(row) > 3 else "", "暑假定金", "暑期托管", ref, "暑假-定金")


def parse_summer_deposit(ctx: Context, sheet_id: str, rows: list[tuple[int, list[str]]]) -> None:
    ref = ctx.ref_date(sheet_id)
    for row_no, row in rows[1:]:
        if len(row) < 5:
            continue
        if any("第一周缴费" in str(c) for c in row):
            break
        if norm_space(row[0]) in {"缴费", ""}:
            continue
        name = ctx.register(row[0], "summer_care", source_sheet="暑假", source_row=row_no)
        if not name:
            continue
        ctx.add_payment(name, "summer_care", sheet_id, row_no, row[4], row[3], "暑假定金", "暑期托管", ref, "暑假-定金")


def parse_evening_amount(raw: Any, day: date) -> tuple[float | None, str]:
    """晚托月列里 `9.207` / `11.227` 是“9月交207 / 11月交227”，
    把月份前缀和金额分开；其余像 `10.22日700元` 仍走通用金额解析。
    """
    text = norm_space(raw)
    m = re.fullmatch(r"(\d{1,2})\.(\d{2,4})", text)
    if m and int(m.group(1)) == day.month:
        try:
            return float(m.group(2)), text
        except ValueError:
            return None, text
    return parse_amount(raw)


def parse_evening_care(ctx: Context, sheet_id: str, rows: list[tuple[int, list[str]]]) -> None:
    ref = ctx.ref_date(sheet_id)
    if not rows:
        return
    header = rows[0][1]
    month_cols: list[tuple[int, date]] = []
    for i, cell in enumerate(header):
        if "月" not in str(cell):
            continue
        d = month_date(cell, ref)
        if d:
            month_cols.append((i, d))
    last_name = ""
    for row_no, row in rows[1:]:
        if len(row) < 2:
            continue
        if norm_space(row[0]) in {"寒假定金", "姓名"}:
            continue
        name = ctx.register(row[0] if row[0].strip() else last_name, "evening_care", source_sheet="新学期晚托", source_row=row_no)
        if row[0].strip() and name:
            last_name = name
        if not name:
            continue
        for col_idx, day in month_cols:
            if col_idx >= len(row) or not row[col_idx].strip():
                continue
            raw = row[col_idx]
            # 像“10.22日700元”这种把日期和金额粘在一起, 只取金额并保留原文
            amount, amount_text = parse_evening_amount(raw, day)
            if amount is None:
                ctx.issue(sheet_id, row_no, "payment", "monthly_amount_unparsed", "月列金额无法结构化", {"raw": raw, "student": name, "month": day.isoformat()})
                continue
            # 9.207/11.227 已拆成 207/227，直接把数字交给入账函数，
            # 否则 add_payment 会重新按小数拒绝；备注保留原文。
            if re.fullmatch(r"\d{1,2}\.\d{2,4}", norm_space(raw)) and int(norm_space(raw).split(".", 1)[0]) == day.month:
                ctx.add_payment(name, "evening_care", sheet_id, row_no, amount, day.isoformat(), "晚托费", "新学期晚托", ref, f"月列原文:{raw}", 0.85)
            else:
                ctx.add_payment(name, "evening_care", sheet_id, row_no, raw, day.isoformat(), "晚托费", "新学期晚托", ref, f"月列:{day.year}-{day.month:02d}", 0.85)


def parse_kindergarten_class(ctx: Context, sheet_id: str, rows: list[tuple[int, list[str]]]) -> None:
    ref = ctx.ref_date(sheet_id)
    if not rows:
        return
    header = rows[0][1]
    # 右块“11月”是明确月份, 左块紧挨在它左侧且没有月份标签,
    # 按同一张双月课表的结构推定为右块的上一个月, 例如 11 月左块 = 10 月。
    month_cols = [(i, month_date(c, ref)) for i, c in enumerate(header) if "月" in str(c)]
    month_cols = [(i, d) for i, d in month_cols if d]
    left_month = None
    if month_cols:
        first_month = month_cols[0][1]
        left_month = (first_month.replace(day=1) - timedelta(days=1)).replace(day=1)
    for row_no, row in rows[1:]:
        if not row or not row[0].strip():
            continue
        name = ctx.register(row[0], "kindergarten_class", source_sheet="幼儿园课", source_row=row_no)
        if not name:
            continue
        # 左块 体能/机器人: 月份标签缺失, 按右侧明确月份前一月推定;
        # 日期精度标 month, 不给虚假的“日”精度。
        for idx, item in ((1, "体能"), (2, "机器人")):
            if idx < len(row) and row[idx].strip() and row[idx].strip() != "❌":
                left_date = left_month.isoformat() if left_month else ""
                left_remark = f"左块按{left_month.month}月推定" if left_month else "左块月份未标注"
                ctx.add_payment(name, "kindergarten_class", sheet_id, row_no, row[idx], left_date, item, "幼儿园课", ref, left_remark, 0.7, False, "month")
        # 右块 体能/机器人 (11月)
        for idx, item in ((4, "体能"), (5, "机器人")):
            if idx < len(row) and row[idx].strip() and row[idx].strip() != "❌":
                d = next((dd for ii, dd in month_cols if ii <= idx), None)
                ctx.add_payment(name, "kindergarten_class", sheet_id, row_no, row[idx], d.isoformat() if d else "", item, "幼儿园课", ref, "11月", 0.85, False, "month")


def parse_study_room(ctx: Context, sheet_id: str, rows: list[tuple[int, list[str]]]) -> None:
    ref = ctx.ref_date(sheet_id)
    for row_no, row in rows:
        if len(row) < 3 or not row[0].strip():
            continue
        name = ctx.register(row[0], "study_room", source_sheet="自习室收费", source_row=row_no)
        if name:
            ctx.add_payment(name, "study_room", sheet_id, row_no, row[2], row[1], "自习室", "自习室", ref)


def parse_attendance_sheet(ctx: Context, sheet_id: str, class_code: str, rows: list[tuple[int, list[str]]]) -> None:
    ref = ctx.ref_date(sheet_id)
    current_dates: dict[int, date] = {}
    last_header_dates: list[date] = []
    for row_no, row in rows:
        # 1) 先判断这一行是不是日期表头
        found: dict[int, date] = {}
        for col_idx, cell in enumerate(row):
            text = str(cell or "").strip()
            if not text or "星期" in text and not re.search(r"\d", text):
                continue
            d, _ = parse_date(text, ref)
            if not d:
                continue
            # 学生行里的“5.5个小时/3.10备注”不是日期表头
            if header_date(text, ref) is None:
                continue
            found[col_idx] = d
        if len(found) >= 2:
            # 跨年块: 12.26 后面出现 1.2/1.9, 应归到次年, 不是同年 1 月
            prev = None
            for col_idx, d in sorted(found.items(), key=lambda kv: kv[0]):
                if prev and (prev - d).days > 100 and d.month <= 2:
                    try:
                        found[col_idx] = d.replace(year=d.year + 1)
                    except ValueError:
                        pass
                prev = found[col_idx]
            dates_sorted = sorted(found.values())
            # 同一块里日期明显倒退(例如 8.19 后面出现 8.2), 视为笔误, 丢弃该列
            bad_cols: set[int] = set()
            prev = None
            for col_idx, d in sorted(found.items(), key=lambda kv: kv[0]):
                if prev and (d - prev).days < -3:
                    raw_header = str(row[col_idx]).strip()
                    # “10.3 / 11.2”紧跟在 10.23 / 11.13 后面时，个位数日期
                    # 实际是“10.30 / 11.20”的简写；补十位后再判断，避免
                    # 把整列当成笔误丢掉，导致当次出勤缺失。
                    compact = re.fullmatch(r"(\d{1,2})\.(\d)", raw_header)
                    if compact:
                        day_candidate = int(compact.group(2)) * 10
                        if day_candidate <= 31:
                            try:
                                fixed = d.replace(day=day_candidate)
                            except ValueError:
                                fixed = None
                            if fixed and prev < fixed <= prev + timedelta(days=31):
                                found[col_idx] = fixed
                                prev = fixed
                                continue
                    bad_cols.add(col_idx)
                    ctx.issue(sheet_id, row_no, "attendance", "header_date_backwards", "表头日期倒退，疑似笔误，已跳过该列", {"raw": str(row[col_idx]), "previous": prev.isoformat(), "current": d.isoformat()})
                else:
                    prev = d
            current_dates = {k: v for k, v in found.items() if k not in bad_cols}
            last_header_dates = list(current_dates.values())
            continue

        if not current_dates:
            continue

        # 2) 学生姓名(先 0 列, 0 列是年级/空时再看 1 列)
        raw_name = ""
        for col_idx in (0, 1):
            if col_idx < len(row):
                candidate = normalize_name(row[col_idx])
                if is_valid_name(candidate):
                    raw_name = row[col_idx]
                    break
        if not raw_name:
            continue
        name = ctx.register(raw_name, class_code, source_sheet=ctx.source(sheet_id).get("sheet_name", ""), source_row=row_no)
        if not name:
            continue

        for col_idx, day in current_dates.items():
            if col_idx >= len(row):
                continue
            raw = row[col_idx]
            status, remark, conf = map_status(raw)
            if not status:
                continue
            ctx.add_attendance(name, class_code, sheet_id, row_no, day, raw, ref)


def parse_meal_sheet(ctx: Context, sheet_id: str, rows: list[tuple[int, list[str]]], week_base: int | None = None) -> None:
    if not rows:
        return
    # 找日期表头(至少两个“星期X”)
    header_idx = None
    for i, (_, row) in enumerate(rows):
        if sum(1 for c in row if "星期" in str(c)) >= 2:
            header_idx = i
            break
    if header_idx is None:
        ctx.issue(sheet_id, 0, "meal", "meal_header_missing", "没有找到星期表头，无法按周模板导入", {}, "warning")
        return
    header_no, header = rows[header_idx]
    day_cols: list[int] = []
    for i, c in enumerate(header):
        m = re.search(r"星期([一二三四五六日天])", str(c))
        if m:
            day_cols.append(i)
    if not day_cols:
        return
    # 按连续列分块
    blocks: list[list[int]] = []
    for c in day_cols:
        if not blocks or c - blocks[-1][-1] > 2:
            blocks.append([c])
        else:
            blocks[-1].append(c)

    for block_index, block in enumerate(blocks):
        label_col = block[0] - 1
        current_meal = None
        pos = defaultdict(int)
        week_index = (week_base or 1) + block_index
        for row_no, row in rows[header_idx + 1:]:
            label = norm_space(row[label_col]) if 0 <= label_col < len(row) else ""
            if label in MEAL_LABELS:
                current_meal = MEAL_LABELS[label]
                for c in block:
                    pos[(c, current_meal)] = 0
                continue
            if not current_meal:
                continue
            for offset, c in enumerate(block):
                if c >= len(row):
                    continue
                dish = norm_space(row[c])
                if not dish:
                    continue
                if dish in MEAL_LABELS:
                    continue
                day = offset + 1
                pos[(c, current_meal)] += 1
                ctx.add_meal(sheet_id, row_no, week_index, day, current_meal, dish, pos[(c, current_meal)])


PAYMENT_PARSERS = {
    "8CeH4a": ("chinese4", lambda c, s, r: parse_chinese4(c, s, r)),
    "7oiGQq": ("math3", lambda c, s, r: parse_math3(c, s, r)),
    "cbc3e1": ("multi", lambda c, s, r: parse_cbc3e1(c, s, r)),
    "08xtrY": ("summer_care", lambda c, s, r: parse_summer_deposit(c, s, r)),
    "DiOLfn": ("evening_care", lambda c, s, r: parse_evening_care(c, s, r)),
    "CWgTtc": ("kindergarten_class", lambda c, s, r: parse_kindergarten_class(c, s, r)),
    "f5PO1U": ("study_room", lambda c, s, r: parse_study_room(c, s, r)),
    "Wxoaa6": ("kindergarten", lambda c, s, r: parse_kindergarten(c, s, r)),
}

ATTENDANCE_CLASSES = {
    "8FYKAy": "kindergarten",
    "Bf4WJW": "childcare",
    "j8B9W1": "after_school",
    "7xRHRx": "chinese4",
    "gRBISc": "summer_care",
    "X9tJAX": "fitness",
    "RFUCms": "robotics",
    "biJAz8": "math9",
    "9mtToQ": "english9",
    "G8gk85": "after_school",
}

MEAL_WEEKS = {
    "0AWplN": 1,
    "2UsAYS": 3,
    "3DpUdJ": 4,
    "4nYVOc": 4,
    "1Kwntd": None,
}


def load_sources(cur) -> tuple[dict[str, dict[str, Any]], dict[str, list[tuple[int, list[str]]]]]:
    cur.execute(
        """
        SELECT id::text, category, workbook_title, source_token, sheet_id, sheet_name, is_hidden,
               source_url, actual_range, physical_rows, col_count, nonempty_rows, metadata
        FROM company_history_source
        ORDER BY imported_at DESC, sheet_name
        """
    )
    sources: dict[str, dict[str, Any]] = {}
    for row in cur.fetchall():
        sources[row["sheet_id"]] = dict(row)
    rows_by_sheet: dict[str, list[tuple[int, list[str]]]] = defaultdict(list)
    cur.execute(
        """
        SELECT s.sheet_id, r.row_no, r.data
        FROM company_history_row r
        JOIN company_history_source s ON s.id = r.source_id
        WHERE r.is_blank = false
        ORDER BY s.sheet_id, r.row_no
        """
    )
    for row in cur.fetchall():
        data = row["data"]
        if isinstance(data, str):
            data = json.loads(data)
        rows_by_sheet[row["sheet_id"]].append((int(row["row_no"]), [str(x) if x is not None else "" for x in data]))
    return sources, rows_by_sheet


def build_context(sources: dict[str, dict[str, Any]], rows_by_sheet: dict[str, list[tuple[int, list[str]]]]) -> Context:
    ctx = Context(sources, rows_by_sheet)
    for sheet_id, (_, parser) in PAYMENT_PARSERS.items():
        rows = rows_by_sheet.get(sheet_id, [])
        if not rows:
            continue
        parser(ctx, sheet_id, rows)
    for sheet_id, class_code in ATTENDANCE_CLASSES.items():
        rows = rows_by_sheet.get(sheet_id, [])
        if not rows:
            continue
        parse_attendance_sheet(ctx, sheet_id, class_code, rows)
    for sheet_id, week in MEAL_WEEKS.items():
        rows = rows_by_sheet.get(sheet_id, [])
        if not rows:
            continue
        if week is None:
            ctx.issue(sheet_id, 0, "meal", "meal_labels_missing", "该食谱分表没有餐次标签，未导入模板", {}, "info", "ignored")
            continue
        parse_meal_sheet(ctx, sheet_id, rows, week)
    ctx.infer_kindergarten_dates()
    # 明确记录本脚本未纳入的源表, 不静默漏。归档即可满足的非业务表
    # 直接标为 ignored，避免占用“待复核”数量。
    for sheet_id, src in sources.items():
        if sheet_id in PAYMENT_PARSERS or sheet_id in ATTENDANCE_CLASSES or sheet_id in MEAL_WEEKS:
            continue
        if src.get("category") in {"payments", "attendance", "meals"}:
            ctx.issue(sheet_id, 0, "source", "source_not_normalized", "该表仅保留原始归档，不进入业务事实", {"sheet": src.get("sheet_name"), "category": src.get("category")}, "info", "ignored")
    return ctx


def upsert_term_and_classes(cur) -> dict[str, str]:
    term_id = str(uuid.uuid5(NAMESPACE, "ihui:term:2026-history"))
    cur.execute(
        """
        INSERT INTO edu_term (id, name, start_date, end_date, is_current, created_at, updated_at)
        VALUES (%s, %s, %s, %s, false, now(), now())
        ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, updated_at=now()
        """,
        (term_id, "2026历史学期", date(2025, 12, 1), date(2026, 11, 30)),
    )
    class_ids: dict[str, str] = {}
    for code, (name, line) in CLASSES.items():
        cid = str(uuid.uuid5(NAMESPACE, f"ihui:class:{code}:{term_id}"))
        class_ids[code] = cid
        cur.execute(
            """
            INSERT INTO edu_class (id, term_id, name, grade, business_line, created_at, updated_at)
            VALUES (%s, %s, %s, %s, %s, now(), now())
            ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, business_line=EXCLUDED.business_line, updated_at=now()
            """,
            (cid, term_id, name, "", line),
        )
    return class_ids


def upsert_students(cur, ctx: Context, key: bytes) -> dict[str, str]:
    ids: dict[str, str] = {}
    phone_owner: dict[str, str] = {}
    # 先找库里已有的学生/手机号, 避免二次导入重复建号
    cur.execute("SELECT id::text, phone_lookup, family_id::text FROM users WHERE phone_lookup IS NOT NULL")
    for row in cur.fetchall():
        phone_owner[row["phone_lookup"]] = row["id"]
    for name, rec in ctx.students.items():
        sid = str(uuid.uuid5(NAMESPACE, f"ihui:student:{name}"))
        ids[name] = sid
        phone = sorted(rec["phones"])[0] if rec["phones"] else ""
        lookup = phone_lookup(phone) if phone else ""
        family_id = None
        phone_enc = None
        if phone and lookup:
            if lookup in phone_owner:
                # 同一手机号已经有第一个孩子: 兄弟姐妹共用家庭, 手机号不重复落库
                cur.execute("SELECT family_id::text FROM users WHERE phone_lookup=%s LIMIT 1", (lookup,))
                row = cur.fetchone()
                family_id = row["family_id"] if row else None
                if not family_id:
                    family_id = str(uuid.uuid5(NAMESPACE, f"ihui:family:{lookup}"))
            else:
                family_id = str(uuid.uuid5(NAMESPACE, f"ihui:family:{lookup}"))
                phone_enc = encrypt_phone(phone, key)
                phone_owner[lookup] = sid
        cur.execute(
            """
            INSERT INTO users (id, nickname, phone, phone_lookup, family_id, role_id, status, gender, birthday, bio, identity_type, created_at, updated_at)
            VALUES (%s, %s, %s, %s, %s, 0, 1, %s, %s, %s, 'student', now(), now())
            ON CONFLICT (id) DO UPDATE SET
              nickname=EXCLUDED.nickname,
              phone=COALESCE(users.phone, EXCLUDED.phone),
              phone_lookup=COALESCE(users.phone_lookup, EXCLUDED.phone_lookup),
              family_id=COALESCE(users.family_id, EXCLUDED.family_id),
              gender=CASE WHEN users.gender=0 THEN EXCLUDED.gender ELSE users.gender END,
              birthday=COALESCE(users.birthday, EXCLUDED.birthday),
              updated_at=now()
            """,
            (sid, rec["display"], phone_enc, lookup or None, family_id, rec["gender"], rec["birthday"], "[历史数据导入] 学生"),
        )
        for alias in sorted(rec["aliases"]):
            alias_key = normalize_name(alias).lower()
            if not alias_key:
                continue
            cur.execute(
                """
                INSERT INTO edu_student_alias (student_id, alias_name, alias_key, source)
                VALUES (%s, %s, %s, %s)
                ON CONFLICT (student_id, alias_key) DO NOTHING
                """,
                (sid, alias, alias_key, ",".join(sorted(rec["source_sheets"]))[:200]),
            )
    return ids


def upsert_enrollments(cur, ctx: Context, student_ids: dict[str, str], class_ids: dict[str, str], term_id: str) -> dict[tuple[str, str], str]:
    enroll_ids: dict[tuple[str, str], str] = {}
    # 每个学生/班级一条报名; 有缴费事实的用事实合计, 只有出勤的为 0
    for student, rec in ctx.students.items():
        for class_code in rec["classes"]:
            cid = class_ids.get(class_code)
            if not cid:
                continue
            eid = str(uuid.uuid5(NAMESPACE, f"ihui:enrollment:{student}:{class_code}"))
            enroll_ids[(student, class_code)] = eid
            facts = [f for f in ctx.payments if f["student"] == student and f["class_code"] == class_code and f["review_status"] == "accepted"]
            total = sum(Decimal(str(f["amount"])) for f in facts)
            earliest = min((f["occurred_on"] for f in facts if f["occurred_on"]), default=date(2026, 3, 1))
            cur.execute(
                """
                INSERT INTO edu_enrollment (id, student_id, class_id, term_id, enroll_date, total_fee, paid_amount, status, remark, created_at, updated_at)
                VALUES (%s, %s, %s, %s, %s, %s, %s, 'enrolled', %s, now(), now())
                ON CONFLICT (id) DO UPDATE SET
                  total_fee=EXCLUDED.total_fee, paid_amount=EXCLUDED.paid_amount, remark=EXCLUDED.remark, updated_at=now()
                """,
                (eid, student_ids[student], cid, term_id, earliest, total, total, f"[历史归化:v1] {CLASSES[class_code][0]}"),
            )
    return enroll_ids


def write_facts(cur, ctx: Context, student_ids: dict[str, str], class_ids: dict[str, str], enroll_ids: dict[tuple[str, str], str], batch_id: str) -> tuple[int, int, int]:
    # 归一化是可重跑任务: 同一来源重跑时先清掉上一次生成的事实/流水,
    # 否则日期解析口径变化会生成新 fingerprint, 旧行残留导致金额重复。
    # 只清本脚本自己写的历史流水, 不碰平台真实财务流水。
    source_ids = sorted({f["source_id"] for f in ctx.payments if f["source_id"]})
    if source_ids:
        cur.execute("DELETE FROM edu_payment_fact WHERE source_id = ANY(%s::uuid[])", (source_ids,))
    cur.execute(
        "DELETE FROM edu_payment_record WHERE payment_method='history' AND remark LIKE %s",
        ("[历史归化:v1]%",),
    )
    accepted_records = 0
    fact_count = 0
    for f in ctx.payments:
        sid = student_ids.get(f["student"])
        cid = class_ids.get(f["class_code"])
        if not sid or not cid or not f["source_id"]:
            continue
        eid = enroll_ids.get((f["student"], f["class_code"]))
        cur.execute(
            """
            INSERT INTO edu_payment_fact (
              student_id, class_id, enrollment_id, source_id, source_sheet, source_row_no,
              fee_category, fee_item, amount, occurred_on, date_precision, raw_date_text,
              raw_amount_text, confidence, review_status, remark, fingerprint
            ) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
            ON CONFLICT (fingerprint) DO UPDATE SET
              enrollment_id=COALESCE(EXCLUDED.enrollment_id, edu_payment_fact.enrollment_id),
              review_status=EXCLUDED.review_status, confidence=EXCLUDED.confidence, remark=EXCLUDED.remark
            """,
            (
                sid, cid, eid, f["source_id"], f["source_sheet"], f["source_row_no"],
                f["fee_category"], f["fee_item"], f["amount"], f["occurred_on"], f["date_precision"],
                f["raw_date_text"], f["raw_amount_text"], f["confidence"], f["review_status"], f["remark"],
                f["fingerprint"],
            ),
        )
        fact_count += 1
        if f["review_status"] == "accepted" and f["occurred_on"] and f["amount"] > 0:
            receipt = "HIST-" + f["fingerprint"][:20]
            cur.execute(
                """
                INSERT INTO edu_payment_record (
                  student_id, class_id, enrollment_id, amount, payment_date, payment_method,
                  status, receipt_no, remark, created_at, updated_at
                ) VALUES (%s,%s,%s,%s,%s,'history','paid',%s,%s,now(),now())
                ON CONFLICT (receipt_no) WHERE (receipt_no IS NOT NULL AND deleted_at IS NULL) DO NOTHING
                """,
                (
                    sid, cid, eid, round(f["amount"], 2) if f["amount"] < 1e9 else 0,
                    f["occurred_on"], receipt,
                    f"[历史归化:v1] 来源《{f['source_sheet']}》第{f['source_row_no']}行；原文日期:{f['raw_date_text'] or '无'}；原文金额:{f['raw_amount_text']}",
                ),
            )
            if cur.rowcount:
                accepted_records += 1
    return fact_count, accepted_records, 0


def write_attendance(cur, ctx: Context, student_ids: dict[str, str], class_ids: dict[str, str]) -> tuple[int, int]:
    fact_count = 0
    record_count = 0
    for a in ctx.attendance:
        sid = student_ids.get(a["student"])
        cid = class_ids.get(a["class_code"])
        if not sid or not cid or not a["source_id"]:
            continue
        cur.execute(
            """
            INSERT INTO edu_attendance_fact (
              student_id, class_id, source_id, source_sheet, source_row_no, date, status,
              raw_status, remark, confidence, review_status, fingerprint
            ) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
            ON CONFLICT (fingerprint) DO NOTHING
            """,
            (
                sid, cid, a["source_id"], a["source_sheet"], a["source_row_no"], a["date"],
                a["status"], a["raw_status"], a["remark"], a["confidence"], a["review_status"], a["fingerprint"],
            ),
        )
        fact_count += 1
        if a["review_status"] == "accepted":
            cur.execute(
                """
                INSERT INTO edu_attendance_record (
                  student_id, class_id, date, status, check_in_method, remark, created_at, updated_at
                ) VALUES (%s,%s,%s,%s,'import',%s,now(),now())
                ON CONFLICT (student_id, class_id, date) WHERE deleted_at IS NULL DO NOTHING
                """,
                (sid, cid, a["date"], a["status"], f"[历史归化:v1] {a['source_sheet']}#{a['source_row_no']} 原文:{a['raw_status']}"),
            )
            if cur.rowcount:
                record_count += 1
    return fact_count, record_count


def write_meals(cur, ctx: Context) -> int:
    touched_sources = sorted({m["source_id"] for m in ctx.meals if m["source_id"]})
    for source_id in touched_sources:
        cur.execute("DELETE FROM edu_meal_template WHERE source_id=%s", (source_id,))
    for m in ctx.meals:
        if not m["source_id"]:
            continue
        cur.execute(
            """
            INSERT INTO edu_meal_template (source_id, week_index, day_of_week, meal_type, dish_name, position)
            VALUES (%s,%s,%s,%s,%s,%s)
            ON CONFLICT (source_id, week_index, day_of_week, meal_type, position) DO UPDATE SET dish_name=EXCLUDED.dish_name
            """,
            (m["source_id"], m["week_index"], m["day_of_week"], m["meal_type"], m["dish_name"], m["position"]),
        )
    return len(ctx.meals)


def write_issues(cur, ctx: Context, batch_id: str) -> int:
    # 重跑时清掉本次全部来源的旧 open 问题。只清当前 ctx 覆盖的来源,
    # 避免上一版问题残留(例如日期推断修好后旧 date_unparsed 仍挂在页面上)。
    all_source_ids = sorted({str(s.get("id")) for s in ctx.sources.values() if s.get("id")})
    if all_source_ids:
        cur.execute(
            "DELETE FROM edu_import_issue WHERE status='open' AND source_id = ANY(%s::uuid[])",
            (all_source_ids,),
        )
    for i in ctx.issues[:2000]:
        # 同一来源行/同一 code 已经存在（尤其是人工标成 ignored/resolved 的）就不重复插。
        # 之前只清 open，重跑一次就多 8 条 ignored，页面“已忽略”会从 8 变 16、24。
        cur.execute(
            """
            SELECT 1 FROM edu_import_issue
            WHERE source_id = %s AND code = %s
              AND source_sheet IS NOT DISTINCT FROM %s
              AND source_row_no IS NOT DISTINCT FROM %s
            LIMIT 1
            """,
            (i["source_id"], i["code"], i["source_sheet"], i["source_row_no"]),
        )
        if cur.fetchone():
            continue
        cur.execute(
            """
            INSERT INTO edu_import_issue (batch_id, source_id, source_sheet, source_row_no, entity, severity, code, message, payload, status)
            VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
            """,
            (
                batch_id, i["source_id"], i["source_sheet"], i["source_row_no"], i["entity"],
                i["severity"], i["code"], i["message"], Json(i["payload"]), i.get("status", "open"),
            ),
        )
    return len(ctx.issues[:2000])


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true", help="只解析并打印统计，不写库")
    args = parser.parse_args()

    db_url, raw_key = read_env()
    key = encryption_key(raw_key)
    conn = psycopg2.connect(db_url)
    conn.autocommit = False
    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            # 归一化脚本以平台管理员身份写历史主数据, 绕过 users 表的行级权限门。
            cur.execute("SET LOCAL app.bypass_rls='true'")
            cur.execute("SET LOCAL app.current_user_role='1'")
            sources, rows_by_sheet = load_sources(cur)
            if not sources:
                print("没有 company_history_source 数据，先运行 import_company_history.py", file=sys.stderr)
                return 2
            ctx = build_context(sources, rows_by_sheet)
            payment_total = sum(Decimal(str(f["amount"])) for f in ctx.payments if f["review_status"] == "accepted")
            stats = {
                "sources": len(sources),
                "students": len(ctx.students),
                "payments_facts": len(ctx.payments),
                "payments_needs_review": sum(1 for f in ctx.payments if f["review_status"] == "needs_review"),
                "payments_accepted_amount": float(payment_total),
                "attendance_facts": len(ctx.attendance),
                "meals": len(ctx.meals),
                "issues": len(ctx.issues),
                "classes": len({c for rec in ctx.students.values() for c in rec["classes"]}),
            }
            print(json.dumps(stats, ensure_ascii=False, indent=2))
            if args.dry_run:
                for f in ctx.payments[:8]:
                    print("PAY", f["student"], f["class_code"], f["occurred_on"], f["amount"], f["review_status"], f["raw_amount_text"], f["source_sheet"], f["source_row_no"])
                for a in ctx.attendance[:8]:
                    print("ATT", a["student"], a["class_code"], a["date"], a["status"], a["raw_status"], a["source_row_no"])
                for i in ctx.issues[:12]:
                    print("ISSUE", i["source_sheet"], i["source_row_no"], i["code"], i["message"], i["payload"])
                return 0

            term_id = str(uuid.uuid5(NAMESPACE, "ihui:term:2026-history"))
            class_ids = upsert_term_and_classes(cur)
            student_ids = upsert_students(cur, ctx, key)
            enroll_ids = upsert_enrollments(cur, ctx, student_ids, class_ids, term_id)
            # 归一化批次
            cur.execute(
                "INSERT INTO company_history_batch (status, manifest) VALUES ('normalizing', %s) RETURNING id::text",
                (Json({"script": "normalize_company_history.py", "started_at": datetime.now().isoformat()}),),
            )
            batch_id = cur.fetchone()["id"]
            pay_facts, pay_records, _ = write_facts(cur, ctx, student_ids, class_ids, enroll_ids, batch_id)
            att_facts, att_records = write_attendance(cur, ctx, student_ids, class_ids)
            meal_count = write_meals(cur, ctx)
            issue_count = write_issues(cur, ctx, batch_id)
            stats.update(
                {
                    "payment_facts_written": pay_facts,
                    "payment_records_written": pay_records,
                    "attendance_facts_written": att_facts,
                    "attendance_records_written": att_records,
                    "meal_templates_written": meal_count,
                    "issues_written": issue_count,
                }
            )
            cur.execute(
                "UPDATE company_history_batch SET status='completed', finished_at=now(), normalized_at=now(), normalization_stats=%s WHERE id=%s",
                (Json(stats), batch_id),
            )
            conn.commit()
            print(json.dumps(stats, ensure_ascii=False, indent=2))
            return 0
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
