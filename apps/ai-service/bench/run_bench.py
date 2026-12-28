# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""IHUI-Bench v0 — 自建 agent 能力基准执行器。

把确定性迷你仓库(fixtures)拷贝到独立临时工作目录,构造 AgentLoopV2 驱动
agent 执行任务,再逐条运行检查器评分,产出 markdown 报告 + JSON 汇总。

支持三种执行器:
- ``stub``  :确定性简化 LLM(无需 API key),驱动一次 list_files 探查后结束,
             用于验证完整链路(工具调用 → 结果回填 → 评分)在离线环境跑通。
- ``loop_v2``:真实 ``llm_gateway.complete`` 路径;无 key 时网关降级为 stub
             响应,行为与 stub 类似,但走完整 LLM 网关调用链。
- ``self-healing``:loop_v2 路径 + 强制开启 ``AGENT_SELF_HEALING_ENABLED``——
             agent 工具结果出现失败测试信号时自动触发 heal(2026-09-12 立,
             fix-8 评测闭环),用于对比 loop_v2 与自愈开启后的通过率差异;
             结果 JSON 附 ``self_heal_runs`` 触发计数。
- ``golden``:跳过 agent 循环,直接拷贝 fixtures_golden 下的参考答案评分。
             参考答案覆盖全部任务的检查(含 pytest 全绿),因此通过率必须为
             100%。用于校验 bench 评分链路自身(checker/fixture/任务定义)无回归,
             也是 CI ``--min-pass-rate`` 门禁的 golden 基线。

使用:
    python -m bench.run_bench --executor stub --limit 2 --report out.md
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

try:  # 常规入口 `python -m bench.run_bench`(README 口径)
    from bench.metrics import render_markdown as render_metrics_markdown
    from bench.metrics import summarize as summarize_metrics
except ImportError:  # 兜底:直接 `python bench/run_bench.py` 时 sys.path[0] 是 bench/
    from metrics import render_markdown as render_metrics_markdown
    from metrics import summarize as summarize_metrics

BENCH_ROOT = Path(__file__).resolve().parent
FIXTURES_ROOT = BENCH_ROOT / "fixtures"
GOLDEN_FIXTURES_ROOT = BENCH_ROOT / "fixtures_golden"
TASKS_FILE = BENCH_ROOT / "tasks_v1.json"

# bench 的上一级即 ai-service 根目录(Settings 与 .env 所在处)
AI_SERVICE_ROOT = BENCH_ROOT.parent

# 2026-09-12 修复:bench 以 ``python -m bench.run_bench`` 直接运行,不经过 app.main
# 启动流程。而 Settings(model_config 的 env_file=".env")与
# config._sync_env_file_to_os() 里的 dotenv_values(".env") 都是「相对 cwd」解析,
# 一旦 cwd 不是 ai-service(CI/测试会切到临时目录),整份 .env 读不到 ——
# REDIS_URL / LLM key 全部缺失,Redis、事件总线、长期记忆静默降级为内存模式。
# 这里在 argparse 之前按**绝对路径**加载 .env(override=False,不覆盖已注入的
# 系统环境变量,与 main.py 的 setdefault 策略一致);无 .env 时为 no-op,
# 不改变 CI(--executor stub/golden)既有行为。
#
# 2026-09-20 隔离修复:tests/test_bench.py::test_bench_smoke_self_healing 通过
# 「子进程 env 清空全部 vendor key + LLM_PROVIDERS、cwd 换临时目录」表达无网
# 隔离意图,期望 gateway 落 stub 降级、不真实调网;此前的无条件绝对路径
# load_dotenv 会把 .env 里的 vendor key 回填进已清空的 os.environ,击穿该隔离
# (self-healing smoke 实打真实 API,单测 82.51s + 网络费用)。改为条件加载:
# - 标准调用(cwd=ai-service)或环境中本就有 vendor key → 全量加载,与
#   2026-09-12 版行为一致(loop_v2 真实模式不受影响);
# - 调用方显式清场(os.environ 无任何 vendor 形态 key 且无 LLM_PROVIDERS)
#   且 cwd 不在 ai-service(如 smoke 子进程、CI 临时目录)→ 只回填基础设施
#   变量(REDIS_URL 等,保住 2026-09-12 修复收益),vendor key 与
#   LLM_PROVIDERS 一律不进 os.environ,尊重调用方的无网隔离。
# vendor 形态判定用**超集**后缀模式:app.core.llm_gateway.VENDOR_ENV_KEYS 的
# 全部成员命中(_KEY 覆盖 _API_KEY/_ACCESS_KEY/_SECRET_KEY,另有 _TOKEN、
# _API_BASE(ollama/kilo/pollinations/ovh keyless)、_KEY_ID(AWS_ACCESS_KEY_ID))。
# 无关变量被多隔离无副作用(bench 不消费它们);方向上宁可多隔离、不可漏一个。
# 按约定不在 bench 内复制维护 VENDOR_ENV_KEYS 列表(llm_gateway.py 2026-08-31 注)。
_VENDOR_KEY_SUFFIX_RE = re.compile(r".*(_API_KEY|_KEY|_TOKEN|_API_BASE|_KEY_ID)$")

try:
    from dotenv import dotenv_values as _dotenv_values
    from dotenv import load_dotenv as _load_dotenv

    _env_file_vals: dict[str, str] = {
        k: v
        for k, v in (_dotenv_values(AI_SERVICE_ROOT / ".env") or {}).items()
        if v is not None
    }

    _os_env_is_cleared = (
        "LLM_PROVIDERS" not in os.environ
        and not any(_VENDOR_KEY_SUFFIX_RE.match(k) for k in os.environ)
    )
    _cwd_is_ai_service = Path.cwd().resolve() == AI_SERVICE_ROOT

    if _os_env_is_cleared and not _cwd_is_ai_service:
        # 显式无网隔离:仅回填基础设施配置(setdefault 语义,不覆盖已有值)
        for _k, _v in _env_file_vals.items():
            if (
                _k != "LLM_PROVIDERS"
                and not _VENDOR_KEY_SUFFIX_RE.match(_k)
                and _k not in os.environ
            ):
                os.environ[_k] = _v
    else:
        # 标准 CLI 或未清场:全量加载(override=False,不覆盖已注入的系统变量)
        _load_dotenv(AI_SERVICE_ROOT / ".env")
