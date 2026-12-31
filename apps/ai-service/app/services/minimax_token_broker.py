# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""MiniMax 令牌经纪人 —— 全系统**唯一**的 MiniMax 轮换者(2026-12-08 立)。

立因:mcode 的 refresh_token 一次性轮换,而此前有三四个独立轮换者(号池巡检、
签到侧自轮换、两个手工脚本),谁先换谁把旧票废掉,重放一次就是 invalid_grant、
整条 grant 被上游吊销 —— 本轮 MiniMax 掉号就是这么发生的。

本模块把「换票」收成单写者,并把顺序改成「先落盘、后写库」:

  1. 只在 access token 剩余寿命低于 `CHECKIN_MINIMAX_AHEAD_HOURS`(默认 7.5min)时才换,
     即较短的票(实测约 10min)用到剩 7.5min 就换,调度器每 1 分钟一轮 ⇒ 实际约
     每 3 分钟换一次;refresh_token 可刷新窗口很短(实测约 6 分钟即 invalid_grant),
     提前换才能留出重试窗口;一旦拖到过期,refresh_token 会被上游判失效,必须重新授权。
  2. 换票前 `token_journal.begin()` 落 intent(fsync),换票后用 `commit_result()`
     把**完整响应**落盘,再写库,最后销账。
  3. 写库失败 ⇒ 结果留在盘上,下一轮 `apply_pending()` 补写,新票不丢。
  4. 结果未知(intent 有、result 无)⇒ 最多重试一次;第二次仍未知就停手,
     交给「重新授权」路径,绝不再重放旧票。

