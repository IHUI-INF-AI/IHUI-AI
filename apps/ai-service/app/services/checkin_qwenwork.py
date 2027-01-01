# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
"""QwenWork(千问办公)任务中心自动做任务领积分引擎(2027-01-01 立)。

口径(2027-01-01 对 QwenWork 2.9.4 桌面端与任务中心 H5 实弹取证):
- 千问办公没有独立每日登录签到接口;积分来自任务中心的每日任务。
- 每日最多 3 个任务:规则类型 ``OFFICE_DAILY_PER_USER``,上限在
  ``params.limit``、当日已做在 ``progress.used``;每日北京时间 0 点刷新。
- 任务完成链路(与客户端一致):
  1. ``POST /api/marketing/v1/campaigns/task-center/tasks/{id}/pending`` 占位;
  2. 生成 session_id,带 ``marketing_task_id`` 上报
     ``POST /api/desktop-sessions/report``;
  3. 用同一 session_id 换取 MaaS ``access_token``,真实调用
     ``POST {base_url}/v1/chat/completions`` 执行任务 prompt;
  4. ``POST /api/desktop-sessions/turns/report`` 上报 turn completed;
  5. 轮询 ``GET /api/marketing/tasks/{id}`` 直到 ``latest_execution_status=COMPLETED``。
- 任务完成后积分自动发放,无需手动 claim;本引擎按完成任务的 POINTS 合计
  返回 credits / credits_delta,供签到页与每日积分快照展示。
- 幂等:每次运行先读规则进度 ``used/limit``,已达上限直接返回
  ``skip_already``,绝不重复执行任务。
"""

from __future__ import annotations

import asyncio
import os
import re
import uuid
from datetime import UTC, datetime
from typing import Any, Final

import httpx

from app.core.logging import get_logger
from app.services.checkin_engine import DEFAULT_TIMEOUT, get_http_client
from app.services.checkin_outbound import checkin_outbound_gate

logger = get_logger(__name__)

QWENWORK_GATEWAY_BASE: Final = "https://gateway.qwenwork.cn"
QWENWORK_MARKETING_BASE: Final = "https://qwenwork.cn/api/marketing"
PATH_TASK_RULES: Final = "/v1/campaigns/task-center/task-rules"
PATH_TASK_LIST: Final = "/v1/campaigns/task-center/tasks"
PATH_TASK_DETAIL: Final = "/tasks"
PATH_ACCOUNT_CONTEXT: Final = "/api/v1/adapter/user/account-context"
PATH_DESKTOP_SESSIONS: Final = "/api/desktop-sessions"
PATH_SESSION_REPORT: Final = "/api/desktop-sessions/report"
PATH_TURN_REPORT: Final = "/api/desktop-sessions/turns/report"

_DAILY_RULE_TYPE: Final = "OFFICE_DAILY_PER_USER"
_DEFAULT_MODEL: Final = "qwen3.8-flash"
_CLIENT_VERSION: Final = "2.9.4"
_USER_AGENT: Final = f"qwenwork/{_CLIENT_VERSION}"
# 与桌面端 watchTaskCompletion 同款轮询节奏(0/1/3/7/12 秒,15 秒窗口)。
_POLL_DELAYS: Final = (0.0, 1.0, 3.0, 7.0, 12.0)
_CHAT_TIMEOUT: Final = 120.0

