# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""从返回契约审计生成 outputSchema 数据表（B02 扩展，2026-12-06）。

只给 `stable` 档工具生成：这些工具每个字面量返回都带 `ok`、`ok=False` 都带原因、
且没有非字面量返回。`required` 取所有返回分支键集的**交集**（每支都有的键），
不是并集——并集当 required 会把条件字段说成必填，那是撒谎。

`properties` 只对少数确定键给类型，其余留 `{}`（表示"任意"）。宁可不说，不可说错：
类型猜错会让模型按错的形状解析返回值，比没有 schema 更糟。

生成物落 `apps/ai-service/app/services/tool_output_schemas.py`，由 `mcp_server` 在
`_close_input_schemas` 之后回填。重生成：

    python benchmarks/tool-use/gen_output_schemas.py --apply
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
REPO_ROOT = ROOT.parents[1]
REPORT = ROOT / "reports" / "tool-output-contracts.json"
TARGET = REPO_ROOT / "apps" / "ai-service" / "app" / "services" / "tool_output_schemas.py"

# 只登记确定无疑的类型；未列出的键一律 `{}`（任意），不猜。
KEY_SCHEMA: dict[str, dict] = {
    "ok": {"type": "boolean"},
    "truncated": {"type": "boolean"},
    "degraded": {"type": "boolean"},
    "total": {"type": "integer"},
    "count": {"type": "integer"},
    "tool": {"type": "string"},
    "message": {"type": "string"},
    "error": {"type": "string"},
    "errorCode": {"type": "string"},
    "reason": {"type": "string"},
    "status": {"type": "string"},
    "path": {"type": "string"},
    "query": {"type": "string"},
    "command": {"type": "string"},
}


def build() -> dict[str, dict]:
    report = json.loads(REPORT.read_text(encoding="utf-8"))
    schemas: dict[str, dict] = {}
    for name in report["stable_tools"]:
        info = report["tools"][name]
        required = info.get("required") or []
        if "ok" not in required:
            # stable 的判据就含"每支都有 ok"；缺了说明审计与生成口径不一致，跳过不猜。
            continue
        schemas[name] = {
            "type": "object",
            "required": required,
            "properties": {key: KEY_SCHEMA.get(key, {}) for key in required},
        }
    return schemas


def render(schemas: dict[str, dict]) -> str:
    lines = [
        '"""工具返回契约（自动生成，勿手改）。',
        "",
        "来源：benchmarks/tool-use/audit_output_contracts.py 的静态审计（stable 档，required 取分支交集）。",
        "重生成：python benchmarks/tool-use/gen_output_schemas.py --apply",
        '"""',
        "",
        "from __future__ import annotations",
        "",
        "from typing import Any",
        "",
        "AUTO_OUTPUT_SCHEMAS: dict[str, dict[str, Any]] = {",
    ]
    for name in sorted(schemas):
        schema = schemas[name]
        lines.append(f'    "{name}": {{')
        lines.append('        "type": "object",')
        lines.append(f'        "required": {json.dumps(schema["required"], ensure_ascii=False)},')
        props = ", ".join(
            f'"{key}": {json.dumps(value, ensure_ascii=False)}'
            for key, value in schema["properties"].items()
        )
        lines.append(f'        "properties": {{{props}}},')
        lines.append("    },")
    lines.append("}")
    lines.append("")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description="生成 outputSchema 数据表")
    parser.add_argument("--apply", action="store_true", help="写盘（默认只预演）")
    parser.add_argument("--check", action="store_true", help="与磁盘对比，不一致 exit 1")
    args = parser.parse_args()

    schemas = build()
    text = render(schemas)
    if args.check:
        # 语义比对而非逐字节：生成物落盘后要注溯源水印，逐字节比必然假红。
        sys.path.insert(0, str(REPO_ROOT / "apps" / "ai-service"))
        from app.services.tool_output_schemas import AUTO_OUTPUT_SCHEMAS

        if AUTO_OUTPUT_SCHEMAS != schemas:
            print(f"[gen-output-schemas] 与磁盘不一致：{TARGET}（重跑 --apply）")
            return 1
        print(f"[gen-output-schemas] 一致，{len(schemas)} 枚")
        return 0
    if args.apply:
        TARGET.write_text(text, encoding="utf-8")
        print(f"[gen-output-schemas] 写入 {TARGET}，{len(schemas)} 枚")
        return 0
    print(f"[gen-output-schemas] 预演 {len(schemas)} 枚：{', '.join(sorted(schemas))}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
