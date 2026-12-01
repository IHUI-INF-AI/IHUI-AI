# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""存储水位守卫:磁盘快满时挡住新任务,并让 worker 暂停领取(2026-12-01 存储韧性刀)。

为什么必须单独立这一刀:
2026-12-01 21:00,生产 API 进程被一次真实事故打死 —— 日志原文
`ENOSPC: no space left on device, write`,C 盘 465GB 一个字节不剩,
Node 抛未捕获异常直接退出,本地 PostgreSQL 同时进入 recovery 模式,
8802/8803 整栈约 50 分钟不可用。复盘下来,问题不在"磁盘够不够大",
而在**没有任何一处代码在看磁盘**:提交入口不查、worker 不查、健康检查不报,
于是所有环节都在"以为还能写"的状态下继续加负载,直到某一方先崩。

本模块只做一件事:把"这台机器还剩多少空间"变成一条可被查询、可被拦截的前置条件。
阈值不写死,走环境变量,默认 3GB —— 经验值:PG 一次 checkpoint 加 WAL 段再加
一次构建产物的峰值,一轮就能吃掉几个 GB,低于 3GB 还继续收单等于在赌。

不做的事(刻意留白):
- 不自动删文件。删谁的、删多深都是策略问题,自动清理很容易把"本来要留的证据"
  和"正在被占用的构建缓存"一起带走,风险远大于收益。这里只报告、只拦截。
- 不按目录分别查。任务产物/日志/PG 数据当前同在一张盘上,查一个盘就够;
  将来真做了冷热分层,再按目录分别查。
"""

from __future__ import annotations

import logging
import os
import shutil
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)

# 默认阈值:低于 3GB 认为"再跑一轮就可能写满"
DEFAULT_MIN_FREE_GB = 3.0
ENV_MIN_FREE_GB = "IHUI_MIN_FREE_DISK_GB"

_GUARD_ROOT_ENV_KEYS = ("IHUI_PROD_ROOT", "IHUI_AI_ROOT")


def _guard_root() -> Path:
    """检查哪张盘:优先生产根(产物/日志/PG 都在它所在盘),否则退到本文件所在盘。"""
    for key in _GUARD_ROOT_ENV_KEYS:
        raw = os.environ.get(key)
        if not raw:
            continue
        candidate = Path(raw)
        if candidate.exists():
            return candidate
    return Path(__file__).resolve()


def min_free_gb() -> float:
    """阈值读环境变量;非法值回落默认,绝不让配置写错把守卫静默关掉。"""
    raw = os.environ.get(ENV_MIN_FREE_GB, "")
    if not raw:
        return DEFAULT_MIN_FREE_GB
    try:
        value = float(raw)
    except (TypeError, ValueError):
        logger.warning(
            "[storage-guard] %s=%r 不是数字,回落默认 %.1fGB",
            ENV_MIN_FREE_GB, raw, DEFAULT_MIN_FREE_GB,
        )
        return DEFAULT_MIN_FREE_GB
    if value <= 0:
        # 显式 <=0 视为"关掉守卫",允许但留 warn 让它在日志里显形
        logger.warning(
            "[storage-guard] %s=%.2f <= 0,磁盘守卫已关闭", ENV_MIN_FREE_GB, value,
        )
    return value


def disk_state(
    path: str | Path | None = None, *, quiet: bool = False
) -> dict[str, Any]:
    """读一次磁盘水位。

    读不到时 `free_gb=-1` 且 `unknown=True`、`ok=True` —— 量不到就不拦。
    理由:守卫的职责是拦"确定快满了",不是拦"我没量到";把读失败当成满,
    会因为一次临时权限抖动把所有任务挡在门外。

    `quiet=True` 时连"水位不足"也不打日志:worker 每秒轮询一次,不静默
    会把日志刷爆,节流交给调用方。
    """
    root = Path(path) if path is not None else _guard_root()
    threshold = min_free_gb()
    try:
        usage = shutil.disk_usage(str(root))
    except OSError as exc:
        if not quiet:
            logger.warning("[storage-guard] 读取磁盘水位失败 path=%s err=%s", root, exc)
        return {
            "ok": True,
            "path": str(root),
            "free_gb": -1.0,
            "total_gb": -1.0,
            "min_free_gb": threshold,
            "unknown": True,
        }
    free_gb = usage.free / (1024 ** 3)
    total_gb = usage.total / (1024 ** 3)
    ok = threshold <= 0 or free_gb >= threshold
    if not ok and not quiet:
        logger.warning(
            "[storage-guard] 磁盘水位不足 path=%s free=%.2fGB < 阈值%.2fGB",
            root, free_gb, threshold,
        )
    return {
        "ok": ok,
        "path": str(root),
        "free_gb": round(free_gb, 2),
        "total_gb": round(total_gb, 2),
        "min_free_gb": threshold,
        "unknown": False,
    }


def can_claim(path: str | Path | None = None, *, quiet: bool = False) -> bool:
    """worker 领取前的判断:够不够空间接一个新活。"""
    return bool(disk_state(path, quiet=quiet)["ok"])


def describe(state: dict[str, Any]) -> str:
    """把水位字典压成一句人话,给错误信息和日志用。"""
    if state.get("unknown"):
        return f"磁盘水位未知(path={state.get('path')})"
    return (
        f"磁盘剩余 {state.get('free_gb')}GB / 阈值 {state.get('min_free_gb')}GB "
        f"(path={state.get('path')})"
    )


__test__ = {
    "disk_state": disk_state,
    "can_claim": can_claim,
    "min_free_gb": min_free_gb,
    "describe": describe,
}
