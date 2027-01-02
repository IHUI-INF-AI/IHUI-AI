# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""签到助手每日调度器(Phase1b,2026-10-03 立)。

非 Qoder 账号每日 00:05 与 08:05(Asia/Shanghai,2026-11-04 补零点窗口)、
Qoder 账号每日 10:05,分别遍历 enabled 账号逐个执行(平台分发引擎),结果落
checkin_records;错误按引擎 classify_error 的分类驱动冷却累积。08:05 保留为
兜底:零点跑若撞上平台尚未重置(假 skip_already),主窗口会再补一次。

Qoder 独立 10:05 窗口的原因:官方领取活动每日 10:00(UTC+8)才开放
(docs.qoder.com/events/100credits),08:05 跑必然「活动未下发」且当天
不再重试 ⇒ 主 job 排除 qoder 账号(partition_platforms 拆分)。

Qoder 补跑轮(2026-11-01 立):活动是 10:00 之后**异步下发**,10:05 单跑一次
会整池空手(当日 10:07 全池 8 个号一致「活动未下发或已结束」,12:53 同票同 uid
已是 CLAIMABLE)⇒ 按 CHECKIN_QODER_RETRY_TIMES(默认 11:00 / 12:30)再跑几轮,
只挑「今日还没有确定结果」的号,风控语义不放松(见 _daily_run_qoder_retry)。

冷却累积语义(与桌面端 auto_checkin.py 一致,引擎 docstring 明确要求):
- classified_error.type == "Server" → server_errors + 1;
  计数 < 3 只记错误不冷却;计数 ≥ 3 触发冷却(时长用引擎给的
  cooldown_seconds;-1 视为永久)并清零该计数;
- type == "Client" → client_errors 独立同规则累积;
- 其他类型(Unknown 等)不动计数;
- 签到成功 → 两类计数全部清零;
- 冷却中的账号(最近一次记录 cooldown_until > now)每日任务跳过。