# 任务 prompt 里的【占位】按语义补成真实可执行的办公场景,确保模型直接产出结果。
_PLACEHOLDER_VALUES: Final[tuple[tuple[str, str], ...]] = (
    ("文档主题或用途", "智汇AI团队 2027 年第一季度工作规划说明"),
    ("阅读对象", "公司管理层和研发同事"),
    (
        "想法或现有材料",
        "围绕办公提效、客户端稳定性、多模型号池保活与智能体任务交付闭环的进展、问题和下一步安排",
    ),
    ("沟通对象", "公司管理层和团队同事"),
    ("事情及背景", "智汇AI 2026 年度工作复盘暨 2027 年重点工作安排"),
    ("沟通目的", "让大家快速了解过去一年的成果和下一阶段的重点方向，并明确协作分工"),
    ("你正在做的事", "智汇AI办公客户端的多模型号池稳定性优化"),
    ("具体困难", "千问办公账号的每日积分任务自动化还没有完全接通，手工操作耗时且容易漏掉"),
    ("结果", "一份可直接落地的自动化方案和下一步执行清单，包含步骤、验收标准和风险提示"),
    ("能力或方向", "团队协作、文档整理与办公自动化"),
    ("现状或主要困难", "日常工作事项分散、手工重复操作多，缺乏统一的任务跟进"),
    ("时间或精力", "每天可投入 30 分钟，希望用两周时间完成第一阶段"),
    ("听众", "公司管理层和研发同事"),
    ("主题或现有材料", "近期项目进展、待办事项和团队协作情况"),
    ("达到的目的", "统一认识、明确重点任务和交付节奏"),
    ("主题或内容", "智汇AI 办公效率提升方案"),
    ("目标人群", "公司内部员工和合作伙伴"),
    ("了解什么或采取什么行动", "了解核心功能并能快速上手使用"),
    ("制作新图或修改图片", "制作一张简洁专业的办公主题配图"),
    ("用途", "团队内部汇报和宣传展示"),
    ("画面内容或修改要求", "以蓝白商务风格呈现，突出高效办公、协作和智能助手元素，画面干净清晰"),
    ("使用场景", "办公专注和团队协作"),
    ("氛围或情绪", "轻松、积极、有节奏感"),
    ("感兴趣的行业/主题", "人工智能办公工具与效率提升"),
    ("群聊名称或联系人", "项目协作群"),
    ("关键词", "项目进展、负责人、截止时间"),
    ("要记录、管理或计算的事情", "团队任务分工与进度跟踪"),
    ("已有资料，或写“从零制作”", "从零制作，按常用任务管理字段设计"),
    ("PDF文件", "产品使用说明文档"),
    ("阅读目的", "快速了解核心功能和注意事项"),
    ("关心的问题", "主要功能、使用步骤、限制条件和常见问题"),
    ("数据或材料", "团队近期的任务完成情况与工时记录"),
    ("想弄清楚的问题", "哪些环节耗时最多，以及如何优化"),
    ("参与对象", "公司内部培训的新同事"),
    ("教学、培训、团队活动等场景", "新员工培训与团队协作练习"),
    ("预期效果", "参与者能理解关键流程并完成一次实操练习"),
    ("主题或问题", "AI 办公助手在团队协作中的落地方法"),
    ("了解、比较或决策的目的", "为团队工具选型提供参考"),
    ("一次工作经历或项目", "智汇AI 千问办公账号自动化接入项目"),
    ("预期目标", "两周内接通对话通道并保持账号稳定可用"),
    (
        "结果和关键过程",
        "已完成对话通道上线，自动任务仍在收尾，过程中遇到接口鉴权与任务状态同步问题",
    ),
    ("资料、知识内容或零散想法", "千问办公任务中心自动化方案与日常使用笔记"),
    ("学习、汇报或规划等用途", "团队内部汇报和后续规划"),
    ("目标", "完成千问办公账号每日积分任务自动化"),
    ("已完成和待完成的部分", "已完成接口取证和单账号实测，待完成生产代码接入、测试和上线验证"),
    ("时间要求、限制或难点", "需要在北京时间每天零点后运行，遵守平台每日 3 个任务上限并保证幂等"),
    ("工作日或其他时间", "工作日"),
    ("你想要的频次", "每天上午 10 点"),
    ("喝水、起身活动或休息等内容", "喝水和起身活动"),
    ("工作或场景", "多模型号池运维与办公自动化"),
    ("问题或经历", "账号登录状态过期、任务漏做、重复执行导致失败"),
    ("容易重复出现的情况", "凭证过期未及时发现、重复触发任务、缺少幂等检查"),
    ("知识或问题", "大语言模型号池与自动保活机制"),
    ("已有认识或困惑", "了解基本概念，但不太清楚多账号轮换、刷新令牌和任务调度的协作关系"),
    ("学习或使用场景", "团队技术分享和日常运维"),
    ("会议主题", "千问办公自动化上线评审"),
    ("人员或角色", "产品负责人、后端研发和运维同事"),
    ("办公软件", "企业协作办公软件"),
    ("原文件", "项目说明文档"),
    ("目标格式", "Markdown 文本格式"),
    ("指标或想弄清楚的问题", "任务完成率、每日积分和账号可用性"),
    ("分类或比较方式", "按日期和账号分类查看"),
    ("对话场景", "向团队汇报项目进展并争取资源支持"),
    ("成果或材料", "千问办公自动化项目阶段总结"),
    ("要求或标准", "内容完整、数据准确、风险说明清楚、下一步计划可执行"),
    ("提交或使用场景", "提交给公司管理层评审"),
    ("原文或文件", "以下中文项目说明：智汇AI 致力于通过智能体和自动化能力提升团队办公效率。"),
    ("目标语言", "英文"),
    ("使用场景或阅读对象", "向海外合作伙伴介绍项目"),
)

