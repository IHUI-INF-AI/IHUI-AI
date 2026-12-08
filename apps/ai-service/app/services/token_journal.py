# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""令牌轮换持久化日志(rotation WAL)—— 让「换票成功但新票没落库」不再可能。

立因(2026-12-08 实证):MiniMax 的 refresh_token 是一次性轮换票。上一轮服务端续期
第一次换票已 HTTP 200,但新票在写库前因 asyncpg 类型错误丢失;重放旧票换来
`invalid_grant`,整条 grant 被上游吊销,账号直接掉线。根因不是网络,而是**先写库、
后落盘**的顺序 —— 任何一次写库失败/进程退出都把已轮换的新票永久丢掉。

本模块把顺序倒过来,并给出崩溃恢复。**全程只写不删**(2026-12-08 加固):单文件
状态机 + 原子替换,不依赖 unlink —— 删不掉文件的环境(只读挂载/杀软占用)下同样正确。

状态机(每凭据一个 `{key}.state.json`):
  inflight  —— 已发出换票请求,结果还没回来(结果未知)
  result    —— 响应已完整 fsync 落盘,但还没写进数据库(待补写)
  applied   —— 已写进数据库,销账

顺序:`begin`(inflight 先落盘)→ 换票 → `commit_result`(result,fsync)→ 写库 →
`mark_applied`(applied)。进程重启后 `pending_results()` 仍能看到 result,由
`apply_pending()` 补写。intent 在、result 无 ⇒ 结果未知,默认禁止重放。