except Exception:  # noqa: BLE001 - 缺 dotenv 依赖时静默跳过
    pass

try:
    from app.core.config import (
        settings,  # noqa: F401  导入即触发 Settings() 与 _sync_env_file_to_os()
    )
except Exception:  # noqa: BLE001 - CI 无 .env 或缺失必填项时静默降级
    pass

# stub 模式下允许 agent 探查工作目录所用的工具名
_PROBE_TOOL = "list_files"

# 默认工具白名单(任务 allowed_tools 是其子集,构造时按名过滤)
_DEFAULT_TOOLS = [
    "read_file",
    "list_files",
    "write_file",
    "file_edit",
    "run_command",
    "search_codebase",
]


# ---------------------------------------------------------------------------
# 任务加载
# ---------------------------------------------------------------------------

def resolve_tasks_path(raw: str | None) -> Path:
    """把 ``--tasks-file`` 解析成绝对路径(相对 bench/ 目录);缺省 = TASKS_FILE。

    两个入口(run_bench 与 run_golden_e2e)共用这一份:"相对谁解析、缺省是哪份"
    各写一遍必然漂开,而漂开的表现是同一道题集在两条链上取到不同文件。
    指不到实体文件时直接点名抛错 —— 静默退回缺省集会让调用方以为跑的是新题集。
    """
    if not raw:
        return TASKS_FILE
    p = Path(raw)
    path = p if p.is_absolute() else BENCH_ROOT / p
    if not path.is_file():
        raise FileNotFoundError(f"--tasks-file 指向的文件不存在: {path}")
    return path


def _load_tasks(path: Path = TASKS_FILE) -> list[dict[str, Any]]:
    """加载任务定义 JSON,兼容顶层 list 或 ``{"tasks": [...]}`` 两种形态。"""
    with path.open(encoding="utf-8") as f:
        data = json.load(f)
    if isinstance(data, dict) and "tasks" in data:
        return list(data["tasks"])
    return list(data)


# ---------------------------------------------------------------------------
# 检查器
# ---------------------------------------------------------------------------

def _read_text(workdir: Path, params: dict[str, Any]) -> tuple[bool, str, str]:
    """读取工作目录下目标文件,返回 (exists, text, error)。"""
    target = workdir / params["path"]
    if not target.exists():
        return False, "", f"文件不存在: {params['path']}"
    try:
        text = target.read_text(encoding=params.get("encoding", "utf-8"))
    except Exception as e:  # noqa: BLE001 - 读取失败也应作为检查失败上报
        return False, "", f"读取失败: {e}"
    return True, text, ""


def _check_file_contains(workdir: Path, params: dict[str, Any]) -> tuple[bool, str]:
    ok, text, err = _read_text(workdir, params)
    if not ok:
        return False, err
    needle = params["substring"]
    found = needle in text
    return found, ("包含" if found else "不包含") + f"子串: {needle!r}"


def _check_file_not_contains(workdir: Path, params: dict[str, Any]) -> tuple[bool, str]:
    ok, text, err = _read_text(workdir, params)
    if not ok:
        return False, err
    needle = params["substring"]
    absent = needle not in text
    return absent, ("不包含" if absent else "仍包含") + f"子串: {needle!r}"


def _check_pytest_file_exists(workdir: Path, params: dict[str, Any]) -> tuple[bool, str]:
    target = workdir / params["path"]
    ok = target.exists()
    return ok, ("存在" if ok else "不存在") + f": {params['path']}"


def _check_pytest_pass(workdir: Path, params: dict[str, Any]) -> tuple[bool, str]:
    """在工作目录副本上运行 pytest,要求全部用例通过(exit code == 0)。"""
    path = params.get("path", ".")
    node = params.get("test")
    # 节点选择器必须与 path 合成单个参数(f"{path}::{node}")。若分开传两个 arg,
    # pytest 会把 "::node" 当作独立收集目标,报
    # "directory argument cannot contain :: selection parts" → exit 4 no tests ran,
    # 导致 agent 已修复也永远判 FAIL。
    target = f"{path}::{node}" if node else path
    cmd = [
        sys.executable,
        "-m",
        "pytest",
        target,
        "-q",
        "--no-header",
        "-p",
        "no:cacheprovider",
        "--tb=short",
    ]
    try:
        proc = subprocess.run(
            cmd,
            cwd=str(workdir),
            capture_output=True,
            text=True,
            timeout=180,
        )
    except subprocess.TimeoutExpired:
        return False, "pytest 执行超时(>180s)"
    except FileNotFoundError:
        return False, "未找到 pytest 可执行环境"
    ok = proc.returncode == 0
    tail = (proc.stdout or proc.stderr).strip().splitlines()[-1:] or [""]
    return ok, f"exit={proc.returncode} ({tail[0].strip()})"


_CHECKERS = {
    "file_contains": _check_file_contains,
    "file_not_contains": _check_file_not_contains,
    "pytest_file_exists": _check_pytest_file_exists,
    "pytest_pass": _check_pytest_pass,
}


