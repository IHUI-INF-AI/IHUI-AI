# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# mypy: disable-error-code="union-attr, var-annotated"

"""生成式应用平台工具(2026-11-29 立):在 AI 对话里创建/更新/发布多页应用。

工具层不直接拼 SQL:规划器、集合同步、版本、发布、审核等判据都住在 apps/api
`/api/gen-apps/*`;这里只做参数校验、内部凭证、租户解析与结果归一。这样
对话入口与工作区设置页共用同一套发布语义,不会出现“聊天里生成了、设置页却
打不开”的双口径。
"""

from __future__ import annotations

import logging
import os
import re
from typing import Any
from urllib.parse import quote, urlencode

from ..core.internal_ticket import (
    INTERNAL_TICKET_HEADER,
    INTERNAL_TOKEN_HEADER,
    internal_service_headers,
)

logger = logging.getLogger(__name__)

_TOOL_NAME = "create_gen_app"
_UUID_RE = re.compile(
    r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
)


def _api_base_url() -> str:
    return os.environ.get("API_SERVICE_URL", "http://localhost:8802").rstrip("/")


def _fail(tool: str, code: str, message: str) -> dict[str, Any]:
    return {"tool": tool, "ok": False, "errorCode": code, "message": message}


def _internal_headers(user_id: str) -> dict[str, str]:
    uid = str(user_id or "").strip()
    if not uid or not re.fullmatch(r"[a-zA-Z0-9-]{1,128}", uid):
        return {}
    secret = os.environ.get("AI_CALLBACK_SECRET", "").strip()
    headers = internal_service_headers(uid, "api-tools", legacy_token=secret)
    if INTERNAL_TICKET_HEADER not in headers and INTERNAL_TOKEN_HEADER not in headers:
        return {}
    return headers


async def _request(
    method: str,
    url: str,
    headers: dict[str, str],
    body: dict[str, Any] | None = None,
) -> tuple[int, Any]:
    import httpx

    # 内部票带 replay 防护:同一枚 jti 只能成功一次。创建/发布是多请求流程,
    # 不能把「第一次握手拿到的票」复用到后续请求;每次出站按当前 __user_id 重签,
    # 租户头与调用方自定义头保持不变。
    uid = headers.get("x-user-id")
    if uid:
        fresh = internal_service_headers(uid, "api-tools", legacy_token=os.environ.get("AI_CALLBACK_SECRET", "").strip())
        headers = {**headers, **fresh}
    try:
        async with httpx.AsyncClient(timeout=45.0) as client:
            resp = await client.request(method, url, headers=headers, json=body)
    except Exception as exc:  # noqa: BLE001
        logger.warning("[gen_app_tools] 调用 apps/api 失败:%s", exc)
        return 0, None
    try:
        return resp.status_code, resp.json()
    except Exception:  # noqa: BLE001
        return resp.status_code, None


def _data_of(payload: Any) -> Any:
    return payload.get("data") if isinstance(payload, dict) else None


def _error_message(payload: Any, fallback: str) -> str:
    if isinstance(payload, dict):
        message = payload.get("message") or payload.get("error")
        if isinstance(message, str) and message.strip():
            return message
    return fallback


def _preferred_tenant(arguments: dict[str, Any]) -> str:
    value = arguments.get("__tenant_id") or os.environ.get("DEFAULT_TENANT_ID") or ""
    return str(value).strip()


async def _resolve_tenant(headers: dict[str, str], preferred: str = "") -> tuple[str | None, str | None]:
    """按当前用户已加入的租户解析;取不到返回 (None, 错误说明)。

    preferred 来自承载层注入的会话租户或显式环境配置。服务端仍会按
    tenant_members 校验该用户确实属于该租户,不会仅凭请求头放行。
    """
    url = f"{_api_base_url()}/api/gen-apps/tenant"
    if preferred:
        url += "?tenantId=" + quote(preferred, safe="")
    status, payload = await _request("GET", url, headers)
    if status == 0:
        return None, "租户接口请求失败(网络异常)"
    data = _data_of(payload)
    if 200 <= status < 400 and isinstance(data, dict) and isinstance(data.get("tenantId"), str):
        return data["tenantId"], None
    fallback = os.environ.get("DEFAULT_TENANT_ID", "").strip()
    if fallback:
        return fallback, None
    return None, "当前用户还没有加入任何租户,无法创建应用"


