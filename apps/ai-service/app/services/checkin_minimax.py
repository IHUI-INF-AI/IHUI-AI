# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""MiniMax Code(MiniMax Agent CN)每日签到引擎 — 第四平台(2026-10-15 立)。

契约来源(三重实证):
- 桌面端 3.1.1 本机 api 日志(agent.minimax.cn 真请求:host/signin 端点/
  设备参数真值/Authorization Bearer 头形态);
- 社区公开独立分析(welldo/QinglongMy minimax_checkin.py:yy/x-signature 签名
  算法与设备参数顺序);
- 本机真 token 实测:renewal 直取 OAuth accessToken(mmoat_) →
  status 200 / claim 200(claim_result=2 已领幂等)。

端点(CN):
  POST {host}/minimax-cloud/api/v1/signin/claim   body {} → data.claim_result
  GET  {host}/minimax-cloud/api/v1/signin/status          → data.days[7 天进度]
鉴权:Authorization: Bearer <accessToken> + X-User-Id 头(服务端 query 必填
user_id,缺失 401)。
签名(与桌面端拦截器一致):
  x-signature = md5("{now_sec}I*7Cf%WZ#S&%1RlZJ&C2{body_str}")
  yy          = md5(encodeURIComponent(path?query) + "_" + "{}" + md5(now_ms) + "ooui")
