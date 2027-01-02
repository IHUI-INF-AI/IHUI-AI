# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""MiniMax 令牌经纪人 —— 全系统**唯一**的 MiniMax 轮换者(2026-12-08 立)。

立因:mcode 的 refresh_token 一次性轮换,而此前有三四个独立轮换者(号池巡检、
签到侧自轮换、两个手工脚本),谁先换谁把旧票废掉,重放一次就是 invalid_grant、
整条 grant 被上游吊销 —— 本轮 MiniMax 掉号就是这么发生的。

本模块把「换票」收成单写者,并把顺序改成「先落盘、后写库」:

  1. 只在 access token 剩余寿命低于 `CHECKIN_MINIMAX_AHEAD_HOURS`(默认 0.5h)时才换。
     上游响应 `expires_in=43200`(12 小时),默认按上游声明值落库(`CHECKIN_MINIMAX_EFFECTIVE_TTL_MINUTES`
     缺省 720,即 12h),大约每 11.5 小时才换一次。
     2027-01-01 纠正:此前把有效寿命硬截成 10 分钟 ⇒ 每约 3 分钟换一次 ⇒ 实测连续轮换
     几十次后上游在 19:23 直接回 invalid_grant 把整条 grant 吊销(日志实证 65 次/3h20m),
     这才是「MiniMax 票老是过期」的根因;refresh_token 并不是 6 分钟就过期,而是被
     过于频繁的主动轮换触发上游反滥用。平时只在临近真实到期前换票,绝不空转刷新。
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

    默认提前 30 分钟(0.5h):上游 expires_in=43200(12h),平时 11.5h 才轮换一次。
    2027-01-01 纠正:此前误把 access token 当成约 10 分钟寿命,每 3 分钟主动刷新,
    数十次后触发上游 invalid_grant 吊销整条 grant;改回按上游声明寿命换票。
    """
    raw = os.environ.get("CHECKIN_MINIMAX_AHEAD_HOURS", "0.5")
    try:
        return max(1 / 60, float(raw))
    except ValueError:
        return 0.5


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
    """实际可用寿命(秒):默认尊重上游声明的 expires_in(43200=12h)。

    2027-01-01 纠正:此前把有效寿命硬封顶 10 分钟,导致 broker 每约 3 分钟换一次票,
    实测连续轮换 65 次后上游 invalid_grant 吊销整条 grant。现在默认上限 720 分钟
    (与上游 12h 对齐);需排障时仍可用 CHECKIN_MINIMAX_EFFECTIVE_TTL_MINUTES 显式改小。
    """
    declared = _expires_in_seconds(expires_in)
    if declared is None:
        return None
    raw_cap = os.environ.get("CHECKIN_MINIMAX_EFFECTIVE_TTL_MINUTES", "720")
    try:
        cap_minutes = float(raw_cap)
    except ValueError:
        cap_minutes = 720.0
    cap_seconds = max(int(cap_minutes * 60), 60)
    return min(declared, cap_seconds)


def _iso_utc(dt: datetime | None) -> str | None:
    return dt.astimezone(UTC).isoformat().replace("+00:00", "Z") if dt else None


def _expires_at(device_map: dict[str, Any]) -> datetime | None:
    raw = device_map.get("expires_at")
    if isinstance(raw, bool) or raw is None:
        return None
    # 2027-01-02 实证:本机凭据同步腿写的是 epoch 秒(int),经纪人此前只认 ISO 串,
    # 读到 int 一律返回 None ⇒ 被当成「没有到期时间、立刻要换票」每分钟空转。
    # 两种口径都归一成 UTC datetime,避免跨腿写入格式差异触发误换票。
    if isinstance(raw, (int, float)):
        ts = float(raw)
        if ts > 1e12:
            ts /= 1000.0
        try:
            return datetime.fromtimestamp(ts, tz=UTC)
        except (OverflowError, OSError, ValueError):
            return None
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
    # 2027-01-02 根治:生产 Windows 开着系统代理(HKCU Internet Settings
    # ProxyEnable=1→127.0.0.1:17890 但代理进程不在),httpx 默认 trust_env=True
    # 会读系统注册表代理,换票请求直接 ConnectError「All connection attempts failed」,
    # 每轮都失败且把刷新日志耗成 unknown,表现为「令牌经纪人每分钟空转却永不续期」。
    # 这里与签到主链 get_http_client(trust_env=False) 对齐,强制直连上游。
    async with httpx.AsyncClient(timeout=25, trust_env=False) as client:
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
            " where platform='minimax' and enabled = true order by id"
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


async def _sync_pool_cred(
    conn: Any,
    account_id: int,
    dm: dict[str, Any],
    token: str,
    new_rt: str | None,
    exp: datetime | None,
) -> None:
    """同事务把新票回写关联运营号池行，并抬高签到副本的 pool_cred_version。"""
    pool_id = dm.get("pool_account_id")
    if not isinstance(pool_id, str) or not pool_id:
        return
    try:
        uuid.UUID(pool_id)
    except ValueError:
        logger.warning(
            "[minimax-broker] 忽略非法 pool_account_id account_id=%s",
            account_id,
        )
        return
    exp_ms = int(exp.timestamp() * 1000) if exp else None
    pool_row = await conn.fetchrow(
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
                   when jsonb_typeof(extra_metadata) = 'object' then extra_metadata
                   else '{}'::jsonb
                 end
                 || case
                   when $5::bigint is not null then jsonb_build_object('expiresAtMs', $5::bigint)
                   else '{}'::jsonb
                 end
               ) || '{"minimaxBrokerManaged": true}'::jsonb,
               updated_at=now()
         where id=$1::uuid
        returning cred_version
        """,
        pool_id,
        checkin_store._relay_encrypt(token),
        checkin_store._relay_encrypt(new_rt) if isinstance(new_rt, str) and new_rt else None,
        exp,
        exp_ms,
    )
    if pool_row is not None:
        # 同事务把签到副本的 pool_cred_version 抬到新代次:API 每 5 分钟
        # 会按号池现值重推签到侧,没有这枚版本号时,读副本旧快照的
        # 重推可能把 broker 刚换的新票覆盖回旧票(随后再换即 invalid_grant)。
        await conn.execute(
            """
            update checkin_accounts
               set device_map = device_map || jsonb_build_object(
                     'pool_cred_version', $2::int
                   )
             where id=$1::int
            """,
            account_id,
            int(pool_row["cred_version"]),
        )