def score_task(task: dict[str, Any], workdir: Path) -> tuple[list[dict[str, Any]], int, int]:
    """对单任务逐条运行检查器,返回 (逐条结果, 通过数, 总数)。"""
    results: list[dict[str, Any]] = []
    for chk in task.get("checks", []):
        ctype = chk.get("type")
        fn = _CHECKERS.get(ctype)
        if fn is None:
            results.append({
                "type": ctype,
                "pass": False,
                "detail": f"未知检查器类型: {ctype}",
            })
            continue
        try:
            ok, detail = fn(workdir, chk.get("params", {}))
        except Exception as e:  # noqa: BLE001 - 单条检查异常不应中断整体评分
            ok, detail = False, f"检查异常: {e}"
        results.append({"type": ctype, "pass": bool(ok), "detail": detail})
    passed = sum(1 for r in results if r["pass"])
    total = len(results)
    return results, passed, total


# ---------------------------------------------------------------------------
# 执行器构造
# ---------------------------------------------------------------------------

def _convert_tool_calls(tc_list: Any) -> Any:
    """OpenAI 格式 tool_calls → AgentLoopV2 格式(与 routers/agents.py 同构)。"""
    if not tc_list:
        return None
    out: list[dict[str, Any]] = []
    for tc in tc_list:
        if not isinstance(tc, dict):
            continue
        fn = tc.get("function") or {}
        args_raw = fn.get("arguments") or "{}"
        if isinstance(args_raw, str):
            try:
                args = json.loads(args_raw)
            except (ValueError, TypeError):
                args = {}
        else:
            args = args_raw
        out.append({"id": tc.get("id", ""), "name": fn.get("name", ""), "args": args})
    return out or None


def _build_stub_llm() -> Any:
    """确定性 stub LLM:首次调用探查目录,之后直接结束(不实际修改代码)。"""

    async def _llm(
        messages: list[dict[str, Any]],
        tools: Any = None,
        tool_choice: Any = None,
        executed_tool_calls_metadata: Any = None,
    ) -> dict[str, Any]:
        del tool_choice  # stub 不消费强制档,只为接住 loop_v2 的首轮 tool_choice 关键字
        del executed_tool_calls_metadata  # 账本回灌,stub 不消费
        tool_names = [t.get("function", {}).get("name") for t in (tools or [])]
        has_tool_msg = any(m.get("role") == "tool" for m in messages)
        if not has_tool_msg and _PROBE_TOOL in tool_names:
            return {
                "content": "先探查工作目录结构。",
                "tool_calls": [
                    {"id": "stub_call_1", "name": _PROBE_TOOL, "args": {"path": "."}}
                ],
            }
        return {
            "content": "stub 模式:不实际修改代码,任务结束。",
            "tool_calls": None,
        }

    return _llm


def _build_loop_v2_llm(
    model: str | None = None,
    seen_models: set[str] | None = None,
    temperature: float | None = None,
) -> Any:
    """真实 LLM 网关路径(无 key 时网关降级 stub 响应)。

    model 为空走网关自动路由(默认链),显式给则锁到该通道——评测要可回归,
    不能每次被默认链里的慢通道(实测免费 pollinations 单题 5 分钟)拖死。

    seen_models:每次调用把网关回传的**实际使用模型**收进来。网关在限流/故障时
    会降级到别的通道(实测 agnes 429 → pollinations 纯文本),不记实际模型就会
    把「跑到别的模型上」的分数算到名义模型头上。
    """
    from app.core.llm_gateway import llm_gateway

    async def _llm(
        messages: list[dict[str, Any]],
        tools: Any = None,
        tool_choice: Any = None,
        executed_tool_calls_metadata: Any = None,
    ) -> dict[str, Any]:
        # 2026-12-06:显式收循环侧会传的可选键,但**不得**暴露 **kwargs ——
        # loop_v2 用 VAR_KEYWORD 探测"LLM 是否支持 _finish_reason_sink",
        # 宽签名会让它以为支持、把 sink 传进来,评测侧却丢掉 sink ⇒ 续写
        # 判据恒空。`executed_tool_calls_metadata` 是账本回灌,评测不消费,
        # 收下即忽略(未知键一律不接,宁可少透一个键)。
        # 必须把 AgentLoopV2 的 OpenAI 格式 tools(function calling schema)透传给
        # llm_gateway.complete(kwargs → litellm)。此前丢弃 tools 导致模型看不到
        # 任何工具 → 永不发 tool_calls → agent 首轮纯文本即 completed(1 iter,0 改动),
        # 所有任务恒判 FAIL。tools 为 list[dict] 时直接透传,litellm 原生接受该格式。
        #
        # tool_choice(2026-12-04):loop_v2 新增首轮强制调用(tool_choice=required 或
        # 锁到 run_tool_plan),本层包装曾是窄签名,收到该关键字直接 TypeError,
        # 真实模型档每轮崩在入口、任务恒 0 通过 —— 评测尺子自身坏了。显式收下并
        # 原样透传,同时保持"不接受 on_chunk/_finish_reason_sink"的签名探测语义不变。
        kwargs: dict[str, Any] = {}
        if tools:
            kwargs["tools"] = tools
        if tool_choice is not None:
            kwargs["tool_choice"] = tool_choice
        # 采样温度是**评测可信度旋钮**,不是能力参数:同一题同模型两次给出
        # PASS/FAIL 两种结论时,读数就没法归因。显式给 0.2 之类的小值可显著
        # 降抖;不给则保持上游默认,贴近真实使用。默认必须是 None。
        if temperature is not None:
            kwargs["temperature"] = temperature
        result = await llm_gateway.complete(messages, model=model, **kwargs)
        used = str(result.get("model") or "").strip()
        if used and seen_models is not None:
            seen_models.add(used)
        return {
            "content": result.get("content", ""),
            "tool_calls": _convert_tool_calls(result.get("tool_calls")),
        }

    return _llm