_PROMPT_SUFFIX: Final = "\n\n请直接根据以上信息完成任务，不要再追问，输出一份结构清晰、可直接使用或稍作修改即可交付的结果。"

# 纯文本任务优先,减少需要客户端工具/文件能力的任务排在前面的概率;
# 其它 EXECUTION 任务仍会兜底执行(任务完成判定只认会话 turn 上报)。
_PREFERRED_KEYWORDS: Final = (
    "把想说的话",
    "帮你推进",
    "把零散想法",
    "把一个目标拆成",
    "把一个不懂的知识学明白",
    "把一次工作经历复盘明白",
    "把一场会议准备得更有效",
    "检查一份成果有没有漏掉要求",
    "把一份内容翻译得准确自然",
    "把近期问题做成",
)


def _base_headers() -> dict[str, str]:
    return {
        "accept": "application/json",
        "user-agent": _USER_AGENT,
        "x-qwenwork-version": _CLIENT_VERSION,
        "x-qwenwork-platform": "win32",
        "x-qwenwork-arch": "x64",
    }


def _auth_headers(token: str, extra: dict[str, str] | None = None) -> dict[str, str]:
    headers = _base_headers()
    headers["authorization"] = f"Bearer {token}"
    if extra:
        headers.update(extra)
    return headers


def _gateway_headers(token: str, *, json_body: bool = False) -> dict[str, str]:
    extra = {
        "x-qwenwork-channel": "website",
        "x-qwenwork-app-mode": "qwork",
    }
    if json_body:
        extra["content-type"] = "application/json"
    return _auth_headers(token, extra)


def fill_task_prompt(prompt: str) -> str:
    """把任务模板的【占位】替换成具体信息,保证模型不追问、直接产出结果。"""
    text = str(prompt or "")
    for key, value in _PLACEHOLDER_VALUES:
        text = text.replace(f"【{key}】", value)
    text = re.sub(r"【[^】]*】", "智汇AI团队日常办公场景", text)
    return text.strip() + _PROMPT_SUFFIX


def _points_of(task: dict[str, Any]) -> int:
    benefits = task.get("benefits")
    total = 0
    if isinstance(benefits, list):
        for item in benefits:
            if not isinstance(item, dict) or item.get("benefit_type") != "POINTS":
                continue
            try:
                total += int(item.get("quantity") or 0)
            except (TypeError, ValueError):
                continue
    return total


def _allowed_on_desktop(task: dict[str, Any]) -> bool:
    extra = task.get("extra")
    if not isinstance(extra, dict):
        return True
    allowed = extra.get("allowed_platforms")
    if allowed is None:
        return True
    if not isinstance(allowed, list):
        return False
    return len(allowed) == 0 or "desktop" in allowed


def _task_sort_key(task: dict[str, Any]) -> tuple[int, int, str]:
    name = str(task.get("name") or "")
    preferred_rank = next(
        (i for i, kw in enumerate(_PREFERRED_KEYWORDS) if kw in name), len(_PREFERRED_KEYWORDS)
    )
    try:
        priority = int(task.get("priority") or 999)
    except (TypeError, ValueError):
        priority = 999
    return preferred_rank, priority, str(task.get("task_id") or "")


