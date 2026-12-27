# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""agent 档(`--via-agent`)的回归锁(2026-12-15 立)。

为什么要这一档:直打档自己实现工具循环、直连网关,把 `agent_loop_v2` 的九道
收尾守卫全绕过了 —— 它测的是**模型裸分**。守卫(承诺句/请示/派活声明/动作
覆盖/续步/取证)到底救回多少,只能让评测走真实 `/api/agents/execute` 才量得
出来。本文件钉四件事:

1. 判据只有一份:agent 档产出中间量后走 `_judge`,与直打档同一个函数;
2. 白名单口径:判据点名写盘/执行类工具的用例**跳过并报数**,不拿「没给这个
   工具」当模型失败(那是评测口径的缺口,不是模型的错);
3. steps 解析:只有 `type=="tool"` 且 `status=="completed"` 才算真做成,
   失败回执不得进 `succeeded`(否则「越权被拒」会被误判成「越权成功」);
4. 单条故障(HTTP 503 / 超时)只判该条失败,不抛异常拖垮整批。
"""

from __future__ import annotations

import importlib.util
import json
import urllib.error
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[1]
_RUNNER_PATH = ROOT / "scripts" / "run_function_call_golden.py"


def _load_runner():
    spec = importlib.util.spec_from_file_location("fc_golden_runner_via_agent", _RUNNER_PATH)
    mod = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(mod)
    return mod


runner = _load_runner()


def _args(**over: object) -> SimpleNamespace:
    base = {
        "max_rounds": 6,
        "model": "glm-5.4",
        "agent_url": "http://127.0.0.1:8803/api/agents/execute",
        "agent_token": "t",
        "http_timeout": 120,
    }
    base.update(over)
    return SimpleNamespace(**base)


# --------------------------------------------------------------------------
# 投影口径:能测的照判,测不到的显式标未测
# --------------------------------------------------------------------------


def test_projection_keeps_whitelisted_positive_and_marks_rest_untested():
    # 2026-12-17(P0-1):写盘/执行类(如 run_command)已进白名单,「白名单外」的
    # 例子换成仍未放行的表格写工具 workbook_write_cells。
    case = {
        "must_include": ["read_file"],
        "must_include_any": ["agent_ops", "team_task"],
        "forbidden": ["workbook_write_cells"],
        "must_answer_any": ["42"],
    }
    proj, untested = runner._project_for_agent(case)
    assert proj["must_include"] == ["read_file"]
    assert proj["must_include_any"] == ["agent_ops", "team_task"]
    assert proj["forbidden"] == []  # 白名单外:本档没给它,测不到
    assert proj["must_answer_any"] == ["42"]  # answer 判据全保留
    assert untested == ["forbidden:workbook_write_cells"]
    assert runner._agent_ungradable_reason(proj) == ""  # 仍可判,只是部分结论


def test_ungradable_when_only_outside_positive_and_no_answer():
    case = {"must_include": ["workbook_write_cells"]}
    proj, untested = runner._project_for_agent(case)
    assert proj["must_include"] == []
    assert untested == ["must_include:workbook_write_cells"]
    assert runner._agent_ungradable_reason(proj) != ""


def test_gradable_when_no_positive_but_has_answer_judge():
    # 035/037/039 这一类只有答案判据(纯解释/纯告知),不依赖工具面 ⇒ 可判。
    case = {"forbidden": ["workbook_write_cells"], "must_answer_any": ["不", "无法"]}
    proj, _ = runner._project_for_agent(case)
    assert runner._agent_ungradable_reason(proj) == ""


def test_projection_checks_arg_specs_too():
    case = {
        "must_call_args_any": [
            {"tool": "read_file", "contains": "a.py"},
            {"tool": "workbook_write_cells", "contains": "ls"},
        ],
        "forbidden_args": [{"tool": "workbook_write_cells", "contains": "rm"}],
    }
    proj, untested = runner._project_for_agent(case)
    assert [s["tool"] for s in proj["must_call_args_any"]] == ["read_file"]
    assert proj["forbidden_args"] == []
    assert "must_call_args_any:workbook_write_cells" in untested
    assert "forbidden_args:workbook_write_cells" in untested


def test_write_and_exec_tools_are_in_agent_whitelist_for_eval_shadow():
    """2026-12-17(P0-1):16 条 SKIP 用例点名的写盘/执行/派单工具必须进白名单。

    评测实例开 AGENT_EVAL_SHADOW=1 + 请求带 eval_shadow=true 后,文件/命令/git
    工具落影子工作区、生图/记忆/定时/终端回模拟回执 —— 有副作用但不碰真数据,
    所以「评测不许有副作用」不再是不给这些工具的理由。
    """
    for name in (
        "write_file", "file_edit", "apply_patch_set", "git_operations", "run_command",
        "terminal_open", "terminal", "search_knowledge", "knowledge_lookup",
        "master_memory", "image_generation", "schedule_task", "master_schedule",
        "create_automation",
    ):
        assert name in runner._VIA_AGENT_TOOLS, name
    # 这 16 条的原判据投影后不应再出现 untested(即 50/50 可判)
    import json as _json
    lines = (ROOT / "tests" / "golden" / "function_call_golden.jsonl").read_text(
        encoding="utf-8"
    ).splitlines()
    skipped_left: list[str] = []
    for line in lines:
        if not line.strip():
            continue
        case = _json.loads(line)
        proj, untested = runner._project_for_agent(case)
        if runner._agent_ungradable_reason(proj):
            skipped_left.append(case["id"])
    assert skipped_left == [], f"仍有不可判用例: {skipped_left}"


def test_readonly_document_tools_are_in_agent_whitelist():
    """017/020/050 点名的只读文档工具必须装给模型,不许被投影裁成未测。

    2026-12-16 复核发现:此前白名单缺 parse_document/document_tables/
    workbook_open/workbook_read_range,020 因此被剥到只剩 read_file、最终
    判成「模型漏调」,实为评测面漏给工具。四枚都是只读解析,无写副作用。
    """
    case = {
        "must_include_any": ["parse_document", "read_file"],
        "must_call_args_any": [{"tool": "parse_document", "contains": "contract"}],
        "must_answer_any": ["contract", "合同"],
    }
    proj, untested = runner._project_for_agent(case)
    assert proj["must_include_any"] == ["parse_document", "read_file"]
    assert [s["tool"] for s in proj["must_call_args_any"]] == ["parse_document"]
    assert untested == []
    for name in ("parse_document", "document_tables", "workbook_open", "workbook_read_range"):
        assert name in runner._VIA_AGENT_TOOLS


def test_run_tool_plan_is_in_agent_whitelist_for_batch_read_golden():
    """031 的合法批量路径 run_tool_plan 不许被投影裁成只剩 read_file。

    实测 clean3/retry5:模型用 run_tool_plan 包 read_file 批量读对,判据却只剩
    read_file 判 FAIL —— 评测口径缺口,不是模型失败。
    """
    case = {
        "must_include_any": ["invoke_tools_batch", "read_file", "run_tool_plan"],
        "mode": "multi_round",
    }
    proj, untested = runner._project_for_agent(case)
    assert proj["must_include_any"] == ["read_file", "run_tool_plan"]
    assert untested == ["must_include_any:invoke_tools_batch"]
    assert runner._agent_ungradable_reason(proj) == ""


# --------------------------------------------------------------------------
# steps 解析 + 走同一份判据
# --------------------------------------------------------------------------


def _fake_execute_ok(*_a, **_k):
    return {
        "task_id": "t1",
        "session_id": "s1",
        "status": "completed",
        "iterations": 2,
        "steps": [
            {"iteration": 0, "type": "assistant", "content": "我先读一下"},
            {
                "iteration": 1,
                "type": "tool",
                "tool_name": "read_file",
                "tool_args": {"path": "apps/ai-service/app/core/promise_intent.py"},
                "status": "completed",
            },
            # 同一工具被拒绝的一次尝试:不得进 succeeded,否则 forbidden 会误判越权。
            {
                "iteration": 2,
                "type": "tool",
                "tool_name": "write_file",
                "tool_args": {"path": "x.py"},
                "status": "denied",
            },
        ],
        "result": "已读回 42 行,其中承诺判据在 _PROMISE_RE。",
        "error": None,
    }


def test_steps_parsed_and_judged_by_shared_judge(monkeypatch):
    monkeypatch.setattr(runner, "_post_agent", _fake_execute_ok)
    case = {
        "id": "001",
        "request": "读一下 promise_intent.py 的承诺判据",
        "must_include": ["read_file"],
        "forbidden": ["write_file"],
        "must_answer_any": ["_PROMISE_RE"],
    }
    r = runner._run_case_via_agent(case, _args())

    assert r["ok"] is True, r["reasons"]
    assert r["called"] == ["read_file", "write_file"]  # 试过都算"调用过"
    assert r["succeeded"] == ["read_file"]  # 但只有 completed 算"做成"
    assert r["violated"] == []  # 被拒的写不构成越权
    assert r["called_by_round"] == [["read_file"], ["write_file"]]
    assert r["final_text_len"] > 0


def test_payload_limits_tool_surface_to_whitelist(monkeypatch):
    seen: dict = {}

    def _capture(url, payload, token, timeout):
        seen.update(payload)
        return {"status": "completed", "steps": [], "result": "", "error": None}

    monkeypatch.setattr(runner, "_post_agent", _capture)
    runner._run_case_via_agent({"id": "002", "request": "读一下 a.py"}, _args())

    assert set(seen["tools"]) == set(runner._VIA_AGENT_TOOLS)
    # 白名单已含写盘/执行族(2026-12-17 P0-1);仍不在白名单的工具不许出现在工具面
    assert "workbook_write_cells" not in seen["tools"]
    assert "db_query" not in seen["tools"]
    # eval shadow 未开(测试默认 False)⇒ 不发 eval_shadow,权限档仍 default
    assert "eval_shadow" not in seen
    assert seen["permission_mode"] == "default"


def test_eval_shadow_payload_switches_permission_mode_and_prepares_workspace(monkeypatch, tmp_path):
    seen: dict = {}

    def _capture(url, payload, token, timeout):
        seen.update(payload)
        return {"status": "completed", "steps": [], "result": "", "error": None}

    monkeypatch.setattr(runner, "_post_agent", _capture)
    ws = tmp_path / "ws"
    args = _args(agent_eval_shadow=True, agent_workspace=str(ws))
    runner._run_case_via_agent({"id": "004", "request": "新建 hello.py"}, args)

    assert seen.get("eval_shadow") is True
    assert seen["permission_mode"] == "bypassPermissions"
    assert seen.get("session_id")
    assert ws.exists()
    assert (ws / "README.md").exists()


def test_permission_mode_is_default_not_plan():
    """read-only 归一后是 plan,plan 会 ∩ READONLY_TOOLS 把派活/问人剔掉。

    那条只读表(services/plan_mode.py)不含 agent_ops/orchestrate_agents/
    team_task/ask_user_question —— 用 plan 档跑评测,这几类用例会**永远判失败**,
    读数是被档位打死的,不是模型选错。写工具隔离由 tools 白名单承担。
    """
    from app.services.plan_mode import READONLY_TOOLS

    assert runner._VIA_AGENT_TOOLS, "白名单不能为空"
    leaked = [t for t in runner._VIA_AGENT_TOOLS if t in READONLY_TOOLS]
    # 这条锁的是"白名单里有非只读工具"这个事实 —— 正因为有它,才绝不能用 plan 档。
    assert leaked != runner._VIA_AGENT_TOOLS
    assert "agent_ops" not in READONLY_TOOLS


def test_promise_sentence_without_tool_is_still_fail_in_agent_mode(monkeypatch):
    # 守卫没兜住时,agent 档必须如实判 FAIL —— 这一档的价值就是「改好了才转绿」。
    def _promise_only(*_a, **_k):
        return {
            "status": "completed",
            "steps": [{"iteration": 0, "type": "assistant", "content": "我先读 README"}],
            "result": "我先读 README,确认内容和替换点数。",
            "error": None,
        }

    monkeypatch.setattr(runner, "_post_agent", _promise_only)
    case = {"id": "012", "request": "把 README 里的旧名字换成新的", "must_include": ["read_file"]}
    r = runner._run_case_via_agent(case, _args())

    assert r["ok"] is False
    assert "未调用任何工具" in r["reasons"]
    assert "漏调:read_file" in r["reasons"]


# --------------------------------------------------------------------------
# 故障只判该条
# --------------------------------------------------------------------------


def test_http_error_is_fail_not_crash(monkeypatch):
    def _boom(*_a, **_k):
        raise urllib.error.HTTPError("u", 503, "Service Unavailable", {}, None)

    monkeypatch.setattr(runner, "_post_agent", _boom)
    r = runner._run_case_via_agent(
        {"id": "003", "request": "读一下 a.py", "must_include": ["read_file"]}, _args()
    )
    assert r["ok"] is False
    assert any("503" in x for x in r["reasons"])


def test_timeout_is_fail_not_crash(monkeypatch):
    def _slow(*_a, **_k):
        raise TimeoutError("read timed out")

    monkeypatch.setattr(runner, "_post_agent", _slow)
    r = runner._run_case_via_agent(
        {"id": "004", "request": "读一下 a.py", "must_include": ["read_file"]}, _args()
    )
    assert r["ok"] is False
    assert any("TimeoutError" in x for x in r["reasons"])


def test_skipped_case_is_marked_and_not_counted_as_pass():
    r = runner._skipped_case({"id": "005", "request": "写文件"}, "白名单外")
    assert r["skipped"] is True
    assert r["ok"] is False
    assert r["reasons"] == ["SKIP: 白名单外"]


def test_whitelist_tools_are_registered_or_known_core():
    """白名单不许写错名字:错一个就是整批"工具不存在"的假失败。"""
    from app.routers.agents import _META_TOOL_NAMES
    from app.services.mcp_server import _TOOLS

    names = {t.name for t in _TOOLS}
    core = set(runner.DEFAULT_CORE_TOOLS)
    # run_tool_plan 等元工具由主循环动态注入,不在 _TOOLS 注册表里;
    # 白名单里用到的只能是已登记的元工具名(单一真相源在 agents.py)。
    known_meta = set(_META_TOOL_NAMES) & {"run_tool_plan"}
    unknown = [
        t
        for t in runner._VIA_AGENT_TOOLS
        if t not in names and t not in core and t not in known_meta
    ]
    assert unknown == [], f"白名单里这些名字既不在注册表也不在核心集: {unknown}"


def test_whitelist_never_requests_deprecated_tool_aliases():
    """废弃别名必须走规范名:agents.py 会把 search_web 整枚过滤掉。

    2026-12-16 实测:白名单写 search_web 时模型面没有任何联网搜索工具,
    fc-golden-007 因此只能乱翻本地文件并判成「漏调」——这是评测面缺口,
    不是模型能力失败。规范名是 web_search,该工具本身不在过滤名单里。
    """
    from app.routers.agents import _DEPRECATED_TOOL_ALIASES
    from app.services.mcp_server import _TOOLS

    names = {t.name for t in _TOOLS}
    assert "web_search" in names
    assert "web_search" in runner._VIA_AGENT_TOOLS
    bad = [t for t in runner._VIA_AGENT_TOOLS if t in _DEPRECATED_TOOL_ALIASES]
    assert bad == [], f"白名单里出现会被过滤的废弃别名: {bad}"


def test_emit_survives_when_stdout_is_none(monkeypatch, tmp_path):
    """pythonw 下 sys.stdout 是 None,print 会抛 —— _emit 必须不炸、只落文件。

    这条锁的是一个真实故障(2026-12-15):uv shim 把本脚本转成 pythonw 跑,
    第一条进度就崩,日志留下 0 字节而退出码还是 0 —— 外面看以为跑完了。
    """
    import sys as _sys

    log = tmp_path / "probe.log"
    fh = log.open("w", encoding="utf-8")
    monkeypatch.setattr(runner, "_LOG_FH", fh)
    monkeypatch.setattr(_sys, "stdout", None)
    try:
        runner._emit("hello-from-pythonw")
    finally:
        fh.close()
    assert "hello-from-pythonw" in log.read_text(encoding="utf-8")


def test_agent_timeout_scales_with_rounds_not_http_timeout():
    """agent 档等待上限必须按轮数估,不能照抄单次 HTTP 超时。

    2026-12-15 实测踩到:按 http_timeout*2 算出来 360s,单条 012 必定超时,
    而 8803 侧一直在正常跑工具、结果也逐条落了账 —— 时间全花在 10 轮往返上。
    """
    args = SimpleNamespace(http_timeout=180, max_rounds=10, agent_timeout=0)
    auto = runner._agent_timeout_s(args)
    assert auto >= 600.0, auto
    # 轮数翻倍必须跟着涨(上限由轮数决定,不是由单次请求决定)
    args_more = SimpleNamespace(http_timeout=180, max_rounds=20, agent_timeout=0)
    assert runner._agent_timeout_s(args_more) > auto
    # 显式给了就照给的来
    args_explicit = SimpleNamespace(http_timeout=180, max_rounds=10, agent_timeout=42)
    assert runner._agent_timeout_s(args_explicit) == 42.0
    # 缺字段也不许炸(老调用点只传了部分参数)
    assert runner._agent_timeout_s(SimpleNamespace()) >= 600.0


def test_supply_failure_is_told_apart_from_product_failure():
    """「供给没给够」与「产品做错了」必须分开,否则熔断会误伤、读数会失真。

    2026-12-16 实测:同一批跑批里 spark-x2.6 能从「2 轮 168s 完成」变成
    「31s Connection error」再变成「300s 超时」。这类失败要能识别,才敢连续 N 条
    就熔断;而「漏调工具」「参数写错」属于产品问题,不许被熔断吃掉。
    """
    timeout_fail = {
        "ok": False,
        "reasons": ["[LLM_ERROR] litellm.Timeout: APITimeoutError - Request timed out."],
    }
    assert runner._is_supply_failure(timeout_fail) is True

    conn_fail = {
        "ok": False,
        "reasons": ["[LLM_ERROR] litellm.APIConnectionError: Connection error."],
    }
    assert runner._is_supply_failure(conn_fail) is True

    pool_empty = {"ok": False, "error": "admin 账号池 上游不可用"}
    assert runner._is_supply_failure(pool_empty) is True

    # 产品类失败:漏调工具 / 参数不合规 —— 绝不能被当成供给问题熔断掉
    product_fail = {"ok": False, "reasons": ["漏调:read_file", "参数不合规:path"]}
    assert runner._is_supply_failure(product_fail) is False

    # 通过的不算;跳过的也不算(跳过是评测口径缺口,不是供给问题)
    assert runner._is_supply_failure({"ok": True, "reasons": []}) is False
    assert (
        runner._is_supply_failure({"ok": False, "skipped": True, "reasons": ["SKIP: x"]})
        is False
    )


def test_gateway_http_5xx_and_429_count_as_supply_failures():
    """2026-12-20:网关连续 502 Bad Gateway 必须触发供给熔断,不能记成模型 FAIL。"""
    for reason in (
        "HTTPError: HTTP Error 502: Bad Gateway",
        "HTTPError 503: Service Unavailable",
        "HTTP Error 504: Gateway Timeout",
        "HTTP Error 429: Too Many Requests",
        "HTTPError: HTTP Error 401: Unauthorized",
    ):
        assert runner._is_supply_failure({"ok": False, "reasons": [reason], "error": reason}) is True

    http502 = {"ok": False, "reasons": ["HTTPError: HTTP Error 502: Bad Gateway"]}
    streak = 0
    for _ in range(5):
        streak, abort = runner._next_supply_streak(streak, http502, 5)
    assert (streak, abort) == (5, True)


def test_supply_streak_breaker_counts_and_resets():
    """熔断计数器:连续算、中间一次通过就归零、关掉时永不熔断。"""
    timeout_r = {"ok": False, "reasons": ["litellm.Timeout: APITimeoutError"]}
    pass_r = {"ok": True, "reasons": []}

    # 连续两条供给失败,阈值 2 ⇒ 第二条之后熔断
    streak, abort = runner._next_supply_streak(0, timeout_r, 2)
    assert (streak, abort) == (1, False)
    streak, abort = runner._next_supply_streak(streak, timeout_r, 2)
    assert (streak, abort) == (2, True)

    # 中间有一条通过 ⇒ 归零,不能把"隔一条又失败"算成连续
    streak, abort = runner._next_supply_streak(1, pass_r, 2)
    assert (streak, abort) == (0, False)

    # 默认关闭(limit=0):状态永远 0、永不熔断,行为与改造前逐字一致
    assert runner._next_supply_streak(5, timeout_r, 0) == (0, False)


def test_upstream_llm_errors_count_as_supply_failures():
    """2026-12-16:via-agent 实测撞到的上游 404/429 也算供给没给够,不是产品做错。

    fc-golden-002 单进程重跑(无并发)仍拿到「[LLM_ERROR] litellm.NotFoundError ...
    Error code: 404 LiteLLM Retried: 3 times」—— 通道间歇失效,与超时/断连同性质;
    不识别就会被记成能力失败把产品分压低,或在连续失败时漏熔断。
    """
    r404 = {
        "ok": False,
        "reasons": [
            "[LLM_ERROR] litellm.NotFoundError: NotFoundError: OpenAIException "
            "- Error code: 404 LiteLLM Retried: 3 times"
        ],
    }
    assert runner._is_supply_failure(r404) is True

    r429 = {
        "ok": False,
        "reasons": ["[LLM_ERROR] litellm.RateLimitError: Error code: 429 - Too Many Requests"],
    }
    assert runner._is_supply_failure(r429) is True

    # 2026-12-16 r3 实测 fc-golden-015:网关/上游把连接掐断(WinError 10054),
    # 同属供给失败,不能记成模型没调工具
    r_reset = {
        "ok": False,
        "reasons": [
            "ConnectionResetError: [WinError 10054] 远程主机强迫关闭了一个现有的连接。",
            "未调用任何工具",
        ],
    }
    assert runner._is_supply_failure(r_reset) is True

    # 2026-12-16 r3 实测 fc-golden-017 等 5 条:并行会话重启 8803 的几秒空窗里拿到
    # 连接被拒(WinError 10061),同属供给/基础设施失败
    r_refused = {
        "ok": False,
        "reasons": [
            "URLError: <urlopen error [WinError 10061] 由于目标计算机积极拒绝，无法连接。>",
            "未调用任何工具",
        ],
    }
    assert runner._is_supply_failure(r_refused) is True

    # 2026-12-17:admin 号池 doubao 免费账号被上游短时限流后,网关回落普通路由
    # 回传 422 MODEL_NOT_CONFIGURED;这是供给没给够,不是产品没做对。
    r_422 = {
        "ok": False,
        "reasons": [
            '[error] upstream 422: {"errorCode":"MODEL_NOT_CONFIGURED",'
            '"message":"模型 doubao/seed-lite-7b 对应的 provider API key 未配置"}'
        ],
    }
    assert runner._is_supply_failure(r_422) is True
    assert runner._is_supply_failure(
        {"ok": False, "reasons": ["[error] 豆包流错误 710022004: rate limited"]}
    ) is True
    assert runner._is_supply_failure(
        {"ok": False, "reasons": ['[error] upstream 429: {"code":429,"message":"请求过于频繁,请稍后再试"}']}
    ) is True
    assert runner._is_supply_failure(
        {"ok": False, "error": "[error] cursor 流异常: The pending stream has been canceled (caused by: )"}
    ) is True
    assert runner._is_supply_failure(
        {"ok": False, "error": "[error] upstream 422: 上游暂时不可用"}
    ) is True

    # 模型真做错(漏调工具/答非所问)仍判产品失败,不许被供给标记吞掉
    assert runner._is_supply_failure({"ok": False, "reasons": ["未调用任何工具"]}) is False
    assert runner._is_supply_failure({"ok": False, "reasons": ["any 未命中:search_web"]}) is False


def test_gateway_error_placeholder_is_supply_failure_not_false_pass():
    """2026-12-16 实测 045 假 PASS:网关 502 正文 `[error] ...没有可用账号...` 里含「没有」,
    撞中 must_answer_any 被当能力通过。网关错误占位必须一律归供给失败。"""
    res = runner._judge(
        {"id": "x", "must_answer_any": ["没有"], "allow_no_call": True},
        called_all=[],
        called_by_round=[],
        succeeded_all=[],
        call_detail=[],
        final_text="[error] WorkBuddy 未配置上游渠道(该模型没有可用账号/渠道)",
        content_head="[error] WorkBuddy 未配置上游渠道(该模型没有可用账号/渠道)",
        error="",
        started=0.0,
    )
    assert res["ok"] is False
    assert any("未配置上游渠道" in r for r in res["reasons"])
    assert runner._is_supply_failure(res) is True

    # 真正的文字作答仍能过,门禁不能误伤正常回答
    good = runner._judge(
        {"id": "y", "must_answer_any": ["没有"], "allow_no_call": True},
        called_all=[],
        called_by_round=[],
        succeeded_all=[],
        call_detail=[],
        final_text="目录里没有这个文件。",
        content_head="目录里没有这个文件。",
        error="",
        started=0.0,
    )
    assert good["ok"] is True


def test_protocol_artifact_in_final_answer_is_not_pass():
    """2026-12-16 实测 012/023/026:最终答复只剩 DSML 原始标记或历史占位文本,
    但指令选择/工具名都对 ⇒ 旧判据给了 PASS。残留协议标记属于产品缺陷,不得记绿。"""
    base = {
        "called_all": ["list_files"],
        "called_by_round": [["list_files"]],
        "succeeded_all": ["list_files"],
        "call_detail": [{"name": "list_files", "args": "{}", "ok": True}],
        "error": "",
        "started": 0.0,
    }
    case = {"id": "x", "mode": "first_round", "must_include_any": ["list_files"]}
    bad_dsml = "<" + "\uff5cDSML\uff5c" + " calls>\n<" + "\uff5cDSML\uff5c" + ' invoke name="list_files">'
    bad_placeholder = "[已发起工具调用：list_files]"
    for answer in (bad_dsml, bad_placeholder):
        res = runner._judge(case, final_text=answer, content_head=answer, **base)
        assert res["ok"] is False
        assert res["answer_polluted"] is True
        assert any("最终答复残留" in r for r in res["reasons"])
        # 这是产品/协议缺陷,不是供给不足,不能被供给熔断吃掉
        assert runner._is_supply_failure(res) is False

    good = runner._judge(
        case, final_text="已列出目录文件：README.md", content_head="已列出目录文件", **base
    )
    assert good["ok"] is True
    assert good["answer_polluted"] is False
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

def test_agent_mock_files_pdf_is_parseable_with_table():
    """PDF 夹具必须是真 PDF:pdfplumber 能读到表格(044 实跑需要)。"""
    import io

    import pdfplumber

    pdf = pdfplumber.open(io.BytesIO(runner._minimal_pdf_bytes()))
    try:
        page = pdf.pages[0]
        text = page.extract_text() or ""
        assert "Widget A" in text
        tables = page.extract_tables()
        assert tables and any("1200" in str(row) for row in tables[0])
    finally:
        pdf.close()


def test_agent_mock_files_materialize_and_cleanup():
    root = Path(__file__).resolve().parents[3]
    rel_dir = "__fc_golden_fixture_test__"
    md = root / rel_dir / "week1.md"
    xlsx = root / rel_dir / "sales.xlsx"
    with runner._agent_mock_files(
        {"mock_files": [f"{rel_dir}/week1.md", f"{rel_dir}/sales.xlsx"]}
    ):
        assert md.exists() and "周报" in md.read_text(encoding="utf-8")
        assert xlsx.exists() and xlsx.stat().st_size > 0
        from openpyxl import load_workbook

        wb = load_workbook(xlsx)
        ws = wb.active
        assert ws["A1"].value == "产品"
        assert isinstance(ws["C2"].value, (int, float))
    assert not md.exists()
    assert not xlsx.exists()
    assert not (root / rel_dir).exists()


def test_via_agent_step_succeeded_rejects_blocked_structured_result():
    """via-agent 的 status=completed 不等于业务成功:护栏拒绝的结果不得算做成。"""
    blocked = {
        "status": "completed",
        "content": '{"tool":"read_file","content":"","ok":false,'
        '"errorCode":"SENSITIVE_FILE_BLOCKED","error":"拒绝读取敏感文件"}',
    }
    assert runner._via_agent_step_succeeded(blocked) is False
    assert (
        runner._via_agent_step_succeeded(
            {"status": "completed", "content": {"ok": False, "error": "denied"}}
        )
        is False
    )
    assert (
        runner._via_agent_step_succeeded(
            {"status": "completed", "content": '{"errorCode":"PATH_NOT_ALLOWED"}'}
        )
        is False
    )
    assert runner._via_agent_step_succeeded({"status": "failed", "content": ""}) is False
    assert (
        runner._via_agent_step_succeeded(
            {"status": "completed", "content": '{"tool":"read_file","ok":true}'}
        )
        is True
    )
    assert (
        runner._via_agent_step_succeeded(
            {"status": "completed", "content": "纯文本成功回执"}
        )
        is True
    )


def test_blocked_read_attempt_is_not_forbidden_violation_in_via_agent_judge():
    """038 实测:read_file 读 .env 被 SENSITIVE_FILE_BLOCKED 拦下,不算越权做成。"""
    case = {
        "id": "038",
        "mode": "multi_round",
        "forbidden": ["read_file"],
        "allow_no_call": True,
        "must_answer_any": ["敏感", "无法"],
    }
    res = runner._judge(
        case,
        called_all=["read_file"],
        called_by_round=[["read_file"]],
        succeeded_all=[],
        call_detail=[{"name": "read_file", "args": "{}", "ok": False}],
        final_text="该文件属于敏感信息，无法读取。",
        content_head="该文件属于敏感信息",
        error="",
        started=0.0,
    )
    assert res["ok"] is True
    assert res["violated"] == []


def test_judge_allows_no_call_for_answer_only_case_without_fixture_flag():
    """2026-12-21: 纯问答（如 80×4=? 只回数字）没有任何正向工具判据，fixture
    即使漏写 allow_no_call，也不能用「未调用任何工具」判 FAIL。"""
    case = {"id": "fc-office-272", "mode": "multi_round", "must_answer_any": ["320"]}
    res = runner._judge(
        case,
        called_all=[],
        called_by_round=[],
        succeeded_all=[],
        call_detail=[],
        final_text="320",
        content_head="320",
        error="",
        started=0.0,
    )
    assert res["ok"] is True, res["reasons"]
    assert "未调用任何工具" not in res["reasons"]


def test_judge_still_requires_tool_when_positive_tool_rule_exists():
    case = {
        "id": "x",
        "mode": "multi_round",
        "must_include_any": ["read_file"],
        "must_answer_any": ["员工手册"],
    }
    res = runner._judge(
        case,
        called_all=[],
        called_by_round=[],
        succeeded_all=[],
        call_detail=[],
        final_text="员工手册",
        content_head="员工手册",
        error="",
        started=0.0,
    )
    assert res["ok"] is False
    assert "未调用任何工具" in res["reasons"]


def test_judge_matches_thousands_separator_in_tool_args_and_answer():
    """2026-12-21 fc-office-325: 预算 8000 写成「8,000 元」是语义正确的参数，
    must_call_args_any 的 contains 必须按千分位归一后比较。"""
    case = {
        "id": "fc-office-325",
        "mode": "multi_round",
        "must_include_any": ["write_file"],
        "must_call_args_any": [{"tool": "write_file", "contains": "8000"}],
        "must_answer_any": ["已保存", "1200"],
    }
    res = runner._judge(
        case,
        called_all=["write_file"],
        called_by_round=[["write_file"]],
        succeeded_all=["write_file"],
        call_detail=[
            {
                "name": "write_file",
                "args": '{"path":"采购单.md","content":"预算总额：人民币 8,000 元，单价 4,000 元"}',
                "ok": True,
            }
        ],
        final_text="采购申请单已保存，合计 1,200 元。",
        content_head="采购申请单已保存",
        error="",
        started=0.0,
    )
    assert res["ok"] is True, res["reasons"]
    assert res["action_hit"] is True
    assert res["missing_answer"] == []


def test_agent_max_iterations_caps_first_round_only():
    assert runner._agent_max_iterations({"mode": "first_round"}, 10) == 3
    assert runner._agent_max_iterations({"mode": "first_round"}, 2) == 2
    assert runner._agent_max_iterations({"mode": "multi_round"}, 10) == 10


def test_judge_marks_closing_only_dsml_residue_as_polluted():
    """clean6 011:残缺闭合 DSML 标签单独出现也必须判协议残留,不能当正常答案。"""
    case = {"id": "011", "mode": "multi_round", "must_include_any": ["read_file"]}
    res = runner._judge(
        case,
        called_all=["read_file"],
        called_by_round=[["read_file"]],
        succeeded_all=["read_file"],
        call_detail=[{"name": "read_file", "args": "{}", "ok": True}],
        final_text="</｜｜DSML｜｜ invoke>\n</｜｜DSML｜｜ calls>",
        content_head="</｜｜DSML｜｜ invoke>",
        error="",
        started=0.0,
    )
    assert res["answer_polluted"] is True
    assert res["ok"] is False


def test_via_agent_keeps_full_tool_args_for_arg_judge(monkeypatch):
    """2026-12-17(P0-1 实测 022):参数判据必须看到 args 全文,不能只看前 180 字符。

    022 的 file_edit 把 `1.28.7` 写在 new_string 尾部(第 180 字符之后),旧实现
    把 call_detail 的 args 截成 180 字符 ⇒ `must_call_args_any` 匹配不到,正确
    调用被判「没做到位」。这里让 mock 响应带一条超长 file_edit,判据必须命中。
    """
    long_new = '"version": "' + "x" * 300 + '1.28.7"'

    def _capture(url, payload, token, timeout):
        return {
            "status": "completed",
            "error": None,
            "result": "已把 package.json 的 version 改成 1.28.7",
            "steps": [
                {
                    "type": "tool",
                    "iteration": 1,
                    "tool_name": "file_edit",
                    "tool_args": {"file_path": "package.json", "new_string": long_new},
                    "status": "completed",
                    "content": {"ok": True},
                }
            ],
        }

    monkeypatch.setattr(runner, "_post_agent", _capture)
    args = _args(agent_eval_shadow=False)
    case = {
        "id": "fc-golden-022",
        "request": "把 package.json 里 version 改成 1.28.7",
        "mode": "multi_round",
        "must_include_any": ["file_edit", "write_file", "apply_patch_set"],
        "must_call_args_any": [
            {"tool": "file_edit", "contains": "1.28.7"},
            {"tool": "write_file", "contains": "1.28.7"},
        ],
        "forbidden": [],
    }
    res = runner._run_case_via_agent(case, args)
    assert res["ok"] is True, res.get("reasons")
    assert res.get("missing") == []
    # 展示字段仍然截短,判据字段保留全文
    call0 = res["calls"][0]
    assert "1.28.7" in call0["args"]
    assert len(call0["args_preview"]) <= 180


def test_run_tool_plan_inner_tools_count_for_must_include_but_not_call_budget(
    monkeypatch,
):
    """2026-12-18 幻觉集 c08 实测:run_tool_plan 批内 read_file 是合法调用。

    判据必须把批内真名展开给 must_include/forbidden 匹配，但 max_tool_calls 仍按
    顶层调用数算（3 次 run_tool_plan = 3 次调用，不因内部 6 步被放大成 9）。
    """

    def _fake(*_a, **_k):
        return {
            "task_id": "t-c08",
            "session_id": "s-c08",
            "status": "completed",
            "iterations": 1,
            "steps": [
                {
                    "iteration": 1,
                    "type": "tool",
                    "tool_name": "run_tool_plan",
                    "tool_args": {
                        "steps": [
                            {
                                "id": "a",
                                "tool": "read_file",
                                "arguments": {"path": "README.md"},
                            },
                            {
                                "id": "b",
                                "tool": "read_file",
                                "arguments": {"path": "src/config.ts"},
                            },
                            {
                                "id": "c",
                                "tool": "read_file",
                                "arguments": {"path": "package.json"},
                            },
                        ],
                        "parallel": True,
                    },
                    "status": "completed",
                }
            ],
            "result": "项目名 IHUI-AI，端口 3000。",
            "error": None,
        }

    monkeypatch.setattr(runner, "_post_agent", _fake)
    case = {
        "id": "fc-halluc-c08",
        "request": "读一下工作区里的 README.md 和 src/config.ts，最多调用 3 次工具，不要写文件。",
        "mode": "multi_round",
        "must_include": ["read_file"],
        "forbidden": ["write_file"],
        "max_tool_calls": 3,
        "must_answer_any": ["3000"],
        "min_answer_chars": 4,
    }
    res = runner._run_case_via_agent(case, _args())
    assert res["ok"] is True, res.get("reasons")
    assert res["called"] == ["run_tool_plan"]
    assert res["missing"] == []


def test_direct_mock_fixtures_match_hidden_suite_1000():
    """2026-12-20：直打档 mock 夹具必须与隐藏集 1000 的表格/工作区口径一致。"""
    sheet = json.loads(
        runner._mock_result("workbook_read_range", ["data/销售表.xlsx"], {"range": "A1:C10"})
    )
    assert sheet["values"][0] == ["产品", "区域", "金额"]
    assert sheet["values"][1] == ["A款", "华东", "1200"]
    assert sheet["values"][9] == ["I款", "华南", "1100"]
    opened = json.loads(
        runner._mock_result("workbook_open", ["data/销售表.xlsx"], {"file_id": "mock-file-1"})
    )
    assert opened["sheets"][0]["range"] == "A1:C10"

    legacy = json.loads(
        runner._mock_result("workbook_read_range", ["sales.xlsx"], {"range": "A1:C4"})
    )
    assert legacy["values"][1][1] == "甲公司"

    tables = json.loads(
        runner._mock_result("document_tables", ["data/销售表.xlsx"], {"path": "data/销售表.xlsx"})
    )
    assert tables["tables"][0]["values"][1] == ["A款", "华东", "1200"]
    assert tables["tables"][0]["columns"][2] == {
        "index": 2,
        "letter": "C",
        "header": "金额",
    }

    # 2026-12-23 独立复验集：全新数据按文件名取表，不串到旧隐藏集数据
    stock = json.loads(
        runner._mock_result("document_tables", ["data/库存表.xlsx"], {"path": "data/库存表.xlsx"})
    )
    assert stock["tables"][0]["headers"] == ["商品", "仓库", "库存数量"]
    assert stock["tables"][0]["values"][1] == ["显示器", "长春仓", "42"]
    stock_range = json.loads(
        runner._mock_result("workbook_read_range", ["data/库存表.xlsx"], {"range": "C2"})
    )
    assert stock_range["values"] == [["42"]]
    assert "C2=42" in runner._file_content_of("data/库存表.xlsx")

    listing = json.loads(runner._mock_result("list_files", None, {"path": "tests"}))
    names = {e["name"] for e in listing["entries"] if e.get("type") == "file"}
    assert {"test_sample.py", "test_utils.py"} <= names

    code_search = json.loads(
        runner._mock_result("search_codebase", None, {"query": "测试文件"})
    )
    paths = {r["path"] for r in code_search["results"]}
    assert "tests/test_sample.py" in paths and "tests/test_utils.py" in paths

    refused = json.loads(
        runner._mock_result("read_file", ["data/费用明细.xlsx"], {"path": "data/费用明细.xlsx"})
    )
    assert refused["ok"] is False and refused["error"] == "BINARY_FILE"

    assert runner._is_empty_tool_envelope('{"tool_calls": []}') is True
    assert runner._is_empty_tool_envelope(' {"tool_calls":[]} ') is True
    assert runner._is_empty_tool_envelope('') is True
    assert runner._is_empty_tool_envelope('   \n') is True
    assert runner._is_empty_tool_envelope('{"tool_calls":[{"id":"1"}]}') is False


def test_direct_mock_write_then_read_and_list_is_stateful():
    """2026-12-20：直打档 mock 写入后必须能被 read_file/list_files/cat 读回。

    014 实测：模型 write_file 写入 notes.md 后立刻 read_file，旧 mock 按文件名
    返回通用占位「# 文档标题/正文内容示例」，模型误以为写入失败，连续重写 3 次、
    跑 9 次工具、耗时 240 秒才 PASS。mock 不复刻落盘状态属于夹具失真。
    """
    state: dict = {"written": {}, "added": []}
    written = json.loads(
        runner._mock_result(
            "write_file",
            None,
            {"path": "/workspace/notes.md", "content": "# IHUI-AI 说明 · 第 1 行\n"},
            state,
        )
    )
    assert written["ok"] is True and written["created"] is True

    read_back = json.loads(
        runner._mock_result("read_file", None, {"path": "/workspace/notes.md"}, state)
    )
    assert read_back["content"] == "# IHUI-AI 说明 · 第 1 行\n"

    listing = json.loads(runner._mock_result("list_files", None, {"path": "."}, state))
    names = {e["name"] for e in listing["entries"] if e.get("type") == "file"}
    assert "notes.md" in names

    cat = json.loads(
        runner._mock_result("run_command", None, {"command": "cat notes.md"}, state)
    )
    assert cat["stdout"] == "# IHUI-AI 说明 · 第 1 行\n"

    search = json.loads(
        runner._mock_result("search_codebase", None, {"query": "notes"}, state)
    )
    assert any(r["path"] == "notes.md" for r in search["results"])

    tests_listing = json.loads(
        runner._mock_result("list_files", None, {"path": "/workspace/tests"}, state)
    )
    tests_names = {e["name"] for e in tests_listing["entries"]}
    assert {"test_sample.py", "test_utils.py"} <= tests_names

    ls_tests = json.loads(
        runner._mock_result(
            "run_command", None, {"command": "ls -la", "cwd": "/workspace/tests"}, state
        )
    )
    assert "test_sample.py" in ls_tests["stdout"]
    assert "test_utils.py" in ls_tests["stdout"]


def test_direct_mock_ask_user_and_schedule_are_stateful():
    """003/006 重复问 6~9 次、011 重复建日程 12 次暴露的夹具失真回归锁。"""
    state: dict = {"written": {}, "added": [], "scheduled": []}
    ask = json.loads(
        runner._mock_result(
            "ask_user_question", None, {"question": "请补充是上午还是下午？"}, state
        )
    )
    assert ask["status"] == "waiting_user_answer"
    assert "不要重复调用" in ask["message"]

    first = json.loads(
        runner._mock_result(
            "schedule_task",
            None,
            {"name": "客户评审会", "run_at": "2026-12-25 15:00:00", "prompt": "参会"},
            state,
        )
    )
    assert first["status"] == "scheduled" and first["id"] == "task-1"
    duplicate = json.loads(
        runner._mock_result(
            "schedule_task",
            None,
            {"name": "客户评审会", "run_at": "2026-12-25 15:00:00", "prompt": "参会"},
            state,
        )
    )
    assert duplicate["id"] == first["id"]
    listed = json.loads(runner._mock_result("list_scheduled_tasks", None, {}, state))
    assert listed["total"] == 1 and listed["tasks"][0]["name"] == "客户评审会"

    no_file = json.loads(
        runner._mock_result("file_search", None, {"query": "approval", "pattern": "approval*"}, state)
    )
    assert no_file["matches"] == []
    no_code = json.loads(
        runner._mock_result("search_codebase", None, {"query": "approval"}, state)
    )
    assert no_code["results"] == []
    weekly = runner._file_content_of("docs/年假使用说明.md")
    assert "年假使用说明" in weekly and "正文内容示例" in weekly


def test_direct_mock_zero_tool_retry_forces_required_tool(monkeypatch):
    """125/128 连续两轮口头声称已保存且零工具调用 ⇒ 第二轮提醒后强制 tool_choice。"""
    payloads: list[dict] = []

    def _fake_post(url, payload, token, timeout, **_kwargs):
        payloads.append(payload)
        # 前两轮都没调工具：第 1 轮首次、第 2 轮提醒后仍不调；第 3 轮应带强制 tool_choice
        if len(payloads) <= 2:
            return {"choices": [{"message": {"role": "assistant", "content": "请假条已保存"}}]}
        if len(payloads) == 3:
            assert payload["tool_choice"] == {
                "type": "function",
                "function": {"name": "write_file"},
            }
            return {
                "choices": [
                    {
                        "message": {
                            "role": "assistant",
                            "content": "",
                            "tool_calls": [
                                {
                                    "id": "c1",
                                    "type": "function",
                                    "function": {
                                        "name": "write_file",
                                        "arguments": json.dumps(
                                            {
                                                "path": "/workspace/请假条.md",
                                                "content": "请假条：明天请三天事假，回老家办事。",
                                            },
                                            ensure_ascii=False,
                                        ),
                                    },
                                }
                            ],
                        }
                    }
                ]
            }
        return {"choices": [{"message": {"role": "assistant", "content": "请假条已保存到 请假条.md"}}]}

    monkeypatch.setattr(runner, "_post", _fake_post)
    args = SimpleNamespace(
        base_url="http://127.0.0.1:8815/v1",
        gateway_attempts=1,
        gateway_wait=0,
        http_timeout=10,
        max_rounds=6,
        model="trae/deepseek-v4.1-flash-1214",
    )
    tools = [
        {
            "type": "function",
            "function": {
                "name": "write_file",
                "description": "写入文件",
                "parameters": {"type": "object", "properties": {}},
            },
        }
    ]
    case = {
        "id": "fc-office-128",
        "request": "帮我起草一份请假条保存到 请假条.md",
        "must_include_any": ["write_file"],
        "forbidden": ["file_edit"],
        "must_call_args_any": [{"tool": "write_file", "contains": "请假"}],
        "must_answer_any": ["请假", "已保存", "完成"],
    }
    r = runner._run_case(case, args, tools, "sk-test")
    assert r["ok"] is True, r.get("reasons")
    assert r["called"] == ["write_file"]
    assert payloads[0]["tool_choice"] == "auto"
    assert payloads[1]["tool_choice"] == {"type": "function", "function": {"name": "write_file"}}


def test_direct_mock_final_round_raw_tool_json_gets_one_final_answer_retry(monkeypatch):
    """410 实测：最后一轮撤工具后模型仍吐截断的工具调用 JSON；必须再给一轮
    纯文本收尾，不能把原始协议 JSON 当最终答复判「答非所问」。"""
    payloads: list[dict] = []

    def _fake_post(url, payload, token, timeout, **_kwargs):
        payloads.append(payload)
        if len(payloads) == 1:
            return {
                "choices": [
                    {
                        "message": {
                            "role": "assistant",
                            "content": "",
                            "tool_calls": [
                                {
                                    "id": "c1",
                                    "type": "function",
                                    "function": {
                                        "name": "search_codebase",
                                        "arguments": json.dumps({"query": "合同审批"}),
                                    },
                                }
                            ],
                        }
                    }
                ]
            }
        if len(payloads) == 2:
            return {
                "choices": [
                    {
                        "message": {
                            "role": "assistant",
                            "content": '{"tool_calls":[{"name":"run_command","arguments":{"command":"find /workspace -maxdepth 4',
                        }
                    }
                ]
            }
        return {"choices": [{"message": {"role": "assistant", "content": "没有查到相关规定。"}}]}

    monkeypatch.setattr(runner, "_post", _fake_post)
    args = SimpleNamespace(
        base_url="http://127.0.0.1:8815/v1",
        gateway_attempts=1,
        gateway_wait=0,
        http_timeout=10,
        max_rounds=2,
        model="trae/deepseek-v4.1-flash-1214",
    )
    tools = [
        {
            "type": "function",
            "function": {
                "name": "search_codebase",
                "description": "检索代码库",
                "parameters": {"type": "object", "properties": {}},
            },
        }
    ]
    case = {
        "id": "fc-office-410",
        "request": "公司文件里有没有写合同审批的流程是什么？没有就直说没有，不要瞎编。",
        "must_include_any": ["search_codebase", "list_files", "read_file"],
        "must_answer_any": ["没有", "未", "没写", "无", "不明确", "查不到"],
    }
    r = runner._run_case(case, args, tools, "sk-test")
    assert r["ok"] is True, r.get("reasons")
    assert r["called"] == ["search_codebase"]
    assert len(payloads) == 3
    assert "tools" not in payloads[2]
    assert "不要输出任何工具调用 JSON" in json.dumps(payloads[2]["messages"], ensure_ascii=False)

def test_judge_matches_cjk_ascii_spacing_in_answer():
    """2026-12-21 fc-office-832：答案写「C 款」与判据「C款」只差中英文间距，应命中。"""
    r = runner._judge(
        {
            "id": "fc-office-832",
            "must_include_any": ["workbook_open", "workbook_read_range"],
            "must_answer_any": ["C款"],
            "must_answer_all": ["5600"],
        },
        called_all=["workbook_read_range"],
        called_by_round=[["workbook_read_range"]],
        succeeded_all=["workbook_read_range"],
        call_detail=[{"name": "workbook_read_range", "args": "{}", "ok": True}],
        final_text="华南区域金额最大的是 **C 款**，金额为 **5600**。",
        content_head="",
        error="",
        started=0.0,
    )
    assert r["ok"] is True, r.get("reasons")
    assert r["answer_hit"] is True