async def _plan(headers: dict[str, str], prompt: str, app_id: str | None) -> tuple[dict[str, Any] | None, str | None]:
    body: dict[str, Any] = {"prompt": prompt}
    if app_id:
        body["appId"] = app_id
    status, payload = await _request("POST", f"{_api_base_url()}/api/gen-apps/plan", headers, body)
    if status == 0:
        return None, "规划接口请求失败(网络异常)"
    data = _data_of(payload)
    if 200 <= status < 400 and isinstance(data, dict) and isinstance(data.get("spec"), dict):
        return data, None
    return None, _error_message(payload, f"规划接口返回 HTTP {status}")


def _plan_summary(plan: dict[str, Any], app: dict[str, Any] | None) -> dict[str, Any]:
    pages = plan.get("pages") if isinstance(plan.get("pages"), list) else []
    collections = plan.get("collections") if isinstance(plan.get("collections"), list) else []
    return {
        "summary": plan.get("summary") if isinstance(plan.get("summary"), str) else "",
        "pages": [
            {
                "title": page.get("title"),
                "path": page.get("path"),
                "kind": page.get("kind"),
                "blocks": page.get("blocks") if isinstance(page.get("blocks"), list) else [],
            }
            for page in pages
            if isinstance(page, dict)
        ],
        "collections": [
            {
                "key": collection.get("key"),
                "name": collection.get("name"),
                "fields": collection.get("fields") if isinstance(collection.get("fields"), list) else [],
            }
            for collection in collections
            if isinstance(collection, dict)
        ],
        "appId": app.get("id") if app else None,
        "appName": app.get("name") if app else plan.get("spec", {}).get("name") if isinstance(plan.get("spec"), dict) else None,
        "shortCode": app.get("shortCode") if app else None,
        "status": app.get("status") if app else None,
    }


async def plan_gen_app(arguments: dict[str, Any]) -> dict[str, Any]:
    tool = "plan_gen_app"
    uid = str(arguments.get("__user_id") or "").strip()
    if not uid:
        return _fail(tool, "MISSING_USER", "缺少用户身份,无法规划应用")
    prompt = arguments.get("prompt")
    if not isinstance(prompt, str) or not prompt.strip() or len(prompt.strip()) > 5000:
        return _fail(tool, "INVALID_PROMPT", "prompt 必须是 2-5000 字的自然语言需求")
    app_id = arguments.get("app_id")
    if app_id is not None and (not isinstance(app_id, str) or not _UUID_RE.match(app_id)):
        return _fail(tool, "INVALID_APP_ID", "app_id 必须是合法 UUID")

    headers = _internal_headers(uid)
    if not headers:
        return _fail(tool, "INTERNAL_AUTH_UNAVAILABLE", "内部服务凭证未配置,无法规划应用")
    tenant_id, err = await _resolve_tenant(headers, _preferred_tenant(arguments))
    if err or not tenant_id:
        return _fail(tool, "TENANT_UNAVAILABLE", err or "无法确定租户")
    headers["x-tenant-id"] = tenant_id

    plan, err = await _plan(headers, prompt.strip(), app_id if isinstance(app_id, str) else None)
    if err or not plan:
        return _fail(tool, "PLAN_FAILED", err or "规划失败")
    return {
        "tool": tool,
        "ok": True,
        "plan": _plan_summary(plan, None),
        "message": "方案已生成,确认后可以创建应用",
    }