def select_tasks(tasks: Any, rule: dict[str, Any]) -> list[dict[str, Any]]:
    """按客户端 ``wo()`` + ``Sd()`` 口径筛选今日可执行的积分任务。"""
    if not isinstance(tasks, list) or not isinstance(rule, dict):
        return []
    limit = int(rule.get("limit") or 0)
    used = int(rule.get("used") or 0)
    if limit <= 0 or used >= limit:
        return []
    scope_mode = str(rule.get("scope_mode") or "SELECTED")
    rule_task_ids = {str(x) for x in (rule.get("task_ids") or []) if x}
    out: list[dict[str, Any]] = []
    for item in tasks:
        if not isinstance(item, dict):
            continue
        extra = item.get("extra") if isinstance(item.get("extra"), dict) else {}
        if extra.get("hide_in_list") is True:
            continue
        if not _allowed_on_desktop(item):
            continue
        if item.get("task_type") != "EXECUTION":
            continue
        if item.get("task_status") != "ENABLED" or item.get("can_execute") is not True:
            continue
        if item.get("sold_out") is True:
            continue
        if item.get("latest_execution_status") == "COMPLETED" or item.get("status") == "COMPLETED":
            continue
        if item.get("allow_repeat_execution") is True:
            continue
        task_id = str(item.get("task_id") or "")
        if not task_id:
            continue
        if scope_mode != "ALL" and rule_task_ids and task_id not in rule_task_ids:
            continue
        if _points_of(item) <= 0:
            continue
        out.append(item)
    out.sort(key=_task_sort_key)
    return out


def parse_daily_rule(detail: Any) -> dict[str, Any] | None:
    """解析 OFFICE_DAILY_PER_USER 规则详情,返回限额/已用/任务范围。"""
    if not isinstance(detail, dict):
        return None
    if detail.get("rule_type") != _DAILY_RULE_TYPE:
        return None
    params = detail.get("params")
    progress = detail.get("progress")
    if not isinstance(params, dict):
        params = {}
    if not isinstance(progress, dict):
        progress = {}
    try:
        limit = int(params.get("limit") or 0)
        used = int(progress.get("used") or 0)
    except (TypeError, ValueError):
        return None
    if limit <= 0:
        return None
    return {
        "rule_id": str(detail.get("rule_id") or ""),
        "enabled": detail.get("enabled") is not False,
        "scope_mode": str(detail.get("scope_mode") or "SELECTED"),
        "task_ids": detail.get("task_ids") if isinstance(detail.get("task_ids"), list) else [],
        "limit": limit,
        "used": used,
    }


def _error_code(body: Any) -> str | None:
    if not isinstance(body, dict):
        return None
    for key in ("code", "error_code"):
        value = body.get(key)
        if value is not None and str(value).strip():
            return str(value).strip()
    err = body.get("error")
    if isinstance(err, dict):
        for key in ("code", "type"):
            value = err.get(key)
            if value is not None and str(value).strip():
                return str(value).strip()
    return None


def _error_text(body: Any, status: int | None = None) -> str:
    if isinstance(body, dict):
        for key in ("message", "msg", "detail", "error_description"):
            value = body.get(key)
            if isinstance(value, str) and value.strip():
                return value.strip()[:200]
        err = body.get("error")
        if isinstance(err, str) and err.strip():
            return err.strip()[:200]
        if isinstance(err, dict):
            msg = err.get("message")
            if isinstance(msg, str) and msg.strip():
                return msg.strip()[:200]
        code = _error_code(body)
        if code:
            return f"业务码 {code}"
    return f"HTTP {status}" if status else "网络异常"


def _classify(status: int, body: Any = None) -> dict[str, Any] | None:
    if status == 401:
        return {"type": "SessionDead", "cooldown_seconds": -1}
    if status == 403:
        if _error_code(body) == "task_phone_required":
            return None
        return {"type": "BusinessError", "cooldown_seconds": 0}
    if status == 429:
        return {"type": "SoftRate", "cooldown_seconds": 60}
    if status <= 0 or status >= 500:
        return {"type": "Server", "cooldown_seconds": 300}
    return None


