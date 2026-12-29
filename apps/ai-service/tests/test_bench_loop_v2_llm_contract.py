# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""评测执行器与 loop_v2 的调用契约（2026-12-04）。

背景：loop_v2 新增首轮强制 tool_choice 后，bench 的 _llm 包装仍是窄签名，
真实模型档每轮 TypeError、任务恒 0 通过——评测尺子自身坏了。本测试钉两件事：
1. tool_choice 被显式收下并原样透传给 llm_gateway；
2. 包装签名继续不暴露 on_chunk / **kwargs，否则 loop_v2 的签名探测会误判
   "支持流式回调 / 支持 _finish_reason_sink"，把不存在的参数塞进来。
"""

from __future__ import annotations

import asyncio
import inspect

from bench import run_bench


class _FakeGateway:
    def __init__(self) -> None:
        self.calls: list[dict] = []

    async def complete(self, messages, **kwargs):  # noqa: ANN001, ANN003
        self.calls.append({"messages": messages, **kwargs})
        return {"content": "", "tool_calls": []}


def test_llm_forwards_tool_choice_and_tools(monkeypatch):
    import app.core.llm_gateway as gateway_module

    fake = _FakeGateway()
    monkeypatch.setattr(gateway_module, "llm_gateway", fake)

    llm = run_bench._build_loop_v2_llm("agnes/agnes-3.0-flash")  # noqa: SLF001
    tools = [{"type": "function", "function": {"name": "read_file"}}]
    asyncio.run(
        llm(
            [{"role": "user", "content": "读一下"}],
            tools,
            tool_choice="required",
        )
    )

    assert fake.calls, "网关未被调用"
    assert fake.calls[0]["tools"] == tools
    assert fake.calls[0]["tool_choice"] == "required"
    assert fake.calls[0]["model"] == "agnes/agnes-3.0-flash", "模型锁定必须透传"


def test_stub_llm_accepts_tool_choice(monkeypatch):
    """stub 档同样必须接住 tool_choice：否则 41 任务全部首轮 TypeError（2026-12-04 实测 0/41）。"""
    llm = run_bench._build_stub_llm()  # noqa: SLF001
    tools = [{"type": "function", "function": {"name": "list_files"}}]
    result = asyncio.run(
        llm([{"role": "user", "content": "看看目录"}], tools, tool_choice="required")
    )
    assert result["tool_calls"], "stub 首轮应探查目录"


def test_bench_tools_can_edit_files(tmp_path, monkeypatch):
    """评测工具面必须能真正写盘：file_edit 经 call_tool(user_role=1) 落到 workdir。

    2026-12-04 实测：AgentLoopV2 默认 user_role=0 时，file_edit 在角色矩阵处被拒，
    workdir 与 fixture 逐字节相同，所有修复任务恒 FAIL。
    """
    monkeypatch.setenv("MCP_WORKSPACE_ROOTS", str(tmp_path))
    target = tmp_path / "calc.py"
    target.write_text("def divide(a, b):\n    return a / b\n", encoding="utf-8")

    tools = run_bench._build_tools(["file_edit"], tmp_path)  # noqa: SLF001
    assert tools, "file_edit 未注册到工具面"
    result = asyncio.run(
        tools[0].executor(
            {
                "file_path": str(target),
                "old_string": "return a / b",
                "new_string": "return 0.0 if b == 0 else a / b",
            }
        )
    )
    assert result.get("ok"), f"file_edit 执行失败: {result}"
    assert "0.0 if b == 0" in target.read_text(encoding="utf-8")


def test_bench_loop_runs_as_admin():
    """评测循环必须以 admin 角色跑：role=0 会让 file_edit/write_file/run_command 全被拦。"""
    import inspect

    src = inspect.getsource(run_bench._run_task)  # noqa: SLF001
    assert "user_role=1" in src, "AgentLoopV2 构造缺少 user_role=1，评测会写不进文件"


def test_llm_signature_stays_narrow_for_loop_probes():
    llm = run_bench._build_loop_v2_llm()  # noqa: SLF001
    params = inspect.signature(llm).parameters
    assert "tool_choice" in params
    assert "on_chunk" not in params
    assert not any(
        p.kind is inspect.Parameter.VAR_KEYWORD for p in params.values()
    ), "包装不得暴露 **kwargs，否则 loop_v2 会误判支持 _finish_reason_sink"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
