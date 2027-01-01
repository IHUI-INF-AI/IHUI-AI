# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管智能体 · `agent_registry` 工具（P3-04）。

十二个注册表动作（含 batch 批量治理），全部走 API 内部 `/ops`，不直连数据库；
删除只创建审批，不代替用户确认。返回统一信封 `{ok, action, data|error, meta}`，永不抛裸异常。
"""

from __future__ import annotations

import json
import os
import re
import time
import uuid
from typing import Any

import httpx

from ...core.internal_ticket import (
    InternalServiceCredentialError,
    internal_service_headers,
)
from ...core.tool_argument_hygiene import is_blank_tool_value as _is_blank_tool_value
from .. import master_undo
from ..prompt_registry import DEFAULT_PROMPTS

TOOL_NAME = "agent_registry"

ACTION_VALUES = [
    "list",
    "inspect",
    "create",
    "update",
    "clone",
    "disable",
    "enable",
    "rollback",
    "precheck_delete",
    "delete",
    "restore",
    "batch",
]

INPUT_SCHEMA: dict[str, Any] = {
    "type": "object",
    "required": ["action"],
    "additionalProperties": False,
    "properties": {
        "action": {"type": "string", "enum": ACTION_VALUES, "description": '动作名:list/inspect/create/update/clone/disable/enable/rollback/precheck_delete/delete/restore/batch（总管本人常驻不能停用/删除；系统内置定义不能删除，想删内置先调 precheck_delete，不要直接调 delete）'},
        "id": {"type": "string", "format": "uuid", "description": "智能体定义 id（inspect/update/clone/disable/enable/rollback/precheck_delete/delete/restore 时指明目标）"},
        "name": {"type": "string", "pattern": "^[a-z0-9][a-z0-9_-]{0,31}$", "description": "智能体机器名（小写字母/数字/-/_，create 必填，其他动作可按名定位）"},
        "displayName": {"type": "string", "maxLength": 100, "description": "智能体中文展示名（create/update 用，≤100 字）"},
        "description": {"type": "string", "maxLength": 2000, "description": "智能体用途说明（create/update 用）"},
        "scope": {"type": "string", "description": "作用域:personal 个人、team 团队", "enum": ["personal", "team"]},
        "teamId": {"type": "string", "format": "uuid", "description": "所属团队 id（scope=team 时用）"},
        "role": {"type": "string", "maxLength": 32, "description": "角色/岗位名（可选，≤32 字）"},
        "systemPrompt": {"type": "string", "maxLength": 8000, "description": "系统提示词（create/update 用，≤8000 字）"},
        "model": {"type": "string", "maxLength": 100, "description": "指定模型名（可选）"},
        "temperature": {"type": "number", "minimum": 0, "maximum": 2, "description": "采样温度 0-2（可选）"},
        "maxTokens": {"type": "integer", "minimum": 1, "maximum": 200000, "description": "单次回复 token 上限（可选）"},
        "tools": {"type": "array", "items": {"type": "string"}, "maxItems": 32, "description": "允许使用的工具名数组（最多 32 个）"},
        "skills": {"type": "array", "items": {"type": "string"}, "maxItems": 16, "description": "绑定的技能名数组（最多 16 个）"},
        "permissions": {"type": "object", "description": "权限配置对象（可选）"},
        "memoryPolicy": {"type": "object", "description": "记忆策略配置对象（可选）"},
        "budget": {"type": "object", "description": "预算配置对象（可选）"},
        "concurrencyLimit": {"type": "integer", "minimum": 1, "maximum": 8, "description": "并发执行上限 1-8（可选）"},
        "isDispatchable": {"type": "boolean", "description": "是否允许被派单调度（可选）"},
        "metadata": {"type": "object", "description": "自定义元数据对象（可选）"},
        "ifVersion": {"type": "integer", "minimum": 1, "description": "乐观锁版本号（update 时带上，防止覆盖他人改动）"},
        "targetVersion": {"type": "integer", "minimum": 1, "description": "回滚目标版本号（rollback 必填）"},
        "precheckToken": {"type": "string", "maxLength": 128, "description": "删除预检令牌（delete 时带上，由 precheck_delete 返回）"},
        "reason": {"type": "string", "maxLength": 500, "description": "操作原因/审计备注（可选）"},
        "includeVersions": {"type": "boolean", "default": False},
        "query": {"type": "string", "maxLength": 80, "description": "list 时的搜索关键词（按名称/描述过滤）"},
        "status": {"type": "string", "description": "状态:active 启用、disabled 停用、deleted 已删除", "enum": ["active", "disabled", "deleted"]},
        "mine": {"type": "boolean", "default": False},
        "limit": {"type": "integer", "minimum": 1, "maximum": 100, "default": 20},
        "cursor": {"type": "string", "maxLength": 256, "description": "list 分页游标（上一页回执里的 nextCursor）"},
    },
}

# 2026-12-18 批量治理：一只一只调太慢，模型容易漏报/吞掉中间失败。
# batch 只收治理类子动作（不含 create/clone/list/inspect，禁止嵌套 batch）；
# 每项仍按单动作口径独立解析身份、独立回执，互不连坐。
_BATCH_ACTIONS = (
    "update",
    "disable",
    "enable",
    "rollback",
    "precheck_delete",
    "delete",
    "restore",
)
_BATCH_MAX_ITEMS = 20
_BATCH_ITEM_OMITTED_KEYS = frozenset(
    ("items", "action", "includeVersions", "query", "status", "mine", "limit", "cursor")
)
INPUT_SCHEMA["properties"]["items"] = {
    "type": "array",
    "maxItems": _BATCH_MAX_ITEMS,
    "description": (
        "batch 专用：一次要治理的条目列表，每项是一个动作对象（自带 action、用 displayName 或 id 指明目标、"
        f"以及要改的字段），最多 {_BATCH_MAX_ITEMS} 项；子动作只允许 {'/'.join(_BATCH_ACTIONS)}，"
        "不能嵌套 batch。删除项没带 precheckToken 时工具会先自动预检再生成审批。"
    ),
    "items": {
        "type": "object",
        "required": ["action"],
        "additionalProperties": False,
        "properties": {
            "action": {"type": "string", "enum": list(_BATCH_ACTIONS), "description": "子动作名"},
            **{
                key: value
                for key, value in INPUT_SCHEMA["properties"].items()
                if key not in _BATCH_ITEM_OMITTED_KEYS
            },
        },
    },
}

DESCRIPTION = (
    "管理智能体定义：list/inspect/create/update/clone/disable/enable/rollback/"
    "precheck_delete/delete/restore/batch。list 默认列出全部可见定义（个人、团队、系统内置），"
    "用户说能力词也能命中；只有用户原话明确说「只要我创建的」时才按回执里的 scope=personal 过滤回答，"
    "不要用 mine=true 把系统内置样例藏掉。回执带近 7 天与累计战绩 stats"
    "（runs7d/runsTotal/successRate/lastRunAt/lastRunStatus）。"
    "delete 只发起审批，不立即删除；没带预检令牌时工具会先自动预检，有阻断项直接说明，能删的仍只生成审批，不代替用户确认；"
    "批量治理（一次停用/启用/修改/删除多只）用 batch：items 每项一个动作、最多 20 项，逐项返回回执"
    "（done 已办 / pending_approval 待用户确认 / failed 失败）；batch 里 delete 没带 precheckToken 会先自动预检，"
    # 2026-12-28：把模型最爱踩的保护边界写进工具描述（实测默认免费模型仍直接调 disable/delete 试错）
    "但总管本人是常驻主智能体，不能停用也不能删除，用户要求停用总管本人时直接拒绝并说明，不要调用 disable/delete 试错；"
    "系统内置定义不能删除，用户要求删内置定义时先调 precheck_delete"
    "（会返回带「内置保护」阻断项的成功预检报告，不是找不到）再如实说明，不要直接调 delete 试错。"
    "能删的逐只生成审批，有阻断项或失败的逐项点名，不跳过确认。"
    "模型只给 id 或中文名、漏 ifVersion 时，工具会自动解析目标并补当前版本再提交，不必先手动查版本；"
    "rollback 漏 targetVersion 时默认回滚到当前版本的上一版；"
    "inspect 带 includeVersions=true 会返回历史版本列表（版本号、改动摘要、时间），可用于挑选回滚目标。"
    "同族分工：工作区里的智能体（对话式创建、可挂工具、按工作区隔离）走 workspace_agents；"
    "用户问「我名下/我创建的智能体」或「有哪些智能体」时，本工具 list 必须调用（与 workspace_agents.list、"
    "subagent_roles.list 并行），不能只用 workspace_agents.list 代替；"
    "用户要某只自建智能体的说明书/配置详情时也必须先用本工具 list+inspect 拿定义级完整配置"
    "（工具、模型、提示词等），不能只调 workspace_agents.list 拿列表字段写说明书；"
    "给已有智能体派活/试跑/看运行记录走 agent_ops；把多个智能体编成固定团队走 agent_teams；"
    "一次临时并行多角色写作/评审走 orchestrate_agents。本工具只管「定义」本身。"
)

_ALLOWED_ARGS = frozenset(INPUT_SCHEMA["properties"].keys())
_SINGLE_ACTION_ARGS = _ALLOWED_ARGS - {"items"}

# 2026-12-12 真实对话复现：模型会按完整 schema 回填所有字段，list 时也带上
# `id=00000000-...`、`name=""`、`displayName=""` 等占位值；注册表 ops 的严格校验
# 把空 name 判成 `参数 name 不合法`，于是「看看我有哪些智能体」三套来源全失败。
# 2026-12-14 归一：判据升到 core.tool_argument_hygiene.is_blank_tool_value，与本文件
# 之外的五套工具共用同一份实现（本文件不再保留第二份）。
# 这些动作模型经常只给中文名/机器名（「把打卡小助手停用」），API 却只认 id。
# 先在工具层用 inspect 把名字换成 id；delete 还得顺手补 ifVersion。
_NAME_LOOKUP_ACTIONS = frozenset(
    ("disable", "enable", "delete", "precheck_delete", "restore", "update", "rollback")
)
# 注册表这几个动作必须带 ifVersion；模型只给 id 时补查一次当前版本，
# 避免「有 id 却没版本号」被 API 直接判参数缺失。
_VERSION_REQUIRED_ACTIONS = frozenset(("disable", "enable", "update", "rollback"))
# 2026-12-28：默认模型把「总管本人」当普通 displayName 传给 API，得到 AGENT_NOT_FOUND
# 后不会转译成「总管常驻不可停用」。在工具层直接识别并返回保护语义，避免误导。
_PROTECTED_MASTER_ALIASES = frozenset(("总管本人", "总管"))
# 2026-12-28 实测：本地/新库里系统内置定义可能尚未落表，但「前端开发专家」这类
# 内置角色仍在 orchestrator 默认注册表里真实存在。删除/停用/预检按中文名找不到
# 数据库定义时，回落到内置角色清单给出「内置保护」而不是「找不到」。
_BUILTIN_PROTECTED_ACTIONS = frozenset(("disable", "delete", "precheck_delete"))


def _normalize_builtin_ref(value: str) -> str:
    return (
        re.sub(r"[\s_\-—–·.、，,/\\:：]+", "", str(value or "").strip().lower())
        .replace("developer", "dev")
    )


def _builtin_agent_label(ref: str) -> str | None:
    """按内置角色机器名/中文简称/完整描述匹配，命中返回给人看的中文名。"""
    raw = str(ref or "").strip()
    if not raw:
        return None
    short = re.split(r"[:：]", raw, maxsplit=1)[0].strip()
    targets = {_normalize_builtin_ref(raw), _normalize_builtin_ref(short)}
    targets.discard("")
    if not targets:
        return None
    for name, info in DEFAULT_PROMPTS.items():
        description = str(info.get("description") or "").strip()
        label = re.split(r"[:：]", description, maxsplit=1)[0].strip() or name
        aliases = {_normalize_builtin_ref(name), _normalize_builtin_ref(label)}
        if aliases & targets:
            return label
    return None


def _protected_precheck_data(target: str, message: str) -> dict[str, Any]:
    """系统内置智能体的 precheck_delete 成功报告：检查做完了，结论是受保护不能删。"""
    label = target or "该智能体"
    detail = message or f"「{label}」是系统内置智能体，受内置保护，不能删除"
    return {
        "action": "precheck_delete",
        "target": label,
        "canDelete": False,
        "protected": True,
        "builtin": True,
        "blocking": [{"domain": "builtin", "count": 1, "message": detail}],
        "warnings": [],
        "unverified": [],
        "precheckToken": None,
        "summary": detail,
    }


def build_action_payload(
    arguments: dict[str, Any],
    *,
    action: str,
    allowed_keys: frozenset[str],
    list_keys: frozenset[str] = frozenset(),
    coerce: Any = None,
) -> dict[str, Any]:
    """把模型回填的完整参数收敛成当前动作真正需要的一小份。

    list 是最容易被完整 schema 回填拖垮的动作：注册表/工作台/角色三套的 ops
    都要求 `name`、`id` 非空才有意义，但 list 根本不需要它们。这里按动作
    白名单裁字段，空值一律不发送，让 list 只带 query/limit/cursor 这类真参数。
    """
    payload: dict[str, Any] = {"action": action}
    for key, value in arguments.items():
        if key == "action" or key not in allowed_keys or _is_blank_tool_value(value):
            continue
        if coerce is not None:
            value = coerce(key, value)
            if value is _DROP:
                continue
        payload[key] = value
    if action == "list":
        payload = {key: value for key, value in payload.items() if key == "action" or key in list_keys}
    return payload

# list 摘要字段：description 必须留（总管的回答要能说清「这个智能体是干什么的」），
# 但只带前 200 字 —— 列表一次最多 100 条，全文会把上下文吃掉。
_LIST_SUMMARY_KEYS = ("displayName", "stats")
_LIST_DESCRIPTION_MAX = 200

_STATUS_LABELS = {"active": "能用", "disabled": "已停用", "deleted": "已删除"}


def _inspect_summary(definition: dict[str, Any], *, include_meta: bool = True) -> dict[str, Any]:
    """只把「人能读的配置」交给模型；id/name/version 收进 meta，答复里不许出现。

    create/update/clone 不再回 meta：模型实测会把「定义 id」抄进答复；而后续
    update/rollback 已支持用中文名解析（`_fill_identity`），不需要把 id 交给它。
    inspect 仍保留 meta，供前端「打开完整配置」按钮取 id。
    """
    summary = _list_summary(definition)
    model = definition.get("model")
    max_tokens = definition.get("maxTokens")
    data: dict[str, Any] = {
        "displayName": summary.get("displayName"),
        "description": summary.get("description") or "",
        "statusLabel": summary.get("statusLabel"),
        "sourceLabel": summary.get("sourceLabel"),
        "dispatchLabel": summary.get("dispatchLabel"),
        "modelLabel": "系统默认" if not model else str(model),
        "temperature": definition.get("temperature"),
        "maxTokensLabel": "不限" if max_tokens in (None, "") else max_tokens,
        "concurrencyLimit": definition.get("concurrencyLimit"),
        "tools": definition.get("tools") if isinstance(definition.get("tools"), list) else [],
        "systemPrompt": definition.get("systemPrompt") or "",
    }
    if include_meta:
        data["meta"] = {
            "id": definition.get("id"),
            "name": definition.get("name"),
            "version": definition.get("version"),
            "note": "只用于后续 update/rollback 调用，禁止写进给用户的答复",
        }
    return data


def _list_summary(item: dict[str, Any]) -> dict[str, Any]:
    out = {key: item.get(key) for key in _LIST_SUMMARY_KEYS if key in item}
    status = str(item.get("status") or "").strip().lower()
    scope = str(item.get("scope") or "").strip().lower()
    is_master = str(item.get("name") or "").strip().lower() == "master"
    raw_display = str(item.get("displayName") or "").strip()
    raw_description = str(item.get("description") or "").strip()
    display_name = raw_display
    capability = ""
    # 系统内置的 displayName 常是「前端开发专家:React/Next.js/...」，描述也是同一串；
    # 直接回给模型会变成「名字:能力 —— 名字」，重复且难读。这里按首个冒号拆成
    # 名字（displayName）+ 能力（description），与 Web 端 unifiedRowLabel 同一口径。
    match = re.match(r"^([^:：]{1,60})[:：]\s*(.+)$", raw_display)
    if match:
        display_name = match.group(1).strip()
        capability = match.group(2).strip()
    out["displayName"] = display_name
    # 2026-12-12 真实对话：模型拿到只有中文名的列表后，仍会自己拼一个英文短名去
    # inspect（frontend-expert），然后 AGENT_NOT_FOUND。给它一个可直接复制的句柄，
    # 查看时原样填进 name，不用猜。
    out["inspectName"] = display_name
    out["statusLabel"] = "不接派活" if is_master else _STATUS_LABELS.get(status, status if status else "能用")
    if item.get("isBuiltin") or scope == "system":
        out["sourceLabel"] = "系统内置"
    elif scope == "team":
        out["sourceLabel"] = "团队共享"
    else:
        out["sourceLabel"] = "我创建的"
    out["dispatchLabel"] = "可派活" if item.get("isDispatchable", True) and not is_master else "不接派活"
    # 总管本人不是“被停用”，只是不参与派活；回答层按 kindLabel 直说，不猜状态。
    out["kindLabel"] = "总管本人" if is_master else "下属智能体"
    if is_master:
        out["description"] = "负责统一调度和管理其他智能体，常驻，不接派活"
    else:
        description = capability or raw_description
        if description and description != raw_display:
            out["description"] = description[:_LIST_DESCRIPTION_MAX]
    return out

# 注册表的 name 是机器标识（^[a-z0-9][a-z0-9_-]{0,31}$），displayName 才是给人看的中文名。
# 2026-12-12 实测：用户说「帮我建一个打卡小助手」，模型把中文直接塞进 name、又漏了
# scope / systemPrompt，注册表回 VALIDATION_FAILED，总管只能转述「操作失败,请稍后重试」——
# 用户的原话是「新增」，功能等于没有。这里在工具层把这一步补全，不再把模型的小失误当用户错误。
_NAME_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{0,31}$")
_UUID_RE = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$", re.IGNORECASE)

# 模型给数字/布尔/数组传字符串是 function call 的高频形态（实测 2026-12-12：
# temperature="0.7"、maxTokens="4000"、isDispatchable="true"、tools="web_search" 四型
# 全被注册表的严格 schema 判成 VALIDATION_FAILED，总管只能回「操作失败,请稍后重试」）。
# 纠偏放在工具层：能无歧义还原的就还原，还原不了就丢掉这一项，让必填校验自己去给可整改的错。
_DROP = object()
_NUMBER_KEYS = frozenset(
    ("temperature", "maxTokens", "limit", "concurrencyLimit", "ifVersion", "targetVersion")
)
_BOOL_KEYS = frozenset(("isDispatchable", "mine", "includeVersions"))
_ARRAY_KEYS = frozenset(("tools", "skills"))
_OBJECT_KEYS = frozenset(("permissions", "memoryPolicy", "budget", "metadata"))
_TRUE_WORDS = frozenset(("true", "1", "yes", "on"))
_FALSE_WORDS = frozenset(("false", "0", "no", "off"))

# 2026-12-13 真实派活：总管给新建智能体填了 gpt-4o-mini，本区上游直接 403
# 「This model is not available in your region」，子智能体每次跑都是空正文。
# 用户没点名模型时，宁可留空走系统默认，也不要绑定一个本区不可用的模型。
_UNUSABLE_DEFAULT_MODELS = frozenset(("gpt-4o-mini",))

# create 用不到的字段（update/list 的版本号与游标）。模型实测会把 ifVersion 一并带上，
# 注册表严格的 positive() 直接判「参数 ifVersion 不合法」，整条创建被打回。
_CREATE_IGNORED_KEYS = frozenset(
    (
        "ifVersion",
        "targetVersion",
        "precheckToken",
        "runId",
        "definitionId",
        "runStatus",
        "afterSeq",
        "days",
        "sessionId",
        "offset",
        "cursor",
        "includeVersions",
        "query",
        "status",
        "mine",
        "limit",
    )
)


def _coerce_value(key: str, value: Any) -> Any:
    if key in _NUMBER_KEYS and isinstance(value, str):
        text = value.strip()
        if re.fullmatch(r"[+-]?\d+", text):
            return int(text)
        try:
            return float(text)
        except ValueError:
            return _DROP
    if key in _BOOL_KEYS and isinstance(value, str):
        text = value.strip().lower()
        if text in _TRUE_WORDS:
            return True
        if text in _FALSE_WORDS:
            return False
        return _DROP
    if key in _ARRAY_KEYS:
        if isinstance(value, str):
            return [value] if value.strip() else []
        if isinstance(value, list):
            return [item for item in value if isinstance(item, (str, int, float))]
    if key in _OBJECT_KEYS and isinstance(value, str):
        try:
            parsed = json.loads(value)
        except ValueError:
            return _DROP
        return parsed if isinstance(parsed, dict) else _DROP
    if key == "items":
        # 模型偶发把 items 写成 JSON 字符串；还原成列表，非列表/坏 JSON 当作没给。
        if isinstance(value, str):
            try:
                parsed = json.loads(value)
            except ValueError:
                return _DROP
            return parsed if isinstance(parsed, list) else _DROP
        return value if isinstance(value, list) else _DROP
    return value


def _slugify_agent_name(text: str) -> str:
    """英文/数字转 slug；纯中文等非 ASCII 名字退化成稳定可读的 agent-<8位>。"""
    ascii_part = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    if ascii_part:
        return (ascii_part[:32].rstrip("-") or "agent")
    return f"agent-{uuid.uuid4().hex[:8]}"


def _normalize_list(payload: dict[str, Any]) -> dict[str, Any]:
    """list 不把 `mine` 当硬过滤。

    2026-12-12 真实对话：用户问「现在有哪些智能体？」，模型自行传了
    `{action:list, mine:true}`，注册表只回 1 个个人定义，11 个系统内置
    （前端开发专家、架构师、总管本人等）全被藏掉，总管回答「只有 1 个」。
    系统内置是所有人共享的可用编制，不能因为模型猜了一个 mine 就消失；
    这里统一摘掉 mine，让回执带上全部可见定义，回答层再按 scope 区分归属。
    """
    if payload.get("action") != "list":
        return payload
    out = dict(payload)
    out.pop("mine", None)
    return out


def _normalize_inspect(payload: dict[str, Any]) -> dict[str, Any]:
    """inspect 只接受 id / name / displayName / includeVersions。

    2026-12-12 真实对话：列表不再回 UUID 后，模型把中文名塞进 id
    （`id=frontend-dev-expert`），API 的 uuid 校验先拦下，按名字解析的分支根本
    到不了。非 UUID 的 id 直接丢掉，保留 name/displayName 让 API 按中文名解析。
    """
    if payload.get("action") != "inspect":
        return payload
    out = {key: value for key, value in payload.items() if key in {"action", "id", "name", "displayName", "includeVersions"}}
    raw_id = out.get("id")
    if raw_id is not None and not _UUID_RE.match(str(raw_id).strip()):
        out.pop("id", None)
    return out


def _normalize_create(payload: dict[str, Any]) -> dict[str, Any]:
    """create 的必填四项（scope/name/displayName/systemPrompt）就地补齐。

    边界：除机器名外只补缺省；机器名不接受模型自拟值，统一由显示名生成。
    中文名挪进 displayName，name 重新生成 —— 这是唯一能让「说一句话就建好」成立的做法。
    """
    if payload.get("action") != "create":
        return payload
    out = {key: value for key, value in payload.items() if key not in _CREATE_IGNORED_KEYS}
    if str(out.get("model") or "").strip().lower() in _UNUSABLE_DEFAULT_MODELS:
        out.pop("model", None)
    display = str(out.get("displayName") or "").strip()
    raw_name = str(out.get("name") or "").strip()
    if raw_name and not _NAME_RE.match(raw_name) and not display:
        display = raw_name[:100]
    # 机器名不取模型自拟的英文名（2026-12-13 真实创建：模型把
    # `polite-rewrite-assistant` 填进参数，又在答复里写「定义名：…（版本 1）」）。
    # 机器名只是内部标识，统一由中文显示名生成；模型没拿到这个名字，就不会再抄给用户。
    name = _slugify_agent_name(display) if display else f"agent-{uuid.uuid4().hex[:8]}"
    if not display:
        display = name
    out["name"] = name[:32]
    out["displayName"] = display[:100]
    out.setdefault("scope", "personal")
    if not str(out.get("systemPrompt") or "").strip():
        desc = str(out.get("description") or "").strip()
        out["systemPrompt"] = f"你是{display}。" + (
            desc if desc else "按用户的要求完成分内工作：先给结论，再给必要的过程；不确定时先问一句。"
        )
    # 用户建智能体就是为了派活；建完落在「不可被派发」等于建了个摆设。
    out.setdefault("isDispatchable", True)
    # 个人智能体不需要 teamId；模型偶发会塞一个编造的 teamId（实测报
    # 「参数 teamId 不合法」把整条 create 打回）。scope 不是 team 时直接裁掉，
    # 属于 create 用不到的字段，不改变用户明确选择的 team 分支。
    if out.get("scope") != "team":
        out.pop("teamId", None)
    return out


def _api_base_url() -> str:
    override = os.environ.get("API_INTERNAL_BASE_URL", "").strip()
    if override:
        return override.rstrip("/")
    from ...core.config import settings

    return str(getattr(settings, "api_service_url", "http://localhost:8802")).rstrip("/")


def _legacy_secret() -> str:
    return (
        os.environ.get("AI_CALLBACK_SECRET", "").strip()
        or os.environ.get("INTERNAL_SERVICE_TOKEN", "").strip()
    )


class MasterToolError(Exception):
    def __init__(
        self,
        code: str,
        message: str,
        *,
        retryable: bool = False,
        details: dict[str, Any] | None = None,
        suggestion: str | None = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.retryable = retryable
        self.details = details or {}
        self.suggestion = suggestion


def _error_body(error: MasterToolError) -> dict[str, Any]:
    return {
        "code": error.code,
        "message": error.message,
        "retryable": error.retryable,
        "details": error.details,
        **({"suggestion": error.suggestion} if error.suggestion else {}),
    }


def _approval_details(result: dict[str, Any]) -> dict[str, Any]:
    return {
        "approvalId": result.get("approvalId") or result.get("id"),
        "impactHash": result.get("impactHash"),
        "expiresAt": result.get("expiresAt"),
    }


def _shape_outcome(action: str, result: Any) -> tuple[Any, MasterToolError | None]:
    """把注册表原始回执收敛成人类可读的形态；单动作与 batch 共用这一份口径。"""
    if action == "delete" and isinstance(result, dict):
        if str(result.get("status") or "") == "pending":
            return None, MasterToolError(
                "APPROVAL_REQUIRED",
                "已生成删除审批，请在主窗口「待你确认」处理；不要重复发起",
                details=_approval_details(result),
                suggestion="等待用户在「待你确认」处理；不要重复调用 delete",
            )
    if action == "list" and isinstance(result, dict):
        raw_items = result.get("items")
        if not isinstance(raw_items, list):
            raw_items = result.get("list")
        items = raw_items if isinstance(raw_items, list) else []
        summaries = [_list_summary(item) for item in items if isinstance(item, dict)]
        return (
            {
                "total": result.get("total", len(items)),
                "count": len(items),
                "dispatchableCount": sum(
                    1 for summary in summaries if summary.get("dispatchLabel") == "可派活"
                ),
                "masterCount": sum(1 for summary in summaries if summary.get("kindLabel") == "总管本人"),
                "items": summaries,
                "nextCursor": result.get("nextCursor"),
                "note": (
                    "这里是摘要清单；用户要某只智能体的详细配置、说明书或体检时，"
                    "必须再用 action=inspect（name 填该项 inspectName）取完整定义配置，"
                    "不能只凭 list 摘要生成产物或下结论。"
                ),
            },
            None,
        )
    if action == "inspect" and isinstance(result, dict):
        raw_definition = result.get("definition")
        definition = raw_definition if isinstance(raw_definition, dict) else result
        summary = _inspect_summary(definition)
        raw_versions = result.get("versions")
        if isinstance(raw_versions, list):
            summary["versions"] = [
                {
                    key: item.get(key)
                    for key in ("version", "changeKind", "changeSummary", "createdAt")
                    if key in item
                }
                for item in raw_versions
                if isinstance(item, dict)
            ]
            summary["versionsNote"] = "历史版本按新到旧排列；targetVersion 取要回滚到的版本号"
        return summary, None
    if action in {"create", "update", "clone"} and isinstance(result, dict):
        raw_definition = result.get("definition")
        definition = raw_definition if isinstance(raw_definition, dict) else result
        return _inspect_summary(definition, include_meta=False), None
    if action in {"enable", "disable"} and isinstance(result, dict):
        # 停用/启用只回人能读的状态；原始 definition 里还有 id/name 等内部字段。
        status = str(result.get("status") or "")
        return {"statusLabel": _STATUS_LABELS.get(status, status), "version": result.get("version")}, None
    return result, None


class AgentRegistryTool:
    name = TOOL_NAME
    description = DESCRIPTION
    input_schema = INPUT_SCHEMA

    def __init__(
        self,
        *,
        base_url: str | None = None,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._base_url = (base_url or _api_base_url()).rstrip("/")
        self._transport = transport

    def _build_payload(self, arguments: dict[str, Any]) -> dict[str, Any]:
        action = str(arguments.get("action") or "").strip()
        if action not in ACTION_VALUES:
            raise MasterToolError(
                "AGENT_ACTION_INVALID",
                f"未知 action: {action!r}",
                suggestion=f"可用 action: {', '.join(ACTION_VALUES)}",
            )
        if action == "batch":
            # 批量调用只认 items：模型按完整 schema 回填的顶层占位字段一律不带。
            return build_action_payload(
                arguments,
                action="batch",
                allowed_keys=frozenset(("items",)),
                coerce=_coerce_value,
            )
        payload = build_action_payload(
            arguments,
            action=action,
            allowed_keys=_SINGLE_ACTION_ARGS,
            list_keys=frozenset(("query", "limit", "cursor", "status")),
            coerce=_coerce_value,
        )
        payload = _normalize_inspect(payload)
        return payload

    @staticmethod
    def _apply_rollback_target(payload: dict[str, Any], raw: Any) -> dict[str, Any]:
        """模型只说「回滚上一版」没给目标版本时，按版本列表挑当前版本的上一版。"""
        if (
            payload.get("action") != "rollback"
            or payload.get("targetVersion") not in (None, "")
            or not isinstance(raw, dict)
        ):
            return payload
        raw_versions = raw.get("versions")
        if not isinstance(raw_versions, list) or not raw_versions:
            return payload
        definition = raw.get("definition")
        if not isinstance(definition, dict):
            definition = raw
        try:
            current = int(definition.get("version") or payload.get("ifVersion") or 0)
        except (TypeError, ValueError):
            current = 0
        versions: list[int] = []
        for item in raw_versions:
            value = item.get("version") if isinstance(item, dict) else item
            try:
                parsed = int(value)
            except (TypeError, ValueError):
                continue
            if parsed > 0:
                versions.append(parsed)
        if not versions:
            return payload
        older = [version for version in versions if current <= 0 or version < current]
        if not older:
            raise MasterToolError(
                "AGENT_ROLLBACK_NO_PREVIOUS",
                "该智能体没有更早的版本可回滚",
                details={"currentVersion": current, "versions": sorted(versions, reverse=True)},
            )
        return {**payload, "targetVersion": max(older)}

    async def _fill_identity(self, payload: dict[str, Any], *, user_id: str) -> dict[str, Any]:
        """把「停用打卡小助手」这类只有名字的请求补成 id 和当前版本。"""
        action = str(payload.get("action") or "")
        if action not in _NAME_LOOKUP_ACTIONS:
            return payload
        needs_rollback_target = action == "rollback" and payload.get("targetVersion") in (None, "")
        if payload.get("id"):
            needs_if_version = (
                action in _VERSION_REQUIRED_ACTIONS and not payload.get("ifVersion")
            )
            if not needs_if_version and not needs_rollback_target:
                return payload
            inspect_payload: dict[str, Any] = {"action": "inspect", "id": str(payload["id"])}
            if needs_rollback_target:
                inspect_payload["includeVersions"] = True
            try:
                raw = await self._post_ops(inspect_payload, user_id=user_id)
            except MasterToolError as error:
                if error.code == "AGENT_NOT_FOUND":
                    return payload
                raise
            definition = raw.get("definition") if isinstance(raw, dict) else None
            if not isinstance(definition, dict):
                definition = raw if isinstance(raw, dict) else {}
            out = dict(payload)
            version = definition.get("version")
            if needs_if_version and version is not None:
                out["ifVersion"] = version
            if needs_rollback_target:
                out = self._apply_rollback_target(out, raw)
            return out
        display_name = str(payload.get("displayName") or "").strip()
        name = str(payload.get("name") or "").strip()
        # update 的 name 可能是用户要改成的新机器名，不能拿来当查询条件。
        ref = display_name or ("" if action == "update" else name)
        if not ref:
            return payload
        if action in {"disable", "delete", "precheck_delete"} and ref in _PROTECTED_MASTER_ALIASES:
            verb = "停用" if action == "disable" else "删除"
            raise MasterToolError(
                "AGENT_PROTECTED",
                f"总管本人是常驻主智能体，不能{verb}",
                suggestion=f"直接告诉用户总管本人常驻、不能{verb}，不要改用其他方式绕过；不需要再试别的工具。",
            )
        inspect_payload = {"action": "inspect", "displayName": ref}
        if needs_rollback_target:
            inspect_payload["includeVersions"] = True
        try:
            raw = await self._post_ops(inspect_payload, user_id=user_id)
        except MasterToolError as error:
            if error.code == "AGENT_NOT_FOUND" and action in _BUILTIN_PROTECTED_ACTIONS:
                builtin_label = _builtin_agent_label(ref)
                if builtin_label:
                    verb = "停用" if action == "disable" else "删除"
                    raise MasterToolError(
                        "AGENT_PROTECTED",
                        f"「{builtin_label}」是系统内置智能体，受内置保护，不能{verb}",
                        suggestion=(
                            f"直接告诉用户这是系统内置智能体，受内置保护不能{verb}；"
                            "不要改用其他方式绕过。"
                        ),
                    ) from error
            raise
        definition = raw.get("definition") if isinstance(raw, dict) else None
        if not isinstance(definition, dict):
            definition = raw if isinstance(raw, dict) else {}
        resolved_id = str(definition.get("id") or "").strip()
        if not resolved_id:
            return payload
        payload["id"] = resolved_id
        payload.pop("displayName", None)
        if action != "update":
            payload.pop("name", None)
        # disable / enable / update / rollback / delete / precheck_delete 都带乐观锁；
        # 模型只给名字时按刚 inspect 到的当前版本补，避免「缺少字段 ifVersion」。
        if (
            (action in _VERSION_REQUIRED_ACTIONS or action in {"delete", "precheck_delete"})
            and not payload.get("ifVersion")
        ):
            version = definition.get("version")
            if version is not None:
                payload["ifVersion"] = version
        if needs_rollback_target:
            payload = self._apply_rollback_target(payload, raw)
        return payload

    async def _attach_delete_precheck(self, payload: dict[str, Any], *, user_id: str) -> dict[str, Any]:
        """删除前没有预检令牌时先自动预检：有阻断项直接说明，能删的只生成审批、不代替用户确认。"""
        if payload.get("action") != "delete" or payload.get("precheckToken") or not payload.get("id"):
            return payload
        precheck = await self._post_ops({"action": "precheck_delete", "id": payload["id"]}, user_id=user_id)
        blocking = precheck.get("blocking") if isinstance(precheck, dict) else None
        if isinstance(blocking, list) and blocking:
            raise MasterToolError(
                "AGENT_DELETE_BLOCKED",
                "删除预检有阻断项，没有发起审批",
                details={"blocking": blocking},
                suggestion="先处理阻断项（停掉在跑的运行/派单/定时任务/市场商品等）再删",
            )
        token = str(precheck.get("precheckToken") or "") if isinstance(precheck, dict) else ""
        if not token:
            raise MasterToolError("STORAGE_UNAVAILABLE", "删除预检未返回预检凭据")
        return {**payload, "precheckToken": token}

    async def _run_single(self, payload: dict[str, Any], *, user_id: str) -> Any:
        """执行一次单动作 ops 请求；假 UUID 查不到时回落名字解析重试一次。"""
        try:
            payload = await self._attach_delete_precheck(payload, user_id=user_id)
            return await self._post_ops(payload, user_id=user_id)
        except MasterToolError as error:
            # 2026-12-13 真实对话：模型给「会议纪要助手」停用/启用时，会同时塞一个
            # 自己编的 UUID；_fill_identity 看到 id 就跳过名字解析，API 报
            # AGENT_NOT_FOUND。只在「有可读名字」时丢掉 id 重解析一次，且仅限
            # 幂等的按 id 动作；create 等有副作用的动作绝不重放。
            retryable = (
                error.code == "AGENT_NOT_FOUND"
                and payload.get("action") in _NAME_LOOKUP_ACTIONS
                and (payload.get("displayName") or payload.get("name"))
            )
            if not retryable:
                raise
            retry_payload = {
                key: value
                for key, value in payload.items()
                if key not in {"id", "ifVersion"}
            }
            retry_payload = await self._fill_identity(retry_payload, user_id=user_id)
            if not retry_payload.get("id"):
                raise
            retry_payload = await self._attach_delete_precheck(retry_payload, user_id=user_id)
            return await self._post_ops(retry_payload, user_id=user_id)

    async def _run_batch(
        self, items: list[Any], *, user_id: str, session_id: str | None = None
    ) -> dict[str, Any]:
        """逐项执行批量治理，单项失败不影响后续，汇总成可逐条汇报的回执。"""
        outcomes = [
            await self._run_batch_item(index, raw_item, user_id=user_id, session_id=session_id)
            for index, raw_item in enumerate(items)
        ]
        return {
            "total": len(items),
            "succeeded": sum(1 for item in outcomes if item["status"] == "done"),
            "pendingApproval": sum(1 for item in outcomes if item["status"] == "pending_approval"),
            "failed": sum(1 for item in outcomes if item["status"] == "failed"),
            "items": outcomes,
        }

    async def _run_batch_item(
        self, index: int, raw_item: Any, *, user_id: str, session_id: str | None = None
    ) -> dict[str, Any]:
        if not isinstance(raw_item, dict):
            return {
                "index": index,
                "action": "",
                "target": "",
                "status": "failed",
                "ok": False,
                "error": _error_body(
                    MasterToolError(
                        "AGENT_BATCH_INPUT_INVALID",
                        f"第 {index + 1} 项必须是包含 action 的对象",
                    )
                ),
            }
        action = str(raw_item.get("action") or "").strip()
        target = str(raw_item.get("displayName") or raw_item.get("name") or "").strip()
        base: dict[str, Any] = {"index": index, "action": action, "target": target}

        def failed(error: MasterToolError) -> dict[str, Any]:
            return {**base, "status": "failed", "ok": False, "error": _error_body(error)}

        if action not in _BATCH_ACTIONS:
            return failed(
                MasterToolError(
                    "AGENT_ACTION_INVALID",
                    f"batch 不支持子动作 {action!r}，请逐只单独调用该动作",
                    suggestion=f"batch 子动作可用: {', '.join(_BATCH_ACTIONS)}",
                )
            )
        try:
            payload = build_action_payload(
                raw_item,
                action=action,
                allowed_keys=_SINGLE_ACTION_ARGS,
                coerce=_coerce_value,
            )
            payload = await self._fill_identity(payload, user_id=user_id)
            payload = await self._attach_delete_precheck(payload, user_id=user_id)
            result = await self._run_single(payload, user_id=user_id)
        except MasterToolError as error:
            return failed(error)
        except (httpx.HTTPError, InternalServiceCredentialError, ValueError) as error:
            return failed(
                MasterToolError(
                    "STORAGE_UNAVAILABLE",
                    f"注册表服务不可用: {error}",
                    retryable=True,
                )
            )
        shaped, shape_error = _shape_outcome(action, result)
        if shape_error is not None:
            if shape_error.code == "APPROVAL_REQUIRED":
                if action == "delete":
                    await master_undo.record_registry_change(
                        user_id=user_id, session_id=session_id, payload=payload, result=result
                    )
                return {
                    **base,
                    "status": "pending_approval",
                    "ok": False,
                    "approvalId": shape_error.details.get("approvalId"),
                    "impactHash": shape_error.details.get("impactHash"),
                    "expiresAt": shape_error.details.get("expiresAt"),
                    "error": _error_body(shape_error),
                }
            return failed(shape_error)
        if isinstance(shaped, dict) and shaped.get("displayName"):
            target = str(shaped["displayName"])
        await master_undo.record_registry_change(
            user_id=user_id, session_id=session_id, payload=payload, result=result
        )
        return {**base, "target": target, "status": "done", "ok": True, "result": shaped}

    async def handle(
        self,
        arguments: dict[str, Any],
        *,
        user_id: str,
        session_id: str | None = None,
    ) -> dict[str, Any]:
        request_id = f"req_{uuid.uuid4().hex[:12]}"
        started = time.monotonic()

        def envelope(data: Any = None, error: MasterToolError | None = None) -> dict[str, Any]:
            body: dict[str, Any] = {
                "action": str(arguments.get("action") or ""),
                "meta": {
                    "requestId": request_id,
                    "durationMs": round((time.monotonic() - started) * 1000, 2),
                },
            }
            if error is not None:
                body["ok"] = False
                body["error"] = _error_body(error)
            else:
                body["ok"] = True
                body["data"] = data
            return body

        try:
            payload = self._build_payload(arguments)
            if payload.get("action") == "batch":
                items = payload.get("items")
                if not isinstance(items, list) or not items:
                    raise MasterToolError(
                        "AGENT_BATCH_INPUT_INVALID",
                        "batch 需要非空的 items 数组",
                        suggestion="把要办的每一只写成一项，每项带 action 与 displayName（或 id）",
                    )
                if len(items) > _BATCH_MAX_ITEMS:
                    raise MasterToolError(
                        "AGENT_BATCH_INPUT_INVALID",
                        f"batch 一次最多 {_BATCH_MAX_ITEMS} 项，当前 {len(items)} 项",
                        suggestion="拆成多次 batch 调用",
                    )
                return envelope(
                    data=await self._run_batch(items, user_id=user_id, session_id=session_id)
                )
            payload = _normalize_create(_normalize_list(payload))
            payload = await self._fill_identity(payload, user_id=user_id)
            result = await self._run_single(payload, user_id=user_id)
        except MasterToolError as error:
            if (
                str(arguments.get("action") or "").strip() == "precheck_delete"
                and error.code == "AGENT_PROTECTED"
            ):
                target = str(
                    arguments.get("displayName")
                    or arguments.get("name")
                    or "该智能体"
                ).strip()
                return envelope(data=_protected_precheck_data(target, str(error.message or "")))
            return envelope(error=error)
        except (httpx.HTTPError, InternalServiceCredentialError, ValueError) as error:
            return envelope(
                error=MasterToolError(
                    "STORAGE_UNAVAILABLE",
                    f"注册表服务不可用: {error}",
                    retryable=True,
                )
            )

        data, shape_error = _shape_outcome(payload["action"], result)
        if shape_error is not None:
            if payload["action"] == "delete" and shape_error.code == "APPROVAL_REQUIRED":
                # 审批删除的真实执行在「待你确认」里发生；发起时先记台账，
                # 审批通过后用户说「撤回刚才删除」才能用 restore 恢复。
                await master_undo.record_registry_change(
                    user_id=user_id, session_id=session_id, payload=payload, result=result
                )
            return envelope(error=shape_error)
        await master_undo.record_registry_change(
            user_id=user_id, session_id=session_id, payload=payload, result=result
        )
        return envelope(data=data)

    async def discard_definition(
        self,
        *,
        user_id: str,
        definition_id: str,
        if_version: int | None = None,
    ) -> dict[str, Any]:
        """撤回新建/克隆/恢复：调用内部 ops 的 discard，只软删刚建/刚恢复的定义。

        不进模型可见 ACTION_VALUES：只有 master_undo 的逆操作能走到这里，
        并要求服务端再次校验权限、版本与运行中引用；失败如实回错误，不假绿。
        """
        payload: dict[str, Any] = {"action": "discard", "id": definition_id}
        if if_version is not None:
            payload["ifVersion"] = if_version
        try:
            result = await self._post_ops(payload, user_id=user_id)
        except MasterToolError as error:
            return {"ok": False, "error": _error_body(error)}
        except (httpx.HTTPError, InternalServiceCredentialError, ValueError) as error:
            return {
                "ok": False,
                "error": {
                    "code": "STORAGE_UNAVAILABLE",
                    "message": f"注册表服务不可用: {error}",
                    "retryable": True,
                },
            }
        return {"ok": True, "data": result}

    async def _post_ops(self, payload: dict[str, Any], *, user_id: str) -> Any:
        headers = internal_service_headers(
            user_id,
            "agent-registry",
            legacy_token=_legacy_secret(),
        )
        async with httpx.AsyncClient(timeout=15.0, transport=self._transport) as client:
            response = await client.post(
                f"{self._base_url}/api/internal/agent-registry/ops",
                headers=headers,
                json=payload,
            )
        try:
            body = response.json()
        except ValueError as error:
            raise MasterToolError(
                "STORAGE_UNAVAILABLE",
                f"注册表响应不是 JSON (HTTP {response.status_code})",
                retryable=response.status_code >= 500,
            ) from error

        if response.status_code >= 400 or body.get("code") != 0:
            code = str(body.get("errorCode") or "AGENT_API_ERROR")
            raise MasterToolError(
                code,
                str(body.get("message") or f"注册表请求失败 HTTP {response.status_code}"),
                retryable=response.status_code >= 500,
                details={"httpStatus": response.status_code},
            )
        data = body.get("data")
        if not isinstance(data, dict) or "result" not in data:
            raise MasterToolError("STORAGE_UNAVAILABLE", "注册表响应缺少 data.result")
        return data["result"]


agent_registry_tool = AgentRegistryTool()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
