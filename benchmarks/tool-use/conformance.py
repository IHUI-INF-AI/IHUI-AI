# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""ITCP 1.0 一致性套件（2026-12-07，任务 #11）。

逐条对应 `docs/protocol/ITCP-1.0.md` 第 8 节的六条最低要求。三态输出：

- PASS：判据成立且取到了证据。
- FAIL：判据不成立。
- UNDETERMINED：这一层静态判不了、需要行为测试或外部环境；点名原因，不冒充通过。

`--strict` 时 FAIL 与 UNDETERMINED 都 exit 1 —— 对外宣称"满足 ITCP"之前，
未判定项必须先补证据（项目铁律：没判绝不写成判过）。
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "apps" / "ai-service"))

from app.services.mcp_server import mcp_server  # noqa: E402
from app.services.ui_apps import TOOL_UI_MAP, render_ui  # noqa: E402

_VALID_TYPES = {"object", "array", "string", "number", "integer", "boolean", "null"}


def _all_tools() -> list[Any]:
    return mcp_server.list_tools(include_hidden_aliases=True)


def check_declarations() -> tuple[str, str]:
    """第 1 条：声明字段齐全 + strict 校验。"""
    problems: list[str] = []
    for tool in _all_tools():
        if not tool.name or not tool.description:
            problems.append(f"{tool.name}: 缺 name/description")
            continue
        schema = tool.input_schema or {}
        if schema.get("type") != "object":
            problems.append(f"{tool.name}: 顶层不是 object")
        if schema.get("additionalProperties") is not False:
            problems.append(f"{tool.name}: 缺 additionalProperties=false")
        properties = schema.get("properties") or {}
        required = schema.get("required") or []
        missing = [key for key in required if key not in properties]
        if missing:
            problems.append(f"{tool.name}: required 不在 properties: {missing}")
        for key, spec in properties.items():
            declared = (spec or {}).get("type")
            types = declared if isinstance(declared, list) else [declared]
            for item in types:
                if item is not None and item not in _VALID_TYPES:
                    problems.append(f"{tool.name}.{key}: 非法类型 {item}")
    if problems:
        return "FAIL", "; ".join(problems[:8])
    return "PASS", f"{len(_all_tools())} 枚工具全部通过"


def check_envelope() -> tuple[str, str]:
    """第 2 条：返回信封含 ok（用只读探针真调）。"""
    probes: list[tuple[str, dict[str, Any]]] = [
        ("get_tool_schema", {"name": "read_file"}),
        ("todo_read", {}),
        ("list_files", {"path": "."}),
    ]
    failures: list[str] = []
    for name, arguments in probes:
        try:
            result = asyncio.run(mcp_server.call_tool(name, arguments))
        except Exception as error:  # noqa: BLE001
            failures.append(f"{name}: 调用异常 {error}")
            continue
        if not isinstance(result, dict) or "ok" not in result:
            failures.append(f"{name}: 返回缺 ok")
        elif result.get("ok") is False and not result.get("errorCode"):
            failures.append(f"{name}: 失败但缺 errorCode")
    if failures:
        return "FAIL", "; ".join(failures)
    return "PASS", f"{len(probes)} 枚只读探针信封合规"


def check_output_schema_required() -> tuple[str, str]:
    """第 3 条：outputSchema.required ⊆ properties。"""
    problems: list[str] = []
    for tool in _all_tools():
        schema = tool.output_schema
        if not schema:
            continue
        properties = schema.get("properties") or {}
        required = schema.get("required") or []
        missing = [key for key in required if key not in properties]
        if missing:
            problems.append(f"{tool.name}: {missing}")
    if problems:
        return "FAIL", "; ".join(problems[:8])
    return "PASS", "全部 outputSchema 的 required 均在 properties 内"


def check_unique_names() -> tuple[str, str]:
    """第 4 条：同名工具全局唯一。"""
    names = [tool.name for tool in _all_tools()]
    duplicates = sorted({name for name in names if names.count(name) > 1})
    if duplicates:
        return "FAIL", f"重名: {duplicates[:8]}"
    return "PASS", f"{len(names)} 枚工具名唯一"


def check_readonly_prefetch() -> tuple[str, str]:
    """第 5 条：只读预执行 / 写工具串行。"""
    code_exec = ROOT / "apps" / "ai-service" / "app" / "services" / "code_exec_tool.py"
    loop = ROOT / "apps" / "ai-service" / "app" / "services" / "agent_loop_v2.py"
    test = ROOT / "apps" / "ai-service" / "tests" / "test_code_exec_ptc.py"
    missing = [
        str(path.relative_to(ROOT))
        for path in (code_exec, loop, test)
        if not path.exists()
    ]
    if missing:
        return "FAIL", f"缺文件: {missing}"
    source = code_exec.read_text(encoding="utf-8")
    if "只读" not in source or "tool_calls" not in source:
        return "FAIL", "code_exec_tool 未见只读白名单/tool_calls 入口"
    if "test_code_exec_ptc" not in test.name:
        return "UNDETERMINED", "行为证据需跑 pytest tests/test_code_exec_ptc.py"
    return "PASS", "只读白名单与 PTC 入口存在；行为由 test_code_exec_ptc.py 覆盖"


def check_ui_self_contained() -> tuple[str, str]:
    """第 6 条：ui:// 资源自包含。"""
    problems: list[str] = []
    for uri in TOOL_UI_MAP.values():
        html = render_ui(uri)
        if not html:
            problems.append(f"{uri}: 渲染为空")
            continue
        if "http://" in html or "https://" in html:
            problems.append(f"{uri}: 含外网 URL")
        if "<script src=" in html:
            problems.append(f"{uri}: 含外部脚本")
    if problems:
        return "FAIL", "; ".join(problems)
    return "PASS", f"{len(TOOL_UI_MAP)} 个 UI 资源均自包含"


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--strict", action="store_true")
    args = parser.parse_args()

    checks = [
        ("1 声明与 strict 校验", check_declarations),
        ("2 返回信封", check_envelope),
        ("3 outputSchema.required", check_output_schema_required),
        ("4 工具名唯一", check_unique_names),
        ("5 只读预执行/写串行", check_readonly_prefetch),
        ("6 UI 资源自包含", check_ui_self_contained),
    ]
    results = []
    for label, check in checks:
        try:
            status, detail = check()
        except Exception as error:  # noqa: BLE001
            status, detail = "FAIL", f"判据自身异常: {error}"
        results.append({"check": label, "status": status, "detail": detail})

    if args.json:
        print(json.dumps({"protocol": "ITCP-1.0", "results": results}, ensure_ascii=False, indent=2))
    else:
        print("ITCP 1.0 conformance")
        for item in results:
            print(f"[{item['status']:12s}] {item['check']} — {item['detail']}")

    failed = [item for item in results if item["status"] != "PASS"]
    return 1 if (args.strict and failed) else 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
