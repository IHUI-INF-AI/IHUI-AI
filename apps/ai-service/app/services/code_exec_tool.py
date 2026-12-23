# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""程序化工具调用（code execution）工具层。

对齐 Anthropic code execution / OpenAI code interpreter 的形态：模型写一段 Python，
平台在隔离沙箱里跑一次，收回 stdout/stderr 与点名要的产物文件。

为什么要有这一层
----------------
逐条发工具调用每步都要一次模型往返；多步数据变换、循环、条件分支用代码表达
一轮就能跑完。本仓的 ``sandbox_session`` 已经具备工作区隔离、断网、环境变量脱敏、
超时与白名单四道闸，本模块只在它上面加「写代码 → 跑 → 收产物」这一层，
不新开执行通道。

设计约束
--------
- 只跑 Python，不接受任意 command：命令面比代码面宽得多，放开就等于绕过白名单。
- 沙箱是唯一出口：所有执行都经 ``dispatch_sandbox_session``，审计、能力门、截断同源。
- 不传 ``sandbox_id`` 时新建、用完即毁；传了就复用且不销毁（调用方自己管生命周期）。
- ``keep_files`` 只回点名的文件，且逐个限大小：把整个沙箱读回来会把上下文冲爆。
"""

from __future__ import annotations

import asyncio
import json
import secrets
import threading
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any, cast

from app.services.sandbox_lifecycle import dispatch_sandbox_session

TOOL_NAME = "run_python"

# 代码本体与附属文件的上限，和 ``sandbox_session`` 的写文件限制同源口径。
MAX_CODE_BYTES = 256 * 1024
MAX_TIMEOUT_S = 120
DEFAULT_TIMEOUT_S = 30
MAX_KEEP_FILES = 20
MAX_KEEP_FILE_BYTES = 128 * 1024
MAX_FILES = 20
# PTC 桥（2026-12-07）：代码执行前可预取只读工具结果，作为 IHUI_TOOL_RESULTS
# 注入脚本。中间结果只进沙箱变量、不进模型上下文；写工具与高危工具一律拒绝。
# 2026-12-17(P2-7):同时把预取结果包装成 `ihui_tools` 模块 —— 每个核心只在
# 白名单内的工具都是一个 `await t.工具名(...)` 可等待函数,模型写代码批量调用、
# 只 print 最终结论;按「工具名 + 参数」匹配,同名不同参调用按出现顺序消费。
MAX_TOOL_CALLS = 20
TOOL_RESULTS_FILE = "_ihui_tool_results.json"
TOOL_MODULE_FILE = "ihui_tools.py"
MAX_TOOL_RESULT_CHARS = 64 * 1024

TOOL_MODULE_SOURCE = r'''"""IHUI PTC 可等待工具桥（平台生成，非模型代码）。

用法:
    import ihui_tools as t
    a = await t.read_file(path="README.md")
    b = await t.list_files(path=".")
    print(len(a), len(b))

每个函数都对应 run_python.tool_calls 里预取好的一条只读工具结果;
同一工具多次调用按预取清单顺序依次消费。没预取到的调用会抛 RuntimeError。
"""

import json as _json
from pathlib import Path as _Path

_RESULTS_FILE = _Path(__file__).with_name("_ihui_tool_results.json")
_CONSUMED = []


def _load():
    try:
        return _json.loads(_RESULTS_FILE.read_text(encoding="utf-8"))
    except Exception:
        return []


async def call_tool(name, **kwargs):
    items = _load()
    fallback = None
    for idx, item in enumerate(items):
        if not isinstance(item, dict) or item.get("name") != name:
            continue
        if idx in _CONSUMED:
            continue
        if fallback is None:
            fallback = idx
        args = item.get("args")
        if kwargs and isinstance(args, dict) and args == kwargs:
            _CONSUMED.append(idx)
            if not item.get("ok", True):
                raise RuntimeError(item.get("error") or ("tool failed: " + str(name)))
            return item.get("result")
        if not kwargs and (not args):
            _CONSUMED.append(idx)
            if not item.get("ok", True):
                raise RuntimeError(item.get("error") or ("tool failed: " + str(name)))
            return item.get("result")
    if fallback is not None:
        item = items[fallback]
        _CONSUMED.append(fallback)
        if not item.get("ok", True):
            raise RuntimeError(item.get("error") or ("tool failed: " + str(name)))
        return item.get("result")
    raise RuntimeError(
        "no prefetched result for tool %r with args %r; add it to run_python.tool_calls"
        % (name, kwargs)
    )


async def call(name, args=None):
    return await call_tool(name, **dict(args or {}))


def __getattr__(name):
    if str(name).startswith("_"):
        raise AttributeError(name)

    async def _tool(*args, **kwargs):
        if args:
            raise TypeError("ihui_tools.%s 只接受关键字参数" % name)
        return await call_tool(name, **kwargs)

    _tool.__name__ = str(name)
    return _tool
'''

# PTC 运行时回调（2026-12-17，对标 Anthropic programmatic tool calling 的
# "代码里回调真实工具"）：tool_calls 预取是一次性的清单，调用必须事先猜对；
# live_tools 则在代码执行期间起一个仅监听 127.0.0.1 的临时桥，`await t.工具名(...)`
# 每次实时回调本机工具执行器（只放行 live_tools 点名的只读工具，一次性密钥，
# 调用有上限，run 结束即关）。适配器（code agent）想「先看结果再决定下一步」的循环。
MAX_LIVE_TOOL_CALLS = 40
LIVE_TOOL_CALL_TIMEOUT_S = 90.0

LIVE_TOOL_MODULE_SOURCE = r'''"""IHUI PTC 运行时工具桥（平台生成，非模型代码）。

用法（支持脚本顶层 await，也可用 asyncio.gather 并发）:
    import asyncio
    import ihui_tools as t
    a, b = await asyncio.gather(
        t.read_file(path="README.md"),
        t.list_files(path="."),
    )
    print(len(a), len(b))

每次调用都实时回调本机工具执行器（只允许 run_python.live_tools 里点名的只读工具），
结果只留在代码变量里、不进模型上下文。
"""

import asyncio as _asyncio
import json as _json
import urllib.request as _urllib_request

_BRIDGE_URL = "__IHUI_BRIDGE_URL__"
_BRIDGE_KEY = "__IHUI_BRIDGE_KEY__"
_OPENER = _urllib_request.build_opener(_urllib_request.ProxyHandler({}))


def _post(payload):
    data = _json.dumps(payload, ensure_ascii=False, default=str).encode("utf-8")
    req = _urllib_request.Request(
        _BRIDGE_URL,
        data=data,
        headers={"Content-Type": "application/json", "X-Ihui-Bridge-Key": _BRIDGE_KEY},
        method="POST",
    )
    try:
        with _OPENER.open(req, timeout=90) as resp:
            body = _json.loads(resp.read().decode("utf-8"))
    except Exception as exc:
        raise RuntimeError("live tool bridge error: %s" % exc)
    if not body.get("ok"):
        raise RuntimeError(body.get("error") or "tool failed")
    return body.get("result")


async def call_tool(name, **kwargs):
    # 放到线程里发 HTTP：asyncio.gather 并发调用才不会把事件循环堵成串行。
    return await _asyncio.to_thread(_post, {"name": name, "args": kwargs})


async def call(name, args=None):
    return await call_tool(name, **dict(args or {}))


def __getattr__(name):
    if str(name).startswith("_"):
        raise AttributeError(name)

    async def _tool(*args, **kwargs):
        if args:
            raise TypeError("ihui_tools.%s 只接受关键字参数" % name)
        return await call_tool(name, **kwargs)

    _tool.__name__ = str(name)
    return _tool
'''


# 允许脚本顶层 await(模型按工具说明写 `await t.read_file(...)` 时不会 SyntaxError):
# CPython 的 PyCF_ALLOW_TOP_LEVEL_AWAIT 编译标志只在 eval/exec 生效,直接跑 .py 不认,
# 所以带工具桥的脚本走这个极小启动器,编译后把返回的协程交给 asyncio.run。
ASYNC_BOOT_FILE = "_ihui_boot.py"
ASYNC_BOOT_SOURCE = r'''import ast as _ast
import asyncio as _asyncio
import sys as _sys

_path = _sys.argv[1]
with open(_path, encoding="utf-8") as _f:
    _source = _f.read()
_code = compile(
    _source,
    _path,
    "exec",
    flags=_ast.PyCF_ALLOW_TOP_LEVEL_AWAIT,
)
_namespace = {"__name__": "__main__", "__file__": _path, "__builtins__": __builtins__}
_result = eval(_code, _namespace)
if _asyncio.iscoroutine(_result):
    _asyncio.run(_result)
'''


_TOOL_PREAMBLE = """# --- IHUI PTC 预取结果（平台注入，非模型代码）---
import json as _ihui_json
try:
    with open(%r, encoding="utf-8") as _ihui_f:
        IHUI_TOOL_RESULTS = _ihui_json.load(_ihui_f)
except Exception:
    IHUI_TOOL_RESULTS = []
IHUI_TOOL_RESULTS_BY_NAME = {}
for _ihui_item in IHUI_TOOL_RESULTS:
    if isinstance(_ihui_item, dict) and _ihui_item.get("name"):
        IHUI_TOOL_RESULTS_BY_NAME.setdefault(_ihui_item["name"], _ihui_item)
# --- 预取结果结束 ---

""" % TOOL_RESULTS_FILE

_TOOL_SPEC = {
    "name": TOOL_NAME,
    "description": (
        "在隔离沙箱里执行一段 Python 代码，一次完成多步处理。"
        "当任务需要循环、条件分支、或把多个工具的结果做变换与汇总时，写一段代码比逐条发工具调用省往返。"
        "也用于单纯的计算与统计：算数、求和、求平均、最大最小、百分比与单位换算、"
        "日期差与星期推算——一句话能说清结果的小计算都走这里，不要去拼 shell 命令。"
        "沙箱断网、工作区隔离、有超时上限；可用标准库。"
        "执行后返回 stdout/stderr，需要带走产物文件就在 keep_files 里点名。"
        "代码里要先看工具结果再决定下一步（循环/条件调用）时，用 live_tools 点名只读工具，"
        "脚本里 `import ihui_tools as t` 后 `await t.工具名(参数名=值)` 会实时执行该工具并返回结果。"
    ),
    "parameters": {
        "type": "object",
        "properties": {
            "code": {
                "type": "string",
                "description": "要执行的 Python 源码。用 print 输出结果，沙箱 stdout 会原样返回。",
            },
            "timeout": {
                "type": "integer",
                "description": f"执行超时秒数，1..{MAX_TIMEOUT_S}，不传按 {DEFAULT_TIMEOUT_S}。",
                "minimum": 1,
                "maximum": MAX_TIMEOUT_S,
            },
            "sandbox_id": {
                "type": "string",
                "description": "复用已有沙箱的 id；不传则新建一个，执行完自动销毁。",
            },
            "files": {
                "type": "object",
                "description": "执行前先写进沙箱工作区的附属文件，形如 {相对路径: 文本内容}。",
            },
            "keep_files": {
                "type": "array",
                "items": {"type": "string"},
                "description": f"执行后要读回内容的文件相对路径，最多 {MAX_KEEP_FILES} 个。",
            },
            "tool_calls": {
                "type": "array",
                "description": (
                    "执行代码前先预取的工具结果清单，最多 "
                    f"{MAX_TOOL_CALLS} 条。只允许只读工具；结果写进脚本变量 "
                    "IHUI_TOOL_RESULTS（列表）与 IHUI_TOOL_RESULTS_BY_NAME（按工具名索引），"
                    "不会进入模型上下文。同样会生成 ihui_tools.py 模块:脚本里 `import ihui_tools as t` 后"
                    "用 `await t.工具名(参数名=值)` 逐个取预取结果,批量调用后只 print 最终结论。"
                    "适合“先查 20 条再在代码里汇总成一行”这类任务。"
                ),
                "items": {
                    "type": "object",
                    "properties": {
                        "name": {"type": "string", "description": "工具名，必须在只读白名单内。"},
                        "args": {"type": "object", "description": "该工具的参数对象。"},
                    },
                    "required": ["name"],
                    "additionalProperties": False,
                },
            },
            "live_tools": {
                "type": "array",
                "items": {"type": "string"},
                "description": (
                    "运行时工具桥：填只读工具名列表（如 read_file、list_files、search_codebase），"
                    f"最多 {MAX_TOOL_CALLS} 个。与 tool_calls 二选一（预取清单是静态的，本项是"
                    "执行中实时回调）。脚本里 `import ihui_tools as t` 后 `await t.工具名(参数名=值)` "
                    "每次实时执行该只读工具并返回结果，结果不进模型上下文；调用有次数上限。"
                ),
            },
        },
        "required": ["code"],
        "additionalProperties": False,
    },
    "annotations": {
        "title": "执行 Python 代码",
        "readOnlyHint": False,
        "destructiveHint": False,
        "idempotentHint": False,
        "openWorldHint": False,
    },
}


def tool_spec() -> dict[str, Any]:
    """返回工具清单条目。深拷贝，避免调用方改到模块常量。"""
    return cast(dict[str, Any], json.loads(json.dumps(_TOOL_SPEC)))


def _fail(error: str, message: str) -> dict[str, Any]:
    return {"ok": False, "tool": TOOL_NAME, "error": error, "message": message}


def _as_text(value: Any) -> str:
    return value if isinstance(value, str) else ""


def _coerce_timeout(raw: Any) -> int:
    if raw is None or raw == "":
        return DEFAULT_TIMEOUT_S
    try:
        value = int(raw)
    except (TypeError, ValueError):
        return DEFAULT_TIMEOUT_S
    if value < 1:
        return 1
    return min(value, MAX_TIMEOUT_S)


def _coerce_files(raw: Any) -> dict[str, str]:
    if raw is None:
        return {}
    if not isinstance(raw, dict):
        raise ValueError("files 必须是 {相对路径: 文本} 对象")
    out: dict[str, str] = {}
    for key, value in raw.items():
        if not isinstance(key, str) or not isinstance(value, str):
            raise ValueError("files 的键和值都必须是字符串")
        out[key] = value
    if len(out) > MAX_FILES:
        raise ValueError(f"files 最多 {MAX_FILES} 个")
    return out


def _coerce_keep(raw: Any) -> list[str]:
    if raw is None:
        return []
    if not isinstance(raw, list):
        raise ValueError("keep_files 必须是字符串数组")
    out = [item for item in raw if isinstance(item, str) and item.strip()]
    if len(out) > MAX_KEEP_FILES:
        raise ValueError(f"keep_files 最多 {MAX_KEEP_FILES} 个")
    return out


def _coerce_tool_calls(raw: Any) -> list[dict[str, Any]]:
    if raw is None:
        return []
    if not isinstance(raw, list):
        raise ValueError("tool_calls 必须是数组")
    out: list[dict[str, Any]] = []
    for item in raw:
        if not isinstance(item, dict):
            raise ValueError("tool_calls 每一项必须是 {name, args}")
        name = item.get("name")
        if not isinstance(name, str) or not name.strip():
            raise ValueError("tool_calls 每一项必须有 name")
        args = item.get("args") or {}
        if not isinstance(args, dict):
            raise ValueError(f"tool_calls[{name}].args 必须是对象")
        out.append({"name": name.strip(), "args": args})
    if len(out) > MAX_TOOL_CALLS:
        raise ValueError(f"tool_calls 最多 {MAX_TOOL_CALLS} 条")
    return out


def _coerce_live_tools(raw: Any) -> list[str]:
    """live_tools：只读工具名列表（去重保序）。形状不对直接 bad_request。"""
    if raw is None:
        return []
    if not isinstance(raw, list):
        raise ValueError("live_tools 必须是字符串数组")
    seen: list[str] = []
    for item in raw:
        if not isinstance(item, str) or not item.strip():
            raise ValueError("live_tools 每一项必须是非空字符串工具名")
        name = item.strip()
        if name not in seen:
            seen.append(name)
    if len(seen) > MAX_TOOL_CALLS:
        raise ValueError(f"live_tools 最多 {MAX_TOOL_CALLS} 个")
    return seen


def _cap_tool_result(value: Any) -> Any:
    """单条结果超过上限就截断，防止把整个沙箱读回模型上下文。"""
    try:
        text = json.dumps(value, ensure_ascii=False, default=str)
    except (TypeError, ValueError):
        return {"ok": False, "error": "结果无法序列化"}
    if len(text) <= MAX_TOOL_RESULT_CHARS:
        return value
    return {
        "truncated": True,
        "chars": len(text),
        "preview": text[: MAX_TOOL_RESULT_CHARS // 2],
    }


class _LiveToolBridge:
    """run_python 运行时工具桥：本机回环 HTTP 服务，只认本次 run 的一次性密钥。

    为什么不用环境变量传地址/密钥：``scrub_env`` 会把含 token/secret 形状的键
    从子进程环境里剥掉，所以凭据直接写进平台生成的 ``ihui_tools.py``（模型可见
    也无妨，它是工具入口不是秘密）。
    """

    def __init__(
        self,
        allowed: list[str],
        *,
        user_id: str | None,
        session_id: str | None,
        loop: asyncio.AbstractEventLoop,
        timeout_s: float = LIVE_TOOL_CALL_TIMEOUT_S,
    ) -> None:
        self.allowed = frozenset(allowed)
        self.key = secrets.token_urlsafe(24)
        self.user_id = user_id
        self.session_id = session_id
        self.loop = loop
        self.timeout_s = timeout_s
        self.count = 0
        self.failed = 0
        self._lock = threading.Lock()
        self._server: ThreadingHTTPServer | None = None
        self._thread: threading.Thread | None = None

    @property
    def url(self) -> str:
        assert self._server is not None
        host, port = self._server.server_address[:2]
        return f"http://{host}:{port}/call"

    def start(self) -> "_LiveToolBridge":
        bridge = self

        class _Handler(BaseHTTPRequestHandler):
            def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
                return  # 不把请求日志打到 ai-service 的 stderr

            def do_POST(self) -> None:  # noqa: N802
                try:
                    length = int(self.headers.get("Content-Length") or 0)
                    raw = self.rfile.read(min(max(length, 0), 1024 * 1024))
                    if not secrets.compare_digest(
                        str(self.headers.get("X-Ihui-Bridge-Key") or ""), bridge.key
                    ):
                        self._reply(403, {"ok": False, "error": "forbidden"})
                        return
                    body = json.loads(raw.decode("utf-8") or "{}")
                    if not isinstance(body, dict):
                        self._reply(400, {"ok": False, "error": "bad request"})
                        return
                    name = str(body.get("name") or "").strip()
                    args = body.get("args") if isinstance(body.get("args"), dict) else {}
                    from .mcp_server import mcp_server
                    from .plan_mode import is_readonly_tool

                    if name not in bridge.allowed:
                        self._reply(403, {"ok": False, "error": f"tool not allowed: {name}"})
                        return
                    if not is_readonly_tool(name):
                        self._reply(403, {"ok": False, "error": "只允许只读工具；写操作请单独发起并走审批"})
                        return
                    with bridge._lock:
                        if bridge.count >= MAX_LIVE_TOOL_CALLS:
                            self._reply(429, {"ok": False, "error": "live tool call limit reached"})
                            return
                        bridge.count += 1
                    future = asyncio.run_coroutine_threadsafe(
                        mcp_server.call_tool(
                            name, dict(args), user_id=bridge.user_id, session_id=bridge.session_id
                        ),
                        bridge.loop,
                    )
                    try:
                        result = future.result(timeout=bridge.timeout_s)
                    except Exception as exc:  # noqa: BLE001 - 单条失败只回错误
                        with bridge._lock:
                            bridge.failed += 1
                        self._reply(500, {"ok": False, "error": str(exc)[:500]})
                        return
                    self._reply(200, {"ok": True, "result": _cap_tool_result(result)})
                except Exception as exc:  # noqa: BLE001 - 坏请求不拖垮桥
                    try:
                        self._reply(500, {"ok": False, "error": str(exc)[:500]})
                    except Exception:  # noqa: BLE001
                        pass

            def _reply(self, status: int, payload: dict[str, Any]) -> None:
                data = json.dumps(payload, ensure_ascii=False, default=str).encode("utf-8")
                self.send_response(status)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)

        self._server = ThreadingHTTPServer(("127.0.0.1", 0), _Handler)
        self._server.daemon_threads = True
        self._thread = threading.Thread(
            target=self._server.serve_forever, name="ihui-ptc-bridge", daemon=True
        )
        self._thread.start()
        return self

    def stop(self) -> None:
        server, self._server = self._server, None
        if server is None:
            return
        try:
            server.shutdown()
            server.server_close()
        except Exception:  # noqa: BLE001 - 关停失败不影响主流程
            pass


async def _prefetch_tool_results(
    calls: list[dict[str, Any]],
    *,
    user_id: str | None = None,
    session_id: str | None = None,
) -> list[dict[str, Any]]:
    """预取只读工具结果；写工具/高危工具/未知工具一律结构化拒绝。"""
    if not calls:
        return []
    from .mcp_server import mcp_server
    from .plan_mode import is_readonly_tool

    out: list[dict[str, Any]] = []
    for call in calls:
        name = call["name"]
        if not is_readonly_tool(name):
            out.append({
                "name": name,
                "args": dict(call.get("args") or {}),
                "ok": False,
                "error": "只允许只读工具；写操作请单独发起并走审批",
            })
            continue
        try:
            result = await mcp_server.call_tool(
                name,
                dict(call.get("args") or {}),
                user_id=user_id,
                session_id=session_id,
            )
            out.append({
                "name": name,
                "args": dict(call.get("args") or {}),
                "ok": True,
                "result": _cap_tool_result(result),
            })
        except Exception as exc:  # noqa: BLE001 - 单条失败不拖垮整批
            out.append({
                "name": name,
                "args": dict(call.get("args") or {}),
                "ok": False,
                "error": str(exc)[:500],
            })
    return out


def _inject_preamble(code: str) -> str:
    """注入预取结果变量；保留脚本开头的 __future__ 导入仍在首部。"""
    lines = code.splitlines(keepends=True)
    future: list[str] = []
    while lines:
        head = lines[0].lstrip()
        if head.startswith("from __future__"):
            future.append(lines.pop(0))
            continue
        if not head.strip() or head.startswith("#"):
            lines.pop(0)
            continue
        break
    return "".join(future) + _TOOL_PREAMBLE + "".join(lines)


async def run_python(arguments: dict[str, Any] | None) -> dict[str, Any]:
    """``run_python`` 的唯一实现。入参校验失败只回错误，不抛给调用方。"""
    payload = arguments if isinstance(arguments, dict) else {}
    code = _as_text(payload.get("code"))
    if not code.strip():
        return _fail("bad_request", "code 不能为空")
    encoded = code.encode("utf-8")
    if len(encoded) > MAX_CODE_BYTES:
        return _fail("bad_request", f"code 超过 {MAX_CODE_BYTES} 字节")

    try:
        side_files = _coerce_files(payload.get("files"))
        keep_files = _coerce_keep(payload.get("keep_files"))
        prefetch_calls = _coerce_tool_calls(payload.get("tool_calls"))
        live_tools = _coerce_live_tools(payload.get("live_tools"))
    except ValueError as exc:
        return _fail("bad_request", str(exc))
    if live_tools and prefetch_calls:
        return _fail("bad_request", "tool_calls 与 live_tools 二选一，不能同时给")

    # PTC 桥：先跑只读预取（不依赖沙箱），把结果作为脚本变量注入。
    prefetched = await _prefetch_tool_results(
        prefetch_calls,
        user_id=payload.get("__user_id") or None,
        session_id=payload.get("__session_id") or None,
    )
    if prefetched:
        side_files = {
            **side_files,
            TOOL_RESULTS_FILE: json.dumps(
                prefetched, ensure_ascii=False, default=str
            ),
            TOOL_MODULE_FILE: TOOL_MODULE_SOURCE,
        }
        code = _inject_preamble(code)
        if len(code.encode("utf-8")) > MAX_CODE_BYTES:
            return _fail("bad_request", f"code 注入预取变量后超过 {MAX_CODE_BYTES} 字节")

    bridge: _LiveToolBridge | None = None
    timeout = _coerce_timeout(payload.get("timeout"))
    reuse_id = _as_text(payload.get("sandbox_id")).strip()
    started = time.perf_counter()

    sandbox_id = reuse_id
    owned = False
    if not sandbox_id:
        created = await dispatch_sandbox_session(
            {"action": "create", "timeout_s": max(timeout * 4, 120)}
        )
        if not created.get("ok") or not created.get("sandbox_id"):
            return _fail("sandbox_create_failed", str(created.get("message") or created))
        sandbox_id = str(created["sandbox_id"])
        owned = True

    script_name = f"_ihui_run_{uuid.uuid4().hex[:8]}.py"
    try:
        if live_tools:
            # 运行时桥只在本次执行的 try/finally 生命周期内存在。
            bridge = _LiveToolBridge(
                live_tools,
                user_id=payload.get("__user_id") or None,
                session_id=payload.get("__session_id") or None,
                loop=asyncio.get_running_loop(),
            ).start()
            live_source = LIVE_TOOL_MODULE_SOURCE.replace(
                "__IHUI_BRIDGE_URL__", bridge.url
            ).replace("__IHUI_BRIDGE_KEY__", bridge.key)
            side_files[TOOL_MODULE_FILE] = live_source
        needs_async_boot = bool(prefetched or live_tools)
        if needs_async_boot:
            side_files[ASYNC_BOOT_FILE] = ASYNC_BOOT_SOURCE
        written = await dispatch_sandbox_session(
            {"action": "write_file", "sandbox_id": sandbox_id, "path": script_name, "content": code}
        )
        if not written.get("ok"):
            return {
                **_fail("write_failed", str(written.get("message") or written)),
                "sandbox_id": sandbox_id,
                **_duration(started),
            }
        for rel_path, text in side_files.items():
            node = await dispatch_sandbox_session(
                {"action": "write_file", "sandbox_id": sandbox_id, "path": rel_path, "content": text}
            )
            if not node.get("ok"):
                return {
                    **_fail("write_failed", f"{rel_path}: {node.get('message') or node}"),
                    "sandbox_id": sandbox_id,
                    **_duration(started),
                }

        result = await dispatch_sandbox_session(
            {
                "action": "exec",
                "sandbox_id": sandbox_id,
                # ``-X utf8`` 是必须的：Windows 上子进程默认按 GBK 编码 stdout，
                # 沙箱父进程按 UTF-8 解码（sandbox.py 三处 decode），中文会变成
                # U+FFFD、emoji 直接 UnicodeEncodeError。``PYTHONIOENCODING`` 走不通
                # —— 它在 scrub_env 的剥离清单里；``-X utf8`` 是命令行开关，绕开剥离，
                # 且顺带把 open() 的默认编码也变成 UTF-8，用户不必手写 encoding。
                "command": (
            f'python -X utf8 "{ASYNC_BOOT_FILE}" "{script_name}"'
            if needs_async_boot
            else f'python -X utf8 "{script_name}"'
        ),
                "timeout": timeout,
            }
        )

        kept: dict[str, str] = {}
        for rel_path in keep_files:
            node = await dispatch_sandbox_session(
                {"action": "read_file", "sandbox_id": sandbox_id, "path": rel_path}
            )
            if node.get("ok"):
                content = node.get("content")
                if isinstance(content, str) and len(content.encode("utf-8")) <= MAX_KEEP_FILE_BYTES:
                    kept[rel_path] = content

        return {
            "ok": bool(result.get("ok")),
            "tool": TOOL_NAME,
            "sandbox_id": sandbox_id,
            "exit_code": result.get("exit_code"),
            "stdout": result.get("stdout", ""),
            "stderr": result.get("stderr", ""),
            "timed_out": result.get("timed_out", False),
            "files": kept,
            "tool_calls_used": len(prefetched),
            "tool_calls_failed": sum(1 for item in prefetched if not item.get("ok")),
            "live_tool_calls_used": bridge.count if bridge is not None else 0,
            "live_tool_calls_failed": bridge.failed if bridge is not None else 0,
            **_duration(started),
        }
    finally:
        if bridge is not None:
            bridge.stop()
        if owned:
            await dispatch_sandbox_session({"action": "kill", "sandbox_id": sandbox_id})


def _duration(started: float) -> dict[str, Any]:
    return {"duration_ms": int((time.perf_counter() - started) * 1000)}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