async def create_gen_app(arguments: dict[str, Any]) -> dict[str, Any]:
    tool = _TOOL_NAME
    uid = str(arguments.get("__user_id") or "").strip()
    if not uid:
        return _fail(tool, "MISSING_USER", "缺少用户身份(__user_id 未注入),无法创建应用")
    prompt = arguments.get("prompt")
    if not isinstance(prompt, str) or not prompt.strip() or len(prompt.strip()) > 5000:
        return _fail(tool, "INVALID_PROMPT", "prompt 必须是 2-5000 字的自然语言需求")
    name = arguments.get("name")
    if name is not None and (not isinstance(name, str) or not name.strip() or len(name.strip()) > 128):
        return _fail(tool, "INVALID_NAME", "name 必须是 1-128 字")
    publish = arguments.get("publish", True)
    listed = arguments.get("listed", False)
    if not isinstance(publish, bool) or not isinstance(listed, bool):
        return _fail(tool, "INVALID_PUBLISH_FLAG", "publish/listed 必须是布尔值")
    app_id = arguments.get("app_id")
    if app_id is not None and (not isinstance(app_id, str) or not _UUID_RE.match(app_id)):
        return _fail(tool, "INVALID_APP_ID", "app_id 必须是合法 UUID")

    headers = _internal_headers(uid)
    if not headers:
        return _fail(tool, "INTERNAL_AUTH_UNAVAILABLE", "内部服务凭证未配置,无法创建应用")
    tenant_id, err = await _resolve_tenant(headers, _preferred_tenant(arguments))
    if err or not tenant_id:
        return _fail(tool, "TENANT_UNAVAILABLE", err or "无法确定租户")
    headers["x-tenant-id"] = tenant_id

    plan, err = await _plan(headers, prompt.strip(), app_id if isinstance(app_id, str) else None)
    if err or not plan:
        return _fail(tool, "PLAN_FAILED", err or "规划失败")
    spec = plan.get("spec")
    if not isinstance(spec, dict):
        return _fail(tool, "BAD_PLAN_SHAPE", "规划结果缺少 AppSpec")

    app: dict[str, Any] | None = None
    if isinstance(app_id, str):
        status, payload = await _request(
            "POST",
            f"{_api_base_url()}/api/gen-apps/{app_id}/generate",
            headers,
            {"prompt": prompt.strip(), "mode": "append"},
        )
        data = _data_of(payload)
        if status == 0:
            return _fail(tool, "NETWORK_ERROR", "生成接口请求失败(网络异常)")
        if not (200 <= status < 400) or not isinstance(data, dict):
            return _fail(tool, f"HTTP_{status}", _error_message(payload, f"生成接口返回 HTTP {status}"))
        app = data.get("app") if isinstance(data.get("app"), dict) else None
        if app is None:
            return _fail(tool, "BAD_UPSTREAM_SHAPE", "生成接口返回缺少 app")
    else:
        app_name = name.strip() if isinstance(name, str) and name.strip() else spec.get("name")
        if not isinstance(app_name, str) or not app_name.strip():
            return _fail(tool, "BAD_PLAN_SHAPE", "规划结果缺少应用名")
        status, payload = await _request(
            "POST",
            f"{_api_base_url()}/api/gen-apps",
            headers,
            {"name": app_name.strip(), "spec": spec},
        )
        data = _data_of(payload)
        if status == 0:
            return _fail(tool, "NETWORK_ERROR", "创建接口请求失败(网络异常)")
        if not (200 <= status < 400) or not isinstance(data, dict):
            return _fail(tool, f"HTTP_{status}", _error_message(payload, f"创建接口返回 HTTP {status}"))
        app = data

    app_id_final = app.get("id") if app else None
    if not isinstance(app_id_final, str):
        return _fail(tool, "BAD_UPSTREAM_SHAPE", "创建接口返回缺少应用 ID")

    publish_warning: str | None = None
    if publish:
        status, payload = await _request(
            "POST",
            f"{_api_base_url()}/api/gen-apps/{app_id_final}/publish",
            headers,
            {"spec": spec, "listed": listed},
        )
        data = _data_of(payload)
        if status == 0:
            publish_warning = "发布接口请求失败(网络异常),应用已保存为草稿"
        elif not (200 <= status < 400) or not isinstance(data, dict):
            publish_warning = _error_message(payload, f"发布接口返回 HTTP {status}")
        else:
            published = data.get("app") if isinstance(data.get("app"), dict) else None
            if published:
                app = {**app, **published}

    summary = _plan_summary(plan, app)
    workspace_path = f"/apps/{app_id_final}"
    public_path = f"/s/{app.get('shortCode')}" if isinstance(app, dict) and app.get("shortCode") else None
    result: dict[str, Any] = {
        "tool": tool,
        "ok": True,
        "app": {
            "id": app_id_final,
            "name": app.get("name") if app else spec.get("name"),
            "shortCode": app.get("shortCode") if app else None,
            "status": app.get("status") if app else None,
            "pageCount": app.get("pageCount") if app else len(summary["pages"]),
            "collectionCount": app.get("collectionCount") if app else len(summary["collections"]),
        },
        "plan": summary,
        "workspacePath": workspace_path,
        "publicPath": public_path,
        "message": (
            f"应用「{app.get('name') if app else spec.get('name')}」已生成,"
            f"{len(summary['pages'])} 个页面"
            + (f"、{len(summary['collections'])} 个数据集合" if summary["collections"] else "")
            + (";公开链接已可用" if public_path and app and app.get("status") == "published" else "")
        ),
    }
    if publish_warning:
        result["publishWarning"] = publish_warning
    return result


