# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""商汤小浣熊(Raccoon Work)签到引擎 — 第六平台(2026-11-11 立,同日二次取证改真领取)。

**2026-12-20 改版对齐 + 2026-12-30 模拟人工领取**:上游 2026-12-09 起把每日 300 从
「登录发放自动发」改为「客户端/网页点领取 + 阿里云滑块验证」:权威态在
`GET /api/web/office/v3/setting_info` 的 `data.daily_point_claim`(`claimable`/`claimed`),
旧 `desktop grant` 固定回 `granted=false`(不再代表已领)。引擎现先读 setting_info:
  - `claimable` ⇒ `POST /points/v2/daily-claim/prepare` 取 claim_token,经项目自有浏览器
    模拟人工拖动阿里云滑块拿 captcha_param,再 `POST /points/v2/daily-claim` 真领取;
  - 自有浏览器不可用或验证失败 ⇒ 保留 `status="claimable"/action="claim_required"`,
    绝不误报已领,message 说明卡在哪一步;
  - `claimed`   ⇒ 走旧 grant 面只补桌面端一次性奖励,无新增记 already;
  - 字段缺失/未启用 ⇒ 回落旧 grant 面(兼容老账号与历史测试)。

**2026-11-11 15:27 更正**:当天首版曾判「本平台没有领取接口」,该结论已被推翻。
桌面端 bundle(`app.asar`,344MB)静态取证 + 真弹复核,发放面共两条:

  POST /api/web/desktop/v1/login/points/grant   → 每日 300(daily_grant)+ 桌面端登录奖励(一次性 3000)
  POST /api/web/mobile/v1/login/points/grant    → 移动端登录奖励(一次性 3000)

两条都是 **POST + 空 JSON 体 + 三个头**(`X-Client-Platform` / `X-Client-Version` /
`X-Org-Code` 可选),返回 `{code, data:{granted, popup}}`;`granted=true` 时 popup 带
`{source, display_name, points, expire_at}`。**幂等**:当天已发过 ⇒ `granted=false` /
`popup=null`(本机 15:27:40 领到 3000,15:29 复调即 false)。

因此本引擎恢复与其它五平台同形的「真领取」语义:
  - `granted=true`  ⇒ ok / status="checked" / action="checkin",credits_delta=popup.points
  - `granted=false` ⇒ ok / status="already" / action="skip_already"(**今日已领,不是错误**)
  - 401/403 ⇒ SessionDead;业务码非 0 ⇒ BusinessError;5xx/429 ⇒ SoftRate(同其它平台)

新手任务(mobile_login / desktop_login / register_pack)由**同两个发放接口**驱动,不需要
额外 claim 端点:桌面端首启调 desktop grant 即同时落 desktop_login,移动端登录事件调
mobile grant 即落 mobile_login(实测流水 `biz_type=reward_grant` / `event_name=移动端登录奖励`)。
是否顺带领一次性新手奖励由 `claim_new_user` 控制(默认读环境变量
`IHUI_RACCOON_CLAIM_NEW_USER`,缺省关):它是对**账号级一次性权益**的写动作,
不适合在每次轮询里无条件触发。