def _bench_env_note(workdir: Path, tool_names: list[str]) -> str:
    """评测环境事实(注入任务文本前):平台 / 工作目录 / 本次真实可用工具。

    为什么必须给(2026-12-05 实测):模型不知道 cwd,会按桥进程的启动目录
    (`C:\\IHUI-AI\\.runtime\\qoder-bridge-cwd`)去找文件;在 Windows 上又会用
    GNU `find` 语法(实际是 find.exe,报"参数格式不正确");还会去调 Claude Code
    的 Glob/Grep —— 而本任务的白名单里没有对应工具,调用被静默丢弃,模型在
    迭代里反复重试同一件事。这三条都不是模型笨,是环境事实没告诉它。

    只写客观事实(路径/平台/工具名),不写任何任务答案 —— 与 checks 无关。
    """
    tools = ", ".join(tool_names) if tool_names else "(无)"
    platform_hint = (
        "Windows:没有 GNU find/grep,`find` 是 find.exe;列目录用 list_files,"
        "找文件用 search_codebase(若可用)或 run_command 的 `dir /s /b`"
        if os.name == "nt"
        else "POSIX:可用 find/grep"
    )
    return (
        f"[环境事实] 工作目录: {workdir}(本次任务的唯一根目录,相对路径都相对它);"
        f"平台: {platform_hint}。\n"
        f"[环境事实] 本次实际可调用的工具只有: {tools}。"
        "调用清单外的工具名不会被执行(会拿到 not found),不要重复尝试。\n"
        f"[环境事实] Python 解释器: {sys.executable}"
        "(裸 `python` 未必是它;跑测试用 "
        f"`\"{sys.executable}\" -m pytest -q`)。\n"
        "[环境事实] run_command 不接受 shell 串联:`;` `&&` `|` `python -c \"...;...\"` "
        "都会被拦。要批量读文件就一次发多个 read_file 调用(可并行),不要拼命令。"
    )


def _build_tools(allowed_tools: list[str], workdir: Path) -> list[Any]:
    """按 allowed_tools 白名单把 MCP 工具包装为 AgentLoopV2 的 ToolDefinition。"""
    from app.services.agent_loop_v2 import ToolDefinition
    from app.services.mcp_server import mcp_server

    allowed = set(allowed_tools) if allowed_tools else set(_DEFAULT_TOOLS)
    tools: list[Any] = []
    # 仅保留 MCP 中真实存在的工具,避免不存在的工具名导致构造失败
    known = {mt.name: mt for mt in mcp_server.list_tools()}
    for name in allowed:
        handler = known.get(name)
        if handler is None:
            continue

        async def _exec(args: dict[str, Any], _name: str = name, _wd: Path = workdir) -> Any:
            call_args = dict(args or {})
            # run_command 默认落在工作目录副本内,避免误操作系统文件
            if _name == "run_command":
                call_args.setdefault("cwd", str(_wd))
            return await mcp_server.call_tool(_name, call_args, user_role=1)

        tools.append(
            ToolDefinition(
                name=name,
                description=handler.description,
                parameters=handler.input_schema,
                executor=_exec,
            )
        )
    return tools


def _score_golden_task(task: dict[str, Any], base_workdir: Path) -> dict[str, Any]:
    """golden 执行器单任务:拷贝 fixtures_golden 参考答案 → 直接评分。

    纯同步 + 线程安全(独立 workdir、只读全局、不触碰 os.environ),
    供 _run_all_golden_parallel 在线程池中并发调用;
    _run_task 的 golden 分支也委托到这里,保持单一实现。
    """
    workdir = base_workdir / f"task_{task['id']}"
    if workdir.exists():
        shutil.rmtree(workdir)
    fixture = GOLDEN_FIXTURES_ROOT / task["fixture"]
    shutil.copytree(fixture, workdir)

    # 参考答案应让全部检查通过,无需(也不应)跑 agent 循环
    checks, passed, total = score_task(task, workdir)
    task_pass = total > 0 and passed == total
    return {
        "id": task["id"],
        "title": task.get("title", ""),
        "category": task.get("category", ""),
        "fixture": task.get("fixture", ""),
        "iterations": 0,
        "duration_ms": 0.0,
        "tokens_used": 0,
        "tool_calls": 0,
        "tool_errors": 0,
        "stop_reason": "golden",
        "self_heal_runs": 0,
        "checks": checks,
        "checks_passed": passed,
        "checks_total": total,
        "pass": task_pass,
        "workdir": str(workdir),
    }


