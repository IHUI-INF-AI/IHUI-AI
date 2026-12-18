# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""OS 级沙箱引擎 — 内核强制的资源/访问隔离(纯标准库 + ctypes)。

三大后端:
- ``win_job``      : Windows Job Object(内存/CPU 时间/进程数限额、kill-on-close)
                     + CreateRestrictedToken 受限令牌(DISABLE_MAX_PRIVILEGE,
                     可选 LUA_TOKEN 降级到链接令牌);进程以 CREATE_SUSPENDED 创建
                     → AssignProcessToJobObject → ResumeThread,自始受约束。
- ``linux_bwrap``  : Landlock ABI v4 ruleset 字节构造 + bwrap 参数构造
                     + setrlimit 回退链(landlock → bwrap → rlimit)。
- ``mac_seatbelt`` : Seatbelt .sb profile 文本生成器 + sandbox-exec 参数构造。

策略模型 ``SandboxPolicy``:readable/writable/denied 路径 ACL 矩阵(deny 优先、
write ⊆ read 不变式)、网络 allow/deny、环境变量白名单、超时、内存/CPU 上限。
统一入口 ``SandboxHandle(policy).run(cmd) -> ExecResult``。

**谁能决定策略**(2026-09-30 G-258 B 组收口):跨网络信任边界(HTTP 请求体)一律只许
走档位登记表 ``SANDBOX_POLICY_TIERS`` + ``resolve_policy_tier(tier)`` +
``build_tier_policy(tier, roots, constraints)``,
请求方最多在档位内**收窄**。理由:本模型里 ``readable_paths=[]`` 与 ``restrict_token=False``
两个值的语义就是"关掉这条限制",把它们交给请求方等于把沙箱强度交给调用方的自觉。
模块内部直构 SandboxPolicy(engine/工具层)不受此限 —— 那些调用方与服务端同侧。