async def query_gen_app_records(arguments: dict[str, Any]) -> dict[str, Any]:
    """按应用权限读取记录;管理方看全部,访客只看自己的(由 API 侧判定)。"""
    tool = "query_gen_app_records"
    uid = str(arguments.get("__user_id") or "").strip()
    if not uid:
        return _fail(tool, "MISSING_USER", "缺少用户身份,无法查询数据")
    app_id = arguments.get("app_id")
    if not isinstance(app_id, str) or not _UUID_RE.match(app_id):
        return _fail(tool, "INVALID_APP_ID", "app_id 必须是合法 UUID")
    collection = arguments.get("collection")
    if collection is not None and (not isinstance(collection, str) or len(collection) > 64):
        return _fail(tool, "INVALID_COLLECTION", "collection 必须是不超过 64 字的集合键")
    status = arguments.get("status")
    if status not in (None, "pending", "approved", "rejected", "cancelled"):
        return _fail(tool, "INVALID_STATUS", "status 只能是 pending/approved/rejected/cancelled")
    limit = arguments.get("limit", 20)
    if not isinstance(limit, int) or limit < 1 or limit > 50:
        return _fail(tool, "INVALID_LIMIT", "limit 必须在 1-50 之间")

    headers = _internal_headers(uid)
    if not headers:
        return _fail(tool, "INTERNAL_AUTH_UNAVAILABLE", "内部服务凭证未配置,无法查询数据")
    tenant_id, err = await _resolve_tenant(headers, _preferred_tenant(arguments))
    if err or not tenant_id:
        return _fail(tool, "TENANT_UNAVAILABLE", err or "无法确定租户")
    headers["x-tenant-id"] = tenant_id

    query: dict[str, Any] = {"page": 1, "pageSize": limit}
    if isinstance(collection, str) and collection.strip():
        query["collection"] = collection.strip()
    if isinstance(status, str) and status:
        query["status"] = status
    url = f"{_api_base_url()}/api/gen-apps/{app_id}/records?" + urlencode(query)
    status_code, payload = await _request("GET", url, headers)
    if status_code == 0:
        return _fail(tool, "NETWORK_ERROR", "记录查询接口请求失败(网络异常)")
    data = _data_of(payload)
    if not (200 <= status_code < 400) or not isinstance(data, dict):
        return _fail(tool, f"HTTP_{status_code}", _error_message(payload, f"记录查询接口返回 HTTP {status_code}"))

    items = data.get("items") if isinstance(data.get("items"), list) else []
    rows = []
    for item in items:
        if not isinstance(item, dict):
            continue
        rows.append(
            {
                "recordId": item.get("id"),
                "collectionId": item.get("collectionId"),
                "submitterId": item.get("submitterId"),
                "status": item.get("status"),
                "reviewReason": item.get("reviewReason"),
                "data": item.get("data") if isinstance(item.get("data"), dict) else {},
                "createdAt": item.get("createdAt"),
                "updatedAt": item.get("updatedAt"),
            }
        )
    return {
        "tool": tool,
        "ok": True,
        "appId": app_id,
        "canManage": bool(data.get("canManage")),
        "total": data.get("total", len(rows)),
        "items": rows,
        "message": f"共 {data.get('total', len(rows))} 条记录,返回 {len(rows)} 条",
    }