async def _run_task(
    task: dict[str, Any],
    executor: str,
    base_workdir: Path,
    *,
    compaction_enabled: bool | None = None,
    compaction_context_limit: int | None = None,
    model: str | None = None,
    retry_hint: str | None = None,
    temperature: float | None = None,
) -> dict[str, Any]:
    """拷贝 fixture → 临时目录 → 构造 AgentLoopV2 执行 → 评分。

    golden 执行器跳过 agent 循环,委托 _score_golden_task 直接评分。
    compaction_enabled/context_limit:1-3 对比模式(--compare-compaction)显式
    控制压缩开关与窗口;默认 None 走 AgentLoopV2 既有 env/灰度决策路径。
    """
    from app.core.token_baseline import CHAIN_MAIN
    from app.services.agent_loop_v2 import AgentLoopV2

    if executor == "golden":
        return _score_golden_task(task, base_workdir)

    workdir = base_workdir / f"task_{task['id']}"
    if workdir.exists():
        shutil.rmtree(workdir)
    fixture = FIXTURES_ROOT / task["fixture"]
    shutil.copytree(fixture, workdir)

    # 工具路径校验依赖 MCP_WORKSPACE_ROOTS;指向本次副本,避免越权访问仓库真实代码
    prev_roots = os.environ.get("MCP_WORKSPACE_ROOTS")
    os.environ["MCP_WORKSPACE_ROOTS"] = str(workdir)
    # self-healing 执行器:强制开启自愈门控(评测即对比「开自愈」的通过率)
    self_healing = executor == "self-healing"
    prev_enabled = os.environ.get("AGENT_SELF_HEALING_ENABLED")
    if self_healing:
        os.environ["AGENT_SELF_HEALING_ENABLED"] = "true"
    heal_runs = 0
    seen_models: set[str] = set()
    try:
        llm = (
            _build_stub_llm()
            if executor == "stub"
            else _build_loop_v2_llm(model, seen_models, temperature)
        )
        tools = _build_tools(task.get("allowed_tools", []), workdir)
        loop = AgentLoopV2(
            llm_complete_fn=llm,
            tools=tools,
            # 2026-12-04:评测执行体等同 admin。默认 0 会让角色矩阵在工具执行前
            # 拦掉 write_file/file_edit/run_command(实测模型改对了也写不进文件,
            # 5 题全 FAIL 且 workdir 与 fixture 逐字节相同)。
            user_role=1,
            max_iterations=int(task.get("max_iterations", 8)),
            enable_checkpoint=False,
            enable_memory=False,
            approval_enabled=False,
            compaction_enabled=compaction_enabled,
            compaction_context_limit=compaction_context_limit,
            # G-941 写账侧:评测跑的是主执行链,链别显式标注(缺省已收成"未判定")。
            chain=CHAIN_MAIN,
        )
        start = time.time()
        # 跨尝试经验(第八轮):只拼在用户消息尾部,不进 system、不动任务本体 ——
        # 两次采样的任务文本前缀保持一致,方能逐条对比"提示前后"的差别。
        instructions = _bench_env_note(workdir, [t.name for t in tools]) + "\n\n" + task["instructions"]
        if retry_hint:
            instructions = f"{instructions}\n\n{retry_hint}"
        result = await loop.run([{"role": "user", "content": instructions}])
        duration_ms = (time.time() - start) * 1000
        iterations = len(result.iterations)
        stop_reason = result.stop_reason
        heal_runs = int(getattr(loop, "_self_heal_runs", 0) or 0)
        # 指标面（P1）：token 自报值 + 工具调用/工具错误计数，供 bench/metrics.py 聚合。
        tokens_used = int(getattr(result, "total_tokens_used", 0) or 0)
        tool_calls = sum(len(it.tool_calls) for it in result.iterations)
        tool_errors = sum(
            1 for it in result.iterations for tr in it.tool_results if tr.error
        )
        # 经验回灌的原料:错误原文。只留前 3 条、每条截 180 字 ——
        # 再多就把下一轮的用户消息变成错误日志,模型会围着旧错误打转。
        tool_error_samples = [
            {"name": tr.name, "error": str(tr.error or "")[:180]}
            for it in result.iterations
            for tr in it.tool_results
            if tr.error
        ][:3]
        # IHUI_BENCH_DEBUG=1 时输出每轮 tool_calls / tool_results 全量 trace,
        # 用于定位「agent 迭代了却不改文件」等行为问题(如工具未调、参数错、路径越权)。
        if os.environ.get("IHUI_BENCH_DEBUG"):
            trace: list[dict[str, Any]] = []
            for it in result.iterations:
                trace.append({
                    "iteration": it.iteration,
                    "reasoning": (it.reasoning or "")[:500],
                    "tool_calls": [
                        {"name": tc.name, "args": tc.args} for tc in it.tool_calls
                    ],
                    "tool_results": [
                        {
                            "name": tr.name,
                            "ok": not tr.error,
                            "error": tr.error,
                            "error_type": tr.error_type,
                            "retry_count": tr.retry_count,
                            "result_preview": (
                                str(tr.result)[:400] if tr.result is not None else None
                            ),
                        }
                        for tr in it.tool_results
                    ],
                })
            print(
                "BENCH_TRACE " + json.dumps({
                    "task": task["id"], "stop_reason": stop_reason,
                    "success": result.success,
                    "final_response": (result.final_response or "")[:500],
                    "iterations": trace,
                }, ensure_ascii=False),
                flush=True,
            )
    finally:
        if prev_roots is None:
            os.environ.pop("MCP_WORKSPACE_ROOTS", None)
        else:
            os.environ["MCP_WORKSPACE_ROOTS"] = prev_roots
        if self_healing:
            if prev_enabled is None:
                os.environ.pop("AGENT_SELF_HEALING_ENABLED", None)
            else:
                os.environ["AGENT_SELF_HEALING_ENABLED"] = prev_enabled

    checks, passed, total = score_task(task, workdir)
    task_pass = total > 0 and passed == total
    return {
        "id": task["id"],
        "title": task.get("title", ""),
        "category": task.get("category", ""),
        "fixture": task.get("fixture", ""),
        "iterations": iterations,
        "duration_ms": round(duration_ms, 1),
        "tokens_used": tokens_used,
        "tool_calls": tool_calls,
        "tool_errors": tool_errors,
        "tool_error_samples": tool_error_samples,
        "stop_reason": stop_reason,
        "self_heal_runs": heal_runs,
        "checks": checks,
        "checks_passed": passed,
        "checks_total": total,
        "pass": task_pass,
        "workdir": str(workdir),
        # 实际被网关用过的模型(可能因限流/故障降级);空集 = 未回传。
        "models_seen": sorted(seen_models),
    }