诚实声明:Windows 的**写**面由内核 DACL 强制 —— 档位策略 ``per_path_acl``
开启时,``WinJobBackend`` 为每个 writable 根派生确定性 capability SID
(``S-1-4-x-y``),用 Win32 ACL API(``SetEntriesInAclW`` / ``SetNamedSecurityInfoW``)
递归授予 ``FILE_ALL_ACCESS``,并把该 SID 放进 ``CreateRestrictedToken`` 的
restricting list(``WRITE_RESTRICTED``);denied 路径若落在可写根内,对同一
capability SID 加 deny ACE(挡该受限令牌的写,宿主进程仍可清理)。**读**面仍以
应用层 ``can_read`` 为第一道护栏(Windows 没有 READ_RESTRICTED 档,受限令牌的
读检查仍走正常用户 SID),不冒充"读也已被内核按路径切断";资源限额与令牌
限制为 OS-enforced。Linux/macOS 后端在本仓库以纯函数构造正确性测试覆盖
(Windows 开发机无法真跑)。
"""

from __future__ import annotations

import ctypes
import os
import shlex
import struct
import subprocess
import sys
import tempfile
import time
from collections.abc import Callable, Mapping, Sequence
from contextlib import suppress
from dataclasses import dataclass, field, replace
from typing import Any, cast

from app.core.sandbox_metrics import (
    BACKEND_NONE,
    CATEGORY_FILE,
    CATEGORY_POLICY,
    CATEGORY_PROCESS,
    DECISION_ALLOW,
    DECISION_BLOCK,
    RULE_POLICY_TIER_CEILING_EXCEEDED,
    RULE_POLICY_TIER_FIELD_DENIED,
    RULE_POLICY_TIER_RESOLVED,
    RULE_POLICY_TIER_ROOTS_EMPTY,
    RULE_POLICY_TIER_UNKNOWN,
    RULE_PROCESS_ARGV_EMPTY,
    RULE_PROCESS_PATH_VIOLATION_BLOCK,
    classify_acl,
    record_block,
    record_decision,
)
from app.core.worker_exec_context import scrub_worker_env, worker_env_overrides

__all__ = [
    "DEFAULT_POLICY_TIER",
    "POLICY_TIER_READ_ONLY",
    "POLICY_TIER_WORKSPACE_WRITE",
    "SANDBOX_POLICY_TIERS",
    "ExecResult",
    "PolicyError",
    "PolicyTier",
    "SandboxError",
    "SandboxHandle",
    "SandboxPolicy",
    "TIER_TUNABLE_FIELDS",
    "WinApiError",
    "build_bwrap_argv",
    "build_child_env",
    "build_tier_policy",
    "create_restricted_token",
    "current_process_privilege_count",
    "get_default_backend",
    "landlock_path_beneath_bytes",
    "landlock_rules_bytes",
    "landlock_ruleset_attr_bytes",
    "resolve_policy_tier",
    "rlimit_spec",
    "seatbelt_argv",
    "seatbelt_profile",
    "token_privilege_count",
    "validate_command_paths",
]

# ============================================================
# 异常层次
# ============================================================


class SandboxError(Exception):
    """OS 沙箱基类异常。"""


class PolicyError(SandboxError):
    """策略非法/冲突(限额非正、write ⊄ read、deny 与 write 重叠等)。"""


class WinApiError(SandboxError):
    """Win32 API(ctypes)调用失败,携带 GetLastError 原始码。"""

    def __init__(self, message: str, winerror: int | None = None) -> None:
        super().__init__(message if winerror is None else f"{message} (WinError={winerror})")
        self.winerror = winerror


class CapabilityMissingError(SandboxError):
    """当前平台缺少所需隔离能力(非 Windows 上调 Job Object 等)。"""


# ============================================================
# 策略模型:SandboxPolicy(readable/writable/denied ACL 矩阵)
# ============================================================


def _normalize_path(raw: str) -> str:
    """路径归一化:反斜杠→正斜杠、解析 . 与 ..、盘符小写、去尾斜杠。"""
    text = str(raw).strip().replace("\\", "/")
    if not text:
        return ""
    has_drive = len(text) >= 2 and text[1] == ":" and text[0].isalpha()
    is_abs = text.startswith("/") or has_drive
    parts: list[str] = []
    for seg in text.split("/"):
        if seg in ("", "."):
            continue
        if seg == "..":
            if parts and parts[-1] != "..":
                parts.pop()
            elif not is_abs:
                parts.append("..")
        else:
            parts.append(seg)
    body = "/".join(parts)
    if has_drive:
        return f"{text[0].lower()}:{'/' + body if body else ''}"
    if is_abs:
        return "/" + body
    return body if body else "."


def _is_abs_path(raw: str) -> bool:
    """绝对路径判断(POSIX / 开头、Windows 盘符或 UNC)。"""
    text = str(raw).replace("\\", "/")
    return text.startswith("/") or (len(text) >= 2 and text[1] == ":" and text[0].isalpha())


def _resolve_against_base(path: str, base_dir: str) -> str:
    """相对路径按 base_dir 展开后归一化;绝对路径直接归一化。"""
    if _is_abs_path(path) or not base_dir:
        return _normalize_path(path)
    return _normalize_path(base_dir + "/" + path)


def _path_hit(rule: str, target: str, *, base_dir: str) -> bool:
    """规则命中判断:目录前缀语义(rule 及其全部子孙命中);``*`` 匹配单段。"""
    r = _resolve_against_base(rule, base_dir)
    t = _resolve_against_base(target, base_dir)
    if r in ("", ".", "/"):
        return True
    if "*" in r:
        rsegs = r.rstrip("/").split("/")
        tsegs = t.rstrip("/").split("/")
        # 目录前缀语义:规则段序列可以是目标路径的前缀段
        if len(rsegs) > len(tsegs):
            return False
        return all(
            rp == tp or rp == "*" for rp, tp in zip(rsegs, tsegs[: len(rsegs)], strict=False)
        )
    r = r.rstrip("/")
    return t == r or t.startswith(r + "/")


@dataclass
class SandboxPolicy:
    """OS 沙箱策略:路径 ACL 矩阵 + 网络 + env 白名单 + 超时/内存/CPU 上限。

    语义约定:
    - denied_paths 优先级最高:命中即拒绝读与写;
    - readable_paths 为空 = 不限制读取(denied 仍生效);
    - writable_paths 为空 = 禁止一切写入;
    - write ⊆ read 不变式:writable 中每条路径必须被某条 readable 覆盖。
    """

    readable_paths: list[str] = field(default_factory=list)
    writable_paths: list[str] = field(default_factory=list)
    denied_paths: list[str] = field(default_factory=list)
    allow_network: bool = False
    env_whitelist: list[str] = field(default_factory=list)
    timeout_s: int = 30
    memory_mb: int = 512
    cpu_seconds: int = 300
    max_processes: int = 64
    #: Windows 专用:是否用 CreateRestrictedToken 降权运行子进程
    restrict_token: bool = True
    #: Windows 专用:是否把 writable_paths 落到内核 DACL(每路径 capability SID)。
    #: 默认 False 保持直构 SandboxPolicy 的旧语义;档位构造在 restrict_token 时开启。
    per_path_acl: bool = False
    #: 相对路径展开基准目录(空 = 当前工作目录)
    base_dir: str = ""

    def __post_init__(self) -> None:
        for name in ("timeout_s", "memory_mb", "cpu_seconds", "max_processes"):
            value = getattr(self, name)
            if not isinstance(value, int) or isinstance(value, bool) or value <= 0:
                raise PolicyError(f"{name} 必须为正整数,得到 {value!r}")
        self.validate()

    # ---------- ACL 查询 ----------

    def _base(self) -> str:
        return self.base_dir or os.getcwd()

    def is_denied(self, path: str) -> bool:
        """路径是否命中 denied 矩阵(deny 优先)。"""
        return any(_path_hit(d, path, base_dir=self._base()) for d in self.denied_paths)

    def can_read(self, path: str) -> bool:
        """路径可读性:deny 优先;readable 为空表示不限制读取。"""
        if self.is_denied(path):
            return False
        if not self.readable_paths:
            return True
        return any(_path_hit(r, path, base_dir=self._base()) for r in self.readable_paths)

    def can_write(self, path: str) -> bool:
        """路径可写性:deny 优先;writable 为空表示禁止一切写入。"""
        if self.is_denied(path):
            return False
        return any(_path_hit(w, path, base_dir=self._base()) for w in self.writable_paths)

    def acl_for(self, path: str) -> tuple[bool, bool]:
        """返回 (可读, 可写) 二元组 —— ACL 矩阵查询入口。"""
        return (self.can_read(path), self.can_write(path))

    # ---------- 校验 ----------

    def validate(self) -> None:
        """write ⊆ read 不变式 + denied 不得覆盖 writable;违反抛 PolicyError。"""
        if self.readable_paths:
            for w in self.writable_paths:
                if not any(_path_hit(r, w, base_dir=self._base()) for r in self.readable_paths):
                    raise PolicyError(f"策略冲突: writable '{w}' 未被任何 readable 覆盖")
        for w in self.writable_paths:
            for d in self.denied_paths:
                if _path_hit(d, w, base_dir=self._base()):
                    raise PolicyError(f"策略冲突: denied '{d}' 覆盖 writable '{w}'")

    # ---------- 序列化 ----------

    def to_dict(self) -> dict[str, Any]:
        """转 JSON 可序列化 dict。"""
        return {
            "readable_paths": list(self.readable_paths),
            "writable_paths": list(self.writable_paths),
            "denied_paths": list(self.denied_paths),
            "allow_network": self.allow_network,
            "env_whitelist": list(self.env_whitelist),
            "timeout_s": self.timeout_s,
            "memory_mb": self.memory_mb,
            "cpu_seconds": self.cpu_seconds,
            "max_processes": self.max_processes,
            "restrict_token": self.restrict_token,
            "per_path_acl": self.per_path_acl,
            "base_dir": self.base_dir,
        }

    @classmethod
    def from_dict(cls, data: Mapping[str, Any]) -> SandboxPolicy:
        """从 dict 构造(未知字段拒绝)。"""
        known = {
            "readable_paths", "writable_paths", "denied_paths", "allow_network",
            "env_whitelist", "timeout_s", "memory_mb", "cpu_seconds",
            "max_processes", "restrict_token", "per_path_acl", "base_dir",
        }
        unknown = set(data) - known
        if unknown:
            raise PolicyError(f"未知 policy 字段: {sorted(unknown)}")
        return cls(
            readable_paths=[str(x) for x in data.get("readable_paths", [])],
            writable_paths=[str(x) for x in data.get("writable_paths", [])],
            denied_paths=[str(x) for x in data.get("denied_paths", [])],
            allow_network=bool(data.get("allow_network", False)),
            env_whitelist=[str(x) for x in data.get("env_whitelist", [])],
            timeout_s=int(data.get("timeout_s", 30)),
            memory_mb=int(data.get("memory_mb", 512)),
            cpu_seconds=int(data.get("cpu_seconds", 300)),
            max_processes=int(data.get("max_processes", 64)),
            restrict_token=bool(data.get("restrict_token", True)),
            per_path_acl=bool(data.get("per_path_acl", False)),
            base_dir=str(data.get("base_dir", "")),
        )


# ============================================================
# 策略档位登记表:档位只能由服务端定义(G-258 B 组,2026-09-30 立)
# ============================================================
#
# 立项前的事实(docs/runtime-capability-disclosure.md §2.3 已把它写成明文结论):
# ``POST /api/sandbox/run`` 的整份 ``SandboxPolicy`` 来自请求体,于是"沙箱强度
# 等于调用方的自觉" —— 而本模块的字段语义里,有两个值天然是**关掉限制**:
#   - ``readable_paths = []``  ⇒ 不限制读(``SandboxPolicy.can_read`` 的空表分支)
#   - ``restrict_token = False`` ⇒ 不降权(``SandboxPolicy`` 字段注释 +
#     ``WinJobBackend.run`` 里 ``create_restricted_token() if policy.restrict_token``)
# 请求方把这两项一填,拿到的就不是沙箱而是"带日志的裸子进程"。
#
# 修法不是"给请求体的字段做校验",而是**把限制项的所有权收回服务端**:
# 档位 = 服务端登记表里的一个具名条目,请求方最多在档位内**收窄**。
# 登记表住在本模块(与 SandboxPolicy 同一层),路由只做 HTTP 折算 —— 档位若在
# 路由里再抄一份 dict,就是本仓反复记录的"同一约束、多份真源"(path_guard.py
# 头注记的那一型),加固不会传导。

POLICY_TIER_READ_ONLY = "read_only"
POLICY_TIER_WORKSPACE_WRITE = "workspace_write"

#: 限额类字段的档位上限来源:**逐条取 SandboxPolicy 的既有默认值**
#: (``allow_network`` / ``timeout_s`` / ``memory_mb`` / ``cpu_seconds`` /
#: ``max_processes`` / ``restrict_token`` / ``env_whitelist`` 的 dataclass 默认)。
#: 本节刻意不新增任何数字 —— 本票改的是"谁能决定这些值",不是"值该是多少"。
_TIER_LIMIT_FIELDS: tuple[str, ...] = (
    "timeout_s",
    "memory_mb",
    "cpu_seconds",
    "max_processes",
)


@dataclass(frozen=True)
class PolicyTier:
    """一个服务端登记的档位 = 该档位下的**最宽允许形态**(上界)。

    请求方可以动的只有 :data:`TIER_TUNABLE_FIELDS` 里那几项,且只能往更严的方向动。
    ``writable`` 决定 ``writable_paths`` 是否等于服务端给的 roots:False ⇒ 空 ⇒
    禁止一切写入(``SandboxPolicy`` 字段注释里那条既有语义,不是新语义)。
    """

    name: str
    writable: bool
    allow_network: bool
    restrict_token: bool
    env_whitelist: tuple[str, ...]
    timeout_s: int
    memory_mb: int
    cpu_seconds: int
    max_processes: int


#: 档位登记表(唯一真相源)。新增档位必须在这里加一条,并在
#: ``tests/test_sandbox_policy_not_self_authored.py`` 里给出该档位"关不掉限制"的断言。
SANDBOX_POLICY_TIERS: dict[str, PolicyTier] = {
    POLICY_TIER_READ_ONLY: PolicyTier(
        name=POLICY_TIER_READ_ONLY,
        writable=False,
        allow_network=False,
        restrict_token=True,
        env_whitelist=(),
        timeout_s=30,
        memory_mb=512,
        cpu_seconds=300,
        max_processes=64,
    ),
    POLICY_TIER_WORKSPACE_WRITE: PolicyTier(
        name=POLICY_TIER_WORKSPACE_WRITE,
        writable=True,
        allow_network=False,
        restrict_token=True,
        env_whitelist=(),
        timeout_s=30,
        memory_mb=512,
        cpu_seconds=300,
        max_processes=64,
    ),
}

#: 未点名档位时的缺省档 = 登记表里最严的一档(fail-closed)。
DEFAULT_POLICY_TIER = POLICY_TIER_READ_ONLY

#: 请求方**唯一**可以提供的字段,且只能收窄(数值更小 / denied 更多)。
#: 名单里没有"关掉某项限制"的字段 —— readable_paths / writable_paths /
#: allow_network / restrict_token / env_whitelist / base_dir 一律由档位决定。
TIER_TUNABLE_FIELDS: frozenset[str] = frozenset({*_TIER_LIMIT_FIELDS, "denied_paths"})


def _record_policy_decision(rule_id: str, decision: str) -> None:
    """档位层的计量出口(只记不判;policy 类判定点都不绑定具体后端 ⇒ backend=none)。"""
    record_decision(rule_id, CATEGORY_POLICY, decision, backend=BACKEND_NONE)


def resolve_policy_tier(tier: str | None) -> PolicyTier:
    """档位名 → 登记表条目(**唯一**的档位取名入口)。

    - ``None`` / 空串 ⇒ :data:`DEFAULT_POLICY_TIER`(最严档,fail-closed);
    - 登记表里没有这个名字 ⇒ :class:`PolicyError` —— 不猜、不回退到更宽的档,
      也不静默换成默认档(那会把"点了个不存在的档位"这件事变成"看起来跑了")。

    两条出口同一批各落一枚计数(拦下的与放行 denominator 都要有数,§5e-3 + §0.3)。
    """
    selected_name = tier if tier else DEFAULT_POLICY_TIER
    selected = SANDBOX_POLICY_TIERS.get(selected_name)
    if selected is None:
        _record_policy_decision(RULE_POLICY_TIER_UNKNOWN, DECISION_BLOCK)
        raise PolicyError(
            f"未知策略档位: {selected_name!r};可用档位(服务端登记表): "
            f"{sorted(SANDBOX_POLICY_TIERS)}"
        )
    _record_policy_decision(RULE_POLICY_TIER_RESOLVED, DECISION_ALLOW)
    return selected


def build_tier_policy(
    selected: PolicyTier,
    roots: Sequence[str],
    constraints: Mapping[str, Any] | None = None,
) -> SandboxPolicy:
    """按"服务端档位 + 服务端工作区根"构造策略;请求方入参只能收窄,不得放宽。

    Args:
        selected: :func:`resolve_policy_tier` 的返回值(档位只能来自登记表)。
        roots: 服务端声明的工作区根目录。**唯一来源由调用方给** ——
            路由层取 ``MCP_WORKSPACE_ROOTS``(见 app/routers/sandbox_exec.py)。
            空集合 ⇒ :class:`PolicyError`,因为"没有根"在本模块的语义里等于
            "不限制读",那正是本票要关掉的那一格。
        constraints: 请求方可收窄的字段;出现 :data:`TIER_TUNABLE_FIELDS`
            之外的任何键 ⇒ :class:`PolicyError`(明确报错,绝不静默丢弃)。

    Raises:
        PolicyError: roots 为空 / 请求方试图提供或放宽限制项。

    三处拒绝(roots 空 / 越权字段 / 超档位上限)各落一枚计数,与抛出同批 —— 这三条正是
    "调用方试图把沙箱强度关掉"的尝试面,量不到就等于把最该被看见的一类拦截留成静默拒绝
    (对照程序里对应 ``risk_rule_id`` 的那一格)。
    """
    if not roots:
        _record_policy_decision(RULE_POLICY_TIER_ROOTS_EMPTY, DECISION_BLOCK)
        raise PolicyError(
            "服务端未声明任何工作区根目录(档位 roots 为空),拒绝执行 —— "
            "readable_paths 留空在本模块语义下等于不限制读"
        )

    provided: dict[str, Any] = dict(constraints or {})
    illegal = sorted(set(provided) - TIER_TUNABLE_FIELDS)
    if illegal:
        _record_policy_decision(RULE_POLICY_TIER_FIELD_DENIED, DECISION_BLOCK)
        raise PolicyError(
            f"以下限制项只能由服务端档位决定,请求方不得提供或借此关掉限制: {illegal}"
        )

    ceilings: dict[str, int] = {
        "timeout_s": selected.timeout_s,
        "memory_mb": selected.memory_mb,
        "cpu_seconds": selected.cpu_seconds,
        "max_processes": selected.max_processes,
    }
    limits: dict[str, int] = {}
    for field_name in _TIER_LIMIT_FIELDS:
        ceiling = ceilings[field_name]
        if field_name not in provided:
            limits[field_name] = ceiling
            continue
        raw = provided[field_name]
        # 三档上限违反(非整数 / 非正 / 超档位)都是"请求方想把限制关掉",同一规则身份;
        # 具体差在异常原文里给人看,不进时序身份(那会把每次抖动变成一条新序列)。
        if isinstance(raw, bool) or not isinstance(raw, int):
            _record_policy_decision(RULE_POLICY_TIER_CEILING_EXCEEDED, DECISION_BLOCK)
            raise PolicyError(f"{field_name} 必须为整数,得到 {raw!r}")
        if raw <= 0:
            _record_policy_decision(RULE_POLICY_TIER_CEILING_EXCEEDED, DECISION_BLOCK)
            raise PolicyError(f"{field_name} 必须为正整数,得到 {raw!r}")
        if raw > ceiling:
            _record_policy_decision(RULE_POLICY_TIER_CEILING_EXCEEDED, DECISION_BLOCK)
            raise PolicyError(
                f"{field_name}={raw} 超出档位 {selected.name} 的上限 {ceiling}"
                "(请求方只能收窄,不得放宽)"
            )
        limits[field_name] = raw

    readable = [str(r) for r in roots]
    return SandboxPolicy(
        readable_paths=list(readable),
        writable_paths=list(readable) if selected.writable else [],
        denied_paths=[str(x) for x in provided.get("denied_paths", [])],
        allow_network=selected.allow_network,
        env_whitelist=list(selected.env_whitelist),
        timeout_s=limits["timeout_s"],
        memory_mb=limits["memory_mb"],
        cpu_seconds=limits["cpu_seconds"],
        max_processes=limits["max_processes"],
        restrict_token=selected.restrict_token,
        per_path_acl=bool(selected.restrict_token and readable),
        base_dir="",
    )


#: Windows 子进程必需的系统环境变量(不受白名单裁剪,否则进程无法启动)
_WIN_MANDATORY_ENV = ("SYSTEMROOT", "WINDIR", "COMSPEC", "PATHEXT", "PATH", "TEMP", "TMP")


def build_child_env(
    policy: SandboxPolicy,
    environ: Mapping[str, str],
    extra: Mapping[str, str] | None = None,
) -> dict[str, str]:
    """按 env_whitelist 裁剪子进程环境;Windows 上强制保留系统必需变量。"""
    child: dict[str, str] = {}
    for key in policy.env_whitelist:
        if key in environ:
            child[key] = environ[key]
    if sys.platform == "win32":
        for key in _WIN_MANDATORY_ENV:
            if key in environ:
                child[key] = environ[key]
    if extra:
        child.update(extra)
    return child


def guarded_child_env(child_env: Mapping[str, str], argv0: str) -> tuple[dict[str, str], dict[str, str]]:
    """宿主钩子从进程环境读,不从调用方传入的 env 读。"""
    from app.core.exec_env import apply_child_runtime_guard

    hooks = {
        "bash": os.environ.get("IHUI_GUARD_BASH"),
        "node": os.environ.get("IHUI_GUARD_NODE"),
        "python": os.environ.get("IHUI_GUARD_PYTHON"),
    }
    return apply_child_runtime_guard(child_env, argv0, hooks, os.path.isfile)


# ============================================================
# 执行结果
# ============================================================


@dataclass
class ExecResult:
    """沙箱内命令执行结果。"""

    cmd: list[str]
    returncode: int
    stdout: str
    stderr: str
    duration_ms: float
    backend: str
    timed_out: bool = False
    killed_by_limit: bool = False
    guard: dict[str, str] = field(default_factory=dict)

    @property
    def ok(self) -> bool:
        """正常退出(退出码 0 且未超时)。"""
        return self.returncode == 0 and not self.timed_out


# ============================================================
# 后端探测
# ============================================================

BACKEND_WIN_JOB = "win_job"
BACKEND_LINUX_BWRAP = "linux_bwrap"
BACKEND_MAC_SEATBELT = "mac_seatbelt"


def get_default_backend() -> str:
    """平台探测:返回当前 OS 的默认沙箱后端名。

    Raises:
        CapabilityMissingError: 平台不受支持。
    """
    if sys.platform == "win32":
        return BACKEND_WIN_JOB
    if sys.platform.startswith("linux"):
        return BACKEND_LINUX_BWRAP
    if sys.platform == "darwin":
        return BACKEND_MAC_SEATBELT
    raise CapabilityMissingError(f"不支持的平台: {sys.platform}")


# ============================================================
# Windows 后端:Job Object + CreateRestrictedToken
# ============================================================

# ---- Win32 常量 ----
CREATE_SUSPENDED = 0x00000004
CREATE_UNICODE_ENVIRONMENT = 0x00000400
WAIT_TIMEOUT = 0x00000102
STILL_ACTIVE = 259
PROCESS_QUERY_LIMITED_INFORMATION = 0x1000
PROCESS_TERMINATE = 0x0001
STARTF_USESTDHANDLES = 0x00000100
THREAD_RESUME_FAILED = 0xFFFFFFFF

JobObjectExtendedLimitInformation = 9

JOB_OBJECT_LIMIT_PROCESS_TIME = 0x00000002
JOB_OBJECT_LIMIT_ACTIVE_PROCESS = 0x00000008
JOB_OBJECT_LIMIT_PROCESS_MEMORY = 0x00000100
JOB_OBJECT_LIMIT_JOB_MEMORY = 0x00000200
JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE = 0x00002000

# CreateRestrictedToken flags
DISABLE_MAX_PRIVILEGE = 0x00000001
LUA_TOKEN = 0x00000002
WRITE_RESTRICTED = 0x00000008

# TOKEN_INFORMATION_CLASS
TokenPrivileges = 3
TokenGroups = 2
TokenElevation = 20

# SID_AND_ATTRIBUTES.Attributes
SE_GROUP_LOGON_ID = 0xC0000000

# Well-known SID type
WIN_WORLD_SID = 1
SECURITY_MAX_SID_SIZE = 68

# ACL editing
SE_FILE_OBJECT = 1
DACL_SECURITY_INFORMATION = 0x00000004
GRANT_ACCESS = 1
DENY_ACCESS = 3
REVOKE_ACCESS = 4
SUB_CONTAINERS_AND_OBJECTS_INHERIT = 0x00000003
TRUSTEE_IS_SID = 0
TRUSTEE_IS_UNKNOWN = 0
NO_MULTIPLE_TRUSTEE = 0
FILE_ALL_ACCESS = 0x001F01FF

# OpenProcessToken access
_TOKEN_DUPLICATE = 0x0002
_TOKEN_QUERY = 0x0008
_TOKEN_QUERY_SOURCE = 0x0010
_TOKEN_ADJUST_PRIVILEGES = 0x0020
_TOKEN_ADJUST_DEFAULT = 0x0080

# SetHandleInformation
_HANDLE_FLAG_INHERIT = 0x00000001

# job 限制强杀的典型 NTSTATUS(退出码启发式)
_JOB_KILL_CODES = {0xC00000FD, 0xC0000017, 0xC000012D}


class IO_COUNTERS(ctypes.Structure):
    """Win32 IO_COUNTERS(6 × u64)。"""

    _fields_ = [
        ("ReadOperationCount", ctypes.c_uint64),
        ("WriteOperationCount", ctypes.c_uint64),
        ("OtherOperationCount", ctypes.c_uint64),
        ("ReadTransferCount", ctypes.c_uint64),
        ("WriteTransferCount", ctypes.c_uint64),
        ("OtherTransferCount", ctypes.c_uint64),
    ]


class JOBOBJECT_BASIC_LIMIT_INFORMATION(ctypes.Structure):
    """Win32 JOBOBJECT_BASIC_LIMIT_INFORMATION。"""

    _fields_ = [
        ("PerProcessUserTimeLimit", ctypes.c_int64),
        ("PerJobUserTimeLimit", ctypes.c_int64),
        ("LimitFlags", ctypes.c_uint32),
        ("MinimumWorkingSetSize", ctypes.c_size_t),
        ("MaximumWorkingSetSize", ctypes.c_size_t),
        ("ActiveProcessLimit", ctypes.c_uint32),
        ("Affinity", ctypes.c_size_t),
        ("PriorityClass", ctypes.c_uint32),
        ("SchedulingClass", ctypes.c_uint32),
    ]


class JOBOBJECT_EXTENDED_LIMIT_INFORMATION(ctypes.Structure):
    """Win32 JOBOBJECT_EXTENDED_LIMIT_INFORMATION(含内存限额字段)。"""

    _fields_ = [
        ("BasicLimitInformation", JOBOBJECT_BASIC_LIMIT_INFORMATION),
        ("IoInfo", IO_COUNTERS),
        ("ProcessMemoryLimit", ctypes.c_size_t),
        ("JobMemoryLimit", ctypes.c_size_t),
        ("PeakProcessMemoryUsed", ctypes.c_size_t),
        ("PeakJobMemoryUsed", ctypes.c_size_t),
    ]


class SID_AND_ATTRIBUTES(ctypes.Structure):
    """Win32 SID_AND_ATTRIBUTES。"""

    _fields_ = [
        ("Sid", ctypes.c_void_p),
        ("Attributes", ctypes.c_uint32),
    ]


class EXPLICIT_ACCESS_W(ctypes.Structure):
    """Win32 EXPLICIT_ACCESS_W(x64 布局 48 字节)。"""

    _fields_ = [
        ("grfAccessPermissions", ctypes.c_uint32),
        ("grfAccessMode", ctypes.c_uint32),
        ("grfInheritance", ctypes.c_uint32),
        ("pMultipleTrustee", ctypes.c_void_p),
        ("MultipleTrusteeOperation", ctypes.c_uint32),
        ("TrusteeForm", ctypes.c_uint32),
        ("TrusteeType", ctypes.c_uint32),
        ("ptstrName", ctypes.c_void_p),
    ]


class ACL_SIZE_INFORMATION(ctypes.Structure):
    """Win32 ACL_SIZE_INFORMATION(GetAclInformation level 2)。

    实测字段序为 ``AceCount, AclSize, Sbz2``;写成 AclSize 在前会读成
    ``AceCount=120`` 这类垃圾值。
    """

    _fields_ = [
        ("AceCount", ctypes.c_uint32),
        ("AclSize", ctypes.c_uint32),
        ("Sbz2", ctypes.c_uint16),
    ]


class STARTUPINFOW(ctypes.Structure):
    """Win32 STARTUPINFOW。"""

    _fields_ = [
        ("cb", ctypes.c_uint32),
        ("lpReserved", ctypes.c_wchar_p),
        ("lpDesktop", ctypes.c_wchar_p),
        ("lpTitle", ctypes.c_wchar_p),
        ("dwX", ctypes.c_uint32),
        ("dwY", ctypes.c_uint32),
        ("dwXSize", ctypes.c_uint32),
        ("dwYSize", ctypes.c_uint32),
        ("dwXCountChars", ctypes.c_uint32),
        ("dwYCountChars", ctypes.c_uint32),
        ("dwFillAttribute", ctypes.c_uint32),
        ("dwFlags", ctypes.c_uint32),
        ("wShowWindow", ctypes.c_uint16),
        ("cbReserved2", ctypes.c_uint16),
        ("lpReserved2", ctypes.c_void_p),
        ("hStdInput", ctypes.c_void_p),
        ("hStdOutput", ctypes.c_void_p),
        ("hStdError", ctypes.c_void_p),
    ]


class PROCESS_INFORMATION(ctypes.Structure):
    """Win32 PROCESS_INFORMATION。"""

    _fields_ = [
        ("hProcess", ctypes.c_void_p),
        ("hThread", ctypes.c_void_p),
        ("dwProcessId", ctypes.c_uint32),
        ("dwThreadId", ctypes.c_uint32),
    ]


_kernel32_ref: Any = None
_advapi32_ref: Any = None


def _require_windows() -> None:
    if sys.platform != "win32":
        raise CapabilityMissingError("该 Windows 后端仅在 win32 平台可用")


def _kernel32() -> Any:
    """惰性获取并配置 kernel32 函数原型(仅 Windows)。"""
    global _kernel32_ref
    if _kernel32_ref is not None:
        return _kernel32_ref
    _require_windows()
    if sys.platform != "win32":  # pragma: no cover - _require_windows 已抛
        raise RuntimeError("Windows-only")
    # sys.platform 收窄让 mypy 按目标平台选择 ctypes 存根(Windows 有 windll),
    # Linux CI 检查时该分支被判定不可达而跳过,双向零报错(2026-09-10)
    k32: Any = ctypes.windll.kernel32
    k32.CreateJobObjectW.restype = ctypes.c_void_p
    k32.CreateJobObjectW.argtypes = [ctypes.c_void_p, ctypes.c_wchar_p]
    k32.SetInformationJobObject.restype = ctypes.c_int32
    k32.SetInformationJobObject.argtypes = [
        ctypes.c_void_p, ctypes.c_int32, ctypes.c_void_p, ctypes.c_uint32,
    ]
    k32.QueryInformationJobObject.restype = ctypes.c_int32
    k32.QueryInformationJobObject.argtypes = [
        ctypes.c_void_p, ctypes.c_int32, ctypes.c_void_p, ctypes.c_uint32,
        ctypes.POINTER(ctypes.c_uint32),
    ]
    k32.AssignProcessToJobObject.restype = ctypes.c_int32
    k32.AssignProcessToJobObject.argtypes = [ctypes.c_void_p, ctypes.c_void_p]
    k32.CloseHandle.restype = ctypes.c_int32
    k32.CloseHandle.argtypes = [ctypes.c_void_p]
    k32.CreateProcessW.restype = ctypes.c_int32
    k32.CreateProcessW.argtypes = [
        ctypes.c_wchar_p, ctypes.c_wchar_p, ctypes.c_void_p, ctypes.c_void_p,
        ctypes.c_int32, ctypes.c_uint32, ctypes.c_void_p, ctypes.c_wchar_p,
        ctypes.POINTER(STARTUPINFOW), ctypes.POINTER(PROCESS_INFORMATION),
    ]
    k32.ResumeThread.restype = ctypes.c_uint32
    k32.ResumeThread.argtypes = [ctypes.c_void_p]
    k32.WaitForSingleObject.restype = ctypes.c_uint32
    k32.WaitForSingleObject.argtypes = [ctypes.c_void_p, ctypes.c_uint32]
    k32.TerminateProcess.restype = ctypes.c_int32
    k32.TerminateProcess.argtypes = [ctypes.c_void_p, ctypes.c_uint32]
    k32.GetExitCodeProcess.restype = ctypes.c_int32
    k32.GetExitCodeProcess.argtypes = [ctypes.c_void_p, ctypes.POINTER(ctypes.c_uint32)]
    k32.OpenProcess.restype = ctypes.c_void_p
    k32.OpenProcess.argtypes = [ctypes.c_uint32, ctypes.c_int32, ctypes.c_uint32]
    k32.GetProcessId.restype = ctypes.c_uint32
    k32.GetProcessId.argtypes = [ctypes.c_void_p]
    k32.SetHandleInformation.restype = ctypes.c_int32
    k32.SetHandleInformation.argtypes = [ctypes.c_void_p, ctypes.c_uint32, ctypes.c_uint32]
    k32.GetLastError.restype = ctypes.c_uint32
    k32.GetLastError.argtypes = []
    _kernel32_ref = k32
    return k32


def _advapi32() -> Any:
    """惰性获取并配置 advapi32 函数原型(令牌相关,仅 Windows)。"""
    global _advapi32_ref
    if _advapi32_ref is not None:
        return _advapi32_ref
    _require_windows()
    if sys.platform != "win32":  # pragma: no cover - _require_windows 已抛
        raise RuntimeError("Windows-only")
    a32: Any = ctypes.windll.advapi32
    a32.OpenProcessToken.restype = ctypes.c_int32
    a32.OpenProcessToken.argtypes = [
        ctypes.c_void_p, ctypes.c_uint32, ctypes.POINTER(ctypes.c_void_p),
    ]
    a32.GetTokenInformation.restype = ctypes.c_int32
    a32.GetTokenInformation.argtypes = [
        ctypes.c_void_p, ctypes.c_int32, ctypes.c_void_p, ctypes.c_uint32,
        ctypes.POINTER(ctypes.c_uint32),
    ]
    a32.CreateRestrictedToken.restype = ctypes.c_int32
    a32.CreateRestrictedToken.argtypes = [
        ctypes.c_void_p, ctypes.c_uint32, ctypes.c_uint32, ctypes.c_void_p,
        ctypes.c_uint32, ctypes.c_void_p, ctypes.c_uint32, ctypes.c_void_p,
        ctypes.POINTER(ctypes.c_void_p),
    ]
    a32.GetLengthSid.restype = ctypes.c_uint32
    a32.GetLengthSid.argtypes = [ctypes.c_void_p]
    a32.CopySid.restype = ctypes.c_int32
    a32.CopySid.argtypes = [ctypes.c_uint32, ctypes.c_void_p, ctypes.c_void_p]
    a32.CreateWellKnownSid.restype = ctypes.c_int32
    a32.CreateWellKnownSid.argtypes = [
        ctypes.c_uint32, ctypes.c_void_p, ctypes.c_void_p, ctypes.POINTER(ctypes.c_uint32),
    ]
    a32.ConvertStringSidToSidW.restype = ctypes.c_int32
    a32.ConvertStringSidToSidW.argtypes = [ctypes.c_wchar_p, ctypes.POINTER(ctypes.c_void_p)]
    a32.ConvertSidToStringSidW.restype = ctypes.c_int32
    a32.ConvertSidToStringSidW.argtypes = [ctypes.c_void_p, ctypes.POINTER(ctypes.c_wchar_p)]
    a32.GetNamedSecurityInfoW.restype = ctypes.c_uint32
    a32.GetNamedSecurityInfoW.argtypes = [
        ctypes.c_wchar_p, ctypes.c_int32, ctypes.c_uint32,
        ctypes.POINTER(ctypes.c_void_p), ctypes.POINTER(ctypes.c_void_p),
        ctypes.POINTER(ctypes.c_void_p), ctypes.POINTER(ctypes.c_void_p),
        ctypes.POINTER(ctypes.c_void_p),
    ]
    a32.SetNamedSecurityInfoW.restype = ctypes.c_uint32
    a32.SetNamedSecurityInfoW.argtypes = [
        ctypes.c_wchar_p, ctypes.c_int32, ctypes.c_uint32,
        ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p,
    ]
    a32.SetEntriesInAclW.restype = ctypes.c_uint32
    a32.SetEntriesInAclW.argtypes = [
        ctypes.c_uint32, ctypes.POINTER(EXPLICIT_ACCESS_W),
        ctypes.c_void_p, ctypes.POINTER(ctypes.c_void_p),
    ]
    a32.GetAclInformation.restype = ctypes.c_int32
    a32.GetAclInformation.argtypes = [
        ctypes.c_void_p, ctypes.c_void_p, ctypes.c_uint32, ctypes.c_uint32,
    ]
    a32.GetAce.restype = ctypes.c_int32
    a32.GetAce.argtypes = [ctypes.c_void_p, ctypes.c_uint32, ctypes.POINTER(ctypes.c_void_p)]
    a32.InitializeAcl.restype = ctypes.c_int32
    a32.InitializeAcl.argtypes = [ctypes.c_void_p, ctypes.c_uint32, ctypes.c_uint32]
    a32.AddAce.restype = ctypes.c_int32
    a32.AddAce.argtypes = [
        ctypes.c_void_p, ctypes.c_uint32, ctypes.c_uint32, ctypes.c_void_p, ctypes.c_uint32,
    ]
    a32.EqualSid.restype = ctypes.c_int32
    a32.EqualSid.argtypes = [ctypes.c_void_p, ctypes.c_void_p]
    k32 = _kernel32()
    k32.LocalFree.restype = ctypes.c_void_p
    k32.LocalFree.argtypes = [ctypes.c_void_p]
    a32.SetThreadToken.restype = ctypes.c_int32
    a32.SetThreadToken.argtypes = [ctypes.c_void_p, ctypes.c_void_p]
    a32.DuplicateTokenEx.restype = ctypes.c_int32
    a32.DuplicateTokenEx.argtypes = [
        ctypes.c_void_p, ctypes.c_uint32, ctypes.c_void_p, ctypes.c_int32,
        ctypes.c_int32, ctypes.POINTER(ctypes.c_void_p),
    ]
    a32.CreateProcessAsUserW.restype = ctypes.c_int32
    a32.CreateProcessAsUserW.argtypes = [
        ctypes.c_void_p, ctypes.c_wchar_p, ctypes.c_wchar_p, ctypes.c_void_p,
        ctypes.c_void_p, ctypes.c_int32, ctypes.c_uint32, ctypes.c_void_p,
        ctypes.c_wchar_p, ctypes.POINTER(STARTUPINFOW), ctypes.POINTER(PROCESS_INFORMATION),
    ]
    _advapi32_ref = a32
    return a32


def _winerr() -> int:
    try:
        return int(_kernel32().GetLastError())
    except Exception:
        return 0


def close_win_handle(handle: int) -> None:
    """CloseHandle(幂等,0 入参忽略)。"""
    if handle:
        _kernel32().CloseHandle(ctypes.c_void_p(handle))


class WinJob:
    """Job Object 句柄封装:create → set_limits → assign → close(kill-on-close)。"""

    def __init__(self, handle: int) -> None:
        self._handle = handle

    @property
    def handle(self) -> int:
        """原始 HANDLE 整数值。"""
        return self._handle

    @classmethod
    def create(cls, name: str | None = None) -> WinJob:
        """CreateJobObjectW,失败抛 WinApiError。"""
        _require_windows()
        handle = _kernel32().CreateJobObjectW(None, name)
        if not handle:
            raise WinApiError("CreateJobObjectW 失败", winerror=_winerr())
        return cls(int(handle))

    def build_limits_struct(
        self, policy: SandboxPolicy, kill_on_close: bool
    ) -> JOBOBJECT_EXTENDED_LIMIT_INFORMATION:
        """按策略填充扩展限额结构(纯计算,便于单测标志位/数值)。"""
        info = JOBOBJECT_EXTENDED_LIMIT_INFORMATION()
        flags = (
            JOB_OBJECT_LIMIT_PROCESS_MEMORY
            | JOB_OBJECT_LIMIT_JOB_MEMORY
            | JOB_OBJECT_LIMIT_PROCESS_TIME
            | JOB_OBJECT_LIMIT_ACTIVE_PROCESS
        )
        if kill_on_close:
            flags |= JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
        info.BasicLimitInformation.PerProcessUserTimeLimit = policy.cpu_seconds * 10_000_000
        info.BasicLimitInformation.LimitFlags = flags
        info.BasicLimitInformation.ActiveProcessLimit = policy.max_processes
        mem_bytes = policy.memory_mb * 1024 * 1024
        info.ProcessMemoryLimit = mem_bytes
        info.JobMemoryLimit = mem_bytes
        return info

    def set_limits(self, policy: SandboxPolicy, *, kill_on_close: bool = True) -> None:
        """SetInformationJobObject(ExtendedLimit):内存/CPU 时间/进程数 + kill-on-close。"""
        _require_windows()
        info = self.build_limits_struct(policy, kill_on_close)
        ok = _kernel32().SetInformationJobObject(
            ctypes.c_void_p(self._handle),
            JobObjectExtendedLimitInformation,
            ctypes.byref(info),
            ctypes.sizeof(info),
        )
        if not ok:
            raise WinApiError("SetInformationJobObject(ExtendedLimit) 失败", winerror=_winerr())

    def query_limits(self) -> JOBOBJECT_EXTENDED_LIMIT_INFORMATION:
        """QueryInformationJobObject 读回限额(验证 OS 侧真实生效)。"""
        _require_windows()
        info = JOBOBJECT_EXTENDED_LIMIT_INFORMATION()
        returned = ctypes.c_uint32(0)
        ok = _kernel32().QueryInformationJobObject(
            ctypes.c_void_p(self._handle),
            JobObjectExtendedLimitInformation,
            ctypes.byref(info),
            ctypes.sizeof(info),
            ctypes.byref(returned),
        )
        if not ok:
            raise WinApiError("QueryInformationJobObject 失败", winerror=_winerr())
        return info

    def assign(self, process_handle: int) -> None:
        """AssignProcessToJobObject(现代 Windows 支持 job 嵌套)。"""
        _require_windows()
        ok = _kernel32().AssignProcessToJobObject(
            ctypes.c_void_p(self._handle), ctypes.c_void_p(process_handle)
        )
        if not ok:
            err = _winerr()
            plan = plan_nested_job_fallback(phrase=None, winerror=err)
            raise WinApiError(
                f"AssignProcessToJobObject 失败({plan['reason']});不脱离父作业重试",
                winerror=err,
            )

    def close(self) -> None:
        """CloseHandle(job) — kill_on_close 置位时内核立即终止 job 内全部进程。"""
        if self._handle:
            _kernel32().CloseHandle(ctypes.c_void_p(self._handle))
            self._handle = 0

    def __enter__(self) -> WinJob:
        return self

    def __exit__(self, *exc: object) -> None:
        self.close()


def _token_privileges_raw(token: int) -> list[tuple[int, int]]:
    """GetTokenInformation(TokenPrivileges) → [(luid, attributes), ...]。"""
    a32 = _advapi32()
    needed = ctypes.c_uint32(0)
    a32.GetTokenInformation(
        ctypes.c_void_p(token), TokenPrivileges, None, 0, ctypes.byref(needed)
    )
    size = int(needed.value)
    if size <= 0:
        raise WinApiError("GetTokenInformation(TokenPrivileges) 尺寸查询失败", winerror=_winerr())
    buf = ctypes.create_string_buffer(size)
    ok = a32.GetTokenInformation(
        ctypes.c_void_p(token), TokenPrivileges, ctypes.cast(buf, ctypes.c_void_p),
        size, ctypes.byref(needed),
    )
    if not ok:
        raise WinApiError("GetTokenInformation(TokenPrivileges) 失败", winerror=_winerr())
    raw = buf.raw[: int(needed.value)]
    count = struct.unpack_from("<I", raw, 0)[0]
    out: list[tuple[int, int]] = []
    for i in range(int(count)):
        low, high, attrs = struct.unpack_from("<III", raw, 4 + i * 12)
        out.append((low | (high << 32), attrs))
    return out


def token_privilege_count(token: int) -> int:
    """令牌特权条数(受限令牌应显著少于原始令牌)。"""
    return len(_token_privileges_raw(token))


def current_process_privilege_count() -> int:
    """当前进程令牌的特权条数(供沙箱子进程自证降权效果)。"""
    _require_windows()
    tok = ctypes.c_void_p(0)
    if not _advapi32().OpenProcessToken(
        ctypes.c_void_p(-1), _TOKEN_QUERY, ctypes.byref(tok)
    ):
        raise WinApiError("OpenProcessToken 失败", winerror=_winerr())
    try:
        return token_privilege_count(tok.value or 0)
    finally:
        close_win_handle(tok.value or 0)


def _token_is_elevated(token: int) -> bool:
    """TokenElevation.TokenIsElevated。"""
    buf = ctypes.create_string_buffer(4)
    needed = ctypes.c_uint32(0)
    ok = _advapi32().GetTokenInformation(
        ctypes.c_void_p(token), TokenElevation, ctypes.cast(buf, ctypes.c_void_p),
        4, ctypes.byref(needed),
    )
    if not ok:
        return False
    return bool(struct.unpack_from("<I", buf.raw, 0)[0] == 1)


def _current_logon_sid_buffer() -> Any:
    """从当前进程令牌的 TokenGroups 里复制 logon SID(S-1-5-5-x-y)。

    受限令牌必须带上 logon SID,否则 WinSta0 桌面与 CNG 初始化会失败
    (DSH `dsh-sandbox-windows-acl/src/token.ts` 实测记录同型)。
    返回保持存活的 ``ctypes`` 缓冲区(调用方用完即弃,无需 LocalFree)。
    """
    _require_windows()
    a32 = _advapi32()
    tok = ctypes.c_void_p(0)
    access = _TOKEN_QUERY | _TOKEN_DUPLICATE
    if not a32.OpenProcessToken(ctypes.c_void_p(-1), access, ctypes.byref(tok)):
        raise WinApiError("OpenProcessToken 失败", winerror=_winerr())
    try:
        needed = ctypes.c_uint32(0)
        a32.GetTokenInformation(
            ctypes.c_void_p(tok.value or 0), TokenGroups, None, 0, ctypes.byref(needed)
        )
        size = int(needed.value)
        if size < 8:
            raise WinApiError("GetTokenInformation(TokenGroups) 尺寸查询失败", winerror=_winerr())
        raw = ctypes.create_string_buffer(size)
        if not a32.GetTokenInformation(
            ctypes.c_void_p(tok.value or 0), TokenGroups, ctypes.cast(raw, ctypes.c_void_p),
            size, ctypes.byref(needed),
        ):
            raise WinApiError("GetTokenInformation(TokenGroups) 失败", winerror=_winerr())
        count = struct.unpack_from("<I", raw.raw, 0)[0]
        for index in range(int(count)):
            offset = 8 + index * 16
            sid_ptr = struct.unpack_from("<Q", raw.raw, offset)[0]
            attrs = struct.unpack_from("<I", raw.raw, offset + 8)[0]
            if not sid_ptr or (attrs & SE_GROUP_LOGON_ID) != SE_GROUP_LOGON_ID:
                continue
            length = int(a32.GetLengthSid(ctypes.c_void_p(sid_ptr)))
            if length <= 0:
                continue
            sid_buf = ctypes.create_string_buffer(length)
            if not a32.CopySid(length, ctypes.cast(sid_buf, ctypes.c_void_p), ctypes.c_void_p(sid_ptr)):
                raise WinApiError("CopySid(logon SID) 失败", winerror=_winerr())
            return sid_buf
    finally:
        close_win_handle(tok.value or 0)
    raise WinApiError("当前进程令牌中找不到 logon SID", winerror=_winerr())


def current_logon_sid_string() -> str:
    """当前进程 logon SID 的字符串形式(供 icacls deny 用)。"""
    _require_windows()
    buf = _current_logon_sid_buffer()
    a32 = _advapi32()
    string_ptr = ctypes.c_wchar_p()
    if not a32.ConvertSidToStringSidW(
        ctypes.cast(buf, ctypes.c_void_p), ctypes.byref(string_ptr)
    ):
        raise WinApiError("ConvertSidToStringSidW(logon SID) 失败", winerror=_winerr())
    try:
        return str(string_ptr.value or "")
    finally:
        _kernel32().LocalFree(ctypes.cast(string_ptr, ctypes.c_void_p))


def _well_known_sid_buffer(sid_type: int) -> Any:
    """CreateWellKnownSid → 存活的 SID 缓冲区。"""
    _require_windows()
    buf = ctypes.create_string_buffer(SECURITY_MAX_SID_SIZE)
    size = ctypes.c_uint32(SECURITY_MAX_SID_SIZE)
    if not _advapi32().CreateWellKnownSid(
        sid_type, None, ctypes.cast(buf, ctypes.c_void_p), ctypes.byref(size)
    ):
        raise WinApiError(f"CreateWellKnownSid(type={sid_type}) 失败", winerror=_winerr())
    return buf


def _sid_string_to_buffer(sid: str) -> Any:
    """S-1-... → 存活的本机 SID 缓冲区(ConvertStringSidToSidW 分配的内存由我们释放)。"""
    _require_windows()
    ptr = ctypes.c_void_p(0)
    if not _advapi32().ConvertStringSidToSidW(sid, ctypes.byref(ptr)):
        raise WinApiError(f"ConvertStringSidToSidW({sid!r}) 失败", winerror=_winerr())
    try:
        length = int(_advapi32().GetLengthSid(ptr))
        if length <= 0:
            raise WinApiError(f"GetLengthSid({sid!r}) 失败", winerror=_winerr())
        buf = ctypes.create_string_buffer(length)
        if not _advapi32().CopySid(
            length, ctypes.cast(buf, ctypes.c_void_p), ctypes.c_void_p(ptr.value or 0)
        ):
            raise WinApiError(f"CopySid({sid!r}) 失败", winerror=_winerr())
        return buf
    finally:
        _kernel32().LocalFree(ctypes.cast(ptr, ctypes.c_void_p))


def capability_sid_for_path(path: str) -> str:
    """路径 → 确定性 capability SID(``S-1-4-x-y``)。

    同一路径跨进程/重启得到同一 SID;SID 本身不是秘密,权力只来自它被授予的 ACE。
    与 DSH `workspaceWriteSid` 同构(30-bit 子授权),但用绝对路径小写参与摘要。
    """
    import hashlib

    digest = hashlib.sha256(os.path.normcase(os.path.abspath(path)).encode("utf-8")).digest()
    first = (int.from_bytes(digest[0:4], "little") % (2**30 - 1)) + 1
    second = (int.from_bytes(digest[4:8], "little") % (2**30 - 1)) + 1
    return f"S-1-4-{first}-{second}"


def _apply_acl_entry(path: str, sid: str, mode: int, mask: int) -> None:
    """对单个目录合并一条 ACE(GRANT/DENY/REVOKE);失败 fail-closed。

    直接走 ``GetNamedSecurityInfoW → SetEntriesInAclW → SetNamedSecurityInfoW``,
    不用 ``icacls``:``icacls`` 会先做账户名解析,``S-1-4-x-y`` 这类 capability
    SID 在本机实测报 ERROR_NONE_MAPPED(rc 1332);Win32 ACL API 直接收 SID,
    与 DSH `grantWrite` 的调用路径同型。
    """
    _require_windows()
    a32 = _advapi32()
    old_dacl = ctypes.c_void_p(0)
    descriptor = ctypes.c_void_p(0)
    result = a32.GetNamedSecurityInfoW(
        os.path.abspath(path), SE_FILE_OBJECT, DACL_SECURITY_INFORMATION,
        None, None, ctypes.byref(old_dacl), None, ctypes.byref(descriptor),
    )
    if result != 0:
        raise SandboxError(f"GetNamedSecurityInfoW({path}) 失败: {result}")
    sid_buf = _sid_string_to_buffer(sid)
    entry = EXPLICIT_ACCESS_W()
    entry.grfAccessPermissions = int(mask)
    entry.grfAccessMode = int(mode)
    entry.grfInheritance = (
        SUB_CONTAINERS_AND_OBJECTS_INHERIT if mode != REVOKE_ACCESS else 0
    )
    entry.pMultipleTrustee = None
    entry.MultipleTrusteeOperation = NO_MULTIPLE_TRUSTEE
    entry.TrusteeForm = TRUSTEE_IS_SID
    entry.TrusteeType = TRUSTEE_IS_UNKNOWN
    entry.ptstrName = ctypes.cast(sid_buf, ctypes.c_void_p)
    new_acl = ctypes.c_void_p(0)
    try:
        result = a32.SetEntriesInAclW(
            1, ctypes.byref(entry), old_dacl, ctypes.byref(new_acl)
        )
        if result != 0:
            raise SandboxError(f"SetEntriesInAclW({path}, {sid}) 失败: {result}")
        result = a32.SetNamedSecurityInfoW(
            os.path.abspath(path), SE_FILE_OBJECT, DACL_SECURITY_INFORMATION,
            None, None, new_acl, None,
        )
        if result != 0:
            raise SandboxError(f"SetNamedSecurityInfoW({path}, {sid}) 失败: {result}")
    finally:
        if descriptor:
            _kernel32().LocalFree(ctypes.cast(descriptor, ctypes.c_void_p))
        if new_acl:
            _kernel32().LocalFree(ctypes.cast(new_acl, ctypes.c_void_p))


def _remove_aces_for_sid(path: str, sid: str) -> None:
    """从路径 DACL 中删除指定 SID 的全部基本 allow/deny ACE。

    ``SetEntriesInAclW(REVOKE_ACCESS)`` 实测只删 allow ACE,deny ACE 会留下
    (``icacls`` 显示残留 ``(N)``);这里按 ACE 表重建 DACL,确保 grant 与 deny
    都被真正回收。对象 ACE(带 GUID)不碰,原样保留。
    """
    _require_windows()
    a32 = _advapi32()
    old_dacl = ctypes.c_void_p(0)
    descriptor = ctypes.c_void_p(0)
    result = a32.GetNamedSecurityInfoW(
        os.path.abspath(path), SE_FILE_OBJECT, DACL_SECURITY_INFORMATION,
        None, None, ctypes.byref(old_dacl), None, ctypes.byref(descriptor),
    )
    if result != 0:
        raise SandboxError(f"GetNamedSecurityInfoW({path}) 失败: {result}")
    try:
        if not old_dacl:
            return
        info = ACL_SIZE_INFORMATION()
        if not a32.GetAclInformation(
            old_dacl, ctypes.byref(info), ctypes.sizeof(info), 2
        ):
            raise SandboxError(f"GetAclInformation({path}) 失败")
        sid_buf = _sid_string_to_buffer(sid)
        keep: list[tuple[ctypes.c_void_p, int]] = []
        for index in range(info.AceCount):
            ace = ctypes.c_void_p(0)
            if not a32.GetAce(old_dacl, index, ctypes.byref(ace)):
                raise SandboxError(
                    f"GetAce({path}, {index}) 失败(AceCount={info.AceCount}, AclSize={info.AclSize})"
                )
            header = ctypes.cast(ace, ctypes.POINTER(ctypes.c_ubyte))
            ace_type = header[0]
            ace_size = header[2] | (header[3] << 8)
            matches = False
            if ace_type in (0x00, 0x01, 0x02, 0x03):
                ace_sid = ctypes.c_void_p(int(ace.value or 0) + 8)
                matches = bool(a32.EqualSid(sid_buf, ace_sid))
            if not matches:
                keep.append((ace, ace_size))
        new_acl = ctypes.create_string_buffer(info.AclSize)
        if not a32.InitializeAcl(new_acl, info.AclSize, 2):
            raise SandboxError(f"InitializeAcl({path}) 失败")
        for ace, ace_size in keep:
            if not a32.AddAce(new_acl, 2, 0xFFFFFFFF, ace, ace_size):
                raise SandboxError(f"AddAce({path}) 失败")
        result = a32.SetNamedSecurityInfoW(
            os.path.abspath(path), SE_FILE_OBJECT, DACL_SECURITY_INFORMATION,
            None, None, new_acl, None,
        )
        if result != 0:
            raise SandboxError(f"SetNamedSecurityInfoW({path}, revoke) 失败: {result}")
    finally:
        if descriptor:
            _kernel32().LocalFree(ctypes.cast(descriptor, ctypes.c_void_p))


class WindowsPathAclGuard:
    """一次运行的 per-path DACL 授予/回收(write capability SID + denied SID)。

    - ``writable_paths``:每路径一个确定性 capability SID,直接授
      ``(OI)(CI)(FILE_ALL_ACCESS)``;该 SID 进入受限令牌的 restricting list,
      ``WRITE_RESTRICTED`` 下只有这些树可写;
    - ``denied_paths``:仅当 denied 路径落在某个可写根内时,对该根的 capability SID
      加 deny ACE —— deny 优先,挡住该受限令牌的写;宿主进程(不带该 SID)仍可清理。
      不在可写根内的 denied 路径本来就被全局 write-restricted 挡住,读面归应用层
      ``can_read``(Windows 没有 READ_RESTRICTED 档,不伪造内核读切断);
    - 回收:按 ACE 表逐条删除同一 SID 的 allow/deny ACE(``REVOKE_ACCESS`` 实测
      只删 allow,deny 会留 ``(N)``);回收失败只记录,不把已成功的执行改判成
      失败,但会在 stderr 留痕(不伪造"已清理")。
    """

    def __init__(self, policy: SandboxPolicy) -> None:
        self.policy = policy
        self._grants: list[tuple[str, str]] = []
        self._denies: list[tuple[str, str]] = []
        self._root_sids: list[tuple[str, str]] = []

    def materialize(self) -> list[str]:
        write_sids: list[str] = []
        for path in self.policy.writable_paths:
            sid = capability_sid_for_path(path)
            _apply_acl_entry(path, sid, GRANT_ACCESS, FILE_ALL_ACCESS)
            self._grants.append((path, sid))
            self._root_sids.append((os.path.abspath(path), sid))
            write_sids.append(sid)
        for path in self.policy.denied_paths:
            target = os.path.normcase(os.path.abspath(path))
            owner_sid = next(
                (
                    sid
                    for root, sid in self._root_sids
                    if target == os.path.normcase(root)
                    or target.startswith(os.path.normcase(root) + os.sep)
                ),
                None,
            )
            if owner_sid is None:
                # 不在任何可写根内的 denied 路径:全局写已经由 restricting list 挡住,
                # 读面仍归应用层 can_read;这里不施加会锁死宿主进程的 deny ACE。
                continue
            _apply_acl_entry(path, owner_sid, DENY_ACCESS, FILE_ALL_ACCESS)
            self._denies.append((path, owner_sid))
        return write_sids

    def add_temp_dir(self, tmpdir: str) -> str:
        sid = capability_sid_for_path(tmpdir)
        _apply_acl_entry(tmpdir, sid, GRANT_ACCESS, FILE_ALL_ACCESS)
        self._grants.append((tmpdir, sid))
        return sid

    def dispose(self) -> list[str]:
        failures: list[str] = []
        for path, sid in self._grants:
            try:
                _remove_aces_for_sid(path, sid)
            except Exception as exc:  # noqa: BLE001 - 清理失败要报,不静默
                failures.append(f"grant {path}: {exc}")
        self._grants.clear()
        for path, sid in self._denies:
            try:
                _remove_aces_for_sid(path, sid)
            except Exception as exc:  # noqa: BLE001
                failures.append(f"deny {path}: {exc}")
        self._denies.clear()
        return failures


def create_restricted_token(write_sids: Sequence[str] | None = None) -> int:
    """CreateRestrictedToken 受限令牌。

    - DISABLE_MAX_PRIVILEGE:剥离除 SeChangeNotifyPrivilege 外的全部特权;
    - 若当前令牌已提升(管理员),追加 LUA_TOKEN 降级到链接(标准用户)令牌;
    - ``write_sids`` 非 ``None`` 时启用 ``WRITE_RESTRICTED``:restricting list =
      ``[logon SID, Everyone, *write_sids]``,写访问只认这些 capability SID 的 ACE,
      读访问仍走正常令牌。传空数组 = 只读档(任何 capability ACE 都不生效);
      ``None`` 保持旧语义(只降权,不做写限制);
    - 经 DuplicateTokenEx 转主令牌(CreateRestrictedToken 原始句柄不能直接用于
      CreateProcessAsUserW,实测报 ERROR_ACCESS_DENIED)。
    返回新令牌 HANDLE(调用方负责 close_win_handle)。
    """
    _require_windows()
    a32 = _advapi32()
    base = ctypes.c_void_p(0)
    access = (
        _TOKEN_DUPLICATE | _TOKEN_QUERY | _TOKEN_QUERY_SOURCE
        | _TOKEN_ADJUST_PRIVILEGES | _TOKEN_ADJUST_DEFAULT
    )
    if not a32.OpenProcessToken(ctypes.c_void_p(-1), access, ctypes.byref(base)):
        raise WinApiError("OpenProcessToken 失败", winerror=_winerr())
    restricted = 0
    sid_buffers: list[Any] = []
    sid_array: Any = None
    try:
        flags = DISABLE_MAX_PRIVILEGE
        if write_sids is None and _token_is_elevated(base.value or 0):
            flags |= LUA_TOKEN
        restrict_count = 0
        if write_sids is not None:
            flags |= WRITE_RESTRICTED
            sid_buffers.append(_current_logon_sid_buffer())
            sid_buffers.append(_well_known_sid_buffer(WIN_WORLD_SID))
            for sid in write_sids:
                sid_buffers.append(_sid_string_to_buffer(str(sid)))
            sid_array = (SID_AND_ATTRIBUTES * len(sid_buffers))()
            for index, buffer in enumerate(sid_buffers):
                sid_array[index].Sid = ctypes.cast(buffer, ctypes.c_void_p)
                sid_array[index].Attributes = 0
            restrict_count = len(sid_buffers)
        new_tok = ctypes.c_void_p(0)
        sids_ptr = ctypes.cast(sid_array, ctypes.c_void_p) if sid_array is not None else None
        ok = a32.CreateRestrictedToken(
            base, flags, 0, None, 0, None, restrict_count, sids_ptr, ctypes.byref(new_tok),
        )
        if not ok and not (flags & WRITE_RESTRICTED):
            # 旧语义下追加 LUA_TOKEN 失败时回退仅 DISABLE_MAX_PRIVILEGE。
            ok = a32.CreateRestrictedToken(
                base, DISABLE_MAX_PRIVILEGE, 0, None, 0, None, 0, None, ctypes.byref(new_tok),
            )
        if not ok:
            raise WinApiError("CreateRestrictedToken 失败", winerror=_winerr())
        restricted = new_tok.value or 0
        primary = ctypes.c_void_p(0)
        if not a32.DuplicateTokenEx(
            ctypes.c_void_p(restricted), 0x02000000,  # MAXIMUM_ALLOWED
            None, 2, 1,  # SecurityImpersonation / TokenPrimary
            ctypes.byref(primary),
        ):
            raise WinApiError("DuplicateTokenEx 失败", winerror=_winerr())
        return primary.value or 0
    finally:
        close_win_handle(base.value or 0)
        if restricted:
            close_win_handle(restricted)


def _quote_windows_arg(text: str) -> str:
    """Windows CommandLineToArgvW 兼容引用。"""
    if text and not any(c in text for c in ' \t"&<>|^'):
        return text
    escaped = ""
    backslashes = 0
    for ch in text:
        if ch == "\\":
            backslashes += 1
            continue
        if ch == '"':
            escaped += "\\" * (backslashes * 2 + 1) + '"'
        else:
            escaped += "\\" * backslashes + ch
        backslashes = 0
    escaped += "\\" * (backslashes * 2)
    return '"' + escaped + '"'


def build_windows_command_line(argv: Sequence[str]) -> str:
    """argv → CreateProcessW 命令行串(公开以便单测引用逻辑)。"""
    return " ".join(_quote_windows_arg(str(a)) for a in argv)


def _build_env_block(env: Mapping[str, str]) -> Any:
    """构造 CreateProcessW 的 Unicode 环境块(\\0 分隔、\\0\\0 结尾)。"""
    if not env:
        return None
    items = sorted(f"{k}={v}" for k, v in env.items())
    buf = ctypes.create_unicode_buffer("\0".join(items) + "\0\0")
    return ctypes.cast(buf, ctypes.c_void_p)


_NESTED_DENIED_PHRASE = "parent Job denied nested assignment"


def plan_nested_job_fallback(*, phrase: object, winerror: object) -> dict[str, str]:
    """只有对照里那句原话才允许脱离父作业重试。

    Win32 错误码本身不是那句原话。用错误码去猜"可以脱离"会在别的失败上放开父作业。
    原话和错误码都没量到时是未判定,不重试。
    """
    phrase_missing = phrase is None
    winerror_measured = isinstance(winerror, int) and not isinstance(winerror, bool)
    if phrase_missing and not winerror_measured:
        return {"disposition": "unjudged", "reason": "assignment-unmeasured"}
    if phrase_missing:
        return {"disposition": "refused", "reason": "winerror-not-nested-phrase"}
    if not isinstance(phrase, str) or phrase.strip() == "":
        return {"disposition": "unjudged", "reason": "phrase-unmeasured"}
    if phrase == _NESTED_DENIED_PHRASE:
        return {"disposition": "breakaway", "reason": "nested-denied"}
    return {"disposition": "refused", "reason": "assign-failed"}


def admit_engine_path(path: object) -> dict[str, str]:
    """引擎路径必须是已经量到的绝对路径。相对名不交给系统再搜一遍。"""
    if not isinstance(path, str) or path.strip() == "":
        return {"disposition": "unjudged", "reason": "engine-path-unmeasured"}
    if not os.path.isabs(path):
        return {"disposition": "refused", "reason": "engine-path-not-absolute"}
    return {"disposition": "admitted", "reason": "absolute"}


def _resolve_executable(argv: Sequence[str], cwd: str) -> str:
    """argv[0] → 绝对可执行路径(找不到回退原名交给系统 SearchPath)。"""
    import shutil
    first = str(argv[0])
    if os.path.isabs(first):
        return first
    local = os.path.join(cwd or ".", first)
    if os.path.isfile(local):
        return os.path.abspath(local)
    found = shutil.which(first)
    return found or first


def _make_handle_inheritable(handle: int) -> None:
    ok = _kernel32().SetHandleInformation(
        ctypes.c_void_p(handle), _HANDLE_FLAG_INHERIT, _HANDLE_FLAG_INHERIT
    )
    if not ok:
        raise WinApiError("SetHandleInformation 失败", winerror=_winerr())


def is_pid_alive(pid: int) -> bool:
    """OpenProcess + GetExitCodeProcess == STILL_ACTIVE 的存活探测。"""
    _require_windows()
    k32 = _kernel32()
    handle = k32.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION | PROCESS_TERMINATE, 0, pid)
    if not handle:
        return False
    try:
        code = ctypes.c_uint32(0)
        if not k32.GetExitCodeProcess(ctypes.c_void_p(int(handle)), ctypes.byref(code)):
            return False
        return int(code.value) == STILL_ACTIVE
    finally:
        k32.CloseHandle(ctypes.c_void_p(int(handle)))


# ---- 应用层路径护栏(Windows 无内核 per-path ACL 时的诚实退路)----

_WRITE_INTENT_FLAGS = {
    "-o", "--output", "--outfile", "-f", "--file", "--dir", "--directory",
    "--out-dir", "--target", "--dest", "--destination", "-C",
}


def _looks_like_path(text: str) -> bool:
    """粗判 token 是否像文件路径(绝对路径或带分隔符+扩展名的相对路径)。"""
    if not text:
        return False
    lowered = text.replace("\\", "/")
    if lowered.startswith("/"):
        return True
    if len(lowered) >= 2 and lowered[1] == ":" and lowered[0].isalpha():
        return True
    last = lowered.rsplit("/", 1)[-1]
    return "/" in lowered and "." in last


def _record_acl_probe(
    policy: SandboxPolicy,
    path: str,
    intent: str,
    *,
    allowed: bool,
    backend: str = "none",
) -> None:
    """把一次**已经做完**的 ACL 判定贴上稳定规则身份。

    只记不判:``allowed`` 由调用方用自己的谓词(``can_read`` / ``can_write``)算好传进来,
    本函数不重新做一次判定,也不得改判(§0.6 单一真相源 + 计量绝不改判)。
    多问一次 ``is_denied`` 只为分清"命中 deny 矩阵"与"没被规则覆盖"两种拦截身份 ——
    这是对照程序 ``risk_rule_id`` 那一维在本仓的等价物,不是新的判定面。
    """
    rule_id, decision = classify_acl(
        denied=policy.is_denied(path), allowed=allowed, intent=intent
    )
    record_decision(rule_id, CATEGORY_FILE, decision, backend=backend)


def validate_command_paths(
    policy: SandboxPolicy,
    argv: Sequence[str],
    *,
    cwd: str | None = None,
    backend: str = "none",
) -> list[str]:
    """启动前策略校验,返回违规描述列表(空 = 通过)。

    校验面:argv 各 token 的路径(含写意图 flag 的值按写入校验)与 cwd 读权限。

    判定结果与加计量之前逐条相同(返回值一字不变);新增的只是每个判定同一批落一枚
    计数(§5e-3「量与拦同批」)。成对对照用例见
    ``tests/test_sandbox_block_metrics.py``:开档与关档各跑一遍,断言 violations 相等。
    """
    violations: list[str] = []
    pending_write = False
    for token in argv:
        t = str(token)
        flag_head = t.split("=", 1)[0]
        if flag_head in _WRITE_INTENT_FLAGS:
            pending_write = True
            if "=" in t:
                value = t.split("=", 1)[1]
                allowed = policy.can_write(value)
                _record_acl_probe(policy, value, "write", allowed=allowed, backend=backend)
                if not allowed:
                    violations.append(f"写入越权: {t}")
                pending_write = False
            continue
        if _looks_like_path(t):
            if pending_write:
                allowed = policy.can_write(t)
                _record_acl_probe(policy, t, "write", allowed=allowed, backend=backend)
                if not allowed:
                    violations.append(f"写入越权: {t}")
            else:
                allowed = policy.can_read(t)
                _record_acl_probe(policy, t, "read", allowed=allowed, backend=backend)
                if not allowed:
                    violations.append(f"读取越权: {t}")
        pending_write = False
    if cwd is not None:
        allowed_cwd = policy.can_read(cwd)
        _record_acl_probe(policy, cwd, "read", allowed=allowed_cwd, backend=backend)
        if not allowed_cwd:
            violations.append(f"读取越权: cwd={cwd}")
    return violations


class WinJobBackend:
    """Windows 后端:Job Object 限额 + 受限令牌 + CREATE_SUSPENDED→assign→resume。"""

    backend_name = BACKEND_WIN_JOB

    def __init__(self, policy: SandboxPolicy) -> None:
        self.policy = policy

    @staticmethod
    def check_available() -> None:
        """非 Windows 平台抛 CapabilityMissingError。"""
        _require_windows()

    def run(
        self,
        argv: Sequence[str],
        cwd: str = ".",
        env: Mapping[str, str] | None = None,
    ) -> ExecResult:
        """在 Job Object + 受限令牌内执行 argv(不抛 CalledProcessError)。

        Raises:
            SandboxError: argv 为空、路径越权或 Win32 API 失败。
        """
        self.check_available()
        cmd = [str(a) for a in argv]
        if not cmd:
            record_block(RULE_PROCESS_ARGV_EMPTY, CATEGORY_PROCESS, backend=self.backend_name)
            raise SandboxError("argv 不能为空")
        violations = validate_command_paths(self.policy, cmd, cwd=cwd, backend=self.backend_name)
        if violations:
            record_block(
                RULE_PROCESS_PATH_VIOLATION_BLOCK, CATEGORY_PROCESS, backend=self.backend_name
            )
            raise SandboxError("命令路径越权: " + "; ".join(violations))
        # 白名单过滤一切环境来源(继承 + 调用方传入),仅系统必需变量豁免。
        # worker 请求级 env 在 build_child_env 的 extra 位合并(即 guarded_child_env 之前),
        # 并先剥离宿主凭据继承键。护栏不是沙箱(同 OS 用户仍可绕过绝对路径)。
        merged_env: dict[str, str] = scrub_worker_env({**os.environ, **(env or {})})
        child_env, guard = guarded_child_env(
            build_child_env(self.policy, merged_env, extra=worker_env_overrides()), cmd[0]
        )
        start = time.monotonic()
        timed_out = False
        job = WinJob.create()
        tmpdir = ""
        acl_guard: WindowsPathAclGuard | None = None
        try:
            job.set_limits(self.policy, kill_on_close=True)
            tmpdir = tempfile.mkdtemp(prefix="ihui_osbox_")
            out_path = os.path.join(tmpdir, "stdout.bin")
            err_path = os.path.join(tmpdir, "stderr.bin")
            out_fd = os.open(out_path, os.O_RDWR | os.O_CREAT | os.O_TRUNC)
            err_fd = os.open(err_path, os.O_RDWR | os.O_CREAT | os.O_TRUNC)
            in_fd = os.open(os.devnull, os.O_RDONLY)
            proc_handle = 0
            thread_handle = 0
            token = 0
            try:
                write_sids: list[str] | None = None
                if self.policy.per_path_acl and self.policy.restrict_token:
                    acl_guard = WindowsPathAclGuard(self.policy)
                    write_sids = acl_guard.materialize()
                    write_sids.append(acl_guard.add_temp_dir(tmpdir))
                token = (
                    create_restricted_token(write_sids=write_sids)
                    if self.policy.restrict_token
                    else 0
                )
                proc_handle, thread_handle, _pid = self._spawn(
                    cmd, cwd, child_env, (in_fd, out_fd, err_fd), token,
                )
                if proc_handle == 0 and token:
                    # 2026-10-31 安全强化第 10 批 R4:fail-closed —— 受限令牌下
                    # CreateProcessW 失败即拒绝执行。原实现回退原始令牌重试(仅
                    # stderr 标记 token_degraded):令牌降权是档位声明的安全边界,
                    # 降权后跑不起来就按未降权身份跑 = 沙箱失效静默降级(fail-open)。
                    # 受限令牌创建成功但 spawn 失败,通常是档位约束与命令不兼容
                    # → 显式报错让调用方换档,绝不悄悄放开权限。
                    close_win_handle(token)
                    token = 0
                    raise WinApiError(
                        "受限令牌下 CreateProcessW 失败:档位要求令牌降权,"
                        "降权后无法启动该命令(fail-closed,不回退原始令牌)",
                        winerror=_winerr(),
                    )
                if proc_handle == 0:
                    raise WinApiError("CreateProcessW 失败", winerror=_winerr())
                job.assign(proc_handle)
                ret = _kernel32().ResumeThread(ctypes.c_void_p(thread_handle))
                if ret == THREAD_RESUME_FAILED:
                    raise WinApiError("ResumeThread 失败", winerror=_winerr())
                wait = _kernel32().WaitForSingleObject(
                    ctypes.c_void_p(proc_handle), int(self.policy.timeout_s * 1000)
                )
                if wait == WAIT_TIMEOUT:
                    timed_out = True
                    # 超时退出码与 Linux/Rust 后端统一为 124，避免同一次超时在
                    # Windows 上返回 1、在 Linux 上返回 124，调用方难以判定。
                    _kernel32().TerminateProcess(ctypes.c_void_p(proc_handle), 124)
                    _kernel32().WaitForSingleObject(ctypes.c_void_p(proc_handle), 5000)
                exit_code = self._exit_code(proc_handle)
            finally:
                if thread_handle:
                    close_win_handle(thread_handle)
                if proc_handle:
                    close_win_handle(proc_handle)
                if token:
                    close_win_handle(token)
                for fd in (in_fd, out_fd, err_fd):
                    with suppress(OSError):
                        os.close(fd)
            stdout_text = self._read_file(out_path)
            stderr_text = self._read_file(err_path)
            if acl_guard is not None:
                cleanup_failures = acl_guard.dispose()
                acl_guard = None
                if cleanup_failures:
                    stderr_text = (
                        stderr_text
                        + "\n[acl-cleanup-failed] "
                        + "; ".join(cleanup_failures)
                    )
            killed = (not timed_out) and self._killed_by_limit(exit_code, stderr_text)
            return ExecResult(
                cmd=cmd,
                returncode=exit_code,
                stdout=stdout_text,
                stderr=stderr_text,
                duration_ms=(time.monotonic() - start) * 1000,
                backend=self.backend_name,
                timed_out=timed_out,
                killed_by_limit=killed,
                guard=guard,
            )
        finally:
            # 关闭 job:kill_on_close 保证残留(孙)进程一并死亡
            job.close()
            if acl_guard is not None:
                # 异常路径:ACL 授予已发生,必须尝试回收;回收失败不掩盖原异常。
                with suppress(Exception):
                    acl_guard.dispose()
            if tmpdir:
                import shutil
                shutil.rmtree(tmpdir, ignore_errors=True)

    def _spawn(
        self,
        argv: Sequence[str],
        cwd: str,
        env: Mapping[str, str],
        std_fds: tuple[int, int, int],
        token: int,
    ) -> tuple[int, int, int]:
        """CREATE_SUSPENDED 创建进程,返回 (hProcess, hThread, pid)。

        token 非零时走 CreateProcessAsUserW(受限主令牌,子进程真实继承降权);
        否则走 CreateProcessW。失败返回 (0, 0, 0) 由调用方判定降级/报错。
        """
        import msvcrt
        k32 = _kernel32()
        a32 = _advapi32()
        exe = _resolve_executable(argv, cwd)
        path_plan = admit_engine_path(exe)
        if path_plan["disposition"] != "admitted":
            raise SandboxError(f"引擎路径{path_plan['reason']}")
        cmdline_buf = ctypes.create_unicode_buffer(build_windows_command_line(argv))
        si = STARTUPINFOW()
        si.cb = ctypes.sizeof(STARTUPINFOW)
        si.dwFlags = STARTF_USESTDHANDLES
        si.lpDesktop = "Winsta0\\Default"  # 受限令牌下必须显式指定桌面
        if sys.platform != "win32":  # pragma: no cover - Windows-only 路径
            raise RuntimeError("Windows-only")
        si.hStdInput = msvcrt.get_osfhandle(std_fds[0])
        si.hStdOutput = msvcrt.get_osfhandle(std_fds[1])
        si.hStdError = msvcrt.get_osfhandle(std_fds[2])
        for h in (si.hStdInput, si.hStdOutput, si.hStdError):
            _make_handle_inheritable(int(h))
        pi = PROCESS_INFORMATION()
        flags = CREATE_SUSPENDED | (CREATE_UNICODE_ENVIRONMENT if env else 0)
        abs_cwd = os.path.abspath(cwd or ".")
        if token:
            ok = a32.CreateProcessAsUserW(
                ctypes.c_void_p(token),
                exe,
                ctypes.cast(cmdline_buf, ctypes.c_wchar_p),
                None,
                None,
                1,  # bInheritHandles
                flags,
                _build_env_block(env),
                abs_cwd,
                ctypes.byref(si),
                ctypes.byref(pi),
            )
        else:
            ok = k32.CreateProcessW(
                exe,
                ctypes.cast(cmdline_buf, ctypes.c_wchar_p),
                None,
                None,
                1,  # bInheritHandles
                flags,
                _build_env_block(env),
                abs_cwd,
                ctypes.byref(si),
                ctypes.byref(pi),
            )
        if not ok:
            return (0, 0, 0)
        return (int(pi.hProcess or 0), int(pi.hThread or 0), int(pi.dwProcessId))

    @staticmethod
    def _exit_code(process_handle: int) -> int:
        code = ctypes.c_uint32(0)
        if not _kernel32().GetExitCodeProcess(ctypes.c_void_p(process_handle), ctypes.byref(code)):
            raise WinApiError("GetExitCodeProcess 失败", winerror=_winerr())
        value = int(code.value)
        return value - 0x100000000 if value > 0x7FFFFFFF else value

    @staticmethod
    def _read_file(path: str) -> str:
        try:
            with open(path, "rb") as fh:
                return fh.read().decode("utf-8", errors="replace")
        except OSError:
            return ""

    @staticmethod
    def _killed_by_limit(exit_code: int, stderr_text: str) -> bool:
        """限额触发判定:NTSTATUS 强杀码,或子进程因提交上限抛 MemoryError。"""
        if (exit_code & 0xFFFFFFFF) in _JOB_KILL_CODES:
            return True
        return exit_code != 0 and "MemoryError" in stderr_text


# ============================================================
# Linux 后端:Landlock ABI v4 + bwrap + rlimit 回退链
# ============================================================

# Landlock ABI v4 文件系统访问位(内核 uapi 顺序)
LANDLOCK_ACCESS_FS_EXECUTE = 1 << 0
LANDLOCK_ACCESS_FS_WRITE_FILE = 1 << 1
LANDLOCK_ACCESS_FS_READ_FILE = 1 << 2
LANDLOCK_ACCESS_FS_READ_DIR = 1 << 3
LANDLOCK_ACCESS_FS_REMOVE_DIR = 1 << 4
LANDLOCK_ACCESS_FS_REMOVE_FILE = 1 << 5
LANDLOCK_ACCESS_FS_MAKE_CHAR = 1 << 6
LANDLOCK_ACCESS_FS_MAKE_DIR = 1 << 7
LANDLOCK_ACCESS_FS_MAKE_REG = 1 << 8
LANDLOCK_ACCESS_FS_MAKE_SOCK = 1 << 9
LANDLOCK_ACCESS_FS_MAKE_FIFO = 1 << 10
LANDLOCK_ACCESS_FS_MAKE_BLOCK = 1 << 11
LANDLOCK_ACCESS_FS_MAKE_SYM = 1 << 12
LANDLOCK_ACCESS_FS_REFER = 1 << 13        # ABI v2+
LANDLOCK_ACCESS_FS_TRUNCATE = 1 << 14     # ABI v3+

LANDLOCK_READ_MASK = (
    LANDLOCK_ACCESS_FS_EXECUTE | LANDLOCK_ACCESS_FS_READ_FILE | LANDLOCK_ACCESS_FS_READ_DIR
)
LANDLOCK_WRITE_MASK = (
    LANDLOCK_ACCESS_FS_WRITE_FILE | LANDLOCK_ACCESS_FS_REMOVE_DIR
    | LANDLOCK_ACCESS_FS_REMOVE_FILE | LANDLOCK_ACCESS_FS_MAKE_CHAR
    | LANDLOCK_ACCESS_FS_MAKE_DIR | LANDLOCK_ACCESS_FS_MAKE_REG
    | LANDLOCK_ACCESS_FS_MAKE_SOCK | LANDLOCK_ACCESS_FS_MAKE_FIFO
    | LANDLOCK_ACCESS_FS_MAKE_BLOCK | LANDLOCK_ACCESS_FS_MAKE_SYM
    | LANDLOCK_ACCESS_FS_REFER | LANDLOCK_ACCESS_FS_TRUNCATE
)
# ABI v4 网络访问位
LANDLOCK_ACCESS_NET_BIND_TCP = 1 << 0
LANDLOCK_ACCESS_NET_CONNECT_TCP = 1 << 1

LANDLOCK_RULE_PATH_BENEATH = 1
#: ABI v4 的 landlock_ruleset_attr 尺寸:handled_access_fs(u64) + handled_access_net(u64)
LANDLOCK_RULESET_ATTR_SIZE_V4 = 16
#: landlock_path_beneath_attr 尺寸:allowed_access(u64) + parent_fd(i32),packed=12
LANDLOCK_PATH_BENEATH_SIZE = 12


def landlock_fs_access_mask(policy: SandboxPolicy) -> int:
    """ruleset 需要接管的 FS 访问位集合(按策略是否限制读/写推导)。"""
    mask = 0
    if policy.readable_paths:
        mask |= LANDLOCK_READ_MASK
    if policy.writable_paths:
        mask |= LANDLOCK_WRITE_MASK
    return mask


def landlock_net_access_mask(policy: SandboxPolicy) -> int:
    """ruleset 需要接管的网络访问位:allow_network 时不接管(0 = 不受 landlock 约束)。"""
    return 0 if policy.allow_network else (
        LANDLOCK_ACCESS_NET_BIND_TCP | LANDLOCK_ACCESS_NET_CONNECT_TCP
    )


def landlock_ruleset_attr_bytes(policy: SandboxPolicy) -> bytes:
    """构造 ABI v4 ``struct landlock_ruleset_attr`` 字节(小端,供 syscall 传入)。"""
    return struct.pack("<QQ", landlock_fs_access_mask(policy), landlock_net_access_mask(policy))


def landlock_path_beneath_bytes(allowed_access: int, parent_fd: int) -> bytes:
    """构造 ``struct landlock_path_beneath_attr`` 12 字节(packed)。"""
    return struct.pack("<Qi", allowed_access, parent_fd)


def landlock_rules_bytes(
    policy: SandboxPolicy,
    fds: Mapping[str, int],
) -> list[tuple[int, bytes]]:
    """按策略与已 open 的目录 fd 表生成 path_beneath 规则序列。

    返回 ``[(LANDLOCK_RULE_PATH_BENEATH, 12字节), ...]``;writable 目录获得
    read|write 全掩码,readable 目录仅读掩码;fds 中缺失的路径跳过。
    """
    rules: list[tuple[int, bytes]] = []
    seen: set[str] = set()
    for path in policy.readable_paths:
        norm = _normalize_path(path)
        if norm in seen or norm not in fds:
            continue
        seen.add(norm)
        rules.append((
            LANDLOCK_RULE_PATH_BENEATH,
            landlock_path_beneath_bytes(LANDLOCK_READ_MASK, fds[norm]),
        ))
    for path in policy.writable_paths:
        norm = _normalize_path(path)
        if norm not in fds:
            continue
        rules.append((
            LANDLOCK_RULE_PATH_BENEATH,
            landlock_path_beneath_bytes(LANDLOCK_READ_MASK | LANDLOCK_WRITE_MASK, fds[norm]),
        ))
    return rules


def build_bwrap_argv(
    policy: SandboxPolicy,
    argv: Sequence[str],
    env: Mapping[str, str] | None = None,
) -> list[str]:
    """构造 bubblewrap 命令行前缀(含策略绑定),末尾 ``--`` 接真实 argv。

    映射规则:readable → ``--ro-bind``;writable → ``--bind``;denied → ``--tmpfs``
    (遮蔽);deny 网络 → ``--unshare-all`` 且不加 ``--share-net``;
    env 白名单 → ``--clearenv`` + ``--setenv``。
    """
    args: list[str] = ["bwrap", "--die-with-parent", "--new-session", "--unshare-all"]
    if policy.allow_network:
        args.append("--share-net")
    args.extend(["--dev", "/dev", "--proc", "/proc"])
    for path in policy.readable_paths:
        p = _normalize_path(path)
        args.extend(["--ro-bind", p, p])
    for path in policy.writable_paths:
        p = _normalize_path(path)
        args.extend(["--bind", p, p])
    for path in policy.denied_paths:
        p = _normalize_path(path)
        args.extend(["--tmpfs", p])
    if policy.env_whitelist:
        args.append("--clearenv")
        source: Mapping[str, str] = env if env is not None else os.environ
        for key in policy.env_whitelist:
            value = source.get(key)
            if value is not None:
                args.extend(["--setenv", key, value])
    args.append("--")
    args.extend(str(a) for a in argv)
    return args


def rlimit_spec(policy: SandboxPolicy) -> list[tuple[str, int, int]]:
    """rlimit 回退层:(资源名, soft, hard) 列表。

    - RLIMIT_AS ← memory_mb(字节)
    - RLIMIT_CPU ← cpu_seconds(soft=上限,hard=+1 宽限)
    - RLIMIT_NPROC ← max_processes
    """
    return [
        ("RLIMIT_AS", policy.memory_mb * 1024 * 1024, policy.memory_mb * 1024 * 1024),
        ("RLIMIT_CPU", policy.cpu_seconds, policy.cpu_seconds + 1),
        ("RLIMIT_NPROC", policy.max_processes, policy.max_processes),
    ]


def make_rlimit_preexec(policy: SandboxPolicy) -> Callable[[], None]:
    """生成 subprocess.preexec_fn:在 fork 后 exec 前应用 setrlimit 链。

    Raises:
        CapabilityMissingError: 非 POSIX 平台(resource 模块不可用)。
    """
    if sys.platform == "win32":
        raise CapabilityMissingError("rlimit 回退链仅在 POSIX 可用")

    def _apply() -> None:
        import resource
        for name, soft, hard in rlimit_spec(policy):
            resource.setrlimit(getattr(resource, name), (soft, hard))

    return _apply


def linux_strategy_chain() -> tuple[str, ...]:
    """Linux 隔离能力回退顺序(强 → 弱):landlock → bwrap → rlimit。"""
    return ("landlock", "bwrap", "rlimit")


class LinuxSandboxBackend:
    """Linux 后端:bwrap(若安装)+ rlimit preexec;landlock 构造层供内核集成。"""

    backend_name = BACKEND_LINUX_BWRAP

    def __init__(self, policy: SandboxPolicy) -> None:
        self.policy = policy

    @staticmethod
    def check_available() -> None:
        """非 Linux 平台抛 CapabilityMissingError。"""
        if not sys.platform.startswith("linux"):
            raise CapabilityMissingError("linux_bwrap 需要 Linux 平台")

    def run(
        self,
        argv: Sequence[str],
        cwd: str = ".",
        env: Mapping[str, str] | None = None,
    ) -> ExecResult:
        """bwrap 前缀(可用时)+ argv,preexec 应用 rlimit;超时由 policy.timeout_s 控制。"""
        self.check_available()
        import shutil
        cmd = [str(a) for a in argv]
        if not cmd:
            record_block(RULE_PROCESS_ARGV_EMPTY, CATEGORY_PROCESS, backend=self.backend_name)
            raise SandboxError("argv 不能为空")
        violations = validate_command_paths(self.policy, cmd, cwd=cwd, backend=self.backend_name)
        if violations:
            record_block(
                RULE_PROCESS_PATH_VIOLATION_BLOCK, CATEGORY_PROCESS, backend=self.backend_name
            )
            raise SandboxError("命令路径越权: " + "; ".join(violations))
        # worker 请求级 env:bwrap 侧把白名单键并入策略白名单(值来自请求 env),
        # child_env 侧走 build_child_env 的 extra(guarded_child_env 之前)。护栏不是沙箱。
        _worker_env = worker_env_overrides()
        _bwrap_policy = self.policy
        if _worker_env:
            _extra_keys = [k for k in _worker_env if k not in self.policy.env_whitelist]
            _bwrap_policy = replace(
                self.policy, env_whitelist=[*self.policy.env_whitelist, *_extra_keys]
            )
        full = (
            build_bwrap_argv(_bwrap_policy, cmd, {**(env or {}), **_worker_env})
            if shutil.which("bwrap")
            else list(cmd)
        )
        merged_env: dict[str, str] = scrub_worker_env({**os.environ, **(env or {})})
        child_env, guard = guarded_child_env(
            build_child_env(self.policy, merged_env, extra=_worker_env), cmd[0]
        )
        start = time.monotonic()
        timed_out = False
        try:
            proc = subprocess.run(
                full, cwd=cwd, capture_output=True, timeout=self.policy.timeout_s,
                env=child_env, preexec_fn=make_rlimit_preexec(self.policy), check=False,
            )
            returncode: int = int(proc.returncode)
            stdout_b: bytes = proc.stdout or b""
            stderr_b: bytes = proc.stderr or b""
        except subprocess.TimeoutExpired as e:
            timed_out = True
            returncode = -9
            stdout_b = e.stdout if isinstance(e.stdout, bytes) else b""
            stderr_b = e.stderr if isinstance(e.stderr, bytes) else b""
        return ExecResult(
            cmd=full,
            returncode=returncode,
            stdout=stdout_b.decode("utf-8", errors="replace"),
            stderr=stderr_b.decode("utf-8", errors="replace"),
            duration_ms=(time.monotonic() - start) * 1000,
            backend=self.backend_name,
            timed_out=timed_out,
            guard=guard,
        )


# ============================================================
# macOS 后端:Seatbelt .sb profile 生成器
# ============================================================

_SEATBELT_BASE_ALLOW = """\
(version 1)
(deny default)
(allow process*)
(allow signal (target same-sandbox))
(allow process-fork)
(allow file-read-metadata)
(allow file-test-existence)
(allow sysctl-read)
(allow mach-lookup)
(allow ipc-posix-shm)
(allow file-ioctl)"""


def _sb_quote(text: str) -> str:
    """Seatbelt 字符串转义(反斜杠与双引号)。"""
    return text.replace("\\", "\\\\").replace('"', '\\"')


def seatbelt_profile(policy: SandboxPolicy) -> str:
    """生成 Seatbelt ``.sb`` profile 文本(sandbox-exec -p 直接可用)。

    结构:deny default → 基础允许 → 网络 allow/deny → readable ``file-read*``
    subpath → writable ``file-write*`` subpath → denied 显式 deny(最后声明,
    Seatbelt 后写规则优先)。readable 为空 = 全盘可读(仅 denied 生效)。
    """
    lines: list[str] = [_SEATBELT_BASE_ALLOW]
    if policy.allow_network:
        lines.append("(allow network*)")
    else:
        lines.append("(deny network*)")
    if not policy.readable_paths:
        lines.append('(allow file-read* (subpath "/"))')
    for path in policy.readable_paths:
        p = _sb_quote(_normalize_path(path))
        lines.append(f'(allow file-read* (subpath "{p}"))')
    for path in policy.writable_paths:
        p = _sb_quote(_normalize_path(path))
        lines.append(f'(allow file-write* (subpath "{p}"))')
    for path in policy.denied_paths:
        p = _sb_quote(_normalize_path(path))
        lines.append(f'(deny file-read* (subpath "{p}"))')
        lines.append(f'(deny file-write* (subpath "{p}"))')
    return "\n".join(lines) + "\n"


def seatbelt_argv(policy: SandboxPolicy, argv: Sequence[str]) -> list[str]:
    """sandbox-exec 包装 argv:[sandbox-exec, -p, <profile>, *argv]。"""
    return ["sandbox-exec", "-p", seatbelt_profile(policy), *[str(a) for a in argv]]


class MacSeatbeltBackend:
    """macOS 后端:sandbox-exec -p <seatbelt profile> 包装执行。"""

    backend_name = BACKEND_MAC_SEATBELT

    def __init__(self, policy: SandboxPolicy) -> None:
        self.policy = policy

    @staticmethod
    def check_available() -> None:
        """非 darwin 平台抛 CapabilityMissingError。"""
        if sys.platform != "darwin":
            raise CapabilityMissingError("mac_seatbelt 需要 macOS(darwin)平台")

    def run(
        self,
        argv: Sequence[str],
        cwd: str = ".",
        env: Mapping[str, str] | None = None,
    ) -> ExecResult:
        """seatbelt_argv 包装 + subprocess 执行(rlimit 补充资源限额)。"""
        self.check_available()
        cmd = [str(a) for a in argv]
        if not cmd:
            record_block(RULE_PROCESS_ARGV_EMPTY, CATEGORY_PROCESS, backend=self.backend_name)
            raise SandboxError("argv 不能为空")
        violations = validate_command_paths(self.policy, cmd, cwd=cwd, backend=self.backend_name)
        if violations:
            record_block(
                RULE_PROCESS_PATH_VIOLATION_BLOCK, CATEGORY_PROCESS, backend=self.backend_name
            )
            raise SandboxError("命令路径越权: " + "; ".join(violations))
        full = seatbelt_argv(self.policy, cmd)
        start = time.monotonic()
        timed_out = False
        try:
            proc = subprocess.run(
                full, cwd=cwd, capture_output=True, timeout=self.policy.timeout_s,
                preexec_fn=make_rlimit_preexec(self.policy), check=False,
            )
            returncode: int = int(proc.returncode)
            stdout_b: bytes = proc.stdout or b""
            stderr_b: bytes = proc.stderr or b""
        except subprocess.TimeoutExpired as e:
            timed_out = True
            returncode = -9
            stdout_b = e.stdout if isinstance(e.stdout, bytes) else b""
            stderr_b = e.stderr if isinstance(e.stderr, bytes) else b""
        return ExecResult(
            cmd=full,
            returncode=returncode,
            stdout=stdout_b.decode("utf-8", errors="replace"),
            stderr=stderr_b.decode("utf-8", errors="replace"),
            duration_ms=(time.monotonic() - start) * 1000,
            backend=self.backend_name,
            timed_out=timed_out,
        )


# ============================================================
# 统一入口:SandboxHandle
# ============================================================

_BACKENDS: dict[str, type[Any]] = {
    BACKEND_WIN_JOB: WinJobBackend,
    BACKEND_LINUX_BWRAP: LinuxSandboxBackend,
    BACKEND_MAC_SEATBELT: MacSeatbeltBackend,
}


class SandboxHandle:
    """沙箱句柄:绑定策略与后端,``run(cmd) -> ExecResult``。"""

    def __init__(self, policy: SandboxPolicy, backend: str | None = None) -> None:
        self.policy = policy
        # 后端实现有多种形态（Rust 影子 / 平台原生），统一按 Any 收口；
        # 注解只写这一次，下面两条分支只赋值（重复注解会触发 mypy no-redef）。
        self._impl: Any
        requested = os.environ.get("IHUI_OS_SANDBOX_BACKEND", "").strip().lower()
        if backend is None and requested in {"rust", "rust_shadow"}:
            # 延迟导入：os_sandbox_rust 反向依赖本模块的 Policy/ExecResult。
            from app.services import os_sandbox_rust as rust_sandbox

            self.backend = rust_sandbox.backend_name()
            self._impl = rust_sandbox.build_impl(
                policy, shadow=requested == "rust_shadow"
            )
            return
        self.backend = backend or get_default_backend()
        if self.backend not in _BACKENDS:
            raise CapabilityMissingError(f"未知沙箱后端: {self.backend}")
        self._impl = _BACKENDS[self.backend](policy)

    def run(
        self,
        cmd: str | Sequence[str],
        cwd: str = ".",
        env: Mapping[str, str] | None = None,
    ) -> ExecResult:
        """执行命令:str 按平台 shlex 拆分(Windows 用 posix=False 保留反斜杠)。"""
        if isinstance(cmd, str):
            argv = shlex.split(cmd, posix=sys.platform != "win32")
        else:
            argv = [str(a) for a in cmd]
        return cast("ExecResult", self._impl.run(argv, cwd=cwd, env=env))
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