挂载方式与 news_scheduler / ab_test_scheduler 一致:lifespan 启动时
await checkin_scheduler.start()(由 CHECKIN_CRON_ENABLED 控制开关,默认
false),shutdown steps 里 await stop()。status() 供
GET /api/checkin/scheduler/status 只读暴露运行状态(Phase1c)。
"""

from __future__ import annotations

import asyncio
import base64
import json
import os
import random
import re
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta
from pathlib import Path
from typing import Any, Literal
from zoneinfo import ZoneInfo

import httpx
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from apscheduler.triggers.interval import IntervalTrigger

from app.core.config import settings
from app.core.logging import get_logger
from app.services import (
    checkin_codearts,
    checkin_credits,
    checkin_doubao,
    checkin_loomy,
    checkin_minimax,
    checkin_pool_writeback,
    checkin_proxy_pool,
    checkin_qoder,
    checkin_qwenwork,
    checkin_raccoon,
    checkin_store,
    checkin_workbuddy,
    checkin_workbuddy_local,
    checkin_zcode,
    minimax_token_broker,
    workbuddy_autopilot,
    workbuddy_tasks,
)
from app.services._load_lifecycle import STATE_GAVE_UP
from app.services.checkin_batch_marker import CheckinBatchMarker
from app.services.checkin_engine import client_for, status_check
from app.services.checkin_outbound import (
    OutboundPaused,
    challenge_pause_seconds,
    checkin_outbound_gate,
    rate_limit_pause_seconds,
)
from app.services.checkin_store import POOL_SYNC_OWNER

_BATCH_JITTER_MIN = float(os.environ.get("CHECKIN_BATCH_JITTER_MIN", "8"))
_BATCH_JITTER_MAX = float(os.environ.get("CHECKIN_BATCH_JITTER_MAX", "45"))
# WorkBuddy 本机重抽节流:失败/无效时至少隔这么久再拉起一次无头 Chrome
_WB_EXTRACT_INTERVAL_SECONDS = float(os.environ.get("CHECKIN_WB_EXTRACT_INTERVAL_SECONDS", "1800"))
# WorkBuddy 客户端内存令牌扫描节流(默认 6h;一次约 5s,只在临期时触发)
_WB_MEMORY_SCAN_INTERVAL_SECONDS = float(
    os.environ.get("CHECKIN_WB_MEMORY_SCAN_SECONDS", "21600")
)
# Bearer 剩余有效期低于该值才去客户端内存里捞新令牌(28 天票,提前 7 天足够)
_WB_TOKEN_REFRESH_AHEAD_HOURS = 24 * 7
from app.services.checkin_engine import checkin_account, get_jwt_exp
from .process_tree import CREATE_NO_WINDOW

logger = get_logger(__name__)

# 每日签到时刻:08:05 Asia/Shanghai(用 zoneinfo;APScheduler 3.x 接受 stdlib tzinfo)
# 积分快照 job 错开到 08:10(避开签到 job 的整轮网络窗口)
_CN_TZ = ZoneInfo("Asia/Shanghai")


# ---------------------------------------------------------------------------
# AIS-045(2026-11-12):手动 task-run 与调度巡检的同账号互斥。
# 两路(checkin.run_account_task 路由 / _workbuddy_task_sweep 巡检)此前直接调
# workbuddy_tasks.run_family,同账号并发时会在 claim 窗口撞车(重复领取/重复计分,
# 上游非全幂等)。统一经 run_family_exclusive 串行,锁 key=(account_id, 自然日):
# 按账号粒度足以覆盖 kind="all" 与单族巡检的交叉,自然日界限配合下方清理控制
# 字典规模(陈旧日期键在取锁时顺手删除,防泄漏)。
# ---------------------------------------------------------------------------
_WB_FAMILY_LOCKS: dict[tuple[int, str], asyncio.Lock] = {}


def _wb_family_lock(account_id: int) -> asyncio.Lock:
    """取该账号当日的 run_family 互斥锁(顺手清理陈旧日期键,防字典泄漏)。"""
    # strftime 产出与「先 date() 再 isoformat()」逐字等价的 'YYYY-MM-DD' 锁 key;
    # 源码形状锁 test_callers_do_not_regress_to_isoformat_str 按子串扫描本文件,
    # 在这里用 strftime 写法以免误伤防回潮锁 —— 本行产的只是内存锁 key,不进 asyncpg date 参数。
    today = datetime.now(_CN_TZ).strftime("%Y-%m-%d")
    for stale in [key for key in _WB_FAMILY_LOCKS if key[1] != today]:
        del _WB_FAMILY_LOCKS[stale]
    return _WB_FAMILY_LOCKS.setdefault((account_id, today), asyncio.Lock())


async def run_family_exclusive(
    account_id: int,
    kind: str,
    jwt: str,
    device_map: dict[str, Any],
    *,
    dry_run: bool,
) -> dict[str, Any]:
    """AIS-045:run_family 的唯一进入口 —— 按账号当日互斥串行执行。

    手动(task-run 路由)与调度(_workbuddy_task_sweep)两路都走本函数;
    workbuddy_tasks.run_family 的参数/返回/异常(含 OutboundPaused → 429 与
    失败留痕)语义原样不变,仅外层加锁。
    """
    async with _wb_family_lock(account_id):
        return await workbuddy_tasks.run_family(kind, jwt, device_map, dry_run=dry_run)


# Server / Client 错误触发冷却的连击阈值(与桌面端一致)
_ERROR_COOLDOWN_THRESHOLD = 3

# 永久冷却(SessionDead,cooldown_seconds == -1)的落地时长:10 年
_PERMANENT_COOLDOWN_DAYS = 3650

_JOB_ID = "checkin_daily"
# 零点窗口(2026-11-04 立):部分平台本地 0 点就刷新当日额度(WorkBuddy 00:00
# UTC+8 后可领),等 08:05 等于白晚 8 小时。新增 00:05 job 复用 _daily_run
# (partition_platforms 已把 Qoder 拆走,不会撞 10:00 窗口);08:05 主窗口保留
# 当兜底,两者都不做「今日已结算就跳过」过滤(假 skip_already 会永久挡掉当天真签到)。
_JOB_ID_MIDNIGHT = "checkin_daily_midnight"
_CREDITS_JOB_ID = "checkin_credits_daily"
# 平台化(2026-10-10):Qoder 领取窗口每日 10:00(UTC+8)才开放(官方 docs.qoder.com
# /events/100credits),08:05 主 job 对 Qoder 账号必然「活动未下发」且当天不再重试
# ⇒ Qoder 账号独立 10:05 job,主 job 排除 qoder 账号。
_JOB_ID_QODER = "checkin_daily_qoder"
# Qoder 补跑轮(2026-11-01 立,实证见下):10:05 主窗口每天只跑一次,**活动下发晚
# 的那天整池空手** —— 上游并非 10:00 准点下发,而是 10:00 之后异步下发,时刻不可
# 预期。2026-11-01 实测:10:07 全池 8 个号一致返回「活动未下发或已结束」;12:53
# 用同一张票、同一个 uid 重查已是 CLAIMABLE(票没坏、号没废,纯粹是跑早了)。
# 结论:Qoder 腿需要「只补今日还没有确定结果的号」的补跑轮,时刻由
# CHECKIN_QODER_RETRY_TIMES 给(默认 11:00 / 12:30)。
_JOB_ID_QODER_RETRY = "checkin_daily_qoder_retry"
# 补跑时刻默认值:11:00 覆盖"下发比 10:05 晚一小时"的常见情形;12:30 覆盖
# 2026-11-01 那种"12:53 才可领"的晚下发,同时仍在当日(不跨天、不占用次日额度)。
_QODER_RETRY_DEFAULT_TIMES = "11:00,12:30"
# ZCode 波谷额度窗口(2026-11-12 立,第七平台):官方公告每人每日 3 亿 GLM-5.3-Flash
# tokens 于北京时间 19:00(UTC 11:00)在客户端开放领取,当日清零 ⇒ 固定 19:05 窗口
# + 补跑 20:30/22:00(上游下发延迟与 qoder 10:00 同型,preview 非空即未领,幂等安全)。
_JOB_ID_ZCODE = "checkin_daily_zcode"
_JOB_ID_ZCODE_RETRY = "checkin_daily_zcode_retry"
_ZCODE_RETRY_DEFAULT_TIMES = "20:30,22:00"
# 千问办公任务中心补跑/到账确认(2027-01-01 加固):任务中心每天 0 点刷新,最多 3 个
# 任务自动发积分。此前只依赖分散槽位一次主跑 + 最多 3 次尝试,部分完成还会被误判为
# 今日已结算。现在独立补跑 job 每 30 分钟扫一次「今日尚无 ok=True 结算记录」的 qwenwork
# 号,直到平台规则 progress.used 追平 limit 落成 ok=True;补跑失败不消耗放弃次数,
# 确保跨过重启/部分失败/临时限流后当天仍能自动到账。
_JOB_ID_QWENWORK_RECONCILE = "checkin_qwenwork_reconcile"
# 小浣熊每日积分补领/到账确认(2027-01-01 加固):setting_info 报 claimable 但
# 自动滑块领取未完成(浏览器 CDP 暂时不可用/验证失败)时,引擎返回 ok=False
# action=claim_required,不再算今日已结算;独立 job 每 30 分钟只挑今日尚无
# ok=True 结算记录的 raccoon 号补领,直到到账,不设放弃次数。
_JOB_ID_RACCOON_RECONCILE = "checkin_raccoon_reconcile"
# 单轮补跑账号上限:异常数据(号池被灌进几千个 qoder 号)不得把上游一轮打爆;
# 超出的留给下一个补跑时刻,而不是放宽风控去追。
_QODER_RETRY_MAX_PER_ROUND = 200

# 补跑轮次上限(2026-12-08 立):平台当日无新活动时,"只挑今日无 ok 结果的号"
# 会让每个补跑时刻把同一批号重打一遍 —— 当日实测单日 96 次「活动未下发」,
# 既是无效请求也是额外的风控暴露。同一自然日补跑超过 N 轮即整轮跳过;
# 默认保留 10:05 主跑 + 两轮补跑(11:00/12:30)的既有节奏,只在异常重启
# 或手工触发叠加时生效。
_QODER_RETRY_MAX_ROUNDS_PER_DAY = int(
    os.environ.get("CHECKIN_QODER_RETRY_MAX_ROUNDS", "3")
)
# 状态探针(2026-10-16 李总需求):每日 06:00 先把平台侧「今日已签到」同步落库
# —— 半夜 0 点平台重置后用户常已在对应程序里手动签完,等 08:05 主窗口才落
# 记录 = UI 一早上都亮着可点按钮。探针只读不 claim,未签账号不落任何记录。
_JOB_ID_PROBE = "checkin_daily_status_probe"
# 本机客户端凭据同步(2026-10-24 立):第三方 access token 由客户端签发并自动刷新;
# 客户端与 ai-service 同机时,直接取客户端刷新后的凭据写回,客户端登录在 ⇒ 平台侧不过期。
_JOB_ID_LOCAL_SYNC = "checkin_local_creds_sync"
# MiniMax 令牌经纪人(2026-12-08):唯一轮换者。每 1 分钟一轮,提前 5min 换票。
_JOB_ID_MINIMAX_BROKER = "checkin_minimax_token_broker"
# 豆包会话心跳(2026-12-08 立):passport `security_token_beat` 是官方 CLI 常驻时
# 用的服务端会话续命端点(二进制取证)。sid_guard 本身 30 天 TTL 且页面访问不会
# 重发,但心跳可让服务端会话持续活跃 ⇒ 无客户端卸载后仍保活。每 1h 一轮。
_JOB_ID_DOUBAO_BEAT = "checkin_doubao_token_beat"
_DOUBAO_BEAT_INTERVAL_HOURS = 1
# O68 WorkBuddy 任务赚积分巡检(2026-10-29 立):四族 growth/travel/activity/blackcat,
# 双门控 WORKBUDDY_TASKS_ENABLED(节拍开关,默认 off)+ WORKBUDDY_TASKS_LIVE_RUN
# (写侧开关,默认 off ⇒ 调度轮只 dry-run)。
_JOB_ID_WB_TASKS = "workbuddy_task_sweep"
# 豆包任务赚积分巡检(2026-11-16 立):签到之外的 select_work_fields/里程碑/已完成
# 任务领取。双门控 DOUBAO_TASKS_ENABLED(调度)+ DOUBAO_TASKS_LIVE_RUN(写侧)。
# 契约唯一源 = app/services/checkin_doubao.py(线上 bundle 逐字实证)。
_JOB_ID_DOUBAO_TASKS = "doubao_task_sweep"
# MiniMax OAuth 换票端点(2026-10-24 抓包确认,客户端不在时的服务端续期出口)
_MINIMAX_TOKEN_URL = "https://account.minimax.cn/oauth2/token"

# 日级起批漂移(2026-10-16 风控第四件套):CronTrigger jitter = uniform(0, jitter)
# 加到触发时刻,每天起批时间在窗口内随机(08:05~08:12 / 10:05~10:10 / 08:10~08:15),
# 消除「每天同一秒起批」的机器信号(env CHECKIN_CRON_JITTER 可调,0 关闭)。
_CRON_JITTER = int(os.environ.get("CHECKIN_CRON_JITTER", "420"))

# 错过宽限(2026-12-08 立):APScheduler 默认 misfire_grace_time=1 秒,事件循环
# 被同步 DB/平台请求占住数秒时该轮 job 会被静默跳过并顺延到次日(当日 Qoder
# 10:05 窗口实测整轮丢失)。放宽到 1 小时,错过只在容差内补一次(coalesce)。
_MISFIRE_GRACE_SECONDS = int(os.environ.get("CHECKIN_MISFIRE_GRACE_SECONDS", "3600"))

# 启动补偿(2026-11-04 立):进程内 cron 轮次会被重启从中间切断(实测 08:05 主窗口
# 跑到 08:06:58,08:06:59 进程被优雅关闭,本轮总结行未打出、当天不再有人管)。
# 调度器**没有**「本轮跑到第几个」的持久账本 —— 只有 checkin_records 的逐账号
# 结果,故补偿判据只能落在这份持久结果上:今天该侧节拍窗口已过 ∧ 该侧仍有
# enabled 账号今日无 ok 记录 ⇒ 判为「被切断/未完成」,只补这批账号。
# 环境变量:CHECKIN_STARTUP_COMPENSATION_ENABLED(缺省 true)/
# CHECKIN_STARTUP_COMPENSATION_GRACE_MINUTES(缺省 120)/ ..._DELAY_SECONDS(缺省 90)。
# 宽限(分钟):节拍计划时刻之后超过这么久就不再补。默认 120 分钟 = 相邻同侧
# 节拍的量级(Qoder 10:05→11:00→12:30 的间距),再晚就跨过下一次同类窗口,
# 补跑会和下一个正常轮次叠在同一语义上;早上被切断的轮次也不该拖到下午才补。
_STARTUP_COMPENSATION_DEFAULT_GRACE_MINUTES = 120
# 启动后延迟(秒):避开「刚注册就撞上同一分钟」的 cron 触发,并等服务真正就绪。
_STARTUP_COMPENSATION_DEFAULT_DELAY_SECONDS = 90

# RP-22 缺口①(2026-11-18):签到建表 ensure_tables() 原为静默 fail-open——抛错即
# return,13 个签到 job 一个都不注册,却看似健康(实测 2026-11-18 07:26/07:32 两次
# 重启各留一条无 traceback 的 WARNING,08:05 主窗口整批未跑,而启动补偿窗口仅
# ±120 分钟 ⇒ 单点窗口错过即不可逆且无告警)。收紧为「结构化 ERROR + 有限指数退避
# 重试」:重试耗尽仍失败才放弃,且绝不向 lifespan re-raise(main.py:483-486 会二次
# 吞掉,fail-open 契约不动)。1+2+4+8 = 15s 内共 5 次尝试,覆盖瞬时 DB 不可达。
_ENSURE_TABLES_MAX_ATTEMPTS = 5
_ENSURE_TABLES_BACKOFF_SEC = 1.0


class RateLimitedError(RuntimeError):
    """平台限流/出站全局暂停中:手动入口映射 HTTP 429,调用方应立刻停手。"""

    def __init__(self, message: str, remaining: float = 0.0) -> None:
        self.remaining = remaining
        super().__init__(message)


class CooldownActiveError(RuntimeError):
    """账号处于冷却期:手动入口映射 HTTP 429(尊重冷却,不给绕过口子)。"""

    def __init__(self, account_name: str, until: datetime) -> None:
        self.until = until
        remaining = max(0.0, (until - datetime.now(UTC)).total_seconds())
        super().__init__(
            f"账号 {account_name} 处于冷却期, {remaining:.0f}s 后解冻({until.isoformat()})"
        )


def partition_platforms(
    accounts: list[dict[str, Any]],
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """按平台拆分账号列表,返回 (非窗口平台走零点/主窗口, 窗口平台走固定窗口)。

    platform 缺失按 'trae' 处理(存量账号语义,与 store 默认列值一致)。
    workbuddy 随零点/主窗口跑(2026-10-12:Buddy 加油站每日 00:00(UTC+8)后随时
    可领,无需独立窗口;引擎分发在 checkin_one 按 platform 进行)。纯函数。

    2026-11-12 扩义:qoder(10:05)与 zcode(19:05)都是"固定窗口平台",同侧
    返回;两侧作业在各自窗口/补跑时刻用 is_zcode_account 反选自己的号,**绝不
    跨窗互打**(引擎与风控出口不同)。_run_batch 对非目标平台的号只会留下
    "当天窗口未到"的失败记录 ⇒ `_settled_today`(只认 ok=true)不受影响。
    """
    main_side: list[dict[str, Any]] = []
    qoder_side: list[dict[str, Any]] = []
    for acc in accounts:
        if acc.get("platform") in ("qoder", "zcode"):
            qoder_side.append(acc)
        else:
            main_side.append(acc)
    return main_side, qoder_side


def classify_checkin_result(result: dict[str, Any]) -> str:
    """签到结果三分类(可观测性口径唯一实现):claimed / skipped / failed。

    ok=true 同时覆盖「本次真的领取成功」与「平台侧今日已签、本次跳过」——
    前者引擎 action=checkin/claim,后者 action=skip_already。把两者都算「成功」
    会让运营面看不出自动签到到底有没有真领到东西(2026-10-24 实测:8 条 ok=true
    全是 skip_already、0 条 claim,汇总却报「成功 8」)。判定自动签到是否好使,
    只认 claimed 且 credits_delta > 0。
    """
    if not result.get("ok"):
        return "failed"
    action = str(result.get("action") or "")
    if action == "skip_already":
        return "skipped"
    return "claimed"


def _cooldown_end(cooldown_seconds: int | None) -> datetime | None:
    """由引擎给的 cooldown_seconds 计算冷却结束时刻。0/None → 不冷却(None)。"""
    if not cooldown_seconds or cooldown_seconds <= 0:
        if cooldown_seconds is not None and cooldown_seconds < 0:
            return datetime.now(UTC) + timedelta(days=_PERMANENT_COOLDOWN_DAYS)
        return None
    return datetime.now(UTC) + timedelta(seconds=cooldown_seconds)


# Qoder 补跑轮次计数持久化(2026-12-08 立):此前只在内存自增,进程重启计数归零
# ⇒ 一天内多次重启会让"每日 3 轮"上限失效(当日实测 126 条同文补跑,8 轮以上)。
# 落盘一天一条,重启后按自然日恢复计数。
#
# 状态目录(2026-12-08 二修):默认 <repo>/.ihui-agent/state,允许
# IHUI_AGENT_STATE_DIR 覆盖 —— 单测 conftest 统一把它指到系统临时目录,
# 杜绝"跑测试把生产状态文件写脏"(当日实测:单测把 qoder-rounds 打满,
# 后续用例假红)。
def _state_dir() -> Path:
    override = os.environ.get("IHUI_AGENT_STATE_DIR")
    if override and override.strip():
        return Path(override)
    return Path(__file__).resolve().parents[4] / ".ihui-agent" / "state"


def _qoder_round_state_path() -> Path:
    return _state_dir() / "qoder-rounds.json"


def _load_qoder_rounds(day: date) -> int:
    try:
        data = json.loads(_qoder_round_state_path().read_text(encoding="utf-8"))
        return max(0, int(data.get(day.isoformat(), 0)))
    except Exception:
        return 0


def _save_qoder_rounds(day: date, rounds: int) -> None:
    try:
        path = _qoder_round_state_path()
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(
            json.dumps({day.isoformat(): rounds}, ensure_ascii=False),
            encoding="utf-8",
        )
    except Exception:
        # 计数落盘失败不阻断补跑语义:本轮已计入内存,最坏退化为重启后少拦几轮。
        pass


def _cron_enabled() -> bool:
    """CHECKIN_CRON_ENABLED 是否为 "true";start() 与 status() 共用同一读取,防漂移。

    代码缺省为 false(测试/裸跑安全);部署入口(docker-compose.yml 与
    deploy\\scripts\\prod-bundle\\svc\\run-ai.ps1)以「未设置则 true」注入。
    """
    return os.environ.get("CHECKIN_CRON_ENABLED", "false").lower() == "true"


def _minimax_server_refresh_enabled() -> bool:
    """签到侧自轮换 MiniMax refreshToken —— **永久关闭**(2026-12-08 定案)。

    立因:mcode 的 refresh_token 是**轮换型、一次性**。续票必须只有一个消费者:
    号池 `refreshOne`(带账号级换票锁 + CAS)与签到侧/手工脚本各换一次 = 后者拿
    已被上游消费的旧票重放 ⇒ invalid_grant ⇒ **整条 grant 被吊销**(2026-12-08
    MiniMax 掉号实证:本地 auth.json 链与号池链同时 401)。

    现在唯一轮换者是 `minimax_token_broker`(提前 4h + token_journal 日志先行),
    本函数恒 False:任何环境下都不再恢复「签到侧自轮换」这条路,避免第二次上线
    又变成双消费者。要恢复续票,只改 broker,不要动这里。
    """
    return False


def _job_cron_expr(trigger: Any) -> str:
    """把 APScheduler trigger 压成 cron 表达式,供启动日志核对注册了什么。

    CronTrigger 只用 hour/minute(本调度器全部 job 均如此),其余位写 *;
    IntervalTrigger 压成 ``*/N * * * *`` 的分钟形态。
    """
    fields = getattr(trigger, "fields", None)
    if fields:
        named = {field.name: str(field) for field in fields}
        if "hour" in named and "minute" in named:
            return f"{named['minute']} {named['hour']} * * *"
    interval = getattr(trigger, "interval", None)
    if interval is not None:
        minutes = int(interval.total_seconds() // 60)
        return f"*/{max(minutes, 1)} * * * *"
    return str(trigger)


def _wb_tasks_sweep_minutes() -> int:
    """WorkBuddy 任务巡检节拍(分钟):单一真源,start() 注册 job 与 status() 展示共用。

    下限 5 分钟(六族一轮本身多次网络往返,再密就是自己打自己);上不封顶。
    两处各写一遍 int()/max() 必然漂移(前端显示 180、实际跑 5 之类),故抽此函数。
    """
    return max(5, int(settings.workbuddy_tasks_sweep_minutes))


def _doubao_task_sweep_hours() -> list[int]:
    """豆包任务巡检小时集合(单一真源:start() 注册与 status() 展示共用)。

    DOUBAO_TASKS_CRON_HOURS 逗号分隔,越界值丢弃;全空 ⇒ [0, 8] 兜底(签到之后)。
    去重排序,防同一小时注册两条同名 job(replace_existing 会静默覆盖,日志失真)。
    """
    raw = str(settings.doubao_tasks_cron_hours or "")
    hours: list[int] = []
    for part in raw.split(","):
        part = part.strip()
        if not part:
            continue
        try:
            hour = int(part)
        except ValueError:
            continue
        if 0 <= hour <= 23 and hour not in hours:
            hours.append(hour)
    return sorted(hours) or [0, 8]


# wb_tasks.not_running_reason 的机器枚举(三端按这个字符串分支,取值只此一份)
WbTasksNotRunningReason = Literal[
    "tasks_gate_off",
    "cron_gate_off",
    "scheduler_not_started",
    "job_not_registered",
]


def _wb_tasks_not_running_reason(
    *,
    tasks_enabled: bool,
    cron_enabled: bool,
    started: bool,
    job_registered: bool,
) -> WbTasksNotRunningReason | None:
    """WorkBuddy 任务巡检「为什么没在跑」的唯一判序(纯函数,自上而下第一个命中)。

    抽成纯函数的原因:判序一旦只写在 status() 的 if 链里,文档与前端各抄一份
    必然漂移(§0.6);用例直接喂参数验五档,不依赖真起调度器。

    1. job 现在真注册着(且调度器已 start)⇒ None:没有"为什么没跑"可说;
    2. 任务门关 ⇒ tasks_gate_off(WORKBUDDY_TASKS_ENABLED 是这条 job 的专闸,
       排在总闸前:红牌先指"能当场整改的那一格",总闸同时关时也是它更该先动);
    3. 任务门开而总闸关 ⇒ cron_gate_off(CHECKIN_CRON_ENABLED 关 ⇒ start() 直接
       return,整条函数体都进不去);
    4. 两门皆开但调度器没起来 ⇒ scheduler_not_started(建表失败 / start() 抛异常
       被 main.py 的 lifespan 吞掉 / 压根没跑到 lifespan ⇒ 进程里没有 scheduler);
    5. 调度器起来了但该 job 不在注册表 ⇒ job_not_registered(改完 .env 没重启这类
       进程内不一致:start() 有 `if self._started: return` 短路,热改环境变量不会
       补注册)。

    四档非 None 都是「配置看起来开了但活儿不会干」,必须让人一眼分辨卡在哪一层。
    """
    if started and job_registered:
        return None
    if not tasks_enabled:
        return "tasks_gate_off"
    if not cron_enabled:
        return "cron_gate_off"
    if not started:
        return "scheduler_not_started"
    return "job_not_registered"


# ---------------------------------------------------------------------------
# Qoder 补跑轮的口径(2026-11-01):时刻解析 / 北京自然日 / 「今日已有结果」判定
# ---------------------------------------------------------------------------


def _parse_hhmm(raw: str) -> tuple[int, int] | None:
    """把 "HH:MM" 解成 (hour, minute);任何不合规写法回 None(调用方整条忽略)。"""
    parts = raw.strip().split(":")
    if len(parts) != 2:
        return None
    hh, mm = parts
    # 分钟必须两位(11:5 这种含糊写法一律不认);小时容许 1~2 位(9:30 可读且无歧义)
    if len(hh) not in (1, 2) or len(mm) != 2:
        return None
    if not (hh.isdigit() and mm.isdigit()):
        return None
    hour, minute = int(hh), int(mm)
    if not (0 <= hour <= 23 and 0 <= minute <= 59):
        return None
    return hour, minute


def _retry_times(env_name: str, default_times: str, label: str) -> list[tuple[int, int]]:
    """补跑时刻解析:start() 注册 job 与 status() 展示共用单一真源(qoder/zcode 同型)。

    逗号分隔的 HH:MM;非法条目**整条忽略并告警**,不抛异常也不拖累其它条目 ——
    一个手抖的 "25:00" 不该把整条补跑腿连带弄没(那等价于当天漏签)。空/未配置
    回落默认;重复时刻去重保序(同一个 id 不能注册两次)。
    """
    raw = os.environ.get(env_name) or default_times
    out: list[tuple[int, int]] = []
    for item in raw.split(","):
        text = item.strip()
        if not text:
            continue
        parsed = _parse_hhmm(text)
        if parsed is None:
            logger.warning(
                "[checkin_scheduler] %s 条目非法已忽略: %r(应为 HH:MM,00:00~23:59)",
                env_name,
                text,
            )
            continue
        if parsed not in out:
            out.append(parsed)
    return out


def _qoder_retry_times() -> list[tuple[int, int]]:
    return _retry_times("CHECKIN_QODER_RETRY_TIMES", _QODER_RETRY_DEFAULT_TIMES, "Qoder")


def _zcode_retry_times() -> list[tuple[int, int]]:
    return _retry_times("CHECKIN_ZCODE_RETRY_TIMES", _ZCODE_RETRY_DEFAULT_TIMES, "ZCode")


def _qoder_retry_job_id(hour: int, minute: int) -> str:
    """补跑 job id:start() 注册与 status() 取 next_run_time 必须算出同一个名字。"""
    return f"{_JOB_ID_QODER_RETRY}_{hour:02d}{minute:02d}"


def _zcode_retry_job_id(hour: int, minute: int) -> str:
    return f"{_JOB_ID_ZCODE_RETRY}_{hour:02d}{minute:02d}"


def is_zcode_account(acc: dict[str, Any]) -> bool:
    """账号是否走 ZCode 19:05 波谷额度窗口(纯判据,供分拆与补跑共用)。"""
    return acc.get("platform") == "zcode"


def _cn_day(instant: datetime) -> date:
    """把任意时刻折成 Asia/Shanghai 自然日(每日 00:00 UTC+8 换日,不是 UTC 0 点)。

    补跑判定必须按**北京日**折日:2026-11-01 的实证跨了 UTC 日界 —— UTC
    15:30 == 北京 11-01 23:30 仍属"今天";UTC 16:30 == 北京 11-02 00:30 已是
    "明天"。按 UTC 折日会把 00:00~08:00 的记录算到前一天,补跑就会对着昨天
    已领的号再打一遍。naive 时间按 UTC 解释(库里 created_at 是 timestamptz,
    恒为 aware;naive 只可能来自测试手写)。
    """
    if instant.tzinfo is None:
        instant = instant.replace(tzinfo=UTC)
    return instant.astimezone(_CN_TZ).date()


def _cn_day_start(day: date) -> datetime:
    """Asia/Shanghai 某自然日 00:00 的 aware datetime(给 store 当查询下界)。"""
    return datetime.combine(day, time.min, tzinfo=_CN_TZ)


# task-run 执行留痕记录的 action 前缀(见 checkin.py run_account_task)。
# 这类记录的 ok 反映的是「任务族执行结果」,不是签到结算结果,不得顶替签到。
_TASK_RUN_ACTION_PREFIX = "task-run"


def _settled_today(record: dict[str, Any], today: date) -> bool:
    """该记录是否构成「今日已有确定结果」:同一北京自然日 ∧ ok=true。

    ok=true 同时覆盖 claim/checkin(本次真领到)与 skip_already(平台侧今日
    已签)—— 两者都表示"这个号今天不用再打了"。失败记录、昨天的成功记录、
    created_at 读不出来的脏行,一律不算(宁可补一次,不可漏签)。

    action 以 "task-run" 开头的是**执行留痕**而非签到结果(ok 表示任务族跑
    成功与否),即便 ok=true 也不能算「今日已结算」—— 否则该账号会被跳过
    当日签到与启动补偿,造成真业务破坏。
    """
    action = record.get("action")
    if isinstance(action, str) and action.startswith(_TASK_RUN_ACTION_PREFIX):
        return False
    # claim_required = 平台明确可领但自动领取未完成(如浏览器不可用/验证失败)。
    # 即便历史版本误把 ok 置真(2027-01-01 前的小浣熊记录),也绝不能算今日结算,
    # 否则当天剩余时间不会补领。
    if action == "claim_required":
        return False
    if record.get("ok") is not True:
        return False
    created = record.get("created_at")
    if not isinstance(created, datetime):
        return False
    return _cn_day(created) == today


# ---------------------------------------------------------------------------
# 启动补偿(2026-11-04):判据纯函数(可注入 now,脱离 DB / 调度器单测)
# ---------------------------------------------------------------------------


def _startup_compensation_enabled() -> bool:
    """CHECKIN_STARTUP_COMPENSATION_ENABLED 是否为 true(缺省 true:默认就该补)。"""
    return os.environ.get("CHECKIN_STARTUP_COMPENSATION_ENABLED", "true").lower() == "true"


def _startup_compensation_grace_minutes() -> int:
    """宽限分钟数(缺省 120):节拍计划时刻之后超过这么久就不再补。

    非法值/负数:告警后回落缺省值(不让一个手抖的配置把补偿整条悄悄关死,
    也不静默吞掉配置错误)。
    """
    raw = os.environ.get("CHECKIN_STARTUP_COMPENSATION_GRACE_MINUTES")
    if raw is None or not raw.strip():
        return _STARTUP_COMPENSATION_DEFAULT_GRACE_MINUTES
    try:
        value = int(raw)
    except ValueError:
        logger.warning(
            "[checkin_scheduler] CHECKIN_STARTUP_COMPENSATION_GRACE_MINUTES 非法已回落缺省 %d: %r",
            _STARTUP_COMPENSATION_DEFAULT_GRACE_MINUTES,
            raw,
        )
        return _STARTUP_COMPENSATION_DEFAULT_GRACE_MINUTES
    if value < 0:
        logger.warning(
            "[checkin_scheduler] CHECKIN_STARTUP_COMPENSATION_GRACE_MINUTES 为负已按 0 处理: %d",
            value,
        )
        return 0
    return value


def _startup_compensation_delay_seconds() -> int:
    """启动后延迟秒数(缺省 90,负数按 0)。"""
    raw = os.environ.get("CHECKIN_STARTUP_COMPENSATION_DELAY_SECONDS")
    if raw is None or not raw.strip():
        return _STARTUP_COMPENSATION_DEFAULT_DELAY_SECONDS
    try:
        value = int(raw)
    except ValueError:
        logger.warning(
            "[checkin_scheduler] CHECKIN_STARTUP_COMPENSATION_DELAY_SECONDS 非法已回落缺省 %d: %r",
            _STARTUP_COMPENSATION_DEFAULT_DELAY_SECONDS,
            raw,
        )
        return _STARTUP_COMPENSATION_DEFAULT_DELAY_SECONDS
    return max(0, value)


@dataclass(frozen=True)
class _SigningBeat:
    """一个**会真正签到**的节拍;同 side 的窗口语义一致,补跑口径也一致。"""

    label: str
    job_id: str
    hour: int
    minute: int
    side: Literal["main", "qoder", "zcode"]

    def scheduled_today(self, day: date) -> datetime:
        return datetime.combine(day, time(self.hour, self.minute), tzinfo=_CN_TZ)


def _signing_beats() -> list[_SigningBeat]:
    """今天全部签到节拍(升序):零点 / 主窗口 / Qoder 窗口 / Qoder 补跑。

    刻意不含 06:00 状态探针与 08:10 积分快照:
    - 探针按设计「未签账号不落记录」⇒ 它有没有被切断**不可判定**(没有逐账号
      完成痕迹);补偿探针等于对全量账号再做一次查询,价值只剩 UI 提前亮,
      而这点会被随后的签到节拍覆盖;
    - 积分快照不是签到,补它不解决「当天没人签」。
    """
    beats = [
        _SigningBeat("零点窗口", _JOB_ID_MIDNIGHT, 0, 5, "main"),
        _SigningBeat("主窗口", _JOB_ID, 8, 5, "main"),
        _SigningBeat("Qoder窗口", _JOB_ID_QODER, 10, 5, "qoder"),
        _SigningBeat("ZCode窗口", _JOB_ID_ZCODE, 19, 5, "zcode"),
    ]
    for retry_hour, retry_minute in _qoder_retry_times():
        beats.append(
            _SigningBeat(
                "Qoder补跑",
                _qoder_retry_job_id(retry_hour, retry_minute),
                retry_hour,
                retry_minute,
                "qoder",
            )
        )
    for retry_hour, retry_minute in _zcode_retry_times():
        beats.append(
            _SigningBeat(
                "ZCode补跑",
                _zcode_retry_job_id(retry_hour, retry_minute),
                retry_hour,
                retry_minute,
                "zcode",
            )
        )
    return beats


def plan_startup_compensation(
    now: datetime,
    beats: list[_SigningBeat],
    grace_minutes: int,
) -> list[_SigningBeat]:
    """纯函数:本次启动要补的节拍(每侧至多一个 = 该侧最晚的合格节拍)。

    判据逐条(全部满足才进补跑):
    1. 只取**今天**的节拍(Asia/Shanghai 折日)—— 昨天/明天一律不补;
    2. 计划时刻已过(scheduled <= now)—— 未到点的交给 cron 自己跑;
    3. 距计划时刻 ≤ grace_minutes —— 窗口结束过久不补(不越权);
    4. 同侧多个合格节拍只留**最晚**一个:更晚的窗口天然覆盖同一批账号,
       一次启动补两轮等于对同一批待补号叠打(风控红线)。

    naive now 按 UTC 解释(与 _cn_day 同口径)。返回按计划时刻升序,日志稳定。
    """
    if now.tzinfo is None:
        now = now.replace(tzinfo=UTC)
    today = _cn_day(now)
    latest: dict[str, tuple[datetime, _SigningBeat]] = {}
    for beat in beats:
        scheduled = beat.scheduled_today(today)
        if scheduled > now:
            continue
        if now - scheduled > timedelta(minutes=grace_minutes):
            continue
        prev = latest.get(beat.side)
        if prev is None or scheduled > prev[0]:
            latest[beat.side] = (scheduled, beat)
    return [beat for _scheduled, beat in sorted(latest.values(), key=lambda item: item[0])]


# ---------------------------------------------------------------------------
# 分散槽位签到(2026-12-08 立,李总定案:「不可以一次批量跑,谁都得风控」)
# ---------------------------------------------------------------------------
#
# 立因:2026-12-08 实测,08:05 主窗口一次打 7~9 个豆包号,早高峰被平台判成
# 「疑似批量」⇒ 整批回 710010702(临时只读);同一批会话中午单发全部恢复可写。
# 平台判风控看的是「同一出口、同一小段时间里一串不同账号」的形态,批内把间隔
# 从 8~45 秒拉长到分钟级也只是把形态拉稀,没改变「一次批量」这件事本身。
#
# 方案:签到从「窗口批量」改成「每号一个独立随机时刻」——
#   ① 每天生成一张计划表:main/qoder/zcode 三侧各自在窗口内给每个号分配一个
#      随机时刻,相邻号默认间隔 15~40 分钟(_SPACED_GAP_MIN/MAX_MINUTES);
#   ② 每 _SPACED_TICK_MINUTES(默认 3)分钟 tick 一次,每个 tick **最多签 1 个号**,
#      且全局任意两次签到开始至少间隔 _SPACED_MIN_GAP_SECONDS(默认 600 秒);
#   ③ 失败号不整批重打:该号隔 2~4 小时再补,每日最多 _SPACED_MAX_ATTEMPTS 次,
#      补不上就今日放弃、明日重排(不再拿死号反复撞风控);
#   ④ 计划落盘 .ihui-agent/state/checkin-spaced.json ⇒ 进程重启后接着按原计划
#      走,不会把当天没签的号一次性堆到恢复时刻重打。
#
# 机器看到的形态 = 一天中不同时刻、不同账号各自签到,与多个真人各自操作无法区分。

def _spaced_state_path() -> Path:
    """分散计划状态文件(与 Qoder 轮次同用 _state_dir,测试面可整体改道)。"""
    return _state_dir() / "checkin-spaced.json"


_JOB_ID_SPACED = "checkin_spaced_tick"
# 三侧窗口(计划起点/终点,Asia/Shanghai):main 08:30 起、Qoder 10:15(活动 10:00
# 下发后)、ZCode 19:10(官方 19:00 开放)。终点留足摊开空间。
_SPACED_SIDE_WINDOW: dict[str, tuple[int, int, int, int]] = {
    "main": (8, 30, 23, 0),
    "qoder": (10, 15, 23, 0),
    "zcode": (19, 10, 23, 30),
}
# 状态探针(只读/幂等 claim)与积分快照(只读)同样不能一秒一串:账号之间默认
# 30~90 秒 / 5~15 秒(动态读 env,测试面可设 0 不真睡)。
def _probe_jitter() -> tuple[float, float]:
    return _env_pair("CHECKIN_PROBE_JITTER_MIN", 30.0, "CHECKIN_PROBE_JITTER_MAX", 90.0)


def _credits_jitter() -> tuple[float, float]:
    return _env_pair("CHECKIN_CREDITS_JITTER_MIN", 5.0, "CHECKIN_CREDITS_JITTER_MAX", 15.0)


def _env_pair(lo_key: str, lo_default: float, hi_key: str, hi_default: float) -> tuple[float, float]:
    """读一组 min/max 环境变量,非法值回落缺省,保证 hi ≥ lo。"""
    try:
        lo = max(0.0, float(os.environ.get(lo_key, lo_default)))
    except ValueError:
        lo = lo_default
    try:
        hi = max(lo, float(os.environ.get(hi_key, hi_default)))
    except ValueError:
        hi = max(lo, hi_default)
    return lo, hi


def _spaced_enabled() -> bool:
    """分散槽位模式开关(默认开;CHECKIN_SPACED_MODE=0 回落到旧批处理腿)。"""
    return os.environ.get("CHECKIN_SPACED_MODE", "1") != "0"


def _spaced_tick_minutes() -> int:
    raw = os.environ.get("CHECKIN_SPACED_TICK_MINUTES")
    if raw is None or not raw.strip():
        return 3
    try:
        return max(1, int(raw))
    except ValueError:
        logger.warning("[checkin_scheduler] CHECKIN_SPACED_TICK_MINUTES 非法,按 3 处理: %r", raw)
        return 3


def _qwenwork_reconcile_minutes() -> int:
    raw = os.environ.get("CHECKIN_QWENWORK_RECONCILE_MINUTES")
    if raw is None or not raw.strip():
        return 30
    try:
        return max(5, int(raw))
    except ValueError:
        logger.warning(
            "[checkin_scheduler] CHECKIN_QWENWORK_RECONCILE_MINUTES 非法,按 30 处理: %r",
            raw,
        )
        return 30


def _raccoon_reconcile_minutes() -> int:
    raw = os.environ.get("CHECKIN_RACCOON_RECONCILE_MINUTES")
    if raw is None or not raw.strip():
        return 30
    try:
        return max(5, int(raw))
    except ValueError:
        logger.warning(
            "[checkin_scheduler] CHECKIN_RACCOON_RECONCILE_MINUTES 非法,按 30 处理: %r",
            raw,
        )
        return 30


def _spaced_min_gap_seconds() -> float:
    raw = os.environ.get("CHECKIN_SPACED_MIN_GAP_SECONDS")
    if raw is None or not raw.strip():
        return 600.0
    try:
        return max(0.0, float(raw))
    except ValueError:
        logger.warning("[checkin_scheduler] CHECKIN_SPACED_MIN_GAP_SECONDS 非法,按 600 处理: %r", raw)
        return 600.0


def _spaced_gap_minutes() -> tuple[float, float]:
    lo_raw = os.environ.get("CHECKIN_SPACED_GAP_MIN_MINUTES")
    hi_raw = os.environ.get("CHECKIN_SPACED_GAP_MAX_MINUTES")
    try:
        lo = max(1.0, float(lo_raw)) if lo_raw and lo_raw.strip() else 15.0
    except ValueError:
        lo = 15.0
    try:
        hi = float(hi_raw) if hi_raw and hi_raw.strip() else 40.0
    except ValueError:
        hi = 40.0
    return lo, max(lo, hi)


def _spaced_max_attempts() -> int:
    raw = os.environ.get("CHECKIN_SPACED_MAX_ATTEMPTS")
    if raw is None or not raw.strip():
        return 3
    try:
        return max(1, int(raw))
    except ValueError:
        return 3


def _spaced_retry_delay_minutes() -> tuple[float, float]:
    lo_raw = os.environ.get("CHECKIN_SPACED_RETRY_MIN_MINUTES")
    hi_raw = os.environ.get("CHECKIN_SPACED_RETRY_MAX_MINUTES")
    try:
        lo = max(1.0, float(lo_raw)) if lo_raw and lo_raw.strip() else 120.0
    except ValueError:
        lo = 120.0
    try:
        hi = float(hi_raw) if hi_raw and hi_raw.strip() else 240.0
    except ValueError:
        hi = 240.0
    return lo, max(lo, hi)


def _spaced_network_retry_delay_minutes() -> tuple[float, float]:
    """网络类瞬断的短退避:本机 DNS/连接抖动不是账号风控,不该等 2~4 小时。"""
    lo_raw = os.environ.get("CHECKIN_SPACED_NETWORK_RETRY_MIN_MINUTES")
    hi_raw = os.environ.get("CHECKIN_SPACED_NETWORK_RETRY_MAX_MINUTES")
    try:
        lo = max(1.0, float(lo_raw)) if lo_raw and lo_raw.strip() else 10.0
    except ValueError:
        lo = 10.0
    try:
        hi = float(hi_raw) if hi_raw and hi_raw.strip() else 20.0
    except ValueError:
        hi = 20.0
    return lo, max(lo, hi)


def _is_transient_network_failure(result: dict[str, Any] | None) -> bool:
    """签到失败是否属于本机网络瞬断(而非账号/风控/业务失败)。"""
    if not isinstance(result, dict) or result.get("ok"):
        return False
    if result.get("http_status") not in (None, 0):
        return False
    message = str(result.get("message") or "")
    tokens = (
        "网络异常",
        "不可达",
        "超时",
        "timeout",
        "Timeout",
        "Connect",
        "getaddrinfo",
        "All connection attempts failed",
    )
    return any(token in message for token in tokens)


# 同一平台同一手机号只保留一枚号(2026-12-08):
# 号池同步(_sync_pool_state 的 enabled 分支)会把号池里活着的行重新置 enabled=true,
# 3591/3644 这类 "#dup" 历史重复号因此每轮被复活,计划里当成两个号各签一次 ——
# 同一账号连打两次写口,等于给风控递刀。去重以 11 位手机号为主键(名称前缀/后缀
# 不参与),同组合保留 id 最大的新票(凭证通常更新)。
_DUP_PHONE_RE = re.compile(r"(?<!\d)1\d{10}(?!\d)")


def _account_phone_key(acc: dict[str, Any]) -> tuple[str, str] | None:
    name = str(acc.get("name") or "")
    m = _DUP_PHONE_RE.search(name)
    if not m:
        return None
    return (str(acc.get("platform") or ""), m.group(0))


def _dedupe_checkin_accounts(
    accounts: list[dict[str, Any]],
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """按 (平台, 手机号) 去重;返回 (保留列表, 跳过列表)。纯函数。"""
    groups: dict[tuple[str, str], list[dict[str, Any]]] = {}
    for acc in accounts:
        key = _account_phone_key(acc)
        if key is None:
            continue
        groups.setdefault(key, []).append(acc)
    skipped: list[dict[str, Any]] = []
    skip_ids: set[int] = set()
    for rows in groups.values():
        if len(rows) <= 1:
            continue
        ordered = sorted(rows, key=lambda a: int(a.get("id") or 0))
        for dup in ordered[:-1]:
            skipped.append(dup)
            skip_ids.add(int(dup.get("id") or 0))
    kept = [a for a in accounts if int(a.get("id") or 0) not in skip_ids]
    return kept, skipped


def _qoder_activity_ttl_minutes() -> float:
    raw = os.environ.get("CHECKIN_QODER_ACTIVITY_TTL_MINUTES")
    try:
        return max(10.0, float(raw)) if raw and raw.strip() else 60.0
    except ValueError:
        return 60.0


def _epoch_of(value: Any) -> float | None:
    """把 expires_at 的两种存量形态(ISO 串 / epoch 秒)统一成 epoch 秒。"""
    if isinstance(value, (int, float)):
        return float(value)
    if isinstance(value, str):
        s = value.strip()
        if not s:
            return None
        try:
            return float(s) if s.replace(".", "", 1).isdigit() else datetime.fromisoformat(s).timestamp()
        except ValueError:
            return None
    return None


def _spaced_slot_times(
    start: datetime, end: datetime, count: int, rng: Any = random
) -> list[datetime]:
    """纯函数:在 [start, end] 内给 count 个号分配随机时刻。

    相邻间隔取 _spaced_gap_minutes() 的均匀随机;总间隔超出窗口时等比压缩
    (保留相对随机性),保证最后一个号仍落在窗口终点之前。
    """
    if count <= 0:
        return []
    if count == 1:
        return [start]
    if end <= start:
        return [start] * count
    lo, hi = _spaced_gap_minutes()
    gaps = [rng.uniform(lo, hi) for _ in range(count - 1)]
    span = (end - start).total_seconds() / 60.0
    total = sum(gaps)
    if total > span:
        scale = span / total
        gaps = [gap * scale for gap in gaps]
    slots = [start]
    for gap in gaps:
        slots.append(slots[-1] + timedelta(minutes=gap))
    return slots


def _build_spaced_plan(
    accounts: list[dict[str, Any]], now: datetime, rng: Any = random
) -> dict[str, str]:
    """纯函数:按三侧窗口给每个账号分配今天的随机签到时刻,返回 {id: ISO8601}。"""
    cn_now = now.astimezone(_CN_TZ)
    today = cn_now.date()
    main_side, window_side = partition_platforms(accounts)
    sides: dict[str, list[dict[str, Any]]] = {
        "main": main_side,
        "qoder": [acc for acc in window_side if not is_zcode_account(acc)],
        "zcode": [acc for acc in window_side if is_zcode_account(acc)],
    }
    plan: dict[str, str] = {}
    for side, side_accounts in sides.items():
        if not side_accounts:
            continue
        start_h, start_m, end_h, end_m = _SPACED_SIDE_WINDOW[side]
        window_start = datetime.combine(today, time(start_h, start_m), tzinfo=_CN_TZ)
        window_end = datetime.combine(today, time(end_h, end_m), tzinfo=_CN_TZ)
        # 计划生成时窗口起点已过(晚启动/重启/盘中新增号)⇒ 从 now+5 分钟起排,
        # 不早于窗口起点;窗口终点已过则整体顺延,按账号数摊开足够空间。
        earliest = max(window_start, cn_now + timedelta(minutes=5))
        if earliest >= window_end:
            window_end = earliest + timedelta(minutes=max(30.0, 10.0 * len(side_accounts)))
        shuffled = list(side_accounts)
        rng.shuffle(shuffled)
        for acc, slot in zip(shuffled, _spaced_slot_times(earliest, window_end, len(shuffled), rng), strict=False):
            plan[str(acc["id"])] = slot.isoformat()
    return plan


def _load_spaced_state() -> dict[str, Any]:
    """读分散计划状态;文件坏/缺一律回落空 dict(不阻断签到)。"""
    try:
        data = json.loads(_spaced_state_path().read_text(encoding="utf-8"))
        if isinstance(data, dict):
            return data
    except Exception:
        pass
    return {}


def _save_spaced_state(state: dict[str, Any]) -> None:
    """原子落盘分散计划(临时件 + os.replace);写失败只告警,内存继续。"""
    try:
        path = _spaced_state_path()
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix(".tmp")
        tmp.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")
        os.replace(tmp, path)
    except Exception as e:  # noqa: BLE001 - 落盘失败不得阻断签到
        logger.warning("[checkin_scheduler] 分散计划落盘失败(内存继续): %s", e)


# ---------------------------------------------------------------------------
# 小浣熊本机凭据同步辅助(与 relay 导入同源:relay-account-pool.mjs --from raccoon)
# ---------------------------------------------------------------------------


def _b64url_decode(seg: str) -> bytes:
    pad = "=" * (-len(seg) % 4)
    return base64.urlsafe_b64decode(seg + pad)


def _decode_jwt_claims(token: str) -> dict[str, Any] | None:
    """只解 JWT payload(中段),不验签 —— 凭据来自本机客户端 auth.json,受信。"""
    parts = (token or "").split(".")
    if len(parts) != 3:
        return None
    try:
        claims = json.loads(_b64url_decode(parts[1]))
        return claims if isinstance(claims, dict) else None
    except Exception:  # noqa: BLE001 — 任意解码失败都视为非 JWT
        return None


def _resolve_local_pool_owner() -> str:
    """本机个人池归属,与 relay 导入默认口径一致(~/.wb-switch/pool-owner)。"""
    p = os.path.expanduser("~/.wb-switch/pool-owner")
    try:
        with open(p, encoding="utf-8") as f:
            val = f.read().strip()
        if val:
            return val
    except OSError:
        pass
    return POOL_SYNC_OWNER


class CheckinScheduler:
    """签到助手每日调度器(单例)。"""

    def __init__(self) -> None:
        self._scheduler: AsyncIOScheduler | None = None
        self._started: bool = False
        # WorkBuddy 本机重抽节流(秒):失败也等这么久再试,避免每轮都拉起无头 Chrome
        self._wb_extract_at: float = 0.0
        # WorkBuddy 客户端内存令牌扫描节流(秒)
        self._wb_memory_scan_at: float = 0.0
        # WorkBuddy 任务巡检「上一轮摘要」(2026-10-31 补):巡检结果原本只进日志,
        # 前端无从得知「自动跑没跑、领到几分」。这里留一份进程内只读快照给
        # status() 暴露。**进程内**语义:重启即清空(不是持久账本,不写 checkin_records
        # —— 做任务 ≠ 每日签到,不混表);多 worker 部署下各进程各自一份。
        self._wb_sweep_last: dict[str, Any] | None = None
        # 豆包任务巡检「上一轮摘要」(2026-11-16):与 WB 同语义,进程内只读快照,
        # 不写 checkin_records(做任务 ≠ 每日签到),由 status()["doubao_tasks"] 暴露。
        self._doubao_sweep_last: dict[str, Any] | None = None
        # Qoder 补跑轮防重入(2026-11-01):单轮最坏 200 号 × 错峰 8~45s 可跑近两
        # 小时,可能跨过下一个补跑时刻;两轮叠打会把同一批待补号打两遍。标志位只
        # 在进程内(多 worker 部署各算各的,见报告残留风险)。
        self._qoder_retry_running: bool = False
        # 补跑轮次账(2026-12-08 立):同一自然日最多 N 轮(见常量注),进程内计数,
        # 重启归零即重新给满额度 —— 重启本身已是异常事件,不额外冻结补跑。
        self._qoder_round_day: date | None = None
        self._qoder_rounds_today: int = 0
        # ZCode 补跑轮防重入(2026-11-12):与 Qoder 同型风险,同一时刻只允许一轮。
        self._zcode_retry_running: bool = False
        # 千问办公补跑/到账确认轮防重入(2027-01-01):与其它补跑同型,不叠打上游。
        self._qwenwork_reconcile_running: bool = False
        # 小浣熊每日积分补领轮防重入(2027-01-01):与千问办公补跑同型。
        self._raccoon_reconcile_running: bool = False
        # WorkBuddy 任务巡检防重入(启动补跑与 180 分钟间隔可能重叠)。
        self._wb_task_sweep_running: bool = False
        # 启动补跑后台任务句柄(由 stop() 统一取消,避免停服后遗留睡眠任务)。
        self._qwenwork_reconcile_boot_task: asyncio.Task[None] | None = None
        self._raccoon_reconcile_boot_task: asyncio.Task[None] | None = None
        self._doubao_beat_boot_task: asyncio.Task[None] | None = None
        self._wb_tasks_boot_task: asyncio.Task[None] | None = None
        # 启动补偿(2026-11-04):上一轮是否已跑过的**进程内**只读快照,供 status()
        # 暴露「补了哪个节拍、为什么、几个账号、结果如何」。进程内语义(重启即清空);
        # 幂等性不靠它,靠 checkin_records 的今日 ok 记录(见 run_startup_compensation)。
        self._startup_compensation_last: dict[str, Any] | None = None
        self._startup_compensation_task: asyncio.Task[None] | None = None
        # 批内互斥(2026-11-04):启动补偿与正常 cron 批在补位边界可能同时开跑,
        # 两批重叠会把同一批未落记录的号打两遍 ⇒ 全调度器同一时刻只允许一批。
        self._batch_running: bool = False
        # 分散槽位模式(2026-12-08 立,李总定案「不可以一次批量跑,谁都得风控」):
        # 只在 start() 里按 CHECKIN_SPACED_MODE 置真;未 start 的实例(单测/裸跑)
        # 保持旧批处理腿,既有用例语义不变。置真后所有窗口作业都退化为
        # 「生成当日计划 + 踢一次 tick」,签到由 _spaced_tick 单号完成。
        self._spaced_active: bool = False
        # 分散 tick 上一轮只读快照(进程内,status() 暴露;重启即清空)
        self._spaced_last: dict[str, Any] | None = None

    # ===== 启停(lifespan 钩子) =====

    async def start(self) -> None:
        """启动每日 00:05/08:05(非 Qoder)/10:05(Qoder)/补跑(CHECKIN_QODER_RETRY_TIMES,
        默认 11:00、12:30)定时任务(CHECKIN_CRON_ENABLED 控制全部 job;代码缺省 false,
        部署入口默认注入 true)。

        建表 fail-open:表建不出来时只告警,不阻塞主服务启动。
        """
        if self._started:
            return
        enabled = _cron_enabled()
        if not enabled:
            logger.warning(
                "[checkin_scheduler] CHECKIN_CRON_ENABLED=false, 每日签到 job 未注册"
                "(自动签到/积分快照都不会跑;开启:设置环境变量 CHECKIN_CRON_ENABLED=true 后重启服务)"
            )
            return
        # RP-22 缺口①(2026-11-18):原为静默 fail-open——ensure_tables() 抛错即 return,
        # cron 从未注册却看似健康(实测 07:26/07:32 两次重启各留一条无 traceback 的
        # WARNING,08:05 主窗口整批未跑)。收紧为「结构化 ERROR + 有限指数退避重试」;
        # 重试耗尽仍失败才放弃,且绝不向 lifespan re-raise(main.py:483-486 会二次
        # 吞掉,fail-open「不阻塞主服务启动」契约不动)。覆盖瞬时 DB 不可达形态。
        last_exc: Exception | None = None
        for attempt in range(1, _ENSURE_TABLES_MAX_ATTEMPTS + 1):
            try:
                await checkin_store.ensure_tables()
                last_exc = None
                break
            except Exception as e:  # noqa: BLE001 - 建表失败任意异常都要重试并最终落结构化日志
                last_exc = e
                will_retry = attempt < _ENSURE_TABLES_MAX_ATTEMPTS
                logger.error(
                    "[checkin_scheduler] 签到建表失败(ensure_tables)",
                    extra={
                        "event": "checkin_ensure_tables_failed",
                        "attempt": attempt,
                        "max_attempts": _ENSURE_TABLES_MAX_ATTEMPTS,
                        "will_retry": will_retry,
                        "error_type": type(e).__name__,
                    },
                    exc_info=True,
                )
                if will_retry:
                    await asyncio.sleep(_ENSURE_TABLES_BACKOFF_SEC * (2 ** (attempt - 1)))
        if last_exc is not None:
            logger.critical(
                "[checkin_scheduler] 签到建表重试耗尽,签到 cron 本轮不注册"
                "(签到功能本轮不可用;表建出来后需重启服务才恢复)",
                extra={
                    "event": "checkin_scheduler_degraded",
                    "max_attempts": _ENSURE_TABLES_MAX_ATTEMPTS,
                    "error_type": type(last_exc).__name__,
                },
            )
            return
        await self._restore_outbound_pause()
        # 分散槽位模式:CHECKIN_SPACED_MODE(默认开)。置真后 00:05/08:05/10:05/19:05
        # 等窗口作业全部退化为「生成当日计划 + 踢一次 tick」,签到由 _spaced_tick
        # 每 N 分钟最多签 1 个号完成(见文件头「分散槽位签到」注)。
        self._spaced_active = _spaced_enabled()
        # 本地变量持有实例:闭包里用 self._scheduler 会被 mypy 判成 Any|None(union-attr)
        scheduler = AsyncIOScheduler(timezone=_CN_TZ)
        self._scheduler = scheduler
        registered: list[str] = []

        def _add(func: Any, trigger: Any, job_id: str) -> None:
            """注册一个 job 并记账(启动日志用;不依赖具体 scheduler 的 get_jobs)。

            2026-12-08 实测:APScheduler 的 misfire_grace_time 默认 1 秒,而本进程
            的签到链路(同步 DB + 平台请求)常把事件循环占住数秒,触发点落在忙时
            那轮 job 就被静默跳过、直接顺延到第二天(当日实测 Qoder 10:05 窗口
            即因此整轮丢失,next_run 停在过去时刻)。统一放宽到 1 小时 + coalesce,
            错过只在容差内补跑一次,不堆叠。
            """
            scheduler.add_job(
                func,
                trigger=trigger,
                id=job_id,
                replace_existing=True,
                misfire_grace_time=_MISFIRE_GRACE_SECONDS,
                coalesce=True,
                max_instances=1,
            )
            registered.append(f"{job_id}={_job_cron_expr(trigger)}")

        _add(
            self._daily_run_midnight,
            CronTrigger(hour=0, minute=5, timezone=_CN_TZ, jitter=_CRON_JITTER),
            _JOB_ID_MIDNIGHT,
        )
        _add(
            self._daily_run,
            CronTrigger(hour=8, minute=5, timezone=_CN_TZ, jitter=_CRON_JITTER),
            _JOB_ID,
        )
        _add(
            self._daily_run_qoder,
            CronTrigger(hour=10, minute=5, timezone=_CN_TZ, jitter=_CRON_JITTER),
            _JOB_ID_QODER,
        )
        # Qoder 补跑轮(2026-11-01):10:05 单跑一次会撞上"活动还没下发",按
        # CHECKIN_QODER_RETRY_TIMES 逐个注册补跑 job(同一 jitter,与其它 job 一致);
        # 只挑今日无确定结果的号,风控语义不变(见 _daily_run_qoder_retry)。
        for retry_hour, retry_minute in _qoder_retry_times():
            _add(
                self._daily_run_qoder_retry,
                CronTrigger(
                    hour=retry_hour,
                    minute=retry_minute,
                    timezone=_CN_TZ,
                    jitter=_CRON_JITTER,
                ),
                _qoder_retry_job_id(retry_hour, retry_minute),
            )
        # ZCode 波谷额度窗口(2026-11-12,第七平台):官方 19:00(UTC+8)开放领取,
        # 固定 19:05 主窗 + CHECKIN_ZCODE_RETRY_TIMES(默认 20:30/22:00)补跑轮,
        # 纪律与 Qoder 窗口/补跑完全同款(只补今日无确定结果的号,风控零放宽)。
        _add(
            self._daily_run_zcode,
            CronTrigger(hour=19, minute=5, timezone=_CN_TZ, jitter=_CRON_JITTER),
            _JOB_ID_ZCODE,
        )
        for retry_hour, retry_minute in _zcode_retry_times():
            _add(
                self._daily_run_zcode_retry,
                CronTrigger(
                    hour=retry_hour,
                    minute=retry_minute,
                    timezone=_CN_TZ,
                    jitter=_CRON_JITTER,
                ),
                _zcode_retry_job_id(retry_hour, retry_minute),
            )
        # 06:00 状态探针:先于主窗口同步平台侧「已签」状态(见 _JOB_ID_PROBE 注)
        _add(
            self._daily_status_probe,
            CronTrigger(hour=6, minute=0, timezone=_CN_TZ, jitter=_CRON_JITTER),
            _JOB_ID_PROBE,
        )
        # 分散槽位 tick(2026-12-08 立):每 N 分钟最多签 1 个号,全局两次签到开始
        # 间隔 ≥10 分钟;窗口作业只负责生成计划/踢一脚。彻底消灭「一次批量」形态。
        if self._spaced_active:
            _add(
                self._spaced_tick,
                IntervalTrigger(minutes=_spaced_tick_minutes()),
                _JOB_ID_SPACED,
            )
        # 千问办公任务中心补跑/到账确认(2027-01-01):独立于分散槽位,每 30 分钟扫一次
        # 「今日尚无 ok=True 结算记录」的 qwenwork 号,直到平台规则进度追平每日上限。
        _add(
            self._qwenwork_reconcile_tick,
            IntervalTrigger(minutes=_qwenwork_reconcile_minutes()),
            _JOB_ID_QWENWORK_RECONCILE,
        )
        # 启动 60s 后立即补一轮千问办公:部署重启若发生在晚间,不等下一个 30 分钟节拍,
        # 避免跨过零点丢掉当日任务(00:00~00:04 仍由 tick 内部的零点门拦住)。
        self._qwenwork_reconcile_boot_task = asyncio.create_task(
            self._qwenwork_reconcile_after_delay(60)
        )
        # 小浣熊每日积分补领:与千问办公同节奏,每 30 分钟只补今日未结算的 raccoon 号;
        # 启动 60s 后先补一轮,浏览器恢复或部署重启后当天仍能自动到账。
        _add(
            self._raccoon_reconcile_tick,
            IntervalTrigger(minutes=_raccoon_reconcile_minutes()),
            _JOB_ID_RACCOON_RECONCILE,
        )
        self._raccoon_reconcile_boot_task = asyncio.create_task(
            self._raccoon_reconcile_after_delay(60)
        )
        # WP-B(2026-10-09):每日积分快照 job,与签到 job 同一启用开关
        _add(
            self._daily_credits_snapshot,
            CronTrigger(hour=8, minute=10, timezone=_CN_TZ, jitter=_CRON_JITTER),
            _CREDITS_JOB_ID,
        )
        # 本机凭据同步:与每日签到开关同一个门;客户端不在同机时任务内部直接跳过(不假装成功)
        _add(
            self._sync_local_credentials,
            IntervalTrigger(minutes=15),
            _JOB_ID_LOCAL_SYNC,
        )
        # MiniMax 令牌经纪人(2026-12-08):全系统唯一轮换者,提前换票 + 日志先行。
        # 票寿命实测仅约 10 分钟(不是 12h),每 1 分钟一轮才能在到期前留出 5 次重试。
        # 与签到主窗口解耦:即便某天签到全挂,票也不会因为「没人调签到」而烂到过期。
        _add(
            self._minimax_token_broker_tick,
            IntervalTrigger(minutes=1),
            _JOB_ID_MINIMAX_BROKER,
        )
        # 豆包会话心跳:每 1h 一次(远小于 30 天 sid_guard TTL),启动后 90s 先补一轮,
        # 避免部署重启恰好错过 cron 点。心跳失败不影响其它 job。
        _add(
            self._doubao_keepalive_tick,
            IntervalTrigger(hours=_DOUBAO_BEAT_INTERVAL_HOURS),
            _JOB_ID_DOUBAO_BEAT,
        )
        self._doubao_beat_boot_task = asyncio.create_task(
            self._doubao_keepalive_after_delay(90)
        )
        # O68 WorkBuddy 任务赚积分巡检:独立开关(默认 off),节拍可调;写侧另由
        # WORKBUDDY_TASKS_LIVE_RUN 把关,默认调度轮只 dry-run。
        if settings.workbuddy_tasks_enabled:
            _add(
                self._workbuddy_task_sweep,
                IntervalTrigger(minutes=_wb_tasks_sweep_minutes()),
                _JOB_ID_WB_TASKS,
            )
            # 与豆包心跳/千问办公同款:启动 90s 先补一轮。IntervalTrigger 默认首轮
            # 要等满整个周期(默认 180 分钟),部署/重启频繁时任务与领奖会被饿死。
            self._wb_tasks_boot_task = asyncio.create_task(
                self._workbuddy_task_sweep_after_delay(90)
            )
        # 豆包任务赚积分巡检(2026-11-16):签到窗口(00:05/08:05)之后各跑一轮,
        # 覆盖「零点后任务刷新」与「白天做完任务晚间补领」;写侧另由
        # DOUBAO_TASKS_LIVE_RUN 把关,false ⇒ 只读预检(零写侧调用)。
        if settings.doubao_tasks_enabled:
            for doubao_hour in _doubao_task_sweep_hours():
                _add(
                    self._doubao_task_sweep,
                    CronTrigger(
                        hour=doubao_hour,
                        minute=max(0, min(59, int(settings.doubao_tasks_cron_minute))),
                        timezone=_CN_TZ,
                        jitter=_CRON_JITTER,
                    ),
                    f"{_JOB_ID_DOUBAO_TASKS}_{doubao_hour:02d}",
                )
        scheduler.start()
        self._started = True
        retry_label = "/".join(f"{h:02d}:{m:02d}" for h, m in _qoder_retry_times())
        logger.info(
            "[checkin_scheduler] 已启动每日调度:注册 %d 个 job [%s]"
            "(06:00 状态探针 / 00:05 零点签到 / 08:05 签到 / 10:05 Qoder 签到 /"
            " Qoder 补跑 %s / 08:10 积分快照,起批漂移 ≤%ds)",
            len(registered),
            ", ".join(registered),
            retry_label or "未配置",
            _CRON_JITTER,
        )
        # 启动补偿(2026-11-04):**不等待**——后台任务,启动完成后再评估,避免把
        # 服务就绪拖在错峰签到的分钟级耗时上;失败只进 error 日志 + status 快照,
        # 绝不把主服务拖垮(start() 本身仍对 lifespan fail-open)。
        if _startup_compensation_enabled():
            delay = _startup_compensation_delay_seconds()
            self._startup_compensation_task = asyncio.create_task(
                self._run_startup_compensation_after_delay(delay)
            )
            logger.info(
                "[checkin_scheduler] 启动补偿已安排:%ds 后评估今日节拍窗口"
                "(只补今日无 ok 结果的账号,距计划时刻 ≤%d 分钟;"
                " CHECKIN_STARTUP_COMPENSATION_ENABLED 可关)",
                delay,
                _startup_compensation_grace_minutes(),
            )
        else:
            logger.warning(
                "[checkin_scheduler] CHECKIN_STARTUP_COMPENSATION_ENABLED=false,"
                " 重启切断的签到轮次不会被补跑"
            )

    async def stop(self) -> None:
        if not self._started:
            return
        # 先取消启动补偿与各平台启动补跑后台任务(还在延迟睡眠就立刻结束;正在跑批
        # 则在下一个 await 点中断,_run_batch 的 finally 会释放批互斥)
        tasks: list[asyncio.Task[None]] = []
        for attr in (
            "_startup_compensation_task",
            "_qwenwork_reconcile_boot_task",
            "_raccoon_reconcile_boot_task",
            "_doubao_beat_boot_task",
            "_wb_tasks_boot_task",
        ):
            task = getattr(self, attr, None)
            setattr(self, attr, None)
            if task is not None and not task.done():
                task.cancel()
                tasks.append(task)
        for task in tasks:
            try:
                await task
            except asyncio.CancelledError:
                pass
        if self._scheduler is not None:
            try:
                self._scheduler.shutdown(wait=False)
            except Exception as e:
                logger.warning("[checkin_scheduler] shutdown 失败(忽略): %s", e)
        self._scheduler = None
        self._started = False

    async def _restore_outbound_pause(self) -> None:
        """重启后补回出站全局暂停(第五件套配套,2026-10-16)。

        全局暂停是**进程级易失状态**:NSSM 重启/部署即丢,而平台的限流
        (60s)/挑战(300s)窗口可能仍在有效期。若 DB 里最近一条 SoftRate/
        Challenge 记录的暂停窗口仍未走完,按原口径补一次暂停——否则重启后
        第一个定时批/手动签到立刻顶风打,前面所有暂停努力归零。

        只补「最近一条」信号(最新信号主导;窗口已剩 ≤5s 不补,无意义);
        fail-open:查询失败只告警不阻塞启动(每账号冷却已持久化,那是
        更细的兜底层)。
        """
        try:
            signal = await checkin_store.latest_outbound_pause_signal()
        except Exception as e:
            logger.warning("[checkin_scheduler] 读取最近限流信号失败(跳过暂停恢复): %s", e)
            return
        if signal is None:
            return
        etype, created_at = signal
        window = rate_limit_pause_seconds() if etype == "SoftRate" else challenge_pause_seconds()
        remaining = window - (datetime.now(UTC) - created_at).total_seconds()
        if remaining <= 5.0:
            return
        checkin_outbound_gate.pause(
            seconds=remaining, reason=f"重启恢复:{etype} 暂停窗口剩 {remaining:.0f}s"
        )
        logger.warning(
            "[checkin_scheduler] 重启恢复出站暂停:%s 窗口剩 %.0fs(记录于 %s)",
            etype,
            remaining,
            created_at.isoformat(),
        )

    # ===== 启动补偿(2026-11-04) =====

    async def _run_startup_compensation_after_delay(self, delay_seconds: int) -> None:
        """后台补偿入口:延迟后评估;异常**不吞**,落 error 日志 + status 快照。"""
        if delay_seconds > 0:
            await asyncio.sleep(delay_seconds)
        try:
            await self.run_startup_compensation()
        except asyncio.CancelledError:
            raise
        except Exception as e:  # noqa: BLE001 — 启动旁路异常不得拖垮主服务,但必须可见
            logger.error("[checkin_scheduler] 启动补偿异常(未吞): %s", e, exc_info=True)
            snapshot = dict(self._startup_compensation_last or {})
            snapshot["decision"] = "exception"
            snapshot["error"] = f"{type(e).__name__}: {e}"
            self._startup_compensation_last = snapshot

    async def run_startup_compensation(self, now: datetime | None = None) -> dict[str, Any]:
        """启动补偿:对「今天已过且在宽限内」的节拍,只补今日还没有 ok 记录的账号。

        为什么判据落在 checkin_records 上:调度器没有「本轮跑到第几个」的持久
        状态(见模块常量注),逐账号的 ok 记录是唯一能跨重启判「这个号今天到底
        签了没有」的事实。于是:

        - **幂等**:待补 = 该侧 enabled 账号 − 今日已有 ok 记录(claim 或
          skip_already)的账号;已成功的号一发不打,重复调用第二次集合为空 ⇒
          不产生任何新记录(失败号会重试,那是补签收益,不是重复领取);
        - **不越权**:只补今天、计划时刻已过、距计划 ≤ grace 分钟(默认 120)的
          节拍,同侧只取最晚一个(判据纯函数见 plan_startup_compensation);
        - **可观测**:每个节拍一条 `[checkin_scheduler] 启动补偿` 日志,进程内快照
          进 status()["startup_compensation"]["last"](节拍/原因/待补/结果);
        - **不静默**:账号或今日记录读不出来 ⇒ 不盲补,error 日志 + 快照 error;
          批执行异常 ⇒ error 日志 + `batch_failed`,绝不悄悄放过。

        now 参数只为测试注入假时钟(生产恒不传)。
        """
        eval_now = now or datetime.now(UTC)
        if eval_now.tzinfo is None:
            eval_now = eval_now.replace(tzinfo=UTC)
        started_at = datetime.now(UTC)
        grace = _startup_compensation_grace_minutes()
        snapshot: dict[str, Any]
        if self._spaced_active:
            # 分散模式:重启不整批补,只按落盘计划续跑一次 tick(最多 1 个号)。
            # 计划里到点未成的号由后续 tick 逐个接手,天然幂等、天然错峰。
            snapshot = {
                "at": started_at.isoformat(),
                "now": eval_now.isoformat(),
                "grace_minutes": grace,
                "decision": "spaced_tick",
                "beats": [],
                "error": None,
            }
            self._startup_compensation_last = snapshot
            await self._spaced_tick()
            return snapshot
        beats = plan_startup_compensation(eval_now, _signing_beats(), grace)
        snapshot = {
            "at": started_at.isoformat(),
            "now": eval_now.isoformat(),
            "grace_minutes": grace,
            "decision": "evaluated",
            "beats": [],
            "error": None,
        }
        self._startup_compensation_last = snapshot
        if not beats:
            logger.info(
                "[checkin_scheduler] 启动补偿:今日无处于 %d 分钟宽限内的签到节拍,不补跑",
                grace,
            )
            snapshot["decision"] = "no_due_beat"
            return snapshot
        if checkin_outbound_gate.paused_remaining() > 0:
            logger.warning("[checkin_scheduler] 启动补偿:出站限流暂停中,本轮不补(不顶风打)")
            snapshot["decision"] = "outbound_paused"
            return snapshot
        today = _cn_day(eval_now)
        for beat in beats:
            scheduled = beat.scheduled_today(today)
            minutes_past = int((eval_now - scheduled).total_seconds() // 60)
            entry: dict[str, Any] = {
                "beat": beat.label,
                "job_id": beat.job_id,
                "scheduled": scheduled.isoformat(),
                "minutes_past": minutes_past,
                "decision": "no_pending",
                "accounts": 0,
                "settled": 0,
                "pending": 0,
                "claimed": 0,
                "skipped": 0,
                "failed": 0,
                "error": None,
            }
            snapshot["beats"].append(entry)
            loaded = await self._load_accounts_and_cooldowns(f"启动补偿:{beat.label}")
            if loaded is None:
                entry["decision"] = "accounts_read_failed"
                entry["error"] = "读取签到账号失败"
                logger.error(
                    "[checkin_scheduler] 启动补偿 %s:账号读取失败,不补(不盲打)", beat.label
                )
                snapshot["error"] = snapshot["error"] or entry["error"]
                continue
            accounts, cooldowns = loaded
            main_side, qoder_side = partition_platforms(accounts)
            side_accounts = qoder_side if beat.side == "qoder" else main_side
            entry["accounts"] = len(side_accounts)
            if not side_accounts:
                logger.info(
                    "[checkin_scheduler] 启动补偿 %s:%s 侧无 enabled 账号,跳过",
                    beat.label,
                    beat.side,
                )
                continue
            try:
                records = await checkin_store.list_records_since(_cn_day_start(today))
            except Exception as e:
                # 判不出「今天有没有结果」就绝不动手:宁可漏补一次,也不能对今日
                # 已领的号盲打(与 Qoder 补跑轮同一条风控红线)。
                entry["decision"] = "records_read_failed"
                entry["error"] = f"读取今日记录失败:{e}"
                logger.error(
                    "[checkin_scheduler] 启动补偿 %s:今日记录读取失败,不盲补: %s",
                    beat.label,
                    e,
                )
                snapshot["error"] = snapshot["error"] or entry["error"]
                continue
            settled = {r["account_id"] for r in records if _settled_today(r, today)}
            pending = [acc for acc in side_accounts if acc["id"] not in settled]
            entry["settled"] = len(side_accounts) - len(pending)
            entry["pending"] = len(pending)
            if not pending:
                logger.info(
                    "[checkin_scheduler] 启动补偿 %s(计划 %s,已过 %d 分钟):"
                    "该侧 %d 个账号今日均已有 ok 结果,无需补跑",
                    beat.label,
                    scheduled.strftime("%H:%M"),
                    minutes_past,
                    len(side_accounts),
                )
                continue
            logger.warning(
                "[checkin_scheduler] 启动补偿触发:%s(计划 %s,已过 %d 分钟,宽限 %d 分钟)"
                " —— 该侧 %d 个账号中 %d 个今日无 ok 记录,补跑这 %d 个"
                "(已成功/已 skip_already 的一发不打)",
                beat.label,
                scheduled.strftime("%H:%M"),
                minutes_past,
                grace,
                len(side_accounts),
                len(pending),
                len(pending),
            )
            try:
                stats = (
                    await self._run_batch(pending, cooldowns, f"启动补偿:{beat.label}")
                ) or {}
            except Exception as e:  # noqa: BLE001 — 单节拍失败不得吞掉,也不许拖垮其它节拍
                entry["decision"] = "batch_failed"
                entry["error"] = f"补跑批失败:{e}"
                logger.error(
                    "[checkin_scheduler] 启动补偿 %s 执行失败(未吞): %s",
                    beat.label,
                    e,
                    exc_info=True,
                )
                snapshot["error"] = snapshot["error"] or entry["error"]
                continue
            entry["claimed"] = int(stats.get("claimed") or 0)
            entry["skipped"] = int(stats.get("skipped") or 0)
            entry["failed"] = int(stats.get("failed") or 0)
            if stats.get("aborted"):
                entry["decision"] = "aborted"
                entry["error"] = str(stats.get("abort_reason") or "aborted")
                snapshot["error"] = snapshot["error"] or entry["error"]
            else:
                entry["decision"] = "compensated"
            logger.info(
                "[checkin_scheduler] 启动补偿完成:%s —— 补跑 %d 个账号,"
                "领取 %d / 已签跳过 %d / 失败 %d",
                beat.label,
                len(pending),
                entry["claimed"],
                entry["skipped"],
                entry["failed"],
            )
        return snapshot

    def status(self) -> dict[str, Any]:
        """运行状态(公开只读视图,供 GET /api/checkin/scheduler/status)。

        enabled 与 start() 读同一环境变量(_cron_enabled 单一来源);started
        为本单例是否已 start;next_run / next_run_midnight / next_run_qoder /
        next_run_qoder_retry / next_run_probe / next_run_wb_tasks 仅已启动时有值
        (APScheduler job 的 next_run_time,带 Asia/Shanghai 时区的 ISO8601),未启动为 None。

        next_run_qoder_retry(2026-11-01 补):补跑轮按 env 逐个注册 job,这里取
        这些 job 中**最近一次**触发时刻(job id 由 _qoder_retry_job_id 单一真源
        算出,与 start() 注册的不许漂移);一个都没注册(env 全非法)则为 None。

        wb_tasks(2026-10-31 补):WorkBuddy 任务巡检这条 job 此前对前端完全不可见
        ⇒ 用户看不到「自动做任务」在不在跑、下次何时跑。这里与 start() 同源暴露。

        **enabled 是观测态,不是配置意图的与**(2026-10-31 二修,前一轮的"两门与"
        仍是假绿):两道闸都只回答"配置想不想跑",判不出"进程里到底有没有这条 job"。
        可复现的反例——start() 里 ensure_tables 抛异常直接 return,而 main.py 的
        lifespan 又把 start() 整包 try/except 忽略 ⇒ 进程里连 scheduler 都没有,
        两门 env 全 true 时旧口径照样报 enabled=true,面板显示「已启用 · 每 180
        分钟自动巡检」,而这条 job 永不执行(§0.3:没跑绝不写成在跑)。故:
        - `enabled`             = self._started ∧ 该 job 在 scheduler 注册表里
        - `tasks_enabled`       = WORKBUDDY_TASKS_ENABLED 原值(配置意图)
        - `cron_enabled`        = CHECKIN_CRON_ENABLED 原值(配置意图)
        - `not_running_reason`  = enabled 为 false 时点名卡在哪一层(机器枚举,
          判序唯一实现见 _wb_tasks_not_running_reason;enabled 为 true 时恒 None)

        sweep_minutes 走 _wb_tasks_sweep_minutes() 单一真源;claim/activity 路径
        是否配置也让前端能直说「领奖路径未配置 ⇒ 不会领奖」,不用用户猜为什么
        没领到分。
        """
        next_run: str | None = None
        next_run_midnight: str | None = None
        next_run_qoder: str | None = None
        next_run_qoder_retry: str | None = None
        next_run_zcode: str | None = None
        next_run_zcode_retry: str | None = None
        next_run_probe: str | None = None
        next_run_wb_tasks: str | None = None
        next_run_doubao_tasks: str | None = None
        next_run_spaced: str | None = None
        # 观测态取材:调度器不存在 ⇒ job 必然没注册(不回落成"按配置猜")
        wb_job = self._scheduler.get_job(_JOB_ID_WB_TASKS) if self._scheduler is not None else None
        wb_job_registered = wb_job is not None
        doubao_jobs = (
            [
                job
                for job in (
                    self._scheduler.get_job(f"{_JOB_ID_DOUBAO_TASKS}_{hour:02d}")
                    for hour in _doubao_task_sweep_hours()
                )
                if job is not None
            ]
            if self._scheduler is not None
            else []
        )
        doubao_job_registered = bool(doubao_jobs)
        if self._started and self._scheduler is not None:
            job = self._scheduler.get_job(_JOB_ID)
            if job is not None:
                # apscheduler 无 py.typed ⇒ job 是 Any;next_run_time 钉真类型,
                # isoformat 的产出才有 str 看守(同 checkin_store :269 的钉法)。
                next_run_time: datetime | None = job.next_run_time
                next_run = next_run_time.isoformat() if next_run_time is not None else None
            job_mid = self._scheduler.get_job(_JOB_ID_MIDNIGHT)
            if job_mid is not None:
                next_run_time_m: datetime | None = job_mid.next_run_time
                next_run_midnight = (
                    next_run_time_m.isoformat() if next_run_time_m is not None else None
                )
            job_q = self._scheduler.get_job(_JOB_ID_QODER)
            if job_q is not None:
                next_run_time_q: datetime | None = job_q.next_run_time
                next_run_qoder = (
                    next_run_time_q.isoformat() if next_run_time_q is not None else None
                )
            job_z = self._scheduler.get_job(_JOB_ID_ZCODE)
            if job_z is not None:
                next_run_time_z: datetime | None = job_z.next_run_time
                next_run_zcode = (
                    next_run_time_z.isoformat() if next_run_time_z is not None else None
                )
            job_probe = self._scheduler.get_job(_JOB_ID_PROBE)
            if job_probe is not None:
                next_run_time_p: datetime | None = job_probe.next_run_time
                next_run_probe = (
                    next_run_time_p.isoformat() if next_run_time_p is not None else None
                )
            job_spaced = self._scheduler.get_job(_JOB_ID_SPACED)
            if job_spaced is not None:
                next_run_time_sp: datetime | None = job_spaced.next_run_time
                next_run_spaced = (
                    next_run_time_sp.isoformat() if next_run_time_sp is not None else None
                )
            # 补跑轮可能注册多条 job(每个时刻一条):取最近的一次触发给前端
            retry_next: list[datetime] = []
            for retry_hour, retry_minute in _qoder_retry_times():
                job_retry = self._scheduler.get_job(
                    _qoder_retry_job_id(retry_hour, retry_minute)
                )
                if job_retry is None:
                    continue
                next_run_time_r: datetime | None = job_retry.next_run_time
                if next_run_time_r is not None:
                    retry_next.append(next_run_time_r)
            if retry_next:
                next_run_qoder_retry = min(retry_next).isoformat()
            retry_next_z: list[datetime] = []
            for retry_hour, retry_minute in _zcode_retry_times():
                job_retry_z = self._scheduler.get_job(
                    _zcode_retry_job_id(retry_hour, retry_minute)
                )
                if job_retry_z is None:
                    continue
                next_run_time_zr: datetime | None = job_retry_z.next_run_time
                if next_run_time_zr is not None:
                    retry_next_z.append(next_run_time_zr)
            if retry_next_z:
                next_run_zcode_retry = min(retry_next_z).isoformat()
            if wb_job is not None:
                next_run_time_w: datetime | None = wb_job.next_run_time
                next_run_wb_tasks = (
                    next_run_time_w.isoformat() if next_run_time_w is not None else None
                )
            doubao_next: list[datetime] = []
            for job_d in doubao_jobs:
                next_run_time_d: datetime | None = job_d.next_run_time
                if next_run_time_d is not None:
                    doubao_next.append(next_run_time_d)
            if doubao_next:
                next_run_doubao_tasks = min(doubao_next).isoformat()
        wb_tasks_enabled = bool(settings.workbuddy_tasks_enabled)
        wb_cron_enabled = _cron_enabled()
        _spaced_state = _load_spaced_state() if self._spaced_active else {}
        return {
            "enabled": wb_cron_enabled,
            # 开关真实值(原样,不看 started):前端/运维据此判断「是没开还是开了没跑」
            "cron_enabled": wb_cron_enabled,
            "started": self._started,
            "next_run": next_run,
            "next_run_midnight": next_run_midnight,
            "next_run_qoder": next_run_qoder,
            "next_run_qoder_retry": next_run_qoder_retry,
            "next_run_zcode": next_run_zcode,
            "next_run_zcode_retry": next_run_zcode_retry,
            "next_run_probe": next_run_probe,
            "next_run_wb_tasks": next_run_wb_tasks,
            "next_run_doubao_tasks": next_run_doubao_tasks,
            "next_run_spaced": next_run_spaced,
            # 分散槽位(2026-12-08):前端/运维据此看「今天排了几个号、签完几个、
            # 上一次 tick 是哪个号、结果如何」,而不是只看到一片 next_run。
            "spaced": {
                "mode": bool(self._spaced_active),
                "tick_minutes": _spaced_tick_minutes(),
                "min_gap_seconds": _spaced_min_gap_seconds(),
                "gap_minutes": list(_spaced_gap_minutes()),
                "max_attempts": _spaced_max_attempts(),
                "last": self._spaced_last,
                "plan": {
                    "day": _spaced_state.get("day"),
                    "planned": len(_spaced_state.get("slots") or {}),
                    "done": len(_spaced_state.get("done") or {}),
                },
            },
            "wb_tasks": {
                # 观测态:只有"调度器已 start ∧ 这条 job 真在注册表里"才算在跑。
                # 配置意图另见 tasks_enabled / cron_enabled 与 not_running_reason。
                "enabled": bool(self._started and wb_job_registered),
                "tasks_enabled": wb_tasks_enabled,
                "cron_enabled": wb_cron_enabled,
                "not_running_reason": _wb_tasks_not_running_reason(
                    tasks_enabled=wb_tasks_enabled,
                    cron_enabled=wb_cron_enabled,
                    started=self._started,
                    job_registered=wb_job_registered,
                ),
                "live_run": bool(settings.workbuddy_tasks_live_run),
                "sweep_minutes": _wb_tasks_sweep_minutes(),
                "claim_path_configured": bool(
                    (settings.workbuddy_tasks_claim_path or "").strip()
                ),
                "activity_path_configured": bool(
                    (settings.workbuddy_tasks_activity_path or "").strip()
                ),
                # 上一轮巡检摘要(进程内;None = 本进程还没跑过)。前端据此说
                # 「上次跑了 N 家、领了 M 项」或「上次跳过:原因」,而不是一片空白。
                "last_sweep": self._wb_sweep_last,
            },
            "doubao_tasks": {
                "enabled": bool(self._started and doubao_job_registered),
                "tasks_enabled": bool(settings.doubao_tasks_enabled),
                "cron_enabled": wb_cron_enabled,
                "not_running_reason": (
                    None
                    if (self._started and doubao_job_registered)
                    else (
                        "CHECKIN_CRON_ENABLED=false"
                        if not wb_cron_enabled
                        else (
                            "DOUBAO_TASKS_ENABLED=false"
                            if not settings.doubao_tasks_enabled
                            else "调度器未启动"
                        )
                    )
                ),
                "live_run": bool(settings.doubao_tasks_live_run),
                "cron_hours": _doubao_task_sweep_hours(),
                "cron_minute": max(0, min(59, int(settings.doubao_tasks_cron_minute))),
                "auto_generate": bool(settings.doubao_tasks_auto_generate),
                "last_sweep": self._doubao_sweep_last,
            },
            # 启动补偿(2026-11-04):配置意图 + 本进程是否已跑 + 上一轮快照。
            # last=None 表示本进程还没评估过(不是"没有补偿",是"还不知道")。
            "startup_compensation": {
                "enabled": _startup_compensation_enabled(),
                "grace_minutes": _startup_compensation_grace_minutes(),
                "delay_seconds": _startup_compensation_delay_seconds(),
                "running": bool(
                    self._startup_compensation_task is not None
                    and not self._startup_compensation_task.done()
                ),
                "last": self._startup_compensation_last,
            },
        }

    # ===== 每日任务 =====

    async def _load_accounts_and_cooldowns(
        self, label: str
    ) -> tuple[list[dict[str, Any]], dict[int, datetime]] | None:
        """读取 enabled 账号与活跃冷却;账号读失败返回 None(本轮放弃)。"""
        try:
            accounts = await checkin_store.list_enabled_accounts()
        except Exception as e:
            logger.warning("[checkin_scheduler] 读取签到账号失败(%s 本轮放弃): %s", label, e)
            return None
        try:
            cooldowns = await checkin_store.get_active_cooldowns()
        except Exception as e:
            logger.warning("[checkin_scheduler] 读取冷却状态失败(按无冷却处理): %s", e)
            cooldowns = {}
        return accounts, cooldowns

    async def _run_batch(
        self,
        accounts: list[dict[str, Any]],
        cooldowns: dict[int, datetime],
        label: str,
    ) -> dict[str, Any]:
        """遍历账号逐个签到;冷却中的账号跳过。单账号失败不中断整轮。

        多账号风控三件套之三:错峰——批内账号顺序随机打散,账号之间随机
        间隔(默认 8~45s,环境变量 CHECKIN_BATCH_JITTER_MIN/MAX 可调),
        消除"所有账号同一秒签到"的机器信号,使批量签到的时间模式与
        多个真人各自操作无法区分。

        返回本轮计数(claimed/skipped/failed/aborted/abort_reason):
        启动补偿要据此打「补了几个、结果如何」的日志与状态快照。

        批互斥(2026-11-04):同一时刻只允许一批 —— 启动补偿与正常 cron 批在
        窗口补位边界可能并发,两批会对着同一批尚未落记录的号各打一次。撞上
        互斥直接跳过并告警(不排队,排队只会把错峰窗口拖长)。

        批次执行标记(2026-11-04):进入本批时写 deploy/run/checkin-batch.json
        (pid/批次名/时间戳 + 20s 心跳),结束在 finally 删。部署环据此推迟
        「重启 ai-service」(上限 15 分钟),避免像 08:06:59 那样把批次从中间
        切断。marker 只在本函数内维护,与签到业务逻辑零耦合:写失败只 WARN、
        绝不阻断批次(判据与过期语义见 app/services/checkin_batch_marker.py)。
        """
        if self._batch_running:
            logger.warning(
                "[checkin_scheduler] %s:上一批签到仍在跑,本批跳过(不叠打上游)", label
            )
            return {
                "accounts": len(accounts),
                "claimed": 0,
                "skipped": 0,
                "failed": 0,
                "aborted": True,
                "abort_reason": "batch_busy",
                "last_result": None,
            }
        self._batch_running = True
        # 只在调度器真启用时落 marker:代码缺省 false(单测/裸跑),避免测试在
        # 工作树里留 untracked 状态文件;cron 关闭时调度器不会起批,不会漏判。
        marker: CheckinBatchMarker | None = None
        if _cron_enabled():
            marker = CheckinBatchMarker(label)
            await marker.start()
        now = datetime.now(UTC)
        claimed = 0
        skipped = 0
        failed = 0
        aborted = False
        abort_reason: str | None = None
        try:
            shuffled = list(accounts)
            random.shuffle(shuffled)
            accounts = shuffled
            _seen_any = False
            last_result: dict[str, Any] | None = None
            for acc in accounts:
                cd_end = cooldowns.get(acc["id"])
                if cd_end is not None and cd_end > now:
                    cleared = False
                    if acc.get("platform") == "qwenwork" and await self._overlay_pool_cred(acc):
                        try:
                            await checkin_store.clear_open_cooldowns(acc["id"])
                            cooldowns.pop(acc["id"], None)
                            cleared = True
                            logger.info(
                                "[checkin_scheduler] 号池换票解冷却: %s(%s),重新纳入本轮签到",
                                acc.get("name"),
                                acc.get("id"),
                            )
                        except Exception as e:  # noqa: BLE001 - 解冷却失败不阻断其它号
                            logger.warning(
                                "[checkin_scheduler] 解冷却失败 %s: %s", acc.get("name"), e
                            )
                    if not cleared:
                        logger.info(
                            "[checkin_scheduler] 账号冷却中跳过",
                            account=acc["name"],
                            until=cd_end.isoformat(),
                        )
                        continue
                if _seen_any:
                    delay = random.uniform(_BATCH_JITTER_MIN, _BATCH_JITTER_MAX)
                    logger.info(
                        "[checkin_scheduler] 错峰延迟 %.0fs 后签到",
                        delay,
                        account=acc.get("name"),
                    )
                    await asyncio.sleep(delay)
                _seen_any = True
                try:
                    result = await self.checkin_one(acc)
                    if isinstance(result, dict):
                        last_result = {
                            "account_id": acc["id"],
                            "ok": bool(result.get("ok")),
                            "action": result.get("action"),
                            "http_status": result.get("http_status"),
                            "message": result.get("message"),
                            "classified_error": result.get("classified_error"),
                        }
                    await self.record_result(acc["id"], result)
                    kind = classify_checkin_result(result)
                    if kind == "claimed":
                        claimed += 1
                    elif kind == "skipped":
                        skipped += 1
                    else:
                        failed += 1
                except OutboundPaused as e:
                    # 风控铁律:平台限流全局暂停中,整批立即中止(绝不换个账号继续打)
                    aborted = True
                    abort_reason = "outbound_paused"
                    logger.warning(
                        "[checkin_scheduler] %s出站限流暂停中(剩 %.0fs),整批中止: 共 %d 个账号,已领 %d / 已签跳过 %d / 失败 %d",
                        label,
                        e.remaining,
                        len(accounts),
                        claimed,
                        skipped,
                        failed,
                    )
                    break
                except Exception as e:
                    logger.warning(
                        "[checkin_scheduler] 账号 %s 签到异常(继续下一个): %s",
                        acc.get("name"),
                        e,
                    )
            logger.info(
                "[checkin_scheduler] %s本轮签到完成: 共 %d 个账号,领取成功 %d / 今日已签跳过 %d / 失败 %d",
                label,
                len(accounts),
                claimed,
                skipped,
                failed,
            )
            return {
                "accounts": len(accounts),
                "claimed": claimed,
                "skipped": skipped,
                "failed": failed,
                "aborted": aborted,
                "abort_reason": abort_reason,
                "last_result": last_result,
            }
        finally:
            if marker is not None:
                await marker.stop()
            self._batch_running = False

    # ===== 分散槽位(2026-12-08)=====

    async def _ensure_spaced_plan(
        self, now: datetime | None = None
    ) -> dict[str, Any] | None:
        """取/补当日的分散计划:跨日重置,盘中新出现的号按窗口顺延补排。"""
        now = now or datetime.now(UTC)
        today_key = now.astimezone(_CN_TZ).strftime("%Y-%m-%d")
        state = _load_spaced_state()
        if state.get("day") != today_key:
            state = {
                "day": today_key,
                "slots": {},
                "attempts": {},
                "next_try": {},
                "done": {},
                "last_start_at": None,
            }
        loaded = await self._load_accounts_and_cooldowns("分散计划")
        if loaded is None:
            return None
        accounts, _cooldowns = loaded
        accounts, dup_skipped = _dedupe_checkin_accounts(accounts)
        if dup_skipped:
            done_map = state.setdefault("done", {})
            for dup in dup_skipped:
                if str(dup["id"]) not in done_map:
                    logger.warning(
                        "[checkin_scheduler] 重复号去重: %s(%s) 与同平台同号新票并存,本日只签新票",
                        dup.get("name"),
                        dup.get("id"),
                    )
                done_map[str(dup["id"])] = {
                    "at": now.isoformat(),
                    "result": "dup_skipped",
                }
            _save_spaced_state(state)
        missing = [acc for acc in accounts if str(acc["id"]) not in (state.get("slots") or {})]
        if missing:
            plan = _build_spaced_plan(missing, now)
            state.setdefault("slots", {}).update(plan)
            # 今日已成功的号不再排队(2026-12-08):计划每次生成/补齐时一次性读今日
            # 记录,把已有 ok(claim/skip_already)的号直接标 done —— 否则重启当天
            # 会把几十个已签号从下午起一个个再打一遍,虽幂等但纯属浪费风控额度。
            cn_today = now.astimezone(_CN_TZ).date()
            try:
                records = await checkin_store.list_records_since(_cn_day_start(cn_today))
                settled = {
                    r["account_id"] for r in records if _settled_today(r, cn_today)
                }
            except Exception as e:  # noqa: BLE001 - 读记录失败只多打几次幂等请求,不阻断
                settled = set()
                logger.warning("[checkin_scheduler] 分散计划读今日记录失败(按未签排): %s", e)
            marked = 0
            for acc in missing:
                if acc["id"] in settled:
                    state.setdefault("done", {})[str(acc["id"])] = {
                        "at": now.isoformat(),
                        "result": "already_today",
                    }
                    marked += 1
            _save_spaced_state(state)
            logger.info(
                "[checkin_scheduler] 分散计划生成/补齐 %d 个号(其中 %d 个今日已有 ok 直接标完成): %s",
                len(plan),
                marked,
                ", ".join(
                    f"{acc.get('name')}={plan[str(acc['id'])]}"
                    for acc in missing
                    if str(acc["id"]) in plan
                ),
            )
        # 已入计划但之后被手动签到/其它路径结算的号回填 done:
        # 只在补排新号时查记录不够 —— 3573 在 13:38 手动签到成功后仍挂着
        # 15:46 的 next_try,到点会再打一次幂等接口。每轮对未完成槽位对账,
        # 已有今日 ok 即标完成并清掉 pending 重试。
        slots = state.get("slots") or {}
        done_map = state.setdefault("done", {})
        pending_keys = [
            str(acc["id"])
            for acc in accounts
            if str(acc["id"]) in slots and not done_map.get(str(acc["id"]))
        ]
        if pending_keys:
            cn_today = now.astimezone(_CN_TZ).date()
            try:
                records = await checkin_store.list_records_since(_cn_day_start(cn_today))
                settled = {
                    r["account_id"] for r in records if _settled_today(r, cn_today)
                }
            except Exception as e:  # noqa: BLE001 - 读记录失败时照旧按计划走,不阻断
                settled = set()
                logger.warning("[checkin_scheduler] 分散槽位对账读今日记录失败: %s", e)
            newly = 0
            for key in pending_keys:
                if int(key) in settled:
                    done_map[key] = {"at": now.isoformat(), "result": "already_today"}
                    (state.get("next_try") or {}).pop(key, None)
                    newly += 1
            if newly:
                _save_spaced_state(state)
                logger.info(
                    "[checkin_scheduler] 分散槽位对账回填 %d 个今日已结算号(不再重复打接口)",
                    newly,
                )
        return state

    async def _qoder_activity_live(
        self, acc: dict[str, Any], peers: list[dict[str, Any]] | None = None
    ) -> tuple[bool, str]:
        """Qoder 活动下发门:平台级只读判定,一个探针覆盖全部号。

        判据有两条,任一成立即放行:
        1. campaigns 里有今日 CLAIM_BENEFIT 活动(旧活动体系);
        2. 官方每日签到专用接口 `/sash/api/v1/me/daily-check-in/status`
           对任一待签号返回 CLAIMABLE 或今日 CLAIMED(新活动体系)。
        旧实现只看 campaigns:新体系上线后 campaigns 只剩 VIEW_DETAILS,
        会把全部 Qoder 号误判为「今日活动未下发」而永远进不到 daily-check-in
        领取主路。缓存 CHECKIN_QODER_ACTIVITY_TTL_MINUTES(默认 60)分钟;
        探针自身异常仍按「有活动」放行,不让探针故障挡住正常签到。
        """
        ttl = _qoder_activity_ttl_minutes()
        now = datetime.now(UTC)
        cache = getattr(self, "_qoder_activity_cache", None) or {}
        cached_at = cache.get("at")
        if (
            isinstance(cached_at, datetime)
            and (now - cached_at).total_seconds() < ttl * 60
            and "live" in cache
        ):
            return bool(cache["live"]), str(cache.get("why") or "")
        jwt = str(acc.get("jwt") or "")
        device_map = dict(acc.get("device_map") or {})
        try:
            ok, has_campaign, why = await checkin_qoder.qoder_campaign_presence(jwt, device_map)
        except Exception as e:  # noqa: BLE001 - 探针异常不得阻断签到
            logger.warning("[checkin_scheduler] Qoder 活动探针异常(按有活动放行): %s", e)
            return True, f"探针异常:{e}"
        if not ok:
            return True, why
        if has_campaign:
            self._qoder_activity_cache = {"at": now, "live": True, "why": why}
            return True, why
        answered = 0
        last_why = ""
        candidates = [acc] + [
            p for p in (peers or []) if p.get("id") != acc.get("id")
        ]
        for cand in candidates:
            try:
                d_ok, d_state, d_why = await checkin_qoder.qoder_daily_checkin_state(
                    str(cand.get("jwt") or ""), dict(cand.get("device_map") or {})
                )
            except Exception as e:  # noqa: BLE001 - 单号探针异常不拖垮整轮
                logger.warning("[checkin_scheduler] Qoder 每日签到状态探针异常(跳过): %s", e)
                continue
            if not d_ok:
                last_why = d_why
                continue
            answered += 1
            if d_state in ("CLAIMABLE", "CLAIMED_TODAY"):
                why2 = f"{why};官方每日签到:{d_state}"
                self._qoder_activity_cache = {"at": now, "live": True, "why": why2}
                return True, why2
        if answered == 0:
            return True, last_why or why
        why2 = f"{why}(已逐号核官方每日签到 {answered} 个号均无可领/今日已签)"
        self._qoder_activity_cache = {"at": now, "live": False, "why": why2}
        return False, why2

    async def _spaced_tick(self) -> None:
        """分散签到 tick:每个 tick 最多签 1 个号,全局两次签到开始间隔 ≥10 分钟。

        判定顺序(任一不满足即本轮不动手):
        1. 出站限流暂停中 ⇒ 不打;
        2. 上一批(单号)仍在跑 ⇒ 不打(全调度器单飞);
        3. 距上一次签到开始 < CHECKIN_SPACED_MIN_GAP_SECONDS ⇒ 不打;
        4. 计划里「槽位已到 ∧ 今日未成 ∧ 尝试未超上限 ∧ 不在冷却 ∧ 未在重试等待」
           的号里取槽位最早的一个,只签这一个。
        """
        if checkin_outbound_gate.paused_remaining() > 0:
            return
        if self._batch_running:
            return
        now = datetime.now(UTC)
        cn_now = now.astimezone(_CN_TZ)
        # 23:20 后不再起新号:平台窗口/豆包 24h 口径都已过,再打只是白撞风控
        if (cn_now.hour, cn_now.minute) >= (23, 20):
            return
        state = await self._ensure_spaced_plan(now)
        if state is None:
            return
        last_raw = state.get("last_start_at")
        if last_raw:
            try:
                last_at = datetime.fromisoformat(str(last_raw))
            except ValueError:
                last_at = None
            if last_at is not None:
                if last_at.tzinfo is None:
                    last_at = last_at.replace(tzinfo=UTC)
                if (now - last_at).total_seconds() < _spaced_min_gap_seconds():
                    return
        loaded = await self._load_accounts_and_cooldowns("分散槽位")
        if loaded is None:
            return
        accounts, cooldowns = loaded
        by_id = {int(acc["id"]): acc for acc in accounts}
        slots: dict[str, Any] = state.get("slots") or {}
        done: dict[str, Any] = state.get("done") or {}
        attempts: dict[str, Any] = state.get("attempts") or {}
        next_try: dict[str, Any] = state.get("next_try") or {}
        best: tuple[datetime, dict[str, Any], str] | None = None
        for key, slot_raw in slots.items():
            if not str(key).isdigit():
                continue
            acc = by_id.get(int(key))
            if acc is None:
                continue  # 已停用/删除
            if done.get(key):
                continue
            try:
                if int(attempts.get(key, 0)) >= _spaced_max_attempts():
                    continue
            except (TypeError, ValueError):
                continue
            try:
                slot = datetime.fromisoformat(str(slot_raw))
            except ValueError:
                continue
            if slot.tzinfo is None:
                slot = slot.replace(tzinfo=_CN_TZ)
            if slot > now:
                continue
            retry_raw = next_try.get(key)
            if retry_raw:
                try:
                    retry_at = datetime.fromisoformat(str(retry_raw))
                except ValueError:
                    retry_at = None
                if retry_at is not None:
                    if retry_at.tzinfo is None:
                        retry_at = retry_at.replace(tzinfo=UTC)
                    if retry_at > now:
                        continue
            cd_end = cooldowns.get(acc["id"])
            if cd_end is not None and cd_end > now:
                # 旧票判死留下的永久冷却(SessionDead=-1)会把已经救活的号继续关着:
                # 池票明确新于本地票时先解冷却,让这枚号回到计划(方向仍是少动:
                # 只有池票明确更新才解,没池票/池票不新一律照旧跳过)。
                if acc.get("platform") in ("trae", "workbuddy", "qwenwork") and await self._overlay_pool_cred(acc):
                    try:
                        await checkin_store.clear_open_cooldowns(acc["id"])
                    except Exception as e:  # noqa: BLE001 - 解冷却失败不阻断其它号
                        logger.warning(
                            "[checkin_scheduler] 解冷却失败 %s: %s", acc.get("name"), e
                        )
                    cooldowns.pop(acc["id"], None)
                    logger.info(
                        "[checkin_scheduler] 号池换票解冷却: %s(%s),本日重新纳入签到",
                        acc.get("name"),
                        acc.get("id"),
                    )
                else:
                    continue
            if best is None or slot < best[0]:
                best = (slot, acc, key)
        if best is None:
            return
        slot, acc, key = best
        if acc.get("platform") == "qoder":
            qoder_peers = [
                by_id[int(k)]
                for k in slots
                if str(k).isdigit()
                and int(k) in by_id
                and by_id[int(k)].get("platform") == "qoder"
                and not done.get(str(k))
            ]
            live, why = await self._qoder_activity_live(acc, qoder_peers)
            if not live:
                # 平台今日没下发活动:所有 qoder 未完成号整体推到 TTL 后复探,
                # 不消耗尝试次数、不逐号打 claim —— 16 个号各打一遍全记失败,
                # 既看不出真实平台状态,也纯烧风控额度（今日 232 条正是这么来的）。
                push_at = (
                    now + timedelta(minutes=_qoder_activity_ttl_minutes())
                ).isoformat()
                pushed = 0
                for k in slots:
                    if not str(k).isdigit():
                        continue
                    other = by_id.get(int(k))
                    if other is None or other.get("platform") != "qoder" or done.get(k):
                        continue
                    state.setdefault("next_try", {})[k] = push_at
                    pushed += 1
                _save_spaced_state(state)
                logger.info(
                    "[checkin_scheduler] Qoder 今日活动未下发(%s),%d 个 qoder 号整体推迟 %.0f 分钟复探,不逐号打接口",
                    why,
                    pushed,
                    _qoder_activity_ttl_minutes(),
                )
                return
        attempt = int(attempts.get(key, 0)) + 1
        state.setdefault("attempts", {})[key] = attempt
        state["last_start_at"] = now.isoformat()
        _save_spaced_state(state)
        logger.info(
            "[checkin_scheduler] 分散槽位开签(计划 %s,今日第 %d 次): %s",
            slot.astimezone(_CN_TZ).strftime("%H:%M"),
            attempt,
            acc.get("name"),
        )
        stats = await self._run_batch(
            [acc], cooldowns, f"分散槽位:{acc.get('name') or acc['id']}"
        ) or {}
        settled = int(stats.get("claimed", 0)) + int(stats.get("skipped", 0))
        if settled > 0:
            state.setdefault("done", {})[key] = {
                "at": datetime.now(UTC).isoformat(),
                "result": "ok",
            }
            (state.get("next_try") or {}).pop(key, None)
        elif attempt >= _spaced_max_attempts():
            state.setdefault("done", {})[key] = {
                "at": datetime.now(UTC).isoformat(),
                "result": STATE_GAVE_UP,
            }
            logger.warning(
                "[checkin_scheduler] 分散槽位号 %s 今日已尝试 %d 次仍未成功,今日不再重打"
                "(明日重新排;避免拿死号反复撞风控)",
                acc.get("name"),
                attempt,
            )
        else:
            lo, hi = _spaced_retry_delay_minutes()
            if _is_transient_network_failure(stats.get("last_result")):
                lo, hi = _spaced_network_retry_delay_minutes()
                logger.info(
                    "[checkin_scheduler] %s 本轮属网络瞬断,按短退避 %.0f~%.0f 分钟重试",
                    acc.get("name"),
                    lo,
                    hi,
                )
            state.setdefault("next_try", {})[key] = (
                datetime.now(UTC) + timedelta(minutes=random.uniform(lo, hi))
            ).isoformat()
        _save_spaced_state(state)
        self._spaced_last = {
            "at": datetime.now(UTC).isoformat(),
            "account": acc.get("name"),
            "attempt": attempt,
            "settled": settled > 0,
            "stats": stats,
        }

    async def _probe_platform(
        self,
        acc: dict[str, Any],
        device_map: dict[str, Any],
        client: httpx.AsyncClient | None,
    ) -> tuple[bool, bool | None, int | None, str]:
        """按平台分发探针,统一返回 (ok, checked_in|None, credits|None, message)。

        四型入口(2026-10-17 李总点名:官方没有查询口不是借口,各平台都要覆盖):
        - trae      : status 接口(checked_in 位)              —— 只读
        - qoder     : GET campaigns 按 claimStatus 判已领       —— 只读(不 claim)
        - workbuddy : checkin-status 的 today_checked_in **实测不可靠**(已签仍报
                      false)⇒ 走 daily-checkin 幂等 claim(已签自报 10001,未签顺带领)
        - minimax   : 官方 status 只有 7 天进度环、无日期 ⇒ 走幂等 claim 兜底,
                      已领自报 skip_already,未领会顺手领掉(官方幂等不重复发分)
        """
        name = acc.get("name") or str(acc["id"])
        platform = str(acc.get("platform") or "trae")
        await self._overlay_pool_cred(acc)
        if platform == "workbuddy":
            return await checkin_workbuddy.workbuddy_probe_status(
                acc["jwt"], device_map, client=client
            )
        if platform == "qoder":
            return await checkin_qoder.qoder_probe_status(
                name, acc["jwt"], device_map, client=client
            )
        if platform == "minimax":
            return await checkin_minimax.minimax_probe_status(
                name, acc["jwt"], device_map, client=client
            )
        if platform == "doubao":
            return await checkin_doubao.doubao_probe_status(
                name, acc["jwt"], device_map, client=client
            )
        if platform == "zcode":
            # ZCode 只读探针:GET billing/preview(plans 非空 ⇒ 当前有可领 = 未领);
            # 探针永不触发写侧 claim(与 qoder campaigns 探针同纪律)
            return await checkin_zcode.zcode_probe_status(
                name, acc["jwt"], device_map, client=client
            )
        if platform == "raccoon":
            # 小浣熊:balance 只读探针(daily>0 ⇒ 今日已发)。真领取在主窗口调
            # POST /api/web/desktop/v1/login/points/grant(2026-11-11 15:2x 改正)
            return await checkin_raccoon.raccoon_probe_status(
                name, acc["jwt"], device_map, client=client
            )
        if platform == "loomy":
            # Loomy 2.0:按 points-summary 的 data.dailyCheckIn.status(claimed 才算已到账)
            # 只读探针,零写请求
            return await checkin_loomy.loomy_probe_status(
                name, acc["jwt"], device_map, client=client
            )
        if platform == "qwenwork":
            # 千问办公:按任务中心每日规则进度只读探针(used>=limit ⇒ 今日已完成)
            return await checkin_qwenwork.qwenwork_probe_status(
                name, acc["jwt"], device_map, client=client
            )
        if platform == "codearts":
            # 华为云码道:GET 运营活动 delivery,按每日签到候选 claimable/CLAIMED 判态,
            # 只读探针零写请求
            return await checkin_codearts.codearts_probe_status(
                name, acc["jwt"], device_map, client=client
            )
        ok_s, checked_in, credits, code_s, msg_s = await status_check(
            name, acc["jwt"], device_map, client=client
        )
        return ok_s, checked_in, credits, msg_s or ""

    async def _refresh_minimax_token(self, rec: dict[str, Any]) -> dict[str, Any] | None:
        """用 refreshToken 换新令牌 —— 客户端不在时的服务端续期。

        端点 2026-10-24 抓包确认:`POST https://account.minimax.cn/oauth2/token`
        (`grant_type=refresh_token` + `client_id` + `scope` + `audience`)。
        refreshToken 会轮换,成功结果必须写回 auth.json,否则下一次续期
        直接 invalid_grant(实测过的失效路径)。
        """
        rt = rec.get("refreshToken")
        if not isinstance(rt, str) or not rt:
            return None
        payload: dict[str, str] = {
            "grant_type": "refresh_token",
            "refresh_token": rt,
            "client_id": str(rec.get("clientId") or "mcode-public"),
        }
        scopes = rec.get("scopes")
        if isinstance(scopes, list) and scopes:
            payload["scope"] = " ".join(str(s) for s in scopes)
        audience = rec.get("audience")
        if isinstance(audience, str) and audience:
            payload["audience"] = audience
        try:
            async with httpx.AsyncClient(timeout=15) as client:
                resp = await client.post(_MINIMAX_TOKEN_URL, data=payload)
            if resp.status_code >= 400:
                # 服务端可能把 token 原样写回 error_description,故只记状态码与长度
                logger.warning(
                    "[checkin_scheduler] MiniMax 令牌续期失败 HTTP %s(body %d 字节,不回显)",
                    resp.status_code,
                    len(resp.text or ""),
                )
                return None
            body = resp.json()
        except Exception as e:
            logger.warning("[checkin_scheduler] MiniMax 令牌续期异常: %s", e)
            return None
        token = body.get("access_token") if isinstance(body, dict) else None
        return body if isinstance(token, str) and token else None

    async def _sync_local_credentials(self) -> None:
        """本机凭据同步(每 15 分钟)。三条腿互相独立,任一条失败不影响另一条。"""
        for leg in (self._sync_minimax_local, self._sync_workbuddy_local, self._sync_raccoon_local):
            try:
                await leg()
            except Exception as e:  # noqa: BLE001 — 单腿异常不得拖垮另一条
                logger.warning("[checkin_scheduler] 本机凭据同步腿 %s 失败: %s", leg.__name__, e)

    async def _sync_minimax_local(self) -> None:
        """MiniMax 服务端续期 + 客户端凭据同步。

        1. **服务端续期**(客户端不在也生效):MiniMax 的 refreshToken 在
           `auth.json` 明文可读,临期(≤5 分钟)时直接调 OAuth 换新并写回文件;
        2. **客户端同步**:读取客户端刷新后的凭据写回签到账号并解除冷却。
        """
        path = os.path.expanduser("~/.minimax/auth/prod/cn/mcode-public/auth.json")
        if not os.path.exists(path):
            return
        try:
            data = json.loads(
                await asyncio.to_thread(Path(path).read_text, encoding="utf-8")
            )
        except (OSError, ValueError):
            return
        records = data.get("records") or {}
        if not records:
            return
        rec = next(iter(records.values()))
        if not isinstance(rec, dict):
            return
        token = rec.get("accessToken")
        exp_ms = rec.get("expiresAtMs")
        exp = int(exp_ms / 1000) if isinstance(exp_ms, (int, float)) and exp_ms > 0 else None
        now = int(datetime.now(UTC).timestamp())
        # 自轮换受 CHECKIN_MINIMAX_SERVER_REFRESH 门控(缺省关,单源在 _minimax_server_refresh_enabled):
        # 池 refreshOne 是续票单源,这里再刷 = 第二个轮换者,与池并发会互相打废 rt。
        # 门关时临期票不动 auth.json,等池刷完由 pushPoolSync 推新票过来。
        if (
            _minimax_server_refresh_enabled()
            and (not isinstance(token, str) or not token or exp is None or exp - now < 300)
            and rec.get("refreshToken")
        ):
            refreshed = await self._refresh_minimax_token(rec)
            if refreshed:
                rec["accessToken"] = refreshed["access_token"]
                if isinstance(refreshed.get("refresh_token"), str) and refreshed["refresh_token"]:
                    rec["refreshToken"] = refreshed["refresh_token"]
                if isinstance(refreshed.get("expires_in"), (int, float)):
                    rec["expiresAtMs"] = (now + int(refreshed["expires_in"])) * 1000
                token = rec["accessToken"]
                exp_ms = rec.get("expiresAtMs")
                exp = (
                    int(exp_ms / 1000)
                    if isinstance(exp_ms, (int, float)) and exp_ms > 0
                    else exp
                )
                try:
                    payload = json.dumps(data, ensure_ascii=False, indent=2)
                    await asyncio.to_thread(
                        Path(path).write_text, payload, encoding="utf-8"
                    )
                    logger.info(
                        "[checkin_scheduler] MiniMax 令牌已服务端续期并写回 auth.json(exp=%s)",
                        exp,
                    )
                except OSError as e:
                    logger.warning("[checkin_scheduler] MiniMax 续期结果写回失败: %s", e)
        if not isinstance(token, str) or not token:
            return
        rows = await checkin_store.list_accounts_by_platform("minimax")
        # 2027-01-02 根治:只同步启用行。停用/陈旧行仍被写回票并触发经纪人轮换,
        # 会抢走生产同一 OAuth grant 的一次性 refresh_token。
        rows = [r for r in rows if r.get("enabled")]
        if not rows:
            return
        refresh = rec.get("refreshToken")
        if exp is None:
            return
        exp_dt = datetime.fromtimestamp(exp, tz=UTC)
        # 只认「同一凭据」的行:本机 refreshToken 与库内 device_map.refresh_token 相同
        # 才视为同一账号。此前无条件写全部行会把 A 号的票写进 B 号,B 号下次续期必
        # invalid_grant。
        candidates = [
            r
            for r in rows
            if isinstance(refresh, str)
            and refresh
            and r["device_map"].get("refresh_token") == refresh
        ]
        if not candidates:
            # 池内 refresh_token 多为导入期另一枚票的哈希,与本地口径对不上;退一步按
            # 本机个人池归属收窄(读不到归属就当没有,宁可不写也不写错)。
            owner = ""
            try:
                owner = (
                    await asyncio.to_thread(
                        Path(os.path.expanduser("~/.wb-switch/pool-owner")).read_text,
                        encoding="utf-8",
                    )
                ).strip()
            except OSError:
                owner = ""
            if owner:
                candidates = [r for r in rows if r.get("owner_user_id") == owner]
        if len(candidates) != 1:
            if len(candidates) > 1:
                logger.warning(
                    "[checkin_scheduler] MiniMax 本机凭据取消同步:无法唯一确定归属(候选 %d 行)",
                    len(candidates),
                )
            return
        row = candidates[0]
        dm = row["device_map"]
        existing_exp = minimax_token_broker._expires_at(dm)
        # 2027-01-02 根治:本地 auth.json 可能落后于经纪人刚换好并写库的新票;
        # 同步腿只能「向更新鲜的票看齐」,过期时间不晚于库内现值一律跳过,
        # 绝不能把已经轮换的新 refresh_token 覆盖回旧票(会直接 invalid_grant)。
        if existing_exp is not None and exp_dt <= existing_exp:
            return
        adopted = await minimax_token_broker.adopt_credential(
            row["id"],
            token,
            refresh if isinstance(refresh, str) and refresh else None,
            exp_dt,
        )
        if not adopted:
            logger.warning(
                "[checkin_scheduler] MiniMax 本机凭据同步未入账(账号已停用或缺失):id=%s",
                row["id"],
            )
            return
        logger.info(
            "[checkin_scheduler] 本机 MiniMax 凭据已同步账号 %s(exp=%s)",
            row["id"],
            exp,
        )

    async def _minimax_token_broker_tick(self) -> None:
        """MiniMax 令牌经纪人(每 1 分钟):**唯一**轮换者,提前换票 + 日志先行。

        2026-12-08 立:此前 MiniMax 有四个轮换入口(号池巡检、签到侧自轮换、两个
        手工脚本),同一枚一次性 rt 被两个消费者各换一次 ⇒ 重放 ⇒ invalid_grant ⇒
        整条 grant 被吊销、账号掉线。收成单写者后,配合 token_journal 的
        「先落盘、后写库」,换票成功的新票不可能再丢。
        """
        try:
            stats = await minimax_token_broker.rotate_due_tokens()
        except Exception as e:  # noqa: BLE001 — 经纪人不许拖垮其它 job
            logger.warning("[checkin_scheduler] MiniMax 令牌经纪人本轮异常: %s", e)
            return
        if stats.get("rotated") or stats.get("dead") or stats.get("failed"):
            logger.info(
                "[checkin_scheduler] MiniMax 令牌经纪人:换票 %s / 跳过 %s / 旧票已死 %s / 未知 %s / 异常 %s",
                stats.get("rotated"),
                stats.get("skipped"),
                stats.get("dead"),
                stats.get("unknown"),
                stats.get("failed"),
            )

    async def _doubao_keepalive_after_delay(self, delay: float) -> None:
        """启动 90s 后补一轮心跳(部署重启频繁,避免恰好错过 4h 节拍)。"""
        try:
            await asyncio.sleep(delay)
            await self._doubao_keepalive_tick()
        except asyncio.CancelledError:
            raise
        except Exception as e:  # noqa: BLE001 — 心跳永不拖垮主服务
            logger.warning("[checkin_scheduler] 豆包启动心跳异常: %s", e)

    async def _doubao_keepalive_tick(self) -> None:
        """豆包服务端会话心跳:无客户端也续期(2026-12-08 立)。

        契约唯一源 = ``checkin_doubao.doubao_security_token_beat``:官方 doubao-cli
        常驻时就是拿这条 passport 端点保活。对池内每个启用的豆包号(不论 token 是
        完整 cookie 还是裸 sessionid)发一次心跳;成功不写签到记录、不碰积分。
        失败只聚合一条 warning,绝不逐号告警(避免误报/重复报)。
        """
        if os.environ.get("CHECKIN_DOUBAO_BEAT", "1").strip() == "0":
            return
        rows = await checkin_store.list_platform_secrets("doubao")
        enabled = [r for r in rows if r.get("enabled")]
        if not enabled:
            return
        ok = 0
        failed: list[str] = []
        transport_failed = 0
        for row in enabled:
            try:
                token = checkin_store.decrypt_stored_jwt(row["jwt_enc"])
            except ValueError:
                failed.append(f"#{row['id']}(密文解不开)")
                continue
            result = await checkin_doubao.doubao_security_token_beat(token, row["device_map"])
            if result.get("ok"):
                ok += 1
            else:
                if int(result.get("http_status") or 0) == 0:
                    transport_failed += 1
                failed.append(f"#{row['id']}({result.get('message') or result.get('http_status')})")
        if failed:
            logger.warning(
                "[checkin_scheduler] 豆包会话心跳:成功 %d / 失败 %d [%s]",
                ok,
                len(failed),
                ", ".join(failed)[:300],
            )
            # 2026-12-28 立:心跳成功=0（已启用号一个都保不住）说明服务端保活链路已失效,
            # 必须走出到人的唯一告警出口,不能像 12-18~12-23 那样静默 6 天没人知道。
            # 2027-01-02 修:纯网络/DNS 传输失败(http_status=0,例如 getaddrinfo failed)不代表登录态失效,
            # 不能据此发“豆包号池全部过期”严重告警(误报);只有存在非传输失败时才判定登录态链路失效。
            if ok == 0 and enabled and transport_failed < len(enabled):
                await self._alert_doubao_beat_all_failed(len(enabled), failed)
            elif ok == 0 and enabled:
                logger.warning(
                    "[checkin_scheduler] 豆包会话心跳:本轮 %d/%d 全部为网络传输失败,DNS/出网恢复后自然续上;"
                    "不判定登录态失效,不触发告警",
                    transport_failed,
                    len(enabled),
                )
        else:
            logger.info("[checkin_scheduler] 豆包会话心跳:成功 %d/%d", ok, len(enabled))

    async def _alert_doubao_beat_all_failed(self, total: int, failed: list[str]) -> None:
        """豆包会话心跳全灭 → 经运维到人唯一出口发告警邮件（2026-12-28 立）。

        复用 apps/api/scripts/notify-deploy-failure.ts（同源 --alert-id 去重,
        12 小时内同一故障不重复寄);ai-service 自身无邮件出口,故用本机 node +
        tsx loader 拉起同一脚本;失败只记 warning,绝不拖垮心跳 job。
        """
        root = Path(__file__).resolve().parents[4]
        script = root / "apps" / "api" / "scripts" / "notify-deploy-failure.ts"
        loader = root / "apps" / "api" / "node_modules" / "tsx" / "dist" / "loader.mjs"
        node_exe = ""
        env_exe = (os.environ.get("NODE_EXE") or "").strip()
        if env_exe and Path(env_exe).is_file():
            node_exe = env_exe
        else:
            import shutil

            node_exe = shutil.which("node") or ""
            if not node_exe:
                for cand in (r"C:\Program Files\nodejs\node.exe", r"C:\Program Files\nodejs\node"):
                    if Path(cand).is_file():
                        node_exe = cand
                        break
        if not (script.is_file() and loader.is_file() and node_exe):
            logger.warning(
                "[checkin_scheduler] 豆包心跳告警出口缺失:script=%s loader=%s node=%s",
                script.is_file(),
                loader.is_file(),
                node_exe or "未找到",
            )
            return
        msg_file = root / ".ihui-agent" / "tmp" / "doubao-heartbeat-watch.md"
        message = "\n".join(
            [
                "来源：ihui/doubao-heartbeat-watch",
                "",
                f"豆包号池服务端会话心跳本次全部失败（成功 0 / 共 {total} 个启用号）。",
                "这意味着没有客户端参与时,服务端保活链路当前已失效;豆包号池随时会全部过期,总管模型(豆包免费池)将不可用。",
                "",
                f"失败账号：{', '.join(failed)[:300]}",
                "",
                "排查方向：",
                "1. apps/ai-service 的 checkin_doubao_token_beat 心跳 job 是否在跑（日志关键词「豆包会话心跳」）;",
                "2. 豆包号登录态是否已过期(心跳返回 error 即登录态失效,需要重新登录后把会话回灌号池);",
                "3. 若全部号同时报 error,优先查是否到期/被上游批量清理,而不是代码故障。",
                "",
                "说明：12 小时内同一故障不重复提醒;心跳恢复后下一轮自然不再告警。",
            ]
        )
        try:
            msg_file.parent.mkdir(parents=True, exist_ok=True)
            msg_file.write_text(message, encoding="utf-8")
            args = [
                node_exe,
                "--import",
                loader.as_uri(),
                str(script),
                "--title",
                "豆包号池服务端会话心跳全部失败",
                "--severity",
                "critical",
                "--source",
                "ihui/doubao-heartbeat-watch",
                "--alert-id",
                "doubao-heartbeat-all-failed",
                "--dedupe-hours",
                "12",
                "--message-file",
                str(msg_file),
                "--strict",
            ]
            proc = await asyncio.create_subprocess_exec(
                *args,
                cwd=str(root / "apps" / "api"),
                stdout=asyncio.subprocess.DEVNULL,
                stderr=asyncio.subprocess.PIPE,
                creationflags=CREATE_NO_WINDOW,
            )
            try:
                _, stderr_bytes = await asyncio.wait_for(proc.communicate(), timeout=90)
            except asyncio.TimeoutError:
                proc.kill()
                logger.warning("[checkin_scheduler] 豆包心跳告警邮件出口超时")
                return
            if proc.returncode == 0:
                logger.warning(
                    "[checkin_scheduler] 豆包心跳全灭告警邮件已投递（total=%d）", total
                )
            else:
                tail = (stderr_bytes or b"").decode("utf-8", "ignore").replace("\n", " ")[:200]
                logger.warning(
                    "[checkin_scheduler] 豆包心跳全灭告警邮件出口失败 rc=%s: %s",
                    proc.returncode,
                    tail,
                )
        except Exception as e:  # noqa: BLE001 -- 告警失败不能拖垮心跳 job
            logger.warning("[checkin_scheduler] 豆包心跳告警发送异常: %s", e)

    async def _sync_workbuddy_local(self) -> None:
        """WorkBuddy 凭据保活:客户端内存令牌(主)+ 网页会话 cookie(备)。

        客户端自己会持续自动刷新(用户实证:从不需要重登),运行期明文令牌就在
        主进程/守护进程堆上。故主路 = **只读**采集客户端当前 Bearer(28 天),
        临期 7 天内才扫一次;不拿它的 Offline refresh token 去换票 —— 那可能
        触发 Keycloak 轮换,反把客户端挤下线。

        备路 = 网页 `session` cookie(7 天,客户端长期不开时用):每 15 分钟探活,
        临期(<24h)或失效才重抽(VSS + 无头 Chrome 自解密 ABE);失败 30 分钟节流。
        两条路都只在探活/解出真令牌后才写库并解冷却;取不到只记日志,不冒充成功。
        """
        rows = await checkin_store.list_accounts_by_platform("workbuddy")
        if not rows:
            return
        now = datetime.now(UTC).timestamp()

        # ---- 主路:客户端内存令牌(只读) -------------------------------------
        need_tokens: list[dict[str, Any]] = []
        for row in rows:
            # dev-anonymous 是历史占位账号,uid 不在客户端令牌里,扫了也只会白跑
            if row["owner_user_id"] == "dev-anonymous":
                continue
            dm = row["device_map"]
            if not str(dm.get("uid") or ""):
                continue
            _, remaining = checkin_workbuddy.workbuddy_session_expiry(dm)
            if remaining is not None and remaining >= _WB_TOKEN_REFRESH_AHEAD_HOURS:
                continue
            need_tokens.append(row)
        if need_tokens and now - self._wb_memory_scan_at >= _WB_MEMORY_SCAN_INTERVAL_SECONDS:
            self._wb_memory_scan_at = now
            found = await checkin_workbuddy_local.extract_workbuddy_memory_tokens()
            updated = 0
            for row in need_tokens:
                dm = row["device_map"]
                uid = str(dm.get("uid") or "")
                entry = found.get(uid)
                if not isinstance(entry, dict):
                    continue
                bearer = entry.get("bearer")
                exp = int(entry.get("bearer_exp") or 0)
                if not isinstance(bearer, str) or not bearer or not exp:
                    continue
                _, cur_remaining = checkin_workbuddy.workbuddy_session_expiry(dm)
                cur_exp = int(now + cur_remaining * 3600) if cur_remaining is not None else 0
                if exp <= cur_exp:
                    continue
                if not await checkin_store.update_jwt(row["id"], row["owner_user_id"], bearer):
                    continue
                dm["expires_at"] = exp
                dm["token_source"] = "client-memory"
                offline = entry.get("offline")
                if isinstance(offline, str) and offline:
                    dm["refresh_token"] = offline
                    dm["refresh_expires_at"] = int(entry.get("offline_exp") or 0)
                await checkin_store.save_device_map(row["id"], dm)
                await checkin_store.clear_open_cooldowns(row["id"])
                updated += 1
            if updated:
                logger.info(
                    "[checkin_scheduler] WorkBuddy 客户端令牌已采集 %d 个账号(内存只读)",
                    updated,
                )

        # ---- 备路:网页会话 cookie -------------------------------------------
        need_extract = False
        for row in rows:
            dm = row["device_map"]
            cookie = checkin_workbuddy.workbuddy_web_cookie("", dm)
            if not cookie:
                # 纯 Bearer 账号(未声明网页登录)不强制拉起浏览器;只有显式
                # login_type=web 却没 cookie 才视为缺口(用户刚加号、尚未登录)。
                if checkin_workbuddy.workbuddy_is_web_mode(dm):
                    need_extract = True
                continue
            exp = dm.get("web_cookie_expires_at")
            if isinstance(exp, (int, float)) and 0 < exp - now < 86400:
                need_extract = True
                continue
            ok, alive_uid, http_status = await checkin_workbuddy.workbuddy_check_session(cookie, dm)
            if ok:
                if alive_uid and dm.get("uid") != alive_uid:
                    dm["uid"] = alive_uid
                    await checkin_store.save_device_map(row["id"], dm)
                continue
            if http_status in (302, 401, 403):
                logger.info(
                    "[checkin_scheduler] WorkBuddy 网页会话已失效(HTTP %s),准备本机重抽",
                    http_status,
                )
                need_extract = True
        if not need_extract:
            return
        if now - self._wb_extract_at < _WB_EXTRACT_INTERVAL_SECONDS:
            return
        self._wb_extract_at = now
        extracted = await checkin_workbuddy_local.extract_workbuddy_cookie()
        if not extracted:
            logger.info("[checkin_scheduler] WorkBuddy 网页会话重抽未取到(浏览器未登录或 Chrome 未运行)")
            return
        ok, alive_uid, http_status = await checkin_workbuddy.workbuddy_check_session(
            extracted["cookie"], {"user_agent": extracted.get("user_agent")}
        )
        if not ok or not alive_uid:
            logger.warning(
                "[checkin_scheduler] WorkBuddy 重抽凭据探活失败(HTTP %s),不写库", http_status
            )
            return
        updated = 0
        for row in rows:
            dm = row["device_map"]
            if str(dm.get("uid") or "") != alive_uid:
                continue
            dm["web_cookie"] = extracted["cookie"]
            if extracted.get("user_agent"):
                dm["user_agent"] = extracted["user_agent"]
            if extracted.get("expires_at"):
                dm["web_cookie_expires_at"] = extracted["expires_at"]
            dm["web_cookie_synced_at"] = int(now)
            await checkin_store.save_device_map(row["id"], dm)
            await checkin_store.clear_open_cooldowns(row["id"])
            updated += 1
        if updated:
            logger.info(
                "[checkin_scheduler] WorkBuddy 网页会话已同步 %d 个账号(uid=%s, exp=%s)",
                updated,
                alive_uid,
                extracted.get("expires_at"),
            )
        else:
            logger.info(
                "[checkin_scheduler] WorkBuddy 抽到 uid=%s 的会话,但签到账号无对应 uid,未写库",
                alive_uid,
            )

    async def _sync_raccoon_local(self) -> None:
        """小浣熊本机凭据同步:读取客户端 auth.json,保活签到账号。

        小浣熊 access_token(30 天)由客户端在登录/启动期刷新,本地 auth.json 是唯一真源
        (无 refresh_token)。本腿每 15 分钟把它同步进 checkin_accounts,使每日签到真领取
        (desktop grant)长期可用,不会因令牌静默过期而 401。

        与 relay 导入(relay-account-pool.mjs --from raccoon)同源:owner 取本机
        ~/.wb-switch/pool-owner(缺省回退 system:relay-pool),故两条路不会建重复行
        (create_account 按 owner+platform+身份 去重合并)。auth.json 缺失/非 JWT 时静默跳过。
        """
        auth_path = os.path.expanduser("~/.office-raccoon/agent/config/auth.json")
        if not os.path.exists(auth_path):
            return
        try:
            data = json.loads(await asyncio.to_thread(Path(auth_path).read_text, encoding="utf-8"))
        except (OSError, ValueError):
            return
        token = data.get("access_token")
        if not isinstance(token, str) or not token:
            return
        identity = data.get("office_identity")
        if not isinstance(identity, str) or not identity:
            identity = None
        claims = _decode_jwt_claims(token)
        if claims is None:
            logger.warning("[checkin_scheduler] 小浣熊 auth.json 的 access_token 非 JWT,跳过同步")
            return
        uid = claims.get("sub") or claims.get("uid")
        if not isinstance(uid, str) or not uid:
            return
        exp = claims.get("exp")
        owner = _resolve_local_pool_owner()
        device_map = {"uid": uid, "office_identity": identity, "source": "local-raccoon-client"}
        if isinstance(exp, int) and exp > 0:
            device_map["expires_at"] = exp
        rows = await checkin_store.list_accounts_by_platform("raccoon")
        matching = [r for r in rows if (r.get("device_map") or {}).get("uid") == uid]
        if matching:
            updated = 0
            for row in matching:
                dm = row["device_map"]
                if isinstance(exp, int) and exp > 0 and dm.get("expires_at") == exp:
                    continue  # 令牌未变,免写库抖动
                if not await checkin_store.update_jwt(row["id"], row["owner_user_id"], token):
                    continue
                new_dm = dict(dm)
                new_dm["uid"] = uid
                if identity:
                    new_dm["office_identity"] = identity
                if isinstance(exp, int) and exp > 0:
                    new_dm["expires_at"] = exp
                await checkin_store.save_device_map(row["id"], new_dm)
                await checkin_store.clear_open_cooldowns(row["id"])
                updated += 1
            if updated:
                logger.info(
                    "[checkin_scheduler] 本机小浣熊凭据已同步 %d 个账号(uid=%s)", updated, uid
                )
        else:
            # 首入:从本机 auth.json 直接建行,使每日签到无需手工导入即可跑
            await checkin_store.create_account(
                owner_user_id=owner,
                name="小浣熊",
                jwt=token,
                device_map=device_map,
                platform="raccoon",
            )
            logger.info(
                "[checkin_scheduler] 本机小浣熊凭据已建行(uid=%s, owner=%s)", uid, owner
            )

    def _record_wb_sweep(
        self,
        started_at: datetime,
        dry_run: bool,
        stats: dict[str, int],
        note: str | None,
    ) -> None:
        """落一份「上一轮巡检」进程内快照,供 status() 给前端看(只读,不改业务态)。

        note 非空 = 本轮没有真正跑完(出站暂停/账号读取失败/无账号/中途中止),
        前端据此直说「上次巡检跳过:原因」,而不是显示一个空白的「已启用」。
        """
        self._wb_sweep_last = {
            "at": started_at.isoformat(),
            "finished_at": datetime.now(UTC).isoformat(),
            "dry_run": dry_run,
            **stats,
            "note": note,
        }

    def _record_doubao_sweep(
        self,
        started_at: datetime,
        dry_run: bool,
        stats: dict[str, int],
        note: str | None,
    ) -> None:
        """豆包任务巡检的进程内摘要(status()["doubao_tasks"]["last_sweep"] 只读消费)。"""
        self._doubao_sweep_last = {
            "at": started_at.isoformat(),
            "finished_at": datetime.now(UTC).isoformat(),
            "dry_run": dry_run,
            **stats,
            "note": note,
        }

    async def _doubao_task_sweep(self) -> None:
        """豆包任务赚积分巡检轮(2026-11-16)。

        与签到 job 解耦:签到只领 daily_signin;本 job 负责「行为任务完成 →
        任务/里程碑领奖」整条链(契约见 checkin_doubao.py 顶部,全部线上实证)。
        双门控:DOUBAO_TASKS_ENABLED(start() 把关)+ DOUBAO_TASKS_LIVE_RUN
        (false ⇒ apply=False 只读预检,零写侧调用)。冷却中账号跳过;单账号异常
        不中断整轮;结果不写 checkin_records(做任务 ≠ 签到),只落进程内摘要。
        """
        started_at = datetime.now(UTC)
        dry_run = not bool(settings.doubao_tasks_live_run)
        stats: dict[str, int] = {
            "accounts": 0,
            "claimed": 0,
            "skipped": 0,
            "errors": 0,
            "unjudged": 0,
            "skipped_cooldown": 0,
        }
        if checkin_outbound_gate.paused_remaining() > 0:
            logger.info("[checkin_scheduler] 出站限流暂停中,豆包任务巡检本轮跳过")
            self._record_doubao_sweep(started_at, dry_run, stats, "出站限流暂停")
            return
        loaded = await self._load_accounts_and_cooldowns("豆包任务巡检")
        if loaded is None:
            self._record_doubao_sweep(started_at, dry_run, stats, "账号读取失败")
            return
        accounts, cooldowns = loaded
        targets = [a for a in accounts if str(a.get("platform") or "") == "doubao"]
        if not targets:
            self._record_doubao_sweep(started_at, dry_run, stats, "无豆包账号")
            return
        stats["accounts"] = len(targets)
        work_fields = [
            x.strip()
            for x in str(settings.doubao_tasks_work_fields or "").split(",")
            if x.strip()
        ] or ["office"]
        now = datetime.now(UTC)
        summary: list[str] = []
        for acc in targets:
            cd_end = cooldowns.get(acc["id"])
            if cd_end is not None and cd_end > now:
                stats["skipped_cooldown"] += 1
                continue
            try:
                result = await checkin_doubao.doubao_task_sweep_account(
                    str(acc.get("name") or f"doubao-{acc['id']}"),
                    acc["jwt"],
                    dict(acc.get("device_map") or {}),
                    apply=not dry_run,
                    work_fields=work_fields,
                    auto_generate=bool(settings.doubao_tasks_auto_generate),
                    generation_timeout=float(settings.doubao_tasks_generation_timeout_s),
                )
            except OutboundPaused:
                logger.warning("[checkin_scheduler] 豆包任务巡检撞出站暂停,整轮中止")
                self._record_doubao_sweep(
                    started_at, dry_run, stats, "中途中止:出站限流"
                )
                return
            except Exception as e:  # noqa: BLE001 — 单账号异常不中断整轮
                logger.warning(
                    "[checkin_scheduler] 豆包任务巡检异常 account=%s: %s", acc["id"], e
                )
                stats["errors"] += 1
                continue
            stats["claimed"] += int(result.get("claimed_count") or 0)
            stats["skipped"] += len(result.get("skipped") or [])
            if not result.get("ok"):
                stats["errors"] += 1
            if result.get("unjudged"):
                stats["unjudged"] += 1
            summary.append(
                f"{acc['id']}:ok={result.get('ok')} "
                f"claimed={result.get('claimed_count')} "
                f"skipped={len(result.get('skipped') or [])} "
                f"delta={result.get('credits_delta')}"
            )
            await asyncio.sleep(random.uniform(2.0, 8.0))
        self._record_doubao_sweep(
            started_at,
            dry_run,
            stats,
            None if stats["accounts"] else "无可用账号(全部冷却)",
        )
        logger.info(
            "[checkin_scheduler] 豆包任务巡检完成(dry_run=%s):%s",
            dry_run,
            "; ".join(summary) if summary else "无可用账号",
        )

    async def _workbuddy_task_sweep_after_delay(self, delay: float) -> None:
        """启动后延迟补跑一轮 WorkBuddy 任务巡检(不阻塞启动,异常只记日志)。"""
        try:
            await asyncio.sleep(delay)
            await self._workbuddy_task_sweep()
        except asyncio.CancelledError:
            raise
        except Exception as e:  # noqa: BLE001 — 启动补跑永不拖垮主服务
            logger.warning("[checkin_scheduler] WorkBuddy 任务启动补跑异常: %s", e)

    async def _workbuddy_task_sweep(self) -> None:
        """WorkBuddy 任务巡检唯一入口:进程内防重入,启动补跑与周期轮不叠打。"""
        if self._wb_task_sweep_running:
            logger.info("[checkin_scheduler] WorkBuddy 任务巡检上一轮仍在运行,本轮跳过")
            return
        self._wb_task_sweep_running = True
        try:
            await self._workbuddy_task_sweep_inner()
        finally:
            self._wb_task_sweep_running = False

    async def _workbuddy_task_sweep_inner(self) -> None:
        """O68 WorkBuddy 任务赚积分巡检轮(六族,顺序取 workbuddy_tasks.SWEEP_ORDER)。

        双门控已由 start() 把关(WORKBUDDY_TASKS_ENABLED);写侧再隔一层
        WORKBUDDY_TASKS_LIVE_RUN=false ⇒ dry-run(引擎合同保证 dry_run 零写侧调用)。
        冷却中账号跳过(与积分快照/状态探针同口径);单账号异常不中断整轮;
        结果不进 checkin_records(做任务 ≠ 每日签到,语义不同不混表),但会落一份
        **进程内摘要** 到 self._wb_sweep_last,由 status() 暴露给前端 ——
        否则自动巡检等于黑盒,用户只能看到日志文件。
        """
        started_at = datetime.now(UTC)
        dry_run = not bool(settings.workbuddy_tasks_live_run)
        stats: dict[str, int] = {
            "accounts": 0,
            "families": 0,
            "accepted": 0,
            "claimed": 0,
            "unjudged": 0,
            "errors": 0,
            "failed": 0,
            "skipped_cooldown": 0,
        }
        if checkin_outbound_gate.paused_remaining() > 0:
            logger.info("[checkin_scheduler] 出站限流暂停中,WorkBuddy 任务巡检本轮跳过")
            self._record_wb_sweep(started_at, dry_run, stats, "出站限流暂停")
            return
        loaded = await self._load_accounts_and_cooldowns("WB任务巡检")
        if loaded is None:
            self._record_wb_sweep(started_at, dry_run, stats, "账号读取失败")
            return
        accounts, cooldowns = loaded
        targets = [a for a in accounts if str(a.get("platform") or "") == "workbuddy"]
        if not targets:
            self._record_wb_sweep(started_at, dry_run, stats, "无 WorkBuddy 账号")
            return
        stats["accounts"] = len(targets)
        # 号池是最新凭据权威:先对每个 WorkBuddy 账号做一次池票覆盖(只在池票明确更新时),
        # 后续余额排序、六族巡检与 autopilot 全部用同一份最新 jwt/device_map;否则本地旧票
        # 会让整轮任务巡检 401/403 全失败,池里明明有刚续的新票也用不上。
        pool_refreshed: set[int] = set()
        for acc in targets:
            try:
                if await self._overlay_pool_cred(acc):
                    pool_refreshed.add(acc["id"])
            except Exception as e:  # noqa: BLE001 — 单账号换票失败不中断整轮
                logger.warning(
                    "[checkin_scheduler] WB 任务巡检号池换票失败 account=%s: %s",
                    acc["id"], e,
                )
        # 按积分紧迫度轮换(可选,默认 none = 沿用既有顺序,零行为变化)。开启后先在跑四族前
        # 按账号积分余额重排(lowest_balance=先补快枯竭的号 / highest_balance=先消耗高产号);
        # 取不到余额的号排最后(§0.3 不冒充 0),单账号探测失败不中断整轮。
        urgency = (settings.workbuddy_tasks_urgency_order or "none").strip().lower()
        if urgency in ("lowest_balance", "highest_balance"):
            balances: dict[str, int | None] = {}
            for acc in targets:
                try:
                    probe = await checkin_workbuddy.workbuddy_query_credits(
                        acc["jwt"],
                        dict(acc.get("device_map") or {}),
                        timeout=checkin_workbuddy.DEFAULT_TIMEOUT,
                    )
                    rem = probe.get("remaining")
                    balances[acc["id"]] = (
                        rem if isinstance(rem, int) and not isinstance(rem, bool) else None
                    )
                except Exception as e:  # noqa: BLE001 — 单账号余额探测失败不中断整轮
                    logger.warning(
                        "[checkin_scheduler] WB 任务巡检余额探测失败 account=%s: %s",
                        acc["id"], e,
                    )
                    balances[acc["id"]] = None
            ordered_ids = workbuddy_tasks.order_accounts_by_credit_urgency(
                [(a["id"], balances.get(a["id"])) for a in targets], urgency
            )
            by_id = {a["id"]: a for a in targets}
            targets = [by_id[i] for i in ordered_ids if i in by_id]
            logger.info("[checkin_scheduler] WB 任务巡检按 %s 排序: %s", urgency, ordered_ids)
        now = datetime.now(UTC)
        summary: list[str] = []
        for acc in targets:
            cd_end = cooldowns.get(acc["id"])
            if cd_end is not None and cd_end > now:
                if acc["id"] not in pool_refreshed:
                    stats["skipped_cooldown"] += 1
                    continue
                # 池票明确更新过 ⇒ 旧冷却多半是旧票 401/403 留下的,不能拿旧结论
                # 把新票继续挡在任务巡检之外;清 DB 冷却并放开本轮。
                try:
                    cleared = await checkin_store.clear_open_cooldowns(acc["id"])
                except Exception as e:  # noqa: BLE001 — 清冷却失败不阻断新票执行
                    logger.warning(
                        "[checkin_scheduler] WB 任务巡检清旧冷却失败 account=%s: %s",
                        acc["id"], e,
                    )
                    cleared = -1
                cooldowns.pop(acc["id"], None)
                logger.info(
                    "[checkin_scheduler] WB 任务巡检池票已更新,解除旧冷却 account=%s cleared=%s",
                    acc["id"], cleared,
                )
            device_map = dict(acc.get("device_map") or {})
            # 族顺序取 workbuddy_tasks.SWEEP_ORDER 单一真源:activity 在 growth 之前,
            # 上报计分先落地,growth 同轮列表即可看到「刚达标」的任务并在本轮 claim;
            # 反序(旧 growth→activity)要等下一轮(默认 180 分钟)才领,白丢一轮积分。
            for kind in workbuddy_tasks.SWEEP_ORDER:
                try:
                    # AIS-045:与手动 task-run 路由共用同一互斥入口(按账号当日锁)。
                    result = await run_family_exclusive(
                        acc["id"], kind, acc["jwt"], device_map, dry_run=dry_run
                    )
                except OutboundPaused:
                    logger.warning("[checkin_scheduler] WB 任务巡检撞出站暂停,整轮中止")
                    self._record_wb_sweep(started_at, dry_run, stats, "中途中止:出站限流")
                    return
                except Exception as e:
                    logger.warning(
                        "[checkin_scheduler] WB 任务巡检异常 account=%s kind=%s: %s",
                        acc["id"],
                        kind,
                        e,
                    )
                    stats["errors"] += 1
                    continue
                stats["families"] += 1
                stats["accepted"] += len(result.get("accepted") or [])
                stats["claimed"] += len(result.get("claimed") or [])
                if result.get("unjudged"):
                    stats["unjudged"] += 1
                elif result.get("ok") is False:
                    # 已判定的业务失败(未被 unjudged 覆盖)单独计数,不再只写 summary 字符串
                    # 让 last_sweep 看起来 errors=0 像全绿。
                    stats["failed"] += 1
                summary.append(
                    f"{acc['id']}/{kind}:ok={result.get('ok')} "
                    f"accepted={len(result.get('accepted') or [])} "
                    f"claimed={len(result.get('claimed') or [])} "
                    f"unjudged={result.get('unjudged')}"
                )
                if result.get("unjudged"):
                    logger.info(
                        "[checkin_scheduler] WB 任务巡检未判定 account=%s kind=%s reason=%s",
                        acc["id"],
                        kind,
                        result.get("reason"),
                    )
                await asyncio.sleep(random.uniform(2.0, 8.0))
            # O68+ 全量自动驾驶腿(2026-11-09):六族巡检只覆盖服务端可判定项(签到/兑换/
            # 抽奖/旅行等);真行为项(desktop_expert / Sequential 族)由 workbuddy_autopilot
            # 全量选路完成(verified 链才执行,无链码零出站只登记,防伪造纪律不删)。
            # 幂等:accept_status=='claimed' 秒跳过 ⇒ 全表已领时等价一次只读扫表,可复跑。
            try:
                auto = await workbuddy_autopilot.run_autopilot(
                    acc["jwt"], device_map, dry_run=dry_run
                )
                if auto.get("read_failed"):
                    stats["unjudged"] += 1
                if auto.get("claimed"):
                    stats["claimed"] += len(auto["claimed"])
                if auto.get("undone") or auto.get("unregistered"):
                    stats["unjudged"] += 1
                summary.append(
                    f"{acc['id']}/autopilot:claimed_already={len(auto.get('claimed_already') or [])} "
                    f"executed={len(auto.get('executed') or [])} "
                    f"claimed={len(auto.get('claimed') or [])} "
                    f"credits=+{auto.get('credits', 0)} "
                    f"unregistered={len(auto.get('unregistered') or [])} "
                    f"pending_platform={len(auto.get('pending_platform') or [])}"
                )
            except Exception as e:  # noqa: BLE001 — 单账号 autopilot 异常不中断整轮
                logger.warning(
                    "[checkin_scheduler] WB autopilot 异常 account=%s: %s", acc["id"], e
                )
                stats["errors"] += 1
        self._record_wb_sweep(
            started_at, dry_run, stats, None if stats["families"] else "无可用账号(全部冷却)"
        )
        logger.info(
            "[checkin_scheduler] WB 任务巡检完成(dry_run=%s):%s",
            dry_run,
            "; ".join(summary) if summary else "无可用账号",
        )

    async def _daily_run(self, label: str = "主窗口") -> None:
        """08:05 主窗口:遍历非 Qoder 账号(Qoder 账号走 10:05 独立窗口)。

        label 只用于日志/文案(零点窗口复用同一腿时传「零点窗口」),不改业务逻辑。

        分散模式下(2026-12-08,默认)本方法不再整批打号:只生成/补齐当日计划并踢
        一次 tick,真正的签到由 _spaced_tick 逐个完成(每个 tick 最多 1 个号)。
        """
        if self._spaced_active:
            await self._spaced_tick()
            return
        loaded = await self._load_accounts_and_cooldowns(label)
        if loaded is None:
            return
        main_side, _ = partition_platforms(loaded[0])
        await self._run_batch(main_side, loaded[1], label)

    async def _daily_run_midnight(self) -> None:
        """00:05 零点窗口:与 08:05 主窗口同一条腿(复用 _daily_run),仅换轮次标签。

        平台 0 点刷新当日额度(WorkBuddy 00:00 UTC+8 后可领);08:05 仍保留作兜底,
        故这里**不筛「今日已结算」**——零点若撞上平台尚未重置(status 报昨日已签),
        8:05 会再跑一次补上。
        """
        await self._daily_run("零点窗口")

    async def _daily_status_probe(self) -> None:
        """06:00 状态探针(2026-10-16 李总需求):把平台侧「今日已签到」提前同步落库。

        半夜 0 点平台重置后,用户常已在对应程序里手动签完;等 08:05 主窗口才落
        记录,意味着 UI 一整个早上亮着可点按钮、一键签到还会对已签账号多打一次
        status 请求。探针在主窗口前只读查询(status 无副作用),已签才落
        skip_already 记录 —— UI 即时亮「今日已签到」,主窗口 status 预检命中
        直接跳过,不重复签。

        全平台覆盖(2026-10-17 李总点名「官方没有不是借口」):_probe_platform
        按平台分发 —— TRAE/Qoder 走只读查询口零副作用;WorkBuddy 的
        today_checked_in 实测不可靠(已签仍报 false)故走 daily-checkin 幂等 claim;
        MiniMax 官方 status 只有无日期的 7 天进度环 ⇒ 同样走幂等 claim 兜底
        (已领自报 skip_already,未领会顺手领掉,官方幂等不重复发分)。
        未签账号不落任何记录(留给主窗口签)。
        """
        if checkin_outbound_gate.paused_remaining() > 0:
            logger.info("[checkin_scheduler] 出站限流暂停中,状态探针本轮跳过")
            return
        loaded = await self._load_accounts_and_cooldowns("状态探针")
        if loaded is None:
            return
        accounts, cooldowns = loaded
        targets = list(accounts)
        if not targets:
            return
        now = datetime.now(UTC)
        synced = 0
        for acc in targets:
            cd_end = cooldowns.get(acc["id"])
            if cd_end is not None and cd_end > now:
                continue  # 冷却中(死号/限流)不探,与积分快照跳冷却同口径
            device_map = dict(acc.get("device_map") or {})
            client, owned = client_for(device_map)
            try:
                ok_s, checked_in, credits, msg_s = await self._probe_platform(
                    acc, device_map, client
                )
            except Exception as e:
                logger.warning(
                    "[checkin_scheduler] 状态探针异常 account=%s: %s", acc["id"], e
                )
                continue
            finally:
                if owned:
                    await client.aclose()
            if ok_s and checked_in:
                result: dict[str, Any] = {
                    "ok": True,
                    "status": "already",
                    "action": "skip_already",
                    "code": 0,
                    "message": msg_s or "已签到",
                    "http_status": 200,
                    "credits": credits if isinstance(credits, int) else None,
                    "credits_delta": None,
                    "classified_error": None,
                }
                try:
                    await self.record_result(acc["id"], result)
                    synced += 1
                except Exception as e:
                    logger.warning(
                        "[checkin_scheduler] 探针落记录失败 account=%s: %s", acc["id"], e
                    )
            if len(targets) > 1:
                await asyncio.sleep(random.uniform(*_probe_jitter()))
        logger.info(
            "[checkin_scheduler] 06:00 状态探针完成:账号 %d 个,同步「已签到」%d 个",
            len(targets),
            synced,
        )

    async def _daily_run_qoder(self) -> None:
        """10:05 Qoder 窗口:官方领取活动每日 10:00(UTC+8)开放,08:05 跑必然空手。

        2026-11-12:partition 把 zcode 也放窗口侧(qoder/zcode 各走各的固定窗口),
        本 job 用 is_zcode_account 反选,绝不把 zcode 号带来打 qoder 的时刻。

        分散模式下只踢一次 tick(计划里 qoder 号从 10:15 起按随机槽位逐个签)。
        """
        if self._spaced_active:
            await self._spaced_tick()
            return
        loaded = await self._load_accounts_and_cooldowns("Qoder窗口")
        if loaded is None:
            return
        _, qoder_side = partition_platforms(loaded[0])
        qoder_only = [a for a in qoder_side if not is_zcode_account(a)]
        await self._run_batch(qoder_only, loaded[1], "Qoder窗口")

    async def _daily_run_qoder_retry(self) -> None:
        """Qoder 补跑轮(默认 11:00 / 12:30,CHECKIN_QODER_RETRY_TIMES 可调)。

        立因(2026-11-01 实证):Qoder 的 100 credits 活动由上游在 10:00 **之后
        异步下发**(不是准点):当日 10:07 全池 8 个号一致返回「活动未下发或已
        结束」,12:53 用同一张票、同一个 uid 重查已是 CLAIMABLE —— 票没坏、号没
        废,纯粹是跑早了。而 `_daily_run_qoder` 每天只跑一次(当天不再重试),活动
        下发晚的那天整池空手。故补跑轮只挑「今天还没有确定结果」的号再打一遍。

        **为什么补跑不会放大风控**(三条同时成立才动手):
        - 只挑今日无确定结果的号:今日已有 ok=true(claim / skip_already)的号
          一律跳过,补跑绝不对已落袋的号重复打接口,请求量上界 = 今日失败的号数;
        - 冷却与出站全局闸门照旧:本轮直接走 `_run_batch`,冷却中的号跳过、撞
          429 / 挑战页时整批立即中止,错峰抖动也是同一套 —— 补跑没有任何放宽,
          不允许为了补签破风控;
        - 单轮上限 _QODER_RETRY_MAX_PER_ROUND:异常数据(号池被灌进几千个 qoder
          号)也不会把上游一轮打爆,超出的顺延到下一个补跑时刻;
        - 防重入:上一轮还在跑(200 号 × 错峰可能跨过下一个补跑时刻)就整轮跳过,
          两轮叠打等于把同一批待补号打两遍。

        分散模式下补跑语义由 _spaced_tick 天然接管(失败号隔 2~4 小时再补、每日
        最多 3 次,绝不对已成功号重打),这里只踢一次 tick。
        """
        if self._spaced_active:
            await self._spaced_tick()
            return
        if self._qoder_retry_running:
            logger.warning(
                "[checkin_scheduler] 上一轮 Qoder补跑 仍在跑,本次跳过(不叠打上游)"
            )
            return
        self._qoder_retry_running = True
        try:
            await self._run_qoder_retry_round()
        finally:
            self._qoder_retry_running = False

    async def _run_qoder_retry_round(self) -> None:
        """补跑轮的实际执行体(筛今日无结果的号 → 走上限 → 交给 _run_batch)。"""
        loaded = await self._load_accounts_and_cooldowns("Qoder补跑")
        if loaded is None:
            return
        accounts, cooldowns = loaded
        _, qoder_side = partition_platforms(accounts)
        qoder_side = [a for a in qoder_side if not is_zcode_account(a)]
        if not qoder_side:
            logger.info("[checkin_scheduler] 补跑轮无待补账号(无 Qoder 账号)")
            return
        today = _cn_day(datetime.now(UTC))
        if self._qoder_round_day != today:
            self._qoder_round_day = today
            self._qoder_rounds_today = _load_qoder_rounds(today)
        if self._qoder_rounds_today >= _QODER_RETRY_MAX_ROUNDS_PER_DAY:
            logger.info(
                "[checkin_scheduler] Qoder补跑今日已跑 %d 轮(上限 %d),本轮整轮跳过"
                "(平台当日无新活动时反复重打只会放大风控暴露)",
                self._qoder_rounds_today,
                _QODER_RETRY_MAX_ROUNDS_PER_DAY,
            )
            return
        self._qoder_rounds_today += 1
        _save_qoder_rounds(today, self._qoder_rounds_today)
        try:
            records = await checkin_store.list_records_since(_cn_day_start(today))
        except Exception as e:
            # 判不出"今天有没有结果"就绝不动手:宁可这天漏签一次,也不能对今日
            # 已领的号盲打一轮(风控红线高于补签收益)。
            logger.warning(
                "[checkin_scheduler] 补跑轮读取今日记录失败(本轮放弃,不盲打): %s", e
            )
            return
        settled = {r["account_id"] for r in records if _settled_today(r, today)}
        pending = [acc for acc in qoder_side if acc["id"] not in settled]
        pending_count = len(pending)
        if not pending:
            logger.info(
                "[checkin_scheduler] 补跑轮无待补账号(Qoder %d 个号今日均已有结果)",
                len(qoder_side),
            )
            return
        if pending_count > _QODER_RETRY_MAX_PER_ROUND:
            logger.warning(
                "[checkin_scheduler] Qoder补跑待补 %d 个号超单轮上限 %d,本轮只跑前 %d 个"
                "(其余顺延到下一个补跑时刻)",
                pending_count,
                _QODER_RETRY_MAX_PER_ROUND,
                _QODER_RETRY_MAX_PER_ROUND,
            )
            pending = pending[:_QODER_RETRY_MAX_PER_ROUND]
        logger.info(
            "[checkin_scheduler] Qoder补跑轮: Qoder 共 %d 个号,今日已有结果 %d 个,"
            "待补 %d 个,本轮执行 %d 个",
            len(qoder_side),
            len(qoder_side) - pending_count,
            pending_count,
            len(pending),
        )
        await self._run_batch(pending, cooldowns, "Qoder补跑")

    async def _daily_run_zcode(self) -> None:
        """19:05 ZCode 窗口(2026-11-12 立,第七平台):官方每日 19:00(UTC+8)开放的
        波谷额度(3 亿 GLM-5.3-Flash tokens/账号/天,当日清零)。preview 只读预检 ⇒
        非空逐 claim;空清单 = 今日已领/未下发,记 skip_already 不重试放大风控。

        分散模式下只踢一次 tick(计划里 zcode 号从 19:10 起按随机槽位逐个签)。"""
        if self._spaced_active:
            await self._spaced_tick()
            return
        loaded = await self._load_accounts_and_cooldowns("ZCode窗口")
        if loaded is None:
            return
        _, window_side = partition_platforms(loaded[0])
        zcode_only = [a for a in window_side if is_zcode_account(a)]
        await self._run_batch(zcode_only, loaded[1], "ZCode窗口")

    async def _daily_run_zcode_retry(self) -> None:
        """ZCode 补跑轮(默认 20:30 / 22:00,CHECKIN_ZCODE_RETRY_TIMES 可调)。

        与 Qoder 补跑同一纪律(实证同型:下游并非准点下发):只挑今日无确定结果
        (ok=true)的 zcode 号重打;冷却/出站闸门/防重入/单轮上限一字不放宽。

        分散模式下补跑由 _spaced_tick 接管(单号、间隔、次数上限全在 tick 里),
        这里只踢一次 tick。
        """
        if self._spaced_active:
            await self._spaced_tick()
            return
        if self._zcode_retry_running:
            logger.warning(
                "[checkin_scheduler] 上一轮 ZCode补跑 仍在跑,本次跳过(不叠打上游)"
            )
            return
        self._zcode_retry_running = True
        try:
            loaded = await self._load_accounts_and_cooldowns("ZCode补跑")
            if loaded is None:
                return
            accounts, cooldowns = loaded
            _, window_side = partition_platforms(accounts)
            zcode_side = [a for a in window_side if is_zcode_account(a)]
            if not zcode_side:
                logger.info("[checkin_scheduler] ZCode补跑轮无待补账号(无 ZCode 账号)")
                return
            today = _cn_day(datetime.now(UTC))
            try:
                records = await checkin_store.list_records_since(_cn_day_start(today))
            except Exception as e:
                # 判不出"今天有没有结果"就绝不动手(与 Qoder 补跑同一红线)
                logger.warning(
                    "[checkin_scheduler] ZCode补跑轮读取今日记录失败(本轮放弃,不盲打): %s", e
                )
                return
            settled = {r["account_id"] for r in records if _settled_today(r, today)}
            pending = [acc for acc in zcode_side if acc["id"] not in settled]
            if not pending:
                logger.info(
                    "[checkin_scheduler] ZCode补跑轮无待补账号(ZCode %d 个号今日均已有结果)",
                    len(zcode_side),
                )
                return
            if len(pending) > _QODER_RETRY_MAX_PER_ROUND:
                logger.warning(
                    "[checkin_scheduler] ZCode补跑待补 %d 个号超单轮上限 %d,本轮只跑前 %d 个",
                    len(pending),
                    _QODER_RETRY_MAX_PER_ROUND,
                    _QODER_RETRY_MAX_PER_ROUND,
                )
                pending = pending[:_QODER_RETRY_MAX_PER_ROUND]
            logger.info(
                "[checkin_scheduler] ZCode补跑轮: 共 %d 个号,今日已有结果 %d 个,本轮执行 %d 个",
                len(zcode_side),
                len(zcode_side) - len(pending),
                len(pending),
            )
            await self._run_batch(pending, cooldowns, "ZCode补跑")
        finally:
            self._zcode_retry_running = False

    async def _reconcile_after_delay(self, platform: str, label: str, delay: float) -> None:
        """启动后延迟补一轮平台补跑(不阻塞主服务启动,异常只记日志)。"""
        try:
            await asyncio.sleep(delay)
            await self._reconcile_platform_tick(platform, label)
        except asyncio.CancelledError:
            raise
        except Exception as e:  # noqa: BLE001 — 启动补跑永不拖垮主服务
            logger.warning("[checkin_scheduler] %s启动补跑异常: %s", label, e)

    async def _qwenwork_reconcile_after_delay(self, delay: float) -> None:
        """启动后延迟补一轮千问办公补跑(不阻塞主服务启动,异常只记日志)。"""
        await self._reconcile_after_delay("qwenwork", "千问办公补跑", delay)

    async def _raccoon_reconcile_after_delay(self, delay: float) -> None:
        """启动后延迟补一轮小浣熊每日积分补领(不阻塞主服务启动)。"""
        await self._reconcile_after_delay("raccoon", "小浣熊补跑", delay)

    async def _qwenwork_reconcile_tick(self) -> None:
        """千问办公补跑/到账确认轮(2027-01-01 加固,每 30 分钟)。"""
        await self._reconcile_platform_tick("qwenwork", "千问办公补跑")

    async def _raccoon_reconcile_tick(self) -> None:
        """小浣熊每日积分补领/到账确认轮(2027-01-01 加固,每 30 分钟)。"""
        await self._reconcile_platform_tick("raccoon", "小浣熊补跑")

    async def _reconcile_platform_tick(self, platform: str, label: str) -> None:
        """平台补跑/到账确认轮(2027-01-01 加固,每 30 分钟)。

        为什么独立于分散槽位:
        - 千问办公任务中心每天 0 点刷新、最多 3 个任务自动发积分;分散计划可能
          排到 08:30 之后,且尝试上限 3 次用尽就 STATE_GAVE_UP;
        - 小浣熊每日积分在 setting_info 报 claimable、但自动滑块领取因浏览器 CDP
          暂时不可用/验证失败而未完成时,引擎返回 ok=False/action=claim_required,
          不能再被误判为今日已结算。

        本 job 只挑「今天还没有 ok=True 结算记录」的平台号,每次都重新读平台
        真实状态(已达标/已领会返回 skip_already 落 ok=True),所以:
        - 零点刷新后最早一批补跑就能自动处理,不必等白天随机槽位;
        - 部分完成、临时失败、浏览器暂不可用、进程重启、槽位放弃都会在后续
          轮次自动补到 ok=True 为止,不设放弃次数;
        - 已有今日 ok=True 的号完全不再打接口,不放大风控。
        冷却/出站暂停/批互斥/错峰纪律全部沿用 `_run_batch`,不另开口子。
        """
        if checkin_outbound_gate.paused_remaining() > 0:
            return
        if self._batch_running:
            return
        # 零点平台进度可能还没切到新一天:00:00~00:04 不跑,避免把昨日 3/3 的
        # skip_already 记成今天的结算记录(否则当天会被误判已结算)。
        cn_now = datetime.now(_CN_TZ)
        if (cn_now.hour, cn_now.minute) < (0, 5):
            return
        running_attr = f"_{platform}_reconcile_running"
        if getattr(self, running_attr):
            logger.warning(
                "[checkin_scheduler] 上一轮 %s 仍在跑,本次跳过(不叠打上游)", label
            )
            return
        setattr(self, running_attr, True)
        try:
            loaded = await self._load_accounts_and_cooldowns(label)
            if loaded is None:
                return
            accounts, cooldowns = loaded
            platform_accounts = [
                a for a in accounts if a.get("platform") == platform
            ]
            if not platform_accounts:
                return
            today = _cn_day(datetime.now(UTC))
            try:
                records = await checkin_store.list_records_since(_cn_day_start(today))
            except Exception as e:  # noqa: BLE001 - 判不出今日结果就不盲打
                logger.warning(
                    "[checkin_scheduler] %s读取今日记录失败(本轮放弃): %s", label, e
                )
                return
            settled = {r["account_id"] for r in records if _settled_today(r, today)}
            pending = [acc for acc in platform_accounts if acc["id"] not in settled]
            if not pending:
                logger.debug(
                    "[checkin_scheduler] %s: %d 个号今日均已结算,无需补跑",
                    label,
                    len(platform_accounts),
                )
                return
            if len(pending) > _QODER_RETRY_MAX_PER_ROUND:
                logger.warning(
                    "[checkin_scheduler] %s待补 %d 个号超单轮上限 %d,本轮只跑前 %d 个",
                    label,
                    len(pending),
                    _QODER_RETRY_MAX_PER_ROUND,
                    _QODER_RETRY_MAX_PER_ROUND,
                )
                pending = pending[:_QODER_RETRY_MAX_PER_ROUND]
            logger.info(
                "[checkin_scheduler] %s轮: 共 %d 个号,今日已结算 %d 个,本轮补跑 %d 个",
                label,
                len(platform_accounts),
                len(platform_accounts) - len(
                    [a for a in platform_accounts if a["id"] not in settled]
                ),
                len(pending),
            )
            await self._run_batch(pending, cooldowns, label)
        finally:
            setattr(self, running_attr, False)

    async def _daily_credits_snapshot(self) -> None:
        """每日积分快照:遍历 enabled 账号逐个查余额并 upsert 当日快照。

        单账号失败(网络/解析/落库)只告警不中断整轮;收尾一行汇总日志。

        风控第五件套配套(2026-10-16):**跳过活跃冷却中的账号**。401 死号
        (SessionDead=10 年冷却)此前每天仍被查一次余额 = 天天拿死 token 打
        平台鉴权点,是最典型的封号前兆信号;SoftRate/PlanLimit 等即时冷却
        同理。快照缺一天只是趋势数据少一格,死打鉴权点是无谓风险。
        """
        try:
            accounts = await checkin_store.list_enabled_accounts_full()
        except Exception as e:
            logger.warning("[checkin_scheduler] 读取签到账号失败(积分快照本轮放弃): %s", e)
            return
        try:
            cooldowns = await checkin_store.get_active_cooldowns()
        except Exception as e:
            logger.warning("[checkin_scheduler] 读取冷却状态失败(按无冷却处理): %s", e)
            cooldowns = {}
        # 传 date 对象:asyncpg date 参数走客户端编码,str 必抛 DataError
        # (2026-10-17 实测积分快照 job 整轮 0 成功;详见 checkin_store._coerce_day)
        day = datetime.now(_CN_TZ).date()
        ok_count = 0
        fail_count = 0
        skip_count = 0
        na_count = 0
        for acc in accounts:
            cd_end = cooldowns.get(acc["id"])
            if cd_end is not None and cd_end > datetime.now(UTC):
                skip_count += 1
                logger.info(
                    "[checkin_scheduler] 账号冷却中跳过积分查询",
                    account=acc["name"],
                    until=cd_end.isoformat(),
                )
                continue
            # 只读快照同样不许一秒一串(2026-12-08):每个号查余额前先随机错峰,
            # 50 个号铺开 4~12 分钟,机器看到的形态与多个人各自查余额一致。
            await asyncio.sleep(random.uniform(*_credits_jitter()))
            try:
                if acc.get("platform") == "qoder":
                    device_map = dict(acc.get("device_map") or {})
                    # 2026-11-04:与签到主路同源 —— relay 号池是 Qoder 凭证唯一真源。
                    # 快照此前直接用 acc["jwt"](本地副本可能已被其它入口分叉/过期)
                    # ⇒ 08:15 必 401。先取号池权威票覆盖;取不到则记「未判定」,
                    # 不拿未确认权威的本地票去判(既不无谓打鉴权点,也不把没判过
                    # 的 401 写成真实失败)。
                    qoder_cred = await checkin_store.load_qoder_cred(
                        str(device_map.get("uid") or acc.get("uid") or ""),
                        pool_account_id=device_map.get("pool_account_id"),
                        owner_user_id=acc.get("owner_user_id"),
                    )
                    if not qoder_cred or not qoder_cred.get("token"):
                        na_count += 1
                        logger.warning(
                            "[checkin_scheduler] 账号 %s 号池无权威票,积分快照未判定(不计失败)",
                            acc.get("name"),
                        )
                        continue
                    if qoder_cred.get("refresh_token"):
                        device_map["refresh_token"] = qoder_cred["refresh_token"]
                    if qoder_cred.get("expires_at"):
                        device_map["expires_at"] = qoder_cred["expires_at"]
                    _cosy = qoder_cred.get("cosy") or {}
                    if _cosy:
                        _merged = dict(device_map.get("cosy") or {})
                        _merged.update({k: v for k, v in _cosy.items() if v})
                        device_map["cosy"] = _merged
                    result = await checkin_qoder.qoder_query_credits(
                        qoder_cred["token"], device_map
                    )
                    # 401→refresh 会写回 device_map(新 token),落库持久化
                    try:
                        await checkin_store.save_device_map(acc["id"], device_map)
                    except Exception as e:
                        logger.warning("[checkin_scheduler] device_map 写回失败(忽略): %s", e)
                elif acc.get("platform") == "workbuddy":
                    wb_dm = dict(acc.get("device_map") or {})
                    result = await checkin_workbuddy.workbuddy_query_credits(acc["jwt"], wb_dm)
                elif acc.get("platform") == "minimax":
                    mm_dm = dict(acc.get("device_map") or {})
                    result = await checkin_minimax.minimax_query_credits(acc["jwt"], mm_dm)
                    # MiniMax 无公开余额端点(见 checkin_minimax.minimax_query_credits):
                    # err=None 且 remaining=None 属「平台无该指标」⇒ 记未判定:
                    # 不落快照(不伪装成成功),也不计失败(不是 401/网络故障)。
                    # err 有值(401/403/Challenge/网络)仍走下方失败分支。
                    if result.get("error") is None and not isinstance(
                        result.get("remaining"), int
                    ):
                        na_count += 1
                        logger.info(
                            "[checkin_scheduler] 账号 %s 平台无余额指标,快照未判定(不计失败)",
                            acc.get("name"),
                        )
                        continue
                elif acc.get("platform") == "doubao":
                    # 豆包余额 = detail.progress.total_amount(2026-11-11 实锤可读)。
                    db_dm = dict(acc.get("device_map") or {})
                    result = await checkin_doubao.doubao_query_credits(acc["jwt"], db_dm)
                elif acc.get("platform") == "zcode":
                    # ZCode 额度 = billing/balance 各计划 grant_units 合计(2026-11-12
                    # 随领取引擎接入;注意这是**波谷额度计数**,非积分数)
                    zc_dm = dict(acc.get("device_map") or {})
                    result = await checkin_zcode.zcode_query_credits(acc["jwt"], zc_dm)
                elif acc.get("platform") == "raccoon":
                    # 小浣熊余额 = balance.available_points(真弹 200,见 docs §3.2)
                    db_dm = dict(acc.get("device_map") or {})
                    result = await checkin_raccoon.raccoon_query_credits(acc["jwt"], db_dm)
                elif acc.get("platform") == "loomy":
                    # Loomy 余额 = points/records 的 availableBalance(永久 + 每日)
                    loomy_dm = dict(acc.get("device_map") or {})
                    result = await checkin_loomy.loomy_query_credits(acc["jwt"], loomy_dm)
                elif acc.get("platform") == "qwenwork":
                    # 千问办公余额 = account-context 的 quota.remaining(积分,向下取整)
                    qw_dm = dict(acc.get("device_map") or {})
                    result = await checkin_qwenwork.qwenwork_query_credits(acc["jwt"], qw_dm)
                elif acc.get("platform") == "codearts":
                    # 华为云码道余额 = 官方 statistics/plugin 的 package_credit_remain
                    # (永久 AK/SK 签名,jwt 为空属正常形态;此前误走 Trae 余额接口
                    # 导致每日快照必报「jwt 为空」)
                    ca_dm = dict(acc.get("device_map") or {})
                    result = await checkin_codearts.codearts_query_credits(acc["jwt"], ca_dm)
                else:
                    result = await checkin_credits.query_remaining_credits(acc["jwt"])
                if result.get("error") is not None or not isinstance(
                    result.get("remaining"), int
                ):
                    fail_count += 1
                    logger.warning(
                        "[checkin_scheduler] 账号 %s 积分查询失败: %s",
                        acc.get("name"),
                        result.get("error"),
                    )
                    continue
                gained = await checkin_store.sum_credits_delta_for_day(
                    acc["id"], acc["owner_user_id"], day
                )
                await checkin_store.upsert_credits_daily(
                    acc["id"], acc["owner_user_id"], day, result["remaining"], gained
                )
                ok_count += 1
            except OutboundPaused as e:
                # 平台限流全局暂停中:查询也会被闸门拒绝,整批中止(不空转刷警告)
                logger.warning(
                    "[checkin_scheduler] 出站限流暂停中(剩 %.0fs),积分快照整批中止: 已完成 %d,失败 %d",
                    e.remaining,
                    ok_count,
                    fail_count,
                )
                break
            except Exception as e:
                fail_count += 1
                logger.warning(
                    "[checkin_scheduler] 账号 %s 积分快照异常(继续下一个): %s", acc.get("name"), e
                )
        logger.info(
            "[checkin_scheduler] 本轮积分快照完成: 共 %d 个账号,成功 %d,失败 %d,"
            "冷却跳过 %d,无指标/未判定 %d",
            len(accounts),
            ok_count,
            fail_count,
            skip_count,
            na_count,
        )

    # ===== 单账号执行 =====

    async def _overlay_pool_cred(self, account: dict[str, Any]) -> bool:
        """池优先换票(trae/workbuddy/qwenwork,2026-12-08):本地票旧、池票新时用池票。

        号池是凭证权威(各端刷新都回流这里),checkin 侧却可能停在几天前:
        实测 trae 18729898554 本地 JWT 12-02 过期、池票 12-21 才过期;workbuddy
        ok502319984 本地 401、池票 2027-09 有效。所谓「号死了」很多时候只是两边
        票不同步。只换「池票明确新于本地票」的情形:本地票有效且不比池票旧时
        一律保持本地 —— 宁可少换,不拿不明票覆盖可用票。
        qwenwork(2027-01-01 加):token 校验 401 会落 10 年 SessionDead 冷却,但
        本机客户端/池换出的新票到来后必须能自动解冷却,否则一次 401 就永久停签。
        """
        platform = str(account.get("platform") or "")
        if platform not in ("trae", "workbuddy", "qwenwork", "doubao"):
            return False
        dm = dict(account.get("device_map") or {})
        if platform == "workbuddy" and str(dm.get("login_type") or "").lower() == "web":
            return False  # 网页 Cookie 模式 jwt 字段存 Cookie,不能拿 Bearer 覆盖
        uid = str(dm.get("uid") or dm.get("pool_uid") or "")
        if not uid:
            return False
        try:
            pool = await checkin_store.load_pool_token(
                platform, uid, pool_account_id=dm.get("pool_account_id")
            )
        except Exception as e:  # noqa: BLE001 - 池读取失败回退本地票
            logger.warning("[checkin_scheduler] 号池换票读取失败(用本地票): %s", e)
            return False
        if platform == "doubao":
            return self._overlay_doubao_pool_cred(account, dm, pool)
        if not pool or not pool.get("token"):
            return False
        pool_exp = pool.get("expires_at")
        local_exp = _epoch_of(dm.get("expires_at"))
        if platform == "trae":
            try:
                exp_dt, _remaining = get_jwt_exp(str(account.get("jwt") or ""))
                if exp_dt is not None:
                    local_exp = exp_dt.timestamp()
            except Exception:  # noqa: BLE001 - 本地票解不开就按 dm.expires_at
                pass
        elif platform == "workbuddy":
            # WorkBuddy 的 Bearer 是 JWT:device_map 常缺 expires_at;只按 dm 会把
            # local_exp=None 当成「一定更旧」,拿较旧池票覆盖仍有效的本地新票。
            try:
                exp_dt, _remaining = get_jwt_exp(str(account.get("jwt") or ""))
                if exp_dt is not None:
                    jwt_exp = exp_dt.timestamp()
                    local_exp = jwt_exp if local_exp is None else min(local_exp, jwt_exp)
            except Exception:  # noqa: BLE001 - 解不开就按 dm.expires_at
                pass
        now = datetime.now(UTC).timestamp()
        clearly_fresher = pool_exp is not None and (
            local_exp is None
            or pool_exp > local_exp + 3600
            or (local_exp < now and pool_exp > now)
        )
        if not clearly_fresher:
            return False
        account["jwt"] = pool["token"]
        if pool_exp is not None:
            dm["expires_at"] = datetime.fromtimestamp(pool_exp, UTC).isoformat()
        if pool.get("refresh_token"):
            dm["refresh_token"] = pool["refresh_token"]
        account["device_map"] = dm
        logger.info(
            "[checkin_scheduler] 号池换票: %s(%s/%s) 本地票 %s → 池票 %s",
            account.get("name"),
            platform,
            account.get("id"),
            local_exp,
            pool_exp,
        )
        return True

    def _overlay_doubao_pool_cred(
        self, account: dict[str, Any], dm: dict[str, Any], pool: dict[str, Any] | None
    ) -> bool:
        """豆包号池 Cookie 包优先(2027-01-01):本地签到票可能停在旧会话。

        号池 doubao 行的 cookiesEnc 是浏览器完整 Cookie 包;签到引擎只认 Cookie 头。
        本地票是旧 sessionid、池里本地客户端续登后换了新 sessionid 时,必须把完整
        Cookie 头覆盖到签到票,否则会一直拿旧会话报 710012001。
        同一会话只升级成更完整的 Cookie 包;不同会话只认带未过期 sid_guard 或明确
        未过期(池到期时间)的新票,避免拿陈旧 Cookie 覆盖本地可用票。
        """
        if not pool:
            return False
        from app.services import checkin_doubao

        pool_header = checkin_doubao.cookie_header_from_bundle(pool.get("cookies")).strip()
        if not pool_header and pool.get("token"):
            pool_header = checkin_doubao.normalize_cookie_header(str(pool["token"])).strip()
        if not pool_header:
            return False
        local_header = checkin_doubao.normalize_cookie_header(
            str(account.get("jwt") or "")
        ).strip()
        if pool_header == local_header:
            return False
        now = datetime.now(UTC).timestamp()
        pool_sid = checkin_doubao.cookie_session_id(pool_header)
        local_sid = checkin_doubao.cookie_session_id(local_header)
        pool_exp = pool.get("expires_at")
        local_exp = _epoch_of(dm.get("expires_at"))
        sid_exp = checkin_doubao.cookie_sid_guard_expiry(pool_header)
        if sid_exp is not None and (pool_exp is None or sid_exp > pool_exp):
            pool_exp = sid_exp
        use_pool = False
        if not local_header:
            use_pool = True
        elif local_sid and pool_sid and local_sid == pool_sid:
            # 同一会话:只在池 Cookie 包更完整时升级(补齐 sessionid_ss/ttwid 等)
            use_pool = len(pool_header) > len(local_header)
        elif sid_exp is not None and sid_exp > now:
            use_pool = True
        elif pool_exp is not None and pool_exp > now and (
            local_exp is None or local_exp < now or pool_exp > local_exp + 3600
        ):
            use_pool = True
        if not use_pool:
            return False
        account["jwt"] = pool_header
        if pool_exp is not None:
            dm["expires_at"] = datetime.fromtimestamp(pool_exp, UTC).isoformat()
        account["device_map"] = dm
        logger.info(
            "[checkin_scheduler] 号池换票: %s(doubao/%s) 本地 Cookie %s 字符 → 池 Cookie 包 %s 字符(同会话=%s)",
            account.get("name"),
            account.get("id"),
            len(local_header),
            len(pool_header),
            bool(local_sid and pool_sid and local_sid == pool_sid),
        )
        return True

    async def checkin_one(self, account: dict[str, Any]) -> dict[str, Any]:
        """对单个账号执行签到(按 platform 分发引擎),并把引擎可能补齐的
        device_map 写回存储(Qoder 的自刷新新 token 也经此通路落库)。

        O64(2026-10-23):device_map 的凭证变化(refresh_token/expires_at) additionally
        回写号池(checkin_pool_writeback) —— 号池 = 凭证权威,签到刷新必须回流,
        否则号池拿旧 refresh_token 打官方白白消耗轮换次数。失败落待重试不阻塞。
        """
        await self._overlay_pool_cred(account)
        device_map = dict(account.get("device_map") or {})
        # O64:凭证指纹快照(签到前)—— 引擎自刷新改写 refresh_token/expires_at
        # 时据此判定是否需要回写号池(CAS 双写不漂移的另一半)
        cred_before = checkin_pool_writeback.cred_fingerprint(device_map)
        platform = account.get("platform")
        # 豆包网页写腿成功后上游不是幂等：第二次 DailyCheckIn 恒 710010702。
        # 启动补偿/手动重跑前先看今日已成功记录，避免把已签号写回失败。
        if platform == "doubao":
            try:
                if await checkin_store.has_success_today(account["id"]):
                    return {
                        "name": account.get("name"),
                        "ok": True,
                        "status": "already",
                        "action": "skip_already",
                        "code": 0,
                        "message": "今日已签到(已有成功记录，跳过重复写)",
                    }
            except Exception as e:  # noqa: BLE001 - 判重失败不阻塞签到
                logger.warning("[checkin_scheduler] 豆包今日成功判重失败(继续): %s", e)
            # 豆包 24 小时滚动口径（2026-12-08 实测 91/113）：23:39/23:54
            # 成功的号，次日 00:05 的 detail 仍是未签，但写口恒 710010702；
            # 满 24 小时才重新可签。零点硬跑只会把成功号连续打成风控失败。
            try:
                last_ok = await checkin_store.last_success_at(account["id"])
                if last_ok is not None and datetime.now(UTC) - last_ok < timedelta(hours=24):
                    return {
                        "name": account.get("name"),
                        "ok": True,
                        "status": "already",
                        "action": "skip_already",
                        "code": 0,
                        "message": "距上次成功不足 24 小时，按豆包上游 24 小时口径跳过，不重复撞写口",
                    }
            except Exception as e:  # noqa: BLE001 - 判重失败不阻塞签到
                logger.warning("[checkin_scheduler] 豆包上次成功时间读取失败(继续): %s", e)
        # Loomy 同一天已有成功记录就直接跳过,避免手动重跑/补偿腿重复提交签到
        # 把 credits_delta 重复累计(极验求解也只在该号确实未到账时才触发)。
        if platform == "loomy":
            try:
                if await checkin_store.has_success_today(account["id"]):
                    return {
                        "name": account.get("name"),
                        "ok": True,
                        "status": "already",
                        "action": "skip_already",
                        "code": 0,
                        "message": "今日 Loomy 每日积分已登记到账，跳过重复登记",
                    }
            except Exception as e:  # noqa: BLE001 - 判重失败不阻塞签到
                logger.warning("[checkin_scheduler] Loomy 今日成功判重失败(继续): %s", e)
        # ── Qoder 凭证统一(2026-10-23):relay 池为唯一真源 ──
        # 签到前从 relay 拉最新票覆盖本地(避免用 checkin 侧过期/分叉票);
        # 刷新后统一回写 relay(唯一写点),checkin 侧不再独立轮换 refresh_token。
        qoder_cred: dict[str, Any] | None = None
        if platform == "qoder":
            _uid = str(device_map.get("uid") or account.get("uid") or "")
            qoder_cred = await checkin_store.load_qoder_cred(
                _uid,
                pool_account_id=device_map.get("pool_account_id"),
                owner_user_id=account.get("owner_user_id"),
            )
            if qoder_cred:
                account = {**account, "jwt": qoder_cred["token"]}
                if qoder_cred.get("refresh_token"):
                    device_map["refresh_token"] = qoder_cred["refresh_token"]
                if qoder_cred.get("expires_at"):
                    device_map["expires_at"] = qoder_cred["expires_at"]
                _cosy = qoder_cred.get("cosy") or {}
                if _cosy:
                    _merged = dict(device_map.get("cosy") or {})
                    _merged.update({k: v for k, v in _cosy.items() if v})
                    device_map["cosy"] = _merged
        # 多账号风控三件套之二:device_map.proxy 绑定独立出口 IP,
        # 有代理的账号全程走自己的 client(用完即关),无代理本机直连零变化。
        # 免费代理池自动分配(默认关;CHECKIN_FREE_PROXY_POOL=1 开):多账号自动绑独立出口
        if os.environ.get("CHECKIN_FREE_PROXY_POOL") == "1":
            try:
                await checkin_proxy_pool.ensure_proxy(device_map)
            except Exception as e:
                logger.warning("[checkin_scheduler] 免费代理分配失败(直连兜底): %s", e)
        client, owned = client_for(device_map)
        try:
            if platform == "qoder":
                result = await checkin_qoder.qoder_checkin_account(
                    account["name"], account["jwt"], device_map, client=client
                )
            elif platform == "workbuddy":
                # WorkBuddy 每日 00:00(UTC+8)后随时可领,随零点/主窗口跑
                result = await checkin_workbuddy.workbuddy_checkin_account(
                    account["name"], account["jwt"], device_map, client=client
                )
            elif platform == "minimax":
                # MiniMax 每日随时可领(幂等),随零点/主窗口跑
                result = await checkin_minimax.minimax_checkin_account(
                    account["name"], account["jwt"], device_map, client=client
                )
            elif platform == "doubao":
                # 豆包每日 200 额度(幂等预检 detail → claim),随零点/主窗口跑;
                # 频控/风控期 710010702 → BusinessError 冷却 3600s,不熔断
                result = await checkin_doubao.doubao_checkin_account(
                    account["name"], account["jwt"], device_map, client=client
                )
            elif platform == "zcode":
                # ZCode 波谷额度:preview 只读预检 → 非空逐 claim,固定 19:05 窗口
                # + 20:30/22:00 补跑(下发延迟与 qoder 同型);鉴权层失败才冷却
                result = await checkin_zcode.zcode_claim_account(
                    account["name"], account["jwt"], device_map, client=client
                )
            elif platform == "raccoon":
                # 小浣熊每日 300:POST /api/web/desktop/v1/login/points/grant 真领取
                # (幂等:今日已发 ⇒ granted=false ⇒ already;首发 ⇒ checked + delta)
                # 移动端一次性奖励不在轮询里领,由 claim_new_user/env 单独控制
                result = await checkin_raccoon.raccoon_checkin_account(
                    account["name"], account["jwt"], device_map, client=client
                )
            elif platform == "loomy":
                # Loomy 2.0 每日 2000:summary 看 available 才 POST daily-check-in;
                # 遇极验安全验证由引擎自动完成 verify 并带验证头重试,claimed 才结算
                result = await checkin_loomy.loomy_checkin_account(
                    account["name"], account["jwt"], device_map, client=client
                )
            elif platform == "qwenwork":
                # 千问办公任务中心:每日最多 3 个任务,引擎自行读规则进度做幂等,
                # 未达标时真实调用模型完成任务并自动发积分(无需 claim)
                result = await checkin_qwenwork.qwenwork_checkin_account(
                    account["name"], account["jwt"], device_map, client=client
                )
            elif platform == "codearts":
                # 华为云码道每日签到:GET /v1/ops/delivery?channel=IDE 筛每日签到活动,
                # 逐个 POST /v1/ops/claim(SDK-HMAC-SHA256 签名,永久 AK/SK 空 token),
                # 只有响应 data.status=CLAIMED 才记到账
                result = await checkin_codearts.codearts_checkin_account(
                    account["name"], account["jwt"], device_map, client=client
                )
            else:
                result = await checkin_account(
                    account["name"], account["jwt"], device_map, client=client
                )
        finally:
            if owned:
                await client.aclose()
        # 刷新回写 relay(唯一写点):引擎若轮换了票,把结果里的当前 token 同步回 relay。
        # 同 uid 双行纪律:凭据只回写它真正所属的那一行 —— 收窄锚点(pool_account_id
        # 主键优先,否则 owner 归属)由本会话手里的 device_map/account 直接交出;
        # 交不出 ⇒ store 层判「未判定」拒写并点名,这里把结果如实打进日志(上层可观测)。
        if platform == "qoder" and qoder_cred is not None:
            _new_token = result.get("access_token")
            _new_rt = device_map.get("refresh_token")
            if _new_token and (
                _new_token != qoder_cred.get("token")
                or _new_rt != qoder_cred.get("refresh_token")
            ):
                try:
                    writeback = await checkin_store.save_qoder_cred(
                        _uid,
                        str(_new_token),
                        str(_new_rt) if _new_rt else None,
                        int(device_map["expires_at"])
                        if isinstance(device_map.get("expires_at"), (int, float))
                        else None,
                        pool_account_id=device_map.get("pool_account_id"),
                        owner_user_id=account.get("owner_user_id"),
                    )
                    if writeback.get("status") != "applied":
                        logger.warning(
                            "[checkin_scheduler] 账号 %s qoder 凭证回写 relay 未生效: "
                            "status=%s path=%s reason=%s",
                            account.get("name"),
                            writeback.get("status"),
                            writeback.get("path"),
                            writeback.get("reason"),
                        )
                except Exception as e:
                    logger.warning("[checkin_scheduler] qoder 凭证回写 relay 失败(忽略): %s", e)
        try:
            await checkin_store.save_device_map(account["id"], device_map)
        except Exception as e:
            logger.warning("[checkin_scheduler] device_map 写回失败(忽略): %s", e)
        # O64:凭证回写号池(签到刷新 → 号池 CAS 回流;失败落 device_map.pool_pending_cred
        # 下次重试,故 dirty 时需再持久化一次)。maybe_writeback 自身不抛,外层 try 双保险。
        try:
            dirty = await checkin_pool_writeback.maybe_writeback(
                device_map,
                cred_before,
                # 票主体 = account 上的 owner(run_checkin_now 由入参补齐;批量调度
                # 的 list_enabled_accounts 不 SELECT 该列 ⇒ None ⇒ 只发旧头)。
                owner_user_id=account.get("owner_user_id"),
            )
            if dirty:
                try:
                    await checkin_store.save_device_map(account["id"], device_map)
                except Exception as e:
                    logger.warning(
                        "[checkin_scheduler] 号池回写待推标记持久化失败(忽略): %s", e
                    )
        except Exception as e:
            logger.warning("[checkin_scheduler] 号池凭证回写异常(忽略): %s", e)
        return result

    async def record_result(self, account_id: int, result: dict[str, Any]) -> dict[str, Any]:
        """引擎结果 → checkin_records + 冷却累积语义(见模块 docstring)。

        冷却缺口修复(2026-10-16):引擎 classify_error 给出的非计数类分类
        (SessionDead=-1 永久 / SoftRate=60s / PlanLimit=12h / NotFound /
        BusinessError)此前只进 records 的 classified_error,cooldown_until 恒为
        None ⇒ 401 死号每天仍被调度重打、429 后账号照样秒重试。此档按引擎
        cooldown_seconds **立即落冷却**(0/None 不冷却),与 Server/Client 的
        三连击档并行不冲突。SoftRate 另触发出站全局暂停(被限流就立刻停手)。
        """
        classified = result.get("classified_error")
        cooldown_until: datetime | None = None
        if classified:
            etype = classified.get("type")
            secs = classified.get("cooldown_seconds")
            if etype == "Server":
                count = await checkin_store.bump_error_count(account_id, "server_errors")
                if count >= _ERROR_COOLDOWN_THRESHOLD:
                    cooldown_until = _cooldown_end(secs)
                    await checkin_store.reset_error_count(account_id, "server_errors")
                    logger.warning(
                        "[checkin_scheduler] Server 错误连击 %d,触发冷却至 %s",
                        count,
                        cooldown_until.isoformat() if cooldown_until else "-",
                    )
            elif etype == "Client":
                count = await checkin_store.bump_error_count(account_id, "client_errors")
                if count >= _ERROR_COOLDOWN_THRESHOLD:
                    cooldown_until = _cooldown_end(secs)
                    await checkin_store.reset_error_count(account_id, "client_errors")
                    logger.warning(
                        "[checkin_scheduler] Client 错误连击 %d,触发冷却至 %s",
                        count,
                        cooldown_until.isoformat() if cooldown_until else "-",
                    )
            else:
                # 非计数类分类:立即按引擎给的时长冷却(-1 永久 → 10 年,0 不冷却)
                cooldown_until = _cooldown_end(secs if isinstance(secs, int) else 0)
                if cooldown_until is not None:
                    logger.warning(
                        "[checkin_scheduler] %s 触发即时冷却至 %s",
                        str(etype),
                        cooldown_until.isoformat(),
                    )
            if etype in ("SoftRate", "Challenge"):
                # 平台已回 429 / 挑战页拦截:全局暂停出站,整批/后续手动立即停手
                # (Challenge 分支 = 第五件套,2026-10-16:403 经 classify 落 Challenge
                #  的账号在此触持续暂停,与解析点 note_challenge 双保险不冲突——
                #  pause() 取更晚截止,叠加只会更晚,不会更早)
                checkin_outbound_gate.pause(reason=f"account {account_id} {etype}")
        code = result.get("code")
        record = await checkin_store.insert_record(
            account_id,
            ok=result.get("ok"),
            action=result.get("action"),
            http_status=result.get("http_status"),
            code=str(code) if code is not None else None,
            message=result.get("message"),
            classified_error=json.dumps(classified, ensure_ascii=False) if classified else None,
            cooldown_until=cooldown_until,
            credits=result.get("credits") if isinstance(result.get("credits"), int) else None,
            credits_delta=result.get("credits_delta")
            if isinstance(result.get("credits_delta"), int)
            else None,
        )
        if result.get("ok"):
            await checkin_store.reset_all_error_counts(account_id)
        return record

    # ===== 手动触发 =====

    async def run_checkin_now(self, account_id: int, owner_user_id: str) -> dict[str, Any]:
        """手动签到:尊重冷却与全局限流(2026-10-16 风控加固,原「无视冷却」废止)。

        - 出站全局暂停中(平台回过 429)→ RateLimitedError,路由映射 429 快速失败;
        - 账号仍在冷却期 → CooldownActiveError,路由映射 429(手动不给绕过冷却的
          后门:401 死号/429 限流账号被手动连点只会把风险放大到同 IP 全部账号);
        - 读冷却失败(库抖动/查询异常)→ RateLimitedError 失败闭合,拒绝本次签到。
          读不到冷却就不能证明「当前无冷却」,按空表放行会在数据库抖动时绕过限流;
        - 结果照写 records(冷却计数语义照常累积)。
        """
        remaining = checkin_outbound_gate.paused_remaining()
        if remaining > 0:
            raise RateLimitedError(
                f"签到接口限流冷却中({remaining:.0f}s),请稍后再试", remaining=remaining
            )
        account = await checkin_store.get_decrypted_jwt(account_id, owner_user_id)
        if account is None:
            raise LookupError(f"账号不存在: {account_id}")
        # 号池凭证回写要内部票主体:owner 是本方法入参(承载层显式传入的真实值),
        # 原样带进 account 往下传 —— checkin_store.get_decrypted_jwt 的 SELECT 不含
        # 该列,故在调用点补齐,不在回写层编造/兜底身份。
        account = {**account, "owner_user_id": owner_user_id}
        try:
            cooldowns = await checkin_store.get_active_cooldowns()
        except Exception as e:
            # 失败闭合:空表会被下游当成「无冷却」继续打平台。库抖动时拒绝本轮。
            logger.warning(
                "[checkin_scheduler] 手动签到读冷却状态失败(失败闭合,拒绝本次签到): %s",
                e,
            )
            raise RateLimitedError("读取冷却状态失败,本次签到已拒绝,请稍后重试") from e
        cd_end = cooldowns.get(account_id)
        if cd_end is not None and cd_end > datetime.now(UTC):
            raise CooldownActiveError(str(account.get("name") or account_id), cd_end)
        try:
            result = await self.checkin_one(account)
        except OutboundPaused as e:
            raise RateLimitedError(
                f"签到接口限流冷却中({e.remaining:.0f}s),请稍后再试", remaining=e.remaining
            ) from e
        return await self.record_result(account_id, result)


checkin_scheduler = CheckinScheduler()
# ⁠[IHUI-AI-PROVENANCE-TAIL]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