def _run_all_golden_parallel(
    tasks: list[dict[str, Any]],
    base_workdir: Path,
) -> list[dict[str, Any]]:
    """golden 执行器并发执行:任务级线程池(2026-09-20 性能根治)。

    根因:41 任务串行 × 30 次 pytest_pass 检查各自冷启动一个 pytest 子进程
    (timeout=180s),全量 golden 实测 104.91s。golden 路径任务间零共享状态
    (独立 workdir、不触碰 os.environ、subprocess.run 线程安全),可安全并发。
    结果顺序(按任务原始顺序)与逐任务进度打印契约与串行版完全一致;
    单任务异常兜底沿用 error record 结构。非 golden 执行器不走此路径
    (agent 循环共享 os.environ 等进程级状态,必须串行)。
    """
    max_workers = max(1, min(len(tasks), os.cpu_count() or 4))
    results: list[dict[str, Any] | None] = [None] * len(tasks)
    done_count = 0

    with ThreadPoolExecutor(max_workers=max_workers) as pool:
        future_index: dict[Any, int] = {}
        for i, task in enumerate(tasks):
            fut = pool.submit(_score_golden_task, task, base_workdir)
            future_index[fut] = i

        for fut in as_completed(future_index):
            task = tasks[future_index[fut]]
            try:
                rec = fut.result()
            except Exception as e:  # noqa: BLE001 - 单任务异常不应中断整轮 bench
                rec = {
                    "id": task.get("id"),
                    "title": task.get("title", ""),
                    "category": task.get("category", ""),
                    "fixture": task.get("fixture", ""),
                    "iterations": 0,
                    "duration_ms": 0.0,
                    "tokens_used": 0,
                    "tool_calls": 0,
                    "tool_errors": 0,
                    "stop_reason": "error",
                    "self_heal_runs": 0,
                    "checks": [],
                    "checks_passed": 0,
                    "checks_total": 0,
                    "pass": False,
                    "workdir": "",
                    "error": str(e),
                }
            results[future_index[fut]] = rec
            done_count += 1
            status = "PASS" if rec["pass"] else "FAIL"
            print(
                f"({done_count}/{len(tasks)}) [{rec['id']}] {rec['title']} -> {status} "
                f"({rec['checks_passed']}/{rec['checks_total']} checks, "
                f"{rec['iterations']} iters, {rec['duration_ms']}ms)",
                flush=True,
            )

    # as_completed 乱序完成,按任务原始顺序重组,保证报告/JSON 结果顺序稳定
    return [rec for rec in results if rec is not None]


async def _run_all(
    tasks: list[dict[str, Any]],
    executor: str,
    base_workdir: Path,
    *,
    compaction_enabled: bool | None = None,
    compaction_context_limit: int | None = None,
    model: str | None = None,
    samples: int = 1,
    temperature: float | None = None,
) -> list[dict[str, Any]]:
    """执行所有(已过滤)任务,逐条打印进度并收集结果。

    golden 执行器分流到线程池并发版(golden 任务间零共享状态,可安全并发);
    其余执行器维持串行——agent 循环路径共享 os.environ 等进程级状态。
    """
    if executor == "golden":
        return _run_all_golden_parallel(tasks, base_workdir)

    from app.services.sample_best_of import build_retry_hint, pick_best, summarize_samples

    samples = max(1, int(samples or 1))
    results: list[dict[str, Any]] = []
    for task in tasks:
        attempts: list[dict[str, Any]] = []
        for _ in range(samples):
            try:
                rec = await _run_task(
                    task,
                    executor,
                    base_workdir,
                    compaction_enabled=compaction_enabled,
                    compaction_context_limit=compaction_context_limit,
                    model=model,
                    # 第二次起带上上一轮真实回执里提炼的失败信息(不是答案),
                    # 让"多采一次"变成"换个路径再试"而不是"原样重掷骰子"。
                    retry_hint=build_retry_hint(attempts[-1]) if attempts else None,
                    temperature=temperature,
                )
            except Exception as e:  # noqa: BLE001 - 单任务异常不应中断整轮 bench
                rec = {
                    "id": task.get("id"),
                    "title": task.get("title", ""),
                    "category": task.get("category", ""),
                    "fixture": task.get("fixture", ""),
                    "iterations": 0,
                    "duration_ms": 0.0,
                    "tokens_used": 0,
                    "tool_calls": 0,
                    "tool_errors": 0,
                    "stop_reason": "error",
                    "self_heal_runs": 0,
                    "checks": [],
                    "checks_passed": 0,
                    "checks_total": 0,
                    "pass": False,
                    "workdir": "",
                    "error": str(e),
                }
            attempts.append(rec)
            # 有通过即停:再采一次只是在花预算买一个已知结论。
            if rec["pass"]:
                break
        rec = pick_best(attempts) or attempts[-1]
        summary = summarize_samples(attempts)
        rec["samples_attempted"] = summary["attempted"]
        rec["sample_passes"] = summary["passes"]
        # 耗时口径:表格里的 duration_ms 是"择优那一跑",采样总成本必须另记,
        # 否则两次采样会被读成一次就过(成本被藏起来比数字不准更危险)。
        rec["sample_total_ms"] = round(
            sum(float(a.get("duration_ms") or 0.0) for a in attempts), 1
        )
        results.append(rec)
        status = "PASS" if rec["pass"] else "FAIL"
        sample_note = (
            f", 采样 {summary['passes']}/{summary['attempted']}"
            if summary["attempted"] > 1
            else ""
        )
        print(
            f"[{rec['id']}] {rec['title']} -> {status} "
            f"({rec['checks_passed']}/{rec['checks_total']} checks, "
            f"{rec['iterations']} iters, {rec['duration_ms']}ms{sample_note})",
            flush=True,
        )
    return results


# ---------------------------------------------------------------------------
# 1-3 压缩质量对比(--compare-compaction:开启 vs 关闭压缩的任务成功率 A/B)
# ---------------------------------------------------------------------------

async def _run_comparison(
    tasks: list[dict[str, Any]],
    executor: str,
    base_workdir: Path,
    on_context_limit: int,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], dict[str, Any]]:
    """同一任务集跑两轮:压缩 off vs 压缩 on,产出成功率对比报告(H7 可量化)。

    - off 轮:compaction_enabled=False(显式关闭,不受 env/灰度影响);
    - on 轮:compaction_enabled=True + on_context_limit(压低窗口确保压缩真实触发)。
    对比结论用 app.services.compaction_metrics.build_comparison_report 生成,
    H7 门禁:成功率下降 ≤ 2%(within_threshold)。
    """
    from app.services.compaction_metrics import build_comparison_report

    print("=== 压缩对比 leg 1/2: 关闭压缩(off) ===", flush=True)
    off_results = await _run_all(tasks, executor, base_workdir, compaction_enabled=False)
    print(
        f"=== 压缩对比 leg 2/2: 开启压缩(on, context_limit={on_context_limit}) ===",
        flush=True,
    )
    on_results = await _run_all(
        tasks,
        executor,
        base_workdir,
        compaction_enabled=True,
        compaction_context_limit=on_context_limit,
    )
    comparison = build_comparison_report(off_results, on_results)
    return off_results, on_results, comparison


# ---------------------------------------------------------------------------
# 报告
# ---------------------------------------------------------------------------

