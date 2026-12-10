# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Browser Hub API 路由(2026-07-31 新增)。

端点:
- POST   /browser/sessions                  创建会话
- GET    /browser/sessions                  列出会话
- GET    /browser/sessions/{session_id}     获取会话信息
- DELETE /browser/sessions/{session_id}     关闭会话
- POST   /browser/sessions/{session_id}/navigate   导航
- GET    /browser/sessions/{session_id}/cookies     获取 cookies
- POST   /browser/sessions/{session_id}/screenshot  一次性截图
- POST   /browser/sessions/{session_id}/back        后退
- POST   /browser/sessions/{session_id}/forward     前进
- POST   /browser/sessions/{session_id}/reload      刷新
- WS     /browser/ws/{session_id}           WebSocket 画面流 + 事件回传

作用域(gap#3,2026-10-31):`{session_id}` 在本路由里就是 **tab 指针**。每一条动作
都必须经 `hub.require_tab(BrowserTabScope(...))` —— 三个值只来自承载层:路径参数给出
tab_id,`Depends(get_current_user_id)`/WS 的 `verify_access_token` 给出已验证主体,
请求体**不参与**作用域判定(体里的字段是客户端可整写面,§5)。缺 tab_id ⇒ `missing_tab_scope`
(400 具名),跨属主/未登记 ⇒ 与"不存在"同形的 404(不当预言机),且**没有**"退到用户级
取最近一枚 tab"的任何出口。

未接的一格(如实登记):请求侧一次性消费(jti 防重放)。判据单源在 apps/api 的 TS 侧
(`src/plugins/internal-service-ticket.ts` 的 `ReplayStore.consume`),ai-service 只有发票
出口(`app/core/internal_ticket.py`)、没有验票/消费口,而这条腿的请求形状里也没有 jti
(走用户 access JWT)。按 §0.6 不在 Python 侧另抄第二份防重放判据 ⇒ 跨语言复用受阻,交主席裁。

WebSocket 协议:
- 服务端推送: {"type": "frame", "data": "<base64 jpeg>", "metadata": {...}}
- 服务端推送: {"type": "navigation", "url": "...", "title": "..."}
- 服务端推送: {"type": "phase", "phase": "running|waiting|error", "reason": "..."}(人工节点状态,变更时广播)
- 客户端发送: {"type": "phase", "phase": "waiting", "reason": "..."}(自动化声明"停下来等人")
- 客户端发送: {"type": "mouse", "x": 100, "y": 200, "button": "left", "event_type": "mousePressed"}
- 客户端发送: {"type": "key", "key": "Enter", "event_type": "keyDown"}
- 客户端发送: {"type": "wheel", "x": 100, "y": 200, "delta_x": 0, "delta_y": -100}
- 客户端发送: {"type": "navigate", "url": "https://..."}
- 客户端发送: {"type": "type", "text": "hello"}
- 客户端发送: {"type": "back"} / {"type": "forward"} / {"type": "reload"}
- 客户端发送: {"type": "ping"} → 服务端响应 {"type": "pong"}
"""
from __future__ import annotations

import asyncio
import base64
import json
import logging
import os
import time
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.responses import Response, StreamingResponse
from pydantic import BaseModel, Field

from ..core.jwt_auth import get_current_user_id, principal_from_payload, verify_access_token
from ..services.browser_hub import (
    TAB_SCOPE_MISSING,
    BrowserTabScope,
    BrowserTabScopeError,
    hub,
)
from ..services.browser_task import (
    TaskValidationError,
    list_task_templates,
    task_from_template,
)
from ..services.browser_task_template_store import (
    TemplateStoreUnread,
    delete_custom_template,
    expand_custom_template,
    get_custom_template,
    list_custom_templates,
    upsert_custom_template,
)

logger = logging.getLogger(__name__)

# 无初始 URL 时的安全默认页。不能退化成 about:blank:服务端 create_session
# 的 SSRF 闸只允许 http/https,about: 会直接 400;没有默认页,"模板免开标签"
# 和"停靠监看自动建会话"都会在零会话时失败。自建部署可用环境变量覆盖。
DEFAULT_BROWSER_URL = os.environ.get(
    "IHUI_BROWSER_DEFAULT_URL", "https://www.aizhs.top/"
)

router = APIRouter(prefix="/browser", tags=["browser-hub"])


# =============================================================================
# tab 级作用域(gap#3)
# =============================================================================
def _tab_scope(
    tab_id: str | None,
    user_id: str | None,
    *,
    chat_session_id: str | None = None,
) -> BrowserTabScope:
    """动作端点唯一的作用域构造器。

    三个入参的来源都是承载层:`tab_id` 来自路由路径参数(由本服务自己在创建时 mint 的
    uuid4,不是模型/客户端可自报的字段名),`user_id` 来自已验证的 JWT 主体,
    `chat_session_id` 只有承载层注入的会话态才能填(HTTP 主链路今天没有这一路输入 ⇒ None,
    该维不设限;它**不是**"退到 user 级",tab 登记与严格属主两维照旧全判)。

    `user_id` 允许 None 是**必需的**:None 表示"承载层没能给出主体",判据那边
    (strict_browser_owner)据此拒 ⇒ `unverified_caller`。把它挡在构造器之外(比如自造
    一个匿名主体填进去)才是问题 —— 那等于把"没有身份"伪装成"有身份"。
    """
    return BrowserTabScope(
        tab_id=tab_id,
        owner_user_id=user_id,
        chat_session_id=chat_session_id,
        strict_browser_owner=True,
    )


def _tab_scope_denial(exc: BrowserTabScopeError) -> HTTPException:
    """具名拒因 → HTTP 形状。

    跨属主 / 未登记 / 会话态不匹配 / 主体缺位 **一律同一个 404 形状**,与旧的
    `会话不存在: {id}` 逐字同形 —— 别人的 tab 必须与"不存在"无法区分,否则这一组端点
    合起来就是"探测他人 tab 是否存在"的预言机。只有 `missing_tab_scope` 给 400:那是
    调用方自己的请求契约写错了(没点名 tab),不含任何关于他人资源的信息。
    """
    if exc.code == TAB_SCOPE_MISSING:
        return HTTPException(
            status_code=400,
            detail=f"{TAB_SCOPE_MISSING}: 浏览器动作必须点名 tab(缺少 tab_id),不提供用户级兜底",
        )
    return HTTPException(status_code=404, detail=f"会话不存在: {exc.tab_id or ''}")


# =============================================================================
# Schema
# =============================================================================
class CreateSessionRequest(BaseModel):
    url: str | None = Field(None, description="初始 URL(可选,不传则打开 IHUI_BROWSER_DEFAULT_URL)")
    viewport_width: int = Field(1280, description="视口宽度")
    viewport_height: int = Field(720, description="视口高度")
    user_agent: str | None = Field(None, description="自定义 User-Agent")


class NavigateRequest(BaseModel):
    url: str = Field(..., description="目标 URL")
    wait_until: Literal["commit", "domcontentloaded", "load", "networkidle"] = Field(
        "domcontentloaded", description="等待事件"
    )


class SessionInfo(BaseModel):
    session_id: str
    url: str
    title: str
    cookie_count: int


class TaskBindRequest(BaseModel):
    """绑定任务:可给模板 id 让服务端展开,也可直接给完整字段。"""

    template_id: str | None = Field(None, description="内置模板 id(给了模板可省 checkpoints)")
    goal: str | None = Field(None, description="目标;给模板时可覆盖模板目标")
    requirements: list[str] | None = Field(None, description="运行要求")
    checkpoints: list[dict[str, Any]] | None = Field(None, description="检查点")
    checkpoint_timeout_seconds: int | None = Field(
        None, description="检查点等待上限(秒),60..3600;不给则用模板/默认 900"
    )


class CheckpointRequest(BaseModel):
    action: Literal["enter", "resume"] = Field(..., description="进入或恢复检查点")
    checkpoint_id: str | None = Field(None, description="检查点 id;resume 缺省恢复当前 active")


class TaskTemplateRequest(BaseModel):
    """自定义任务模板的保存载荷(可视化编辑器提交)。

    `id` 为空=新建;带 `id`=更新同一条。目标/要求/检查点/超时仍交给
    `browser_task.normalize_task` 统一校验,不在这里另写一份规则。
    """

    id: str | None = Field(None, description="自定义模板 id;新建时省略")
    name: str = Field(..., description="模板名称(列表展示用)")
    goal: str = Field(..., description="任务目标")
    requirements: list[str] = Field(default_factory=list, description="运行要求")
    checkpoints: list[dict[str, Any]] = Field(..., description="人工检查点")
    checkpoint_timeout_seconds: int | None = Field(
        None, description="检查点等待上限(秒),60..3600"
    )


class StartTaskTemplateRequest(BaseModel):
    """按模板开跑:有现成会话就复用,没有就自动建一个再绑定。

    一条 URL 是“给没有活跃 CDP tab 的新用户”用的;不传则打开
    IHUI_BROWSER_DEFAULT_URL(默认本站首页),由 AI 后续导航。已有会话时 URL 被忽略,
    永远不抢现有 tab 的页面。
    """

    session_id: str | None = Field(None, description="已有 Browser Hub 会话 id")
    url: str | None = Field(None, description="没有会话时自动创建的初始 URL")
    goal: str | None = Field(None, description="覆盖模板目标(可选)")
    checkpoint_timeout_seconds: int | None = Field(
        None, description="覆盖模板检查点等待上限(秒),60..3600"
    )


# =============================================================================
# 会话管理
# =============================================================================
@router.post("/sessions")
async def create_session(
    body: CreateSessionRequest,
    user_id: str = Depends(get_current_user_id),
) -> dict[str, Any]:
    """创建新的浏览器会话。"""
    try:
        session = await hub.create_session(
            url=body.url or DEFAULT_BROWSER_URL,
            viewport={"width": body.viewport_width, "height": body.viewport_height},
            user_agent=body.user_agent,
            owner_user_id=user_id,
        )
    except ValueError as exc:
        # 2026-11-01 安全强化:初始 URL 与 navigate 同一道 SSRF 闸(服务层抛 ValueError)。
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    try:
        url = await session.get_current_url()
        title = await session.get_title()
        cookies = await session.get_cookies()
    except Exception as e:  # noqa: BLE001 — 页面在 goto 之后被关闭是常态,不是服务器故障
        # 实测(2026-09-29 本机 xiaohongshu):会话建成、页面随即被平台侧关掉,
        # 于是 `Page.title` 抛 TargetClosedError → 未捕获 → 整个请求 500「服务内部错误」,
        # 而那个已经死掉的会话仍留在 hub 里(占着一个 context 直到超时)。
        # 现在:先关会话再如实报 502,并把"改走外部浏览器/手动导入"这条出路写进文案。
        # AIS-029:必须走 hub.close_session(摘 _sessions/_tab_registry/去重表并关 context);
        # 只调 session.close() 会留下一条死会话,list_sessions 虚高且占满 per-owner 名额。
        await hub.close_session(session.session_id, owner_user_id=user_id)
        raise HTTPException(
            status_code=502,
            detail=f"登录页打开后被关闭({type(e).__name__}),请改用外部浏览器或手动导入 Cookie",
        ) from e
    return {
        "code": 0,
        "message": "会话已创建",
        "data": {
            "session_id": session.session_id,
            "url": url,
            "title": title,
            "cookie_count": len(cookies),
        },
    }


@router.get("/sessions")
async def list_sessions(user_id: str = Depends(get_current_user_id)) -> dict[str, Any]:
    """列出所有会话。"""
    # 列表与计数**同一个谓词**(旧写法 list 全量而 count 也是全量,任何人能看到别人的
        # session_id 并拿去逐个探测)
    return {
        "code": 0,
        "message": "ok",
        "data": {
            "session_ids": hub.list_sessions(user_id),
            "count": hub.session_count_for(user_id),
        },
    }


@router.get("/sessions/attention")
async def list_attention(
    user_id: str = Depends(get_current_user_id),
) -> dict[str, Any]:
    """聊天输入区提示条:当前检查点正在等用户处理的会话。

    只返回检查点等待项,不把普通 phase waiting / gate 混进来 —— 登录墙有
    画中画状态条兜底,聊天里只提示"必须点继续"的人工节点,避免刷屏。
    """
    rows = await hub.list_checkpoint_attention(user_id)
    return {
        "code": 0,
        "message": "ok",
        "data": {"sessions": rows, "count": len(rows)},
    }


@router.get("/sessions/{session_id}")
async def get_session_info(
    session_id: str,
    user_id: str = Depends(get_current_user_id),
) -> dict[str, Any]:
    """获取会话信息。"""
    try:
        session = hub.require_tab(_tab_scope(session_id, user_id))
    except BrowserTabScopeError as exc:
        raise _tab_scope_denial(exc) from exc
    url = await session.get_current_url()
    title = await session.get_title()
    cookies = await session.get_cookies()
    return {
        "code": 0,
        "message": "ok",
        "data": {
            "session_id": session_id,
            "url": url,
            "title": title,
            "cookie_count": len(cookies),
        },
    }


@router.get("/sessions/{session_id}/state")
async def get_session_state(
    session_id: str,
    user_id: str = Depends(get_current_user_id),
) -> dict[str, Any]:
    """PIP 轻量状态:导航、任务、phase；不读 cookies,适合 1s 轮询。"""
    try:
        session = hub.require_tab(_tab_scope(session_id, user_id))
    except BrowserTabScopeError as exc:
        raise _tab_scope_denial(exc) from exc
    return {"code": 0, "message": "ok", "data": await session.live_state()}


@router.delete("/sessions/{session_id}")
async def close_session(
    session_id: str,
    user_id: str = Depends(get_current_user_id),
) -> dict[str, Any]:
    """关闭会话。"""
    try:
        ok = await hub.close_tab(_tab_scope(session_id, user_id))
    except BrowserTabScopeError as exc:
        raise _tab_scope_denial(exc) from exc
    if not ok:
        raise HTTPException(status_code=404, detail=f"会话不存在: {session_id}")
    return {"code": 0, "message": "会话已关闭", "data": {"session_id": session_id}}


# =============================================================================
# 浏览器操作
# =============================================================================
@router.post("/sessions/{session_id}/navigate")
async def navigate(
    session_id: str,
    body: NavigateRequest,
    user_id: str = Depends(get_current_user_id),
) -> dict[str, Any]:
    """导航到指定 URL。"""
    try:
        session = hub.require_tab(_tab_scope(session_id, user_id))
    except BrowserTabScopeError as exc:
        raise _tab_scope_denial(exc) from exc
    result = await session.navigate(body.url, wait_until=body.wait_until)
    if result.get("errorCode") == "SSRF_BLOCKED":
        # 2026-11-01 安全强化:导航被 SSRF 闸拒绝 ⇒ 400 具名拒因(不再以 code=0 回 success)
        raise HTTPException(status_code=400, detail=f"SSRF_BLOCKED: {result.get('error') or ''}")
    return {"code": 0, "message": "ok", "data": result}


@router.get("/sessions/{session_id}/cookies")
async def get_cookies(
    session_id: str,
    urls: str | None = None,
    user_id: str = Depends(get_current_user_id),
) -> dict[str, Any]:
    """获取 cookies。

    可选 query 参数 ?urls=https://a.com,https://b.com 过滤特定域名的 cookies。
    """
    try:
        session = hub.require_tab(_tab_scope(session_id, user_id))
    except BrowserTabScopeError as exc:
        raise _tab_scope_denial(exc) from exc
    url_list = urls.split(",") if urls else None
    cookies = await session.get_cookies(url_list)
    return {
        "code": 0,
        "message": "ok",
        "data": {
            "cookies": cookies,
            "count": len(cookies),
        },
    }


@router.get("/sessions/{session_id}/screenshot")
async def screenshot(
    session_id: str,
    full_page: bool = False,
    user_id: str = Depends(get_current_user_id),
) -> Response:
    """一次性截图(返回 PNG)。"""
    try:
        session = hub.require_tab(_tab_scope(session_id, user_id))
    except BrowserTabScopeError as exc:
        raise _tab_scope_denial(exc) from exc
    png_bytes = await session.screenshot(full_page=full_page)
    return Response(
        content=png_bytes,
        media_type="image/png",
        headers={"Cache-Control": "no-store, no-cache, must-revalidate"},
    )


@router.get("/sessions/{session_id}/mjpeg")
async def mjpeg_stream(
    session_id: str,
    token: str = "",
    fps: int = 0,
) -> StreamingResponse:
    """MJPEG 画面流：WS 被 CDN 阻断时的同源高帧率兜底。

    与 `/ws/{session_id}` 共用同一条 CDP screencast，不额外截图；`fps` 为
    每观众限速（0 表示不限，1–30 有效）。同屏墙 6 路时每格按 8fps 拉流，
    服务端 screencast 仍按页面重绘出帧，但每格不再把全部帧压进网络与解码器。
    每个观众一条有界队列，慢观众只保留最新帧。鉴权走 query token（与 WS 同源），
    因为浏览器 `<img>` / EventSource 无法带 Authorization 头。
    """
    if fps and not 1 <= fps <= 30:
        raise HTTPException(status_code=400, detail="fps 必须在 1 到 30 之间或省略")
    payload = verify_access_token(token) if token else None
    if payload is None:
        raise HTTPException(status_code=401, detail="Not authenticated")
    user_id = principal_from_payload(payload)
    try:
        session = hub.require_tab(_tab_scope(session_id, user_id))
    except BrowserTabScopeError as exc:
        raise _tab_scope_denial(exc) from exc

    queue: asyncio.Queue[tuple[str, dict[str, Any]]] = asyncio.Queue(maxsize=1)

    async def on_frame(data_b64: str, metadata: dict[str, Any]) -> None:
        if queue.full():
            try:
                queue.get_nowait()
            except asyncio.QueueEmpty:
                pass
        try:
            queue.put_nowait((data_b64, metadata))
        except asyncio.QueueFull:
            pass

    await session.start_screencast(on_frame)

    min_interval = (1.0 / fps) if fps else 0.0

    async def generate() -> Any:
        last_emit = 0.0
        try:
            while True:
                try:
                    data_b64, _meta = await asyncio.wait_for(queue.get(), timeout=2.0)
                except TimeoutError:
                    continue
                if min_interval:
                    now = time.monotonic()
                    if last_emit and now - last_emit < min_interval:
                        # 限速只丢这一帧；队列里保留的始终是最新帧。
                        continue
                    last_emit = now
                try:
                    jpeg = base64.b64decode(data_b64)
                except Exception:
                    continue
                yield (
                    b"--frame\r\n"
                    b"Content-Type: image/jpeg\r\n"
                    b"Content-Length: " + str(len(jpeg)).encode("ascii") + b"\r\n\r\n"
                    + jpeg + b"\r\n"
                )
        finally:
            await session.remove_frame_handler(on_frame)

    return StreamingResponse(
        generate(),
        media_type="multipart/x-mixed-replace; boundary=frame",
        headers={
            "Cache-Control": "no-store, no-cache, must-revalidate, no-transform",
            "Pragma": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@router.post("/sessions/{session_id}/back")
async def go_back(
    session_id: str,
    user_id: str = Depends(get_current_user_id),
) -> dict[str, Any]:
    try:
        session = hub.require_tab(_tab_scope(session_id, user_id))
    except BrowserTabScopeError as exc:
        raise _tab_scope_denial(exc) from exc
    ok = await session.go_back()
    return {"code": 0, "message": "ok", "data": {"success": ok, "url": await session.get_current_url()}}


@router.post("/sessions/{session_id}/forward")
async def go_forward(
    session_id: str,
    user_id: str = Depends(get_current_user_id),
) -> dict[str, Any]:
    try:
        session = hub.require_tab(_tab_scope(session_id, user_id))
    except BrowserTabScopeError as exc:
        raise _tab_scope_denial(exc) from exc
    ok = await session.go_forward()
    return {"code": 0, "message": "ok", "data": {"success": ok, "url": await session.get_current_url()}}


@router.post("/sessions/{session_id}/reload")
async def reload(
    session_id: str,
    user_id: str = Depends(get_current_user_id),
) -> dict[str, Any]:
    """刷新页面;命中反爬/风控墙时自动重建会话(返回新 session_id)。

    2026-08-02 fix:抖音/微信等站点在 CDP 会话被风控后,reload 仍停在验证墙,
    此时重建全新 context(新指纹)通常可恢复正常页面。
    """
    try:
        session = hub.require_tab(_tab_scope(session_id, user_id))
    except BrowserTabScopeError as exc:
        raise _tab_scope_denial(exc) from exc
    recreated = False
    if await session.reload_with_recovery():
        new_session = await hub.recreate_session(session_id, user_id)
        if new_session:
            session = new_session
            recreated = True
    return {
        "code": 0,
        "message": "ok",
        "data": {
            "url": await session.get_current_url(),
            "session_id": session.session_id,
            "recreated": recreated,
        },
    }


# =============================================================================
# 任务模板 / 检查点(2026-11-25)
# =============================================================================
def _task_payload(body: TaskBindRequest, user_id: str) -> dict[str, Any]:
    """模板 id 优先展开;自定义模板按当前用户查,内置模板兜底。"""
    if body.template_id and not body.checkpoints:
        custom = get_custom_template(user_id, body.template_id)
        if custom is not None:
            return expand_custom_template(
                custom,
                goal_override=body.goal,
                checkpoint_timeout_seconds=body.checkpoint_timeout_seconds,
            )
        return task_from_template(
            body.template_id,
            goal_override=body.goal,
            checkpoint_timeout_seconds=body.checkpoint_timeout_seconds,
        )
    return body.model_dump(exclude_none=True)


def _task_denial(exc: TaskValidationError) -> HTTPException:
    return HTTPException(status_code=400, detail=f"{exc.code}: {exc.message}")


def _browser_start_detail(exc: Exception) -> str:
    """把浏览器侧异常翻成用户能照做的一句话（不回显内部堆栈/路径）。

    2026-12-10 根治：此前 `start_task_template` 只接 `ValueError`，Playwright 的
    `TargetClosedError`/`BrowserClosedError` 会一路冒到全局兜底，前端只看到
    「服务内部错误」——既不知道发生了什么，也不知道下一步点哪里。
    """
    name = type(exc).__name__
    message = str(exc)
    lowered = message.lower()
    if isinstance(exc, (TimeoutError, asyncio.TimeoutError)) or "Timeout" in name:
        return "浏览器启动超时，请稍后重试"
    if any(
        marker in name
        for marker in ("TargetClosed", "BrowserClosed", "BrowserError", "PlaywrightError")
    ) or any(
        marker in lowered
        for marker in ("target closed", "browser has been closed", "page has been closed")
    ):
        return "浏览器内核已断开，请点“刷新画面”重建后重试"
    if "net::" in message or "ERR_" in message:
        return "目标页面暂时打不开，请检查网络或换一个页面后重试"
    return "浏览器会话暂时不可用，请稍后重试"


async def _persist_sessions_best_effort() -> None:
    """持久化会话只是旁路：失败不能把已经成功的任务启动改写成 500。"""
    try:
        await hub.persist_sessions()
    except Exception:  # noqa: BLE001 — 持久化失败只告警，不回滚已生效的任务
        logger.warning("浏览器会话持久化失败（任务已生效，不回滚）", exc_info=True)


async def _close_sessions_created_since(user_id: str, before_ids: set[str]) -> None:
    """回收本次请求新建的会话，避免启动失败后留下占名额的空白 context。"""
    try:
        after_ids = set(hub.list_sessions(user_id))
    except Exception:  # noqa: BLE001 — 回收是尽力而为，不能盖住原始错误
        logger.warning("启动失败后列举会话失败，跳过回收", exc_info=True)
        return
    for session_id in after_ids - before_ids:
        try:
            await hub.close_session(session_id, owner_user_id=user_id)
        except Exception:  # noqa: BLE001
            logger.warning("启动失败后回收会话 %s 失败", session_id, exc_info=True)


@router.get("/task-templates")
async def get_task_templates(
    user_id: str = Depends(get_current_user_id),
) -> dict[str, Any]:
    """任务模板目录:内置只读 + 当前用户自定义。"""
    builtin = [{**item, "source": "builtin"} for item in list_task_templates()]
    custom = [
        {**item, "source": "custom"} for item in list_custom_templates(user_id)
    ]
    templates = builtin + custom
    return {"code": 0, "message": "ok", "data": {"templates": templates, "count": len(templates)}}


@router.post("/task-templates")
async def save_task_template(
    body: TaskTemplateRequest,
    user_id: str = Depends(get_current_user_id),
) -> dict[str, Any]:
    """新建/更新自定义模板(可视化编辑器保存入口)。"""
    try:
        template = upsert_custom_template(user_id, body.model_dump(exclude_none=True))
    except TaskValidationError as exc:
        raise _task_denial(exc) from exc
    except TemplateStoreUnread as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    return {
        "code": 0,
        "message": "模板已保存",
        "data": {"template": {**template, "source": "custom"}},
    }


@router.post("/task-templates/{template_id}/start")
async def start_task_template(
    template_id: str,
    body: StartTaskTemplateRequest,
    user_id: str = Depends(get_current_user_id),
) -> dict[str, Any]:
    """一键按模板开监看:没有现成 Browser Hub 会话时自动创建。

    这是替代“先开浏览器标签、再按模板监看”两段式的前端入口。已有会话时
    只复用并绑定,不改变页面;没有会话时按传入 URL 建一个,URL 为空则
    打开 IHUI_BROWSER_DEFAULT_URL,等 AI/用户后续导航。任务绑定失败会回收刚建的
    会话,不留下占名额的空白 context。
    """
    auto_created = False
    session = None
    before_ids: set[str] = set()
    if body.session_id:
        try:
            session = hub.require_tab(_tab_scope(body.session_id, user_id))
        except BrowserTabScopeError as exc:
            raise _tab_scope_denial(exc) from exc
    else:
        try:
            before_ids = set(hub.list_sessions(user_id))
            session = await hub.create_session(
                url=body.url or DEFAULT_BROWSER_URL,
                owner_user_id=user_id,
            )
            # create_session 对同 URL 有幂等去重,可能直接返回已有会话;
            # 那种情况不能标成 auto_created,否则任务校验失败时会误关别人的旧会话。
            auto_created = session.session_id not in before_ids
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        except Exception as exc:  # noqa: BLE001 — 浏览器/内核异常统一翻成可执行提示
            logger.exception("按模板监看：自动创建浏览器会话失败")
            await _close_sessions_created_since(user_id, before_ids)
            raise HTTPException(status_code=503, detail=_browser_start_detail(exc)) from exc

    try:
        task_body = TaskBindRequest(
            template_id=template_id,
            goal=body.goal,
            checkpoint_timeout_seconds=body.checkpoint_timeout_seconds,
        )
        snapshot = await session.start_task(_task_payload(task_body, user_id))
    except TaskValidationError as exc:
        if auto_created:
            await hub.close_session(session.session_id, owner_user_id=user_id)
        raise _task_denial(exc) from exc
    except Exception as exc:  # noqa: BLE001 — 任务已建但绑定崩了，要回收并给可执行提示
        logger.exception("按模板监看：任务模板启动失败 template=%s", template_id)
        if auto_created:
            try:
                await hub.close_session(session.session_id, owner_user_id=user_id)
            except Exception:  # noqa: BLE001
                logger.warning("任务启动失败后回收会话 %s 失败", session.session_id, exc_info=True)
        raise HTTPException(status_code=503, detail=_browser_start_detail(exc)) from exc

    # 2026-12-10 根治：持久化失败不再把成功启动改写成 500。
    await _persist_sessions_best_effort()
    try:
        url = await session.get_current_url()
        title = await session.get_title()
    except Exception:  # noqa: BLE001 — 页面被平台关闭时仍要把会话/任务交给前端
        url = body.url or DEFAULT_BROWSER_URL
        title = ""
    return {
        "code": 0,
        "message": "模板已启动" if not auto_created else "已自动创建监看会话并启动模板",
        "data": {
            "session_id": session.session_id,
            "url": url,
            "title": title,
            "auto_created": auto_created,
            "task": snapshot,
        },
    }


@router.delete("/task-templates/{template_id}")
async def remove_task_template(
    template_id: str,
    user_id: str = Depends(get_current_user_id),
) -> dict[str, Any]:
    """删除当前用户的一条自定义模板;内置模板不可删。"""
    try:
        deleted = delete_custom_template(user_id, template_id)
    except TaskValidationError as exc:
        raise _task_denial(exc) from exc
    except TemplateStoreUnread as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    if not deleted:
        raise HTTPException(status_code=404, detail="模板不存在或内置模板不可删除")
    return {"code": 0, "message": "模板已删除", "data": {"deleted": True}}


@router.post("/sessions/{session_id}/task")
async def bind_task(
    session_id: str,
    body: TaskBindRequest,
    user_id: str = Depends(get_current_user_id),
) -> dict[str, Any]:
    """给会话绑定任务模板。"""
    try:
        session = hub.require_tab(_tab_scope(session_id, user_id))
    except BrowserTabScopeError as exc:
        raise _tab_scope_denial(exc) from exc
    try:
        snapshot = await session.start_task(_task_payload(body, user_id))
    except TaskValidationError as exc:
        raise _task_denial(exc) from exc
    except Exception as exc:  # noqa: BLE001 — 同 start_task_template：不再冒成通用 500
        logger.exception("绑定任务模板失败")
        raise HTTPException(status_code=503, detail=_browser_start_detail(exc)) from exc
    await _persist_sessions_best_effort()
    return {"code": 0, "message": "任务已绑定", "data": {"task": snapshot}}


@router.get("/sessions/{session_id}/task")
async def read_task(
    session_id: str,
    user_id: str = Depends(get_current_user_id),
) -> dict[str, Any]:
    """读当前会话任务快照(含检查点状态)。"""
    try:
        session = hub.require_tab(_tab_scope(session_id, user_id))
    except BrowserTabScopeError as exc:
        raise _tab_scope_denial(exc) from exc
    return {"code": 0, "message": "ok", "data": await session.task_state()}


@router.post("/sessions/{session_id}/checkpoint")
async def handle_checkpoint(
    session_id: str,
    body: CheckpointRequest,
    user_id: str = Depends(get_current_user_id),
) -> dict[str, Any]:
    """进入/恢复检查点。"""
    try:
        session = hub.require_tab(_tab_scope(session_id, user_id))
    except BrowserTabScopeError as exc:
        raise _tab_scope_denial(exc) from exc
    try:
        if body.action == "enter":
            if not body.checkpoint_id:
                raise TaskValidationError("checkpoint_id_missing", "enter 必须给 checkpoint_id")
            data = await session.enter_checkpoint(body.checkpoint_id)
        else:
            data = await session.resume_checkpoint(body.checkpoint_id)
    except TaskValidationError as exc:
        raise _task_denial(exc) from exc
    await hub.persist_sessions()
    return {"code": 0, "message": "检查点已更新", "data": data}


# =============================================================================
# WebSocket:画面流 + 事件回传
# =============================================================================
@router.websocket("/ws/{session_id}")
async def websocket_endpoint(ws: WebSocket, session_id: str) -> None:
    """WebSocket 端点:推送画面帧 + 接收鼠标键盘事件。

    流程:
    1. 客户端连接 → 服务端接受 → 开始推流
    2. 服务端持续推送 {"type": "frame", "data": "<base64 jpeg>"}
    3. 客户端发送鼠标/键盘/导航事件 → 服务端转发到 Chromium
    4. 页面导航完成 → 服务端推送 {"type": "navigation", "url": "...", "title": "..."}
    5. 客户端断开 → 停止推流

    P0-4 鉴权(2026-08-05):WS 握手不走 HTTP 中间件,手动校验
    query 参数 token(access JWT),失败 close 4401;客户端拼 ?token=<access_token>。
    """
    # P0-4:WS 手动鉴权(fail-closed,无 token / 无效 token 一律拒绝)
    token = ws.query_params.get("token", "")
    payload = verify_access_token(token) if token else None
    if payload is None:
        await ws.accept()
        await ws.close(code=4401, reason="Not authenticated")
        return
    # P0(B 组 / G-258):旧实现在这里**只判 payload 非空就把主体丢掉**,于是任意一张
    # 有效 access token 都能 attach 任何人的会话 —— 拿到画面流只是难看,真正的洞是
    # 这条通道能 dispatch_mouse / dispatch_key / execute_js,等于远程操作别人的浏览器
    # 并在别人已登录的页面里执行任意脚本。
    ws_user_id = principal_from_payload(payload)

    # tab 级作用域(gap#3):WS 与 HTTP 动作端点走同一个判据出口,不在这里另抄一份。
    # 顺带关掉旧的一格:`principal_from_payload` 取不到主体(返回 None)时,原写法交给
    # 用户级读取口的 `caller=None` 命中的正是 `_same_owner` 里"None = 系统级不设过滤",
    # 等于一张没有主体的 token 就能 attach 任何人的 tab。严格档下这判成 unverified_caller。
    try:
        session = hub.require_tab(_tab_scope(session_id, ws_user_id))
    except BrowserTabScopeError as exc:
        # 具名拒因只落服务端日志:对外仍与"不存在"逐字同形(不给探测留缝)
        logger.info(f"[browser_hub] WebSocket 拒绝: session={session_id} 拒因={exc.code}")
        await ws.accept()
        await ws.close(code=4004, reason=f"会话不存在: {session_id}")
        return
    await ws.accept()
    logger.info(f"[browser_hub] WebSocket 连接: session={session_id}")

    # 2026-11-24:观众只登记在"握手时那个会话"上。循环里 session 可能因风控墙
    # 重建被换成新对象,finally 若按新对象摘回调,旧对象上的回调就成了永远收不到
    # 帧的僵尸(还会让新对象误停别人的流)。
    stream_session = session

    # 导航监听:页面加载完成后推送导航事件
    # (set_navigation_handler 在 executor 线程注册 sync page.on,
    #  回调通过 run_coroutine_threadsafe 传递到 main loop 执行)
    async def on_navigation(url: str, title: str | None) -> None:
        try:
            # title 在 sync 线程取可能为空,这里补取
            if not title:
                title = await session.get_title()
            await ws.send_json({"type": "navigation", "url": url, "title": title})
        except Exception:
            pass

    await stream_session.set_navigation_handler(on_navigation)

    # 晚连的观众(画中画/接管前的只读窗)一接上就先拿到当前地址与标题,
    # 否则「已处理,继续」后的接管只能拿到空 URL,主窗会退回 about:blank。
    try:
        await ws.send_json({
            "type": "navigation",
            "url": await stream_session.get_current_url(),
            "title": await stream_session.get_title(),
        })
    except Exception as e:
        logger.debug(f"[browser_hub] 发送当前地址快照异常: {e}")

    # 人工节点状态:登记时先补发快照(晚连的浮窗立刻对上当前状态),
    # 之后只在变更时广播 —— 与帧不同,不做轮询。
    async def on_phase(state: dict[str, Any]) -> None:
        try:
            await ws.send_json({
                "type": "phase",
                "phase": state.get("phase", "running"),
                "reason": state.get("reason"),
            })
        except Exception as e:
            logger.debug(f"[browser_hub] 发送 phase 异常: {e}")

    await stream_session.set_phase_handler(on_phase)

    # 任务模板/检查点:与 phase 同型,登记即补发快照,变更时广播。
    async def on_task(state: dict[str, Any]) -> None:
        try:
            await ws.send_json({"type": "task", **state})
        except Exception as e:
            logger.debug(f"[browser_hub] 发送 task 异常: {e}")

    async def on_checkpoint(state: dict[str, Any]) -> None:
        try:
            await ws.send_json({"type": "checkpoint", **state})
        except Exception as e:
            logger.debug(f"[browser_hub] 发送 checkpoint 异常: {e}")

    await stream_session.set_task_handler(on_task)
    await stream_session.set_checkpoint_handler(on_checkpoint)

    # 画面帧回调
    async def on_frame(data_b64: str, metadata: dict[str, Any]) -> None:
        try:
            await ws.send_json({
                "type": "frame",
                "data": data_b64,
                "metadata": {
                    "timestamp": metadata.get("timestamp", 0),
                    "device_width": metadata.get("deviceWidth", 1280),
                    "device_height": metadata.get("deviceHeight", 720),
                },
            })
        except Exception as e:
            logger.debug(f"[browser_hub] 发送 frame 异常: {e}")

    # 启动推流
    await stream_session.start_screencast(on_frame)

    # 接收客户端事件
    try:
        while True:
            try:
                msg = await ws.receive_json()
            except (json.JSONDecodeError, WebSocketDisconnect):
                break

            msg_type = msg.get("type")
            # 逐条消息复核作用域(gap#3):握手时判过一次不够 —— tab 可能在连接存续期间
            # 被关闭、被风控墙重建(换了 id)或被摘账。复核不过 ⇒ 一条浏览器指令都不发出
            # (副作用为零),只回一帧带具名拒因的 error;`session` 保持原绑定,finally
            # 的停流仍能收到那个已建成的会话上。
            try:
                session = hub.require_tab(_tab_scope(session_id, ws_user_id))
            except BrowserTabScopeError as exc:
                await ws.send_json({"type": "error", "code": exc.code, "event": msg_type})
                continue
            try:
                if msg_type == "mouse":
                    await session.dispatch_mouse(
                        x=float(msg.get("x", 0)),
                        y=float(msg.get("y", 0)),
                        button=msg.get("button", "left"),
                        event_type=msg.get("event_type", "mousePressed"),
                        click_count=int(msg.get("click_count", 1)),
                        modifiers=int(msg.get("modifiers", 0)),
                    )
                elif msg_type == "wheel":
                    await session.dispatch_mouse_wheel(
                        x=float(msg.get("x", 0)),
                        y=float(msg.get("y", 0)),
                        delta_x=float(msg.get("delta_x", 0)),
                        delta_y=float(msg.get("delta_y", 0)),
                    )
                elif msg_type == "key":
                    await session.dispatch_key(
                        key=msg.get("key", ""),
                        event_type=msg.get("event_type", "keyDown"),
                        modifiers=int(msg.get("modifiers", 0)),
                        text=msg.get("text"),
                    )
                elif msg_type == "type":
                    await session.type_text(msg.get("text", ""))
                elif msg_type == "navigate":
                    result = await session.navigate(msg.get("url", ""))
                    await ws.send_json({"type": "navigated", "data": result})
                elif msg_type == "back":
                    ok = await session.go_back()
                    await ws.send_json({"type": "back_result", "success": ok})
                elif msg_type == "forward":
                    ok = await session.go_forward()
                    await ws.send_json({"type": "forward_result", "success": ok})
                elif msg_type == "reload":
                    await session.reload()
                    await ws.send_json({"type": "reload_result", "success": True})
                elif msg_type == "execute":
                    # 2026-08-17:执行 JS 并返回结果(用于获取元素坐标/验证状态)
                    script = msg.get("script", "")
                    result = await session.execute_js(script)
                    await ws.send_json({"type": "execute_result", "data": result})
                elif msg_type == "set_viewport":
                    # 2026-08-17:动态调整视口 = 前端容器尺寸(1:1 无缩放,消除 letterbox)
                    result = await session.set_viewport_size(
                        int(msg.get("width", 1024)),
                        int(msg.get("height", 720)),
                    )
                    await ws.send_json({"type": "viewport_result", "data": result})
                elif msg_type == "phase":
                    # 自动化侧(或人工确认后的编排层)声明当前是否在等人接管。
                    state = await session.set_phase(
                        str(msg.get("phase", "running")), msg.get("reason")
                    )
                    await ws.send_json({"type": "phase_result", "data": state})
                elif msg_type == "task_start":
                    # 载荷二选一:{"task": {...}} 或直接 {...};模板展开在 HTTP 层,
                    # WS 只收归一后的任务字段,避免两套模板语法。
                    payload = msg.get("task") if isinstance(msg.get("task"), dict) else msg
                    snapshot = await session.start_task(payload)
                    await ws.send_json({"type": "task_result", "data": {"task": snapshot}})
                elif msg_type == "task_clear":
                    await session.clear_task()
                    await ws.send_json({"type": "task_result", "data": {"task": None}})
                elif msg_type == "checkpoint_enter":
                    checkpoint_id = str(msg.get("checkpoint_id") or "")
                    if not checkpoint_id:
                        raise TaskValidationError(
                            "checkpoint_id_missing", "checkpoint_enter 必须给 checkpoint_id"
                        )
                    data = await session.enter_checkpoint(checkpoint_id, msg.get("reason"))
                    await ws.send_json({"type": "checkpoint_result", "data": data})
                elif msg_type == "checkpoint_resume":
                    data = await session.resume_checkpoint(
                        str(msg.get("checkpoint_id") or "") or None
                    )
                    await ws.send_json({"type": "checkpoint_result", "data": data})
                elif msg_type == "ping":
                    await ws.send_json({"type": "pong"})
            except TaskValidationError as e:
                await ws.send_json(
                    {"type": "error", "code": e.code, "message": e.message, "event": msg_type}
                )
            except Exception as e:
                logger.warning(f"[browser_hub] 处理事件异常: {msg_type} - {e}")
                await ws.send_json({"type": "error", "message": str(e)[:200], "event": msg_type})

    except WebSocketDisconnect:
        pass
    except Exception as e:
        logger.exception(f"[browser_hub] WebSocket 异常: {e}")
    finally:
        await stream_session.remove_frame_handler(on_frame)
        await stream_session.remove_navigation_handler(on_navigation)
        await stream_session.remove_phase_handler(on_phase)
        await stream_session.remove_task_handler(on_task)
        await stream_session.remove_checkpoint_handler(on_checkpoint)
        logger.info(f"[browser_hub] WebSocket 断开: session={session_id}")



# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
