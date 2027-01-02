# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""华为云码道(CodeArts Agent)每日签到领积分引擎 — 2027-01-01 立。

协议来源与实弹验证:
- 官方活动「每日签到领积分」个人体验版/轻享版每日 50 积分,活动期
  2026-10-27 20:00 ~ 2027-02-28 23:59:59(UTC+8),当日领取当日有效;
- 客户端运营活动接口(与 CodeArts IDE 插件同一面,已用生产 2 个永久 AK/SK
  账号实弹 GET 200 + claim 200 验证):
    GET  https://snap-access.cn-north-4.myhuaweicloud.com/v1/ops/delivery?channel=IDE
         → {code:0, data:{items:[{campaignId,type,title,benefitAmount,benefitUnit,
            status,claimable,extra:{triggerEvent,triggerMode}}]}}
    POST https://snap-access.cn-north-4.myhuaweicloud.com/v1/ops/claim
         body {campaignId, channel:"IDE", idempotentKey:<uuid4>}
         → {code:0, data:{status:"CLAIMED", totalAmount:50, ...}}
- 只有服务端明确 claimable=true 的每日签到活动才领取,绝不伪造报名/邀请/
  学生认证等需要真实事件的奖励;领取响应必须 code=0 且 data.status 属于
  CLAIMED/CONFIRMED/CONSUMED 才记成功,杜绝"接口 200 就当到账"的假绿。
- 鉴权:号池永久访问密钥(AK/SK, token 为空)或 STS 临时凭据(security_token);
  每请求 SDK-HMAC-SHA256 签名,坑位与 api 侧 codearts-signer.ts 同源:
  ① CanonicalURI 逐段 RFC3986 编码后强制补尾斜杠;
  ② CanonicalHeaders 每行自带尾 \\n,拼装时又多一个 \\n(SignedHeaders 前多空行)。
  金标准向量单测与 TS 版逐字对齐,防止两套实现漂移。

结构化 dict 契约与 checkin_engine / raccoon / zcode 完全一致:
  credits / credits_delta = 本次真实到账积分数(benefitUnit=CREDIT 记为积分);
  ok=True + action=skip_already 仅当服务端候选全部为 CLAIMED 状态。