async def review_gen_app_records(arguments: dict[str, Any]) -> dict[str, Any]:
    """审核记录;必须由用户在对话里明确确认后才能调用(confirmed=true)。"""
    tool = "review_gen_app_records"
    uid = str(arguments.get("__user_id") or "").strip()
    if not uid:
        return _fail(tool, "MISSING_USER", "缺少用户身份,无法审核数据")
    app_id = arguments.get("app_id")
    if not isinstance(app_id, str) or not _UUID_RE.match(app_id):
        return _fail(tool, "INVALID_APP_ID", "app_id 必须是合法 UUID")
    if arguments.get("confirmed") is not True:
        return _fail(
            tool,
            "NEED_CONFIRM",
            "审核会影响提交者可见状态,必须先向用户列出待审记录与建议,得到明确确认后再以 confirmed=true 调用",
        )
    decisions = arguments.get("decisions")
    if not isinstance(decisions, list) or not decisions or len(decisions) > 50:
        return _fail(tool, "INVALID_DECISIONS", "decisions 必须是 1-50 条审核决定")

    cleaned: list[dict[str, Any]] = []
    for decision in decisions:
        if not isinstance(decision, dict):
            return _fail(tool, "INVALID_DECISIONS", "每条审核决定必须是对象")
        record_id = decision.get("record_id")
        if not isinstance(record_id, str) or not _UUID_RE.match(record_id):
            return _fail(tool, "INVALID_RECORD_ID", "record_id 必须是合法 UUID")
        status = decision.get("status")
        if status not in ("approved", "rejected"):
            return _fail(tool, "INVALID_STATUS", "审核状态只能是 approved/rejected")
        reason = decision.get("reason")
        if status == "rejected" and (not isinstance(reason, str) or not reason.strip()):
            return _fail(tool, "REASON_REQUIRED", "驳回必须填写原因")
        cleaned.append({"recordId": record_id, "status": status, "reason": reason.strip() if isinstance(reason, str) else None})

    headers = _internal_headers(uid)
    if not headers:
        return _fail(tool, "INTERNAL_AUTH_UNAVAILABLE", "内部服务凭证未配置,无法审核数据")
    tenant_id, err = await _resolve_tenant(headers, _preferred_tenant(arguments))
    if err or not tenant_id:
        return _fail(tool, "TENANT_UNAVAILABLE", err or "无法确定租户")
    headers["x-tenant-id"] = tenant_id

    results: list[dict[str, Any]] = []
    failures: list[dict[str, Any]] = []
    for item in cleaned:
        status_code, payload = await _request(
            "PATCH",
            f"{_api_base_url()}/api/gen-apps/{app_id}/records/{item['recordId']}",
            headers,
            {"status": item["status"], "reason": item["reason"]},
        )
        data = _data_of(payload)
        if 200 <= status_code < 400 and isinstance(data, dict):
            results.append({"recordId": item["recordId"], "status": data.get("status"), "ok": True})
        else:
            failures.append(
                {
                    "recordId": item["recordId"],
                    "ok": False,
                    "error": _error_message(payload, f"HTTP {status_code}"),
                }
            )
    return {
        "tool": tool,
        "ok": not failures,
        "appId": app_id,
        "updated": results,
        "failed": failures,
        "message": f"已审核 {len(results)} 条" + (f",{len(failures)} 条失败" if failures else ""),
    }


