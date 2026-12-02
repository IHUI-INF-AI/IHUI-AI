# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""任务失败的归因判定:这一次失败,还值不值得再试(2026-12-01 第二期第一刀)。

存在的理由(先看现象再谈设计):
持久队列有 `max_attempts`,但 worker 的实际行为是"执行体抛任何异常 ⇒ 直接落 failed"。
于是 `max_attempts=3` 这个承诺只在**进程崩了**这一种路径上兑现 —— 执行器自己报错一次
就判死。而执行器报错多半是临时性的(网络抖动、连接池打满、文件被占),这些本该再试两下。

另一半问题在重投:巡检 `requeue` 只把 state 改回 queued,`task_args` 原样不动。
也就是说现有重试是"拿一模一样的输入再撞一次南墙",对**参数类**错误纯属浪费次数。

所以本模块只回答一个问题:**这次异常属于哪一类,该不该退回去重跑**。
它不做 LLM 反思、不做参数改写 —— 那是后续刀的事。这里坚持"封闭判定集":
每一种判据都写明理由,规则之外一律按可重试处置(由 `max_attempts` 兜底成本),
而不是靠猜。
"""

from __future__ import annotations

import errno
from dataclasses import dataclass
from typing import Final

# 与 task_executors.TaskExecutionError 同类语义的异常名。
#
# 为什么不直接 import 那个类:task_executors 会拉起执行器全家桶(llm/http/store 依赖),
# 而本模块要被 worker 在最热的失败路径上调用 —— 按类名字符串判定,依赖面为零。
# 判定的是"名字"这件事本身有点脆,所以下面用集合把允许值写死,不留模糊匹配。
_PERMANENT_EXCEPTION_NAMES: Final[frozenset[str]] = frozenset(
    {
        "TaskExecutionError",  # 执行器自述"参数非法 / 未知类型 / 依赖缺失",同参数重试必再失败
        "TaskExecutionInProgress",  # 语义同上:状态类拒绝,不是偶发
        "ValidationError",  # 参数结构不合契约
        "InvalidArgumentError",  # grpc 风格客户端的参数判拒
    }
)

# 参数/结构类内建异常:重跑同一份输入,结果必然一样。
# 注意这些里 FileNotFoundError / NotADirectoryError / IsADirectoryError / PermissionError
# 都是 OSError 子类 —— 必须在 OSError 分支之前判,否则会被"OSError 视为可重试"吃掉。
_PERMANENT_BUILTINS: Final[tuple[type[BaseException], ...]] = (
    ValueError,
    TypeError,
    KeyError,
    IndexError,
    AttributeError,
    NotImplementedError,
    PermissionError,
    FileNotFoundError,
    NotADirectoryError,
    IsADirectoryError,
    UnicodeError,
)

# 临时性故障:同一份输入再跑一次有实质概率通过。
_RETRYABLE_BUILTINS: Final[tuple[type[BaseException], ...]] = (
    TimeoutError,  # 含 asyncio.TimeoutError(3.11 起是同一类)
    ConnectionError,  # 含 ConnectionReset/BrokenPipe/ConnectionAborted
    InterruptedError,
    BlockingIOError,
)

# 消息关键词兜底:第三方库常抛自家异常类型(psycopg.OperationalError / httpx.ReadTimeout /
# requests.ConnectionError …),类型不可穷举,只能认它们惯用的措辞。
# 关键词只用来**提升为可重试**,不用来判死 —— 判死必须靠类型,避免把"临时故障"误杀。
_RETRYABLE_MESSAGE_MARKERS: Final[tuple[str, ...]] = (
    "timeout",
    "timed out",
    "connection",
    "connection refused",
    "connection reset",
    "temporarily unavailable",
    "temporarily",
    "too many connections",
    "rate limit",
    "rate-limit",
    "too many requests",
    "deadlock",
    "database is locked",
    "lock wait",
    "try again",
    "service unavailable",
    "network",
    "broken pipe",
    "eof occurred",
    "限流",
    "超时",
    "连接被拒",
    "连接失败",
    "暂时不可用",
    "数据库连接",
    "死锁",
    "重试",
)

# 可以"过一会儿再试"的 errno。写成常量名而不是裸数字:同一串数字在 Windows 与 POSIX
# 上含义不同,裸数字会让人照 Linux 文档误读。EWOULDBLOCK/EDEADLK 在部分平台缺位,
# 用 getattr 兜到 EAGAIN,保证模块在任何平台都能 import。
_TRANSIENT_ERRNOS: Final[frozenset[int]] = frozenset(
    {
        errno.EAGAIN,
        getattr(errno, "EWOULDBLOCK", errno.EAGAIN),
        errno.EBUSY,
        errno.ETXTBSY,
        errno.EPIPE,
        errno.ETIMEDOUT,
        errno.ECONNRESET,
        errno.ECONNREFUSED,
        errno.ECONNABORTED,
        errno.ENETUNREACH,
        errno.EHOSTUNREACH,
        getattr(errno, "EDEADLK", errno.EAGAIN),
    }
)

# 环境性永久故障:磁盘满、配额尽、只读盘、名字过长、内核判参数非法。
# 这一类重试等于把队列当回收站 —— 每次都会同样失败,却把次数烧光。
# 必须判死,并把"环境问题"写进原因,让人去清盘/改挂载,而不是等它自己好。
_PERMANENT_ERRNOS: Final[frozenset[int]] = frozenset(
    {
        errno.ENOSPC,  # No space left on device
        errno.EROFS,  # Read-only file system
        errno.EINVAL,  # Invalid argument(系统调用层)
        getattr(errno, "EDQUOT", errno.ENOSPC),  # 磁盘配额超限
        getattr(errno, "ENAMETOOLONG", errno.EINVAL),
        getattr(errno, "ENOTSUP", errno.EINVAL),
        getattr(errno, "EOPNOTSUPP", errno.EINVAL),
    }
)


@dataclass(frozen=True, slots=True)
class FailureVerdict:
    """一次失败的归因结论。`reason` 是要写进日志与库的,必须人能读懂。"""

    retryable: bool
    error_code: str
    reason: str

    def as_dict(self) -> dict[str, object]:
        return {
            "retryable": self.retryable,
            "error_code": self.error_code,
            "reason": self.reason,
        }


def _exception_name(exc: BaseException) -> str:
    """取类名。第三方异常可能是动态构造的,取不到就退回空串,不让判定崩在归因上。"""
    cls = type(exc)
    name = getattr(cls, "__name__", "")
    return name if isinstance(name, str) else ""


def _message(exc: BaseException) -> str:
    try:
        return f"{exc}".lower()
    except Exception:  # noqa: BLE001 - 连 str() 都炸的异常,归因层不能让主流程陪葬
        return ""


def classify_exception(exc: BaseException) -> FailureVerdict:
    """把异常归成"可重试 / 不可重试"。判定顺序有意为之,顺序换一下就变语义。

    顺序说明:
    1) 执行器自述的参数/类型类错误 —— 最明确,先判;
    2) 内建参数类 —— 其次;
    3) 内建临时类 —— 再次;
    4) OSError 仅当 errno 属临时范畴才可重试(ENOENT 这类已在上一步被拦掉);
    5) 消息关键词 —— 兜底提升;
    6) 其余未知 —— **按可重试处置**,理由见下。
    """
    name = _exception_name(exc)
    msg = _message(exc)

    if name in _PERMANENT_EXCEPTION_NAMES:
        return FailureVerdict(
            retryable=False,
            error_code="EXECUTOR_ERROR",
            reason=f"执行器判定为参数/依赖类错误({name}),同一份输入重试不会再通过",
        )

    if isinstance(exc, _PERMANENT_BUILTINS):
        return FailureVerdict(
            retryable=False,
            error_code="EXECUTOR_ERROR",
            reason=f"{name} 属参数/结构类错误,重跑同一份输入结果不变",
        )

    if isinstance(exc, _RETRYABLE_BUILTINS):
        return FailureVerdict(
            retryable=True,
            error_code="EXECUTOR_ERROR_RETRYABLE",
            reason=f"{name} 属临时性故障,再跑一次有实质概率通过",
        )

    if isinstance(exc, OSError):
        # OSError 覆盖面极大:既有"网络断了"(重试有意义),也有"文件不存在"(上面已拦)。
        # 走到这里的 OSError 用 errno 再分一次;拿不到 errno 就按可重试,由次数上限兜底。
        errno_value = getattr(exc, "errno", None)
        if errno_value in _PERMANENT_ERRNOS:
            return FailureVerdict(
                retryable=False,
                error_code="EXECUTOR_ERROR",
                reason=(
                    f"OSError(errno={errno_value}) 属环境性永久故障"
                    "(磁盘/配额/只读/参数被内核判拒),重试只会把次数烧光"
                ),
            )
        if errno_value in _TRANSIENT_ERRNOS:
            return FailureVerdict(
                retryable=True,
                error_code="EXECUTOR_ERROR_RETRYABLE",
                reason=f"OSError(errno={errno_value}) 属资源/链路暂不可用,稍后可再试",
            )
        return FailureVerdict(
            retryable=True,
            error_code="EXECUTOR_ERROR_RETRYABLE",
            reason=f"OSError(errno={errno_value}) 未归入明确永久类,按可重试处置",
        )

    for marker in _RETRYABLE_MESSAGE_MARKERS:
        if marker in msg:
            return FailureVerdict(
                retryable=True,
                error_code="EXECUTOR_ERROR_RETRYABLE",
                reason=f"异常信息命中临时性关键词 {marker!r}({name})",
            )

    # 未知异常按可重试。这个默认不是"宽松",而是算过账:
    # 判死一次就彻底交付失败;判可重试最多浪费 max_attempts-1 次,且终态仍会落到 failed。
    # 在本仓"宁可多试两下也别把能成的活判死"的交付目标下,这个方向的不对称是划算的。
    return FailureVerdict(
        retryable=True,
        error_code="EXECUTOR_ERROR_RETRYABLE",
        reason=f"未识别的异常类型 {name},按可重试处置(尝试次数上限兜底)",
    )


def classify_timeout(*, timeout_seconds: float | None = None) -> FailureVerdict:
    """超时单独给结论:卡住多半是外部依赖慢,换一轮跑有实质概率过。

    但仍然受 `max_attempts` 约束 —— 一个每次必超时的任务会在第 N 次后判死,
    不会常驻队列烧 CPU(这是"超时永不判死"那种经典死循环的预防针)。
    """
    detail = f"(上限 {timeout_seconds}s)" if timeout_seconds else ""
    return FailureVerdict(
        retryable=True,
        error_code="TASK_TIMEOUT",
        reason=f"执行超时{detail}:外部依赖慢或瞬时卡顿,换一轮有实质概率通过",
    )


__all__ = [
    "FailureVerdict",
    "classify_exception",
    "classify_timeout",
]

__test__ = {
    "classify_exception": classify_exception,
    "classify_timeout": classify_timeout,
    "_PERMANENT_BUILTINS": _PERMANENT_BUILTINS,
    "_RETRYABLE_BUILTINS": _RETRYABLE_BUILTINS,
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