调用点:checkin_scheduler 每 1 分钟一轮;不得在别处再写一个轮换者。
"""

from __future__ import annotations

import json
import os
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx

from app.core.db_pool import get_shared_pool as _get_shared_pool
from app.core.logging import get_logger
from app.services import checkin_store, token_journal

logger = get_logger(__name__)

TOKEN_URL = "https://account.minimax.cn/oauth2/token"
DEFAULT_CLIENT_ID = "mcode-public"
_ISO_SUFFIX = "+00:00"


def _ahead_hours() -> float:
    """提前换票阈值(小时)。

    MiniMax 实际签发的 access token 寿命远短于客户端默认展示的 12h(实测约
    10 分钟),且 refresh_token 可刷新窗口也很短(实测签发后约 6 分钟即
    invalid_grant);默认提前 7.5 分钟换票,调度器每 1 分钟一轮 ⇒ 实际约每
    3 分钟换一次,留出充足重试窗口,绝不等到剩 5 分钟边界才换。
    """
    raw = os.environ.get("CHECKIN_MINIMAX_AHEAD_HOURS", "0.125")
    try:
        return max(1 / 60, float(raw))
    except ValueError:
        return 0.125


def _expires_in_seconds(raw: Any) -> int | None:
    """把上游 expires_in 归一成整数秒(兼容 JSON 字符串;非正数视为无效)。"""
    if isinstance(raw, bool) or raw is None:
        return None
    try:
        value = int(raw)
    except (TypeError, ValueError):
        return None
    return value if value > 0 else None


def _effective_ttl_seconds(expires_in: Any) -> int | None:
    """实际可用的 access/refresh 寿命(秒)。

    上游响应写 expires_in=43200(12h),但 mcode OAuth 票实测约 10 分钟就失效
    (401 invalid access token);若按 12h 落库,续期条件永远不触发,整条 grant
    会静默死掉。落库到期时间必须取 min(上游声明值, 有效寿命上限)。
    """
    declared = _expires_in_seconds(expires_in)
    if declared is None:
        return None
    raw_cap = os.environ.get("CHECKIN_MINIMAX_EFFECTIVE_TTL_MINUTES", "10")
    try:
        cap_minutes = float(raw_cap)
    except ValueError:
        cap_minutes = 10.0
    cap_seconds = max(int(cap_minutes * 60), 60)
    return min(declared, cap_seconds)


def _expires_at(device_map: dict[str, Any]) -> datetime | None:
    raw = device_map.get("expires_at")
    if not isinstance(raw, str) or not raw:
        return None
    try:
        dt = datetime.fromisoformat(raw.replace("Z", _ISO_SUFFIX))
    except ValueError:
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=UTC)


async def _exchange(rt: str, device_map: dict[str, Any]) -> tuple[int, dict[str, Any]]:
    payload = {
        "grant_type": "refresh_token",
        "refresh_token": rt,
        "client_id": str(device_map.get("clientId") or DEFAULT_CLIENT_ID),
    }
    scopes = device_map.get("scopes")
    if isinstance(scopes, list) and scopes:
        payload["scope"] = " ".join(str(s) for s in scopes)
    if isinstance(device_map.get("audience"), str):
        payload["audience"] = device_map["audience"]
    async with httpx.AsyncClient(timeout=25) as client:
        resp = await client.post(
            TOKEN_URL,
            data=payload,
            headers={"Accept": "application/json"},
        )
    try:
        body = resp.json()
    except Exception:
        body = {"raw": (resp.text or "")[:200]}
    return resp.status_code, body if isinstance(body, dict) else {}


def _journal_key(account_id: int) -> str:
    return f"minimax:row:{account_id}"


async def _load_rows() -> list[dict[str, Any]]:
    pool = await _get_shared_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            "select id, name, enabled, device_map from checkin_accounts"
            " where platform='minimax' order by id"
        )
    out: list[dict[str, Any]] = []
    for row in rows:
        dm = row["device_map"] or {}
        if isinstance(dm, str):
            dm = json.loads(dm)
        out.append(
            {
                "id": int(row["id"]),
                "name": str(row["name"]),
                "enabled": bool(row["enabled"]),
                "device_map": dict(dm),
            }
        )
    return out


async def _apply(account_id: int, body: dict[str, Any]) -> bool:
    """把换票结果写进库。返回 True=已入账;False=缺字段不写。

    同事务回写关联的运营号池行(``device_map.pool_account_id``):MiniMax 的
    refresh_token 一次性轮换,经纪人换完票后若只更新签到副本,号池行仍握着旧票,
    8 小时后就会被上游 invalid_grant 打死。号池行与签到副本必须原子同写。
    """
    token = body.get("access_token")
    new_rt = body.get("refresh_token")
    if not isinstance(token, str) or not token:
        return False
    now = datetime.now(UTC)
    exp_s = _expires_in_seconds(body.get("expires_in"))
    server_exp = now + timedelta(seconds=exp_s) if exp_s is not None else None
    ttl_s = _effective_ttl_seconds(exp_s)
    exp = now + timedelta(seconds=ttl_s) if ttl_s is not None else None
    pool = await _get_shared_pool()
    async with pool.acquire() as conn:
        async with conn.transaction():
            row = await conn.fetchrow(
                """
                update checkin_accounts
                   set jwt_enc=$2::bytea,
                       device_map = (device_map || $3::jsonb)
                                    - 'reauth_needed' - 'reauth_rt'
                                    - 'reauth_at' - 'reauth_source',
                       updated_at=now()
                 where id=$1::int
                returning device_map
                """,
                account_id,
                checkin_store._encrypt_jwt(token),
                json.dumps(
                    {
                        **(
                            {"refresh_token": new_rt}
                            if isinstance(new_rt, str) and new_rt
                            else {}
                        ),
                        "expires_at": exp.isoformat().replace("+00:00", "Z") if exp else None,
                        "server_expires_at": server_exp.isoformat().replace("+00:00", "Z")
                        if server_exp
                        else None,
                        "last_server_refresh_at": now.isoformat(),
                        "rotation_wal": True,
                    },
                    ensure_ascii=False,
                ),
            )
            if row is not None:
                dm = row["device_map"] or {}
                if isinstance(dm, str):
                    dm = json.loads(dm)
                pool_id = dm.get("pool_account_id")
                if isinstance(pool_id, str) and pool_id:
                    try:
                        uuid.UUID(pool_id)
                    except ValueError:
                        logger.warning(
                            "[minimax-broker] 忽略非法 pool_account_id account_id=%s",
                            account_id,
                        )
                    else:
                        exp_ms = int(exp.timestamp() * 1000) if exp else None
                        await conn.execute(
                            """
                            update ai_relay_account_pool
                               set token_enc=$2::text,
                                   refresh_token_enc=coalesce($3::text, refresh_token_enc),
                                   token_expires_at=coalesce($4::timestamptz, token_expires_at),
                                   health_status='healthy',
                                   temp_unschedulable=false,
                                   last_error_message='',
                                   last_refresh_at=now(),
                                   cred_version=coalesce(cred_version, 0) + 1,
                                   extra_metadata=(
                                     case
                                       when $5::bigint is not null then jsonb_set(
                                         coalesce(extra_metadata, '{}'::jsonb),
                                         '{expiresAtMs}', to_jsonb($5::bigint), true)
                                       else coalesce(extra_metadata, '{}'::jsonb)
                                     end
                                   ) || '{"minimaxBrokerManaged": true}'::jsonb,
                                   updated_at=now()
                             where id=$1::uuid
                            """,
                            pool_id,
                            checkin_store._relay_encrypt(token),
                            checkin_store._relay_encrypt(new_rt)
                            if isinstance(new_rt, str) and new_rt
                            else None,
                            exp,
                            exp_ms,
                        )
    return True


async def apply_pending() -> int:
    """补写所有「已换出、未入账」的 MiniMax 换票结果。启动与每轮都先跑这条。"""
    applied = 0
    for key in token_journal.pending_results():
        if not key.startswith("minimax:"):
            continue
        res = token_journal.load_result(key)
        body = (res or {}).get("body") or {}
        if not isinstance(body, dict) or not body.get("access_token"):
            token_journal.mark_applied(key)
            continue
        account_id = (res or {}).get("account_id")
        if not isinstance(account_id, int):
            # 老日志没记 account_id(minimax:legacy:N)⇒ 从 key 回读
            try:
                account_id = int(key.rsplit(":", 1)[-1])
            except ValueError:
                token_journal.mark_applied(key)
                continue
        try:
            if await _apply(account_id, body):
                token_journal.mark_applied(key)
                applied += 1
                logger.warning(
                    "[minimax-broker] 换票日志补写成功(上次结果未入账) account_id=%s", account_id
                )
        except Exception as e:  # noqa: BLE001 - 写库失败必须留日志,不能中断整轮
            logger.warning(
                "[minimax-broker] 补写失败,保留日志待下轮 account_id=%s reason=%s",
                account_id,
                str(e)[:160],
            )
    return applied


async def _mark_reauth_needed(account_id: int, rt_fp: str) -> None:
    """上游明确拒收后打标:同一枚死票不再每半小时去撞一次(避免像在刷接口)。

    只要 refresh_token 变过(换了新授权),标记自动失效 —— 比较的是票指纹。
    """
    pool = await _get_shared_pool()
    async with pool.acquire() as conn:
        await conn.execute(
            """
            update checkin_accounts
               set device_map = device_map || $2::jsonb, updated_at=now()
             where id=$1::int
            """,
            account_id,
            json.dumps(
                {
                    "reauth_needed": True,
                    "reauth_rt": rt_fp,
                    "reauth_at": datetime.now(UTC).isoformat(),
                },
                ensure_ascii=False,
            ),
        )


async def rotate_due_tokens() -> dict[str, int]:
    """把「剩余寿命低于阈值」的 MiniMax 票提前换掉。唯一轮换入口。"""
    stats = {"rotated": 0, "skipped": 0, "dead": 0, "unknown": 0, "failed": 0, "reauth": 0}
    await apply_pending()
    ahead = timedelta(hours=_ahead_hours())
    now = datetime.now(UTC)
    for row in await _load_rows():
        dm = row["device_map"]
        rt = dm.get("refresh_token")
        if not isinstance(rt, str) or not rt:
            continue
        if dm.get("reauth_needed") and dm.get("reauth_rt") == token_journal.fingerprint(rt):
            stats["reauth"] += 1
            continue
        exp = _expires_at(dm)
        if exp is not None and exp - now > ahead:
            stats["skipped"] += 1
            continue
        key = _journal_key(row["id"])
        with token_journal.file_lock(key) as got:
            if not got:
                stats["skipped"] += 1
                continue
            if token_journal.load_result(key):
                # 有未消费结果(上一轮写完库前退出)⇒ 补写优先,不换新的
                stats["skipped"] += 1
                continue
            if token_journal.is_unknown(key):
                stats["unknown"] += 1
                logger.warning(
                    "[minimax-broker] 上次换票结果未知且已重试过,停止重放 account_id=%s",
                    row["id"],
                )
                continue
            token_journal.begin(key, provider="minimax", rt_fp=token_journal.fingerprint(rt))
            try:
                status, body = await _exchange(rt, dm)
            except Exception as e:  # noqa: BLE001 - 网络异常=结果未知,intent 留着
                stats["failed"] += 1
                logger.warning(
                    "[minimax-broker] 换票请求异常(结果未知,禁止重放) account_id=%s reason=%s",
                    row["id"],
                    str(e)[:120],
                )
                continue
            if status >= 400 or not isinstance(body.get("access_token"), str):
                # 上游明确拒收 ⇒ 旧票已死,销账、打「需重新授权」标;不摘号
                token_journal.mark_applied(key)
                stats["dead"] += 1
                await _mark_reauth_needed(row["id"], token_journal.fingerprint(rt))
                logger.warning(
                    "[minimax-broker] 换票被上游拒收,该行需重新授权 account_id=%s http=%s error=%s",
                    row["id"],
                    status,
                    str(body.get("error") or "")[:60],
                )
                continue
            # 先落盘(fsync),再写库
            token_journal.commit_result(key, {**body, "account_id": row["id"]})
            try:
                ok = await _apply(row["id"], body)
            except Exception as e:  # noqa: BLE001
                stats["failed"] += 1
                logger.warning(
                    "[minimax-broker] 新票已落盘但写库失败,下轮补写 account_id=%s reason=%s",
                    row["id"],
                    str(e)[:160],
                )
                continue
            if ok:
                token_journal.mark_applied(key)
                stats["rotated"] += 1
                logger.info(
                    "[minimax-broker] 提前换票完成 account_id=%s expires_in=%s rotated_rt=%s",
                    row["id"],
                    body.get("expires_in"),
                    body.get("refresh_token") != rt,
                )
    return stats
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠



