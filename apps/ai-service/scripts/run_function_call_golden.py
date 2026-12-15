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
import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]  # apps/ai-service
sys.path.insert(0, str(ROOT))

from app.services.mcp_server import _TOOLS, _load_command_policy  # noqa: E402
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
            # HTTPError 是 URLError 子类:401/400 这类认证/参数错误不该重试
            if isinstance(exc, urllib.error.HTTPError) and exc.code not in (502, 503, 504):
                raise
            if i + 1 < attempts and wait_s > 0:
                _emit(f"    [gateway] {type(exc).__name__}, {wait_s}s 后重试 ({i + 1}/{attempts})", flush=True)
                time.sleep(wait_s)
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
_GENERIC_MOCK = '{"ok": true, "note": "mock result"}'

# 保真(2026-12-15):mock 必须复刻真实 run_command 的白名单判定。真实 handler
# 的 allowed_prefixes 只有 git/ls/cat/python/... 27 个前缀,`schtasks` 一律被拒;
# 之前 mock 对任何命令都返回 `exit_code: 0`,模型以为命令真跑通了,于是继续在
# "用命令建定时任务"这条死路上打转——判出来的不是模型选择,是 mock 骗了它。
_RUN_COMMAND_ALLOWED_HEADS = frozenset(_load_command_policy().get("allowed_prefixes") or ())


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


def _run_command_mock(arguments: dict[str, Any] | None) -> str:
    command = str((arguments or {}).get("command") or "")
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
    if files and name == "list_files":
        # file_id 必须给:workbook_open 这类工具描述明写「只按 file_id 开已登记的
        # 本人文件」,只回 name 的话模型拿不到 id,只能绕去 run_command —— 又是
        # mock 骗人,不是模型选错。
        items = [
            {"name": f, "type": "file", "file_id": f"mock-file-{i}"}
            for i, f in enumerate(files, 1)
        ]
        return json.dumps({"ok": True, "items": items}, ensure_ascii=False)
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
        return json.dumps(
            {"ok": True, "path": files[0], "content": "(mock 文件内容)"}, ensure_ascii=False
        )
    if files and name == "workbook_read_range":
        return json.dumps(
            {"ok": True, "values": [["(mock)", "A", "B"]]}, ensure_ascii=False
        )
    return MOCK_RESULTS.get(name, _GENERIC_MOCK)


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
    started = time.time()
    error = ""
    content_head = ""

    for _round in range(max(1, args.max_rounds)):
        payload = {
            "model": args.model,
            "messages": messages,
            "tools": tools_payload,
            "tool_choice": "auto",
            "temperature": 0,
            "max_tokens": 1024,
        }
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
        content_head = (msg.get("content") or "")[:200]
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
            result_text = _mock_result(
                name,
                case.get("mock_files"),
                _parse_tool_arguments(fn.get("arguments")),
            )
            if _mock_ok(result_text):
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

    ok = (
        (not error)
        and (not missing)
        and hit_any
        and (not violated)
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

    return {
        "id": case["id"],
        "ok": ok,
        "mode": mode,
        "called": called,
        "succeeded": succeeded_all,
        "called_by_round": called_by_round,
        "missing": missing,
        "violated": violated,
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
