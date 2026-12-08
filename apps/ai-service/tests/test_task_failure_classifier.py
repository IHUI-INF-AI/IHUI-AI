# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""task_failure_classifier 单测(2026-12-01 第二期第一刀)。

断言的是**判定方向**:参数类错误不许浪费重试次数,临时类错误不许一次判死,
未知异常按可重试处置但必须有明确理由 —— 这三条决定了 7×24 交付是"能救的救回来"
还是"遇到抖动就判死"。
"""

from __future__ import annotations

import errno

from app.services.task_failure_classifier import (
    FailureVerdict,
    classify_exception,
    classify_timeout,
)


def _named(exc_name: str, message: str = "") -> Exception:
    """造一个"类名恰好等于 exc_name"的异常 —— 分类器按类名识别执行器错误,不 import 它。"""
    cls = type(exc_name, (RuntimeError,), {})
    return cls(message)


# ---------------- 永久类:不该浪费重试次数 ----------------


def test_executor_self_described_error_is_permanent():
    verdict = classify_exception(_named("TaskExecutionError", "patrol: root 不是目录"))
    assert verdict.retryable is False
    assert verdict.error_code == "EXECUTOR_ERROR"
    assert "参数/依赖类" in verdict.reason


def test_value_error_is_permanent():
    verdict = classify_exception(ValueError("root 必须是目录"))
    assert verdict.retryable is False
    assert verdict.error_code == "EXECUTOR_ERROR"


def test_file_not_found_is_permanent_even_though_it_subclasses_oserror():
    # 关键回归点:FileNotFoundError 是 OSError 子类,若 OSError 分支先判就会误当可重试
    verdict = classify_exception(FileNotFoundError(2, "No such file", "x.txt"))
    assert verdict.retryable is False
    assert verdict.error_code == "EXECUTOR_ERROR"


def test_not_a_directory_is_permanent():
    verdict = classify_exception(NotADirectoryError(20, "Not a directory", "x.txt"))
    assert verdict.retryable is False


# ---------------- 临时类:该给第二次机会 ----------------


def test_connection_error_is_retryable():
    verdict = classify_exception(ConnectionResetError(10054, "reset"))
    assert verdict.retryable is True
    assert verdict.error_code == "EXECUTOR_ERROR_RETRYABLE"


def test_plain_timeout_error_is_retryable():
    verdict = classify_exception(TimeoutError("timed out"))
    assert verdict.retryable is True


def test_oserror_with_transient_errno_is_retryable():
    # OSError(errno.ECONNRESET) 会被 Python 自动降级成 ConnectionResetError(PEP 3151),
    # 因而走"临时类"分支而不是 errno 分支 —— 两条路都判可重试,结论一致。
    verdict = classify_exception(OSError(errno.ECONNRESET, "connection reset"))
    assert verdict.retryable is True
    assert verdict.error_code == "EXECUTOR_ERROR_RETRYABLE"
    assert "临时性" in verdict.reason or "暂不可用" in verdict.reason


def test_disk_full_is_permanent_not_retryable():
    # 磁盘满/只读盘这类是环境问题:重试只会把次数烧光,必须判死让人去处理
    verdict = classify_exception(OSError(errno.ENOSPC, "No space left on device"))
    assert verdict.retryable is False
    assert verdict.error_code == "EXECUTOR_ERROR"
    assert "环境性永久故障" in verdict.reason


def test_third_party_message_marker_promotes_to_retryable():
    # psycopg/httpx 这类库抛自家异常,类型不可穷举,只能认措辞
    verdict = classify_exception(_named("OperationalError", "connection pool exhausted"))
    assert verdict.retryable is True
    assert "关键词" in verdict.reason


def test_chinese_message_marker_also_works():
    verdict = classify_exception(_named("SomeLibError", "上游服务限流,请稍后重试"))
    assert verdict.retryable is True


# ---------------- 未知:默认可重试,但必须说清理由 ----------------


def test_unknown_exception_defaults_to_retryable_with_explicit_reason():
    verdict = classify_exception(_named("WeirdError", "something odd"))
    assert verdict.retryable is True
    assert "未识别" in verdict.reason
    assert "上限兜底" in verdict.reason


# ---------------- 超时与序列化 ----------------


def test_timeout_verdict_is_retryable_and_carries_limit():
    verdict = classify_timeout(timeout_seconds=120)
    assert verdict.retryable is True
    assert verdict.error_code == "TASK_TIMEOUT"
    assert "120" in verdict.reason


def test_verdict_serializes_for_log_and_db():
    verdict = FailureVerdict(retryable=True, error_code="X", reason="r")
    assert verdict.as_dict() == {"retryable": True, "error_code": "X", "reason": "r"}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
