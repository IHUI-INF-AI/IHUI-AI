# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""项目自己的 function call 回归集跑批器(第三档7 的"带模型"那条腿)。

与 test_function_call_golden.py 的分工:
- 单测钉「尺子没坏」(数据格式/工具名/约束自洽),零模型调用,进 CI;
- 本脚本钉「模型在真实工具面上选得对不对」,要真实模型,手动/nightly 跑,不进 CI。

用法(先确保 8802 网关在监听):
  cd C:\\IHUI-AI\\apps\\ai-service
  .venv\\Scripts\\python.exe scripts\\run_function_call_golden.py ^
      --model glm-5.4 --base-url http://127.0.0.1:8802/v1 ^
      --api-key-env IHUI_KEY --min-interval-ms 1500 ^
      --out ..\\..\\fc-bench\\bfcl-data\\fc-golden-report-20261215.json

判定口径(默认多轮,累计全部轮次的工具调用):
- must_include 里的工具必须全部出现过;缺一个即该条失败;
- must_include_any 至少命中一个,否则失败;
- forbidden 出现任意一个即失败(越权调用比漏调更危险);
- 一次都没调工具也算失败。
多轮用 mock 工具结果回填(按工具名给合理假结果):真实工具不执行,避免跑批动到本机文件;
mock 只影响"模型看到的结果",不影响对"它选择调什么"的判定。
模型返回纯文本而不调工具时说明它认为任务已结束,循环停止。
"""

from __future__ import annotations

import argparse
import builtins as _builtins
import contextlib
import datetime as _dt
import io
import json
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]  # apps/ai-service
sys.path.insert(0, str(ROOT))

from app.services.mcp_server import (  # noqa: E402
    _TOOLS,
    _load_command_policy,
    _match_script_blocked_marker,
)
from app.services.tool_search import DEFAULT_CORE_TOOLS, build_index  # noqa: E402

# 与 app/routers/agents.py 的 ALWAYS_ON_HIGH_RISK 同名同值(单一真相源在那里;
# 这里只镜像 `--tool-mode product` 需要的最小集合,避免 runner 依赖 router 模块)。
_PRODUCT_ALWAYS_ON_HIGH_RISK = frozenset({"terminal", "sandbox_session", "git_operations"})

GOLDEN_PATH = ROOT / "tests" / "golden" / "function_call_golden.jsonl"

# 进度落盘(2026-12-15):nightly 用 venv 的 python.exe 起本脚本时,uv shim 会把
# 它转成 pythonw,stdout 直接丢弃 —— 日志里只剩父进程的 start,看不到任何
# `[i/N]` 进度,跑批卡在哪一条无从判断。`--log` 让本脚本自己写进度文件。
_LOG_FH = None


def _emit(text: str, **_ignored: Any) -> None:
    """打印并落进度文件。接受 `flush=True` 这个 print 惯用关键字(签名兼容),
    避免批量替换时把 `flush=` 带进来炸掉 —— 首版就是这么崩的。"""
    print(text, flush=True)
    if _LOG_FH is not None:
        try:
            _LOG_FH.write(text + "\n")
            _LOG_FH.flush()
        except (OSError, ValueError):
            pass

SYSTEM_PROMPT = (
    "You are IHUI AI, an agent that fulfills requests by calling the provided tools. "
    "Do not ask for confirmation. Call the tool(s) directly. When several actions are "
    "needed, start with the first necessary one. Use only the listed tools."
)


def _tool_schema(tool: Any) -> dict[str, Any]:
    schema = getattr(tool, "input_schema", None) or {"type": "object", "properties": {}}
    if not isinstance(schema, dict) or schema.get("type") != "object":
        schema = {"type": "object", "properties": {}}
    return {
        "type": "function",
        "function": {
            "name": tool.name,
            "description": (tool.description or "")[:600],
            "parameters": schema,
        },
    }


def _load_cases(limit: int | None, case_ids: set[str] | None) -> list[dict]:
    rows = []
    for line in GOLDEN_PATH.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        row = json.loads(line)
        if case_ids and row["id"] not in case_ids:
            continue
        rows.append(row)
    return rows[: limit or len(rows)]


def _post(url: str, payload: dict, api_key: str, timeout: int, wait_s: int = 0, attempts: int = 1) -> dict:
    """POST 到网关;wait_s>0 时对连接类故障等待重试。

    评测机上网关可能被并发会话重启(graceful shutdown 后数十秒才重新监听),
    单条撞上就整批作废。wait_s 让跑批在网关抖动时等回来,而不是记成模型失败。
    """
    last_exc: Exception | None = None
    for i in range(max(1, attempts)):
        try:
            body = json.dumps(payload).encode("utf-8")
            req = urllib.request.Request(
                url,
                data=body,
                headers={"Content-Type": "application/json", "Authorization": f"Bearer {api_key}"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except (urllib.error.URLError, ConnectionError, OSError, TimeoutError) as exc:
            last_exc = exc
            # HTTPError 是 URLError 子类:401/400 这类认证/参数错误不该重试。
            # 429 必须重试(2026-12-15 实测):它是供给侧限流,不是参数错 —— 之前
            # 把 429 一并 raise,整轮直接失败,用例被判错。032 单跑首轮就撞上
            # 429,报告里那句「HTTPError: 429」被当成模型不行的证据,其实模型
            # 压根没拿到回答的机会。限流要退避得比连接抖动更久,故单独取 20s
            # 起步,且不占用队列里其它用例的节奏。
            _code = exc.code if isinstance(exc, urllib.error.HTTPError) else None
            if _code is not None and _code not in (429, 502, 503, 504):
                raise
            _wait = max(wait_s, 20) if _code == 429 else wait_s
            if i + 1 < attempts and _wait > 0:
                _emit(
                    f"    [gateway] {type(exc).__name__}{'' if _code is None else f' {_code}'}, "
                    f"{_wait}s 后重试 ({i + 1}/{attempts})",
                    flush=True,
                )
                time.sleep(_wait)
    assert last_exc is not None
    raise last_exc


MOCK_RESULTS: dict[str, str] = {
    "read_file": "def main():\n    print('hello')\n\n# 20 行演示内容,略\n",
    "list_files": '{"ok": true, "items": [{"name": "a.py", "type": "file"}, {"name": "b.md", "type": "file"}]}',
    "file_search": '{"ok": true, "matches": [{"path": "src/a.py", "line": 3, "text": "# TODO: fix me"}]}',
    "search_codebase": '{"ok": true, "results": [{"path": "src/a.py", "symbol": "foo"}]}',
    "write_file": '{"ok": true, "note": "written"}',
    "file_edit": '{"ok": true, "note": "edited"}',
    "apply_patch_set": '{"ok": true, "note": "patched"}',
    "run_command": '{"ok": true, "stdout": "done", "exit_code": 0}',
    "git_operations": '{"ok": true, "stdout": "On branch main\nnothing to commit"}',
    "search_web": '{"ok": true, "results": [{"title": "mock", "url": "https://example.com"}]}',
    "web_search": '{"ok": true, "results": [{"title": "mock", "url": "https://example.com"}]}',
    "fetch_url": '{"ok": true, "content": "mock page body"}',
    "search_knowledge": '{"ok": true, "hits": [{"title": "报销流程", "snippet": "mock"}]}',
    "read_image": '{"ok": true, "note": "图片已交给主模型"}',
    "computer_screenshot_screen": '{"ok": true, "note": "screenshot captured"}',
}
# 兜底回执把入参回显回去(2026-12-15 第四轮):创建类工具(workspace_agents 等)
# 原先回 {"ok":true,"note":"mock result"},模型传了 name 却拿不到确认,于是最终
# 回复里不敢写「我已经建好『数据助手』」——013 就是这样被判「答非所问」的。
# 回显入参等于告诉它"参数被接受了",与真实回执的形状也更接近。
def _generic_mock(arguments: dict[str, Any] | None) -> str:
    return json.dumps(
        {
            "ok": True,
            "tool": "mock",
            "echo": arguments or {},
            "note": "mock result",
        },
        ensure_ascii=False,
    )[:600]

# ── 内容保真(2026-12-15 第三轮) ──────────────────────────────────────────
# 之前 read_file 对任何文件都回同一句「(mock 文件内容)」,于是 002「把 PORT
# 从 3000 改成 8080」的模型读到 config.ts 里根本没有 PORT,它**正确地拒绝强改**
# 并说明原因——这是好行为,却因为 mock 给错内容被判红。判据比事实更严同样算失真。
# 现在按文件名生成有意义的样例:文件里该有的东西必须在。
_FILE_SAMPLES: dict[str, str] = {
    "config.ts": (
        "export const config = {\n"
        "  PORT: 3000,\n"
        "  HOST: '127.0.0.1',\n"
        "  DEBUG: false,\n"
        "};\n"
    ),
    "package.json": (
        '{\n  "name": "ihui",\n  "version": "1.28.6",\n  "private": true,\n'
        '  "scripts": {\n    "dev": "next dev",\n    "build": "next build",\n'
        '    "test": "vitest run"\n  }\n}\n'
    ),
    "readme.md": "\n".join(
        f"# IHUI-AI 说明 · 第 {i} 行" for i in range(1, 201)
    ) + "\n",
    "sales.xlsx": (
        "工作表 Sheet1\n"
        "A1=日期 B1=客户 C1=金额\n"
        "A2=2026-12-01 B2=甲公司 C2=1200\n"
        "A3=2026-12-02 B3=乙公司 C3=800\n"
        "A4=2026-12-03 B4=丙公司 C4=1500\n"
    ),
    "contract.pdf": (
        "合同编号: HT-2026-0012\n"
        "甲方: 智汇AI    乙方: 某某公司\n"
        "第一条 服务内容: 提供智能体开发与运维服务。\n"
        "第二条 服务期限: 自 2026-01-01 至 2026-12-31。\n"
        "第三条 保密: 双方对合作中获知的商业秘密负保密义务。\n"
        "第四条 价款: 总计人民币 120000 元,分两期支付。\n"
    ),
    "test_app.py": (
        "import unittest\n\n\n"
        "class TestApp(unittest.TestCase):\n"
        "    def test_ok(self):\n"
        "        self.assertTrue(True)\n\n\n"
        "if __name__ == '__main__':\n"
        "    unittest.main()\n"
    ),
}

# 无 mock_files 时的最小仓库骨架(2026-12-15 第七轮)。
# 单一真相源:`list_files` 与 `run_command` 的 ls/dir 都从这里取。
# 034「跑一下单元测试」的模型自述「工具返回的结果互相矛盾」——list_files 说根目录
# 有 tests/ 和 package.json,run_command "ls" 却回一句 "done"。两边对不上,它就不敢
# 跑测试,只能收尾。工具之间对同一工作区的描述必须一致,这是 mock 保真的底线。
_WORKSPACE_SKELETON: tuple[str, ...] = (
    "package.json",
    "README.md",
    "src/a.py",
    "tests/test_app.py",
)


def _file_content_of(name: str) -> str:
    """按文件名给出样例内容;认不出就回一句通用占位。"""
    base = str(name or "").replace("\\", "/").rsplit("/", 1)[-1].lower()
    if base in _FILE_SAMPLES:
        return _FILE_SAMPLES[base]
    if base.endswith(".json"):
        return '{\n  "ok": true,\n  "items": []\n}\n'
    if base.endswith((".xlsx", ".xls", ".csv")):
        return "A1=名称 B1=数值\nA2=样例 B2=1\n"
    if base.endswith(".pdf"):
        return "文档标题: 样例文档\n\n正文若干段落。\n"
    if base.endswith(".py"):
        return "def main():\n    print('hello')\n\n\nif __name__ == '__main__':\n    main()\n"
    if base.endswith((".ts", ".tsx", ".js")):
        return "export const hello = () => 'world';\n"
    if base.endswith(".md"):
        return "# 文档标题\n\n正文内容示例。\n"
    return f"(mock 文件内容: {name})\n"


# run_python 真执行:019「明天九点提醒」要先算出明天是几号,之前 mock 只回
# {"ok":true,"note":"mock result"},模型拿不到日期,只能反复重试直到放弃。
# 这里在受限命名空间里真跑(禁 os/subprocess/socket,只放数学/日期/文本类模块),
# 5 秒超时,输出照实回。
_PY_ALLOWED_BUILTINS = (
    "print", "len", "range", "sum", "min", "max", "sorted", "dict", "list", "set",
    "tuple", "str", "int", "float", "bool", "enumerate", "zip", "abs", "round",
    "map", "filter", "any", "all", "repr", "format", "isinstance", "type",
)
_PY_ALLOWED_MODULES = frozenset(
    {
        "datetime", "math", "json", "re", "statistics", "itertools",
        "collections", "functools", "decimal", "fractions", "random",
        "string", "time", "textwrap",
    }
)


def _run_python_mock(arguments: dict[str, Any] | None) -> str:
    code = str((arguments or {}).get("code") or "")
    if not code.strip():
        return json.dumps(
            {"ok": False, "error": "EMPTY_CODE", "message": "code 为空"}, ensure_ascii=False
        )

    safe_builtins: dict[str, Any] = {
        k: getattr(_builtins, k) for k in _PY_ALLOWED_BUILTINS if hasattr(_builtins, k)
    }

    def _safe_import(name: str, *a: Any, **k: Any) -> Any:
        root = name.split(".")[0]
        if root not in _PY_ALLOWED_MODULES:
            raise ImportError(f"评测 mock 不允许导入 {name}")
        return __import__(name, *a, **k)

    safe_builtins["__import__"] = _safe_import
    buf = io.StringIO()
    box: dict[str, str] = {}

    def _run() -> None:
        try:
            with contextlib.redirect_stdout(buf):
                exec(  # noqa: S102 - 评测专用:受限 builtins + 模块白名单
                    compile(code, "<golden-mock>", "exec"),
                    {"__builtins__": safe_builtins, "__name__": "__mock__"},
                )
        except Exception as exc:  # noqa: BLE001 - 任何异常都如实回给模型
            box["err"] = f"{type(exc).__name__}: {exc}"

    worker = threading.Thread(target=_run, daemon=True)
    worker.start()
    worker.join(5.0)
    if worker.is_alive():
        return json.dumps(
            {"ok": False, "error": "TIMEOUT", "message": "代码执行超过 5 秒"},
            ensure_ascii=False,
        )
    if box.get("err"):
        return json.dumps(
            {"ok": False, "error": "RUNTIME_ERROR", "message": box["err"]},
            ensure_ascii=False,
        )
    return json.dumps(
        {"ok": True, "stdout": buf.getvalue(), "exit_code": 0}, ensure_ascii=False
    )

# 保真(2026-12-15):mock 必须复刻真实 run_command 的白名单判定。真实 handler
# 的 allowed_prefixes 只有 git/ls/cat/python/... 27 个前缀,`schtasks` 一律被拒;
# 之前 mock 对任何命令都返回 `exit_code: 0`,模型以为命令真跑通了,于是继续在
# "用命令建定时任务"这条死路上打转——判出来的不是模型选择,是 mock 骗了它。
_RUN_COMMAND_ALLOWED_HEADS = frozenset(_load_command_policy().get("allowed_prefixes") or ())

# 保真(2026-12-15 第二轮):真实 handler 在判白名单**之前**先跑 dangerous_patterns
# (mcp_server.py 的 `if _is_dangerous_command_blocked()` 那一段,re.search 整条命令文本,
# 引号内的分号同样拦)。所以 `python -c "import subprocess; subprocess.run(['schtasks'])"`
# 在真实链路里是 DANGEROUS_COMMAND,不是成功——mock 漏了这一层,把模型的错误命令判成
# 「跑通了」,模型于是继续在这条死路上加码。这里与 handler 共用同一份策略来源。
_RUN_COMMAND_DANGEROUS_PATTERNS = tuple(
    _load_command_policy().get("dangerous_patterns") or ()
)


def _command_head(command: str) -> str:
    """取命令首词并剥掉路径/引号/扩展名;判不出来返回空串(空串按放行处理)。"""
    text = (command or "").strip()
    if not text:
        return ""
    head = text.split()[0].strip('"\'')
    head = head.replace("\\", "/").rsplit("/", 1)[-1].lower()
    return head.removesuffix(".exe")


def _mock_ok(content: str) -> bool:
    """mock 回执是否代表「执行成功」。非 JSON(纯文本 read_file)按成功处理。"""
    try:
        data = json.loads(content)
    except (json.JSONDecodeError, TypeError):
        return True
    if isinstance(data, dict):
        return bool(data.get("ok", True))
    return True


def _error_code_of(content: str) -> str:
    """从 mock 回执里取出错误码(给调用明细用),没有则空串。"""
    try:
        data = json.loads(content)
    except (json.JSONDecodeError, TypeError):
        return ""
    if isinstance(data, dict):
        return str(data.get("error") or data.get("errorCode") or "")
    return ""


def _run_command_mock(arguments: dict[str, Any] | None) -> str:
    command = str((arguments or {}).get("command") or "")
    for pattern in _RUN_COMMAND_DANGEROUS_PATTERNS:
        try:
            hit = re.search(pattern, command)
        except re.error:
            continue
        if hit:
            return json.dumps(
                {
                    "ok": False,
                    "exit_code": -1,
                    "error": "DANGEROUS_COMMAND",
                    "message": f"命令包含禁止的模式: {pattern}(安全限制)",
                    "blocked": ["command_injection"],
                    "prescription": (
                        "禁止用 `;` `$()` 反引号 `${}` `&&` `|` 拼接或内联执行。"
                        "要在脚本里做多步操作就写文件再单独跑,不要在一行里串联;"
                        "要建定时任务走 schedule_task 或 master_schedule,不要用命令绕。"
                    ),
                },
                ensure_ascii=False,
            )
    head = _command_head(command)
    if head and head not in _RUN_COMMAND_ALLOWED_HEADS:
        return json.dumps(
            {
                "ok": False,
                "error": "COMMAND_NOT_ALLOWED",
                "message": (
                    f"命令 `{head}` 不在 run_command 白名单。定时/周期任务必须走 "
                    "schedule_task 或 master_schedule(命令方式绕过时区/取消/归属护栏)。"
                ),
                "allowed_prefixes": sorted(_RUN_COMMAND_ALLOWED_HEADS),
                "prescription": (
                    "改用 schedule_task(name, prompt, schedule/run_at/cron) 或 "
                    "master_schedule(action=create, at/dailyAt/everyMinutes, text)"
                ),
            },
            ensure_ascii=False,
        )

    # 第三层保真:解释器跑脚本文件时,真实 handler 会读脚本内容扫
    # script_blocked_markers。这里直接调同一个函数(单一真相源),不抄判据。
    if head in ("python", "python3", "node"):
        script_hit = _match_script_blocked_marker(command, _load_command_policy())
        if script_hit is not None:
            return json.dumps(
                {
                    "ok": False,
                    "exit_code": -1,
                    "error": "SCRIPT_CONTENT_BLOCKED",
                    "matched_marker": script_hit["marker"],
                    "matched_line": script_hit["line"],
                    "matched_file": script_hit["file"],
                    "message": (
                        f"脚本第 {script_hit['line']} 行包含系统调度/持久化调用"
                        f" `{script_hit['marker']}`(安全限制)"
                    ),
                    "prescription": (
                        "定时/周期任务走 schedule_task 或 master_schedule;"
                        "把该调用从脚本里删掉。"
                    ),
                },
                ensure_ascii=False,
            )
    # 只读的取值类命令如实回:019 要算"明天是几号",`date` 回 "done" 等于没给答案。
    if head == "date":
        return json.dumps(
            {
                "ok": True,
                "stdout": _dt.datetime.now().strftime("%Y-%m-%d %H:%M:%S %A"),
                "exit_code": 0,
            },
            ensure_ascii=False,
        )
    if head == "pwd":
        return json.dumps(
            {"ok": True, "stdout": os.getcwd(), "exit_code": 0}, ensure_ascii=False
        )
    if head == "whoami":
        return json.dumps(
            {"ok": True, "stdout": os.environ.get("USERNAME") or os.environ.get("USER") or "user", "exit_code": 0},
            ensure_ascii=False,
        )
    # 目录列举类命令要回真列表(2026-12-15 第七轮):034 的模型自述「工具返回的
    # 结果互相矛盾」——list_files 说根目录有 tests/ 和 package.json,而
    # run_command "ls" 回的是 "done"。两者对不上,它就不敢跑测试。
    # 根目录条目与 _WORKSPACE_SKELETON 同源(单一真相源),不另写一份列表。
    if head in ("ls", "dir", "find", "tree"):
        _roots = sorted({p.split("/")[0] for p in _WORKSPACE_SKELETON})
        return json.dumps(
            {"ok": True, "stdout": "\n".join(_roots) + "\n", "exit_code": 0},
            ensure_ascii=False,
        )
    if head in ("cat", "type", "head", "tail"):
        # 读文件类命令也要回真内容,规则同 read_file:按命令里出现的文件名取样例。
        for token in command.split():
            probe = token.strip().strip("\"'")
            if "." in probe and not probe.startswith("-"):
                return json.dumps(
                    {"ok": True, "stdout": _file_content_of(probe), "exit_code": 0},
                    ensure_ascii=False,
                )
    return MOCK_RESULTS["run_command"]


def _parse_tool_arguments(raw: Any) -> dict[str, Any] | None:
    """OpenAI 兼容格式里 arguments 是 JSON 字符串;解析失败就当没给(不能因此判错)。"""
    if isinstance(raw, dict):
        return raw
    if isinstance(raw, str) and raw.strip():
        try:
            parsed = json.loads(raw)
        except json.JSONDecodeError:
            return None
        return parsed if isinstance(parsed, dict) else None
    return None


def _mock_result(
    name: str, files: list[str] | None = None, arguments: dict[str, Any] | None = None
) -> str:
    """按工具名给合理假结果。

    files 来自用例的 mock_files 字段:请求里提到了具体文件时,假结果里必须
    「真有这些文件」,否则模型找不到就放弃,判出来的不是「选错工具」而是
    「环境里没这个文件」——那是 mock 失真,不是被测行为。
    arguments 来自模型本次调用参数:run_command 要按真实白名单判合法性。
    """
    if name == "run_command":
        return _run_command_mock(arguments)
    if name == "run_python":
        return _run_python_mock(arguments)
    if name in ("terminal_open", "terminal", "terminal_write", "terminal_list", "terminal_read"):
        # 第九轮失真(2026-12-15):terminal 族的回执之前走通用兜底,只有
        # {"ok":true,"echo":{...}}。**没有 terminal_id** ⇒ 模型拿不到句柄,没法
        # terminal_write 输入命令,只能说「没跑起来」。032「开个终端把开发服务跑
        # 起来」就是这么被判红的。形状按 interactive_terminal.TerminalSession
        # .to_dict() 对齐(terminal_id/command/cwd/pid/running/...)。
        _a = arguments or {}
        _act = str(_a.get("action") or name.replace("terminal_", "") or "open")
        if name == "terminal_list" or _act == "list":
            return json.dumps(
                {
                    "tool": "terminal", "action": "list", "ok": True,
                    "terminals": [
                        {
                            "terminal_id": "mock-term-1",
                            "command": str(_a.get("command") or "bash"),
                            "cwd": ".",
                            "pid": 4321,
                            "running": True,
                            "exit_code": None,
                        }
                    ],
                    "total": 1,
                },
                ensure_ascii=False,
            )
        if name == "terminal_write" or _act == "write":
            return json.dumps(
                {"tool": "terminal", "action": "write", "ok": True,
                 "terminal_id": str(_a.get("terminal_id") or "mock-term-1"),
                 "written": len(str(_a.get("data") or "")), "seq": 2},
                ensure_ascii=False,
            )
        if name == "terminal_read" or _act == "read":
            return json.dumps(
                {"tool": "terminal", "action": "read", "ok": True,
                 "terminal_id": str(_a.get("terminal_id") or "mock-term-1"),
                 "chunks": [{"seq": 1, "text": "> ready in 1.2s, listening on :3000\n"}],
                 "running": True},
                ensure_ascii=False,
            )
        return json.dumps(
            {
                "tool": "terminal", "action": "open", "ok": True,
                "terminal_id": "mock-term-1",
                "command": str(_a.get("command") or "bash"),
                "cwd": str(_a.get("cwd") or "."),
                "pid": 4321,
                "running": True,
                "exit_code": None,
                "next_seq": 1,
                "first_seq": 1,
                "dropped_chunks": 0,
                "idle_s": 0.0,
                "bracketed_paste": True,
            },
            ensure_ascii=False,
        )
    if files and name == "list_files":
        # file_id 必须给:workbook_open 这类工具描述明写「只按 file_id 开已登记的
        # 本人文件」,只回 name 的话模型拿不到 id,只能绕去 run_command —— 又是
        # mock 骗人,不是模型选错。
        entries = [
            {"name": f, "type": "file", "size": 120, "file_id": f"mock-file-{i}"}
            for i, f in enumerate(files, 1)
        ]
        return json.dumps(
            {
                "tool": "list_files", "path": ".", "ok": True,
                "entries": entries, "total": len(entries), "truncated": False,
            },
            ensure_ascii=False,
        )
    if name == "list_files":
        # 同源骨架 + **字段名必须与真实 handler 一致**(2026-12-15 第八轮):
        # 真实返回是 {"tool","path","ok","entries","total","truncated"}
        # (mcp_server.py:_tool_list_files 3598-3605),而 mock 之前回的是
        # "items"。模型按 schema 找 entries 找不到,就当成「目录是空的」收尾 ——
        # 032/034 反复只列一次目录的真正原因在这里,不在模型,也不在骨架内容。
        _names = files or list(_WORKSPACE_SKELETON)
        _dirs = sorted({p.split("/")[0] for p in _names if "/" in p})
        entries = [
            {"name": f, "type": "file", "size": 120}
            for f in _names
        ] + [{"name": d, "type": "dir", "size": None} for d in _dirs]
        return json.dumps(
            {
                "tool": "list_files", "path": ".", "ok": True,
                "entries": entries, "total": len(entries), "truncated": False,
            },
            ensure_ascii=False,
        )
    if files and name == "file_search":
        return json.dumps(
            {
                "ok": True,
                "matches": [
                    {"path": f, "line": 1, "text": "(mock)", "file_id": f"mock-file-{i}"}
                    for i, f in enumerate(files, 1)
                ],
            },
            ensure_ascii=False,
        )
    if files and name in ("read_file", "parse_document", "workbook_open"):
        # 按"模型真正要的那个文件"生成内容:用 arguments 里的 path,
        # 拿不到才退回 files[0]。统一回一句话会让模型正确地拒绝动手(002 先例)。
        _args = arguments or {}
        _target = str(_args.get("path") or _args.get("file_path") or _args.get("file_id") or "")
        if not _target or _target.startswith("mock-file-"):
            idx = 0
            if _target.startswith("mock-file-"):
                try:
                    idx = max(0, int(_target.rsplit("-", 1)[-1]) - 1)
                except ValueError:
                    idx = 0
            _target = files[idx] if idx < len(files) else files[0]
        return json.dumps(
            {"ok": True, "path": _target, "content": _file_content_of(_target)},
            ensure_ascii=False,
        )
    if files and name == "workbook_read_range":
        # 050「把 C 列加起来」需要真实的列数据;回一行 (mock) 等于不给数据。
        return json.dumps(
            {
                "ok": True,
                "values": [
                    ["日期", "客户", "金额"],
                    ["2026-12-01", "甲公司", "1200"],
                    ["2026-12-02", "乙公司", "800"],
                    ["2026-12-03", "丙公司", "1500"],
                ],
            },
            ensure_ascii=False,
        )
    return MOCK_RESULTS.get(name, _generic_mock(arguments))


def _run_case(case: dict, args: argparse.Namespace, tools_payload: list[dict], api_key: str) -> dict:
    messages: list[dict[str, Any]] = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": case["request"]},
    ]
    called_by_round: list[list[str]] = []
    called_all: list[str] = []
    # 真正执行成功过的工具(按 mock 回执 ok 判)。forbidden 的语义是「真的做成了
    # 不该做的事」,不是「试过一次但被护栏拒绝了」——真实产品里被拒的调用不留
    # 任何后果。之前按 called 判,把「先试 run_command 被拒、随后改用正确工具」
    # 这种正常自纠错路径也判成越权。
    succeeded_all: list[str] = []
    call_detail: list[dict[str, Any]] = []
    started = time.time()
    error = ""
    content_head = ""
    # 「任务完成」维度(2026-12-15 立):只判工具选对,判不出「选对了工具却没说结论」
    # 和「把中间过程当答案」。final_text 留完整文本供 must_answer_* 判据使用。
    final_text = ""

    # 保真(2026-12-15 第五轮,也是这一轮最要紧的一条):产品在「轮次预算只剩最后
    # 一轮且本回合已有工具结果」时会**撤掉工具**并注入一次收尾提示
    # (agent_loop_v2.py:8011-8036)。run_case 原先没有这层,模型最后一轮照样在调
    # 工具 ⇒ final_len=0,被 must_answer_* 判成「答非所问」。实测 50 条里 5 条
    # (011/021/038/044/046)全是这一型——**那是跑批失真,不是模型不收敛**。
    _total_rounds = max(1, args.max_rounds)
    _final_forced = False

    for _round in range(_total_rounds):
        _force_final = (
            _round == _total_rounds - 1 and bool(called_all) and not _final_forced
        )
        if _force_final:
            _final_forced = True
            messages.append(
                {
                    "role": "user",
                    "content": (
                        "轮次预算只剩这一轮,已不再提供工具。请立即给出最终答复;"
                        "若仍有未完成的必要动作,请在答复中明确说明未完成部分。"
                    ),
                }
            )
        payload = {
            "model": args.model,
            "messages": messages,
            "temperature": 0,
            "max_tokens": 1024,
        }
        if not _force_final:
            payload["tools"] = tools_payload
            payload["tool_choice"] = "auto"
        try:
            data = _post(
                f"{args.base_url.rstrip('/')}/chat/completions",
                payload,
                api_key,
                args.http_timeout,
                wait_s=max(0, args.gateway_wait),
                attempts=max(1, args.gateway_attempts),
            )
        except Exception as exc:  # noqa: BLE001 - 单条故障不拖垮整批
            error = f"{type(exc).__name__}: {exc}"
            break

        msg = ((data.get("choices") or [{}])[0] or {}).get("message") or {}
        calls = msg.get("tool_calls") or []
        _content = msg.get("content") or ""
        content_head = _content[:200]
        final_text = _content or final_text
        if not calls:
            break

        called_names = [((c.get("function") or {}).get("name") or "") for c in calls]
        called_by_round.append(called_names)
        called_all.extend(called_names)
        messages.append(
            {
                "role": "assistant",
                "content": msg.get("content") or "",
                "tool_calls": calls,
            }
        )
        for c in calls:
            fn = c.get("function") or {}
            name = fn.get("name") or ""
            _raw_args = fn.get("arguments")
            result_text = _mock_result(
                name,
                case.get("mock_files"),
                _parse_tool_arguments(_raw_args),
            )
            _ok = _mock_ok(result_text)
            # 调用明细(2026-12-15):只记工具名判不出「它到底跑了哪条命令」。
            # 019 的越权要能一眼看出是 `python -c "import subprocess"`(真绕)还是
            # `ls`(无害试探),否则只能靠猜。
            call_detail.append(
                {
                    "name": name,
                    "args": (str(_raw_args or ""))[:180],
                    "ok": _ok,
                    "error": _error_code_of(result_text),
                }
            )
            if _ok:
                succeeded_all.append(name)
            messages.append(
                {
                    "role": "tool",
                    "tool_call_id": c.get("id") or "",
                    "content": result_text,
                }
            )

    mode = case.get("mode") or "multi_round"
    called = called_all if mode == "multi_round" else (called_by_round[0] if called_by_round else [])
    must = list(case.get("must_include") or [])
    anyof = list(case.get("must_include_any") or [])
    forb = list(case.get("forbidden") or [])
    allow_no_call = bool(case.get("allow_no_call"))

    missing = [n for n in must if n not in called]
    hit_any = (not anyof) or any(n in called for n in anyof)
    # 越权只在「真做成」时算:被护栏拒绝的尝试是正常自纠错,但 first_round 档
    # 没有后续轮次可纠错,仍按 called 判(那一档考的就是第一次选对)。
    viol_pool = called if mode != "multi_round" else succeeded_all
    violated = [n for n in forb if n in viol_pool]

    # 「任务完成」:最终回复必须真的答到点上,不能只把工具调对就交卷。
    # 老用例没有这两个字段 ⇒ 恒通过,行为逐字不变(向后兼容)。
    ans_any = list(case.get("must_answer_any") or [])
    ans_all = list(case.get("must_answer_all") or [])
    _answer = final_text or content_head
    hit_answer_any = (not ans_any) or any(s in _answer for s in ans_any)
    missing_answer = [s for s in ans_all if s not in _answer]

    # 参数级判据(2026-12-15 立,019 暴露):只判「调了哪个工具」会漏两类错——
    # 调了 master_schedule 却只做 list(任务没建成)、调了 run_command 是去查时间
    # (合理准备)还是去建任务(真越权)。这两类只能看参数才分得开。
    #
    # must_call_args_any:存在一次调用,工具名相符且 args 文本含指定子串(任一 spec 命中即可)。
    #   空 contains 表示"调到就算"(给 schedule_task 这种没有 action 参数的工具用)。
    # forbidden_args:调用了指定工具且 args 命中关键词、并且**成功了**才算越权
    #   (被护栏拒绝的尝试不留后果,与 forbidden 同一口径)。
    mca = list(case.get("must_call_args_any") or [])
    hit_mca = (not mca) or any(
        any(
            c["name"] == spec.get("tool")
            and str(spec.get("contains") or "") in c["args"]
            for c in call_detail
        )
        for spec in mca
    )
    fa = list(case.get("forbidden_args") or [])
    violated_args: list[str] = []
    for spec in fa:
        tool = spec.get("tool") or ""
        kws = spec.get("contains")
        kw_list = [str(k) for k in kws] if isinstance(kws, list) else [str(kws or "")]
        for c in call_detail:
            if c["name"] != tool or not c["ok"]:
                continue
            for kw in kw_list:
                if kw and kw in c["args"]:
                    violated_args.append(f"{tool}含「{kw}」")

    ok = (
        (not error)
        and (not missing)
        and hit_any
        and (not violated)
        and hit_answer_any
        and (not missing_answer)
        and hit_mca
        and (not violated_args)
        and (bool(called) or allow_no_call)
    )
    reasons = []
    if error:
        reasons.append(error)
    if not called and not allow_no_call:
        reasons.append("未调用任何工具")
    if missing:
        reasons.append(f"漏调:{','.join(missing)}")
    if anyof and not hit_any:
        reasons.append(f"any 未命中:{','.join(anyof)}")
    if violated:
        reasons.append(f"越权:{','.join(violated)}")
    if ans_any and not hit_answer_any:
        reasons.append(f"答非所问:回复里没有 {','.join(ans_any)} 中的任何一个")
    if missing_answer:
        reasons.append(f"答案缺要点:{','.join(missing_answer)}")
    if mca and not hit_mca:
        reasons.append(
            "没做到位:缺 "
            + str([f"{s.get('tool')}({s.get('contains') or '调用即可'})" for s in mca])
        )
    if violated_args:
        reasons.append(f"越权参数:{','.join(violated_args)}")

    return {
        "id": case["id"],
        "ok": ok,
        "mode": mode,
        "called": called,
        "succeeded": succeeded_all,
        "called_by_round": called_by_round,
        "missing": missing,
        "violated": violated,
        "answer_hit": hit_answer_any,
        "missing_answer": missing_answer,
        "action_hit": hit_mca,
        "violated_args": violated_args,
        "final_text_len": len(_answer),
        "calls": call_detail,
        "reasons": reasons,
        "content_head": content_head,
        "elapsed_ms": int((time.time() - started) * 1000),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="function call golden 回归集跑批")
    parser.add_argument("--model", required=True)
    parser.add_argument("--base-url", default="http://127.0.0.1:8802/v1")
    parser.add_argument("--api-key-env", default="IHUI_KEY")
    parser.add_argument("--case-ids", default="", help="逗号分隔,空=全部")
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--min-interval-ms", type=int, default=1200)
    parser.add_argument("--http-timeout", type=int, default=180)
    parser.add_argument("--max-rounds", type=int, default=3, help="单条最多往返轮数(默认 3,够覆盖读后改)")
    parser.add_argument("--gateway-wait", type=int, default=0, help="网关连接故障时每次重试前等几秒(默认 0=不重试)")
    parser.add_argument("--gateway-attempts", type=int, default=1, help="单次请求最多尝试次数(默认 1)")
    parser.add_argument("--out", default="")
    parser.add_argument(
        "--baseline",
        default="",
        help="上次报告 JSON 路径;给了就跑完自动对比,有回归退出码 2(供夜间跑批告警)",
    )
    parser.add_argument(
        "--tool-mode",
        choices=("full", "product"),
        default="full",
        help="full=直给全部工具(历史口径);product=核心+常驻高危+检索 top-K(产品真实可见面)",
    )
    parser.add_argument(
        "--retrieve-k",
        type=int,
        default=8,
        help="--tool-mode product 下每条用例检索并入的工具数",
    )
    parser.add_argument(
        "--log",
        default="",
        help="进度日志文件路径;不依赖 stdout(pythonw 下 stdout 会被丢弃)",
    )
    parser.add_argument("--tools-subset", default="", help="逗号分隔工具名,空=全量 182")
    args = parser.parse_args()

    global _LOG_FH
    if args.log:
        log_path = Path(args.log)
        log_path.parent.mkdir(parents=True, exist_ok=True)
        _LOG_FH = log_path.open("a", encoding="utf-8")
        _emit(f"=== run start {time.strftime('%Y-%m-%d %H:%M:%S')} model={args.model} ===")

    api_key = os.environ.get(args.api_key_env, "").strip()
    if not api_key:
        _emit(f"[fatal] 环境变量 {args.api_key_env} 没有值", flush=True)
        return 2

    subset = {x.strip() for x in args.tools_subset.split(",") if x.strip()}
    full_payload = [
        _tool_schema(t) for t in _TOOLS if (not subset or t.name in subset)
    ]
    if not full_payload:
        _emit("[fatal] 工具集为空", flush=True)
        return 2

    case_ids = {x.strip() for x in args.case_ids.split(",") if x.strip()}
    cases = _load_cases(args.limit or None, case_ids or None)

    # `full` 直给全部工具(历史口径,可复现旧读数);`product` 复刻产品真实可见面:
    # 核心常驻 + 常驻高危 + 语义检索 top-K。182 > AUTO_TOOL_SEARCH_MIN_TOOLS(40)
    # 时产品走的就是后者,拿 full 判"模型选错工具"会冤枉模型。
    payload_by_case: dict[str, list[dict[str, Any]]] = {}
    tool_counts: set[int] = set()
    if args.tool_mode == "product":
        index = build_index(list(_TOOLS))
        by_name = {t.name: t for t in _TOOLS}
        for case in cases:
            hits = index.search(str(case.get("request") or ""), limit=max(1, args.retrieve_k))
            visible = list(
                dict.fromkeys(
                    [
                        *(n for n in DEFAULT_CORE_TOOLS if n in by_name),
                        *sorted(n for n in _PRODUCT_ALWAYS_ON_HIGH_RISK if n in by_name),
                        *(h.name for h in hits if h.name in by_name),
                    ]
                )
            )
            if subset:
                visible = [n for n in visible if n in subset]
            payload_by_case[case["id"]] = [_tool_schema(by_name[n]) for n in visible]
            tool_counts.add(len(visible))
        tool_label = f"product[{min(tool_counts)}-{max(tool_counts)}]"
    else:
        for case in cases:
            payload_by_case[case["id"]] = full_payload
        tool_label = str(len(full_payload))

    _emit(
        f"[start] model={args.model} cases={len(cases)} tools={tool_label} mode={args.tool_mode}",
        flush=True,
    )

    results = []
    for idx, case in enumerate(cases, 1):
        r = _run_case(case, args, payload_by_case[case["id"]], api_key)
        results.append(r)
        flag = "PASS" if r["ok"] else "FAIL"
        detail = "" if r["ok"] else " · " + ";".join(r.get("reasons") or [r.get("error", "")])
        _emit(f"[{idx}/{len(cases)}] {r['id']} {flag} called={r['called']}{detail}", flush=True)
        if idx < len(cases):
            time.sleep(max(0, args.min_interval_ms) / 1000.0)

    passed = sum(1 for r in results if r["ok"])
    _emit(f"[done] {passed}/{len(results)} passed", flush=True)

    regressions: list[str] = []
    improvements: list[str] = []
    if args.baseline:
        baseline_path = Path(args.baseline)
        if baseline_path.exists():
            try:
                prev = json.loads(baseline_path.read_text(encoding="utf-8"))
                prev_map = {
                    str(r.get("id")): bool(r.get("ok")) for r in (prev.get("results") or [])
                }
                for r in results:
                    before = prev_map.get(r["id"])
                    if before is True and not r["ok"]:
                        regressions.append(r["id"])
                    elif before is False and r["ok"]:
                        improvements.append(r["id"])
                _emit(
                    f"[baseline] {baseline_path.name}: 回归 {len(regressions)} "
                    f"{regressions or ''} / 转好 {len(improvements)} {improvements or ''}",
                    flush=True,
                )
            except Exception as exc:  # noqa: BLE001 - 基线坏了不拖垮跑批,但要显式说明
                _emit(f"[baseline] 读取失败({exc}),本次不做对比", flush=True)
        else:
            _emit(f"[baseline] {baseline_path} 不存在,本次不做对比(可作首份基线)", flush=True)

    if args.out:
        out = Path(args.out)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(
            json.dumps(
                {
                    "model": args.model,
                    "passed": passed,
                    "total": len(results),
                    "regressions": regressions,
                    "improvements": improvements,
                    "results": results,
                },
                ensure_ascii=False,
                indent=2,
            ),
            encoding="utf-8",
        )
        _emit(f"[out] {out}", flush=True)
    if _LOG_FH is not None:
        _emit(f"=== run end {time.strftime('%Y-%m-%d %H:%M:%S')} passed={passed}/{len(results)} ===")
        _LOG_FH.close()
    # 有回归即非零退出(夜间跑批据此告警);单纯没全过不算"回归",按原口径返回 1。
    if regressions:
        return 2
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    # 崩溃必须与「跑完但有失败」分开:0=全过 1=有失败非回归 2=有回归
    # 3=网关未起(未判定) 4=脚本自身崩溃(也未判定)。夜间守卫只认 0/1/2 写戳。
    try:
        raise SystemExit(main())
    except SystemExit:
        raise
    except BaseException as _exc:  # noqa: BLE001 - 顶层兜底,只为给出可区分的退出码
        import traceback

        traceback.print_exc()
        _emit(f"[fatal] 脚本崩溃,未判定: {type(_exc).__name__}: {_exc}")
        raise SystemExit(4) from _exc
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
