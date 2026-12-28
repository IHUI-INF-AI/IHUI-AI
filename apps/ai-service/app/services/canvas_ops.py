# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""canvas_ops: 无限画布全权限 AI 操作工具。

职责边界:
- 本模块只做工具编排与媒体生成;项目/节点/边/排版等文档变更统一落到 apps/api
  `/api/agent-canvas/ai/action`,由服务端复用 `@ihui/shared/canvas` 单一真相源执行。
- 用户身份只认宿主注入的 `__user_id`,API 侧按该用户 id 做属主隔离,AI 不能跨账号操作。
- 生图/生视频固定走 Agnes 免费档模型(零付费红线);视频异步提交后由后台任务轮询并写回节点。
"""

from __future__ import annotations

import asyncio
import logging
import time
from typing import Any

logger = logging.getLogger(__name__)

CANVAS_OPS_DESCRIPTION = (
    "全权限操作当前用户的 IHUI 无限画布(与网页画布一致的项目/节点/连线/排版/素材生成能力)。"
    "action 可选: catalog(查看全部节点类型、端口、配置字段与能力目录概览); "
    "capabilities(按 query 关键词与 kind=screen|site|panel|style|action|node 检索项目内全部可放进画布的"
    "界面(功能目录界面 screen:<route>,以及全站页面 screen:web:<站内路径>,含管理后台/设置/开发者/资讯等"
    "管理导航有中文名的直接搜中文名)、全站能力(site:<能力ID>,来自 CAPABILITY_CATALOG,可搜标题/说明/工具名/页面路径/状态,"
    "放进画布落成 site:capability 全站能力节点,data.capability=能力ID、data.args=JSON 参数,"
    "输出节点上下文并附带 siteCapability:{id,title,domain,domainLabel,status,statusLabel,agentTool,uiHref,inputFields,requiredFields,args,invocation:{callable,state,reason,tool,uiHref,args,missingRequiredFields,invalidFields,unknownFields},execution?:{ok,status,tool,args,data,error,invokedAt}},"
    "invocation.state=ready|missing-args|invalid-args|ui-only|planned|unavailable 表示调用参数是否就绪,agent-ready 会校验必填项/字段类型/非对象 JSON/未登记扩展字段;"
    "execution 是真实调用 Agent 工具后的统一回执(参数被改动后旧结果自动失效),下游可用 {{upstream.output.siteCapability.execution.status}}、.data.xxx、.tool、.error 引用),"
    "以及 AI 面板、画布样式与功能动作,返回 capability id;"
    "action 类只列画布内可执行的动作,"
    "画布列表/历史类操作直接用本工具的 list/create/rename/duplicate/delete/set_active/undo); "
    "list(列出画布); "
    "get(读取画布节点与连线,默认当前活跃画布); create(新建画布, template=empty/starter/workflow/ai_panel_board); "
    "rename(重命名); duplicate(复制画布); delete(删除画布,必须明确 projectId 或 projectTitle); "
    "set_active(切换当前画布); undo(撤销上一次 AI 修改); "
    "apply(原子执行 operations 数组,任一失败整批不落库,成功后会保存并让网页画布自动刷新); "
    "read_file(读取画布文件节点 nodeId 或已上传文件 url 的正文文本,支持 PDF/Word/Excel/PPT/ODT/RTF/EPUB/CSV/TSV/HTML/TXT/Markdown/JSON 等文档,以及任意 UTF-8/UTF-16 纯文本与代码/配置/日志档;返回 text、truncated 与 nextCharOffset,大文件可传 charOffset 续读); "
    "generate_media(用 Agnes 免费模型生成图片/视频并直接写入新建或已有 nodeId 节点)。"
    "apply 支持 op: add_node(type,title?,x?,y?,width?,height?,data?,accent?,locked?,capability?;"
    "capability 可直接传 action=capabilities 返回的能力 ID,如 screen:EduSchedule、screen:web:/admin/announcements、site:content.generate、style:compact、action:apply,"
    "系统自动选节点类型并预填 route/path/preset/action(全站页面 screen:web:<path> 只带 path+label,画布里由 Web 端内嵌打开,"
    "放进画布后可用 update_node 改 data.path、用 data.params 传查询参数,路径里的 :param 动态段须自行补成真实值);"
    "通用文件节点用 type='file:asset',data 可传 url(站内 /uploads/... 或 https 链接)、filename、mimeType、size,"
    "用户可在画布文件节点里上传任意文件并打开统一文件查看器预览/AI 解读/修订/编辑/下载)、"
    "update_node(nodeId,title?,x?,y?,width?,height?,data?,accent?,locked?,bringToFront?,sendToBack?)、"
    "delete_node(nodeId 或 nodeIds)、duplicate_node(nodeId 或 nodeIds,offset?)、"
    "connect(sourceId,targetId,sourcePort?,targetPort?)、disconnect(edgeId 或 sourceId+targetId)、"
    "auto_layout(mode=grid|row|column,nodeIds?,gap?,columns?)、"
    "align(mode=left|center-x|right|top|middle-y|bottom,nodeIds?)、"
    "distribute(axis=horizontal|vertical,nodeIds?)、set_locked(nodeIds,locked)、import_ai_panels、"
    "set_title(title)、set_viewport(x?,y?,zoom?)、clear_canvas、"
    "run_node(nodeId:可运行画布里的功能调用节点 action:invoke(执行其 action 与 args),"
    "功能界面节点 surface:screen(输出界面上下文 {kind,label,route,path,params,mobileOnly,webOnly}),"
    "画布样式节点 style:theme(输出样式上下文 {kind,preset,label,nodeRadius,gridGap,hideMiniMap}),"
    "内容不为空的文本/脚本/图片/视频/音频/文件节点(输出内容上下文 {kind,title,text,chars}/{kind,title,url,prompt}/{kind,title,url,filename,mimeType,size},空内容节点返回失败),"
    "通用工作节点 control/context/knowledge/document/data/tool/environment/app/agent(输出节点上下文 {kind:'node',nodeType,title,label,group,description,fields,inputs,inputCount,value?,strategy?,siteCapability?},fields 为解析上游模板后的配置字段,control:merge 按 strategy=all|first|last|merge 算出 value,site:capability 附带全站能力目录元信息、解析后的 args 与 invocation 调用就绪度;参数就绪时 run_node 会真实调用其 Agent 工具并把结果写入 execution(ok/status/tool/args/data/error/invokedAt)并传给下游,未就绪时只输出能力上下文),"
    "或 AI 面板节点 ai-panel:*(输出面板上下文 {kind:'panel',nodeType,tab,title,label,group,description}),"
    "结果写回节点 runStatus/runSummary/runOutput 并推给下游节点;先用 connect 把上游 out 连到下游目标端口(默认 in,合并汇聚为 a/b,智能体为 in/context),"
    "下游功能调用节点 args、功能界面节点 data.path/data.params 或工作节点配置字段可用 {{upstream.output.xxx}} 引用最近一路上游输出,"
    "多路输入用 {{inputs.<目标端口>.output.xxx}} 精确引用对应入口的上游输出互不覆盖,"
    "如 capability='{{upstream.output.capabilities.0.id}}'、path='{{upstream.output.path}}'、"
    "params 里引用 {{upstream.output.params.week}}、args 里 query='{{upstream.output.text}}'、path='{{upstream.output.url}}'、"
    "合并汇聚配置里引用 {{inputs.a.output.fields.content}};功能界面节点 data.path 与 data.params 均支持上游模板,"
    "data.params 支持 JSON 对象或 id=123&tab=2 查询串,会拼进打开地址;"
    "run_nodes(nodeIds? 或 all:true:一键运行节点链路,按节点间连线拓扑排序先跑上游再跑下游,"
    "自动补全所选节点的可运行上游(功能调用/功能界面/画布样式/全站能力节点、内容不为空的文本/脚本/图片/视频/音频/文件节点、工作节点与 AI 面板节点),每个节点跑完立刻用最新文档继续,返回 ran/succeeded/failed/results;链路中参数就绪的 site:capability 节点会真实调用对应 Agent 工具并把 execution 传给下游,"
    "不传 nodeIds 时需传 all:true 运行整张画布全部可运行节点)。"
    "默认操作当前网页打开的活跃画布;只有用户明确指定其他画布才传 projectId 或 projectTitle。"
    "用户提到某个功能界面、页面、样式或功能想放进画布时,先用 action=capabilities 搜到能力 ID 再落节点;"
    "不确定节点类型或端口时先调用 action=catalog。修改完成后可用 action=get 或 undo 核对。"
    "所有节点都能连线成链路:上游节点运行后输出自动推到下游,下游用 {{upstream.output.xxx}} 消费最近一路,"
    "多路输入用 {{inputs.<端口>.output.xxx}} 消费对应入口。"
)

_APPLY_OPS = [
    "add_node",
    "update_node",
    "set_node_data",
    "delete_node",
    "duplicate_node",
    "connect",
    "disconnect",
    "auto_layout",
    "align",
    "distribute",
    "set_locked",
    "import_ai_panels",
    "set_title",
    "set_viewport",
    "clear_canvas",
    "run_node",
    "run_nodes",
]

CANVAS_OPS_INPUT_SCHEMA: dict[str, Any] = {
    "type": "object",
    "required": ["action"],
    "properties": {
        "action": {
            "type": "string",
            "enum": [
                "catalog",
                "capabilities",
                "list",
                "get",
                "create",
                "rename",
                "duplicate",
                "delete",
                "set_active",
                "apply",
                "undo",
                "read_file",
                "generate_media",
            ],
            "description": "要执行的画布动作",
        },
        "projectId": {"type": "string", "description": "目标画布 id;省略时操作当前活跃画布"},
        "projectTitle": {"type": "string", "description": "按标题精确指定画布;与 projectId 二选一"},
        "query": {
            "type": "string",
            "description": "capabilities 的检索关键词(中文/英文/路由名均可,如 课表、紧凑、排版)",
        },
        "kind": {
            "type": "string",
            "enum": ["all", "screen", "site", "panel", "style", "action", "node"],
            "description": "capabilities 的类别过滤:功能界面/全站能力/AI 面板/画布样式/功能动作/节点物料",
        },
        "title": {
            "type": "string",
            "description": "新建/重命名/复制时的标题;generate_media 新建节点时的标题",
        },
        "template": {
            "type": "string",
            "enum": ["empty", "starter", "workflow", "ai_panel_board"],
            "description": "create 使用的模板:空画布/媒体起步/工作流/AI 面板全组件",
        },
        "operations": {
            "type": "array",
            "description": (
                "apply 的原子操作数组;每个元素含 op 与对应字段。"
                "所有节点坐标/宽高单位为画布像素;data 会与节点现有数据合并。"
            ),
            "items": {
                "type": "object",
                "required": ["op"],
                "properties": {
                    "op": {"type": "string", "enum": _APPLY_OPS},
                    "nodeId": {
                        "type": "string",
                        "description": "update_node / delete_node / run_node 等操作的节点 ID；run_node 用于运行 action:invoke 功能调用节点、surface:screen 功能界面节点(输出界面上下文)、style:theme 画布样式节点(输出样式上下文)、内容节点、通用工作节点(输出节点上下文)或 AI 面板节点(输出面板上下文)",
                    },
                    "nodeIds": {
                        "type": "array",
                        "items": {"type": "string"},
                        "description": "多个节点 ID；run_nodes 用 nodeIds 指定种子节点(自动补全可运行上游并按上游→下游顺序运行)",
                    },
                    "all": {
                        "type": "boolean",
                        "description": "run_nodes 专用：true 时运行整张画布全部可运行节点(不传 nodeIds 时必填)",
                    },
                    "type": {
                        "type": "string",
                        "description": "add_node 的节点类型,如 text/image/video/audio/script/agent:agent 或 ai-panel:xxx;完整清单见 action=catalog",
                    },
                    "capability": {
                        "type": "string",
                        "description": "add_node 可直接传 action=capabilities 返回的能力 ID(如 screen:EduSchedule、site:content.generate、style:compact、action:apply),自动决定节点类型并预填数据;与 type 二选一",
                    },
                    "title": {"type": "string"},
                    "x": {"type": "number"},
                    "y": {"type": "number"},
                    "width": {"type": "number"},
                    "height": {"type": "number"},
                    "data": {
                        "type": "object",
                        "description": "节点数据补丁;文本节点常用 text,图片/视频节点常用 url/prompt/filename/mimeType,其他节点字段见 catalog 的 configFields",
                    },
                    "accent": {"type": "string"},
                    "locked": {"type": "boolean"},
                    "bringToFront": {"type": "boolean"},
                    "sendToBack": {"type": "boolean"},
                    "sourceId": {"type": "string"},
                    "targetId": {"type": "string"},
                    "sourcePort": {"type": "string"},
                    "targetPort": {"type": "string"},
                    "edgeId": {"type": "string"},
                    "offset": {"type": "number"},
                    "mode": {
                        "type": "string",
                        "description": "auto_layout 用 grid/row/column;align 用 left/center-x/right/top/middle-y/bottom",
                    },
                    "axis": {"type": "string", "enum": ["horizontal", "vertical"]},
                    "gap": {"type": "number"},
                    "columns": {"type": "integer"},
                },
                "additionalProperties": True,
            },
        },
        "limit": {"type": "integer", "description": "get 返回节点数量上限(默认 200)"},
        "offset": {"type": "integer", "description": "get 节点偏移(分页)"},
        "compact": {"type": "boolean", "description": "get 时省略节点 data"},
        "nodeType": {"type": "string", "description": "get 时只返回某类节点"},
        "setActive": {"type": "boolean", "description": "create/duplicate 时是否设为活跃画布(默认 true)"},
        "mediaType": {
            "type": "string",
            "enum": ["image", "video"],
            "description": "generate_media 生成类型",
        },
        "nodeId": {
            "type": "string",
            "description": "generate_media 写入已有节点时提供;不传则自动新建图片/视频节点;read_file 读取画布文件节点时提供 file:asset 节点 ID",
        },
        "url": {
            "type": "string",
            "description": "read_file 直接读取本系统上传文件(/uploads/... 地址)时提供;与 nodeId 二选一",
        },
        "filename": {
            "type": "string",
            "description": "read_file 直接传 url 时的文件名(决定扩展名解析);仅传 nodeId 时自动取节点文件名",
        },
        "mimeType": {"type": "string", "description": "read_file 可选的 MIME 类型"},
        "maxChars": {
            "type": "integer",
            "description": "read_file 返回文本的最大字符数(默认 12000,最大 60000)",
        },
        "charOffset": {
            "type": "integer",
            "description": "read_file 从该字符位置开始续读(默认 0);响应 truncated=true 时用返回的 nextCharOffset 继续读下一段",
        },
        "prompt": {"type": "string", "description": "generate_media 的画面描述"},
        "size": {"type": "string", "description": "generate_media 尺寸:图片默认 1024x1024;视频默认 720P"},
        "duration": {"type": "integer", "description": "视频时长(秒,默认 5)"},
        "taskId": {"type": "string", "description": "generate_media 查询已有视频任务并回填节点时提供"},
        "model": {"type": "string", "description": "仅作兼容字段,服务端固定使用 Agnes 免费档模型"},
        "x": {"type": "number", "description": "generate_media 新建节点时的横坐标"},
        "y": {"type": "number", "description": "generate_media 新建节点时的纵坐标"},
    },
}

_VIDEO_POLL_TASKS: set[asyncio.Task[Any]] = set()


def _project_ref(arguments: dict[str, Any]) -> dict[str, Any]:
    ref: dict[str, Any] = {}
    project_id = str(arguments.get("projectId") or "").strip()
    project_title = str(arguments.get("projectTitle") or "").strip()
    if project_id:
        ref["projectId"] = project_id
    elif project_title:
        ref["projectTitle"] = project_title
    return ref


async def _post_canvas_action(user_id: str, payload: dict[str, Any]) -> dict[str, Any]:
    import httpx

    from ..core.internal_ticket import InternalServiceCredentialError
    from .api_tools_bridge import api_base_url, internal_headers

    try:
        headers = internal_headers(user_id)
    except InternalServiceCredentialError as exc:
        return {
            "tool": "canvas_ops",
            "ok": False,
            "errorCode": "INTERNAL_CREDENTIAL_MISSING",
            "error": f"服务间鉴权凭据缺失,无法操作画布: {exc}",
        }
    headers = {**headers, "Content-Type": "application/json"}
    url = f"{api_base_url()}/api/agent-canvas/ai/action"
    try:
        async with httpx.AsyncClient(timeout=45.0) as client:
            resp = await client.post(url, json=payload, headers=headers)
    except Exception as exc:  # noqa: BLE001
        return {
            "tool": "canvas_ops",
            "ok": False,
            "errorCode": "API_UNREACHABLE",
            "error": f"调用画布服务失败: {type(exc).__name__}: {exc}"[:300],
        }
    try:
        body = resp.json()
    except ValueError:
        return {
            "tool": "canvas_ops",
            "ok": False,
            "errorCode": "API_BAD_RESPONSE",
            "error": f"画布服务返回非 JSON({resp.status_code}): {resp.text[:200]}",
        }
    if resp.status_code >= 400 or (isinstance(body, dict) and body.get("code") not in (0, None)):
        message = ""
        if isinstance(body, dict):
            message = str(body.get("message") or body.get("error") or "")
        return {
            "tool": "canvas_ops",
            "ok": False,
            "status": resp.status_code,
            "errorCode": "CANVAS_ACTION_FAILED",
            "error": message or f"画布服务返回错误({resp.status_code})",
        }
    data = body.get("data") if isinstance(body, dict) and isinstance(body.get("data"), dict) else {}
    return {"tool": "canvas_ops", "ok": True, **data}


def _extract_node_id(api_result: dict[str, Any], fallback: str = "") -> str:
    results = api_result.get("results")
    if isinstance(results, list) and results:
        first = results[0]
        if isinstance(first, dict):
            node_id = str(first.get("nodeId") or "").strip()
            if node_id:
                return node_id
            node = first.get("node")
            if isinstance(node, dict) and node.get("id"):
                return str(node["id"])
    return fallback


def _media_data(
    *,
    url: str,
    prompt: str,
    media_type: str,
    status: str,
    task_id: str = "",
    provider: str = "agnes",
    model: str = "",
    error_text: str = "",
) -> dict[str, Any]:
    stamp = int(time.time())
    if media_type == "video":
        filename = f"ai-video-{stamp}.mp4"
        mime = "video/mp4"
    else:
        filename = f"ai-image-{stamp}.png"
        mime = "image/png"
    data: dict[str, Any] = {
        "prompt": prompt,
        "filename": filename,
        "mimeType": mime,
        "source": "ai",
        "provider": provider,
        "model": model,
        "status": status,
    }
    if status == "generating":
        # 前端据此在占位节点上实时显示「已用时 N 秒」
        data["startedAt"] = int(time.time() * 1000)
    if url:
        data["url"] = url
    if task_id:
        data["taskId"] = task_id
        data["task_id"] = task_id
    if error_text:
        data["error"] = error_text[:300]
    return data


async def _write_media_to_canvas(
    user_id: str,
    arguments: dict[str, Any],
    *,
    media_type: str,
    data: dict[str, Any],
) -> dict[str, Any]:
    node_id = str(arguments.get("nodeId") or "").strip()
    ref = _project_ref(arguments)
    if node_id:
        operations = [{"op": "update_node", "nodeId": node_id, "data": data}]
    else:
        default_title = "AI 生成视频" if media_type == "video" else "AI 生成图片"
        title = str(arguments.get("title") or "").strip() or default_title
        node_op: dict[str, Any] = {"op": "add_node", "type": media_type, "title": title, "data": data}
        for key in ("x", "y"):
            if isinstance(arguments.get(key), (int, float)):
                node_op[key] = arguments[key]
        operations = [node_op]
    applied = await _post_canvas_action(
        user_id,
        {"action": "apply", **ref, "operations": operations},
    )
    if not applied.get("ok"):
        return applied
    applied["nodeId"] = _extract_node_id(applied, fallback=node_id)
    return applied


def _node_arguments(
    arguments: dict[str, Any], node_id: str, project_id: str = ""
) -> dict[str, Any]:
    """锁定同一个节点/画布继续写回,避免生成期间活跃画布被切走导致写错地方。"""
    merged = dict(arguments)
    if project_id:
        merged["projectId"] = project_id
    if node_id:
        merged["nodeId"] = node_id
    return merged


async def _mark_media_failed(
    user_id: str,
    arguments: dict[str, Any],
    *,
    node_id: str,
    media_type: str,
    prompt: str,
    model: str,
    error_text: str,
    task_id: str = "",
) -> None:
    """生成失败时把占位节点标成 failed,让用户在画布上直接看到失败原因而不是空白等待。"""
    if not node_id:
        return
    data = _media_data(
        url="",
        prompt=prompt,
        media_type=media_type,
        status="failed",
        task_id=task_id,
        model=model,
        error_text=error_text,
    )
    result = await _write_media_to_canvas(
        user_id, _node_arguments(arguments, node_id), media_type=media_type, data=data
    )
    if not result.get("ok"):
        logger.warning("[canvas_ops] 生成失败状态写回节点失败: %s", result.get("error"))


async def _background_poll_video(
    user_id: str,
    project_id: str,
    node_id: str,
    task_id: str,
    prompt: str,
    model: str,
) -> None:
    from .video_generation import _instantiate as _video_instantiate

    instance = _video_instantiate("agnes")
    if instance is None:
        return
    deadline = time.monotonic() + 20 * 60
    while time.monotonic() < deadline:
        await asyncio.sleep(8)
        try:
            record = await instance.get_task_status(task_id)
        except Exception:  # noqa: BLE001
            continue
        status = str(record.get("status") or "").lower()
        url = str(record.get("video_url") or "").strip()
        if url and status in ("completed", "succeeded", "success", ""):
            data = _media_data(
                url=url,
                prompt=prompt,
                media_type="video",
                status="done",
                task_id=task_id,
                model=model,
            )
            result = await _post_canvas_action(
                user_id,
                {
                    "action": "apply",
                    "projectId": project_id,
                    "operations": [{"op": "update_node", "nodeId": node_id, "data": data}],
                },
            )
            if not result.get("ok"):
                logger.warning("[canvas_ops] 视频完成后写回节点失败: %s", result.get("error"))
            return
        if status in ("failed", "cancelled", "canceled"):
            err = record.get("error")
            if isinstance(err, dict):
                err = err.get("message") or str(err)
            data = _media_data(
                url="",
                prompt=prompt,
                media_type="video",
                status="failed",
                task_id=task_id,
                model=model,
                error_text=str(err or f"任务失败(status={status})"),
            )
            await _post_canvas_action(
                user_id,
                {
                    "action": "apply",
                    "projectId": project_id,
                    "operations": [{"op": "update_node", "nodeId": node_id, "data": data}],
                },
            )
            return
    # 轮询超时:不能让占位节点永远停在「生成中」
    timeout_data = _media_data(
        url="",
        prompt=prompt,
        media_type="video",
        status="failed",
        task_id=task_id,
        model=model,
        error_text="视频生成超时(20 分钟),可凭 taskId 稍后继续查询",
    )
    await _post_canvas_action(
        user_id,
        {
            "action": "apply",
            "projectId": project_id,
            "operations": [{"op": "update_node", "nodeId": node_id, "data": timeout_data}],
        },
    )


def _spawn_video_poller(
    user_id: str,
    project_id: str,
    node_id: str,
    task_id: str,
    prompt: str,
    model: str,
) -> None:
    if not project_id or not node_id or not task_id:
        return
    task = asyncio.create_task(
        _background_poll_video(user_id, project_id, node_id, task_id, prompt, model)
    )
    _VIDEO_POLL_TASKS.add(task)
    task.add_done_callback(_VIDEO_POLL_TASKS.discard)


async def _generate_video(
    user_id: str, arguments: dict[str, Any], prompt: str, task_id: str
) -> dict[str, Any]:
    from ..providers.base_provider import ProviderError
    from .mcp_server import _agnes_submit_with_retry
    from .video_generation import _instantiate as _video_instantiate

    instance = _video_instantiate("agnes")
    if instance is None:
        return {
            "tool": "canvas_ops",
            "ok": False,
            "errorCode": "PROVIDER_NOT_CONFIGURED",
            "error": "Agnes 视频通道未配置凭据",
        }
    model = "agnes-video-2.5-flash"
    size = str(arguments.get("size") or "720P")
    duration = arguments.get("duration")
    duration_int = duration if isinstance(duration, int) and duration > 0 else 5
    node_id = str(arguments.get("nodeId") or "").strip()

    # 查询模式:核对已有 task_id,完成则写回节点,仍在途则继续后台轮询。
    if task_id:
        try:
            record = await instance.get_task_status(task_id)
        except ProviderError as exc:
            return {
                "tool": "canvas_ops",
                "ok": False,
                "errorCode": "TASK_QUERY_FAILED",
                "error": str(exc)[:300],
            }
        status = str(record.get("status") or "").lower()
        url = str(record.get("video_url") or "").strip()
        if url:
            data = _media_data(
                url=url,
                prompt=prompt,
                media_type="video",
                status="done",
                task_id=task_id,
                model=model,
            )
            result = await _write_media_to_canvas(
                user_id, arguments, media_type="video", data=data
            )
            if result.get("ok"):
                result["mediaUrl"] = url
                result["taskId"] = task_id
                result["completed"] = True
            return result
        if status in ("failed", "cancelled", "canceled"):
            err_text = f"Agnes 视频任务失败: {record.get('error') or status}"[:300]
            await _mark_media_failed(
                user_id,
                arguments,
                node_id=node_id,
                media_type="video",
                prompt=prompt,
                model=model,
                error_text=err_text,
                task_id=task_id,
            )
            return {
                "tool": "canvas_ops",
                "ok": False,
                "taskId": task_id,
                "errorCode": "TASK_FAILED",
                "error": err_text,
            }
        if node_id:
            ref = _project_ref(arguments)
            done = await _post_canvas_action(
                user_id,
                {
                    "action": "get",
                    **ref,
                    "limit": 1,
                },
            )
            project_id = str(done.get("activeProjectId") or "").strip()
            if project_id and done.get("ok"):
                _spawn_video_poller(user_id, project_id, node_id, task_id, prompt, model)
        return {
            "tool": "canvas_ops",
            "ok": True,
            "completed": False,
            "taskId": task_id,
            "status": status or "queued",
            "message": "视频仍在生成中,已经继续后台轮询,完成后会自动回填到画布节点",
        }

    if not prompt:
        return {
            "tool": "canvas_ops",
            "ok": False,
            "errorCode": "MISSING_PARAMS",
            "error": "generate_media 缺少 prompt",
        }

    # 先落一个「生成中」占位节点:视频提交/排队/出片的全过程用户在画布上都能实时看到。
    placeholder = await _write_media_to_canvas(
        user_id,
        arguments,
        media_type="video",
        data=_media_data(
            url="", prompt=prompt, media_type="video", status="generating", model=model
        ),
    )
    if not placeholder.get("ok"):
        return placeholder
    placeholder_project_id = str(placeholder.get("projectId") or "").strip()
    node_id = str(placeholder.get("nodeId") or node_id or "").strip()
    follow_args = _node_arguments(arguments, node_id, placeholder_project_id)

    submitted, err, busy = await _agnes_submit_with_retry(
        instance, prompt, model, duration=duration_int, size=size
    )
    if submitted is None:
        err_text = (
            f"Agnes 免费视频排队已满,稍后重试即可({err})"
            if busy
            else f"Agnes 视频提交失败: {err}"
        )[:300]
        await _mark_media_failed(
            user_id,
            follow_args,
            node_id=node_id,
            media_type="video",
            prompt=prompt,
            model=model,
            error_text=err_text,
        )
        return {
            "tool": "canvas_ops",
            "ok": False,
            "errorCode": "PROVIDER_BUSY" if busy else "PROVIDER_CALL_FAILED",
            "retryable": busy,
            "error": err_text,
            "nodeId": node_id,
            "projectId": placeholder_project_id,
        }
    task_ref = str(submitted.get("task_id") or "").strip()
    url = str(submitted.get("video_url") or "").strip()
    data = _media_data(
        url=url,
        prompt=prompt,
        media_type="video",
        status="done" if url else "generating",
        task_id=task_ref,
        model=model,
    )
    result = await _write_media_to_canvas(user_id, follow_args, media_type="video", data=data)
    if not result.get("ok"):
        return result
    result["taskId"] = task_ref
    result["nodeId"] = str(result.get("nodeId") or node_id).strip()
    project_id = str(result.get("projectId") or placeholder_project_id).strip()
    result["projectId"] = project_id
    if url:
        result["mediaUrl"] = url
        result["completed"] = True
    else:
        result["completed"] = False
        result["submitted"] = True
        _spawn_video_poller(user_id, project_id, node_id, task_ref, prompt, model)
        result["message"] = (
            "Agnes 免费档视频任务已提交,节点已显示生成中;"
            "后台会自动轮询并把成片写回该节点,也可稍后用同一 taskId 查询"
        )
    return result


async def _generate_image(
    user_id: str, arguments: dict[str, Any], prompt: str
) -> dict[str, Any]:
    from .mcp_server import _image_generate_once

    if not prompt:
        return {
            "tool": "canvas_ops",
            "ok": False,
            "errorCode": "MISSING_PARAMS",
            "error": "generate_media 缺少 prompt",
        }
    size = str(arguments.get("size") or "1024x1024")
    model = "agnes-image-2.5-flash"
    # 先落「生成中」占位节点:Agnes 生图通常要几十秒,画布上立即出现带进度的占位卡片。
    placeholder = await _write_media_to_canvas(
        user_id,
        arguments,
        media_type="image",
        data=_media_data(
            url="", prompt=prompt, media_type="image", status="generating", model=model
        ),
    )
    if not placeholder.get("ok"):
        return placeholder
    placeholder_project_id = str(placeholder.get("projectId") or "").strip()
    node_id = str(placeholder.get("nodeId") or arguments.get("nodeId") or "").strip()
    follow_args = _node_arguments(arguments, node_id, placeholder_project_id)

    generated = await _image_generate_once("agnes", prompt, size, None, {"model": model})
    if not generated.get("ok") or not generated.get("image_url"):
        err_text = str(
            generated.get("error") or generated.get("message") or "Agnes 生图失败"
        )[:300]
        await _mark_media_failed(
            user_id,
            follow_args,
            node_id=node_id,
            media_type="image",
            prompt=prompt,
            model=model,
            error_text=err_text,
        )
        return {
            "tool": "canvas_ops",
            "ok": False,
            "errorCode": str(generated.get("errorCode") or "IMAGE_GENERATION_FAILED"),
            "error": err_text,
            "nodeId": node_id,
            "projectId": placeholder_project_id,
        }
    url = str(generated.get("image_url") or "")
    data = _media_data(
        url=url,
        prompt=prompt,
        media_type="image",
        status="done",
        model=str(generated.get("model") or model),
    )
    result = await _write_media_to_canvas(user_id, follow_args, media_type="image", data=data)
    if not result.get("ok"):
        return result
    result["nodeId"] = str(result.get("nodeId") or node_id).strip()
    result["projectId"] = str(result.get("projectId") or placeholder_project_id).strip()
    result["mediaUrl"] = url
    result["completed"] = True
    return result


async def handle_canvas_ops(arguments: dict[str, Any]) -> dict[str, Any]:
    user_id = str(arguments.get("__user_id") or "").strip()
    if not user_id:
        return {
            "tool": "canvas_ops",
            "ok": False,
            "errorCode": "AUTH_REQUIRED",
            "error": "缺少用户身份,无法操作画布",
        }
    action = str(arguments.get("action") or "").strip()
    if not action:
        return {
            "tool": "canvas_ops",
            "ok": False,
            "errorCode": "MISSING_PARAMS",
            "error": "缺少 action;可用动作见工具说明",
        }

    if action == "generate_media":
        media_type = str(arguments.get("mediaType") or "image").strip().lower()
        prompt = str(arguments.get("prompt") or "").strip()
        task_id = str(arguments.get("taskId") or "").strip()
        if media_type not in ("image", "video"):
            return {
                "tool": "canvas_ops",
                "ok": False,
                "errorCode": "INVALID_PARAMS",
                "error": "mediaType 只支持 image 或 video",
            }
        if media_type == "video":
            return await _generate_video(user_id, arguments, prompt, task_id)
        return await _generate_image(user_id, arguments, prompt)

    payload: dict[str, Any] = {"action": action}
    for key in (
        "projectId",
        "projectTitle",
        "title",
        "query",
        "kind",
        "template",
        "operations",
        "limit",
        "offset",
        "compact",
        "nodeType",
        "setActive",
        "nodeId",
        "url",
        "filename",
        "name",
        "mimeType",
        "maxChars",
        "charOffset",
    ):
        value = arguments.get(key)
        if value is not None and value != "":
            payload[key] = value
    return await _post_canvas_action(user_id, payload)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
