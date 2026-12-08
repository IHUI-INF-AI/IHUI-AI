# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""飞书端到端冒烟：建临时表 → 写数据 → 读回 → 写汇总 → 生成 Excel → 删临时表。

这是**真实链路**验证，不是 mock：走 8825 的 /api/mcp/tools/call，底层复用
feishu_sheet_info / feishu_sheet_read / feishu_sheet_write 三个高层工具。
临时表在 finally 里删除；删除失败会打印 token，提示人工清理。

用法：
    python scripts/feishu_e2e_smoke.py --connector-key feishu:local-test
"""

from __future__ import annotations

import argparse
import json
import os
import zipfile
from pathlib import Path
from typing import Any
from xml.sax.saxutils import escape

import httpx

ROOT = Path(__file__).resolve().parents[3]
DEFAULT_ENV = Path(__file__).resolve().parents[1] / ".env"
DEFAULT_TOKEN = ROOT / ".tmp" / "jwt-long.txt"
DEFAULT_OUT = ROOT / ".tmp" / "feishu_e2e_smoke.xlsx"


def load_env(path: Path) -> dict[str, str]:
    env: dict[str, str] = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line or line.lstrip().startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        env[key.strip()] = value.strip()
    return env


def tenant_token(env: dict[str, str]) -> str:
    with httpx.Client(timeout=20) as client:
        resp = client.post(
            "https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal",
            json={"app_id": env["FEISHU_APP_ID"], "app_secret": env["FEISHU_APP_SECRET"]},
        )
        data = resp.json()
        token = data.get("tenant_access_token")
        if resp.status_code >= 400 or not token:
            raise RuntimeError(f"取 tenant_access_token 失败: {data.get('msg')}")
        return str(token)


def create_temp_sheet(token: str, title: str) -> str:
    with httpx.Client(timeout=20) as client:
        resp = client.post(
            "https://open.feishu.cn/open-apis/sheets/v3/spreadsheets",
            headers={"Authorization": f"Bearer {token}"},
            json={"title": title},
        )
        data = resp.json()
        if resp.status_code >= 400 or data.get("code") != 0:
            raise RuntimeError(f"建临时表失败: {data.get('msg')}")
        return str(data["data"]["spreadsheet"]["spreadsheet_token"])


def delete_file(token: str, file_token: str, file_type: str) -> None:
    with httpx.Client(timeout=20) as client:
        resp = client.delete(
            f"https://open.feishu.cn/open-apis/drive/v1/files/{file_token}",
            headers={"Authorization": f"Bearer {token}"},
            params={"type": file_type},
        )
        if resp.status_code >= 400 or resp.json().get("code") != 0:
            raise RuntimeError(f"删除临时{file_type}失败: {resp.text[:200]}")


def tool_call(base_url: str, jwt: str, name: str, arguments: dict[str, Any]) -> dict[str, Any]:
    with httpx.Client(timeout=60) as client:
        resp = client.post(
            f"{base_url.rstrip('/')}/api/mcp/tools/call",
            headers={"Authorization": f"Bearer {jwt}"},
            json={"name": name, "arguments": arguments},
        )
        data = resp.json()
        if resp.status_code >= 400:
            raise RuntimeError(f"{name} HTTP {resp.status_code}: {data}")
        if not data.get("ok"):
            raise RuntimeError(f"{name} 失败: {data.get('errorCode')} {data.get('message')}")
        return data


def _col(index: int) -> str:
    """1 -> A, 27 -> AA；只用于本冒烟脚本的少量列。"""
    out = ""
    while index > 0:
        index, rem = divmod(index - 1, 26)
        out = chr(65 + rem) + out
    return out


def _sheet_xml(rows: list[list[Any]]) -> str:
    body: list[str] = []
    for r, row in enumerate(rows, start=1):
        cells: list[str] = []
        for c, value in enumerate(row, start=1):
            ref = f"{_col(c)}{r}"
            if value is None:
                continue
            if isinstance(value, (int, float)) and not isinstance(value, bool):
                cells.append(f'<c r="{ref}"><v>{value}</v></c>')
            else:
                text = escape(str(value))
                cells.append(f'<c r="{ref}" t="inlineStr"><is><t>{text}</t></is></c>')
        body.append(f'<row r="{r}">{"".join(cells)}</row>')
    return (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        f"<sheetData>{''.join(body)}</sheetData></worksheet>"
    )


def export_excel(values: list[list[Any]], summary: dict[str, Any], out: Path) -> None:
    """不依赖 openpyxl，直接写最小 OOXML 工作簿；只用于冒烟证据。"""
    summary_rows = [["指标", "值"]] + [[k, v] for k, v in summary.items()]
    workbook = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
        '<sheets><sheet name="飞书原始数据" sheetId="1" r:id="rId1"/>'
        '<sheet name="汇总" sheetId="2" r:id="rId2"/></sheets></workbook>'
    )
    content_types = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        '<Default Extension="xml" ContentType="application/xml"/>'
        '<Override PartName="/xl/workbook.xml" '
        'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
        '<Override PartName="/xl/worksheets/sheet1.xml" '
        'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
        '<Override PartName="/xl/worksheets/sheet2.xml" '
        'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
        '</Types>'
    )
    root_rels = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" '
        'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" '
        'Target="xl/workbook.xml"/></Relationships>'
    )
    workbook_rels = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" '
        'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" '
        'Target="worksheets/sheet1.xml"/>'
        '<Relationship Id="rId2" '
        'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" '
        'Target="worksheets/sheet2.xml"/></Relationships>'
    )

    out.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(out, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("[Content_Types].xml", content_types)
        zf.writestr("_rels/.rels", root_rels)
        zf.writestr("xl/workbook.xml", workbook)
        zf.writestr("xl/_rels/workbook.xml.rels", workbook_rels)
        zf.writestr("xl/worksheets/sheet1.xml", _sheet_xml(values))
        zf.writestr("xl/worksheets/sheet2.xml", _sheet_xml(summary_rows))


def main() -> int:
    parser = argparse.ArgumentParser(description="飞书读表→写回→Excel 端到端冒烟")
    parser.add_argument("--env", type=Path, default=DEFAULT_ENV)
    parser.add_argument("--token-file", type=Path, default=DEFAULT_TOKEN)
    parser.add_argument("--base-url", default=os.environ.get("AI_SERVICE_URL", "http://127.0.0.1:8825"))
    parser.add_argument("--connector-key", default=os.environ.get("FEISHU_CONNECTOR_KEY", "feishu"))
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    args = parser.parse_args()

    env = load_env(args.env)
    jwt = args.token_file.read_text(encoding="utf-8").strip()
    admin_token = tenant_token(env)
    spreadsheet = create_temp_sheet(admin_token, "IHUI-AI e2e smoke 20261201")
    print(f"临时表 token: {spreadsheet}")
    try:
        info = tool_call(
            args.base_url,
            jwt,
            "feishu_sheet_info",
            {"spreadsheet_token": spreadsheet, "connector_key": args.connector_key},
        )
        sheet_id = str(info["sheets"][0]["sheet_id"])
        print(f"sheet_id: {sheet_id}")

        seed = [
            ["项目", "数量", "金额"],
            ["课程A", 10, 19990.00],
            ["课程B", 20, 59990.00],
            ["课程C", 30, 29970.00],
        ]
        write1 = tool_call(
            args.base_url,
            jwt,
            "feishu_sheet_write",
            {
                "spreadsheet_token": spreadsheet,
                "range": f"{sheet_id}!A1:C4",
                "values": seed,
                "connector_key": args.connector_key,
            },
        )
        print(f"写入原始数据: updatedCells={write1.get('updatedCells')}")

        read1 = tool_call(
            args.base_url,
            jwt,
            "feishu_sheet_read",
            {
                "spreadsheet_token": spreadsheet,
                "range": f"{sheet_id}!A1:C4",
                "connector_key": args.connector_key,
            },
        )
        values = read1["values"]
        if values != seed:
            raise RuntimeError(f"回读不一致: {values}")

        total = sum(float(row[2]) for row in values[1:])
        summary = {"数据行数": len(values) - 1, "金额合计": round(total, 2)}
        write2 = tool_call(
            args.base_url,
            jwt,
            "feishu_sheet_write",
            {
                "spreadsheet_token": spreadsheet,
                "range": f"{sheet_id}!A6:B7",
                "values": [["指标", "值"], ["金额合计", summary["金额合计"]]],
                "connector_key": args.connector_key,
            },
        )
        print(f"写回汇总: updatedCells={write2.get('updatedCells')}")

        read2 = tool_call(
            args.base_url,
            jwt,
            "feishu_sheet_read",
            {
                "spreadsheet_token": spreadsheet,
                "range": f"{sheet_id}!A6:B7",
                "connector_key": args.connector_key,
            },
        )
        if float(read2["values"][1][1]) != float(summary["金额合计"]):
            raise RuntimeError(f"汇总回读不一致: {read2['values']}")

        export_excel(values, summary, args.out)
        print(f"Excel 已生成: {args.out}")
        print(json.dumps({"spreadsheet": spreadsheet, "sheet_id": sheet_id, "summary": summary}, ensure_ascii=False))
        return 0
    finally:
        try:
            delete_file(admin_token, spreadsheet, "sheet")
            print("临时表已删除")
        except Exception as exc:  # noqa: BLE001 - 清理失败要留 token 给人工
            print(f"警告: 临时表未删除，请人工清理 token={spreadsheet}: {exc}")


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