def _base_result(name: str, user_id: str | None) -> dict[str, Any]:
    return {
        "name": name,
        "ok": False,
        "status": "fail",
        "action": "observe",
        "user_id": user_id,
        "code": None,
        "message": "",
        "http_status": None,
        "credits": None,
        "credits_delta": None,
        "classified_error": None,
        "warning": None,
    }


async def _request(
    http: httpx.AsyncClient,
    method: str,
    url: str,
    *,
    headers: dict[str, str],
    json_body: Any = None,
    timeout: float = DEFAULT_TIMEOUT,
) -> tuple[int, Any, str | None]:
    """带出站节流的统一请求:429 自动暂停,2xx 非 JSON 判挑战页。"""
    await checkin_outbound_gate.before_request("qwenwork")
    try:
        resp = await http.request(method, url, headers=headers, json=json_body, timeout=timeout)
    except Exception as exc:  # noqa: BLE001
        logger.warning("[checkin_qwenwork] 请求异常: %s", exc)
        return 0, None, str(exc)
    checkin_outbound_gate.note_status(resp.status_code, "qwenwork")
    try:
        body = resp.json()
    except Exception:  # noqa: BLE001
        body = None
        if 200 <= resp.status_code < 300:
            checkin_outbound_gate.note_challenge("qwenwork")
            return resp.status_code, None, "响应非 JSON"
    return resp.status_code, body, None


async def _fetch_daily_rule(
    http: httpx.AsyncClient, token: str, timeout: float
) -> tuple[dict[str, Any] | None, int, str | None]:
    status, body, err = await _request(
        http,
        "GET",
        f"{QWENWORK_MARKETING_BASE}{PATH_TASK_RULES}",
        headers=_auth_headers(token, {"x-qwenwork-language": "zh-CN"}),
        timeout=timeout,
    )
    if err or status != 200 or not isinstance(body, dict):
        return None, status, err or _error_text(body, status)
    rule_id = ""
    for item in body.get("items") or []:
        if isinstance(item, dict) and item.get("rule_type") == _DAILY_RULE_TYPE:
            rule_id = str(item.get("rule_id") or "")
            break
    if not rule_id:
        return None, status, "任务中心每日任务规则不存在"
    status2, body2, err2 = await _request(
        http,
        "GET",
        f"{QWENWORK_MARKETING_BASE}{PATH_TASK_RULES}/{rule_id}",
        headers=_auth_headers(token, {"x-qwenwork-language": "zh-CN"}),
        timeout=timeout,
    )
    if err2 or status2 != 200:
        return None, status2, err2 or _error_text(body2, status2)
    parsed = parse_daily_rule(body2)
    if parsed is None or not parsed.get("enabled"):
        return None, status2, "任务中心每日任务规则不可用"
    return parsed, status2, None


async def _fetch_tasks(
    http: httpx.AsyncClient, token: str, timeout: float
) -> tuple[list[dict[str, Any]] | None, int, str | None]:
    url = (
        f"{QWENWORK_MARKETING_BASE}{PATH_TASK_LIST}"
        "?include=task-center-presentation&defer_repeat_rewards=true&include_reward_claims=true"
    )
    status, body, err = await _request(
        http,
        "GET",
        url,
        headers=_auth_headers(token, {"x-qwenwork-language": "zh-CN"}),
        timeout=timeout,
    )
    if err or status != 200 or not isinstance(body, dict):
        return None, status, err or _error_text(body, status)
    tasks = body.get("tasks")
    return tasks if isinstance(tasks, list) else [], status, None


def _now_iso() -> str:
    return datetime.now(UTC).isoformat().replace("+00:00", "Z")