async def adopt_credential(
    account_id: int,
    token: str,
    refresh_token: str | None,
    exp: datetime | None,
    *,
    server_exp: datetime | None = None,
) -> bool:
    """把本机客户端刚写入 auth.json 的新票同步进库（只收启用行，只同步更新鲜的票）。

    2027-01-02 根治:开发机油箱里的停用 MiniMax 行被本机凭据同步腿写回旧票、
    经纪人每分钟空转轮换，抢走生产同一 OAuth grant 的一次性 refresh_token，
    生产刚导入的新票 2 分钟后即 401/invalid_grant。这里与 _apply 同事务写
    签到副本与号池行，且只允许 enabled 行、且由调用方保证本地票更新鲜。
    """
    if not isinstance(token, str) or not token or exp is None:
        return False
    now = datetime.now(UTC)
    payload: dict[str, Any] = {
        "expires_at": _iso_utc(exp),
        "server_expires_at": _iso_utc(server_exp or exp),
        "last_local_sync_at": now.isoformat(),
    }
    if isinstance(refresh_token, str) and refresh_token:
        payload["refresh_token"] = refresh_token
    pool = await _get_shared_pool()
    async with pool.acquire() as conn:
        async with conn.transaction():
            row = await conn.fetchrow(
                """
                update checkin_accounts
                   set jwt_enc=$2::bytea,
                       device_map = (coalesce(device_map, '{}'::jsonb) || $3::jsonb)
                                    - 'reauth_needed' - 'reauth_rt'
                                    - 'reauth_at' - 'reauth_source',
                       updated_at=now()
                 where id=$1::int and enabled = true
                returning device_map
                """,
                account_id,
                checkin_store._encrypt_jwt(token),
                json.dumps(payload, ensure_ascii=False),
            )
            if row is None:
                return False
            await checkin_store.clear_open_cooldowns_conn(conn, account_id)
            dm = row["device_map"] or {}
            if isinstance(dm, str):
                dm = json.loads(dm)
            await _sync_pool_cred(conn, account_id, dm, token, refresh_token, exp)
    return True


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
                       device_map = (coalesce(device_map, '{}'::jsonb) || $3::jsonb)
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
                        "expires_at": _iso_utc(exp),
                        "server_expires_at": _iso_utc(server_exp),
                        "last_server_refresh_at": now.isoformat(),
                        "rotation_wal": True,
                    },
                    ensure_ascii=False,
                ),
            )
            if row is not None:
                # 换票成功即解除旧票留下的永久冷却(SessionDead=3650 天)。
                # 2027-01-02 实证:3573 旧票 401 后调度器落了 2036-12-30 冷却,
                # 若只更新 jwt_enc 而不清 checkin_records.cooldown_until,新票也会被
                # 冷却永久挡在签到窗口之外,表现为「换票成功但今日仍不签到」。
                await checkin_store.clear_open_cooldowns_conn(conn, account_id)
                dm = row["device_map"] or {}
                if isinstance(dm, str):
                    dm = json.loads(dm)
                await _sync_pool_cred(
                    conn,
                    account_id,
                    dm,
                    token,
                    new_rt if isinstance(new_rt, str) else None,
                    exp,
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
        # 双保险:_load_rows 已在 SQL 里过滤 enabled;任何来源混入的停用行一律不换票。
        if not row.get("enabled", False):
            stats["skipped"] += 1
            continue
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