端点(基址 https://xiaohuanxiong.com):
  GET  /api/web/points/v1/balance       → available/daily/monthly/reward/topup 分项
  GET  /api/web/points/v1/tasks         → 新手任务态
  POST /api/web/desktop/v1/login/points/grant  → 每日额度 / 桌面登录奖励
  POST /api/web/mobile/v1/login/points/grant   → 移动端登录奖励
鉴权:`Authorization: Bearer <JWT>`(cookie 形态实证 401,见 docs §2);令牌 30 天,
无 refresh_token ⇒ 到期只能重新登录后重采。

结构化 dict 契约与 checkin_engine / minimax / qoder / doubao 完全一致。
"""

from __future__ import annotations

import os
from typing import Any, Final

import httpx

from app.core.logging import get_logger
from app.services.checkin_engine import DEFAULT_TIMEOUT, get_http_client
from app.services.checkin_outbound import checkin_outbound_gate

logger = get_logger(__name__)

# 基址可由 IHUI_RACCOON_HOST 覆盖: 只用于把引擎指向本地模拟上游(scripts/raccoon-mock-upstream.mjs)
# 做离线演练;缺省仍是线上域名 ⇒ 生产路径零变化。真站身份验证(短信码)不可模拟,见 docs/raccoon-relay-api.md §7。
RACCOON_HOST: Final = (os.getenv("IHUI_RACCOON_HOST") or "https://xiaohuanxiong.com").rstrip("/")
PATH_BALANCE: Final = "/api/web/points/v1/balance"
PATH_TASKS: Final = "/api/web/points/v1/tasks"
PATH_SETTING_INFO: Final = "/api/web/office/v3/setting_info"
PATH_DAILY_CLAIM_PREPARE: Final = "/api/web/points/v2/daily-claim/prepare"
PATH_DAILY_CLAIM: Final = "/api/web/points/v2/daily-claim"
PATH_GRANT_DESKTOP: Final = "/api/web/desktop/v1/login/points/grant"
PATH_GRANT_MOBILE: Final = "/api/web/mobile/v1/login/points/grant"
# 2026-12-09 起每日积分改为「准备凭证 → 阿里云安全验证 → 领取」两段式;
# 旧 desktop grant 不再发这笔每日 300(仍保留用于兼容与一次性新手奖励)。
PATH_DAILY_CLAIM_PREPARE: Final = "/api/web/points/v2/daily-claim/prepare"
PATH_DAILY_CLAIM: Final = "/api/web/points/v2/daily-claim"

# 发放通道 → 端点 + 平台标识(bundle 内 ClientPlatform 枚举:'desktop-windows' / 'mobile-android')
GRANT_CHANNELS: Final[dict[str, tuple[str, str]]] = {
    "desktop": (PATH_GRANT_DESKTOP, "desktop-windows"),
    "mobile": (PATH_GRANT_MOBILE, "mobile-android"),
}

# 客户端版本头(与客户端同族;上游不做强校验,带上更贴近真实面)
_UA: Final = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) RaccoonWork/1.2.0 Chrome/138.0.7204.251 Safari/537.36"
)
_CLIENT_VERSION: Final = "v1.2.0"

# 新手任务键(服务端按登录事件判定;本引擎读态 + 按需领奖,不伪造登录事件)
NEW_USER_TASKS: Final = ("register_pack", "desktop_login", "mobile_login")


def raccoon_device_map_uid(device_map: dict[str, Any] | None) -> str | None:
    """号池 device_map → 展示用 uid(JWT sub,`pu-<uuid>` 形态)。"""
    dm = device_map or {}
    for key in ("uid", "user_id", "userId", "platform_user_id"):
        val = dm.get(key)
        if isinstance(val, (str, int)) and str(val).strip():
            return str(val).strip()
    return None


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


def _validate_token(token: str) -> str | None:
    """JWT 形状校验(三段 base64url)。返回错误消息或 None。"""
    tok = (token or "").strip()
    if not tok:
        return "未配置 token(小浣熊 auth.json 的 access_token),请在本机登录后重新提取"
    if tok.count(".") != 2 or len(tok) < 32:
        return "token 不是 JWT 三段式,非小浣熊访问令牌,请重新提取"
    return None


def _headers(token: str, platform: str) -> dict[str, str]:
    return {
        "authorization": f"Bearer {token}",
        "accept": "application/json, text/plain, */*",
        "user-agent": _UA,
        "X-Client-Platform": platform,
        "X-Client-Version": _CLIENT_VERSION,
    }


async def _api_get(
    path: str,
    token: str,
    *,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> tuple[int, Any]:
    """统一小浣熊 GET:Bearer 鉴权。返回 (http_status, json|None)。"""
    http = client if client is not None else get_http_client()
    url = f"{RACCOON_HOST}{path}"
    await checkin_outbound_gate.before_request("raccoon")
    try:
        resp = await http.get(url, headers=_headers(token, "desktop-windows"), timeout=timeout)
    except Exception as exc:  # 网络层:按 0 交回,由调用方判"网络异常"
        logger.warning("[checkin_raccoon] %s 请求异常: %s", path, exc)
        return 0, None
    checkin_outbound_gate.note_status(resp.status_code, "raccoon")
    try:
        return resp.status_code, resp.json()
    except Exception:
        return resp.status_code, None


async def _api_post(
    path: str,
    token: str,
    platform: str,
    *,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> tuple[int, Any]:
    """统一小浣熊 POST:空 JSON 体(发放接口只认头与鉴权)。返回 (http_status, json|None)。"""
    http = client if client is not None else get_http_client()
    url = f"{RACCOON_HOST}{path}"
    await checkin_outbound_gate.before_request("raccoon")
    try:
        resp = await http.post(url, headers=_headers(token, platform), json={}, timeout=timeout)
    except Exception as exc:
        logger.warning("[checkin_raccoon] POST %s 请求异常: %s", path, exc)
        return 0, None
    checkin_outbound_gate.note_status(resp.status_code, "raccoon")
    try:
        return resp.status_code, resp.json()
    except Exception:
        return resp.status_code, None


async def _api_post_json(
    path: str,
    token: str,
    payload: dict[str, Any],
    *,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> tuple[int, Any]:
    """网页每日领取专用 POST:带浏览器同源头与 JSON 体(对齐网页端 fetch)。"""
    http = client if client is not None else get_http_client()
    url = f"{RACCOON_HOST}{path}"
    headers = {
        "authorization": f"Bearer {token}",
        "accept": "application/json, text/plain, */*",
        "content-type": "application/json",
        "user-agent": _UA,
        "origin": "https://xiaohuanxiong.com",
        "referer": "https://xiaohuanxiong.com/work",
    }
    await checkin_outbound_gate.before_request("raccoon")
    try:
        resp = await http.post(url, headers=headers, json=payload, timeout=timeout)
    except Exception as exc:
        logger.warning("[checkin_raccoon] POST %s 请求异常: %s", path, exc)
        return 0, None
    checkin_outbound_gate.note_status(resp.status_code, "raccoon")
    try:
        return resp.status_code, resp.json()
    except Exception:
        return resp.status_code, None


async def _api_post_json(
    path: str,
    token: str,
    payload: dict[str, Any],
    *,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> tuple[int, Any]:
    """网页端 JSON POST(每日领取 prepare/claim),带同源头,贴近浏览器请求。"""
    http = client if client is not None else get_http_client()
    url = f"{RACCOON_HOST}{path}"
    headers = {
        "authorization": f"Bearer {token}",
        "accept": "application/json, text/plain, */*",
        "content-type": "application/json",
        "origin": RACCOON_HOST,
        "referer": f"{RACCOON_HOST}/work",
        "user-agent": _UA,
    }
    await checkin_outbound_gate.before_request("raccoon")
    try:
        resp = await http.post(url, headers=headers, json=payload, timeout=timeout)
    except Exception as exc:
        logger.warning("[checkin_raccoon] POST %s 请求异常: %s", path, exc)
        return 0, None
    checkin_outbound_gate.note_status(resp.status_code, "raccoon")
    try:
        return resp.status_code, resp.json()
    except Exception:
        return resp.status_code, None


def parse_daily_claim_prepare(body: dict[str, Any] | None) -> dict[str, Any]:
    """`/points/v2/daily-claim/prepare` → {code, claim_token, points, message}。"""
    if not isinstance(body, dict):
        return {
            "code": None,
            "claim_token": None,
            "points": None,
            "business_date": None,
            "message": "响应非 JSON",
        }
    code = body.get("code")
    data = body.get("data") if isinstance(body.get("data"), dict) else {}
    claim_token = data.get("claim_token")
    points = data.get("points")
    return {
        "code": code if isinstance(code, int) and not isinstance(code, bool) else None,
        "claim_token": claim_token.strip() if isinstance(claim_token, str) and claim_token.strip() else None,
        "points": points if isinstance(points, int) and not isinstance(points, bool) else None,
        "business_date": data.get("business_date") if isinstance(data.get("business_date"), str) else None,
        "message": str(body.get("message") or body.get("msg") or ""),
    }


def parse_daily_claim_result(body: dict[str, Any] | None) -> dict[str, Any]:
    """`/points/v2/daily-claim` → {code, status, granted_points, available_points, message}。"""
    if not isinstance(body, dict):
        return {
            "code": None,
            "status": None,
            "granted_points": None,
            "available_points": None,
            "message": "响应非 JSON",
        }
    code = body.get("code")
    data = body.get("data") if isinstance(body.get("data"), dict) else {}

    def _int(v: Any) -> int | None:
        return v if isinstance(v, int) and not isinstance(v, bool) else None

    status = data.get("status")
    return {
        "code": code if isinstance(code, int) and not isinstance(code, bool) else None,
        "status": status if isinstance(status, str) else None,
        "granted_points": _int(data.get("granted_points")),
        "available_points": _int(data.get("available_points")),
        "message": str(body.get("message") or body.get("msg") or ""),
    }


def daily_claim_auto_enabled() -> bool:
    """默认开启模拟人工领取;`IHUI_RACCOON_DAILY_CLAIM_AUTO=0` 可显式关闭。"""
    return os.environ.get("IHUI_RACCOON_DAILY_CLAIM_AUTO", "1").strip().lower() not in (
        "0",
        "false",
        "no",
        "off",
    )


def parse_balance(body: dict[str, Any] | None) -> dict[str, Any]:
    """balance 响应 → {code, available, daily, reward, monthly, owner_id, message}。

    字段名按真弹响应逐字取(见 docs §3.2);任一关键字段类型不符 ⇒ 记 None
    并保留 keys 供排查,绝不猜字段。
    """
    if not isinstance(body, dict):
        return {
            "code": None,
            "available": None,
            "daily": None,
            "reward": None,
            "monthly": None,
            "owner_id": None,
            "message": "响应非 JSON",
            "keys": [],
        }
    code = body.get("code")
    _raw_data = body.get("data")
    data: dict[str, Any] = _raw_data if isinstance(_raw_data, dict) else {}

    def _int(v: Any) -> int | None:
        return v if isinstance(v, int) and not isinstance(v, bool) else None

    return {
        "code": code if isinstance(code, int) and not isinstance(code, bool) else None,
        "available": _int(data.get("available_points")),
        "daily": _int(data.get("daily_points")),
        "reward": _int(data.get("reward_points")),
        "monthly": _int(data.get("monthly_points")),
        "owner_id": _int(data.get("owner_id")),
        "message": str(body.get("message") or body.get("msg") or ""),
        "keys": sorted(data.keys()) if isinstance(data, dict) else [],
    }


def parse_grant(body: dict[str, Any] | None) -> dict[str, Any]:
    """发放响应 → {code, granted, source, points, display_name, expire_at, message}。

    真弹形状:`{code:0, data:{granted:bool, popup:null|{source,display_name,points,expire_at}}}`。
    `granted` 非 bool ⇒ 记 None(未判定),不按 falsy 猜成"已领"。
    """
    if not isinstance(body, dict):
        return {
            "code": None,
            "granted": None,
            "source": None,
            "points": None,
            "display_name": None,
            "expire_at": None,
            "message": "响应非 JSON",
        }
    code = body.get("code")
    _raw_data = body.get("data")
    data: dict[str, Any] = _raw_data if isinstance(_raw_data, dict) else {}
    granted = data.get("granted")
    popup = data.get("popup") if isinstance(data.get("popup"), dict) else None

    def _int(v: Any) -> int | None:
        return v if isinstance(v, int) and not isinstance(v, bool) else None

    return {
        "code": code if isinstance(code, int) and not isinstance(code, bool) else None,
        "granted": granted if isinstance(granted, bool) else None,
        "source": str(popup["source"]) if popup and isinstance(popup.get("source"), str) else None,
        "points": _int(popup.get("points")) if popup else None,
        "display_name": str(popup["display_name"]) if popup and isinstance(popup.get("display_name"), str) else None,
        "expire_at": str(popup["expire_at"]) if popup and isinstance(popup.get("expire_at"), str) else None,
        "message": str(body.get("message") or body.get("msg") or ""),
    }


def parse_tasks(body: dict[str, Any] | None) -> dict[str, Any]:
    """tasks 响应 → {code, states, message}。

    `states` = {任务键: 状态字符串},只收 NEW_USER_TASKS 里登记过的键
    (上游新增键不静默当已知任务,原样留在 raw_keys 里供排查)。
    """
    if not isinstance(body, dict):
        return {"code": None, "states": {}, "message": "响应非 JSON", "raw_keys": []}
    code = body.get("code")
    _raw_data = body.get("data")
    data: dict[str, Any] = _raw_data if isinstance(_raw_data, dict) else {}
    raw_states = data.get("new_user_task_states")
    states: dict[str, str] = {}
    raw_keys: list[str] = []
    if isinstance(raw_states, list):
        for item in raw_states:
            if not isinstance(item, dict):
                continue
            key = item.get("key")
            status = item.get("status")
            if not isinstance(key, str):
                continue
            raw_keys.append(key)
            if key in NEW_USER_TASKS and isinstance(status, str):
                states[key] = status
    return {
        "code": code if isinstance(code, int) and not isinstance(code, bool) else None,
        "states": states,
        "message": str(body.get("message") or body.get("msg") or ""),
        "raw_keys": raw_keys,
    }


def parse_daily_point_claim(body: dict[str, Any] | None) -> dict[str, Any]:
    """setting_info.daily_point_claim → 每日积分手动领取态(2026-12-09 上游改版)。

    上游把每日 300 从「登录发放接口自动发」改为「设置/弹窗点领取 + 阿里云验证码」:
      GET /api/web/office/v3/setting_info → data.daily_point_claim
      {enabled: bool, status: "claimable"|"claimed", points: int, business_date_timestamp: ms}

    返回 {available, enabled, status, points, business_date_timestamp, code, message}。
    `available=False` 表示响应缺该字段(老账号或旧版上游) ⇒ 调用方回落到旧 grant 面。
    status 只认白名单字符串,其余记 None(不猜已领/未领)。
    """
    empty = {
        "available": False,
        "enabled": None,
        "status": None,
        "points": None,
        "business_date_timestamp": None,
        "code": None,
        "message": "",
    }
    if not isinstance(body, dict):
        empty["message"] = "响应非 JSON"
        return empty
    code = body.get("code")
    empty["code"] = code if isinstance(code, int) and not isinstance(code, bool) else None
    empty["message"] = str(body.get("message") or body.get("msg") or "")
    data = body.get("data")
    if not isinstance(data, dict):
        return empty
    raw = data.get("daily_point_claim")
    if not isinstance(raw, dict):
        return empty

    def _int(v: Any) -> int | None:
        return v if isinstance(v, int) and not isinstance(v, bool) else None

    status = raw.get("status")
    enabled = raw.get("enabled")
    return {
        "available": True,
        "enabled": enabled if isinstance(enabled, bool) else None,
        "status": status if status in ("claimable", "claimed") else None,
        "points": _int(raw.get("points")),
        "business_date_timestamp": _int(raw.get("business_date_timestamp")),
        "code": empty["code"],
        "message": empty["message"],
    }


def _int_or_none(v: Any) -> int | None:
    return v if isinstance(v, int) and not isinstance(v, bool) else None


def parse_daily_claim_prepare(body: dict[str, Any] | None) -> dict[str, Any]:
    """`POST /api/web/points/v2/daily-claim/prepare` 响应解析。

    真弹形状:`{code:0,data:{claim_token,business_date,points,registered_at}}`。
    claim_token 是一次性领取凭证;缺失或 code 非 0 ⇒ 未判定,不猜。
    """
    if not isinstance(body, dict):
        return {"code": None, "claim_token": None, "points": None, "business_date": None, "message": "响应非 JSON"}
    code = _int_or_none(body.get("code"))
    data = body.get("data") if isinstance(body.get("data"), dict) else {}
    token = data.get("claim_token")
    return {
        "code": code,
        "claim_token": token if isinstance(token, str) and token else None,
        "points": _int_or_none(data.get("points")),
        "business_date": data.get("business_date") if isinstance(data.get("business_date"), str) else None,
        "message": str(body.get("message") or body.get("msg") or ""),
    }


def parse_daily_claim_result(body: dict[str, Any] | None) -> dict[str, Any]:
    """`POST /api/web/points/v2/daily-claim` 响应解析。

    网页端只认 `data.status == "claimed"` 为成功(另带 granted_points/available_points)。
    这里额外容忍 `already*` 状态,已领按幂等不是失败。
    """
    if not isinstance(body, dict):
        return {
            "code": None, "status": None, "granted_points": None,
            "available_points": None, "message": "响应非 JSON",
        }
    code = _int_or_none(body.get("code"))
    data = body.get("data") if isinstance(body.get("data"), dict) else {}
    status = data.get("status")
    return {
        "code": code,
        "status": status if isinstance(status, str) else None,
        "granted_points": _int_or_none(data.get("granted_points")),
        "available_points": _int_or_none(data.get("available_points")),
        "message": str(body.get("message") or body.get("msg") or ""),
    }


def _classify(http_status: int | None, code: int | None) -> dict[str, Any] | None:
    """HTTP/业务码 → classified_error(契约同其它平台)。"""
    if http_status in (401, 403):
        return {"type": "SessionDead", "cooldown_seconds": -1}
    if http_status == 429:
        return {"type": "SoftRate", "cooldown_seconds": 600}
    if http_status is not None and http_status >= 500:
        return {"type": "SoftRate", "cooldown_seconds": 300}
    if code is not None and code != 0:
        return {"type": "BusinessError", "cooldown_seconds": 1800}
    return None


def _new_user_summary(states: dict[str, str]) -> str:
    """新手任务态一句话(只报登记过的键,未取到就不出现)。"""
    if not states:
        return ""
    done = [k for k in NEW_USER_TASKS if states.get(k) == "completed"]
    todo = [k for k in NEW_USER_TASKS if states.get(k) not in (None, "completed")]
    parts: list[str] = []
    if done:
        parts.append(f"已完成 {'/'.join(done)}")
    if todo:
        parts.append(f"待完成 {'/'.join(todo)}")
    return ";".join(parts)


def claim_new_user_default() -> bool:
    """是否顺带领一次性新手奖励(账号级权益,默认关;`IHUI_RACCOON_CLAIM_NEW_USER=1` 开)。"""
    return os.environ.get("IHUI_RACCOON_CLAIM_NEW_USER", "").strip().lower() in ("1", "true", "yes", "on")


async def raccoon_grant_login_reward(
    token: str,
    channel: str = "desktop",
    *,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> dict[str, Any]:
    """调用一条发放接口,返回 parse_grant 结果 + http_status。

    `channel` ∈ GRANT_CHANNELS(desktop=每日额度/桌面登录奖励;mobile=移动端登录奖励)。
    """
    entry = GRANT_CHANNELS.get(channel)
    if entry is None:
        return {**parse_grant(None), "http_status": None, "message": f"未知发放通道 {channel}"}
    path, platform = entry
    status, body = await _api_post(path, token, platform, timeout=timeout, client=client)
    parsed = parse_grant(body if isinstance(body, dict) else None)
    parsed["http_status"] = status if status > 0 else None
    return parsed


async def _reload_available(
    token: str, *, timeout: float = DEFAULT_TIMEOUT, client: httpx.AsyncClient | None = None
) -> int | None:
    """回读可用积分。任何一环不成立都返回 None(调用方按未判定处理,不猜)。"""
    status, body = await _api_get(PATH_BALANCE, token, timeout=timeout, client=client)
    if status != 200 or not isinstance(body, dict):
        return None
    parsed = parse_balance(body)
    if parsed["code"] != 0:
        return None
    available = parsed["available"]
    return available if isinstance(available, int) and not isinstance(available, bool) else None


async def _recheck_daily_claim_after_browser(
    token: str,
    baseline_available: int,
    *,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> dict[str, Any] | None:
    """浏览器腿报未完成时复核权威面（2027-01-02 生产实测）。

    小浣熊页面在部分账号/场景下会自行完成领取或领取后不再展示「领取积分」按钮；
    页面侧找不到按钮不代表积分没到账。若 setting_info 已变成 claimed，以余额差量
    记账（到账记 checkin，余额未变记 already），不得把已到账误报成 claim_required。
    复核仍不可用/仍为 claimable 时返回 None，保留原失败结论交后续重试。
    """
    s_status, s_body = await _api_get(PATH_SETTING_INFO, token, timeout=timeout, client=client)
    if s_status != 200:
        return None
    claim = parse_daily_point_claim(s_body if isinstance(s_body, dict) else None)
    if not (
        claim.get("available")
        and claim.get("enabled") is True
        and claim.get("status") == "claimed"
    ):
        return None
    after_available = await _reload_available(token, timeout=timeout, client=client)
    credits = after_available if after_available is not None else baseline_available
    delta = max(0, credits - baseline_available) if after_available is not None else 0
    if delta > 0:
        return {
            "ok": True,
            "status": "checked",
            "action": "checkin",
            "credits_delta": delta,
            "credits": credits,
            "dailyClaim": claim,
            "message": (
                f"浏览器复核确认每日积分已领取 +{delta};"
                f"可用 {baseline_available} → {credits}"
            ),
        }
    return {
        "ok": True,
        "status": "already",
        "action": "skip_already",
        "credits_delta": 0,
        "credits": credits,
        "dailyClaim": claim,
        "message": f"浏览器复核确认今日每日积分已领取;当前可用 {credits}",
    }


async def _raccoon_claim_daily_auto(
    token: str,
    *,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> dict[str, Any]:
    """模拟人工领取每日积分：在项目自有浏览器真实页面完成「领取积分」+ 滑块。

    2026-12-31 实测：仅在真实页面上点页面自己的「领取积分」并拖真实阿里云滑块才能通过；
    注入自建验证码实例拿到的 captcha_param 会被上游判 `1000201 captcha_invalid`。
    页面原生 JS 自己完成 prepare → 滑块 → daily-claim，本函数只收结果。
    返回 status ∈ claimed / already / claim_required / auth_expired / failed；
    不抛异常，验证失败时保留 claim_required，绝不误报已领。
    """
    if not daily_claim_auto_enabled():
        return {"status": "claim_required", "message": "自动领取已关闭(IHUI_RACCOON_DAILY_CLAIM_AUTO=0)"}

    from app.services.raccoon_daily_claim import claim_raccoon_daily_in_browser

    cap = await claim_raccoon_daily_in_browser(token, timeout=max(float(timeout), 90.0))
    status = cap.get("status")
    if cap.get("ok") and status == "claimed":
        points = int(cap.get("granted_points") or 0)
        return {
            "status": "claimed",
            "granted_points": points,
            "available_points": cap.get("available_points"),
            "attempts": cap.get("attempts"),
            "message": f"模拟人工领取成功 +{points}",
        }
    if cap.get("ok") and status == "already":
        return {
            "status": "already",
            "granted_points": 0,
            "available_points": cap.get("available_points"),
            "attempts": cap.get("attempts"),
            "message": "每日积分已领取(幂等)",
        }
    if status == "auth_expired":
        return {
            "status": "auth_expired",
            "http_status": cap.get("http_status"),
            "message": cap.get("error") or "每日领取会话失效,请重新登录后重采 auth.json",
        }
    return {
        "status": "claim_required",
        "browserUnavailable": bool(cap.get("browser_unavailable")),
        "attempts": cap.get("attempts"),
        "message": f"模拟人工验证未完成: {cap.get('error') or '未取得 captcha_param'}",
    }


async def raccoon_checkin_account(
    name: str,
    token: str,
    device_map: dict[str, Any],
    *,
    claim_new_user: bool | None = None,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> dict[str, Any]:
    """小浣熊单账号签到 = 真领取每日额度(desktop grant)。

    流程:读 balance 基线 → POST desktop grant → 按 granted 判定。
    返回值形状与 checkin_engine 五平台一致:
      - granted=true  ⇒ ok / status="checked" / action="checkin",credits_delta=本轮得分
      - granted=false ⇒ ok / status="already" / action="skip_already"(今日已发,幂等)
    `claim_new_user` 为真时额外调 mobile grant 领一次性移动端奖励(结果在
    `new_user_grant` 键;失败不影响主判定,只写 warning)。
    """
    result = _base_result(name, raccoon_device_map_uid(device_map))
    err = _validate_token(token)
    if err:
        result["message"] = err
        result["classified_error"] = {"type": "SessionDead", "cooldown_seconds": -1}
        return result

    # 1) 基线余额(失败即中止:拿不到基线就无法判 delta)
    status, body = await _api_get(PATH_BALANCE, token, timeout=timeout, client=client)
    result["http_status"] = status if status > 0 else None
    if status in (0, -1):
        result["message"] = "网络异常"
        return result
    baseline = parse_balance(body if isinstance(body, dict) else None)
    result["code"] = baseline["code"]
    if status in (401, 403):
        result["classified_error"] = {"type": "SessionDead", "cooldown_seconds": -1}
        result["message"] = f"小浣熊会话失效(HTTP {status}),请在本机登录后重新提取 auth.json"
        return result
    if baseline["code"] != 0:
        cls = _classify(status, baseline["code"])
        if cls:
            result["classified_error"] = cls
        result["message"] = f"balance 查询失败: code={baseline['code']} {baseline['message']}".strip()
        return result
    if baseline["available"] is None:
        result["message"] = f"balance 200 但 available_points 非整数(键=[{','.join(baseline['keys'])}]) ⇒ 未判定"
        return result

    result["credits"] = baseline["available"]

    # 1.5) 每日积分领取态(2026-12-09 上游改版后的权威面)
    # setting_info.daily_point_claim 是客户端弹窗「领取积分」的开关;旧 desktop grant
    # 在改版后固定回 granted=false(不再代表今日已领),只按它会误报 already。
    s_status, s_body = await _api_get(PATH_SETTING_INFO, token, timeout=timeout, client=client)
    daily_claim = parse_daily_point_claim(s_body if isinstance(s_body, dict) else None)
    result["dailyClaim"] = daily_claim
    if s_status in (401, 403):
        result["classified_error"] = {"type": "SessionDead", "cooldown_seconds": -1}
        result["message"] = f"设置接口会话失效(HTTP {s_status}),请重新登录后重采 auth.json"
        return result
    if (
        s_status == 200
        and daily_claim["available"]
        and daily_claim["enabled"] is True
        and daily_claim["status"] == "claimable"
    ):
        auto = await _raccoon_claim_daily_auto(token, timeout=timeout, client=client)
        result["dailyClaimAuto"] = auto
        if auto["status"] == "auth_expired":
            result["classified_error"] = {"type": "SessionDead", "cooldown_seconds": -1}
            result["message"] = auto.get("message") or "每日领取会话失效,请重新登录后重采 auth.json"
            return result
        if auto["status"] == "claimed":
            points = int(auto.get("granted_points") or 0)
            after_available = await _reload_available(token, timeout=timeout, client=client)
            new_credits = (
                after_available if after_available is not None else baseline["available"] + points
            )
            result.update(
                ok=True,
                status="checked",
                action="checkin",
                credits_delta=points,
                credits=new_credits,
                message=(
                    f"模拟人工领取每日积分成功 +{points};"
                    f"可用 {baseline['available']} → {new_credits}"
                ),
            )
            return result
        if auto["status"] == "already":
            result.update(
                ok=True,
                status="already",
                action="skip_already",
                credits_delta=0,
                message=f"今日每日积分已领取;当前可用 {baseline['available']}",
            )
            return result
        # 浏览器报未完成时先复核权威领取态：页面自动领/他处已领导致按钮消失时，
        # 实际积分已到账，必须按复核结果记账而不能误报失败。
        recheck = await _recheck_daily_claim_after_browser(
            token, baseline["available"], timeout=timeout, client=client
        )
        if recheck is not None:
            result.update(recheck)
            return result
        detail = auto.get("message") or "模拟人工领取未完成"
        hint = (
            "请先打开智汇AI桌面端并保持内置浏览器可用;也可打开 https://xiaohuanxiong.com/work 点击「领取积分」完成验证"
            if auto.get("browserUnavailable")
            else "可稍后重试或打开 https://xiaohuanxiong.com/work 点击「领取积分」完成验证"
        )
        # 未领到积分必须 ok=False:调度器 _settled_today 只认 ok=True 为今日
        # 已结算,若这里置真会把「待领取/验证失败」误当已签到,当天不再补领。
        result.update(
            ok=False,
            status="claimable",
            action="claim_required",
            credits_delta=0,
            message=f"今日每日积分待领取:{detail};{hint}",
        )
        return result

    # 2) 领取每日额度(desktop grant:旧版含每日 300 + 桌面端登录一次性奖励)
    grant = await raccoon_grant_login_reward(token, "desktop", timeout=timeout, client=client)
    g_status = grant["http_status"]
    if g_status in (401, 403):
        result["classified_error"] = {"type": "SessionDead", "cooldown_seconds": -1}
        result["message"] = f"发放接口会话失效(HTTP {g_status}),请重新登录客户端后重采 auth.json"
        return result
    if g_status in (0, None):
        result["message"] = "发放接口网络异常 ⇒ 未判定,本轮不记失败原因"
        return result
    result["code"] = grant["code"] if grant["code"] is not None else result["code"]
    if grant["code"] != 0:
        cls = _classify(g_status, grant["code"])
        if cls:
            result["classified_error"] = cls
        result["message"] = f"发放失败: code={grant['code']} {grant['message']}".strip()
        return result
    if grant["granted"] is None:
        result["message"] = "发放接口 200 但 granted 非布尔 ⇒ 未判定(不猜已领)"
        return result

    if grant["granted"]:
        points = grant["points"] or 0
        result.update(
            ok=True,
            status="checked",
            action="checkin",
            credits_delta=points,
            credits=baseline["available"] + points,
            message=(
                f"领取成功 +{points}({grant['display_name'] or grant['source'] or '登录奖励'});"
                f"可用 {baseline['available']} → {baseline['available'] + points}"
            ),
        )
    else:
        already_msg = (
            "setting_info 确认今日每日积分已领取(status=claimed)"
            if daily_claim["available"] and daily_claim["status"] == "claimed"
            else "今日额度已发放(幂等 granted=false)"
        )
        result.update(
            ok=True,
            status="already",
            action="skip_already",
            credits_delta=0,
            message=f"{already_msg};当前可用 {baseline['available']}",
        )

    # 3) 一次性新手奖励(默认关;显式开启才动账号级权益)
    want_new_user = claim_new_user_default() if claim_new_user is None else claim_new_user
    if want_new_user:
        mobile = await raccoon_grant_login_reward(token, "mobile", timeout=timeout, client=client)
        result["new_user_grant"] = {
            "granted": mobile["granted"],
            "source": mobile["source"],
            "points": mobile["points"],
            "http_status": mobile["http_status"],
        }
        if mobile["granted"]:
            extra = mobile["points"] or 0
            result["credits_delta"] = (result["credits_delta"] or 0) + extra
            result["credits"] = (result["credits"] or 0) + extra
            result["message"] += f";移动端登录奖励 +{extra}"
        elif mobile["granted"] is None:
            result["warning"] = "移动端奖励发放未判定(granted 非布尔)"

    # 3.5) 余额以**回读**为准。发放接口的 popup 只报一笔,同一批可能还带其它笔
    # (实测桌面端一次性 3000 + 每日 300 同次到账,popup 仅报 3000),按 popup 推算会把
    # 余额与 delta 一起报少 —— 那是观测口径问题,不是上游少发。
    # 但回读也可能滞后(余额未推进),那时不能把 delta 抹成 0:保留发放回执的推算值并标来源。
    after_available = await _reload_available(token, timeout=timeout, client=client)
    estimated_credits = baseline["available"] + (result.get("credits_delta") or 0)
    if result.get("status") == "checked":
        if after_available is not None and after_available > baseline["available"]:
            result["credits"] = after_available
            result["credits_delta"] = after_available - baseline["available"]
            result["creditsSource"] = "balance_reload"
            result["message"] += f";余额回读 {baseline['available']} → {after_available}"
        elif after_available is not None:
            result["credits"] = estimated_credits
            result["creditsSource"] = "popup_estimate"
            result["message"] += f";余额回读仍为 {after_available}(未推进),credits 取发放回执推算"
        else:
            result["creditsSource"] = "popup_estimate"
            result["warning"] = ";".join(
                x for x in (result.get("warning"), "余额回读失败,credits 为推算值") if x
            )

    # 4) 新手任务态顺带核对(只读;失败不阻塞主判定)
    t_status, t_body = await _api_get(PATH_TASKS, token, timeout=timeout, client=client)
    tasks = parse_tasks(t_body if isinstance(t_body, dict) else None)
    if t_status == 200 and tasks["code"] == 0:
        summary = _new_user_summary(tasks["states"])
        if summary:
            result["warning"] = ";".join(x for x in (result["warning"], f"新手任务:{summary}") if x)
    elif t_status in (401, 403):
        result["warning"] = ";".join(x for x in (result["warning"], f"任务态未取到(HTTP {t_status}),余额面正常") if x)

    return result


async def raccoon_probe_status(
    name: str,
    token: str,
    device_map: dict[str, Any],
    *,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> tuple[bool, bool | None, int | None, str]:
    """只读探针:balance 一把梭(不触发任何写侧)。

    返回 (ok, checked_in|None, credits|None, message);`checked_in` 三态:
    True=今日额度在手(daily>0)/ False=daily=0 且今日未发 / None=未判定。
    """
    err = _validate_token(token)
    if err:
        return False, None, None, err
    status, body = await _api_get(PATH_BALANCE, token, timeout=timeout, client=client)
    if status in (0, -1):
        return False, None, None, "网络异常"
    parsed = parse_balance(body if isinstance(body, dict) else None)
    if status in (401, 403):
        return False, None, None, f"会话失效(HTTP {status})"
    if parsed["code"] != 0:
        return False, None, None, f"balance code={parsed['code']} {parsed['message']}".strip()
    if parsed["available"] is None:
        return False, None, None, "balance 形状不符(available_points 非整数)⇒ 未判定"
    # 2026-12-09 起每日积分改为 setting_info.daily_point_claim 手动领取态;
    # 只有该面没有/未启用时才回落到旧 balance.daily_points 判定。
    s_status, s_body = await _api_get(PATH_SETTING_INFO, token, timeout=timeout, client=client)
    if s_status in (401, 403):
        return False, None, None, f"设置接口会话失效(HTTP {s_status})"
    daily_claim = parse_daily_point_claim(s_body if isinstance(s_body, dict) else None)
    if s_status == 200 and daily_claim["available"] and daily_claim["enabled"] is True:
        if daily_claim["status"] == "claimed":
            return (
                True,
                True,
                parsed["available"],
                f"每日积分已领取(status=claimed,可用={parsed['available']})",
            )
        if daily_claim["status"] == "claimable":
            return (
                True,
                False,
                parsed["available"],
                f"每日积分待领取(status=claimable,可用={parsed['available']};需浏览器点击领取并完成安全验证)",
            )
        return True, None, parsed["available"], "setting_info.daily_point_claim 缺合法 status ⇒ 未判定"
    daily = parsed["daily"]
    if daily is None:
        return True, None, parsed["available"], "daily_points 缺失 ⇒ 今日到账未判定"
    if daily > 0:
        return True, True, parsed["available"], f"每日额度在账(daily={daily},可用={parsed['available']})"
    return True, False, parsed["available"], f"今日每日额度未领(daily=0,可用={parsed['available']})"


async def raccoon_query_credits(
    token: str,
    device_map: dict[str, Any],
    *,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> dict[str, Any]:
    """余额查询:balance.available_points(只读,快照用)。

    返回 {"error": str|None, "remaining": int|None};契约对齐
    doubao_query_credits 供快照循环统一消费。
    """
    err = _validate_token(token)
    if err:
        return {"error": err, "remaining": None}
    status, body = await _api_get(PATH_BALANCE, token, timeout=timeout, client=client)
    if status in (0, -1):
        return {"error": "网络异常", "remaining": None}
    parsed = parse_balance(body if isinstance(body, dict) else None)
    if status in (401, 403):
        return {"error": f"会话失效(HTTP {status})", "remaining": None}
    if parsed["code"] != 0:
        return {"error": f"balance code={parsed['code']} {parsed['message']}".strip(), "remaining": None}
    if parsed["available"] is None:
        return {"error": "balance 形状不符(available_points 非整数)", "remaining": None}
    return {"error": None, "remaining": parsed["available"]}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
