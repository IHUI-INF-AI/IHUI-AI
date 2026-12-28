# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""总管评测夹具准备：给专用测试账号确保一个自建工作台智能体存在。

用法（在仓库根目录，用 ai-service 的 venv）：
    apps/ai-service/.venv/Scripts/python.exe benchmarks/tool-use/seed_master_delivery_fixture.py
    apps/ai-service/.venv/Scripts/python.exe benchmarks/tool-use/seed_master_delivery_fixture.py --check

为什么需要它：评测集里 `artifact-agent-inspect-doc`、`mt-list-then-inspect`
需要「我名下有自建智能体」这一稳定前提；历史事故是直接用李总账号跑写类用例
误删了测试智能体。本脚本默认只操作专用测试账号
11111111-1111-4111-8111-111111111111（可用 --user-id 覆盖），不会碰其他账号。
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import sys
from pathlib import Path
from typing import Any

DEFAULT_TEST_USER_ID = "11111111-1111-4111-8111-111111111111"
DEFAULT_FIXTURE_NAME = "测评自建智能体-临时"
FIXTURE_DESCRIPTION = "评测专用测试智能体：读取销售数据并生成周报"
FIXTURE_PROMPT = "你是一名数据分析助手，负责读取销售数据、生成周报和图表。"


def _bootstrap_ai_service() -> Path:
    repo_root = Path(__file__).resolve().parents[2]
    ai_root = repo_root / "apps" / "ai-service"
    if not ai_root.is_dir():
        raise SystemExit(f"找不到 ai-service 目录：{ai_root}")
    sys.path.insert(0, str(ai_root))
    os.chdir(ai_root)
    return ai_root


async def _list_fixtures(mcp_server: Any, *, user_id: str) -> list[dict[str, Any]]:
    result = await mcp_server.call_tool(
        "workspace_agents",
        {"action": "list", "keyword": DEFAULT_FIXTURE_NAME},
        user_role=1,
        user_id=user_id,
        session_id="master-eval-fixture-check",
    )
    if not isinstance(result, dict) or result.get("ok") is not True:
        raise SystemExit(f"查询测试夹具失败：{json.dumps(result, ensure_ascii=False)[:600]}")
    data = result.get("data")
    items = data.get("items") if isinstance(data, dict) else None
    if not isinstance(items, list):
        return []
    return [item for item in items if isinstance(item, dict) and item.get("name") == DEFAULT_FIXTURE_NAME]


async def _run(user_id: str, *, check_only: bool) -> int:
    _bootstrap_ai_service()
    from app.services.mcp_server import mcp_server

    items = await _list_fixtures(mcp_server, user_id=user_id)
    if items:
        fixture = items[0]
        print(
            json.dumps(
                {
                    "status": "exists",
                    "name": fixture.get("name"),
                    "id": fixture.get("id"),
                    "definitionName": fixture.get("definitionName"),
                    "definitionId": fixture.get("definitionId"),
                    "fixture_status": fixture.get("status"),
                    "dispatchable": fixture.get("dispatchable"),
                },
                ensure_ascii=False,
            )
        )
        return 0

    if check_only:
        print(json.dumps({"status": "missing", "name": DEFAULT_FIXTURE_NAME}, ensure_ascii=False))
        return 1

    created = await mcp_server.call_tool(
        "workspace_agents",
        {
            "action": "create",
            "name": DEFAULT_FIXTURE_NAME,
            "description": FIXTURE_DESCRIPTION,
            "agentPrompt": FIXTURE_PROMPT,
        },
        user_role=1,
        user_id=user_id,
        session_id="master-eval-fixture-seed",
    )
    if not isinstance(created, dict) or created.get("ok") is not True:
        print(json.dumps({"status": "create_failed", "response": created}, ensure_ascii=False)[:1200])
        return 2

    items = await _list_fixtures(mcp_server, user_id=user_id)
    fixture = items[0] if items else {}
    print(
        json.dumps(
            {
                "status": "created",
                "name": fixture.get("name") or DEFAULT_FIXTURE_NAME,
                "id": fixture.get("id"),
                "definitionName": fixture.get("definitionName"),
                "definitionId": fixture.get("definitionId"),
            },
            ensure_ascii=False,
        )
    )
    return 0 if fixture.get("definitionId") else 1


def main() -> int:
    parser = argparse.ArgumentParser(description="准备总管评测用的自建工作台智能体夹具（默认专用测试账号）")
    parser.add_argument("--user-id", default=os.getenv("MASTER_DELIVERY_TEST_USER_ID") or DEFAULT_TEST_USER_ID)
    parser.add_argument("--check", action="store_true", help="只核对夹具是否存在，不创建")
    args = parser.parse_args()
    return asyncio.run(_run(args.user_id, check_only=args.check))


if __name__ == "__main__":
    raise SystemExit(main())