# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""沙箱执行器 — 对齐 Hermes Agent 的 6 种执行后端。

Local:本地 subprocess,白黑名单 + 超时
Docker:通过 docker run 命令在容器内执行(不装 docker SDK,用 subprocess 调 docker CLI)
SSH:通过 ssh 命令在远程主机执行(不装 paramiko,用 subprocess 调 ssh CLI)
Modal:Modal 无服务器后端,通过 httpx 调 Modal HTTP API(不装 modal-python SDK)
Daytona:Daytona 云开发环境后端,通过 httpx 调 Daytona HTTP API(不装 daytona-sdk)
Singularity:HPC 集群后端,通过 subprocess 调 singularity CLI(类似 docker)
"""

import asyncio
import contextlib
import logging
import os
import re
import shlex
import sys
import time
from dataclasses import dataclass

import httpx

from app.core.bounded_ttl_store import BoundedTtlDict

logger = logging.getLogger(__name__)


def _exec_shell_detect_enabled_from_env() -> bool:
    """批58 接线(遵循统一工程规范):经 shell_detect 派生执行 argv。

    2026-12-05 第十二批**维持默认 off**:实测派生 argv
    ``['cmd.exe', '/c', 'python -c "print(42)"']`` 走 create_subprocess_exec 后
    rc=0 但 stdout 为空(Windows 参数转义把内层引号吃掉),而
    create_subprocess_shell 能正常输出 42 —— 不等价,且会让带引号的命令静默丢输出。
    处置档见 capability_matrix 的 hold-compat。修好转义后才谈放量。
    """
    return os.environ.get("EXEC_SHELL_DETECT_ENABLED", "false").strip().lower() in (
        "on", "1", "true", "yes",
    )


def _exec_capture_policy_enabled_from_env() -> bool:
    """批58 接线(遵循统一工程规范):输出捕获策略档位。

    2026-12-05 第十二批:默认 **on**。默认档 shell_tool 的上限是 1MiB
    (EXEC_OUTPUT_MAX_BYTES),正常命令输出远低于此、逐字节不变;只有输出
    异常膨胀时才截断并追加「输出已按捕获策略截断」标记,防一次性输出撑爆
    上下文与内存。显式 set false 即回滚到不截断。
    """
    return os.environ.get("EXEC_CAPTURE_POLICY_ENABLED", "true").strip().lower() in (
        "on", "1", "true", "yes",
    )


def _derive_windows_exec_args(command: str) -> list[str] | None:
    """Windows 下经 shell_detect 派生显式执行 argv;off 或派生失败返回 None。

    返回 None 时调用方回落 create_subprocess_shell,保证 off 路径与现状逐字节等价;
    任何异常均降级返回 None(绝不阻塞命令执行)。
    """
    if not _exec_shell_detect_enabled_from_env():
        return None
    try:
        from app.core.shell_detect import (
            ShellType,
            derive_exec_args,
            detect_shell_type,
            find_shell,
        )

        shell_path = find_shell(ShellType.Cmd) or os.environ.get("COMSPEC") or "cmd.exe"
        shell_type = detect_shell_type(shell_path)
        argv = derive_exec_args(shell_type, shell_path, command)
        return argv if argv else None
    except Exception as e:  # noqa: BLE001 - 派生失败降级回落现状
        logger.warning("shell_detect 派生失败(回落 create_subprocess_shell): %s", e)
        return None


def _apply_exec_capture_policy(stdout: str, stderr: str) -> tuple[str, str]:
    """按 ExecCapturePolicy 档位对输出施加保留上限(仅 on 时调用)。

    未配置上限或档位无上限时原样返回;异常降级原样返回(绝不吞掉输出)。
    """
    try:
        from app.core.exec_params import ExecCapturePolicy

        raw = os.environ.get("EXEC_CAPTURE_POLICY", ExecCapturePolicy.SHELL_TOOL.value)
        policy = ExecCapturePolicy(raw.strip())
        cap = policy.retained_bytes_cap()
        if cap is None:
            return stdout, stderr
        if len(stdout) > cap:
            stdout = stdout[:cap] + "\n…[输出已按捕获策略截断]"
        if len(stderr) > cap:
            stderr = stderr[:cap] + "\n…[输出已按捕获策略截断]"
        return stdout, stderr
    except Exception as e:  # noqa: BLE001 - 策略应用失败降级原样返回
        logger.warning("输出捕获策略应用失败(降级原样返回): %s", e)
        return stdout, stderr


class SandboxError(Exception):
    """沙箱安全异常(灾难性命令拦截,2026-07-22 立)。"""


# ===========================================================================
# G-212 第十一批(2026-10-22):沙箱默认严档(safe by default)
# ---------------------------------------------------------------------------
# 立项依据(改动前现读):本模块 ``execute()`` 的缺省值是「local + timeout=60
# + workdir="." + 继承整份 os.environ」,且没有档位名、没有超时上限、没有网络
# 开关;``_execute_local`` 只要首 token 在白名单内就会把宿主环境原样交给子进程。
# 于是"未配置"等于"最宽松":网络可达(白名单里的 python/node/pytest 都能发请求)、
# 写路径等于调用方给的任意 workdir、子进程能读到宿主全部密钥。
#
# 严档语义(缺省即此档,不需要任何配置):
#   - network: 拒绝;显式请求 allow_network=True 在严档下直接拒绝执行;
#   - timeout: 必须是正整数秒,且被压到 60s 上限(超出部分截断并留审计日志);
#   - workdir: 必须落在服务端工作区根(MCP_WORKSPACE_ROOTS,缺省=进程 cwd)内;
#   - env: 只给系统运行时必需的少量变量 + 调用方显式传入的 env,不再整份继承;
#   - 命令: 沿用下方 _ALLOWED_PREFIXES 白名单与 _DANGEROUS_PATTERNS 黑名单。
#
# 放宽通道(必须显式 opt-in):环境变量 ``SANDBOX_EXEC_TIER=relaxed``。选了
# relaxed 会打印一条 WARNING 审计日志(含档位名);档位值拼错/未知一律
# fail-closed 抛 SandboxError,**不回退**到严档、也不猜。
# ===========================================================================

SANDBOX_TIER_STRICT = "strict"
SANDBOX_TIER_WORKSPACE = "workspace"
SANDBOX_TIER_RELAXED = "relaxed"
DEFAULT_SANDBOX_TIER = SANDBOX_TIER_STRICT
#: 唯一的放宽开关名(取值: strict / workspace / relaxed;空/未设置 = strict)
SANDBOX_TIER_ENV = "SANDBOX_EXEC_TIER"
#: 严档超时上限(秒)。既有调用方缺省 timeout=60,故取 60 不改变既有基线。
STRICT_TIMEOUT_CEILING_S = 60
#: 工作区档超时上限(秒):安全面与严档一致,仅给工作区内较长命令(测试/构建)
#: 留出中间预算;不放开网络 / 宿主环境 / 根外 workdir。
WORKSPACE_TIMEOUT_CEILING_S = 180
#: 放宽档超时上限(秒),仍须显式 opt-in 才生效。
RELAXED_TIMEOUT_CEILING_S = 3600


@dataclass(frozen=True)
class SandboxExecutionProfile:
    """执行档位:只由服务端配置决定,调用方参数只能在档位内收窄。"""

    tier: str
    allow_network: bool
    full_env: bool
    allow_unconfined_workdir: bool
    timeout_ceiling_s: int


#: 档位登记表(唯一真源)。新增档位必须同时补 tests/test_g212_sandbox_strict_default.py。
SANDBOX_EXECUTION_PROFILES: dict[str, SandboxExecutionProfile] = {
    SANDBOX_TIER_STRICT: SandboxExecutionProfile(
        tier=SANDBOX_TIER_STRICT,
        allow_network=False,
        full_env=False,
        allow_unconfined_workdir=False,
        timeout_ceiling_s=STRICT_TIMEOUT_CEILING_S,
    ),
    SANDBOX_TIER_WORKSPACE: SandboxExecutionProfile(
        tier=SANDBOX_TIER_WORKSPACE,
        allow_network=False,
        full_env=False,
        allow_unconfined_workdir=False,
        timeout_ceiling_s=WORKSPACE_TIMEOUT_CEILING_S,
    ),
    SANDBOX_TIER_RELAXED: SandboxExecutionProfile(
        tier=SANDBOX_TIER_RELAXED,
        allow_network=True,
        full_env=True,
        allow_unconfined_workdir=True,
        timeout_ceiling_s=RELAXED_TIMEOUT_CEILING_S,
    ),
}

#: 严档下允许继承的宿主环境变量:只放系统运行时必需项,不放任何密钥类键。
_STRICT_ENV_ALLOWLIST: tuple[str, ...] = (
    "SYSTEMROOT", "SYSTEMDRIVE", "WINDIR", "COMSPEC", "PATHEXT",
    "PATH", "TEMP", "TMP", "HOME", "USERPROFILE", "LANG", "LC_ALL", "TZ",
    "PYTHONPATH", "PYTHONHOME", "PYTHONIOENCODING", "VIRTUAL_ENV",
)


def resolve_execution_profile(raw: str | None = None) -> SandboxExecutionProfile:
    """档位名 → 档位条目。缺省/空串 = strict;未知值 → SandboxError(fail-closed)。"""
    value = os.environ.get(SANDBOX_TIER_ENV, "") if raw is None else raw
    key = value.strip().lower() if isinstance(value, str) else ""
    if not key:
        return SANDBOX_EXECUTION_PROFILES[DEFAULT_SANDBOX_TIER]
    profile = SANDBOX_EXECUTION_PROFILES.get(key)
    if profile is None:
        raise SandboxError(
            f"未知沙箱执行档位: {value!r};可用档位: "
            f"{sorted(SANDBOX_EXECUTION_PROFILES)} (设置 {SANDBOX_TIER_ENV}=relaxed 才放宽)"
        )
    return profile


# ---------------------------------------------------------------------------
# B1-05 会话级额外可写根侧车(本模块执行面镜像,2026-11-24 立)
# ---------------------------------------------------------------------------
# mcp_server 侧已有一套 (主体, 会话) → 附加目录 的 ContextVar + TTL 登记(准入校验在
# 那一侧);本侧车是执行面的同构镜像:执行链在 call_tool 的 ContextVar 作用域之外
# (自愈链 / 续跑 / 直接调 executor)时,仍能按会话查到已登记的附加根。
#
# 纪律:
# - 注册即生效:register 写入后,同 (主体, 会话) 的判定立即认这些根;
# - 注销即失效:clear 后同一会话再查 ⇒ 空元组,不残留;
# - 续跑需重注册:注册表是进程内有界 TTL 存储,不落库;进程重启 / 跨进程续跑
#   一律从空集开始,不会把上一轮会话的扩权带过来;
# - 只扩不收:静态根内路径不因侧车集变严;侧车集之外仍照旧拒绝;
# - 缺省零行为:不传 session_id ⇒ 不查侧车,合并集与改动前逐字等价。
_SESSION_EXTRA_WRITABLE_ROOTS: BoundedTtlDict = BoundedTtlDict(
    max_keys=5000,
    ttl_seconds=6 * 3600.0,
)


def _session_extra_root_key(user_id: str | None, session_id: str) -> str:
    """(主体, 会话) 复合键:会话 id 是客户端可自报字段,键必须含已验证主体。"""
    return f"{user_id or ''}\x00{session_id}"


def register_session_extra_roots(
    session_id: str,
    dirs: list[str] | tuple[str, ...],
    *,
    user_id: str | None = None,
) -> tuple[str, ...]:
    """注册某会话的额外可写根(覆盖式;注册即生效)。

    路径先做归一化 / 去重 / 空项剔除;准入校验(是否真实目录、是否敏感目录)由
    调用方(mcp_server add_directories)负责,本侧车只做执行面镜像登记。
    """
    if not session_id or not str(session_id).strip():
        raise SandboxError("注册会话附加可写根必须带非空 session_id")
    resolved: list[str] = []
    for raw in dirs:
        text = str(raw).strip()
        if not text:
            continue
        normalized = os.path.abspath(text)
        if normalized not in resolved:
            resolved.append(normalized)
    _SESSION_EXTRA_WRITABLE_ROOTS.set(
        _session_extra_root_key(user_id, str(session_id).strip()), tuple(resolved)
    )
    return tuple(resolved)


def clear_session_extra_roots(session_id: str, *, user_id: str | None = None) -> None:
    """注销某会话的全部附加可写根(注销即失效,不留残根)。"""
    if not session_id:
        return
    _SESSION_EXTRA_WRITABLE_ROOTS.pop(
        _session_extra_root_key(user_id, str(session_id).strip()), None
    )


def get_session_extra_roots(
    session_id: str | None, *, user_id: str | None = None
) -> tuple[str, ...]:
    """读某会话登记的附加根;未注册 / 已过期 / 主体不符 ⇒ 空元组。"""
    if not session_id:
        return ()
    value = _SESSION_EXTRA_WRITABLE_ROOTS.get(
        _session_extra_root_key(user_id, str(session_id).strip()), ()
    )
    return tuple(value) if value else ()


def _workspace_roots() -> list[str]:
    """服务端工作区根:与 mcp_server._get_workspace_roots 同一配置键与解析口径。

    空值(本仓 .env.example 即 ``MCP_WORKSPACE_ROOTS=``)按 config.py 的契约
    "空=用当前工作目录"回落到进程 cwd —— 回落目标仍是服务端自身工作区的有界
    根,不是"放行任意路径";只有显式配置了根目录才按配置收敛。
    """
    # 2026-12-17(P0-1 评测影子沙箱):影子请求里与 mcp_server._get_workspace_roots
    # 同源取影子目录;生产请求 ContextVar 为空 ⇒ 零行为变化。
    from ..core.eval_shadow import workspace_override

    _shadow_root = workspace_override()
    if _shadow_root:
        return [_shadow_root]
    raw = os.environ.get("MCP_WORKSPACE_ROOTS", "") or ""
    roots = [os.path.abspath(root) for root in raw.split(os.pathsep) if root.strip()]
    return roots or [os.path.abspath(os.getcwd())]


def _path_within(path: str, root: str) -> bool:
    """组件级前缀判断(不做字符串 startsWith,防 /work 命中 /workspace-evil)。"""
    path_norm = os.path.normcase(os.path.abspath(path))
    root_norm = os.path.normcase(os.path.abspath(root))
    try:
        relative = os.path.relpath(path_norm, root_norm)
    except ValueError:
        return False
    return relative == "." or (
        not relative.startswith("..") and not os.path.isabs(relative)
    )


def _merge_writable_roots(base_roots: "list[str]", extra_roots: "list[str]") -> list[str]:
    """静态工作区根 ∪ 会话附加目录:去重、保序(先静态后附加)、空项剔除。

    2026-11-23 立(B1-05):两处判据必须同一份合并口径 —— mcp_server 的
    `_validate_path_in_workspace` 早已认会话附加目录(ContextVar),而本模块的
    `_resolve_workdir` 此前只认静态 `MCP_WORKSPACE_ROOTS`,导致同一会话里
    local 后端放行、docker/ssh 后端拒绝。本函数是唯一合并实现。
    """
    merged: list[str] = []
    for root in [*base_roots, *extra_roots]:
        text = str(root).strip()
        if not text:
            continue
        normalized = os.path.abspath(text)
        if normalized not in merged:
            merged.append(normalized)
    return merged


def _resolve_workdir(
    profile: SandboxExecutionProfile,
    workdir: str | None,
    extra_roots: "list[str] | None" = None,
    *,
    session_id: str | None = None,
    user_id: str | None = None,
) -> str:
    """workdir 收敛:严档必须落在工作区根内;放宽档才允许越界(并留审计)。

    `extra_roots` = 该会话经 MCP `add_directories` 追加、且已过准入校验的绝对目录。
    附加集**只做扩、不做收**(与 mcp_server 的两态纪律同源):进程级白名单内的路径
    不因附加集而变严;附加集之外的路径仍照旧拒绝。

    `session_id` / `user_id` = 执行面侧车登记会话(B1-05):传入时把该会话已注册的
    附加根一并并入判定集;不传 ⇒ 不查侧车,行为与改动前逐字等价。
    """
    candidate = os.path.abspath(workdir or ".")
    if profile.allow_unconfined_workdir:
        return candidate
    roots = _merge_writable_roots(_workspace_roots(), extra_roots or [])
    if session_id:
        roots = _merge_writable_roots(
            roots, list(get_session_extra_roots(session_id, user_id=user_id))
        )
    if not any(_path_within(candidate, root) for root in roots):
        raise SandboxError(
            f"workdir 越出服务端工作区根(MCP_WORKSPACE_ROOTS ∪ 会话附加目录): {candidate};"
            f"根集合: {roots}"
        )
    return candidate


def _resolve_timeout(profile: SandboxExecutionProfile, timeout: int) -> int:
    """超时收敛:非法值拒绝执行;超出档位上限时截断并留审计日志。"""
    if isinstance(timeout, bool) or not isinstance(timeout, int) or timeout <= 0:
        raise SandboxError(f"timeout 必须为正整数秒,得到 {timeout!r}")
    if timeout > profile.timeout_ceiling_s:
        logger.warning(
            "sandbox timeout 超出档位上限,已截断 tier=%s ceiling=%ss requested=%ss",
            profile.tier, profile.timeout_ceiling_s, timeout,
        )
        return profile.timeout_ceiling_s
    return timeout


def _strict_child_env(extra: dict[str, str] | None) -> dict[str, str]:
    """严档子进程环境:系统必需变量白名单 + 调用方显式传入的键。"""
    child = {key: os.environ[key] for key in _STRICT_ENV_ALLOWLIST if key in os.environ}
    if extra:
        child.update(extra)
    return child


@dataclass
class SandboxResult:
    """沙箱执行结果。"""
    exit_code: int
    stdout: str
    stderr: str
    duration_ms: float
    backend: str
    timed_out: bool


# 危险字符/操作黑名单(Shell 注入 + 破坏性操作,与 mcp_server._tool_run_command 同源)
_DANGEROUS_PATTERNS = [
    r";\s*\S",
    r"&&\s*\S",
    r"\|\|\s*\S",
    r"\brm\b",
    r"\brmdir\b",
    r"\bmv\b",
    r"\bcp\b",
    r"\bmkdir\b",
    r"\btouch\b",
    r"\bchmod\b",
    r"\bchown\b",
    r"\bcurl\b",
    r"\bwget\b",
    r"\bscp\b",
    r"\bssh\b",
    r"\bdd\b",
    r"\bmkfs\b",
    r"\bshutdown\b",
    r"\breboot\b",
    r"\bkill\b",
    r"\bkillall\b",
    # 2026-12-05:重定向只在「写到真实文件」时危险。丢弃输出的形态(>/dev/null、
    # 2>&1)是只读探查的常态 —— 旧规则 `>\s*` 把它们一并判成命令注入,实测
    # `find . -name x 2>/dev/null` 被 scan_blocked,模型那一轮白费、转去猜路径。
    # 负面前瞻只放行这两类;写真实文件的重定向仍然拦。
    r">(?!\s*/dev/null)(?!\s*&\d)",
    r">>(?!\s*/dev/null)",
    r"<\s*",
    r"\|\s*",
    r"`[^`]*`",
    r"\$\([^)]*\)",
    r"\$\{[^}]*\}",
]

# 命令白名单(与 mcp_server._tool_run_command 同源)
_ALLOWED_PREFIXES = {
    "git", "ls", "cat", "echo", "python", "python3", "node", "npm", "npx",
    "pnpm", "tsc", "ruff", "mypy", "pytest", "find", "grep", "rg", "wc",
    "head", "tail", "date", "whoami", "pwd", "which", "where", "env",
    "uname", "ver", "dir", "type", "getopt",
}

# 灾难性命令模式(补充黑名单,匹配即抛 SandboxError,防止 python -c 等绕过,2026-07-22 立)
# 与 _DANGEROUS_PATTERNS 区别:后者返回错误结果,前者直接抛异常(灾难性不可恢复)
_DESTRUCTIVE_PATTERNS: list[tuple[str, str]] = [
    (r"rm\s+-rf?\s+/(?:\s|$|/.*)", "rm -rf / (删除根目录)"),
    (r"rm\s+-rf?\s+~(?:\s|$)", "rm -rf ~ (删除家目录)"),
    (r"rm\s+-rf?\s+\$HOME(?:\s|$)", "rm -rf $HOME (删除家目录)"),
    (r"\bmkfs\b", "mkfs (格式化文件系统)"),
    (r"dd\s+.*\bof=/dev/", "dd of=/dev/ (写入块设备)"),
    (r":\s*\(\)\s*\{\s*:\|.*?\}\s*;", ":(){:|:&};: (fork bomb)"),
    (r">\s*/dev/sd", "> /dev/sda (覆写磁盘设备)"),
    (r"chmod\s+-R\s+777\s+/(?:\s|$)", "chmod -R 777 / (全盘权限开放)"),
]


class SandboxExecutor:
    """沙箱执行器,支持 Local/Docker/SSH/Modal/Daytona/Singularity 六种后端。"""

    async def execute(
        self,
        command: str,
        backend: str = "local",
        timeout: int = 60,
        workdir: str = ".",
        docker_image: str = "python:3.12-slim",
        ssh_host: str | None = None,
        ssh_user: str = "root",
        env: dict[str, str] | None = None,
        image: str = "",
        resource_limits: dict[str, str | int] | None = None,
        allow_network: bool = False,
        *,
        extra_writable_roots: "list[str] | None" = None,
        session_id: str | None = None,
        user_id: str | None = None,
    ) -> SandboxResult:
        """执行命令(默认严档:网络拒绝 / 超时上限 / workdir 收敛 / env 白名单)。

        Args:
            command: 要执行的命令
            backend: local/docker/ssh/modal/daytona/singularity
            timeout: 超时秒数(严档上限 STRICT_TIMEOUT_CEILING_S)
            workdir: 工作目录(严档必须落在工作区根内)
            docker_image: Docker 镜像(backend=docker 时,兼容旧字段)
            ssh_host: SSH 主机(backend=ssh 时)
            ssh_user: SSH 用户名
            env: 环境变量(严档只合并白名单 + 这些显式键)
            image: 镜像/函数标识(backend=modal/daytona/singularity 时优先使用,缺省回退 docker_image)
            resource_limits: 资源限制(cpu/memory/gpu 等,透传到后端)
            allow_network: 显式请求网络;严档下拒绝执行,仅 relaxed 档放行
            extra_writable_roots: 会话级附加可写根(已过 mcp_server 准入);只扩不收
            session_id: 执行面侧车会话标识(B1-05);传入时并入该会话已注册的附加根
            user_id: 已验证主体,与 session_id 组成侧车复合键(防同名会话串权)
        """
        profile = resolve_execution_profile()
        timeout = _resolve_timeout(profile, timeout)
        if session_id is not None:
            extra_writable_roots = _merge_writable_roots(
                extra_writable_roots or [],
                list(get_session_extra_roots(session_id, user_id=user_id)),
            )
        workdir = _resolve_workdir(profile, workdir, extra_writable_roots)
        if allow_network and not profile.allow_network:
            logger.warning(
                "sandbox 网络访问被严档拒绝 tier=%s backend=%s cmd=%r "
                "(显式放宽: %s=relaxed)",
                profile.tier, backend, command[:200], SANDBOX_TIER_ENV,
            )
            return SandboxResult(
                exit_code=-1, stdout="",
                stderr=(
                    f"网络访问默认拒绝(tier={profile.tier});"
                    f"如确需网络,显式设置 {SANDBOX_TIER_ENV}=relaxed 后重试"
                ),
                duration_ms=0, backend=backend, timed_out=False,
            )
        if profile.allow_network or profile.full_env or profile.allow_unconfined_workdir:
            logger.warning(
                "sandbox 放宽档生效 tier=%s backend=%s timeout=%ss workdir=%s "
                "network=%s env=%s",
                profile.tier, backend, timeout, workdir,
                allow_network, "full" if profile.full_env else "allowlist",
            )
        if backend == "local":
            return await self._execute_local(
                command, timeout, workdir, env, profile, extra_writable_roots
            )
        if backend == "docker":
            return await self._execute_docker(
                command, timeout, workdir, docker_image, env, allow_network, profile,
            )
        if backend == "ssh":
            if not ssh_host:
                return SandboxResult(
                    exit_code=-1, stdout="", stderr="ssh backend requires ssh_host",
                    duration_ms=0, backend=backend, timed_out=False,
                )
            return await self._execute_ssh(command, timeout, workdir, ssh_host, ssh_user, env)
        if backend == "modal":
            return await self._execute_modal(
                command, timeout, image or docker_image, env, resource_limits,
            )
        if backend == "daytona":
            return await self._execute_daytona(
                command, timeout, image or docker_image, env, resource_limits,
            )
        if backend == "singularity":
            return await self._execute_singularity(
                command, timeout, image or docker_image, env, resource_limits,
            )
        return SandboxResult(
            exit_code=-1, stdout="", stderr=f"unknown backend: {backend}",
            duration_ms=0, backend=backend, timed_out=False,
        )

    @staticmethod
    def _log_exec(
        backend: str,
        command: str,
        exit_code: int,
        duration_ms: float,
        tier: str = "",
    ) -> None:
        """记录单次执行日志(命令截断 200 字符,含执行档位名)。"""
        logger.info(
            "sandbox exec backend=%s tier=%s cmd=%r exit=%d duration_ms=%.1f",
            backend, tier or DEFAULT_SANDBOX_TIER, command[:200], exit_code, duration_ms,
        )

    @staticmethod
    def _check_dangerous_patterns(cmd: str) -> list[str]:
        """检测灾难性命令模式(补充黑名单,防止 python -c 等绕过,2026-07-22 立)。

        与 _DANGEROUS_PATTERNS 黑名单互补:黑名单拦截 Shell 注入和一般危险操作(返回错误结果),
        本方法拦截不可恢复的灾难性命令(调用方应抛 SandboxError)。

        Returns:
            匹配到的模式描述列表,空列表表示无匹配。
        """
        matched: list[str] = []
        for pattern, desc in _DESTRUCTIVE_PATTERNS:
            if re.search(pattern, cmd):
                matched.append(desc)
        return matched

    async def _execute_local(
        self,
        command: str,
        timeout: int,
        workdir: str,
        env: dict[str, str] | None,
        profile: SandboxExecutionProfile | None = None,
        extra_roots: "list[str] | None" = None,
    ) -> SandboxResult:
        """本地执行(白黑名单 + subprocess),默认按严档收敛限制。

        Local backend 无法在内核层隔离网络(无容器边界),严档因此**默认拒绝**
        网络请求:调用方若在网络相关命令上需要放行,必须显式设置
        ``SANDBOX_EXEC_TIER=relaxed``;本地执行仍受白名单/黑名单/超时约束。
        如需网络隔离,请使用 docker backend(--network=none)。
        """
        profile = profile or resolve_execution_profile()
        timeout = _resolve_timeout(profile, timeout)
        workdir = _resolve_workdir(profile, workdir, extra_roots)
        start = time.monotonic()
        # 0. 灾难性命令拦截(补充黑名单,防止 python -c 等绕过,2026-07-22 立)
        destructive = self._check_dangerous_patterns(command)
        if destructive:
            raise SandboxError(f"危险命令被拦截: {destructive}")
        # 1. 危险模式检查(Shell 注入 + 破坏性操作)
        for pat in _DANGEROUS_PATTERNS:
            if re.search(pat, command):
                return SandboxResult(
                    exit_code=-1, stdout="",
                    stderr=f"command contains forbidden pattern: {pat}",
                    duration_ms=0, backend="local", timed_out=False,
                )
        # 2. 白名单检查(取首 token 作为命令名)
        tokens = command.split()
        first_token = tokens[0] if tokens else ""
        cmd_name = first_token.rsplit("/", 1)[-1].rsplit("\\", 1)[-1].lower()
        if cmd_name not in _ALLOWED_PREFIXES:
            return SandboxResult(
                exit_code=-1, stdout="",
                stderr=f"command '{cmd_name}' not in whitelist (allowed: {', '.join(sorted(_ALLOWED_PREFIXES))})",
                duration_ms=0, backend="local", timed_out=False,
            )
        # 3. 执行(asyncio subprocess + 超时);严档只继承白名单环境变量
        # proc 预置 None:spawn 本身就抛(权限/argv/资源)时它从未绑定,
        # 而下面 except Exception 还要读它 —— 不预置就把"执行失败"变成 UnboundLocalError。
        proc: asyncio.subprocess.Process | None = None
        try:
            if profile.full_env:
                full_env = {**os.environ, **env} if env else None
            else:
                full_env = _strict_child_env(env)
            # worker 请求级 env:档位裁剪之后、spawn 之前合并;上下文生效时先剥掉宿主
            # 凭据形继承键。护栏不是沙箱(同 OS 用户仍可用绝对路径绕过)。
            from app.core.worker_exec_context import (
                apply_worker_child_env,
                current_worker_exec_context,
            )

            if current_worker_exec_context() is not None:
                full_env = apply_worker_child_env(
                    full_env if full_env is not None else dict(os.environ)
                )
            logger.info(
                "sandbox exec start backend=local tier=%s timeout=%ss workdir=%s "
                "network=%s env=%s",
                profile.tier, timeout, workdir,
                "allow" if profile.allow_network else "deny",
                "full" if profile.full_env else "allowlist",
            )

            if sys.platform == "win32":
                # Windows: shell 内置命令需用 shell 执行
                # 批 58:EXEC_SHELL_DETECT_ENABLED on 时经 shell_detect 派生 argv(cmd.exe /c),
                # 行为等价于 create_subprocess_shell;off 或派生失败走现状,逐字节等价。
                derived = _derive_windows_exec_args(command)
                if derived is not None:
                    proc = await asyncio.create_subprocess_exec(
                        *derived,
                        cwd=workdir,
                        stdout=asyncio.subprocess.PIPE,
                        stderr=asyncio.subprocess.PIPE,
                        env=full_env,
                    )
                else:
                    proc = await asyncio.create_subprocess_shell(
                        command,
                        cwd=workdir,
                        stdout=asyncio.subprocess.PIPE,
                        stderr=asyncio.subprocess.PIPE,
                        env=full_env,
                    )
            else:
                # Unix: 用 exec 避免 shell 注入(参数已通过白黑名单过滤)
                args = shlex.split(command)
                proc = await asyncio.create_subprocess_exec(
                    *args,
                    cwd=workdir,
                    stdout=asyncio.subprocess.PIPE,
                    stderr=asyncio.subprocess.PIPE,
                    env=full_env,
                )
            try:
                stdout_bytes, stderr_bytes = await asyncio.wait_for(
                    proc.communicate(),
                    timeout=timeout,
                )
            except TimeoutError:
                with contextlib.suppress(ProcessLookupError):
                    proc.kill()
                # AIS-026: 超时 kill 后必须回收句柄,否则留未回收子进程。
                with contextlib.suppress(ProcessLookupError):
                    await proc.wait()
                return SandboxResult(
                    exit_code=-1, stdout="",
                    stderr=f"command timed out ({timeout}s)",
                    duration_ms=(time.monotonic() - start) * 1000,
                    backend="local", timed_out=True,
                )
            except asyncio.CancelledError:
                # AIS-026: 取消(关停/上游取消)后必须回收在途子进程,否则宿主机命令继续跑。
                with contextlib.suppress(ProcessLookupError):
                    proc.kill()
                with contextlib.suppress(ProcessLookupError):
                    await proc.wait()
                raise
            stdout = stdout_bytes.decode("utf-8", errors="replace") if stdout_bytes else ""
            stderr = stderr_bytes.decode("utf-8", errors="replace") if stderr_bytes else ""
            # 批58:EXEC_CAPTURE_POLICY_ENABLED on 时按档位施加输出保留上限
            if _exec_capture_policy_enabled_from_env():
                stdout, stderr = _apply_exec_capture_policy(stdout, stderr)
            return SandboxResult(
                exit_code=proc.returncode if proc.returncode is not None else 0,
                stdout=stdout,
                stderr=stderr,
                duration_ms=(time.monotonic() - start) * 1000,
                backend="local",
                timed_out=False,
            )
        except FileNotFoundError:
            return SandboxResult(
                exit_code=-1, stdout="",
                stderr=f"command not found: {first_token}",
                duration_ms=(time.monotonic() - start) * 1000,
                backend="local", timed_out=False,
            )
        except Exception as e:
            # AIS-026: 任何执行异常也要回收可能仍在跑的子进程。
            # 这里的"可能"必须现判:异常发生在 spawn 之前/之中时 proc 还是 None。
            if proc is not None and proc.returncode is None:
                with contextlib.suppress(ProcessLookupError):
                    proc.kill()
                with contextlib.suppress(ProcessLookupError):
                    await proc.wait()
            return SandboxResult(
                exit_code=-1, stdout="",
                stderr=f"execution failed: {e}",
                duration_ms=(time.monotonic() - start) * 1000,
                backend="local", timed_out=False,
            )

    async def _execute_docker(
        self,
        command: str,
        timeout: int,
        workdir: str,
        image: str,
        env: dict[str, str] | None,
        allow_network: bool = False,
        profile: SandboxExecutionProfile | None = None,
    ) -> SandboxResult:
        """Docker 容器执行(通过 docker run CLI)。

        构造:docker run --rm --network=none --cap-drop=ALL
        --security-opt=no-new-privileges --pids-limit 64 --memory 512m --cpus 1
        -w <workdir> [-e KEY=VAL...] <image> sh -c "<command>"
        不挂载宿主机文件系统(安全隔离),如需文件传递用 stdin。
        --network=none:默认禁止容器网络;只有显式 allow_network=True 且档位为
        relaxed 时才切到 bridge(请求仍会留审计日志)。
        """
        profile = profile or resolve_execution_profile()
        timeout = _resolve_timeout(profile, timeout)
        if allow_network and not profile.allow_network:
            return SandboxResult(
                exit_code=-1, stdout="",
                stderr=(
                    f"网络访问默认拒绝(tier={profile.tier});"
                    f"如确需网络,显式设置 {SANDBOX_TIER_ENV}=relaxed 后重试"
                ),
                duration_ms=0, backend="docker", timed_out=False,
            )
        network_mode = "bridge" if allow_network else "none"
        start = time.monotonic()
        args: list[str] = [
            "docker", "run", "--rm", f"--network={network_mode}",
            "--cap-drop=ALL", "--security-opt=no-new-privileges",
            "--pids-limit", "64", "--memory", "512m", "--cpus", "1",
            "-w", workdir,
        ]
        logger.info(
            "sandbox exec start backend=docker tier=%s timeout=%ss workdir=%s "
            "network=%s",
            profile.tier, timeout, workdir, network_mode,
        )
        if env:
            for k, v in env.items():
                args.extend(["-e", f"{k}={v}"])
        args.extend([image, "sh", "-c", command])
        try:
            proc = await asyncio.create_subprocess_exec(
                *args,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
            )
            try:
                stdout_bytes, stderr_bytes = await asyncio.wait_for(
                    proc.communicate(),
                    timeout=timeout,
                )
            except TimeoutError:
                with contextlib.suppress(ProcessLookupError):
                    proc.kill()
                return SandboxResult(
                    exit_code=-1, stdout="",
                    stderr=f"docker command timed out ({timeout}s)",
                    duration_ms=(time.monotonic() - start) * 1000,
                    backend="docker", timed_out=True,
                )
            stdout = stdout_bytes.decode("utf-8", errors="replace") if stdout_bytes else ""
            stderr = stderr_bytes.decode("utf-8", errors="replace") if stderr_bytes else ""
            return SandboxResult(
                exit_code=proc.returncode if proc.returncode is not None else 0,
                stdout=stdout,
                stderr=stderr,
                duration_ms=(time.monotonic() - start) * 1000,
                backend="docker",
                timed_out=False,
            )
        except FileNotFoundError:
            return SandboxResult(
                exit_code=-1, stdout="",
                stderr="docker CLI not found (install docker and add to PATH)",
                duration_ms=(time.monotonic() - start) * 1000,
                backend="docker", timed_out=False,
            )
        except Exception as e:
            return SandboxResult(
                exit_code=-1, stdout="",
                stderr=f"docker execution failed: {e}",
                duration_ms=(time.monotonic() - start) * 1000,
                backend="docker", timed_out=False,
            )

    async def _execute_ssh(
        self,
        command: str,
        timeout: int,
        workdir: str,
        host: str,
        user: str,
        env: dict[str, str] | None,
    ) -> SandboxResult:
        """SSH 远程执行(通过 ssh CLI)。

        构造:ssh -o StrictHostKeyChecking=no <user>@<host> "cd <workdir> && export K=V && <command>"
        """
        start = time.monotonic()
        # 构造远程命令(cd 到 workdir + export env + 执行 command)
        remote_cmd = f"cd {shlex.quote(workdir)}"
        if env:
            for k, v in env.items():
                remote_cmd += f" && export {k}={shlex.quote(v)}"
        remote_cmd += f" && {command}"
        args = ["ssh", "-o", "StrictHostKeyChecking=no", f"{user}@{host}", remote_cmd]
        try:
            proc = await asyncio.create_subprocess_exec(
                *args,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
            )
            try:
                stdout_bytes, stderr_bytes = await asyncio.wait_for(
                    proc.communicate(),
                    timeout=timeout,
                )
            except TimeoutError:
                with contextlib.suppress(ProcessLookupError):
                    proc.kill()
                return SandboxResult(
                    exit_code=-1, stdout="",
                    stderr=f"ssh command timed out ({timeout}s)",
                    duration_ms=(time.monotonic() - start) * 1000,
                    backend="ssh", timed_out=True,
                )
            stdout = stdout_bytes.decode("utf-8", errors="replace") if stdout_bytes else ""
            stderr = stderr_bytes.decode("utf-8", errors="replace") if stderr_bytes else ""
            return SandboxResult(
                exit_code=proc.returncode if proc.returncode is not None else 0,
                stdout=stdout,
                stderr=stderr,
                duration_ms=(time.monotonic() - start) * 1000,
                backend="ssh",
                timed_out=False,
            )
        except FileNotFoundError:
            return SandboxResult(
                exit_code=-1, stdout="",
                stderr="ssh CLI not found (install openssh-client and add to PATH)",
                duration_ms=(time.monotonic() - start) * 1000,
                backend="ssh", timed_out=False,
            )
        except Exception as e:
            return SandboxResult(
                exit_code=-1, stdout="",
                stderr=f"ssh execution failed: {e}",
                duration_ms=(time.monotonic() - start) * 1000,
                backend="ssh", timed_out=False,
            )

    async def _execute_modal(
        self,
        command: str,
        timeout: int,
        image: str,
        env: dict[str, str] | None,
        resource_limits: dict[str, str | int] | None,
    ) -> SandboxResult:
        """Modal 无服务器后端(通过 httpx 调 Modal HTTP API,不依赖 modal-python SDK)。

        流程:
        1. 校验 MODAL_TOKEN_ID + MODAL_TOKEN_SECRET(credentials 缺失 → 降级)
        2. POST https://modal.com/api/v1/functions/invoke
        3. payload: function_id=image or "sandbox-exec", args={command, timeout, env, resource_limits}
        4. Authorization: Bearer {MODAL_TOKEN_ID}:{MODAL_TOKEN_SECRET}
        5. httpx timeout = timeout + 5(留出网络往返余量)
        """
        start = time.monotonic()
        token_id = os.environ.get("MODAL_TOKEN_ID", "")
        token_secret = os.environ.get("MODAL_TOKEN_SECRET", "")
        if not token_id or not token_secret:
            result = SandboxResult(
                exit_code=-1, stdout="",
                stderr="Modal credentials not configured (set MODAL_TOKEN_ID + MODAL_TOKEN_SECRET)",
                duration_ms=0, backend="modal", timed_out=False,
            )
            self._log_exec("modal", command, result.exit_code, result.duration_ms)
            return result

        function_id = image or "sandbox-exec"
        payload = {
            "function_id": function_id,
            "args": {
                "command": command,
                "timeout": timeout,
                "env": env or {},
                "resource_limits": resource_limits or {},
            },
        }
        headers = {
            "Authorization": f"Bearer {token_id}:{token_secret}",
            "Content-Type": "application/json",
        }
        try:
            async with httpx.AsyncClient(timeout=timeout + 5) as client:
                resp = await client.post(
                    "https://modal.com/api/v1/functions/invoke",
                    json=payload,
                    headers=headers,
                )
        except httpx.TimeoutException:
            result = SandboxResult(
                exit_code=-1, stdout="",
                stderr=f"Modal HTTP request timed out ({timeout + 5}s)",
                duration_ms=(time.monotonic() - start) * 1000,
                backend="modal", timed_out=True,
            )
            self._log_exec("modal", command, result.exit_code, result.duration_ms)
            return result
        except httpx.HTTPError as e:
            result = SandboxResult(
                exit_code=-1, stdout="",
                stderr=f"Modal HTTP request failed: {e}",
                duration_ms=(time.monotonic() - start) * 1000,
                backend="modal", timed_out=False,
            )
            self._log_exec("modal", command, result.exit_code, result.duration_ms)
            return result

        # 解析响应(stdout/stderr/exit_code)
        stdout = ""
        stderr = ""
        exit_code = -1
        timed_out = False
        if resp.status_code == 200:
            try:
                data = resp.json()
                stdout = str(data.get("stdout", ""))
                stderr = str(data.get("stderr", ""))
                exit_code = int(data.get("exit_code", -1))
                timed_out = bool(data.get("timed_out", False))
            except (ValueError, TypeError) as e:
                stderr = f"Modal response parse failed: {e}"
        else:
            stderr = f"Modal API returned HTTP {resp.status_code}: {resp.text[:200]}"
        result = SandboxResult(
            exit_code=exit_code, stdout=stdout, stderr=stderr,
            duration_ms=(time.monotonic() - start) * 1000,
            backend="modal", timed_out=timed_out,
        )
        self._log_exec("modal", command, result.exit_code, result.duration_ms)
        return result

    async def _execute_daytona(
        self,
        command: str,
        timeout: int,
        image: str,
        env: dict[str, str] | None,
        resource_limits: dict[str, str | int] | None,
    ) -> SandboxResult:
        """Daytona 云开发环境后端(通过 httpx 调 Daytona HTTP API,不依赖 daytona-sdk)。

        流程:
        1. 校验 DAYTONA_API_KEY + DAYTONA_SERVER_URL(credentials 缺失 → 降级)
        2. workspace_id 从 DAYTONA_WORKSPACE_ID 读取,缺省 "default"
        3. POST {DAYTONA_SERVER_URL}/workspaces/{workspace_id}/execute
        4. payload: {command, timeout, env, resource_limits, image}
        5. Authorization: Bearer {DAYTONA_API_KEY}
        """
        start = time.monotonic()
        api_key = os.environ.get("DAYTONA_API_KEY", "")
        server_url = os.environ.get("DAYTONA_SERVER_URL", "")
        if not api_key or not server_url:
            result = SandboxResult(
                exit_code=-1, stdout="",
                stderr="Daytona credentials not configured (set DAYTONA_API_KEY + DAYTONA_SERVER_URL)",
                duration_ms=0, backend="daytona", timed_out=False,
            )
            self._log_exec("daytona", command, result.exit_code, result.duration_ms)
            return result

        workspace_id = os.environ.get("DAYTONA_WORKSPACE_ID", "default")
        # image 在 Daytona 语义下不直接使用(由 workspace 决定镜像),仅作为 metadata 透传
        payload = {
            "command": command,
            "timeout": timeout,
            "env": env or {},
            "resource_limits": resource_limits or {},
            "image": image or "",
        }
        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        }
        # 拼接 URL,移除末尾斜杠避免双斜杠
        url = f"{server_url.rstrip('/')}/workspaces/{workspace_id}/execute"
        try:
            async with httpx.AsyncClient(timeout=timeout + 5) as client:
                resp = await client.post(url, json=payload, headers=headers)
        except httpx.TimeoutException:
            result = SandboxResult(
                exit_code=-1, stdout="",
                stderr=f"Daytona HTTP request timed out ({timeout + 5}s)",
                duration_ms=(time.monotonic() - start) * 1000,
                backend="daytona", timed_out=True,
            )
            self._log_exec("daytona", command, result.exit_code, result.duration_ms)
            return result
        except httpx.HTTPError as e:
            result = SandboxResult(
                exit_code=-1, stdout="",
                stderr=f"Daytona HTTP request failed: {e}",
                duration_ms=(time.monotonic() - start) * 1000,
                backend="daytona", timed_out=False,
            )
            self._log_exec("daytona", command, result.exit_code, result.duration_ms)
            return result

        # 解析响应(stdout/stderr/exit_code)
        stdout = ""
        stderr = ""
        exit_code = -1
        timed_out = False
        if resp.status_code == 200:
            try:
                data = resp.json()
                stdout = str(data.get("stdout", ""))
                stderr = str(data.get("stderr", ""))
                exit_code = int(data.get("exit_code", -1))
                timed_out = bool(data.get("timed_out", False))
            except (ValueError, TypeError) as e:
                stderr = f"Daytona response parse failed: {e}"
        else:
            stderr = f"Daytona API returned HTTP {resp.status_code}: {resp.text[:200]}"
        result = SandboxResult(
            exit_code=exit_code, stdout=stdout, stderr=stderr,
            duration_ms=(time.monotonic() - start) * 1000,
            backend="daytona", timed_out=timed_out,
        )
        self._log_exec("daytona", command, result.exit_code, result.duration_ms)
        return result

    async def _execute_singularity(
        self,
        command: str,
        timeout: int,
        image: str,
        env: dict[str, str] | None,
        resource_limits: dict[str, str | int] | None,
    ) -> SandboxResult:
        """HPC 集群 Singularity 后端(通过 subprocess 调 singularity CLI,类似 docker)。

        流程:
        1. 探测 singularity CLI 可用性(singularity --version 子进程)
        2. 缺省镜像 "library://sylabsed/examples/default:latest"
        3. 环境变量透传 SINGULARITYENV_{KEY}=value
        4. 资源限制:--memory / --cpus / --nv(gpu)等透传
        5. 构造:singularity exec [--memory X] [--cpus Y] [--nv] <image> sh -c "<command>"
        """
        start = time.monotonic()
        # 1. 检测 singularity CLI 可用性
        try:
            probe = await asyncio.create_subprocess_exec(
                "singularity", "--version",
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
            )
            try:
                await asyncio.wait_for(probe.communicate(), timeout=10)
            except TimeoutError:
                with contextlib.suppress(ProcessLookupError):
                    probe.kill()
                result = SandboxResult(
                    exit_code=-1, stdout="",
                    stderr="Singularity CLI probe timed out",
                    duration_ms=(time.monotonic() - start) * 1000,
                    backend="singularity", timed_out=False,
                )
                self._log_exec("singularity", command, result.exit_code, result.duration_ms)
                return result
            if probe.returncode != 0:
                result = SandboxResult(
                    exit_code=-1, stdout="",
                    stderr="Singularity CLI not found (install singularity to use this backend)",
                    duration_ms=(time.monotonic() - start) * 1000,
                    backend="singularity", timed_out=False,
                )
                self._log_exec("singularity", command, result.exit_code, result.duration_ms)
                return result
        except FileNotFoundError:
            result = SandboxResult(
                exit_code=-1, stdout="",
                stderr="Singularity CLI not found (install singularity to use this backend)",
                duration_ms=(time.monotonic() - start) * 1000,
                backend="singularity", timed_out=False,
            )
            self._log_exec("singularity", command, result.exit_code, result.duration_ms)
            return result
        except Exception as e:
            result = SandboxResult(
                exit_code=-1, stdout="",
                stderr=f"Singularity CLI probe failed: {e}",
                duration_ms=(time.monotonic() - start) * 1000,
                backend="singularity", timed_out=False,
            )
            self._log_exec("singularity", command, result.exit_code, result.duration_ms)
            return result

        # 2. 构造命令行
        image_final = image or "library://sylabsed/examples/default:latest"
        args: list[str] = ["singularity", "exec"]
        # 资源限制透传(memory/cpus/gpu)
        if resource_limits:
            if "memory" in resource_limits:
                args.extend(["--memory", str(resource_limits["memory"])])
            if "cpus" in resource_limits:
                args.extend(["--cpus", str(resource_limits["cpus"])])
            if "gpu" in resource_limits and resource_limits["gpu"]:
                args.append("--nv")
        args.extend([image_final, "sh", "-c", command])
        # 3. env 透传:SINGULARITYENV_{KEY}=value
        full_env = {**os.environ}
        if env:
            for k, v in env.items():
                full_env[f"SINGULARITYENV_{k}"] = str(v)
        # 4. 执行
        try:
            proc = await asyncio.create_subprocess_exec(
                *args,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
                env=full_env,
            )
            try:
                stdout_bytes, stderr_bytes = await asyncio.wait_for(
                    proc.communicate(),
                    timeout=timeout,
                )
            except TimeoutError:
                with contextlib.suppress(ProcessLookupError):
                    proc.kill()
                result = SandboxResult(
                    exit_code=-1, stdout="",
                    stderr=f"singularity command timed out ({timeout}s)",
                    duration_ms=(time.monotonic() - start) * 1000,
                    backend="singularity", timed_out=True,
                )
                self._log_exec("singularity", command, result.exit_code, result.duration_ms)
                return result
            stdout = stdout_bytes.decode("utf-8", errors="replace") if stdout_bytes else ""
            stderr = stderr_bytes.decode("utf-8", errors="replace") if stderr_bytes else ""
            result = SandboxResult(
                exit_code=proc.returncode if proc.returncode is not None else 0,
                stdout=stdout, stderr=stderr,
                duration_ms=(time.monotonic() - start) * 1000,
                backend="singularity", timed_out=False,
            )
            self._log_exec("singularity", command, result.exit_code, result.duration_ms)
            return result
        except Exception as e:
            result = SandboxResult(
                exit_code=-1, stdout="",
                stderr=f"singularity execution failed: {e}",
                duration_ms=(time.monotonic() - start) * 1000,
                backend="singularity", timed_out=False,
            )
            self._log_exec("singularity", command, result.exit_code, result.duration_ms)
            return result


sandbox_executor = SandboxExecutor()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