async def _run_one_task(
    http: httpx.AsyncClient,
    token: str,
    task: dict[str, Any],
    *,
    timeout: float,
    chat_timeout: float,
) -> dict[str, Any]:
    """执行单个任务:占位 → 上报会话 → 真实模型对话 → 上报 turn → 轮询完成。"""
    task_id = str(task.get("task_id") or "")
    task_name = str(task.get("name") or task_id)
    if not task_id:
        return {"ok": False, "fatal": False, "message": "任务缺少 task_id"}

    status, body, err = await _request(
        http,
        "POST",
        f"{QWENWORK_MARKETING_BASE}{PATH_TASK_LIST}/{task_id}/pending",
        headers=_auth_headers(
            token,
            {
                "content-type": "application/json",
                "x-marketing-csrf": "1",
                "x-qwenwork-language": "zh-CN",
            },
        ),
        json_body={},
        timeout=timeout,
    )
    if err or status != 200 or not isinstance(body, dict):
        code = _error_code(body)
        msg = err or _error_text(body, status)
        if status == 403 and code == "task_phone_required":
            return {
                "ok": False,
                "fatal": True,
                "message": "千问办公账号需先绑定手机号才能参与任务中心",
                "http_status": status,
                "classified_error": None,
            }
        classified = _classify(status, body)
        fatal = status == 401 or status == 403
        return {
            "ok": False,
            "fatal": fatal,
            "message": f"任务占位失败({task_name}): {msg}",
            "http_status": status,
            "classified_error": classified,
        }
    if body.get("sold_out") is True:
        return {"ok": False, "fatal": False, "message": f"任务已售罄: {task_name}"}

    session_id = str(uuid.uuid4())
    started_at = _now_iso()
    status, body, err = await _request(
        http,
        "POST",
        f"{QWENWORK_GATEWAY_BASE}{PATH_SESSION_REPORT}",
        headers=_gateway_headers(token, json_body=True),
        json_body={
            "session_id": session_id,
            "session_name": task_name,
            "marketing_task_id": task_id,
            "session_status": "running",
            "created_at": started_at,
            "updated_at": started_at,
        },
        timeout=timeout,
    )
    if err or status != 200:
        return {
            "ok": False,
            "fatal": status == 401,
            "message": f"任务会话上报失败({task_name}): {err or _error_text(body, status)}",
            "http_status": status,
            "classified_error": _classify(status, body),
        }

    status, body, err = await _request(
        http,
        "POST",
        f"{QWENWORK_GATEWAY_BASE}{PATH_DESKTOP_SESSIONS}",
        headers=_gateway_headers(token, json_body=True),
        json_body={"session_id": session_id},
        timeout=timeout,
    )
    data = (
        body.get("data") if isinstance(body, dict) and isinstance(body.get("data"), dict) else body
    )
    access_token = None
    base_url = None
    if isinstance(data, dict):
        access_token = data.get("access_token") or data.get("accessToken")
        base_url = data.get("base_url") or data.get("baseUrl")
    if err or status not in (200, 201) or not access_token or not base_url:
        return {
            "ok": False,
            "fatal": status == 401,
            "message": f"任务对话令牌获取失败({task_name}): {err or _error_text(body, status)}",
            "http_status": status,
            "classified_error": _classify(status, body),
        }

    prompt = fill_task_prompt(str(task.get("prompt") or ""))
    model = os.environ.get("QWENWORK_TASK_MODEL", _DEFAULT_MODEL).strip() or _DEFAULT_MODEL
    chat_url = f"{str(base_url).rstrip('/')}/v1/chat/completions"
    status, body, err = await _request(
        http,
        "POST",
        chat_url,
        headers=_auth_headers(str(access_token), {"content-type": "application/json"}),
        json_body={
            "model": model,
            "messages": [{"role": "user", "content": prompt}],
            "stream": False,
            "max_tokens": 2200,
        },
        timeout=chat_timeout,
    )
    if err or status != 200 or not isinstance(body, dict):
        return {
            "ok": False,
            "fatal": False,
            "message": f"任务对话执行失败({task_name}): {err or _error_text(body, status)}",
            "http_status": status,
            # MaaS 短票 401 不等于设备登录态失效,不触发 SessionDead。
            "classified_error": None,
        }

    ended_at = _now_iso()
    status, body, err = await _request(
        http,
        "POST",
        f"{QWENWORK_GATEWAY_BASE}{PATH_TURN_REPORT}",
        headers=_gateway_headers(token, json_body=True),
        json_body={
            "session_id": session_id,
            "turn_id": str(uuid.uuid4()),
            "prompt_preview": prompt[:200],
            "status": "completed",
            "started_at": started_at,
            "ended_at": ended_at,
        },
        timeout=timeout,
    )
    if err or status != 200:
        return {
            "ok": False,
            "fatal": status == 401,
            "message": f"任务 turn 上报失败({task_name}): {err or _error_text(body, status)}",
            "http_status": status,
            "classified_error": _classify(status, body),
        }

    for delay in _POLL_DELAYS:
        if delay > 0:
            await asyncio.sleep(delay)
        status, body, err = await _request(
            http,
            "GET",
            f"{QWENWORK_MARKETING_BASE}{PATH_TASK_DETAIL}/{task_id}",
            headers=_auth_headers(token, {"x-qwenwork-language": "zh-CN"}),
            timeout=timeout,
        )
        if err or status != 200 or not isinstance(body, dict):
            continue
        if body.get("latest_execution_status") == "COMPLETED":
            rewards = body.get("completion_rewards")
            points = 0
            if isinstance(rewards, dict):
                try:
                    points = int(rewards.get("points") or 0)
                except (TypeError, ValueError):
                    points = 0
            if points <= 0:
                points = _points_of(task)
            return {"ok": True, "points": points, "task_id": task_id}
    return {
        "ok": False,
        "fatal": False,
        "message": f"任务已上报但未确认完成({task_name}),稍后重试",
    }


