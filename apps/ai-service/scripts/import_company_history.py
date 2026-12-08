#!/usr/bin/env python
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""把吉林省爱智汇人工智能科技有限公司飞书知识库中的历史表格导入本地库。

设计原则:
1. 原始表格先按单元格原样归档到 company_history_source / company_history_row,
   保留工作表、真实行号、列顺序、来源链接和内容哈希。
2. 只有结构稳定的“招生线索”归一化进 edu_lead。
3. 缴费、出勤、食谱这类多块表头 / 合并单元格 / 多日期列的数据,
   不在本脚本里强行拍平, 避免把合计行、备注行、休息状态错记成业务记录。

用法:
  python apps/ai-service/scripts/import_company_history.py
  python apps/ai-service/scripts/import_company_history.py --refresh
  python apps/ai-service/scripts/import_company_history.py --dry-run
"""

from __future__ import annotations

import argparse
import asyncio
import csv
import hashlib
import io
import json
import re
import subprocess
import sys
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any

import asyncpg

ROOT = Path(__file__).resolve().parents[3]
AI_SERVICE = ROOT / "apps" / "ai-service"
CACHE_DIR = ROOT / "tmp" / "company-history"
FEISHU_HOST = "https://aizhihuishe.feishu.cn"
LEAD_SOURCE = "飞书历史-信息资源12.25"
LEAD_IMPORT_MARK = "[飞书导入:v1]"

WORKBOOKS = [
    {"category": "leads", "token": "ZXw8sbRuhhIpgGttrVtcorMdnPf"},
    {"category": "payments", "token": "CG1rsSNSNhRzPhtBhMRcJTjQn4d"},
    {"category": "attendance", "token": "HIxUs52MOh03dct0LBZcvRaanOg"},
    {"category": "meals", "token": "Ub2bseUzHhmhG2teyj4crZLUnqh"},
]

HEADER_NAME = "游客会员姓名"
HEADER_PHONE = "电话号码"


def read_database_url() -> str:
    env_path = AI_SERVICE / ".env"
    for line in env_path.read_text(encoding="utf-8").splitlines():
        if line.startswith("DATABASE_URL="):
            return line.split("=", 1)[1].strip().strip('"').strip("'")
    raise RuntimeError("apps/ai-service/.env 中没有 DATABASE_URL")


def run_lark(args: list[str]) -> dict[str, Any]:
    result = subprocess.run(
        ["lark-cli", *args],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        encoding="utf-8",
    )
    if result.returncode != 0:
        raise RuntimeError(f"lark-cli 失败: {' '.join(args)}\n{result.stderr[:1200]}")
    try:
        return json.loads(result.stdout)
    except json.JSONDecodeError as exc:
        raise RuntimeError(f"lark-cli 返回不是 JSON: {result.stdout[:500]}") from exc


def workbook_info(token: str) -> dict[str, Any]:
    out = run_lark(["sheets", "+workbook-info", "--spreadsheet-token", token, "--format", "json"])
    data = out.get("data") or {}
    if not data.get("sheets"):
        raise RuntimeError(f"工作簿 {token} 未返回 sheets")
    return data


def fetch_sheet(category: str, token: str, sheet: dict[str, Any], refresh: bool) -> tuple[Path, dict[str, Any]]:
    sheet_name = sheet.get("sheet_name") or sheet.get("title") or ""
    sheet_id = sheet.get("sheet_id") or ""
    cache_path = CACHE_DIR / f"{category}_{sheet_id}.json"
    if cache_path.exists() and not refresh:
        payload = json.loads(cache_path.read_text(encoding="utf-8"))
        if payload.get("complete") is False:
            raise RuntimeError(f"缓存不完整: {cache_path}")
        return cache_path, payload

    output_rel = f"./tmp/company-history/{cache_path.name}"
    out = run_lark(
        [
            "sheets",
            "+csv-get",
            "--spreadsheet-token",
            token,
            "--sheet-name",
            sheet_name,
            "--output-path",
            output_rel,
            "--format",
            "json",
        ]
    )
    result = out.get("data") or {}
    if result.get("complete") is False:
        raise RuntimeError(f"读取不完整: {sheet_name} {result}")
    if not cache_path.exists():
        raise RuntimeError(f"lark-cli 未写出缓存文件: {cache_path}")
    payload = json.loads(cache_path.read_text(encoding="utf-8"))
    if payload.get("complete") is False:
        raise RuntimeError(f"落盘结果不完整: {cache_path}")
    return cache_path, payload


def parse_rows(payload: dict[str, Any]) -> list[tuple[int, list[str]]]:
    rows = list(csv.reader(io.StringIO(payload.get("csv", ""))))
    row_indices = payload.get("row_indices") or []
    out: list[tuple[int, list[str]]] = []
    for idx, row in enumerate(rows):
        row_no = int(row_indices[idx]) if idx < len(row_indices) else idx + 1
        out.append((row_no, [str(c) for c in row]))
    return out


def sha256_text(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def normalize_phone(raw: str) -> str | None:
    digits = re.sub(r"\D", "", raw or "")
    if len(digits) == 13 and digits.startswith("86"):
        digits = digits[2:]
    elif len(digits) == 15 and digits.startswith("0086"):
        digits = digits[4:]
    if len(digits) == 11 and re.fullmatch(r"1[3-9]\d{9}", digits):
        return digits
    return None


def normalize_name(raw: str) -> str:
    return re.sub(r"\s+", "", raw or "")


def parse_age(raw: str) -> int | None:
    match = re.search(r"\d{1,2}", raw or "")
    if not match:
        return None
    value = int(match.group(0))
    return value if 0 <= value <= 30 else None


def collect_leads(lead_payloads: list[tuple[str, str, dict[str, Any]]]) -> tuple[dict[str, dict[str, Any]], dict[str, int]]:
    records: dict[tuple[str, str], dict[str, Any]] = {}
    stats = {
        "source_nonempty_rows": 0,
        "header_rows": 0,
        "rows_with_name_and_phone": 0,
        "invalid_or_missing_phone": 0,
        "invalid_or_missing_name": 0,
        "duplicate_rows": 0,
    }

    for sheet_name, _sheet_id, payload in lead_payloads:
        rows = parse_rows(payload)
        for row_no, cells in rows:
            if not any(c.strip() for c in cells):
                continue
            stats["source_nonempty_rows"] += 1
            name = normalize_name(cells[0] if len(cells) > 0 else "")
            phone_raw = cells[2] if len(cells) > 2 else ""
            if name == HEADER_NAME or phone_raw.strip() == HEADER_PHONE:
                stats["header_rows"] += 1
                continue
            if not name or name == HEADER_NAME:
                stats["invalid_or_missing_name"] += 1
                continue
            phone = normalize_phone(phone_raw)
            if not phone:
                stats["invalid_or_missing_phone"] += 1
                continue
            stats["rows_with_name_and_phone"] += 1

            age = parse_age(cells[3] if len(cells) > 3 else "")
            gender = (cells[4] if len(cells) > 4 else "").strip()
            notes = []
            for cell in cells[5:]:
                value = (cell or "").strip()
                if value:
                    notes.append(value)
            key = (phone, name)
            if key in records:
                stats["duplicate_rows"] += 1
                record = records[key]
                record["source_rows"].append(f"{sheet_name}#{row_no}")
                if age is not None:
                    record["student_age"] = max(record.get("student_age") or 0, age) or None
                for note in notes:
                    if note not in record["notes"]:
                        record["notes"].append(note)
                if gender and gender not in record["genders"]:
                    record["genders"].append(gender)
                continue

            records[key] = {
                "name": name,
                "phone": phone,
                "student_name": name,
                "student_age": age,
                "genders": [gender] if gender else [],
                "notes": list(dict.fromkeys(notes)),
                "source_rows": [f"{sheet_name}#{row_no}"],
            }

    return records, stats


def build_lead_remark(record: dict[str, Any]) -> str:
    parts = [
        LEAD_IMPORT_MARK,
        "来源《信息资源12.25》",
        "原始行:" + ", ".join(record["source_rows"][:6]),
    ]
    if record.get("genders"):
        parts.append("性别:" + "/".join(record["genders"]))
    if record.get("notes"):
        parts.append("历史回访:" + "；".join(record["notes"][:8]))
    return "；".join(parts)


async def import_rows(conn: asyncpg.Connection, source_id: uuid.UUID, rows: list[tuple[int, list[str]]]) -> int:
    await conn.execute("DELETE FROM company_history_row WHERE source_id = $1", source_id)
    payload = []
    for row_no, cells in rows:
        is_blank = not any(c.strip() for c in cells)
        data = json.dumps(cells, ensure_ascii=False, separators=(",", ":"))
        payload.append((source_id, row_no, is_blank, data, sha256_text(data)))
    if payload:
        await conn.executemany(
            """
            INSERT INTO company_history_row (source_id, row_no, is_blank, data, row_sha256)
            VALUES ($1, $2, $3, $4::jsonb, $5)
            """,
            payload,
        )
    return len(payload)


async def upsert_source(
    conn: asyncpg.Connection,
    batch_id: uuid.UUID,
    category: str,
    workbook_title: str,
    token: str,
    sheet: dict[str, Any],
    payload: dict[str, Any],
    nonempty_rows: int,
) -> uuid.UUID:
    sheet_name = sheet.get("sheet_name") or sheet.get("title") or ""
    sheet_id = sheet.get("sheet_id") or ""
    source_url = f"{FEISHU_HOST}/sheets/{token}?sheet={sheet_id}"
    metadata = {
        "col_indices": payload.get("col_indices", []),
        "actual_range": payload.get("actual_range"),
        "current_region": payload.get("current_region"),
        "row_count": payload.get("row_count"),
        "col_count": payload.get("col_count"),
    }
    return await conn.fetchval(
        """
        INSERT INTO company_history_source (
          batch_id, category, workbook_title, source_token, sheet_id, sheet_name,
          is_hidden, source_url, actual_range, physical_rows, col_count,
          nonempty_rows, raw_sha256, metadata
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::jsonb)
        ON CONFLICT (source_token, sheet_name) DO UPDATE SET
          batch_id = EXCLUDED.batch_id,
          category = EXCLUDED.category,
          workbook_title = EXCLUDED.workbook_title,
          sheet_id = EXCLUDED.sheet_id,
          is_hidden = EXCLUDED.is_hidden,
          source_url = EXCLUDED.source_url,
          actual_range = EXCLUDED.actual_range,
          physical_rows = EXCLUDED.physical_rows,
          col_count = EXCLUDED.col_count,
          nonempty_rows = EXCLUDED.nonempty_rows,
          raw_sha256 = EXCLUDED.raw_sha256,
          metadata = EXCLUDED.metadata,
          imported_at = now()
        RETURNING id
        """,
        batch_id,
        category,
        workbook_title,
        token,
        sheet_id,
        sheet_name,
        bool(sheet.get("is_hidden")),
        source_url,
        payload.get("actual_range"),
        payload.get("row_count"),
        payload.get("col_count"),
        nonempty_rows,
        sha256_text(payload.get("csv", "")),
        json.dumps(metadata, ensure_ascii=False),
    )


async def insert_leads(conn: asyncpg.Connection, records: dict[tuple[str, str], dict[str, Any]]) -> dict[str, int]:
    inserted = 0
    existing = 0
    for (phone, name), record in records.items():
        lead_id = uuid.uuid5(uuid.NAMESPACE_URL, f"company-history/lead/v1|{LEAD_SOURCE}|{phone}|{name}")
        row = await conn.fetchval(
            """
            INSERT INTO edu_lead (id, name, phone, student_name, student_age, source, status, remark)
            VALUES ($1,$2,$3,$4,$5,$6,'new',$7)
            ON CONFLICT (id) DO NOTHING
            RETURNING id
            """,
            lead_id,
            record["name"][:100],
            phone,
            (record.get("student_name") or "")[:100] or None,
            record.get("student_age"),
            LEAD_SOURCE,
            build_lead_remark(record),
        )
        if row:
            inserted += 1
        else:
            existing += 1
    return {"inserted": inserted, "existing": existing}


async def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--refresh", action="store_true", help="重新从飞书读取，不使用本地缓存")
    parser.add_argument("--dry-run", action="store_true", help="只读取和统计，不写数据库")
    parser.add_argument("--skip-leads", action="store_true", help="只归档原始表，不归一化招生线索")
    args = parser.parse_args()

    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    started_at = datetime.now()

    source_manifest: list[dict[str, Any]] = []
    lead_payloads: list[tuple[str, str, dict[str, Any]]] = []
    all_payloads: list[tuple[str, str, str, dict[str, Any], dict[str, Any]]] = []

    for workbook in WORKBOOKS:
        info = workbook_info(workbook["token"])
        title = info.get("title") or workbook["category"]
        for sheet in info.get("sheets", []):
            sheet_name = sheet.get("sheet_name") or sheet.get("title") or ""
            try:
                path, payload = fetch_sheet(workbook["category"], workbook["token"], sheet, args.refresh)
            except Exception as exc:
                print(f"[WARN] 跳过 {title}/{sheet_name}: {exc}", file=sys.stderr)
                source_manifest.append(
                    {
                        "category": workbook["category"],
                        "workbook": title,
                        "sheet": sheet_name,
                        "status": "failed",
                        "error": str(exc)[:300],
                    }
                )
                continue
            rows = parse_rows(payload)
            nonempty = sum(1 for _, cells in rows if any(c.strip() for c in cells))
            all_payloads.append((workbook["category"], title, workbook["token"], sheet, payload))
            if workbook["category"] == "leads" and not sheet.get("is_hidden"):
                lead_payloads.append((sheet_name, sheet.get("sheet_id") or "", payload))
            source_manifest.append(
                {
                    "category": workbook["category"],
                    "workbook": title,
                    "sheet": sheet_name,
                    "sheet_id": sheet.get("sheet_id"),
                    "hidden": bool(sheet.get("is_hidden")),
                    "actual_range": payload.get("actual_range"),
                    "physical_rows": len(rows),
                    "nonempty_rows": nonempty,
                    "status": "cached",
                    "cache": str(path.relative_to(ROOT)),
                }
            )

    records, lead_stats = collect_leads(lead_payloads)
    lead_counts = {
        **lead_stats,
        "unique_keys": len(records),
        "unique_phones": len({phone for phone, _ in records}),
    }

    manifest: dict[str, Any] = {
        "generated_at": started_at.isoformat(timespec="seconds"),
        "dry_run": args.dry_run,
        "workbooks": source_manifest,
        "totals": {
            "sheets": len(source_manifest),
            "failed_sheets": sum(1 for s in source_manifest if s["status"] == "failed"),
            "physical_rows": sum(s.get("physical_rows", 0) for s in source_manifest),
            "nonempty_rows": sum(s.get("nonempty_rows", 0) for s in source_manifest),
        },
        "leads": lead_counts,
    }
    try:
        manifest["git_commit"] = subprocess.run(
            ["git", "rev-parse", "HEAD"],
            cwd=str(ROOT),
            capture_output=True,
            text=True,
            encoding="utf-8",
            check=False,
        ).stdout.strip()
    except Exception:
        manifest["git_commit"] = ""

    if args.dry_run:
        manifest["database"] = "dry-run"
    else:
        dsn = read_database_url()
        conn = await asyncpg.connect(dsn)
        try:
            batch_id = await conn.fetchval(
                "INSERT INTO company_history_batch (status, manifest) VALUES ('running', '{}'::jsonb) RETURNING id"
            )
            total_rows = 0
            for category, title, token, sheet, payload in all_payloads:
                rows = parse_rows(payload)
                nonempty = sum(1 for _, cells in rows if any(c.strip() for c in cells))
                source_id = await upsert_source(conn, batch_id, category, title, token, sheet, payload, nonempty)
                total_rows += await import_rows(conn, source_id, rows)
            if not args.skip_leads:
                manifest["leads"].update(await insert_leads(conn, records))
            before_counts = await conn.fetchrow(
                "SELECT count(*) AS total, count(*) FILTER (WHERE source = $1) AS imported FROM edu_lead",
                LEAD_SOURCE,
            )
            manifest["edu_lead"] = {
                "total": int(before_counts["total"]),
                "source_total": int(before_counts["imported"]),
            }
            manifest["totals"]["archived_rows"] = total_rows
            manifest["database"] = "ihui_agent_test_fresh"
            manifest["batch_id"] = str(batch_id)
            await conn.execute(
                "UPDATE company_history_batch SET status='completed', finished_at=now(), manifest=$2::jsonb WHERE id=$1",
                batch_id,
                json.dumps(manifest, ensure_ascii=False),
            )
        finally:
            await conn.close()

    manifest_path = CACHE_DIR / "import-manifest.json"
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    report_path = Path(r"C:\Users\Administrator\Doubao\chats\2026-11-27\new-chat-7") / "公司飞书历史数据导入报告.md"
    report_lines = [
        "# 公司飞书历史数据导入报告",
        "",
        f"- 生成时间：{started_at.strftime('%Y-%m-%d %H:%M:%S')}",
        "- 数据来源：吉林省爱智汇人工智能科技有限公司飞书知识库",
        f"- 目标数据库：{'仅统计，未写库' if args.dry_run else 'ihui_agent_test_fresh'}",
        f"- 代码提交：{manifest.get('git_commit') or '未记录'}",
        "",
        "## 原始表归档",
        "",
        "| 类别 | 工作簿 | 工作表 | 物理行 | 非空行 | 状态 |",
        "| --- | --- | --- | ---: | ---: | --- |",
    ]
    for item in source_manifest:
        status_text = "已归档" if item["status"] == "cached" else "读取失败"
        report_lines.append(
            f"| {item['category']} | {item['workbook']} | {item['sheet']} | "
            f"{item.get('physical_rows', 0)} | {item.get('nonempty_rows', 0)} | {status_text} |"
        )
    report_lines += [
        "",
        "## 招生线索归一化",
        "",
        f"- 源表非空行：{lead_counts['source_nonempty_rows']}",
        f"- 表头行：{lead_counts['header_rows']}",
        f"- 有效姓名+电话行：{lead_counts['rows_with_name_and_phone']}",
        f"- 重复行：{lead_counts['duplicate_rows']}",
        f"- 去重后线索：{lead_counts['unique_keys']}（唯一电话 {lead_counts['unique_phones']} 个）",
        f"- 本次运行新写入 edu_lead：{manifest['leads'].get('inserted', 0)}",
        f"- 本次运行已存在跳过：{manifest['leads'].get('existing', 0)}",
        f"- 当前库中线索总数：{manifest.get('edu_lead', {}).get('total', 0)}",
        "",
        "## 边界说明",
        "",
        "缴费表、出勤表、食谱表已按单元格原样归档，保留真实行号和来源工作表；",
        "这些表存在多块表头、合并单元格、多日期列、合计行和文字备注，尚未直接拍平进 edu_enrollment / edu_payment_record / edu_attendance_record。",
        "下一步按业务口径逐表映射，避免把“休息”“请假”“合计”错记成缴费或出勤。",
    ]
    report_path.write_text("\n".join(report_lines), encoding="utf-8")

    print(json.dumps(manifest, ensure_ascii=False, indent=2))
    print(f"\n报告: {report_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