设备参数 22+1 项顺序严格对齐桌面端 mC();实测服务端不严格校验其值
(伪造 uuid/device_id 仍 200),但顺序影响 yy,必须钉死。
结构化 dict 契约与 checkin_engine / qoder / workbuddy 完全一致。
"""

from __future__ import annotations

import hashlib
import json
import time
import urllib.parse
from typing import Any, Final

import httpx

from app.core.logging import get_logger
from app.services.checkin_codes import PLATFORM_MINIMAX, is_already_checked_in
from app.services.checkin_engine import DEFAULT_TIMEOUT, get_http_client
from app.services.checkin_outbound import CHALLENGE_COOLDOWN_SECONDS, checkin_outbound_gate

logger = get_logger(__name__)

MINIMAX_HOST_CN: Final = "https://agent.minimax.cn"
MINIMAX_HOST_IO: Final = "https://agent.minimax.io"
PATH_SIGNIN_STATUS: Final = "/minimax-cloud/api/v1/signin/status"
PATH_SIGNIN_CLAIM: Final = "/minimax-cloud/api/v1/signin/claim"
_SIGN_SALT: Final = "I*7Cf%WZ#S&%1RlZJ&C2"
_UA: Final = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) MiniMaxAgent/desktop Chrome/124.0 Safari/537.36"
)

# 设备参数顺序(严格对齐桌面端 mC();顺序进 yy 签名,值服务端不严格校验)
DEVICE_PARAM_ORDER: Final = [
    "device_platform",
    "biz_id",
    "app_id",
    "version_code",
    "unix",
    "timezone_offset",
    "is_desktop",
    "desktop_version",
    "sys_language",
    "lang",
    "uuid",
    "device_id",
    "os_name",
    "browser_name",
    "device_memory",
    "cpu_core_num",
    "browser_language",
    "browser_platform",
    "user_id",
    "op_ticket",
    "screen_width",
    "screen_height",
    "client",
]

# data.claim_result:新领取成功(旧接口实测 0;2027-01-02 本机首领会话实测返回 1:
# status 今日 2→3、带 claim_id 与 points=400);「今日已领」码值(实测 2)的判据单源在
# checkin_codes,本文件不再直写。
_CLAIM_RESULT_OK_VALUES: Final = frozenset({0, 1})


# ---------------------------------------------------------------------------
# 纯函数(单测直跑):签名与设备参数
# ---------------------------------------------------------------------------


def _md5_hex(s: str) -> str:
    return hashlib.md5(s.encode("utf-8")).hexdigest()


def encode_uri_component(s: str) -> str:
    """忠实复刻 JavaScript encodeURIComponent(UTF-8 字节 + 大写 %XX)。

    仅放行 A-Za-z0-9-_.!~*'();urllib.parse.quote 的 always-safe 集恰为此集,
    且按 UTF-8 字节编码(社区旧实现的 ord() 码点十六进制对非 ASCII 会漂移,
    设备参数实际全 ASCII 时等价,但钉死 JS 语义防参数带中文时签名错)。
    """
    return urllib.parse.quote(s, safe="-_.!~*'()")


def build_device_params(user_id: str, device_id: str = "", uuid_str: str = "") -> dict[str, str]:
    """设备参数字典(值含合理默认;顺序由 DEVICE_PARAM_ORDER 钉死)。

    服务端实测不严格校验 uuid/device_id(伪造仍 200),但 user_id 必须真。
    """
    now_ms = int(round(time.time() * 1000))
    values = {
        "device_platform": "web",
        "biz_id": "3",
        "app_id": "3001",
        "version_code": "22201",
        "unix": str(now_ms),
        "timezone_offset": "28800",
        "is_desktop": "1",
        "desktop_version": "3.1.1",
        "sys_language": "zh",
        "lang": "zh",
        "uuid": uuid_str or "00000000-0000-4000-8000-000000000000",
        "device_id": device_id or "0",
        "os_name": "Windows",
        "browser_name": "Chrome",
        "device_memory": "32",
        "cpu_core_num": "20",
        "browser_language": "zh-CN",
        "browser_platform": "Win32",
        "user_id": str(user_id),
        "op_ticket": "undefined",
        "screen_width": "2294",
        "screen_height": "960",
        "client": "desktop",
    }
    return {k: values[k] for k in DEVICE_PARAM_ORDER}


def sign_headers(
    path: str, params: dict[str, str], method: str, body: dict[str, Any] | None
) -> tuple[str, dict[str, str]]:
    """计算 (url_query, headers)。now_ms 取自 params['unix'](调用方保证一致)。"""
    now_ms = int(params["unix"])
    now_sec = now_ms // 1000
    query = urllib.parse.urlencode(params)
    has_search_params_path = f"{path}?{query}"
    body_str = "" if method.upper() == "GET" else json.dumps(body or {}, ensure_ascii=False)
    x_signature = _md5_hex(f"{now_sec}{_SIGN_SALT}{body_str}")
    inner = _md5_hex(str(now_ms))
    yy = _md5_hex(encode_uri_component(has_search_params_path) + "_" + "{}" + inner + "ooui")
    headers = {
        "Authorization": "",  # 由调用方填 Bearer token(不参与签名)
        "yy": yy,
        "x-timestamp": str(now_sec),
        "x-signature": x_signature,
        "origin": MINIMAX_HOST_CN,
        "referer": MINIMAX_HOST_CN + "/",
        "user-agent": _UA,
        "content-type": "application/json",
    }
    return query, headers


def parse_claim_result(body: dict[str, Any]) -> tuple[bool, str, int | None]:
    """claim 响应 → (是否成功态, action, credits_delta)。

    claim_result: 0=新领取成功;已领标志(实测 2,判据单源在 checkin_codes)=
    幂等成功;其它=失败。
    """
    data = body.get("data")
    if not isinstance(data, dict):
        return False, "checkin", None
    result = data.get("claim_result")
    points = data.get("points")
    credits = points if isinstance(points, int) else None
    if isinstance(result, bool):
        return False, "checkin", None
    if result in _CLAIM_RESULT_OK_VALUES:
        return True, "claim_ok", credits
    if is_already_checked_in(PLATFORM_MINIMAX, result):
        return True, "skip_already", None
    return False, "checkin", None


def parse_status_days(body: dict[str, Any]) -> int:
    """status 响应 → 已签天数(days[].status==3 计数;仅供展示/预检)。"""
    data = body.get("data")
    if not isinstance(data, dict):
        return 0
    days = data.get("days")
    if not isinstance(days, list):
        return 0
    return sum(1 for d in days if isinstance(d, dict) and d.get("status") == 3)


# ---------------------------------------------------------------------------
# HTTP 层
# ---------------------------------------------------------------------------


def minimax_host(device_map: dict[str, Any] | None) -> str:
    dm = device_map or {}
    host = str(dm.get("host") or "").strip().rstrip("/")
    return host or MINIMAX_HOST_CN


def minimax_device_map_uid(device_map: dict[str, Any]) -> str | None:
    """取 MiniMax 真实数字 user_id(realUserID)。

    2027-01-01 根因修复:号池同步会把 device_map["uid"] 写成池身份哈希
    `auto:...`,而签到接口的 user_id 参数必须是 MiniMax 数字 realUserID
    (传 auto:... 必 401)。这里只认纯数字身份:优先捕获时落库的
    realUserID/real_user_id,再兼容旧键 uid/user_id/userId;非数字一律视为缺失,
    由调用方通过 /v1/api/user/info 按当前 token 现查真实 realUserID。
    """
    for key in ("realUserID", "real_user_id", "real_userid", "user_id", "userId", "uid"):
        val = device_map.get(key)
        if isinstance(val, (str, int)) and str(val).strip().isdigit():
            return str(val).strip()
    return None


def build_identity_params() -> dict[str, str]:
    """MiniMax /v1/api/user/info 身份查询参数(与 mcode 客户端同序)。"""
    now_ms = int(round(time.time() * 1000))
    return {
        "device_platform": "mcode",
        "biz_id": "3",
        "app_id": "3001",
        "version_code": "22201",
        "unix": str(now_ms),
        "timezone_offset": "28800",
        "sys_language": "zh",
        "lang": "zh",
        "device_id": "0",
        "os_name": "win32",
        "browser_name": "mcode",
        "user_id": "0",
        "client": "mcode",
    }


def parse_real_user_id(body: Any) -> str | None:
    """从 /v1/api/user/info 响应提取数字 realUserID。"""
    if not isinstance(body, dict):
        return None
    data = body.get("data") if isinstance(body.get("data"), dict) else body
    user = (
        data.get("userInfo")
        or data.get("user_info")
        or body.get("userInfo")
        or body.get("user_info")
        or {}
    )
    if not isinstance(user, dict):
        return None
    for key in ("realUserID", "real_user_id", "real_userid"):
        val = user.get(key)
        if isinstance(val, (str, int)) and str(val).strip().isdigit():
            return str(val).strip()
    return None


async def minimax_fetch_real_user_id(
    token: str,
    *,
    host: str = MINIMAX_HOST_CN,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> str | None:
    """用当前 accessToken 现查账号数字 realUserID(身份文件/旧 device_map 缺失时自愈)。"""
    tok = (token or "").strip()
    if not tok:
        return None
    params = build_identity_params()
    query, headers = sign_headers("/v1/api/user/info", params, "GET", None)
    headers["Authorization"] = f"Bearer {tok}"
    http = client if client is not None else get_http_client()
    await checkin_outbound_gate.before_request("minimax")
    try:
        resp = await http.get(f"{host}/v1/api/user/info?{query}", headers=headers, timeout=timeout)
    except Exception:  # noqa: BLE001 — 身份探测失败交由主链路按缺失处理
        return None
    checkin_outbound_gate.note_status(resp.status_code, "minimax")
    if resp.status_code != 200:
        return None
    try:
        return parse_real_user_id(resp.json())
    except Exception:  # noqa: BLE001
        return None


async def _mm_request(
    path: str,
    token: str,
    user_id: str,
    method: str = "GET",
    body: dict[str, Any] | None = None,
    host: str = MINIMAX_HOST_CN,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
    device_id: str = "",
    uuid_str: str = "",
) -> tuple[int, Any]:
    params = build_device_params(user_id, device_id=device_id, uuid_str=uuid_str)
    query, headers = sign_headers(path, params, method, body)
    headers["Authorization"] = f"Bearer {token}"
    http = client if client is not None else get_http_client()
    url = f"{host}{path}?{query}"
    await checkin_outbound_gate.before_request("minimax")
    if method.upper() == "GET":
        resp = await http.get(url, headers=headers, timeout=timeout)
    else:
        resp = await http.post(url, headers=headers, json=body or {}, timeout=timeout)
    checkin_outbound_gate.note_status(resp.status_code, "minimax")
    try:
        return resp.status_code, resp.json()
    except Exception:
        return resp.status_code, None


# ---------------------------------------------------------------------------
# 编排:单账号签到(契约与其它平台一致)
# ---------------------------------------------------------------------------


def _base_result(name: str, user_id: str | None) -> dict[str, Any]:
    return {
        "name": name,
        "ok": False,
        "status": "fail",
        "action": "checkin",
        "user_id": user_id,
        "code": None,
        "message": "",
        "http_status": None,
        "credits": None,
        "credits_delta": None,
        "classified_error": None,
        "warning": None,
    }


def minimax_classify_error(http_status: int | None) -> tuple[str, int]:
    if http_status is None:
        return "Unknown", 0
    if http_status in (401, 403):
        return "SessionDead", -1
    if http_status == 429:
        return "SoftRate", 60
    if 500 <= http_status < 600:
        return "Server", 600
    if 400 <= http_status < 500:
        return "Client", 600
    return "Unknown", 0


async def minimax_probe_status(
    name: str,
    token: str,
    device_map: dict[str, Any],
    *,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> tuple[bool, bool | None, int | None, str]:
    """探针:MiniMax 官方无只读状态位(status 只有 7 天进度环 days[].day_no,
    无日期 ⇒ 无法定位「今天」)⇒ 只能走**幂等 claim** 兜底:今日已领时引擎自报
    skip_already,未领则顺手领掉(官方幂等,重复领不重复发积分)。

    返回 (ok, checked_in|None, credits|None, message)。与 TRAE/WorkBuddy/Qoder
    的只读探针统一签名,供 06:00 状态探针按平台分发。
    """
    result = await minimax_checkin_account(name, token, device_map, timeout=timeout, client=client)
    action = result.get("action")
    credits = result.get("credits_delta")
    if not result.get("ok"):
        return False, None, None, str(result.get("message") or "")
    checked_in = action in ("skip_already", "claim_ok")
    return (
        True,
        checked_in,
        credits if isinstance(credits, int) else None,
        (str(result.get("message") or "")),
    )


async def minimax_checkin_account(
    name: str,
    token: str,
    device_map: dict[str, Any],
    *,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> dict[str, Any]:
    """MiniMax 单账号签到:先 claim(幂等,已领返回成功态),失败再查 status 归因。"""
    result = _base_result(name, minimax_device_map_uid(device_map))
    user_id = result["user_id"]
    tok = (token or "").strip()
    if not tok:
        result["message"] = "未配置 token(accessToken),请重新本机捕获"
        return result
    if not user_id:
        # 号池同步行只有 uid=auto:... 哈希,缺数字 realUserID:签发/当前 token
        # 现查 /v1/api/user/info 自愈(不依赖本地 cli-auth 身份文件)。
        resolved = await minimax_fetch_real_user_id(tok, timeout=timeout, client=client)
        if resolved:
            user_id = resolved
            result["user_id"] = resolved
            device_map["realUserID"] = resolved
        else:
            result["message"] = "device_map 缺数字 realUserID(user_id 必填,传 auto: 哈希会 401),且身份查询未返回,请重新授权"
            return result

    host = minimax_host(device_map)
    device_id = str(device_map.get("device_id") or "")
    uuid_str = str(device_map.get("uuid") or "")

    status, data = await _mm_request(
        PATH_SIGNIN_CLAIM,
        tok,
        user_id,
        method="POST",
        body={},
        host=host,
        timeout=timeout,
        client=client,
        device_id=device_id,
        uuid_str=uuid_str,
    )
    result["http_status"] = status if status > 0 else None
    if status in (0, -1):
        result["message"] = "网络异常"
        return result
    if status in (401, 403):
        etype, secs = minimax_classify_error(status)
        result["classified_error"] = {"type": etype, "cooldown_seconds": secs}
        result["message"] = "token 无效或过期(HTTP 401/403),请打开 MiniMax Code 刷新后重新捕获"
        return result
    # 已签幂等优先于 HTTP>=400 判定(2026-10-17 加固,与 WorkBuddy 同型防御):
    # 官方若对「今日已领」返 4xx + claim_result=2(已领标志),旧逻辑会被
    # status>=400 抢先误报「签到失败」;此处先掏业务体判幂等成功。
    if isinstance(data, dict):
        _ok_pre, _action_pre, _credits_pre = parse_claim_result(data)
        if _ok_pre and _action_pre == "skip_already":
            result["code"] = data.get("code") if isinstance(data.get("code"), int) else None
            result.update(
                ok=True,
                status="already",
                action="skip_already",
                message="今日已签到,无需重复领取",
            )
            return result
    if status >= 400:
        etype, secs = minimax_classify_error(status)
        result["classified_error"] = {"type": etype, "cooldown_seconds": secs}
        result["message"] = f"签到失败: HTTP {status}"
        return result
    if not isinstance(data, dict):
        result["message"] = f"签到失败: 响应非 JSON(HTTP {status})"
        # 第五件套(2026-10-16):2xx 非 JSON = WAF/挑战页插页,即时熔断
        # (403 保持本平台既有 SessionDead 永久冷却语义,比 Challenge 更保守)
        result["classified_error"] = {
            "type": "Challenge",
            "cooldown_seconds": CHALLENGE_COOLDOWN_SECONDS,
        }
        checkin_outbound_gate.note_challenge("minimax")
        return result

    ok, action, credits = parse_claim_result(data)
    result["code"] = data.get("code") if isinstance(data.get("code"), int) else None
    if ok:
        result.update(
            ok=True,
            status="already" if action == "skip_already" else "ok",
            action=action,
            message="今日已签到,无需重复领取" if action == "skip_already" else "签到成功",
            credits_delta=credits,
        )
        return result

    detail = str(data.get("message") or data.get("msg") or "")
    # 「归因为零」的 claim 响应偶发出现(2026-11-12 根治,checkin_records id664 实证):
    # 200+dict、claim_result 不在码表、响应无任何业务消息 ⇒ 全链归因信息为零;当时该
    # 形态直接记 failed,3 分钟后同票同 uid 却已是 skip_already —— 上游其实已领。
    # status 端点的 days 无日期,定位不了「今天」(见 minimax_probe_status),唯官方
    # claim **幂等**(已领返 claim_result=2,重复领不重复发积分)能把二值确定下来
    # ⇒ 归因为零时立即重调一次:第二次给出任何判定即以它为准;仍无证据才落 status 归因。
    if not detail:
        r2_status, r2_data = await _mm_request(
            PATH_SIGNIN_CLAIM,
            tok,
            user_id,
            method="POST",
            body={},
            host=host,
            timeout=timeout,
            client=client,
            device_id=device_id,
            uuid_str=uuid_str,
        )
        if isinstance(r2_data, dict):
            _ok2, _action2, _credits2 = parse_claim_result(r2_data)
            if _ok2:
                result["code"] = (
                    r2_data.get("code") if isinstance(r2_data.get("code"), int) else None
                )
                result.update(
                    ok=True,
                    status="already" if _action2 == "skip_already" else "ok",
                    action=_action2,
                    message=(
                        "今日已签到,无需重复领取" if _action2 == "skip_already" else "签到成功"
                    ),
                    credits_delta=_credits2,
                )
                return result
            _detail2 = str(r2_data.get("message") or r2_data.get("msg") or "")
            if _detail2:
                # 第二次带出业务消息:以它为归因底本(它才是上游最新的真实拒绝原因)
                data = r2_data
                detail = _detail2
                result["code"] = (
                    r2_data.get("code") if isinstance(r2_data.get("code"), int) else None
                )
    # claim 未成功:查 status 给出可读归因(已签/未开放/服务端消息)
    s_status, s_data = await _mm_request(
        PATH_SIGNIN_STATUS,
        tok,
        user_id,
        method="GET",
        host=host,
        timeout=timeout,
        client=client,
        device_id=device_id,
        uuid_str=uuid_str,
    )
    msg = ""
    if isinstance(s_data, dict):
        msg = str(s_data.get("message") or s_data.get("msg") or "")
    result["message"] = (
        "签到未成功"
        + (f": {detail}" if detail else "")
        + (f"(status HTTP {s_status} {msg})" if s_status else "")
    )
    return result


async def minimax_query_credits(
    token: str,
    device_map: dict[str, Any],
    *,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> dict[str, Any]:
    """签到状态查询:返回 {"remaining": int|None, "error": str|None}。

    MiniMax 无公开余额端点(社区仅独立分析出签到面)⇒ remaining 恒 None 并如实
    报 error(宁缺勿假,调度器快照按 error 跳过)。
    """
    user_id = minimax_device_map_uid(device_map)
    tok = (token or "").strip()
    if not user_id or not tok:
        return {"remaining": None, "error": "未配置 token/uid,请重新本机捕获"}
    host = minimax_host(device_map)
    status, data = await _mm_request(
        PATH_SIGNIN_STATUS,
        tok,
        user_id,
        method="GET",
        host=host,
        timeout=timeout,
        client=client,
        device_id=str(device_map.get("device_id") or ""),
        uuid_str=str(device_map.get("uuid") or ""),
    )
    if status in (401, 403):
        return {
            "remaining": None,
            "error": "token 无效或过期(401/403),请重新捕获",
            # 第五件套(2026-10-16):与签到主路同语义(401/403=SessionDead)
            "classified_error": {"type": "SessionDead", "cooldown_seconds": -1},
        }
    if status == 200 and not isinstance(data, dict):
        # 第五件套:2xx 非 JSON = WAF 挑战页插页(与签到主路同款熔断)
        checkin_outbound_gate.note_challenge("minimax")
        return {
            "remaining": None,
            "error": "状态查询返回非 JSON(挑战页,已熔断)",
            "classified_error": {
                "type": "Challenge",
                "cooldown_seconds": CHALLENGE_COOLDOWN_SECONDS,
            },
        }
    if status != 200 or not isinstance(data, dict):
        return {"remaining": None, "error": f"状态查询失败(HTTP {status})"}
    days = parse_status_days(data)
    return {"remaining": None, "error": None, "checked_days": days}


# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