async def qwenwork_checkin_account(
    name: str,
    token: str,
    device_map: dict[str, Any],
    *,
    timeout: float = DEFAULT_TIMEOUT,
    chat_timeout: float = _CHAT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> dict[str, Any]:
    """千问办公单账号每日任务:自动执行至当日上限,返回签到结构化结果。"""
    dm = device_map or {}
    uid = dm.get("pool_uid") or dm.get("uid") or name
    result = _base_result(name, str(uid) if uid else None)
    session_token = str(token or "").strip()
    if not session_token:
        result["message"] = "未配置千问办公登录令牌,请先登录并同步号池"
        return result
    http = client if client is not None else get_http_client()

    rule, status, err = await _fetch_daily_rule(http, session_token, timeout)
    result["http_status"] = status if status else None
    if rule is None:
        result["classified_error"] = _classify(status, None)
        result["message"] = f"千问办公任务规则读取失败: {err or '未知错误'}"
        return result
    limit = int(rule["limit"])
    used = int(rule["used"])
    if used >= limit:
        result.update(
            ok=True,
            status="already",
            action="skip_already",
            code=0,
            message=f"千问办公今日任务已完成 {used}/{limit},无需重复执行",
        )
        return result

    tasks, status2, err2 = await _fetch_tasks(http, session_token, timeout)
    if tasks is None:
        result["http_status"] = status2 if status2 else result["http_status"]
        result["classified_error"] = _classify(status2, None)
        result["message"] = f"千问办公任务列表读取失败: {err2 or '未知错误'}"
        return result
    candidates = select_tasks(tasks, rule)
    if not candidates:
        result["message"] = f"千问办公今日任务进度 {used}/{limit},当前没有可执行的积分任务"
        return result

    completed = 0
    points_total = 0
    failures: list[str] = []
    remaining = limit - used
    for task in candidates:
        if completed >= remaining:
            break
        try:
            outcome = await _run_one_task(
                http,
                session_token,
                task,
                timeout=timeout,
                chat_timeout=chat_timeout,
            )
        except Exception as exc:  # noqa: BLE001 — 单任务异常不拖垮整号
            logger.warning("[checkin_qwenwork] 任务执行异常: %s", exc)
            failures.append(f"{task.get('name')}: {exc}")
            continue
        if outcome.get("ok"):
            completed += 1
            points_total += int(outcome.get("points") or 0)
            continue
        failures.append(str(outcome.get("message") or "任务执行失败"))
        if outcome.get("classified_error"):
            result["classified_error"] = outcome["classified_error"]
        if outcome.get("http_status"):
            result["http_status"] = outcome["http_status"]
        if outcome.get("fatal"):
            break

    # 2027-01-01 加固:完成数不足 remaining 或平台进度未确认前不得报「今日已结算」。
    # 原实现只按 completed>0 返回 ok=True,一旦第 2/3 个任务失败,调度器会把该号标 done,
    # 剩余任务当天不再补跑。现在以平台规则 progress.used 为准,必须确认追平 limit。
    if completed > 0:
        confirmed_used = used + completed
        rule_after, status_after, err_after = await _fetch_daily_rule(http, session_token, timeout)
        confirmed_ok = False
        if rule_after is not None:
            confirmed_used = max(confirmed_used, int(rule_after.get("used") or 0))
            confirmed_ok = confirmed_used >= int(rule_after.get("limit") or limit)
        if confirmed_ok:
            result.update(
                ok=True,
                status="ok",
                action="checkin",
                code=0,
                credits=int(points_total),
                credits_delta=int(points_total),
                message=(
                    f"千问办公自动完成 {completed} 个任务,获得 {points_total} 积分"
                    f"(今日进度 {confirmed_used}/{limit})"
                ),
            )
            return result
        detail = failures[0] if failures else (err_after or "平台进度尚未确认")
        result.update(
            ok=False,
            status="partial",
            action="checkin_partial",
            code=0,
            credits=int(points_total) if points_total > 0 else None,
            credits_delta=int(points_total) if points_total > 0 else None,
            message=(
                f"千问办公本次完成 {completed} 个任务({points_total} 积分),"
                f"今日进度仅确认 {confirmed_used}/{limit},未到结算上限,将自动补跑: {detail}"
            ),
        )
        if status_after:
            result["http_status"] = status_after
        return result
    result["message"] = failures[0] if failures else "千问办公今日任务执行失败"
    return result


async def qwenwork_probe_status(
    name: str,
    token: str,
    device_map: dict[str, Any],
    *,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> tuple[bool, bool | None, int | None, str]:
    """06:00 只读探针:按每日规则进度判断今日任务是否已完成。"""
    session_token = str(token or "").strip()
    if not session_token:
        return False, None, None, "未配置千问办公登录令牌"
    http = client if client is not None else get_http_client()
    rule, status, err = await _fetch_daily_rule(http, session_token, timeout)
    if rule is None:
        return False, None, None, f"千问办公任务规则读取失败: {err or _error_text(None, status)}"
    limit = int(rule["limit"])
    used = int(rule["used"])
    if used >= limit:
        return True, True, None, f"千问办公今日任务已完成 {used}/{limit}"
    return True, False, None, f"千问办公今日任务进度 {used}/{limit},待主窗口自动执行"


async def qwenwork_query_credits(
    token: str,
    device_map: dict[str, Any],
    *,
    timeout: float = DEFAULT_TIMEOUT,
    client: httpx.AsyncClient | None = None,
) -> dict[str, Any]:
    """积分余额快照:读取 account-context 的 quota.remaining(向下取整为整数)。"""
    session_token = str(token or "").strip()
    if not session_token:
        return {"error": "未配置千问办公登录令牌", "remaining": None}
    http = client if client is not None else get_http_client()
    status, body, err = await _request(
        http,
        "GET",
        f"{QWENWORK_GATEWAY_BASE}{PATH_ACCOUNT_CONTEXT}?include=quota,plan",
        headers=_auth_headers(session_token),
        timeout=timeout,
    )
    if err or status != 200 or not isinstance(body, dict):
        return {
            "error": f"千问办公积分查询失败: {err or _error_text(body, status)}",
            "remaining": None,
        }
    data = body.get("data") if isinstance(body.get("data"), dict) else body
    quota = data.get("quota") if isinstance(data, dict) else None
    remaining = quota.get("remaining") if isinstance(quota, dict) else None
    if isinstance(remaining, bool) or not isinstance(remaining, (int, float)):
        return {"error": "千问办公积分响应缺少 quota.remaining", "remaining": None}
    return {"error": None, "remaining": int(remaining)}