"""

from __future__ import annotations

import hashlib
import hmac
import json
import uuid
from datetime import UTC, datetime
from typing import Any, Final
from urllib.parse import parse_qsl, quote, unquote, urlsplit

import httpx

from app.core.logging import get_logger
from app.services.checkin_engine import DEFAULT_TIMEOUT, get_http_client
from app.services.checkin_outbound import checkin_outbound_gate

logger = get_logger(__name__)

SNAP_HOST: Final = "https://snap-access.cn-north-4.myhuaweicloud.com"
SNAP_HOST_FALLBACK: Final = "https://snap-access.cn-north-4.myhuaweicloud.cn"
SNAP_HOSTS: Final = (SNAP_HOST, SNAP_HOST_FALLBACK)
PATH_DELIVERY: Final = "/v1/ops/delivery"
PATH_CLAIM: Final = "/v1/ops/claim"
# 积分套餐统计(GET 只读,与官方 CodeArts IDE 插件同源;2027-01-02 生产
# 两个启用账号实弹 200:data.package.is_credit_package=true,
# data.metrics[name=usageTotalPackageCredit].package_credit_remain=100/50)。
PATH_STATS: Final = "/snap-manager/v1/statistics/plugin"
DELIVERY_CHANNEL: Final = "IDE"

PLUGIN_VERSION: Final = "26.9.902"
SDK_SIGNING_ALGORITHM: Final = "SDK-HMAC-SHA256"

# 每日签到候选排除词:这些是运营活动里同挂 USER_LOGIN 的一次性/资格类奖励,
# 需要真实报名/邀请/认证事件,不能混进每日签到候选。
_NON_DAILY_KEYWORDS: Final = (
    "报名",
    "邀请",
    "学生",
    "认证",
    "助力",
    "分享",
    "拉新",
    "参赛",
    "竞赛",
)

_CLAIMED_STATUSES: Final = frozenset({"CLAIMED", "CONFIRMED", "CONSUMED"})
_AUTH_ERROR_CODES: Final = frozenset({"APIG.0301", "APIG.0303", "APIG.0602"})


# ---------------------------------------------------------------------------
# SDK-HMAC-SHA256 签名纯函数(与 apps/api/.../codearts-signer.ts 同源)
# ---------------------------------------------------------------------------


def js_url_encode(value: str) -> str:
    """RFC3986 unreserved 之外一律 %XX 大写(JS signer 口径,不能直接用 quote 默认 safe)。"""
    return quote(value.encode("utf-8"), safe="-._~")


def sha256_hex(data: str | bytes) -> str:
    if isinstance(data, str):
        data = data.encode("utf-8")
    return hashlib.sha256(data).hexdigest()


def canonical_uri(path: str) -> str:
    """逐段解码再编码 + 强制补尾斜杠(华为云 JS signer 怪癖 ①)。"""
    raw = path or "/"
    encoded = "/".join(js_url_encode(unquote(seg)) for seg in raw.split("/"))
    return encoded if encoded.endswith("/") else encoded + "/"


def canonical_query(query: str) -> str:
    """键、值各自排序后再编码,同名多值也排序(对齐 URLSearchParams 语义)。"""
    if not query:
        return ""
    grouped: dict[str, list[str]] = {}
    for key, value in parse_qsl(query, keep_blank_values=True):
        grouped.setdefault(key, []).append(value)
    parts: list[str] = []
    for key in sorted(grouped):
        for value in sorted(grouped[key]):
            parts.append(f"{js_url_encode(key)}={js_url_encode(value)}")
    return "&".join(parts)


def sdk_date_of(now: datetime | None = None) -> str:
    return (now or datetime.now(UTC)).astimezone(UTC).strftime("%Y%m%dT%H%M%SZ")


def sign_request(
    *,
    access_key_id: str,
    secret_access_key: str,
    security_token: str | None,
    method: str,
    url: str,
    body: str | bytes | None,
    headers: dict[str, str],
    sdk_date: str | None = None,
) -> dict[str, str]:
    """生成完整签名请求头(返回新 dict,不改入参;键统一小写)。

    POST/PUT/PATCH 的 body 参与签名(与发送字节必须完全一致),其余方法按空 body。
    """
    parsed = urlsplit(url)
    out: dict[str, str] = {key.lower(): value for key, value in headers.items()}
    out["host"] = parsed.netloc
    out["x-sdk-date"] = sdk_date or out.get("x-sdk-date") or sdk_date_of()
    if security_token:
        out["x-security-token"] = security_token

    if method.upper() in ("PUT", "PATCH", "POST"):
        payload = body.encode("utf-8") if isinstance(body, str) else (body or b"")
    else:
        payload = b""
    payload_hash = sha256_hex(payload)

    names = sorted(out)
    # 怪癖 ②:每行自带尾 \n,join 时又补一个 \n ⇒ SignedHeaders 前多一个空行
    canonical_headers = "".join(f"{name}:{out[name].strip()}\n" for name in names)
    signed_headers = ";".join(names)
    canonical_request = "\n".join(
        [
            method.upper(),
            canonical_uri(parsed.path),
            canonical_query(parsed.query),
            canonical_headers,
            signed_headers,
            payload_hash,
        ]
    )
    string_to_sign = "\n".join(
        [SDK_SIGNING_ALGORITHM, out["x-sdk-date"], sha256_hex(canonical_request)]
    )
    signature = hmac.new(
        secret_access_key.encode("utf-8"),
        string_to_sign.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    out["Authorization"] = (
        f"{SDK_SIGNING_ALGORITHM} Access={access_key_id}, "
        f"SignedHeaders={signed_headers}, Signature={signature}"
    )
    return out


# ---------------------------------------------------------------------------
# 请求与响应解析
# ---------------------------------------------------------------------------


def _derive_session_id(domain_id: str, access_key_id: str) -> str:
    """与 api 侧 codearts-adapter.deriveSessionId 同一算法(32 hex,稳定复用)。"""
    return f"ses_{sha256_hex(f'{domain_id}|{access_key_id}')[:32]}"


def _identity_headers(domain_id: str, access_key_id: str) -> dict[str, str]:
    """CodeArts IDE 插件同族身份头(运营活动接口必须带 Agent-Type: PromptCenter)。"""
    trace = uuid.uuid4().hex
    span = uuid.uuid4().hex[:16]
    session_id = _derive_session_id(domain_id, access_key_id)
    now_iso = datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
    return {
        "content-type": "application/json",
        "app-id": "CodeAgent3.0",
        "x-ot-function": "agent-general",
        "x-ot-trace-id": trace,
        "x-ot-span-id": span,
        "x-snap-traceid": f"{trace}_{span}",
        "x-ot-client-type": "IDE",
        "x-ot-client-version": PLUGIN_VERSION,
        "plugin-name": "codemate_vscode",
        "plugin-version": PLUGIN_VERSION,
        "ide-name": "VSCode",
        "ide-version": PLUGIN_VERSION,
        "created-time": now_iso,
        "user-msg-id": f"msg_{uuid.uuid4().hex[:24]}",
        "x-ot-session-id": session_id,
        "x-ot-parent-session-id": "",
        "user-session-id": session_id,
        "is_confidential": "false",
        "X-Language": "zh-cn",
        "Agent-Type": "PromptCenter",
    }


def _clean_token(token: str | None) -> str:
    """永久 AK/SK 形态的 token 为空串;兼容旧数据里被字面量化的 '""'。"""
    tok = (token or "").strip()
    if tok in ('""', "''"):
        return ""
    return tok


def codearts_credentials(
    token: str | None, device_map: dict[str, Any] | None
) -> tuple[str, str, str, str] | None:
    """从 device_map + token 取出 (AK, SK, security_token, domain_id);缺 AK/SK 返回 None。"""
    dm = device_map or {}
    nested = dm.get("codearts_secrets")
    nested_d = nested if isinstance(nested, dict) else {}
    ak_raw = dm.get("codearts_access_key_id") or nested_d.get("accessKeyId")
    sk_raw = dm.get("codearts_secret_access_key") or nested_d.get("secretAccessKey")
    dom_raw = dm.get("codearts_domain_id") or nested_d.get("domainId") or ""
    ak = str(ak_raw or "").strip()
    sk = str(sk_raw or "").strip()
    if not ak or not sk:
        return None
    st = _clean_token(token)
    if not st:
        st = _clean_token(str(dm.get("codearts_security_token") or ""))
    return ak, sk, st, str(dom_raw or "").strip()


def _int_code(value: Any) -> int | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, int):
        return value
    if isinstance(value, str):
        try:
            return int(value.strip())
        except ValueError:
            return None
    return None


def _as_int(value: Any) -> int:
    if isinstance(value, bool) or value is None:
        return 0
    try:
        return int(round(float(value)))
    except (TypeError, ValueError):
        return 0


def parse_activity(raw: Any) -> dict[str, Any] | None:
    """单条运营活动 → 统一骨架;非法条目返回 None。"""
    if not isinstance(raw, dict):
        return None
    if raw.get("campaignId") is None:
        return None
    extra = raw.get("extra") if isinstance(raw.get("extra"), dict) else {}
    return {
        "campaign_id": raw.get("campaignId"),
        "type": str(raw.get("type") or ""),
        "title": str(raw.get("title") or ""),
        "amount": _as_int(raw.get("benefitAmount")),
        "unit": str(raw.get("benefitUnit") or ""),
        "status": str(raw.get("status") or "").upper(),
        "claimable": raw.get("claimable") is True,
        "trigger_event": str(extra.get("triggerEvent") or ""),
        "trigger_mode": str(extra.get("triggerMode") or ""),
    }


def parse_delivery(body: Any) -> dict[str, Any]:
    """delivery 响应信封 → {code, message, items, ended_count, non_json}。"""
    if not isinstance(body, dict):
        return {"code": None, "message": "响应非 JSON", "items": [], "ended_count": 0, "non_json": True}
    data = body.get("data") if isinstance(body.get("data"), dict) else {}
    items_raw = data.get("items") if isinstance(data.get("items"), list) else []
    ended_raw = data.get("endedCampaigns") if isinstance(data.get("endedCampaigns"), list) else []
    items = [parsed for parsed in (parse_activity(x) for x in items_raw) if parsed is not None]
    return {
        "code": _int_code(body.get("code")),
        "message": str(body.get("message") or body.get("msg") or ""),
        "items": items,
        "ended_count": len(ended_raw),
        "non_json": False,
    }


def is_daily_candidate(activity: dict[str, Any]) -> bool:
    """是否真正的每日签到/每日登录活动(排除报名礼、邀请、学生认证等一次性奖励)。"""
    title = activity["title"]
    if any(word in title for word in _NON_DAILY_KEYWORDS):
        return False
    if "签到" in title:
        return True
    if activity["type"] != "USER_LOGIN":
        return False
    return (
        activity["trigger_event"] == "user.login"
        or "每日" in title
        or "登录" in title
    )


def pick_daily(activities: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """挑出全部每日签到候选(可能多个:如每日签到+赛事签到),逐个领取不遗漏。"""
    picked = [a for a in activities if is_daily_candidate(a)]
    picked.sort(key=lambda a: (not a["claimable"], -a["amount"]))
    return picked


def is_already_claimed(activity: dict[str, Any]) -> bool:
    return not activity["claimable"] and activity["status"] in _CLAIMED_STATUSES


def classify_claim(body: Any, activity: dict[str, Any]) -> tuple[str, str, int, int | None]:
    """领取响应分类 → (status, message, credits, code)。只有服务端确认 CLAIMED 才算成功。"""
    if not isinstance(body, dict):
        return "failed", "领取响应非 JSON", 0, None
    code = _int_code(body.get("code"))
    message = str(body.get("message") or body.get("msg") or "")
    if code == 40001:
        return "already", message or "今日已领取", 0, code
    if code != 0:
        return "failed", f"领取失败 [{code}]：{message or '上游未给原因'}", 0, code
    data = body.get("data") if isinstance(body.get("data"), dict) else {}
    status = str(data.get("status") or "").upper()
    if status not in _CLAIMED_STATUSES:
        return "failed", f"领取响应未确认到账（status={status or '缺失'}）", 0, code
    amount = _as_int(data.get("totalAmount")) or activity["amount"]
    return "success", f"签到成功 +{amount} 积分", amount, code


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


def _classify_http(
    http_status: int | None, body: Any, *, is_claim: bool = False
) -> dict[str, Any] | None:
    """鉴权/限流/挑战错误分类;普通业务失败不落长冷却,交给补跑重试。"""
    err_code = ""
    if isinstance(body, dict):
        err_code = str(body.get("error_code") or body.get("code") or "")
    label = "领取" if is_claim else "活动查询"
    if http_status in (401, 403) or err_code in _AUTH_ERROR_CODES:
        return {
            "type": "BusinessError",
            "cooldown_seconds": 3600,
            "reason": f"{label}鉴权失败: HTTP {http_status} {err_code}".strip(),
        }
    if http_status == 429:
        return {"type": "SoftRate", "cooldown_seconds": 60}
    if http_status is not None and http_status >= 500:
        return {"type": "SoftRate", "cooldown_seconds": 300}
    return None


async def _signed_request(
    method: str,
    path: str,
    *,
    credentials: tuple[str, str, str, str],
    query: str = "",
    payload: dict[str, Any] | None = None,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> tuple[int, Any]:
    """签名发送(主域名失败/5xx 时切备用 .cn 域名);返回 (http_status, json|None)。

    0 = 网络异常;调用方据此判失败,绝不冒绿。
    """
    ak, sk, st, domain = credentials
    http = client if client is not None else get_http_client()
    body_bytes: bytes | None = None
    if payload is not None:
        body_bytes = json.dumps(payload, separators=(",", ":"), ensure_ascii=False).encode("utf-8")

    last: tuple[int, Any] = (0, None)
    for index, host in enumerate(SNAP_HOSTS):
        url = f"{host}{path}"
        if query:
            url = f"{url}?{query}"
        headers = _identity_headers(domain, ak)
        headers = sign_request(
            access_key_id=ak,
            secret_access_key=sk,
            security_token=st,
            method=method,
            url=url,
            body=body_bytes,
            headers=headers,
        )
        await checkin_outbound_gate.before_request("codearts")
        try:
            resp = await http.request(
                method,
                url,
                headers=headers,
                content=body_bytes,
                timeout=timeout,
            )
        except Exception as exc:  # noqa: BLE001 — 网络异常交回调用方判失败
            logger.warning("[checkin_codearts] %s %s 请求异常: %s", method, path, exc)
            last = (0, None)
            continue
        checkin_outbound_gate.note_status(resp.status_code, "codearts")
        try:
            parsed = resp.json()
        except Exception:
            parsed = None
        if resp.status_code >= 500 and index < len(SNAP_HOSTS) - 1:
            last = (resp.status_code, parsed)
            continue
        return resp.status_code, parsed
    return last


async def codearts_checkin_account(
    name: str,
    token: str,
    device_map: dict[str, Any],
    *,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> dict[str, Any]:
    """单号一次签到:GET 运营活动 → 筛每日签到 → 逐个 POST claim(幂等键=uuid4)。"""
    dm = device_map or {}
    uid = str(dm.get("pool_uid") or dm.get("uid") or name or "")
    result = _base_result(name, uid)
    creds = codearts_credentials(token, dm)
    if creds is None:
        result["message"] = "未配置 CodeArts 访问密钥(AK/SK),请从号池同步凭据后重试"
        return result

    # 1) 只读拉取运营活动列表
    d_status, d_body = await _signed_request(
        "GET",
        PATH_DELIVERY,
        credentials=creds,
        query=f"channel={DELIVERY_CHANNEL}",
        timeout=timeout,
        client=client,
    )
    result["http_status"] = d_status if d_status > 0 else None
    if d_status == 0:
        result["message"] = "网络异常:CodeArts 运营活动接口不可达"
        return result
    classified = _classify_http(d_status, d_body)
    if classified:
        result["classified_error"] = classified
        result["message"] = classified.get("reason") or f"活动查询失败: HTTP {d_status}"
        return result

    parsed = parse_delivery(d_body)
    result["code"] = parsed["code"]
    if parsed["non_json"]:
        if 200 <= d_status < 300:
            checkin_outbound_gate.note_challenge("codearts")
            result["classified_error"] = {"type": "Challenge", "cooldown_seconds": 1800}
        result["message"] = f"活动查询返回非 JSON（HTTP {d_status}）"
        return result
    if parsed["code"] != 0:
        result["classified_error"] = {"type": "BusinessError", "cooldown_seconds": 3600}
        result["message"] = (
            f"活动查询失败: code={parsed['code']} {parsed['message']}".strip()
        )
        return result

    candidates = pick_daily(parsed["items"])
    if not candidates:
        result["message"] = (
            f"未找到每日签到活动（运营活动 {len(parsed['items'])} 项，已结束 {parsed['ended_count']} 项）"
        )
        return result

    claimable = [a for a in candidates if a["claimable"]]
    if not claimable:
        if all(is_already_claimed(a) for a in candidates):
            total_existing = sum(a["amount"] for a in candidates)
            result.update(
                ok=True,
                status="already",
                action="skip_already",
                credits=total_existing if total_existing > 0 else None,
                message=f"今日签到已领取（{len(candidates)} 项）",
            )
            return result
        statuses = ",".join(f"#{a['campaign_id']}:{a['status'] or 'UNKNOWN'}" for a in candidates)
        result["message"] = f"每日签到暂不可领取（{statuses}）"
        return result

    # 2) 逐个真实领取
    claimed_count = 0
    already_count = 0
    failed_count = 0
    total_credits = 0
    last_code: int | None = None
    last_message = ""
    last_error_body: Any = None
    for activity in claimable:
        payload = {
            "campaignId": activity["campaign_id"],
            "channel": DELIVERY_CHANNEL,
            "idempotentKey": str(uuid.uuid4()),
        }
        c_status, c_body = await _signed_request(
            "POST",
            PATH_CLAIM,
            credentials=creds,
            payload=payload,
            timeout=timeout,
            client=client,
        )
        result["http_status"] = c_status if c_status > 0 else result["http_status"]
        if c_status == 0:
            failed_count += 1
            last_message = "领取网络异常"
            continue
        http_cls = _classify_http(c_status, c_body, is_claim=True)
        if http_cls and http_cls["type"] == "BusinessError":
            result["classified_error"] = http_cls
            result["message"] = http_cls.get("reason") or f"领取鉴权失败: HTTP {c_status}"
            return result
        if http_cls and http_cls["type"] == "SoftRate":
            last_error_body = c_body
            failed_count += 1
            last_message = f"领取触发限流/上游异常 HTTP {c_status}"
            continue
        status, message, credits, code = classify_claim(c_body, activity)
        last_code = code
        if status == "success":
            claimed_count += 1
            total_credits += credits
            last_message = message
        elif status == "already":
            already_count += 1
            last_message = message
        else:
            failed_count += 1
            last_message = f"#{activity['campaign_id']} {message}"
            last_error_body = c_body

    if claimed_count > 0:
        result["code"] = last_code if last_code is not None else 0
        result["credits"] = total_credits
        result["credits_delta"] = total_credits
        if failed_count == 0:
            extra = f"（另有 {already_count} 项已领取）" if already_count else ""
            result.update(
                ok=True,
                status="ok",
                action="claim_ok",
                message=f"签到成功 +{total_credits} 积分（{claimed_count} 项）{extra}",
            )
            return result
        # 多项里只领到一部分:不记整号结算,保留已到账积分,交给调度补跑剩余项
        result.update(
            ok=False,
            status="partial",
            action="claim_partial",
            message=(
                f"部分领取成功 {claimed_count} 项（+{total_credits} 积分），"
                f"仍有 {failed_count} 项未领取: {last_message or '上游返回失败'}"
            ),
        )
        return result

    result["credits"] = None
    result["credits_delta"] = None
    result["code"] = last_code
    if already_count > 0 and failed_count == 0:
        total_existing = sum(a["amount"] for a in claimable)
        result.update(
            ok=True,
            status="already",
            action="skip_already",
            credits=total_existing if total_existing > 0 else None,
            message=last_message if last_message else "今日已领取",
        )
        return result

    if last_error_body is not None:
        http_cls = _classify_http(result.get("http_status"), last_error_body, is_claim=True)
        if http_cls:
            result["classified_error"] = http_cls
    result["message"] = f"每日签到领取失败: {last_message or '上游未返回可领结果'}"
    return result


def _float_num(value: Any) -> float | None:
    """宽容数值解析:bool 显式排除,数字串可解析,非法返回 None。"""
    if isinstance(value, bool) or value is None:
        return None
    if isinstance(value, (int, float)):
        return float(value)
    if isinstance(value, str):
        try:
            return float(value.strip())
        except ValueError:
            return None
    return None


async def codearts_query_credits(
    token: str,
    device_map: dict[str, Any],
    *,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> dict[str, Any]:
    """积分余额快照:GET /snap-manager/v1/statistics/plugin 读积分套餐余量。

    返回契约与 checkin_credits.query_remaining_credits 对齐:
    {"remaining": int, "packs": [...], "error": None|str}。
    只读(不消耗积分);CodeArts 用永久 AK/SK 签名,token 为空合法,绝不走
    Trae 的 jwt 余额接口(否则必然报「jwt 为空」)。
    """
    creds = codearts_credentials(token, device_map)
    if creds is None:
        return {
            "remaining": None,
            "packs": [],
            "error": "未配置 CodeArts 访问密钥(AK/SK),请从号池同步凭据后重试",
        }
    status, body = await _signed_request(
        "GET",
        PATH_STATS,
        credentials=creds,
        timeout=timeout,
        client=client,
    )
    if status == 0:
        return {"remaining": None, "packs": [], "error": "网络异常:CodeArts 积分统计接口不可达"}
    if status != 200:
        return {
            "remaining": None,
            "packs": [],
            "error": f"积分统计接口 HTTP {status}",
        }
    if not isinstance(body, dict):
        return {
            "remaining": None,
            "packs": [],
            "error": "积分统计接口返回非 JSON 响应",
        }
    err_code = str(body.get("error_code") or "").strip()
    if err_code and err_code != "0000":
        msg = str(body.get("error_msg") or body.get("message") or "").strip()
        return {
            "remaining": None,
            "packs": [],
            "error": f"积分统计接口失败: {err_code} {msg}".strip(),
        }
    root = body.get("data") if isinstance(body.get("data"), dict) else body
    package = root.get("package") if isinstance(root.get("package"), dict) else {}
    metrics = root.get("metrics") if isinstance(root.get("metrics"), list) else []
    metric: dict[str, Any] | None = None
    for item in metrics:
        if isinstance(item, dict) and item.get("name") == "usageTotalPackageCredit":
            metric = item
            break
    if metric is None:
        for item in metrics:
            if isinstance(item, dict) and item.get("package_credit_remain") is not None:
                metric = item
                break
    if metric is None:
        return {
            "remaining": None,
            "packs": [],
            "error": "CodeArts 积分响应缺少 usageTotalPackageCredit 指标",
        }
    remain = _float_num(metric.get("package_credit_remain"))
    if remain is None:
        return {
            "remaining": None,
            "packs": [],
            "error": "CodeArts 积分响应缺少 package_credit_remain",
        }
    total = _float_num(metric.get("package_credit_amount"))
    used = _float_num(metric.get("package_credit_used"))
    end_date = package.get("end_date") or root.get("end_date")
    packs = [
        {
            "limit": int(round(total)) if total is not None else int(round(remain)),
            "used": int(round(used)) if used is not None else 0,
            "expire_time": str(end_date) if end_date else None,
            "charge_amount": 0,
        }
    ]
    return {
        "remaining": int(round(remain)),
        "packs": packs,
        "error": None,
        "package_name": str(package.get("package_name_cn") or ""),
    }


async def codearts_probe_status(
    name: str,
    token: str,
    device_map: dict[str, Any],
    *,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> tuple[bool, bool | None, int | None, str]:
    """只读探针:GET delivery,按每日签到候选的 claimable/CLAIMED 判今日是否已领。"""
    dm = device_map or {}
    creds = codearts_credentials(token, dm)
    if creds is None:
        return False, None, None, "未配置 CodeArts 访问密钥(AK/SK)"
    d_status, d_body = await _signed_request(
        "GET",
        PATH_DELIVERY,
        credentials=creds,
        query=f"channel={DELIVERY_CHANNEL}",
        timeout=timeout,
        client=client,
    )
    if d_status == 0:
        return False, None, None, "网络异常"
    parsed = parse_delivery(d_body)
    if parsed["non_json"]:
        if 200 <= d_status < 300:
            checkin_outbound_gate.note_challenge("codearts")
        return False, None, None, f"活动查询返回非 JSON（HTTP {d_status}）"
    if d_status in (401, 403) or parsed["code"] != 0:
        return False, None, None, f"活动查询失败: HTTP {d_status} code={parsed['code']} {parsed['message']}".strip()
    candidates = pick_daily(parsed["items"])
    if not candidates:
        return False, None, None, f"未找到每日签到活动（运营活动 {len(parsed['items'])} 项）"
    claimable = [a for a in candidates if a["claimable"]]
    if claimable:
        return (
            True,
            False,
            sum(a["amount"] for a in claimable) or None,
            f"当前有 {len(claimable)} 项每日签到可领",
        )
    if all(is_already_claimed(a) for a in candidates):
        total = sum(a["amount"] for a in candidates)
        return True, True, total or None, f"今日签到已领取（{len(candidates)} 项）"
    statuses = ",".join(f"#{a['campaign_id']}:{a['status'] or 'UNKNOWN'}" for a in candidates)
    return False, None, None, f"每日签到状态未就绪（{statuses}）"
