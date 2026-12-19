# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# app/core/mcp_tool_approval.py
"""MCP 工具审批判定与审批缓存(2026-09-19 第三十一批,遵循统一工程规范)。

两个可移植内核:

1. **注解 × 模式审批判定**(requires_mcp_tool_approval_for_mode 逐行移植):

   - ``auto``:按 MCP 注解保守推断——destructiveHint=True 必批;
     read_onlyHint=True 免批;**注解缺省时按最坏情况处理**
     (未知 destructive || 未知 open_world → 需批),绝不因元数据缺失放行;
   - ``prompt``:恒需批;
   - ``writes``:仅 read_onlyHint=True 的工具免批;
   - ``approve``:策略已批准,恒免批(上层已批)。

2. **审批缓存键与作用域**(McpToolApprovalKey / 审批选项):

   - 键 = (server, tool_name, plugin_id, connector_id, link_id),
     任一维度不同即不同审批对象;
   - 三个用户选项文案与语义对应 统一规范 原文:Allow(本次)/
     Allow for this session(会话内)/ Allow and don't ask me again
     (持久,受 allow_persistent_approval 门控);
   - 缓存判定:持久 > 会话 > 无;会话缓存随实例生命周期(引擎内即线程)。

判定为"需要审批"后是否真的弹窗,由调用方叠加 approval_policy 与
strict_auto_review(本模块保持纯函数,与 统一规范 分层一致)。
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from enum import StrEnum
from typing import Any, Literal

from app.core.session_taint import SessionTaint, requires_egress_approval


class AppToolApproval(StrEnum):
    """工具审批模式(对齐 AppToolApproval)。"""

    AUTO = "auto"
    PROMPT = "prompt"
    WRITES = "writes"
    APPROVE = "approve"


@dataclass(frozen=True)
class ToolAnnotations:
    """MCP 工具注解(缺省 None = 未知,按保守语义处理)。

    五维对齐 统一规范 ``ToolAnnotations { read_only_hint, destructive_hint,
    idempotent_hint, open_world_hint, ... }``(外部程序 取证,见
    ``内部规格``)。第四维
    ``idempotent_hint`` 是 MCP 1.0 规范 hint,语义:重复调用(同参)不产生额外副作用。
    与其余三维一致,只作信息/提示,不单独作审批门槛(破坏性判定仍走
    ``destructive_hint`` + ``read_only_hint``;幂等工具若 destructive=True 仍需批)。
    """

    read_only_hint: bool | None = None
    destructive_hint: bool | None = None
    idempotent_hint: bool | None = None
    open_world_hint: bool | None = None

    @property
    def is_idempotent(self) -> bool:
        """显式 ``idempotent_hint is True`` 才算幂等(缺失/False 一律不假设)。"""
        return self.idempotent_hint is True

    @property
    def is_known(self) -> bool:
        """四维是否**全显式**(任一 None 即"未知注解",按保守语义处理)。"""
        return (
            self.read_only_hint is not None
            and self.destructive_hint is not None
            and self.idempotent_hint is not None
            and self.open_world_hint is not None
        )


# 审批选项文案(统一规范 常量原文)
MCP_TOOL_APPROVAL_QUESTION_ID_PREFIX = "mcp_tool_call_approval"
MCP_TOOL_APPROVAL_ACCEPT = "Allow"
MCP_TOOL_APPROVAL_ACCEPT_FOR_SESSION = "Allow for this session"
MCP_TOOL_APPROVAL_ACCEPT_AND_REMEMBER = "Allow and don't ask me again"
MCP_TOOL_APPROVAL_CANCEL = "Cancel"

# tool.approval 事件里"选项真实可用性"的载荷键(可选附加键,老客户端忽略)。
# 与 replay/expired 同纪律:只出现在事件帧上,不进 SSEEventContract 的必填清单。
MCP_TOOL_APPROVAL_PROMPT_OPTIONS_PAYLOAD_KEY = "prompt_options"


def requires_mcp_tool_approval(annotations: ToolAnnotations | None) -> bool:
    """auto 模式下的注解推断(逐行对应 requires_mcp_tool_approval)。"""
    if annotations is None:
        # 全未知:destructive 缺省按 True、open_world 缺省按 True → 需批
        return True
    if annotations.destructive_hint is True:
        return True
    read_only = annotations.read_only_hint is True
    if read_only:
        return False
    destructive_unknown_or_true = annotations.destructive_hint is not False
    open_world_unknown_or_true = annotations.open_world_hint is not False
    return destructive_unknown_or_true or open_world_unknown_or_true


def requires_mcp_tool_approval_for_mode(
    annotations: ToolAnnotations | None,
    approval_mode: AppToolApproval,
) -> bool:
    """模式 × 注解 → 是否需要审批(逐行对应 requires_mcp_tool_approval_for_mode)。"""
    if approval_mode is AppToolApproval.AUTO:
        return requires_mcp_tool_approval(annotations)
    if approval_mode is AppToolApproval.PROMPT:
        return True
    if approval_mode is AppToolApproval.WRITES:
        return not (annotations is not None and annotations.read_only_hint is True)
    # APPROVE:上层已批
    return False


@dataclass(frozen=True)
class McpToolApprovalKey:
    """审批缓存键(对齐 McpToolApprovalKey,任一维度不同即不同对象)。"""

    server: str
    tool_name: str
    plugin_id: str | None = None
    connector_id: str | None = None
    link_id: str | None = None


class ApprovalScope(StrEnum):
    ONCE = "once"
    SESSION = "session"
    PERSISTENT = "persistent"


@dataclass(frozen=True)
class McpToolApprovalPromptOptions:
    """审批弹窗选项可用性(对齐 McpToolApprovalPromptOptions)。"""

    allow_session_remember: bool = True
    allow_persistent_approval: bool = False

    @classmethod
    def build(
        cls,
        allow_session_remember: bool,
        allow_persistent_approval: bool,
        tool_call_elicitation_enabled: bool,
    ) -> McpToolApprovalPromptOptions:
        """持久选项受 elicitation 能力门控(统一规范 同款 && 语义)。"""
        return cls(
            allow_session_remember=allow_session_remember,
            allow_persistent_approval=tool_call_elicitation_enabled and allow_persistent_approval,
        )

    def to_event_payload(self) -> dict[str, bool]:
        """投影成 tool.approval 事件载荷(只含真实可用性,不含任何推断)。"""
        return {
            "allow_session_remember": self.allow_session_remember,
            "allow_persistent_approval": self.allow_persistent_approval,
        }


class McpToolApprovalCache:
    """会话内审批缓存:持久授予 > 会话授予 > 未授予。"""

    def __init__(self) -> None:
        self._session_grants: dict[McpToolApprovalKey, ApprovalScope] = {}
        self._persistent_grants: set[McpToolApprovalKey] = set()

    def lookup(self, key: McpToolApprovalKey) -> ApprovalScope:
        if key in self._persistent_grants:
            return ApprovalScope.PERSISTENT
        scope = self._session_grants.get(key)
        return scope if scope is not None else ApprovalScope.ONCE

    def remember(self, key: McpToolApprovalKey, scope: ApprovalScope) -> None:
        if scope is ApprovalScope.ONCE:
            self._session_grants.pop(key, None)
            self._persistent_grants.discard(key)
            return
        if scope is ApprovalScope.PERSISTENT:
            self._persistent_grants.add(key)
            self._session_grants.pop(key, None)
            return
        if key not in self._persistent_grants:
            self._session_grants[key] = ApprovalScope.SESSION

    def clear_session(self) -> None:
        """清会话级授予(持久授予跨会话保留)。"""
        self._session_grants.clear()

    def clear_all(self) -> None:
        self._session_grants.clear()
        self._persistent_grants.clear()


# ---------------------------------------------------------------------------
# 污点维度叠加(P0-2,2026-10-26,对齐 nanoMuse taint tracking)
# ---------------------------------------------------------------------------
def requires_approval_with_taint(
    base_requires: bool,
    taint: SessionTaint,
    url: str | None,
) -> bool:
    """把会话级污点维度叠加到既有工具审批判定(审批层统一入口)。

    判据:
    - 基础审批已要求(注解/模式/策略层)⇒ 直接 True,无需叠加;
    - 污点会话对任意非 allowlist 出网 URL ⇒ 即使 base 为 False 也抬升为
      需批(**auto 模式也不例外**,这是防 prompt injection 的实用防线);
    - 否则沿用 base。

    调用方(如 agent_loop_v2 工具批准判定处)在拿到 ``_requires_mcp_tool_approval``
    结果后,用本函数叠加污点闸门;``url`` 为该工具本次调用涉及的出网目标
    (无出网语义的工具传 ``None`` 即不参与污点叠加)。
    """
    if base_requires:
        return True
    return url is not None and requires_egress_approval(taint, url)


# ---------------------------------------------------------------------------
# 高消耗生图:报价按像素现算,宿主盖章,拒绝发生在上游之前
# ---------------------------------------------------------------------------
CreditDisposition = Literal["allow", "require-approval", "denied", "unjudged"]

HOST_BALANCE_KEY = "__credit_balance"
HOST_APPROVAL_KEY = "__credit_approval"
CREDIT_APPROVAL_ERROR = "CREDIT_APPROVAL_REQUIRED"

# 低于这档不打扰。1024² 的报价是 10,所以默认尺寸跨得过这档。
DEFAULT_FLOOR_CREDITS = 8
DEFAULT_RATIO_NUM = 1
DEFAULT_RATIO_DEN = 2
_PIXEL_UNIT = 1024 * 1024
_CREDITS_PER_UNIT = 10
_MAX_EDGE = 8192


def quote_image_credits(size: object) -> int | None:
    """把 `宽x高` 折成智汇值报价。形状不对、边长越界 ⇒ None(未测定,不当 0)。"""
    if not isinstance(size, str) or "x" not in size.lower():
        return None
    width_text, _, height_text = size.lower().partition("x")
    if not width_text.isdigit() or not height_text.isdigit():
        return None
    width = int(width_text)
    height = int(height_text)
    if width <= 0 or height <= 0 or width > _MAX_EDGE or height > _MAX_EDGE:
        return None
    units = (width * height * _CREDITS_PER_UNIT + _PIXEL_UNIT - 1) // _PIXEL_UNIT
    return max(1, units)


def apply_host_credit_facts(
    arguments: dict[str, Any] | None,
    *,
    balance: object,
    approval: object,
) -> dict[str, Any]:
    """宿主盖章。模型自己写的同名键在这里被盖掉。"""
    stamped = dict(arguments or {})
    stamped[HOST_BALANCE_KEY] = balance
    stamped[HOST_APPROVAL_KEY] = approval
    return stamped


def decide_credit_spend(
    *,
    quoted_credits: int | None,
    balance_credits: int | None,
    approval: str | None,
    floor_credits: int = DEFAULT_FLOOR_CREDITS,
    ratio_num: int = DEFAULT_RATIO_NUM,
    ratio_den: int = DEFAULT_RATIO_DEN,
) -> tuple[CreditDisposition, str]:
    """纯函数。返回 (档位, 原因码)。不读环境、不碰余额账。"""
    if (
        isinstance(floor_credits, bool)
        or isinstance(ratio_num, bool)
        or isinstance(ratio_den, bool)
        or not isinstance(floor_credits, int)
        or not isinstance(ratio_num, int)
        or not isinstance(ratio_den, int)
        or floor_credits < 0
        or ratio_num < 0
        or ratio_den <= 0
    ):
        return "unjudged", "threshold-invalid"
    if quoted_credits is None:
        return "unjudged", "quote-unmeasured"
    if (
        isinstance(quoted_credits, bool)
        or not isinstance(quoted_credits, int)
        or quoted_credits < 0
    ):
        return "unjudged", "quote-invalid"
    if balance_credits is None:
        return "unjudged", "balance-absent"
    if (
        isinstance(balance_credits, bool)
        or not isinstance(balance_credits, int)
        or balance_credits < 0
    ):
        return "unjudged", "balance-invalid"
    if quoted_credits < floor_credits:
        return "allow", "below-floor"
    line = max(floor_credits, (balance_credits * ratio_num) // ratio_den)
    if quoted_credits < line:
        return "allow", "below-line"
    if approval == "granted":
        return "allow", "granted"
    if approval == "denied":
        return "denied", "denied"
    if approval is None:
        return "require-approval", "needs-approval"
    return "unjudged", "approval-unrecognized"


def _host_credit_approval(arguments: dict[str, Any]) -> str | None:
    raw = arguments.get(HOST_APPROVAL_KEY)
    if raw == "granted":
        return "granted"
    if raw == "denied":
        return "denied"
    if raw is None:
        return None
    return "unrecognized"


def gate_image_spend(arguments: dict[str, Any]) -> dict[str, Any] | None:
    """生图入口用。返回 None = 可以往下走;否则是还没碰上游的拒绝体。

    `__credit_balance is None`(宿主没给余额)⇒ 不计量,维持旧路径。
    宿主给了余额却给错形状 ⇒ 未测定,拒绝,不把错形状当成「没这回事」。
    """
    if HOST_BALANCE_KEY not in arguments or arguments.get(HOST_BALANCE_KEY) is None:
        return None
    balance = arguments.get(HOST_BALANCE_KEY)
    approval = _host_credit_approval(arguments)
    if isinstance(balance, bool) or not isinstance(balance, int) or balance < 0:
        return _blocked_credit(None, None, "unjudged", "balance-invalid")
    size = arguments.get("size", "1024x1024")
    quoted = quote_image_credits(size)
    disposition, reason = decide_credit_spend(
        quoted_credits=quoted,
        balance_credits=balance,
        approval=None if approval == "unrecognized" else approval,
    )
    if approval == "unrecognized":
        disposition, reason = "unjudged", "approval-unrecognized"
    if disposition == "allow":
        return None
    block = _blocked_credit(quoted, balance, disposition, reason)
    # 2026-12-06:拒绝必须可检索 —— 这是一次"本可以花钱"的动作被闸住,
    # 只回一个 JSON 到对话里,服务端日志就看不见(运维无法回答"谁在刷额度")。
    logging.getLogger("app.mcp_tool_approval").warning(
        "image spend blocked: code=%s disposition=%s reason=%s quoted=%s balance=%s",
        CREDIT_APPROVAL_ERROR, disposition, reason, quoted, balance,
    )
    return block


def _blocked_credit(
    quoted: int | None,
    balance: int | None,
    disposition: CreditDisposition,
    reason: str,
) -> dict[str, Any]:
    return {
        "tool": "image_generation",
        "ok": False,
        "saved_path": None,
        "errorCode": CREDIT_APPROVAL_ERROR,
        "error": "这次生图消耗需要人批准后才会调用上游,当前没有放行",
        "creditSpend": {
            "disposition": disposition,
            "quotedCredits": quoted,
            "balanceCredits": balance,
            "reason": reason,
        },
    }
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