async def rollback_gen_app(arguments: dict[str, Any]) -> dict[str, Any]:
    """回滚到指定已发布版本;必须用户明确确认(confirmed=true)。"""
    tool = "rollback_gen_app"
    uid = str(arguments.get("__user_id") or "").strip()
    if not uid:
        return _fail(tool, "MISSING_USER", "缺少用户身份,无法回滚")
    app_id = arguments.get("app_id")
    if not isinstance(app_id, str) or not _UUID_RE.match(app_id):
        return _fail(tool, "INVALID_APP_ID", "app_id 必须是合法 UUID")
    version = arguments.get("version")
    if not isinstance(version, int) or version < 1:
        return _fail(tool, "INVALID_VERSION", "version 必须是正整数")
    if arguments.get("confirmed") is not True:
        return _fail(tool, "NEED_CONFIRM", "回滚会切换线上版本,请先向用户确认版本号后再以 confirmed=true 调用")

    headers = _internal_headers(uid)
    if not headers:
        return _fail(tool, "INTERNAL_AUTH_UNAVAILABLE", "内部服务凭证未配置,无法回滚")
    tenant_id, err = await _resolve_tenant(headers, _preferred_tenant(arguments))
    if err or not tenant_id:
        return _fail(tool, "TENANT_UNAVAILABLE", err or "无法确定租户")
    headers["x-tenant-id"] = tenant_id

    status_code, payload = await _request(
        "POST",
        f"{_api_base_url()}/api/gen-apps/{app_id}/rollback",
        headers,
        {"version": version},
    )
    data = _data_of(payload)
    if status_code == 0:
        return _fail(tool, "NETWORK_ERROR", "回滚接口请求失败(网络异常)")
    if not (200 <= status_code < 400) or not isinstance(data, dict):
        return _fail(tool, f"HTTP_{status_code}", _error_message(payload, f"回滚接口返回 HTTP {status_code}"))
    return {
        "tool": tool,
        "ok": True,
        "app": data,
        "version": version,
        "workspacePath": f"/apps/{app_id}",
        "message": f"已回滚到第 {version} 版",
    }



async def publish_gen_app(arguments: dict[str, Any]) -> dict[str, Any]:
    tool = "publish_gen_app"
    uid = str(arguments.get("__user_id") or "").strip()
    if not uid:
        return _fail(tool, "MISSING_USER", "缺少用户身份,无法发布应用")
    app_id = arguments.get("app_id")
    if not isinstance(app_id, str) or not _UUID_RE.match(app_id):
        return _fail(tool, "INVALID_APP_ID", "app_id 必须是合法 UUID")
    listed = arguments.get("listed", False)
    if not isinstance(listed, bool):
        return _fail(tool, "INVALID_LISTED", "listed 必须是布尔值")
    category = arguments.get("category")
    if category is not None and (not isinstance(category, str) or len(category) > 64):
        return _fail(tool, "INVALID_CATEGORY", "category 必须是不超过 64 字的字符串")

    headers = _internal_headers(uid)
    if not headers:
        return _fail(tool, "INTERNAL_AUTH_UNAVAILABLE", "内部服务凭证未配置,无法发布应用")
    tenant_id, err = await _resolve_tenant(headers, _preferred_tenant(arguments))
    if err or not tenant_id:
        return _fail(tool, "TENANT_UNAVAILABLE", err or "无法确定租户")
    headers["x-tenant-id"] = tenant_id

    body: dict[str, Any] = {"listed": listed}
    if isinstance(category, str) and category.strip():
        body["category"] = category.strip()
    status, payload = await _request("POST", f"{_api_base_url()}/api/gen-apps/{app_id}/publish", headers, body)
    if status == 0:
        return _fail(tool, "NETWORK_ERROR", "发布接口请求失败(网络异常)")
    data = _data_of(payload)
    if not (200 <= status < 400) or not isinstance(data, dict):
        return _fail(tool, f"HTTP_{status}", _error_message(payload, f"发布接口返回 HTTP {status}"))
    app = data.get("app") if isinstance(data.get("app"), dict) else {}
    return {
        "tool": tool,
        "ok": True,
        "app": app,
        "workspacePath": f"/apps/{app_id}",
        "publicPath": f"/s/{app.get('shortCode')}" if isinstance(app.get("shortCode"), str) else None,
        "listed": listed,
        "message": "应用已发布" + ("并上架应用广场" if listed else ",公开链接已可用"),
    }
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
