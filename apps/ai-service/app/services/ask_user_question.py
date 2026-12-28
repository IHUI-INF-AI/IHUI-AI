# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""AskUserQuestion 闭环:进程内问题注册表(创建/答复/撤回/会话中断)。

模型调用 `ask_user_question` 工具后,执行侧在这里登记一个问题并阻塞等待;
用户答复经上行端点 `POST /llm/complete/stream/{session_id}/question-response`
回到同一问题。**一个 questionId 只认一次答复**:重复提交返回 duplicate,
原答案原样保留,不唤醒等待方第二次。

并发纪律:注册表只用 `threading.RLock` 保护同步段(测试与路由可能跨事件循环),
任何 await 都不持锁;唤醒靠 `asyncio.Event.set()`(Python 3.12 起 Event 不绑定
创建时的 loop,跨请求结算安全)。

下行帧形状与 `app/core/question_parser.Question.to_dict()` 同形
(questionId/prompt/options/allowCustom/allowMultiple),额外只加 sessionId/expiresAt。
"""

from __future__ import annotations

import asyncio
import json
import os
import threading
import uuid
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import Any

from ..core.background_tasks import spawn

DEFAULT_TIMEOUT_S = 300.0
#: 终态条目保留时长(秒):超过后登记新问题时顺手清理,防内存泄漏。
STALE_RETENTION_S = 600
MAX_OPTIONS = 8
#: 推荐理由上限:只收一句话,避免把整段方案说明塞进卡片。
MAX_RECOMMENDED_REASON = 200

# 定时继续(2026-11-14 立,遵循统一工程规范):
# `timeout_s` 显式传入时进入 timed 模式 —— 前台等待到期后**不把问题判死**,而是
# 返回 pending 让模型继续;登记表保留 pending 并给一段宽限期,迟到答复按
# answer_to_pending_question 注入后续迭代。缺省(None)保持既有阻塞 300s 语义。
MAX_TIMEOUT_S = 86_400.0
INDEFINITE_TIMEOUT_S = -1
#: -1(等到底)在登记表里的实用上限,避免一个条目永久驻留。
INDEFINITE_WAIT_S = 86_400.0
#: timed 到期后问题仍可答复的宽限时长。
CONTINUED_GRACE_S = DEFAULT_TIMEOUT_S

STATUS_PENDING = "pending"
STATUS_CONTINUED = "continued"
STATUS_ANSWERED = "answered"
STATUS_TIMEOUT = "timeout"
STATUS_WITHDRAWN = "withdrawn"
STATUS_INTERRUPTED = "interrupted"
STATUS_DUPLICATE = "duplicate"
STATUS_NOT_FOUND = "not_found"
STATUS_FORBIDDEN = "forbidden"
STATUS_INVALID = "invalid"


@dataclass
class AskUserQuestionItem:
    """一条待答/已答问题。`status` 只会向终态单向迁移。"""

    question_id: str
    session_id: str
    user_id: str | None
    prompt: str
    header: str
    options: list[dict[str, str]]
    allow_custom: bool
    allow_multiple: bool
    created_at: datetime
    expires_at: datetime
    #: 模型推荐项(必须是 options 里的 id);前端默认预选并显示「推荐」徽章,但不自动提交。
    recommended_option_id: str = ""
    #: 一句话推荐理由(≤MAX_RECOMMENDED_REASON);与 recommended_option_id 配套。
    recommended_reason: str = ""
    event: asyncio.Event = field(default_factory=asyncio.Event, repr=False)
    status: str = STATUS_PENDING
    selected_ids: list[str] = field(default_factory=list)
    custom_text: str = ""
    reason: str = ""
    #: timed 到期转入"可迟到答复"后为 True(条目仍是 pending,不判 timeout)。
    continued: bool = False
    #: 到期后由服务端**自动采纳推荐项**继续执行时为 True(2026-12-14 机主定案:
    #: 超过时限未确认不能把整轮卡死,按最优建议先走;用户事后仍可改选/叫停)。
    auto_selected: bool = False
    #: 转入 continued 的那次工具调用 id;迟到答复据此回填 callId。
    continued_call_id: str = ""
    #: 多题批(Claude-Code 风格 questions[])。非空时 prompt/options 只是第一题的镜像,
    #: 真源是这里;单题调用方读 prompt/options 的旧行为不变。
    questions: list[dict[str, Any]] = field(default_factory=list)
    #: 多题逐项答复,与 questions 同序:[{"id","selectedOptionIds","customText"}]
    answers: list[dict[str, Any]] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        """SSE 下行帧形状(与 question_parser.Question.to_dict() 同形 + 两个附加键)。

        header 只在非空时出现:旧客户端按未知键忽略,新客户端用于卡片小标题;
        空标题不吐键,避免把"未设置"写成空串漂到前端。
        """
        options: list[dict[str, str]] = []
        for opt in self.options:
            item = {"id": opt["id"], "label": opt["label"]}
            # description 是可选附加键(既有 id/label 键名不变,前端按未知键忽略)
            if opt.get("description"):
                item["description"] = opt["description"]
            options.append(item)
        payload: dict[str, Any] = {"questionId": self.question_id, "prompt": self.prompt}
        if self.header:
            payload["header"] = self.header
        payload.update({
            "options": options,
            "allowCustom": self.allow_custom,
            "allowMultiple": self.allow_multiple,
            "sessionId": self.session_id,
            "expiresAt": _iso(self.expires_at),
        })
        # 2026-12-13 立:模型推荐项与理由。旧客户端按未知键忽略;新客户端默认预选并显示徽章,
        # 但**不自动提交** —— 推荐只是降低决策成本,不替用户做决定。
        if self.recommended_option_id:
            payload["recommendedOptionId"] = self.recommended_option_id
        if self.recommended_reason:
            payload["recommendedReason"] = self.recommended_reason
        if self.questions:
            # 2026-11-18:多题批随帧下发,旧客户端按未知键忽略(只看到第一题)。
            payload["questions"] = [
                {
                    "id": q["id"],
                    "prompt": q["prompt"],
                    **({"header": q["header"]} if q.get("header") else {}),
                    "options": [dict(opt) for opt in q["options"]],
                    "allowMultiple": q["allowMultiple"],
                    **(
                        {"recommendedOptionId": q["recommendedOptionId"]}
                        if q.get("recommendedOptionId")
                        else {}
                    ),
                    **(
                        {"recommendedReason": q["recommendedReason"]}
                        if q.get("recommendedReason")
                        else {}
                    ),
                }
                for q in self.questions
            ]
        return payload

    def resolved_payload(
        self, status: str | None = None, *, continued: bool = False
    ) -> dict[str, Any]:
        """question-resolved 帧载荷(questionId/status 为必需键)。

        `continued=True` 是定时继续的附加键:前端词表只有四态,该场景按 timeout
        结算,靠这个键区分"用户跳过"与"只是挂起、迟到答复仍会送达"。
        """
        payload: dict[str, Any] = {
            "questionId": self.question_id,
            "status": status or self.status,
            "selectedOptionIds": list(self.selected_ids),
            "customText": self.custom_text,
        }
        if continued:
            payload["continued"] = True
        if self.auto_selected:
            # 2026-12-14:到期自动采纳推荐项 —— 界面据此显示「已自动采纳」而不是"用户已选"。
            payload["autoSelected"] = True
        if self.answers:
            payload["answers"] = [dict(a) for a in self.answers]
        return payload

    def timeout_seconds(self) -> int:
        """本问的答复时限(秒),用于超时回灌文案(不依赖调用方各自算一遍)。"""
        return int((self.expires_at - self.created_at).total_seconds())


_registry: dict[str, AskUserQuestionItem] = {}
_registry_lock = threading.RLock()


def _iso(moment: datetime) -> str:
    return moment.astimezone(UTC).isoformat().replace("+00:00", "Z")


def _now() -> datetime:
    return datetime.now(UTC)


def question_timeout_s() -> float:
    """读 env ASK_USER_QUESTION_TIMEOUT(秒),缺省/非法/非正数一律回落 300。"""
    raw = os.getenv("ASK_USER_QUESTION_TIMEOUT", "")
    try:
        value = float(raw)
    except (TypeError, ValueError):
        return DEFAULT_TIMEOUT_S
    return value if value > 0 else DEFAULT_TIMEOUT_S


def normalize_timeout_s(raw: object) -> tuple[float | None, bool, dict[str, Any] | None]:
    """把模型给的 `timeout_s` 归一为登记表可用的秒数。

    返回 (effective_s, timed, error):
    - (None, False, None) 未显式给值 —— 沿用 env 默认的阻塞语义;
    - (86400, False, None) `-1` —— 等到底(实用上限 24h,不返回 pending);
    - (n, True, None) 正整数 1..86400 —— timed 模式,前台到期返回 pending;
    - (None, False, error) 非法值。
    """
    if raw is None:
        return None, False, None
    if isinstance(raw, bool) or not isinstance(raw, (int, float)):
        return None, False, _error(
            "question_invalid_timeout",
            f"timeout_s 必须是整数秒({INDEFINITE_TIMEOUT_S} 表示等到底,或 1..{int(MAX_TIMEOUT_S)})",
        )
    if raw == INDEFINITE_TIMEOUT_S:
        return INDEFINITE_WAIT_S, False, None
    if raw < 1 or raw > MAX_TIMEOUT_S:
        return None, False, _error(
            "question_invalid_timeout",
            f"timeout_s 必须在 1..{int(MAX_TIMEOUT_S)} 之间,或用 {INDEFINITE_TIMEOUT_S} 表示等到底",
        )
    return float(raw), True, None


def _error(code: str, message: str) -> dict[str, Any]:
    """结构化参数错误(调用侧转成工具失败/400,不抛 500)。"""
    return {"ok": False, "error": message, "errorCode": code}


def _maybe_json_list(value: object) -> object:
    """把被字符串化的 JSON 数组还原成 list(函数调用通道常见)。

    2026-11-18 立:部分模型(agnes/gpt 系)在 function calling 里把 `questions`
    整串当一个字符串发过来,直接按 list 校验会把合法提问判成"格式非法"。
    """
    if isinstance(value, str):
        text = value.strip()
        if text.startswith("[") or text.startswith("{"):
            try:
                return json.loads(text)
            except (TypeError, ValueError):
                return value
    return value


def _normalize_options(options: object) -> tuple[list[dict[str, str]] | None, dict[str, Any] | None]:
    options = _maybe_json_list(options)
    if not isinstance(options, list) or not 1 <= len(options) <= MAX_OPTIONS:
        return None, _error(
            "question_invalid_options",
            f"options 必须是 1..{MAX_OPTIONS} 项的数组",
        )
    normalized: list[dict[str, str]] = []
    seen: set[str] = set()
    for raw in options:
        if not isinstance(raw, dict):
            return None, _error("question_invalid_option", "每个选项必须是对象")
        raw_id = raw.get("id")
        label = raw.get("label")
        if not isinstance(label, str) or not label.strip():
            return None, _error("question_invalid_option", "选项 label 必须是非空字符串")
        # 2026-11-18:Claude-Code 风格的提问只给 label/description,不给 id ——
        # 由服务端派生稳定短 id(按下标 1 起),调用方仍可用 label 作答。
        if raw_id is None or (isinstance(raw_id, str) and not raw_id.strip()):
            opt_id = f"o{len(normalized) + 1}"
        elif isinstance(raw_id, str):
            opt_id = raw_id.strip()
        else:
            return None, _error("question_invalid_option", "选项 id 必须是非空字符串")
        if opt_id in seen:
            return None, _error("question_invalid_option", f"选项 id 重复: {opt_id}")
        seen.add(opt_id)
        item = {"id": opt_id, "label": label}
        description = raw.get("description")
        if isinstance(description, str) and description.strip():
            item["description"] = description
        normalized.append(item)
    return normalized, None


MAX_QUESTIONS = 4


def _normalize_questions(
    questions: object,
) -> tuple[list[dict[str, Any]] | None, dict[str, Any] | None]:
    """多题批归一:[{id, prompt, header?, options, allowMultiple}]。

    与 Claude Code / Cursor 的 questions[] 形态对齐(2026-11-18 立):
    真实模型在带工具调用时普遍按这个形状发,只认单题 options 会把合法提问判死。
    """
    questions = _maybe_json_list(questions)
    if not isinstance(questions, list) or not 1 <= len(questions) <= MAX_QUESTIONS:
        return None, _error(
            "question_invalid_questions",
            f"questions 必须是 1..{MAX_QUESTIONS} 项的数组",
        )
    normalized: list[dict[str, Any]] = []
    for idx, raw in enumerate(questions, start=1):
        if not isinstance(raw, dict):
            return None, _error("question_invalid_questions", "每个 question 必须是对象")
        prompt = raw.get("question") or raw.get("prompt")
        if not isinstance(prompt, str) or not prompt.strip():
            return None, _error("question_invalid_questions", "每个 question 必须有非空正文")
        options, option_error = _normalize_options(raw.get("options"))
        if option_error is not None:
            return None, option_error
        header = raw.get("header")
        raw_recommended_id = raw.get("recommendedOptionId")
        recommended_id = (
            raw_recommended_id.strip() if isinstance(raw_recommended_id, str) else ""
        )
        raw_recommended_reason = raw.get("recommendedReason")
        recommended_reason = (
            raw_recommended_reason.strip()[:MAX_RECOMMENDED_REASON]
            if isinstance(raw_recommended_reason, str)
            else ""
        )
        option_ids = {opt["id"] for opt in (options or [])}
        if recommended_id and recommended_id not in option_ids:
            return None, _error(
                "question_invalid_recommendation",
                f"recommendedOptionId 不在 options 中: {recommended_id}",
            )
        if not recommended_id:
            recommended_reason = ""
        normalized.append({
            "id": f"s{idx}",
            "prompt": prompt.strip(),
            "header": header.strip() if isinstance(header, str) else "",
            "options": options or [],
            "allowMultiple": bool(raw.get("multiSelect", False)),
            "recommendedOptionId": recommended_id,
            "recommendedReason": recommended_reason,
        })
    return normalized, None


def _prune_stale(now: datetime) -> None:
    """清理超期条目:pending 先落 timeout 唤醒等待方,再按保留时长逐出。

    调用方必须已持有 `_registry_lock`(同步段,不 await)。
    """
    for qid, item in list(_registry.items()):
        if item.expires_at >= now:
            continue
        if item.status == STATUS_PENDING:
            item.status = STATUS_TIMEOUT
            item.reason = "timeout"
            item.event.set()
            _sync_browser_attention(item.user_id)
        if item.expires_at < now - timedelta(seconds=STALE_RETENTION_S):
            _registry.pop(qid, None)


def _pending_for_user(user_id: str | None) -> bool:
    """该用户此刻是否还有待答问题(跨会话,按 user_id)。"""
    target = user_id or None
    with _registry_lock:
        return any(
            item.user_id == target and item.status == STATUS_PENDING and not item.continued
            for item in _registry.values()
        )


def _sync_browser_attention(user_id: str | None) -> None:
    """把"是否在等人回答"投递给该用户打开的浏览器监看浮窗。

    只把任务扔进当前事件循环,不 await、不抛错:同步调用/测试没有 loop 时静默跳过。
    监看状态永远不能影响提问主流程 —— 任何异常都在这里吞掉。
    """
    if not user_id:
        return
    try:
        asyncio.get_running_loop()
    except RuntimeError:
        return
    try:
        from . import browser_hub as _browser_hub

        pending = _pending_for_user(user_id)
        spawn(
            _browser_hub.set_user_attention(
                user_id, "agent-question", bool(pending)
            ),
            name="agent-question-attention",
        )
    except Exception:
        return


def create_question(
    *,
    session_id: str,
    user_id: str | None,
    prompt: str,
    header: str | None = None,
    options: object = None,
    recommended_option_id: str = "",
    recommended_reason: str = "",
    allow_custom: bool = True,
    allow_multiple: bool = False,
    timeout_s: object = None,
    call_id: str = "",
    questions: object = None,
) -> AskUserQuestionItem | dict[str, Any]:
    """登记一个问题;参数非法时返回结构化错误 dict(不抛异常)。

    `timeout_s` 显式给出时覆盖 env 默认值,并记录 timed 模式(见 normalize_timeout_s);
    `call_id` 只在 timed 到期转入 continued 时用于迟到答复回填。

    `questions` 非空时按多题批登记(Claude-Code 风格),此时 prompt/options 只是第一题
    镜像,单题调用方行为不变。

    `recommended_option_id` / `recommended_reason` 是模型给的建议答案:必须是 options
    里的一项;前端只做默认预选和「推荐」徽章,不自动提交。
    """
    if not isinstance(session_id, str) or not session_id.strip():
        return _error("question_session_required", "session_id 必填")
    sub_questions: list[dict[str, Any]] = []
    if questions is not None:
        parsed_questions, questions_error = _normalize_questions(questions)
        if questions_error is not None or parsed_questions is None:
            return questions_error or _error("question_invalid_questions", "questions 非法")
        sub_questions = parsed_questions
        first = sub_questions[0]
        prompt = first["prompt"]
        options = first["options"]
        allow_multiple = first["allowMultiple"]
        if not header and first.get("header"):
            header = first["header"]
        if first.get("recommendedOptionId"):
            recommended_option_id = first["recommendedOptionId"]
            recommended_reason = first.get("recommendedReason", "")
    if not isinstance(prompt, str) or not prompt.strip():
        return _error("question_invalid_prompt", "question(prompt) 必须是非空字符串")
    recommended_option_id = (
        recommended_option_id.strip()
        if isinstance(recommended_option_id, str)
        else ""
    )
    recommended_reason = (
        recommended_reason.strip()[:MAX_RECOMMENDED_REASON]
        if isinstance(recommended_reason, str)
        else ""
    )
    normalized, option_error = _normalize_options(options)
    if option_error is not None:
        return option_error
    if recommended_option_id and recommended_option_id not in {
        opt["id"] for opt in (normalized or [])
    }:
        return _error(
            "question_invalid_recommendation",
            f"recommendedOptionId 不在 options 中: {recommended_option_id}",
        )
    if not recommended_option_id:
        # 没有推荐项时理由没有落点;静默丢弃,不让半截推荐漂到前端。
        recommended_reason = ""
    effective_timeout, _timed, timeout_error = normalize_timeout_s(timeout_s)
    if timeout_error is not None:
        return timeout_error

    now = _now()
    budget = effective_timeout if effective_timeout is not None else question_timeout_s()
    item = AskUserQuestionItem(
        question_id=f"q_{uuid.uuid4().hex[:12]}",
        session_id=session_id,
        user_id=user_id or None,
        prompt=prompt.strip(),
        header=header.strip() if isinstance(header, str) else "",
        options=normalized or [],
        allow_custom=bool(allow_custom),
        allow_multiple=bool(allow_multiple),
        created_at=now,
        expires_at=now + timedelta(seconds=budget),
        recommended_option_id=recommended_option_id,
        recommended_reason=recommended_reason,
        continued_call_id=call_id if isinstance(call_id, str) else "",
        questions=sub_questions,
    )
    with _registry_lock:
        _prune_stale(now)
        _registry[item.question_id] = item
    # 问题已登记:该用户打开的浏览器监看浮窗切"等待人工"
    _sync_browser_attention(item.user_id)
    return item


def _lookup(question_id: str) -> AskUserQuestionItem | None:
    return _registry.get(question_id)


def _owned_by(item: AskUserQuestionItem, session_id: str, user_id: str | None) -> bool:
    """归属判定:会话必须一致;创建时绑定的用户必须一致(None 只认 None)。"""
    if item.session_id != session_id:
        return False
    return item.user_id == (user_id or None)


def _selection(
    item: AskUserQuestionItem,
    selected_ids: object,
    custom_text: object,
    *,
    options: list[dict[str, str]] | None = None,
    allow_multiple: bool | None = None,
    allow_custom: bool | None = None,
) -> tuple[list[str], str, dict[str, Any] | None]:
    """校验并归一选择;非法时返回 (原样, 原样, 结构化错误)。

    多题批按子题的 options/开关逐题校验,故三个维度可显式覆盖。
    """
    pool = options if options is not None else item.options
    multi = item.allow_multiple if allow_multiple is None else allow_multiple
    custom_allowed = item.allow_custom if allow_custom is None else allow_custom
    raw_ids = selected_ids if isinstance(selected_ids, list) else []
    ids = [x for x in raw_ids if isinstance(x, str)]
    if len(ids) != len(raw_ids):
        return [], "", _error("question_invalid_selection", "selectedOptionIds 必须全是字符串")
    allowed = {opt["id"] for opt in pool}
    unknown = [x for x in ids if x not in allowed]
    if unknown:
        return [], "", _error("question_invalid_selection", f"未知选项: {unknown}")
    custom = custom_text.strip() if isinstance(custom_text, str) else ""
    if custom and not custom_allowed:
        custom = ""  # allowCustom=false:自由文本被忽略,不影响选项答案
    if not multi:
        # 单选:要么恰好选 1 项,要么 allowCustom=true 且给出自定义文本。
        # 2026-12-13 修复:此前要求 len(ids)==1,把"只填自定义"判成非法;
        # 前端推荐项默认预选后,用户取消选择再只填自定义是完全合法的路径。
        if len(ids) > 1:
            return [], "", _error(
                "question_invalid_selection", "单选最多只能选 1 项"
            )
        if not ids and not custom:
            return [], "", _error(
                "question_invalid_selection", "单选需选择 1 项或给出自定义文本"
            )
    elif not ids and not custom:
        return [], "", _error(
            "question_invalid_selection", "多选至少选 1 项或给出自定义文本"
        )
    return ids, custom, None


def _resolve_sub_answers(
    item: AskUserQuestionItem,
    answers: object,
) -> tuple[list[dict[str, Any]] | None, dict[str, Any] | None]:
    """多题批逐项校验;要求与 questions 同序且题题有答。"""
    if not isinstance(answers, list) or len(answers) != len(item.questions):
        return None, _error(
            "question_invalid_selection",
            f"多题批需要 {len(item.questions)} 项 answers,与 questions 同序",
        )
    out: list[dict[str, Any]] = []
    for sub, raw in zip(item.questions, answers, strict=True):
        if not isinstance(raw, dict):
            return None, _error("question_invalid_selection", "answers 每项必须是对象")
        ids, custom, err = _selection(
            item,
            raw.get("selectedOptionIds"),
            raw.get("customText", ""),
            options=sub["options"],
            allow_multiple=sub["allowMultiple"],
            allow_custom=item.allow_custom,
        )
        if err is not None:
            return None, err
        out.append({"id": sub["id"], "selectedOptionIds": ids, "customText": custom})
    return out, None


def resolve_question(
    question_id: str,
    *,
    session_id: str,
    user_id: str | None,
    selected_ids: object = None,
    custom_text: object = "",
    answers: object = None,
) -> tuple[str, AskUserQuestionItem | None]:
    """答复一个问题;返回 (status, item)。

    answered 只在首次答复发生;answered 之后再来一律 duplicate(**不覆盖原答案**)。
    多题批走 `answers`(逐题同序);单题仍走 selected_ids/custom_text。
    """
    item = _lookup(question_id)
    if item is None:
        return STATUS_NOT_FOUND, None
    if not _owned_by(item, session_id, user_id):
        return STATUS_FORBIDDEN, item

    with _registry_lock:
        if item.status == STATUS_ANSWERED:
            return STATUS_DUPLICATE, item
        if item.status != STATUS_PENDING:
            return item.status, item  # timeout / withdrawn / interrupted
        if item.expires_at <= _now():
            item.status = STATUS_TIMEOUT
            item.reason = "timeout"
            item.event.set()
            _sync_browser_attention(item.user_id)
            return STATUS_TIMEOUT, item
        if item.questions and answers is not None:
            parsed, answers_error = _resolve_sub_answers(item, answers)
            if answers_error is not None:
                return STATUS_INVALID, item
            assert parsed is not None
            item.answers = parsed
            item.selected_ids = parsed[0]["selectedOptionIds"]
            item.custom_text = parsed[0]["customText"]
            item.status = STATUS_ANSWERED
            item.event.set()
            _sync_browser_attention(item.user_id)
            return STATUS_ANSWERED, item
        ids, custom, selection_error = _selection(item, selected_ids, custom_text)
        if selection_error is not None:
            return STATUS_INVALID, item
        item.selected_ids = ids
        item.custom_text = custom
        item.status = STATUS_ANSWERED
        item.event.set()
        _sync_browser_attention(item.user_id)
        return STATUS_ANSWERED, item


def withdraw_question(
    question_id: str,
    *,
    session_id: str,
    user_id: str | None,
    reason: str = "withdrawn_by_user",
) -> tuple[str, AskUserQuestionItem | None]:
    """撤回一个问题(模型侧等待方会以 withdrawn 结束)。"""
    item = _lookup(question_id)
    if item is None:
        return STATUS_NOT_FOUND, None
    if not _owned_by(item, session_id, user_id):
        return STATUS_FORBIDDEN, item

    with _registry_lock:
        if item.status != STATUS_PENDING:
            return item.status, item
        if item.expires_at <= _now():
            item.status = STATUS_TIMEOUT
            item.reason = "timeout"
            item.event.set()
            _sync_browser_attention(item.user_id)
            return STATUS_TIMEOUT, item
        item.status = STATUS_WITHDRAWN
        item.reason = reason
        item.event.set()
        _sync_browser_attention(item.user_id)
        return STATUS_WITHDRAWN, item


def cancel_session_questions(
    session_id: str,
    *,
    reason: str = "session_interrupted",
) -> list[AskUserQuestionItem]:
    """会话中断/断开:该会话所有 pending 置 interrupted 并唤醒等待方。

    返回被中断的条目,供调用方尽力下发 question-resolved 帧。
    """
    affected: list[AskUserQuestionItem] = []
    with _registry_lock:
        for item in _registry.values():
            if item.session_id != session_id or item.status != STATUS_PENDING:
                continue
            item.status = STATUS_INTERRUPTED
            item.reason = reason
            item.event.set()
            affected.append(item)
    for user_id in {item.user_id for item in affected}:
        _sync_browser_attention(user_id)
    return affected


def pending_questions_for_session(session_id: str) -> list[AskUserQuestionItem]:
    """该会话仍待答的问题(重连重放用,按创建时间有序)。"""
    with _registry_lock:
        items = [
            item
            for item in _registry.values()
            if item.session_id == session_id and item.status == STATUS_PENDING
        ]
    return sorted(items, key=lambda x: x.created_at)


def pending_question_frames(session_id: str, user_id: str | None) -> list[dict[str, Any]]:
    """重连重放载荷:该会话 ∧ 该属主**仍待答**的问题帧(与 events.question 同形)。

    病灶与审批重放同型(D131/D1047):续传按游标只补锚点之后的事件,而提问帧几乎总
    在锚点之前 ⇒ 断线窗口里"已下发未应答"的内联卡丢失,用户重连后既看不到卡也答不了,
    服务端只能等超时。修法同样是显式查注册表,不靠事件缓冲回放。

    三道闸,与 `resolve_question` 的归属判定**同判据**(单一真相源,不另写一份):
    - 会话精确相等(`pending_questions_for_session` 已做);
    - 属主精确相等(None 只认 None,fail-closed);
    - 仍为 pending(已决条目不重放:二次弹窗/二次结算都是副作用)。
    `replay=True` 是给前端的幂等标记(按 questionId 识别,重连 N 次不新增卡片)。
    """
    if not session_id:
        return []
    frames: list[dict[str, Any]] = []
    for item in pending_questions_for_session(session_id):
        if not _owned_by(item, session_id, user_id):
            continue
        frames.append(
            {
                "type": "question",
                "question": item.to_dict(),
                "session_id": item.session_id,
                "replay": True,
            }
        )
    return frames


def mark_continued(
    item: AskUserQuestionItem,
    *,
    call_id: str = "",
    grace_s: float = CONTINUED_GRACE_S,
) -> str:
    """timed 前台等待到期:把条目转入 continued(仍是 pending,可迟到答复)。

    - 已被答复/撤回/中断时原样返回该终态(不覆盖先到的结局);
    - pending 时记 continued 标志并延长登记表有效期到 now+grace_s;
    - 返回 STATUS_CONTINUED 或实际终态。
    """
    with _registry_lock:
        if item.status != STATUS_PENDING:
            return item.status
        item.continued = True
        if isinstance(call_id, str) and call_id:
            item.continued_call_id = call_id
        extended = _now() + timedelta(seconds=max(float(grace_s), 1.0))
        if item.expires_at < extended:
            item.expires_at = extended
        _sync_browser_attention(item.user_id)
        return STATUS_CONTINUED


def auto_answer_recommended(item: AskUserQuestionItem) -> str:
    """到期自动采纳推荐项(2026-12-14 机主定案:超时不能把整轮卡死)。

    规矩:
      - 只在 pending 且未被用户抢先结算时执行(status 已终态则原样返回);
      - 单题:`recommended_option_id` 必须落在 options 里,否则不自动(返回 PENDING);
      - 多题批:每个子题都必须带合法推荐项,任一缺 ⇒ 整批不自动(宁可不猜,不提交半截答案);
      - 采纳结果与人工提交同形(answers / selected_ids),另置 auto_selected=True,
        供 resolved 帧与工具结果向模型/界面标明"这是自动采纳,不是用户本人确认"。
    """
    with _registry_lock:
        if item.status != STATUS_PENDING:
            return item.status
        if item.questions:
            picks: list[dict[str, Any]] = []
            for sub in item.questions:
                rec = str(sub.get("recommendedOptionId") or "").strip()
                allowed = {opt["id"] for opt in sub["options"]}
                if not rec or rec not in allowed:
                    return STATUS_PENDING
                picks.append({"id": sub["id"], "selectedOptionIds": [rec], "customText": ""})
            item.answers = picks
            item.selected_ids = list(picks[0]["selectedOptionIds"])
        else:
            rec = str(item.recommended_option_id or "").strip()
            allowed = {opt["id"] for opt in item.options}
            if not rec or rec not in allowed:
                return STATUS_PENDING
            item.selected_ids = [rec]
        item.auto_selected = True
        item.reason = "auto_recommended_timeout"
        item.status = STATUS_ANSWERED
        item.event.set()
        _sync_browser_attention(item.user_id)
        return STATUS_ANSWERED


def drain_continued_answers(session_id: str) -> list[AskUserQuestionItem]:
    """取走该会话已答复的 continued 条目(每条只交付一次)。

    供带交互宿主的执行面在下一轮 LLM 调用前注入 `answer_to_pending_question`
    用户消息 —— 对齐 外部实现 的迟到答复 steering 语义。
    """
    with _registry_lock:
        items = [
            item
            for item in _registry.values()
            if item.session_id == session_id
            and item.continued
            and item.status == STATUS_ANSWERED
        ]
        for item in items:
            _registry.pop(item.question_id, None)
    return sorted(items, key=lambda x: x.created_at)


def continued_answer_message(item: AskUserQuestionItem) -> str:
    """迟到答复的模型侧消息体(与 外部实现 answer_to_pending_question 同形,单问变体)。"""
    labels = [opt["label"] for opt in item.options if opt["id"] in item.selected_ids]
    return json.dumps(
        {
            "kind": "answer_to_pending_question",
            "tool": "ask_user_question",
            "callId": item.continued_call_id,
            "questionId": item.question_id,
            "question": item.prompt,
            "selectedOptionIds": list(item.selected_ids),
            "labels": labels,
            "customText": item.custom_text,
        },
        ensure_ascii=False,
    )


def pending_question_notice(item: AskUserQuestionItem, call_id: str) -> str:
    """timed 到期后回填给模型的 pending 说明(对齐 外部实现 的 pendingNotice)。"""
    return (
        "前台等待已到期,但这只是「挂起」而不是「用户跳过」:用户仍可继续作答。"
        "请继续可独立推进的工作,不要重复提问;用户答复会以 "
        f"answer_to_pending_question 用户消息送达(callId={call_id or item.continued_call_id or '-'},"
        f" questionId={item.question_id})。不要把挂起当作许可。"
    )


def tool_result_payload(
    item: AskUserQuestionItem, status: str, *, call_id: str = ""
) -> dict[str, Any]:
    """工具结果回灌给模型的唯一定义(两个执行面共用,避免各写一份漂移)。

    形状对齐既有主聊天流(2026-11-08 定稿):answered 给结构化答案;撤回/超时/
    中断各带 errorCode 与"下一步该怎么做"的 message;continued 是 pending 回执
    (ok=True 但 **不是** 答案,message 明确"不要把挂起当许可")。
    """
    if status == STATUS_CONTINUED:
        return {
            "ok": True,
            "pending": True,
            "status": STATUS_CONTINUED,
            "questionId": item.question_id,
            "callId": call_id or item.continued_call_id,
            "message": pending_question_notice(item, call_id),
        }
    if status == STATUS_ANSWERED:
        labels = [opt["label"] for opt in item.options if opt["id"] in item.selected_ids]
        payload: dict[str, Any] = {
            "ok": True,
            "status": STATUS_ANSWERED,
            "selectedOptionIds": list(item.selected_ids),
            "labels": labels,
            "customText": item.custom_text,
        }
        if item.auto_selected:
            # 2026-12-14:自动采纳必须让模型知道"这不是用户本人确认" —— 继续执行,
            # 但结论里要说清楚是按推荐走的,便于用户事后改选时对照。
            payload["autoSelected"] = True
            payload["message"] = (
                "用户未在时限内确认,已按推荐项自动继续;话术里请点明是按推荐项继续的,"
                "并说明若用户要改选,可直接提出"
            )
        if item.answers:
            # 多题批:逐题答案与题面顺序一致,模型据此组织下一步。
            payload["answers"] = [
                {
                    "id": a["id"],
                    "selectedOptionIds": list(a["selectedOptionIds"]),
                    "customText": a["customText"],
                }
                for a in item.answers
            ]
        return payload
    if status == STATUS_WITHDRAWN:
        return {
            "ok": False,
            "status": STATUS_WITHDRAWN,
            "errorCode": "question_withdrawn",
            "error": "问题已被撤回,未得到用户答复",
            "message": "不要重试同一问题;确有必要请另起一次提问",
        }
    if status == STATUS_INTERRUPTED:
        return {
            "ok": False,
            "status": STATUS_INTERRUPTED,
            "errorCode": "question_interrupted",
            "error": "会话中断,问题未得到用户答复",
        }
    return {
        "ok": False,
        "status": STATUS_TIMEOUT,
        "errorCode": "question_timeout",
        "error": f"用户未在 {item.timeout_seconds()}s 内答复",
        "message": "用户没有答复;不要自行假设答案,按未答继续",
    }


#: 结局 → (isError, error, errorType, 给用户看的解释)。两个执行面同源。
_TOOL_OUTCOMES: dict[str, tuple[bool, str | None, str | None, str]] = {
    STATUS_ANSWERED: (True, None, None, "用户已答复提问"),
    STATUS_CONTINUED: (True, None, None, "提问等待到期,转入挂起(用户仍可答复)"),
    STATUS_WITHDRAWN: (False, "question_withdrawn", "question_withdrawn", "提问已被撤回"),
    STATUS_INTERRUPTED: (False, "question_interrupted", "question_interrupted", "提问因会话中断结束"),
    STATUS_TIMEOUT: (False, "question_timeout", "question_timeout", "提问等待答复超时"),
}


def tool_result_outcome(status: str) -> tuple[bool, str | None, str | None, str]:
    """结局 → (ok, error, errorType, explanation);未知结局按 timeout 收口。"""
    return _TOOL_OUTCOMES.get(status, _TOOL_OUTCOMES[STATUS_TIMEOUT])


async def wait_for_answer(item: AskUserQuestionItem, timeout_s: float | None = None) -> str:
    """阻塞等待答复;返回 answered / timeout / withdrawn / interrupted。

    超时把条目落为 timeout 并 set event(幂等:已被别处结算时保持原状态)。
    """
    budget = timeout_s if timeout_s is not None else question_timeout_s()
    remaining = (item.expires_at - _now()).total_seconds()
    effective = min(budget, remaining) if remaining > 0 else 0.0
    try:
        await asyncio.wait_for(item.event.wait(), timeout=effective)
    except TimeoutError:
        with _registry_lock:
            if item.status == STATUS_PENDING:
                item.status = STATUS_TIMEOUT
                item.reason = "timeout"
                item.event.set()
        return item.status
    return item.status
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
