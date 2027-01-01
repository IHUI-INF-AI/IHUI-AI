# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""WorkBuddy 成长任务**全量自动驾驶引擎**(服务层单源,CLI 与调度器共用)。

2026-11-09 收口(回应「为什么没有固定流程一键完成」):
此前自动化分散在「六族巡检(growth 族只 accept/claim)+ desktop 链专用脚本」两层,
真行为项(desktop_expert / Sequential 族)不在服务端巡检射程内,只能靠 AI 会话手动跑。
本模块把**全量选路**下沉为服务层单源:

    扫任务全表 → 每条未 claimed 任务自动选路 → 执行 → 回读裁决 → 领奖 → 终态表

选路判据(单源 = 动作表 ``workbuddy_direct_actions.json``):
- 存在 ``kind=desktop_expert`` 且 ``verified=true`` 的条目 ⇒ desktop 链
  (市场取真实 version → 真实 chat 拿服务端 requestId → summon+actual_use 上报);
- 全部步骤为 ``kind=http`` 且 ``verified=true`` ⇒ 通用直连执行器 ``execute_task_code``
  (Sequential 族等;步骤受理回执不构成成功);
- 其余 ⇒ 只登记 ``unregistered``,**零出站**(防伪造纪律:裸合成遥测已证伪不计分,
  2026-11-05 账号 3559/3564 实证,不得再打)。

成功判据与直连执行器一致:``ok`` 只来自回读 ``progress`` 真前进
(``_progress_advanced``),领奖回执/HTTP 200 一律不算完成。

**两口径分离**(2026-11-09 契约修正):
- runner 判据口径 = ``wda.parse_task_snapshot`` 快照形状
  ``{code: {progress_current, accept_status, status}}``(无 target,供 _progress_advanced);
- 计划/领奖口径 = 原始任务行 ``{code: {accept_status, current, target}}``(有 target,
  供「达标待领奖」判定)。同一次 GET 产两份,绝不混用形状。

幂等:``accept_status == 'claimed'`` 的任务秒跳过,零写侧;全表 claimed 时本轮
等价于一次只读扫表,可被调度器按任意频率安全复跑。