跨进程互斥:`file_lock(key)` 用 msvcrt 独占锁,同一凭据同时只允许一个轮换者。
"""

from __future__ import annotations

import json
import os
import re
import time
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

try:  # Windows 生产机
    import msvcrt
except ImportError:  # pragma: no cover - 非 Windows 退化为 no-op 锁
    msvcrt = None  # type: ignore[assignment]


_SAFE_KEY = re.compile(r"[^A-Za-z0-9._-]+")
STATE_SUFFIX = ".state.json"


def journal_dir() -> Path:
    """日志目录;可由 TOKEN_JOURNAL_DIR 覆盖。

    缺省按平台落**全体进程同一处**(2026-12-08 加固):服务跑在 LocalSystem 时
    `~` 是 systemprofile、手工脚本跑在 Administrator 时 `~` 是用户目录 —— 同一枚号
    的 intent 会分裂成两本账,闸门形同虚设。Windows 固定 `C:/ProgramData/IHUI/
    token-journal`(LocalSystem 与管理员都可写),其它平台仍落 `~/.ihui/token-journal`。
    """
    root = os.environ.get("TOKEN_JOURNAL_DIR")
    if root:
        base = Path(root)
    elif os.name == "nt":
        base = Path("C:/ProgramData/IHUI/token-journal")
    else:
        base = Path("~").expanduser() / ".ihui" / "token-journal"
    base.mkdir(parents=True, exist_ok=True)
    return base


def safe_key(key: str) -> str:
    return _SAFE_KEY.sub("_", key)[:120]


def _state_path(key: str) -> Path:
    return journal_dir() / f"{safe_key(key)}{STATE_SUFFIX}"


def _lock_path(key: str) -> Path:
    return journal_dir() / f"{safe_key(key)}.lock"


def _atomic_write(path: Path, payload: dict[str, Any]) -> None:
    """tmp 写完 fsync 再原子替换 —— 任何时刻断电,文件要么旧要么完整新。"""
    tmp = path.with_name(path.name + ".tmp")
    data = json.dumps(payload, ensure_ascii=False, indent=2).encode("utf-8")
    with open(tmp, "wb") as fh:
        fh.write(data)
        fh.flush()
        os.fsync(fh.fileno())
    os.replace(tmp, path)


@contextmanager
def file_lock(key: str, timeout_s: float = 5.0) -> Iterator[bool]:
    """单凭据跨进程独占锁。拿不到 yield False,调用方必须放弃本次轮换。"""
    lock_path = _lock_path(key)
    lock_path.parent.mkdir(parents=True, exist_ok=True)
    # 句柄必须跨 yield 存活:锁是绑在 fd 上的,with 会在进入临界区前就 close 并释放锁。
    fh = open(lock_path, "a+b")  # noqa: SIM115
    acquired = False
    deadline = time.monotonic() + max(timeout_s, 0.0)
    try:
        if msvcrt is None:
            acquired = True
        else:
            while True:
                try:
                    # mypy 在非 Windows 面(CI 是 Linux)拿到的 msvcrt 是空壳模块 ⇒
                    # locking / LK_* 被判 attr-defined;运行时仅 Windows 分支走到这里。
                    msvcrt.locking(fh.fileno(), msvcrt.LK_NBLCK, 1)  # type: ignore[attr-defined, unused-ignore]
                    acquired = True
                    break
                except OSError:
                    if time.monotonic() >= deadline:
                        break
                    time.sleep(0.05)
        yield acquired
    finally:
        if acquired and msvcrt is not None:
            try:
                msvcrt.locking(fh.fileno(), msvcrt.LK_UNLCK, 1)  # type: ignore[attr-defined, unused-ignore]
            except OSError:
                pass
        fh.close()


def fingerprint(token: str | None) -> str:
    """票的指纹(前 12 + 长度),绝不落明文票。"""
    if not token:
        return "-"
    return f"{token[:12]}#{len(token)}"


def read_state(key: str) -> dict[str, Any] | None:
    p = _state_path(key)
    if not p.exists():
        return None
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    return data if isinstance(data, dict) else None


def begin(key: str, *, provider: str, rt_fp: str, extra: dict[str, Any] | None = None) -> None:
    """开始一轮换票:先把「我要拿这枚票去换」写进盘。

    - 上一轮结果是 result(已换出未入账)⇒ 抛错,调用方必须先补写,不能覆盖。
    - 上一轮是 inflight(结果未知)⇒ 允许,但 attempts 累计(重放上限见 is_unknown)。
    """
    prev = read_state(key) or {}
    if prev.get("phase") == "result":
        raise RuntimeError(f"journal: {safe_key(key)} 有未消费结果,先 apply_pending 再轮换")
    # 上一轮已入账 ⇒ 计数归零;上一轮是 inflight(结果未知)⇒ 累计(重放上限见 is_unknown)
    attempts = 1 if prev.get("phase") == "applied" else int(prev.get("attempts") or 0) + 1
    _atomic_write(
        _state_path(key),
        {
            "key": key,
            "provider": provider,
            "rt_fingerprint": rt_fp,
            "phase": "inflight",
            "attempts": attempts,
            "started_at": datetime.now(UTC).isoformat(),
            **(extra or {}),
        },
    )


def commit_result(key: str, body: dict[str, Any]) -> Path:
    """换票响应的**完整**落盘(fsync + 原子替换)。这是全流程唯一的耐久点。"""
    prev = read_state(key) or {}
    p = _state_path(key)
    _atomic_write(
        p,
        {
            "key": key,
            "provider": prev.get("provider", "unknown"),
            "rt_fingerprint": prev.get("rt_fingerprint", "-"),
            "phase": "result",
            "attempts": int(prev.get("attempts") or 1),
            "started_at": prev.get("started_at"),
            "committed_at": datetime.now(UTC).isoformat(),
            "body": body,
        },
    )
    return p


def load_result(key: str) -> dict[str, Any] | None:
    """待补写的换票结果(phase=result);其它相位返回 None。"""
    st = read_state(key)
    if not st or st.get("phase") != "result":
        return None
    return {"key": st.get("key", key), "at": st.get("committed_at"), "body": st.get("body")}


def mark_applied(key: str) -> None:
    """已写进数据库:改相位为 applied(只写不删 —— 删不掉文件的环境同样正确)。"""
    prev = read_state(key) or {}
    _atomic_write(
        _state_path(key),
        {
            "key": prev.get("key", key),
            "provider": prev.get("provider", "unknown"),
            "rt_fingerprint": prev.get("rt_fingerprint", "-"),
            "phase": "applied",
            "attempts": int(prev.get("attempts") or 1),
            "started_at": prev.get("started_at"),
            "applied_at": datetime.now(UTC).isoformat(),
        },
    )


def pending_results() -> list[str]:
    """未消费的换票结果(已落盘、未写库)的**原始 key** 列表,供启动/周期恢复。"""
    out: list[str] = []
    for p in journal_dir().glob(f"*{STATE_SUFFIX}"):
        try:
            st = json.loads(p.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        if isinstance(st, dict) and st.get("phase") == "result" and st.get("key"):
            out.append(str(st["key"]))
    return sorted(out)


def is_unknown(key: str) -> bool:
    """上一轮换票停在「结果未知」且已重放过一次 ⇒ 禁止再重放。

    上游对旧票的重放容忍通常只有一发(MiniMax 实测:连续两次换票 200,第三次
    直接 invalid_grant + 整条 grant 吊销),所以上限设 2 次尝试(1 次重试)。
    """
    st = read_state(key)
    if not st or st.get("phase") != "inflight":
        return False
    return int(st.get("attempts") or 0) >= 2
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

