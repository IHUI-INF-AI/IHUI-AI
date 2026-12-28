# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""程序化工具调用 run_python（2026-12-07）。

对标 Anthropic code execution / OpenAI code interpreter：模型写一段 Python，沙箱里跑
一次，收回 stdout 与点名产物。判据钉六件事：strict 合规、空输入拒绝、真跑出结果、
keep_files 能带走文件、files 能预置依赖、以及用完即毁（临时脚本与沙箱都不留）。
"""

from __future__ import annotations

import pytest

from app.services.mcp_server import _TOOL_HANDLERS, mcp_server


@pytest.fixture(scope="module")
def run_py():
    handler = _TOOL_HANDLERS.get("run_python")
    assert handler is not None, "run_python 没注册 —— 程序化工具调用缺这一枚"
    return handler


def test_工具在清单里且参数面_strict_合规() -> None:
    tools = {tool.name: tool for tool in mcp_server.list_tools()}
    assert "run_python" in tools
    schema = tools["run_python"].input_schema
    assert schema["additionalProperties"] is False
    assert set(schema["required"]) == set(schema["properties"].keys())


@pytest.mark.asyncio
async def test_空代码被拒(run_py) -> None:
    for payload in ({"code": ""}, {"code": "   \n"}, {}):
        out = await run_py(payload)
        assert out["ok"] is False
        assert out["error"] == "bad_request"


@pytest.mark.asyncio
async def test_跑一段打印出结果(run_py) -> None:
    out = await run_py({"code": "print(6 * 7)\n"})
    assert out["ok"] is True
    assert out["exit_code"] == 0
    assert "42" in out["stdout"]
    assert out["timed_out"] is False
    assert out["sandbox_id"]


@pytest.mark.asyncio
async def test_中文与多行输出原样回来(run_py) -> None:
    out = await run_py({"code": "print('第一行')\nprint('second line')\n"})
    assert out["ok"] is True
    assert "第一行" in out["stdout"]
    assert "second line" in out["stdout"]


@pytest.mark.asyncio
async def test_emoji_与中文不被_GBK_吃掉(run_py) -> None:
    """Windows 子进程默认 GBK 编码 stdout，父进程按 UTF-8 解码 —— 不加 -X utf8
    会得到 U+FFFD 甚至 UnicodeEncodeError。这条钉住编码修复。"""
    out = await run_py({"code": "print('中文校验通过')\nprint('emoji: ✅')\n"})
    assert out["ok"] is True, out
    assert "中文校验通过" in out["stdout"]
    assert "✅" in out["stdout"]
    assert "\ufffd" not in out["stdout"]


@pytest.mark.asyncio
async def test_keep_files_能把产物带走(run_py) -> None:
    code = (
        "import json\n"
        "with open('out.json', 'w', encoding='utf-8') as f:\n"
        "    json.dump({'n': 3, 'items': ['a', 'b']}, f, ensure_ascii=False)\n"
        "print('written')\n"
    )
    out = await run_py({"code": code, "keep_files": ["out.json"]})
    assert out["ok"] is True
    assert "out.json" in out["files"]
    assert '"n"' in out["files"]["out.json"]


@pytest.mark.asyncio
async def test_files_预置文件代码能读到(run_py) -> None:
    code = "print(open('seed.txt', encoding='utf-8').read().strip())\n"
    out = await run_py({"code": code, "files": {"seed.txt": "预置内容"}})
    assert out["ok"] is True
    assert "预置内容" in out["stdout"]


@pytest.mark.asyncio
async def test_复用沙箱时不销毁调用方的沙箱(run_py) -> None:
    from app.services.sandbox_lifecycle import dispatch_sandbox_session

    created = await dispatch_sandbox_session({"action": "create", "timeout_s": 120})
    sid = created["sandbox_id"]
    try:
        out = await run_py({"code": "print('hi')\n", "sandbox_id": sid})
        assert out["ok"] is True, out
        assert out["sandbox_id"] == sid
        probe = await dispatch_sandbox_session({"action": "get", "sandbox_id": sid})
        assert probe["ok"] is True, "复用沙箱不该被 run_python 销毁"
        assert probe["state"] == "running"
    finally:
        await dispatch_sandbox_session({"action": "kill", "sandbox_id": sid})


@pytest.mark.asyncio
async def test_用完即毁_临时脚本与沙箱都不留(run_py) -> None:
    from app.services.sandbox_lifecycle import dispatch_sandbox_session

    out = await run_py({"code": "print('gone')\n"})
    assert out["ok"] is True
    sid = out["sandbox_id"]
    probe = await dispatch_sandbox_session({"action": "get", "sandbox_id": sid})
    assert probe["ok"] is False, "自建沙箱执行完必须销毁"


@pytest.mark.asyncio
async def test_超时被标记而不是卡死(run_py) -> None:
    out = await run_py({"code": "import time\ntime.sleep(5)\nprint('late')\n", "timeout": 1})
    assert out["timed_out"] is True
    assert out["ok"] is False


@pytest.mark.asyncio
async def test_非零退出如实回传(run_py) -> None:
    out = await run_py({"code": "raise SystemExit(3)\n"})
    assert out["ok"] is False
    assert out["exit_code"] == 3
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