入口:
- CLI:      ``scripts/wb_autopilot.py``(薄壳)
- 调度器:   ``checkin_scheduler._workbuddy_task_sweep`` 每轮对 workbuddy 账号自动执行
"""

from __future__ import annotations

import json
from collections.abc import Awaitable, Callable
from pathlib import Path
from typing import Any

import httpx

from app.services import workbuddy_behaviors as wbb
from app.services import workbuddy_direct_api as wda
from app.services.checkin_workbuddy import workbuddy_realm

WEB_BASE = "https://www.workbuddy.cn"
MARKET_SCAN_PAGES = 20
MARKET_PAGE_SIZE = 50
DEFAULT_TIMEOUT = 60.0

# 官方成长中心取任务列表的函数 `to()` 是「先 qa() 再 GET /v2/activity/growth/tasks」:
# qa() = GET /v2/activity/growth/subscribe-task/status,服务端借这一问重算微信关注关系。
# 只读列表会拿到旧判定,可能永远等不到公众号项翻面(见 docs/WORKBUDDY_TASKS.md §9.2)。
SUBSCRIBE_TASK_STATUS_PATH = "/v2/activity/growth/subscribe-task/status"
OA_SUBSCRIBE_TASK_CODE = "wb_wechat_oa_subscribe_task"
PENDING_PLATFORM_REASONS: dict[str, str] = {}

ActionTableLoader = Callable[[], dict[str, Any]]
DesktopRunner = Callable[..., Awaitable[wda.DirectApiResult]]
GenericRunner = Callable[..., Awaitable[wda.DirectApiResult]]

_ACTION_TABLE_PATH = Path(__file__).resolve().parent / "workbuddy_direct_actions.json"


def load_raw_action_table(path: str | Path = _ACTION_TABLE_PATH) -> dict[str, Any]:
    """读动作表原始 JSON(保留 kind/expert_id/verified 元数据;执行器侧转换会丢元数据)。"""
    raw = json.loads(Path(path).read_text(encoding="utf-8"))
    return raw if isinstance(raw, dict) else {}


def route_of(code: str, table: dict[str, Any]) -> tuple[str | None, dict[str, Any]]:
    """纯函数选路:返回 (route, meta)。

    route ∈ {'desktop','share_chain','buddy_app_click','direct_event','generic',None}:
    - desktop:     存在 verified desktop_expert 条目(meta 含 expert_id/market_keyword);
    - share_chain: 存在 verified share_chain 条目(meta 含 event_codes;平台新上的分享类任务);
    - buddy_app_click: 存在 verified buddy_app_click 条目(发现应用点击遥测链);
    - direct_event: 存在 verified direct_event 条目(meta 含 event_codes;任务同名事件直连);
    - generic:     全部步骤 kind=http 且 verified=true(Sequential 族等);
    - None:        无 verified 链 ⇒ 只登记不执行(防伪造,零出站)。
    """
    steps = table.get(code)
    if not isinstance(steps, list) or not steps:
        return None, {}
    for step in steps:
        if isinstance(step, dict) and step.get("kind") == "desktop_expert" and step.get("verified") is True:
            meta = {k: v for k, v in step.items() if k not in ("kind",)}
            return "desktop", meta
        if isinstance(step, dict) and step.get("kind") == "share_chain" and step.get("verified") is True:
            return "share_chain", {"event_codes": tuple(step.get("event_codes") or ())}
        if isinstance(step, dict) and step.get("kind") == "buddy_app_click" and step.get("verified") is True:
            return "buddy_app_click", {}
        if isinstance(step, dict) and step.get("kind") == "direct_event" and step.get("verified") is True:
            return "direct_event", {"event_codes": tuple(step.get("event_codes") or ())}
    if all(
        isinstance(s, dict) and s.get("kind", "http") == "http" and s.get("verified") is True
        for s in steps
    ):
        return "generic", {}
    return None, {}


def _growth_headers(token: str, uid: str) -> dict[str, str]:
    return {
        "Authorization": f"Bearer {token}",
        "X-User-Id": uid,
        "x-user-id": uid,
        "X-Domain": "copilot.tencent.com",
        "X-Product": "WorkBuddy",
        "User-Agent": "WorkBuddy/5.5.6",
        "Accept": "application/json",
    }


def _web_claim_headers(token: str, uid: str) -> dict[str, str]:
    return {
        "Authorization": f"Bearer {token}",
        "Accept": "application/json, text/plain, */*",
        "Content-Type": "application/json",
        "Origin": WEB_BASE,
        "Referer": f"{WEB_BASE}/profile/growth-center",
        "x-client-platform": "web",
        "User-Agent": "WorkBuddy/5.5.6 WorkBuddy/5.5.6 CLI/2.137.1",
        "X-User-Id": uid,
    }


# 2026-11-11 现网官方 bundle 全量取证:growth 域 38 条端点里,订阅相关只有 1 条
# GET /v2/activity/growth/subscribe-task/status。真机对 bind / callback / report /
# refresh / accept / qrcode / config 等 16 条候选一律 404,带 ?scene/?code/?openid
# 等参数也全部被忽略 ⇒ **判定所需参数不在 growth 域,写侧 0 条**。
# 判据参数在腾讯 OneID 账号体系:账号对象的 wechatOpenId / mpOpenId,
# 由微信登录或「账号设置 → 绑定微信」写入服务端账号库。下面是那条绑定链的参数。
ONEID_API_BASE = "https://api.account.tencent.com"
OA_BIND_INITIATE_PATH = "/personal_center/v1/credential/{channel}/initiate"
OA_BIND_CALLBACK_PATH = "/personal_center/v1/credential/{channel}/callback"
OA_BIND_SCENES = {
    "bind": "BIND_WECHAT",
    "rebind": "REBIND_WECHAT",
    "unbind": "UNBIND_WECHAT",
}
SUBSCRIBE_STATUS_FIELDS = ("subscribed", "remaining_seconds", "task_status", "advanced")


def oa_bind_initiate_url(channel: str = "wechat") -> str:
    """账号中心「绑定微信」第一步的完整端点(OneID 域,不是 www.workbuddy.cn)。"""
    return f"{ONEID_API_BASE}{OA_BIND_INITIATE_PATH.format(channel=channel)}"


def oa_bind_initiate_params(
    callback_uri: str, *, action: str = "bind", extra_param: str = ""
) -> dict[str, str]:
    """官方 ``oauthInitiate`` 的请求体(纯函数,可直接 POST)。

    现网 usercenter bundle: ``oauthInitiate(type, {scene, action, callback_uri,
    extra_param})`` ⇒ 返回 ``redirect_url``(微信 OAuth 授权链接)。
    该域走 OneID 会话(withCredentials),号池里的 copilot 域 accessToken 打过去是
    ``401 G40102 token invalid`` —— 必须由机主在已登录的账号中心里发起,程序不代签。
    """
    return {
        "scene": OA_BIND_SCENES.get(action, OA_BIND_SCENES["bind"]),
        "action": action,
        "callback_uri": callback_uri,
        "extra_param": extra_param,
    }


def oa_bind_callback_params(code: str, state: str = "") -> dict[str, str]:
    """官方 ``oauthCallback`` 的请求体:微信授权回跳带回的 code / state。"""
    return {"code": code, "state": state}


async def read_subscribe_task_status(
    client: httpx.AsyncClient, token: str, uid: str
) -> dict[str, Any] | None:
    """刷新订阅状态并**解析完整判据读数**,失败返回 None(fail-soft)。

    真机返回体:``data.subscribe_task`` = ``{task_code, subscribed,
    remaining_seconds, task_status, advanced}``,新任务已迁到
    ``data.finder_task``(2027-01-01 起两者并存)。旧实现只判 HTTP 200,把
    task_status / advanced 这两个服务端终态读数丢掉了;现在旧键保留顶层兼容,
    finder_task 原样嵌套留档。
    """
    try:
        r = await client.get(
            f"{WEB_BASE}{SUBSCRIBE_TASK_STATUS_PATH}", headers=_growth_headers(token, uid)
        )
        if r.status_code != 200:
            return None
        try:
            body = r.json()
        except ValueError:
            return None
    except Exception:  # noqa: BLE001 — 刷新失败只是少一次重算,不能把全表判成读失败
        return None
    # HTTP 200 也可能带业务错误信封(code!=0):不能把业务失败当「已刷新」。
    if not isinstance(body, dict):
        return None
    bcode = body.get("code")
    if bcode is not None and str(bcode).strip() != "0":
        return None
    data = body.get("data")
    task = data.get("subscribe_task") if isinstance(data, dict) else None
    reading: dict[str, Any] = {"http_ok": True}
    if isinstance(task, dict):
        reading.update({k: task.get(k) for k in SUBSCRIBE_STATUS_FIELDS})
    # 2027-01-01 巡检修正:新任务已从 subscribe_task 迁到 finder_task(现网两者并存,
    # 旧 subscribe_task.task_status=none、finder_task.task_status=claimed)。旧实现只读旧键,
    # 诊断会把「已领奖」误看成「none」。保留旧键到顶层兼容既有消费方,同时把 finder_task
    # 原样结构化留档,后续判定/审计可读到真实任务终态。
    finder = data.get("finder_task") if isinstance(data, dict) else None
    if isinstance(finder, dict):
        reading["finder_task"] = {
            "task_code": finder.get("task_code"),
            **{k: finder.get(k) for k in SUBSCRIBE_STATUS_FIELDS},
        }
    return reading


async def refresh_subscribe_task_status(
    client: httpx.AsyncClient, token: str, uid: str
) -> bool:
    """读任务表前先问一次订阅状态(官方 qa() 时序),让服务端重算微信关注关系。

    只读、幂等、零写侧;失败不阻断主链(fail-soft,返回 False 由 summary 记录)。
    端点 GET-only(2026-11-11 真机:POST ⇒ 404),现网 bundle 中订阅写侧 0 条。
    """
    return (await read_subscribe_task_status(client, token, uid)) is not None


async def _fetch_task_payload(
    client: httpx.AsyncClient, token: str, uid: str
) -> Any | None:
    """现读成长任务全表原始 payload;失败返回 None(fail-closed,不冒充空表)。"""
    try:
        r = await client.get(f"{WEB_BASE}/v2/activity/growth/tasks", headers=_growth_headers(token, uid))
        r.raise_for_status()
    except Exception:  # noqa: BLE001 — 读失败 ⇒ None,由调用方收敛为未判定
        return None
    try:
        body = r.json()
    except ValueError:
        return None
    # HTTP 200 业务错误信封(code!=0)必须按读失败处理:否则空行会被误当「零任务」
    # 报 ok=True,把 token 过期/网关业务错误伪装成巡检成功。
    if isinstance(body, dict):
        bcode = body.get("code")
        if bcode is not None and str(bcode).strip() != "0":
            return None
    return body


def _snapshot_of(payload: Any) -> dict[str, dict[str, Any]] | None:
    """runner 判据口径快照(wda.parse_task_snapshot 形状,供 _progress_advanced)。"""
    return wda.parse_task_snapshot(payload)


def _rows_of(payload: Any) -> dict[str, dict[str, Any]]:
    """计划/领奖口径原始行:{code: {accept_status, current, target}}。

    复用 ``wda._task_rows`` 的多 envelope 取行逻辑(同包单源,不复制判据)。
    """
    rows: dict[str, dict[str, Any]] = {}
    for row in wda._task_rows(payload):
        code = row.get("task_code") or row.get("code")
        if not isinstance(code, str) or not code:
            continue
        prog = row.get("progress")
        current = target = None
        if isinstance(prog, dict):
            current, target = prog.get("current"), prog.get("target")
        elif isinstance(prog, (int, float)) and not isinstance(prog, bool):
            current = prog
        rows[code] = {
            "accept_status": row.get("accept_status"),
            "status": row.get("status"),
            "current": current,
            "target": target,
        }
    return rows


def _normalized_status(row: dict[str, Any]) -> str:
    """原始行/快照状态归一化:WEB 用 accept_status、CLI 用 status,大小写与空白免疫。"""
    for key in ("accept_status", "status"):
        value = row.get(key)
        if isinstance(value, str) and value.strip():
            return value.strip().lower()
    return ""


def _num(value: Any) -> float | None:
    if isinstance(value, bool) or not isinstance(value, (int, float, str)):
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


# claimed 在计划循环开头已先跳过;其余真正完成态即使进度字段缺失也应直接领奖。
_CLAIMABLE_STATUSES: frozenset[str] = frozenset(
    s for s in wda._DONE_STATUSES if s != "claimed"
)


def _target_reached(row: dict[str, Any]) -> bool:
    """达标判定:服务端完成态,或 progress current>=target(取不到 target ⇒ 不猜)。"""
    if _normalized_status(row) in _CLAIMABLE_STATUSES:
        return True
    cur, tgt = _num(row.get("current")), _num(row.get("target"))
    return cur is not None and tgt is not None and tgt > 0 and cur >= tgt


async def claim_task(
    client: httpx.AsyncClient, token: str, uid: str, task_code: str
) -> dict[str, Any]:
    """领奖(WEB 域端点);返回 {status, ok, code, credit, error} 结构化回执,不抛异常。

    成功必须同时满足 HTTP 200 与业务信封 code=0;HTTP 200 但 code!=0 / 非 JSON
    一律判失败(不拿网关受理冒充领奖成功)。唯一兼容:code 缺失但回执显式带
    ``already_claimed=true`` 的幂等已领裸回执,算成功且 credit=0。
    """
    try:
        r = await client.post(
            f"{WEB_BASE}/activity/growth/tasks/{task_code}/claim", headers=_web_claim_headers(token, uid)
        )
    except Exception as exc:  # noqa: BLE001 — 单条领奖异常不中断整轮
        return {"status": None, "ok": False, "code": None, "credit": None, "error": str(exc)[:120]}
    try:
        body = r.json()
    except ValueError:
        return {
            "status": r.status_code,
            "ok": False,
            "code": None,
            "credit": None,
            "error": "响应非 JSON",
        }
    if not isinstance(body, dict):
        return {
            "status": r.status_code,
            "ok": False,
            "code": None,
            "credit": None,
            "error": "响应不是 JSON 对象",
        }
    code = body.get("code")
    data = body.get("data") if isinstance(body.get("data"), dict) else None
    credit = data.get("credit") if isinstance(data, dict) else None
    already_claimed = (
        body.get("already_claimed") is True
        or (isinstance(data, dict) and data.get("already_claimed") is True)
    )
    code_ok = code is not None and str(code).strip() == "0"
    ok = r.status_code == 200 and (code_ok or (code is None and already_claimed))
    out: dict[str, Any] = {
        "status": r.status_code,
        "ok": ok,
        "code": code,
        "credit": credit if isinstance(credit, (int, float)) and not isinstance(credit, bool) else None,
    }
    msg = body.get("msg") or body.get("message")
    if msg:
        out["msg"] = str(msg)[:120]
    if not ok:
        out["error"] = out.get("msg") or (
            f"业务信封非成功码 code={code}" if code is not None else "响应缺少成功码"
        )
    return out


async def resolve_expert(
    client: httpx.AsyncClient,
    token: str,
    uid: str,
    entry: dict[str, Any],
) -> dict[str, Any] | None:
    """按市场真实记录解析专家(keyword 优先,回退按 expert_id 全页扫描)。"""
    expert_id = str(entry.get("expert_id") or "")
    keyword = entry.get("market_keyword") or entry.get("display_name_zh")
    if keyword:
        candidates = await wda.fetch_market_experts(
            client, token, uid, keyword=str(keyword), page_size=MARKET_PAGE_SIZE
        )
        hit = next((e for e in candidates if e.get("expert_id") == expert_id), None)
        if hit:
            return hit
    for page in range(1, MARKET_SCAN_PAGES + 1):
        rows = await wda.fetch_market_experts(client, token, uid, page=page, page_size=MARKET_PAGE_SIZE)
        if not rows:
            break
        hit = next((e for e in rows if e.get("expert_id") == expert_id), None)
        if hit:
            return hit
    return None


def _prog_of(row: dict[str, Any]) -> str:
    return f"{row.get('current')}/{row.get('target')}"


async def run_autopilot(
    jwt: str,
    device_map: dict[str, Any],
    *,
    dry_run: bool = False,
    claim: bool = True,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
    table: dict[str, Any] | None = None,
    desktop_runner: DesktopRunner | None = None,
    generic_runner: GenericRunner | None = None,
) -> dict[str, Any]:
    """全量自动驾驶一轮。返回结构化终态,零异常上抛(单任务失败不中断整轮)。

    desktop_runner / generic_runner 仅供测试注入;缺省分别用
    ``wda.run_desktop_expert_task`` / ``wda.execute_task_code``。
    """
    desktop_runner = desktop_runner or wda.run_desktop_expert_task

    async def _generic(task_code: str, ctx: dict[str, Any], http: httpx.AsyncClient, read_tasks: Any) -> Any:
        if generic_runner is not None:
            return await generic_runner(task_code, ctx, http, read_tasks)
        return await wda.execute_task_code(task_code, ctx, http, read_tasks)

    dm = device_map or {}
    uid = str(dm.get("uid") or "")
    nickname = str(dm.get("nickname") or "user")
    summary: dict[str, Any] = {
        "ok": False,
        "dry_run": dry_run,
        "total_tasks": 0,
        "claimed_already": [],
        "plan": [],
        "executed": [],
        "claimed": [],
        "credits": 0,
        "undone": [],
        "unregistered": [],
        # 判据在平台侧(微信身份 / 关注关系),引擎无可执行的 verified 链 ⇒
        # 与「引擎没接线」分开登记,不让每轮巡检把它误报成未判定。
        "pending_platform": [],
        "subscribe_status_refreshed": False,
        # 服务端订阅判据完整读数(subscribed / remaining_seconds / task_status / advanced),
        # 读不到为 None。公众号项卡住时用它区分「引擎没接线」和「平台侧缺微信身份」。
        "subscribe_status": None,
        "read_failed": False,
    }
    if not jwt or not uid:
        summary["undone"].append({"code": "__account__", "reason": "missing_credential_or_uid"})
        return summary
    # 国际域(.ai)没有 CN 的 WEB 成长中心(自动选路动作表/订阅重算均为 CN 专用)。
    # 任务列表由 workbuddy_tasks 只读巡检覆盖;此处零出站跳过,避免把 .ai 票打到 CN 域。
    if workbuddy_realm(jwt, dm) == "global":
        summary["ok"] = True
        summary["skipped"] = "global_realm_read_only"
        return summary

    table = table if table is not None else load_raw_action_table()
    own_client = client is None
    try:
        if own_client:
            client = httpx.AsyncClient(timeout=timeout)
            await client.__aenter__()
        assert client is not None
        # 官方时序:先刷新订阅状态(服务端重算关注关系)再读任务表。条件一旦判成立,
        # 下面 plan 会把该项走 claim-only 自动领奖,无需任何人再执行命令。
        subscribe_reading = await read_subscribe_task_status(client, jwt, uid)
        summary["subscribe_status_refreshed"] = subscribe_reading is not None
        summary["subscribe_status"] = subscribe_reading
        payload = await _fetch_task_payload(client, jwt, uid)
        if payload is None:
            summary["read_failed"] = True
            summary["undone"].append({"code": "__all__", "reason": "read_tasks_failed"})
            return summary
        rows = _rows_of(payload)
        summary["total_tasks"] = len(rows)

        plan: list[tuple[str, dict[str, Any], str, dict[str, Any]]] = []
        for code in sorted(rows):
            row = rows[code]
            if _normalized_status(row) == "claimed":
                summary["claimed_already"].append(code)
                continue
            # 达标待领**先于**选路:判据是服务端状态词/progress,与「有没有 verified 链」无关。
            # 旧实现先看 route_of ⇒ 无链但已达标(典型:公众号关注项被服务端判 completed)
            # 会被误登记成 unregistered 而不领奖,白丢一整轮(默认 180 分钟)。
            if _target_reached(row):
                plan.append((code, row, "claim-only", {}))
                continue
            route, meta = route_of(code, table)
            if route is None:
                behavior_plan = wbb.classify_growth_task_automation(code)
                if code == OA_SUBSCRIBE_TASK_CODE or (
                    behavior_plan is not None and not behavior_plan.can_automate
                ):
                    pending_reason = PENDING_PLATFORM_REASONS.get(code)
                    if code == OA_SUBSCRIBE_TASK_CODE:
                        pending_reason = "wechat_oa_follow_relation"
                    summary["pending_platform"].append(
                        {
                            "code": code,
                            "reason": pending_reason or "manual_behavior_required",
                            "accept_status": row.get("accept_status"),
                            "progress": _prog_of(row),
                            # 带上服务端读数,诊断时能一眼看出是「没绑微信 openid」
                            # 还是「已关注但 24h 窗没走完」。
                            "subscribe_status": subscribe_reading,
                            "instruction": behavior_plan.instruction if behavior_plan is not None else "",
                        }
                    )
                else:
                    summary["unregistered"].append(code)
                continue
            plan.append((code, row, route, meta))

        if dry_run:
            summary["plan"] = [
                {"code": c, "route": r, "progress": _prog_of(s)} for c, s, r, _m in plan
            ]
            # dry-run 也必须如实暴露未登记任务码,不能报 ok=True 让巡检误以为全可处理。
            summary["ok"] = not summary["unregistered"]
            return summary

        for code, _row, route, meta in plan:
            if route == "claim-only":
                if claim:
                    receipt = await claim_task(client, jwt, uid, code)
                    ok_claim = bool(receipt.get("ok"))
                    if ok_claim:
                        summary["claimed"].append(code)
                        summary["credits"] += int(receipt.get("credit") or 0)
                    else:
                        summary["undone"].append(
                            {
                                "code": code,
                                "reason": "claim-failed",
                                "status": receipt.get("status"),
                                "biz_code": receipt.get("code"),
                                "error": receipt.get("error"),
                            }
                        )
                    summary["executed"].append({"code": code, "route": "claim-only", "ok": ok_claim})
                continue
            if route == "desktop":
                expert = await resolve_expert(client, jwt, uid, meta)
                if expert is None:
                    summary["undone"].append({"code": code, "reason": "expert_not_found"})
                    continue

                async def _read_tasks() -> Any:
                    fresh = await _fetch_task_payload(client, jwt, uid)
                    return _snapshot_of(fresh) if fresh is not None else None

                result = await desktop_runner(
                    client, jwt, uid, nickname, expert,
                    read_tasks=_read_tasks,
                    task_code=code,
                )
            elif route == "share_chain":
                async def _read_tasks_share() -> Any:
                    fresh = await _fetch_task_payload(client, jwt, uid)
                    return _snapshot_of(fresh) if fresh is not None else None

                result = await wda.run_share_task(
                    client, jwt, uid, nickname, code,
                    read_tasks=_read_tasks_share,
                    event_codes=meta.get("event_codes") or (),
                )
            elif route == "buddy_app_click":
                async def _read_tasks_buddy() -> Any:
                    fresh = await _fetch_task_payload(client, jwt, uid)
                    return _snapshot_of(fresh) if fresh is not None else None

                result = await wda.run_buddy_app_click_task(
                    client, jwt, uid, nickname, code,
                    read_tasks=_read_tasks_buddy,
                )
            elif route == "direct_event":
                async def _read_tasks_event() -> Any:
                    fresh = await _fetch_task_payload(client, jwt, uid)
                    return _snapshot_of(fresh) if fresh is not None else None

                result = await wda.run_direct_task_events(
                    client, jwt, uid, nickname, code,
                    read_tasks=_read_tasks_event,
                    event_codes=meta.get("event_codes") or (code,),
                )
            else:  # generic
                ctx = wda.build_context(jwt, dm, task_code=code)

                async def _read_tasks() -> Any:
                    fresh = await _fetch_task_payload(client, jwt, uid)
                    return _snapshot_of(fresh) if fresh is not None else None

                result = await _generic(code, ctx, client, _read_tasks)
            ok = bool(result.ok)
            summary["executed"].append(
                {"code": code, "route": route, "ok": ok, "reason": str(result.reason), "error": str(result.error)[:120]}
            )
            if ok and claim:
                # 领奖判定用 runner 回读快照(after 口径) + 计划行 target:
                # 服务端完成态(completed/done/finished/rewarded) 或 progress current>=target
                # 任一成立即可领;即使上游 someday 不返回 progress 字段也不会漏领。
                after = (getattr(result, "after", None) or {}).get(code) or {}
                after_status = _normalized_status(after)
                cur_after = _num(after.get("progress_current"))
                tgt_plan = _num(_row.get("target"))
                progress_reached = (
                    cur_after is not None
                    and tgt_plan is not None
                    and tgt_plan > 0
                    and cur_after >= tgt_plan
                )
                if after_status != "claimed" and (
                    progress_reached or after_status in _CLAIMABLE_STATUSES
                ):
                    receipt = await claim_task(client, jwt, uid, code)
                    if receipt.get("ok"):
                        summary["claimed"].append(code)
                        summary["credits"] += int(receipt.get("credit") or 0)
                    else:
                        summary["undone"].append(
                            {
                                "code": code,
                                "reason": "claim-failed",
                                "status": receipt.get("status"),
                                "biz_code": receipt.get("code"),
                                "error": receipt.get("error"),
                            }
                        )
        # 2027-01-01 巡检修正:真前进(executed ok)但领奖失败也必须 ok=False,
        # 且未登记任务码(=引擎没有 verified 链)不能算「全部处理完成」。
        summary["ok"] = (
            not summary["read_failed"]
            and not summary["undone"]
            and not summary["unregistered"]
            and not any(e.get("ok") is False for e in summary["executed"])
        )
        return summary
    except Exception as exc:  # noqa: BLE001 — 整轮兜底:结构化收敛,不抛到调度器
        summary["undone"].append({"code": "__all__", "reason": "exception", "error": str(exc)[:160]})
        return summary
    finally:
        if own_client and client is not None:
            await client.aclose()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