def _write_reports(
    results: list[dict[str, Any]],
    report_path: Path,
    comparison: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """写出 markdown 报告 + JSON 汇总,返回汇总字典。

    comparison(--compare-compaction 模式):压缩 off/on 成功率对比结论,
    一并写入 markdown 与 JSON(H7「成功率下降 ≤2% 可量化」的落地报告)。
    """
    total = len(results)
    passed = sum(1 for r in results if r.get("pass"))
    pass_rate = (passed / total) if total else 0.0
    metrics = summarize_metrics(results)
    summary: dict[str, Any] = {
        "total": total,
        "passed": passed,
        "pass_rate": round(pass_rate, 4),
        "metrics": metrics,
        "tasks": results,
    }
    if comparison is not None:
        summary["compaction_comparison"] = comparison
    json_path = report_path.with_suffix(".json")
    json_path.write_text(
        json.dumps(summary, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    lines: list[str] = []
    lines.append("# IHUI-Bench v0 报告")
    lines.append("")
    lines.append(f"- 任务总数: {total}")
    lines.append(f"- 通过: {passed}")
    lines.append(f"- 通过率: {pass_rate:.1%}")
    total_attempts = sum(int(r.get("samples_attempted", 1) or 1) for r in results)
    if total_attempts > total:
        # 采样口径:同样六题,实际跑了多少次;不看这一行会把"两次采样"读成"一次就过"。
        total_ms = sum(float(r.get("sample_total_ms") or r.get("duration_ms") or 0.0) for r in results)
        lines.append(
            f"- 采样: 共 {total_attempts} 次(平均 {total_attempts / max(total, 1):.2f} 次/题)"
            f",累计 {total_ms / 1000:.0f} 秒"
        )
    lines.append("")
    if comparison is not None:
        lines.append("## 压缩质量对比(1-3,H7)")
        lines.append("")
        lines.append(
            f"- 关闭压缩(off): {comparison['off']['passed']}/{comparison['off']['total']} "
            f"通过,成功率 {comparison['off']['pass_rate']:.1%}"
        )
        lines.append(
            f"- 开启压缩(on): {comparison['on']['passed']}/{comparison['on']['total']} "
            f"通过,成功率 {comparison['on']['pass_rate']:.1%}"
        )
        lines.append(
            f"- 成功率下降: {comparison['success_rate_drop']:.1%} "
            f"(阈值 {comparison['max_drop']:.1%},"
            f"{'达标' if comparison['within_threshold'] else '超阈值'})"
        )
        if not comparison["comparison_valid"]:
            lines.append("- ⚠ off/on 任务数不一致,对比无效")
        lines.append("")
    lines.extend(render_metrics_markdown(metrics))
    lines.append("| 任务ID | 类别 | 夹具 | 迭代 | 耗时(ms) | 检查 | 采样 | 结果 |")
    lines.append("|---|---|---|---|---|---|---|---|")
    for r in results:
        checks = f"{r['checks_passed']}/{r['checks_total']}"
        mark = "PASS" if r.get("pass") else "FAIL"
        attempted = int(r.get("samples_attempted", 1) or 1)
        sample_cell = (
            f"{r.get('sample_passes', 1 if r.get('pass') else 0)}/{attempted}"
            if attempted > 1
            else "-"
        )
        lines.append(
            f"| {r['id']} | {r['category']} | {r['fixture']} | "
            f"{r['iterations']} | {r['duration_ms']} | {checks} | "
            f"{sample_cell} | {mark} |"
        )
    lines.append("")
    lines.append("## 逐任务检查明细")
    lines.append("")
    for r in results:
        lines.append(f"### {r['id']} — {r['title']}")
        lines.append("")
        lines.append(f"- 类别: {r['category']} / 夹具: {r['fixture']}")
        lines.append(
            f"- 迭代: {r['iterations']} / 停止原因: {r['stop_reason']} "
            f"/ 耗时: {r['duration_ms']}ms / 自愈触发: {r.get('self_heal_runs', 0)} 次"
        )
        lines.append("")
        for c in r.get("checks", []):
            mark = "OK" if c["pass"] else "X"
            lines.append(f"- [{mark}] `{c['type']}`: {c['detail']}")
        if r.get("error"):
            lines.append(f"- 执行异常: {r['error']}")
        lines.append("")
    report_path.write_text("\n".join(lines), encoding="utf-8")
    return summary


# ---------------------------------------------------------------------------
# CLI 入口
# ---------------------------------------------------------------------------

def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="IHUI-Bench v0 自建 agent 能力基准执行器",
    )
    parser.add_argument("--limit", type=int, default=None, help="只运行前 N 个任务")
    parser.add_argument("--category", type=str, default=None, help="按 category 过滤(fix/test/refactor/multifile)")
    parser.add_argument(
        "--executor",
        choices=["loop_v2", "stub", "golden", "self-healing"],
        default="stub",
        help="执行器: stub=确定性简化 LLM(无需 key); loop_v2=真实 llm_gateway 路径; "
        "self-healing=loop_v2 + 强制开启自愈(失败测试信号自动触发 heal); "
        "golden=参考答案直评(bench 链路自检,应全部通过)",
    )
    parser.add_argument(
        "--model",
        type=str,
        default=os.environ.get("IHUI_BENCH_MODEL") or None,
        help="loop_v2/self-healing 锁定的模型通道(如 agnes/agnes-3.0-flash);"
        "留空走网关自动路由(默认链含慢速免费通道,回归时建议显式锁定)",
    )
    parser.add_argument(
        "--min-pass-rate",
        type=float,
        default=None,
        help="CI 门禁:通过率低于该值(0.0~1.0)时向 stderr 报错并以退出码 1 结束",
    )
    parser.add_argument(
        "--samples",
        type=int,
        default=1,
        help="每题采样次数(默认 1):同一题最多跑 N 次、取最优,有通过即停。"
        "弱模型单次波动大,采两次能把通过率抬上去(判据见 app/services/sample_best_of.py)",
    )
    parser.add_argument(
        "--temperature",
        type=float,
        default=None,
        help="采样温度(默认 None=上游默认,贴近真实使用)。评测复现时可给 0~0.2 降抖:"
        "同一题两次给出相反结论时,读数无法归因",
    )
    parser.add_argument(
        "--compare-compaction",
        action="store_true",
        help="1-3 压缩质量对比:同一任务集跑两轮(压缩 off vs on),"
        "产出成功率差异报告(H7:下降 ≤2%% 可量化);on 轮启用压缩并压低窗口强制触发",
    )
    parser.add_argument(
        "--compaction-context-limit",
        type=int,
        default=300,
        help="--compare-compaction 的 on 轮压缩窗口(tokens,默认 300:压低窗口确保压缩真实触发)",
    )
    parser.add_argument("--tasks-file", type=str, default=None, help="任务集 JSON 路径(相对 bench/ 或绝对;默认 tasks_v1.json;D127 对话黄金集:tasks_convo_golden.json)")
    parser.add_argument("--report", type=str, default="bench_report.md", help="markdown 报告输出路径(JSON 汇总同名 .json)")
    parser.add_argument("--workdir", type=str, default=None, help="临时目录根,默认系统临时目录")
    args = parser.parse_args(argv)

    tasks = _load_tasks(resolve_tasks_path(args.tasks_file))
    if args.category:
        tasks = [t for t in tasks if t.get("category") == args.category]
    if args.limit is not None:
        tasks = tasks[: max(0, args.limit)]

    if not tasks:
        print("没有匹配的任务,退出。", flush=True)
        return 0

    base_workdir = (
        Path(args.workdir) if args.workdir else Path(tempfile.mkdtemp(prefix="ihui_bench_"))
    )
    base_workdir.mkdir(parents=True, exist_ok=True)

    print(
        f"IHUI-Bench v0: executor={args.executor} tasks={len(tasks)} "
        f"workdir={base_workdir}",
        flush=True,
    )

    if args.compare_compaction:
        # 1-3 压缩质量对比模式:off/on 两轮 → 成功率对比报告(H7 门禁)
        off_results, on_results, comparison = asyncio.run(
            _run_comparison(
                tasks, args.executor, base_workdir, args.compaction_context_limit
            )
        )
        summary = _write_reports(on_results, Path(args.report), comparison=comparison)
        print(
            f"完成: [off] {comparison['off']['passed']}/{comparison['off']['total']} "
            f"通过({comparison['off']['pass_rate']:.1%}) / "
            f"[on] {comparison['on']['passed']}/{comparison['on']['total']} "
            f"通过({comparison['on']['pass_rate']:.1%}); "
            f"成功率下降 {comparison['success_rate_drop']:.1%} "
            f"(阈值 {comparison['max_drop']:.1%}, "
            f"{'达标' if comparison['within_threshold'] else '超阈值'}); "
            f"报告: {args.report}",
            flush=True,
        )
        # H7 门禁:压缩开启后成功率下降 > 2%(或对比无效)→ 退出码 1 阻塞回归
        if not comparison["within_threshold"]:
            print(
                f"压缩质量对比未达标: 成功率下降 {comparison['success_rate_drop']:.1%} "
                f"> 阈值 {comparison['max_drop']:.1%}"
                + ("" if comparison["comparison_valid"] else "(且 off/on 任务数不一致)"),
                file=sys.stderr,
                flush=True,
            )
            return 1
        return 0

    results = asyncio.run(
        _run_all(
            tasks,
            args.executor,
            base_workdir,
            model=args.model,
            samples=args.samples,
            temperature=args.temperature,
        )
    )
    summary = _write_reports(results, Path(args.report))
    print(
        f"完成: {summary['passed']}/{summary['total']} 通过, "
        f"通过率 {summary['pass_rate']:.1%}; 报告: {args.report}",
        flush=True,
    )
    # bench 任务失败 ≠ 脚本报错:默认始终返回 0,便于 CI 收集报告。
    # 但显式给出 --min-pass-rate 时作为 CI 门禁:低于门槛必须以 1 退出阻塞回归。
    if args.min_pass_rate is not None and summary["pass_rate"] < args.min_pass_rate:
        print(
            f"通过率低于门槛: {summary['pass_rate']:.1%} < {args.min_pass_rate:.1%}",
            file=sys.stderr,
            flush=True,
        )
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
