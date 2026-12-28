# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""历史模型自动退役(2026-12-03 立)—— 两代制的"自动删"落点。

背景
----
``model_catalog.annotate_models`` 已按"最新 + 前一小代"判档:第 3 代及更早
一律 legacy,选择器不展示。但只做展示层会出现两个漏洞:
  1. ``/llm/models`` 目录、模型市场、Agent 创建器仍看得到它们;
  2. DB ``ai_model_config_models`` 里越积越多,每次全量清单都要带着走。

本模块把"超出两代"的行从**所有对外面**退役:
  - ``is_relay_public=false``(目录/市场/选择器立即看不到);
  - ``metadata.legacy_retired=true`` 记录代次、退役时间、原公开状态与后继;
  - ``enabled`` 保持原值 —— 内部 fallback 仍可在需要时调用,不砸生产可用性;
  - 默认模型/测试模型引用自动切到同族后继,避免默认指向已退役档。

为什么不是物理 DELETE
--------------------
机主硬约束:绝不丢失生产数据。上游已下架的模型仍由 ``ModelSyncService``
原有链路物理清理;本模块只处理"上游仍在、但代次超出两代"的存量,
库内保留冷档与元数据,可随时按原公开状态复活(见 ``restore`` 分支)。

自动触发
--------
``ModelSyncService.sync_all_providers`` / ``sync_single_provider`` 每轮
(non-dry-run)同步完成后调用一次;首轮启动 60s 后自动跑,无需人工。
"""

from __future__ import annotations

import json
import logging
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any

from .model_catalog import (
    FAMILY_COMPARABLE_CATEGORIES,
    SWIFTAPI_EXEMPT_PROVIDERS,
    _version_sort_key,
    _version_tuple,
    classify_model,
    generation_window,
)

logger = logging.getLogger(__name__)

#: 单轮退役安全阀:候选超过总行数的这个比例且绝对数超过下限 → 只告警不执行
MAX_RETIRE_RATIO = 0.55
RETIRE_ABS_FLOOR = 10


@dataclass(frozen=True)
class LegacyRetirePlan:
    """一条待退役行的完整决策(纯数据,便于单测)。"""

    row_id: int
    config_id: int
    provider_code: str
    model_id: str
    family: str
    generation: str
    keep_versions: tuple[str, ...]
    successor_id: str | None


def _row_dicts(rows: list[Any]) -> list[dict[str, Any]]:
    """asyncpg Record → dict(单测可直接传 dict 列表)。"""
    out: list[dict[str, Any]] = []
    for r in rows:
        if isinstance(r, dict):
            out.append(r)
        else:
            # asyncpg Record 迭代产出的是值,必须显式取 keys;SIM118 对 Record 不适用
            out.append({k: r[k] for k in r.keys()})  # noqa: SIM118
    return out


def _successor_for(
    candidate: dict[str, Any],
    cand_cls: Any,
    kept: list[tuple[dict[str, Any], Any]],
) -> str | None:
    """在同配置、同家族、保留窗口内挑一个最合适的后继。

    优先级:同用途 > 已启用 > 已公开 > 版本更接近(下一代替换优先)。
    绝不让旧行认领自己。
    """
    cand_cat = str(getattr(cand_cls, "category", ""))
    cand_id = str(candidate.get("model_id") or "")

    def rank(item: tuple[dict[str, Any], Any]) -> tuple[int, int, int, tuple[int, int, int], str]:
        row, cls = item
        same_cat = 1 if str(getattr(cls, "category", "")) == cand_cat else 0
        enabled = 1 if row.get("enabled") else 0
        public = 1 if row.get("is_relay_public") else 0
        ver = _version_sort_key(_version_tuple(cls.generation, cls.family))
        # 升序:同用途/启用/公开用负数置顶,版本用正数→最近的下一代替换优先
        return (-same_cat, -enabled, -public, ver, str(row.get("model_id") or ""))

    eligible = [
        item for item in kept
        if str(item[0].get("model_id") or "") != cand_id
    ]
    if not eligible:
        return None
    eligible.sort(key=rank)
    return str(eligible[0][0].get("model_id") or "") or None


def _metadata_dict(row: dict[str, Any]) -> dict[str, Any]:
    meta = row.get("metadata")
    if isinstance(meta, str):
        try:
            meta = json.loads(meta)
        except Exception:
            return {}
    return meta if isinstance(meta, dict) else {}


def _is_retired(row: dict[str, Any]) -> bool:
    """该行是否已进入退役冷档(避免每轮重复写 510 行)。"""
    return bool(_metadata_dict(row).get("legacy_retired"))


def _is_pinned(row: dict[str, Any]) -> bool:
    """管理员显式钉住的模型(metadata.model_sync_pin=true)不被自动退役隐藏。

    与 ModelSyncService 的钉住语义一致:上游目录未列出的免费可用档既要躲过
    目录同步物理清理,也不能被“两代制”自动退役把公开状态关掉。
    """
    return _metadata_dict(row).get("model_sync_pin") is True


def plan_legacy_retirements(rows: list[Any]) -> list[LegacyRetirePlan]:
    """纯判据:给出所有"超出最新两代"的退役计划。

    只处理可比较用途(对话/视觉/图像/视频/语音/OCR)且版本可解析的模型;
    嵌入/重排/审核等中间件不进代次窗口,由选择器用途过滤负责。
    已退役冷档不再重复入选,由复活分支单独处理。
    """
    groups: dict[tuple[int, str], list[tuple[dict[str, Any], Any]]] = {}
    for row in _row_dicts(rows):
        if _is_retired(row) or _is_pinned(row):
            continue
        model_id = str(row.get("model_id") or "")
        provider = str(row.get("provider_code") or "")
        # 2026-12-14:SwiftAPI 整组买断的模型不参与"两代制"自动退役——
        # 上游仍在售、实测可用的旧代档也是用户买到的商品,不能静默摘掉。
        if provider in SWIFTAPI_EXEMPT_PROVIDERS:
            continue
        tags = list(row.get("tags") or [])
        cls = classify_model(model_id, provider=provider, tags=tags)
        if cls.category not in FAMILY_COMPARABLE_CATEGORIES:
            continue
        if not cls.generation:
            continue
        groups.setdefault((int(row["config_id"]), cls.family), []).append((row, cls))

    plans: list[LegacyRetirePlan] = []
    for (config_id, family), items in groups.items():
        version_map: dict[tuple[int, int, int], str] = {}
        for _, cls in items:
            version_map.setdefault(
                _version_sort_key(_version_tuple(cls.generation, family)),
                str(cls.generation),
            )
        if len(version_map) < 3:
            continue
        window = generation_window(version_map.values(), family)
        if len(window) < 2:
            continue
        prev_key = window[1]
        kept = [
            item for item in items
            if _version_sort_key(_version_tuple(item[1].generation, family)) >= prev_key
        ]
        kept_versions = tuple(
            sorted(
                {str(cls.generation) for _, cls in kept},
                key=lambda g: _version_sort_key(_version_tuple(g, family)),
                reverse=True,
            )
        )
        for row, cls in items:
            ver_key = _version_sort_key(_version_tuple(cls.generation, family))
            if ver_key >= prev_key:
                continue
            plans.append(
                LegacyRetirePlan(
                    row_id=int(row["id"]),
                    config_id=config_id,
                    provider_code=str(row.get("provider_code") or ""),
                    model_id=str(row.get("model_id") or ""),
                    family=family,
                    generation=str(cls.generation),
                    keep_versions=kept_versions,
                    successor_id=_successor_for(row, cls, kept),
                )
            )
    return plans


def _family_version_cache(
    rows: list[Any],
) -> dict[int, dict[str, list[str]]]:
    """config_id → family → 版本字符串列表,供复活分支判窗口。"""
    cache: dict[int, dict[str, list[str]]] = {}
    for row in _row_dicts(rows):
        cls = classify_model(
            str(row.get("model_id") or ""),
            provider=str(row.get("provider_code") or ""),
            tags=list(row.get("tags") or []),
        )
        if cls.category not in FAMILY_COMPARABLE_CATEGORIES or not cls.generation:
            continue
        cache.setdefault(int(row["config_id"]), {}).setdefault(cls.family, []).append(
            str(cls.generation)
        )
    return cache


async def _apply_plans(
    conn: Any,
    rows: list[Any],
    plans: list[LegacyRetirePlan],
    now_iso: str,
    version_cache: dict[int, dict[str, list[str]]],
) -> tuple[int, int, int]:
    """在一个事务内执行退役 + 复活。返回 (退役数, 恢复数, 引用切换数)。"""
    row_by_id = {int(r["id"]): r for r in rows}
    retired = 0
    restored = 0
    refs_switched = 0

    for plan in plans:
        row = row_by_id.get(plan.row_id)
        if row is None:
            continue
        was_public = bool(row["is_relay_public"])
        patch = {
            "legacy_retired": True,
            "legacy_retired_at": now_iso,
            "legacy_retired_family": plan.family,
            "legacy_retired_generation": plan.generation,
            "legacy_retired_was_public": was_public,
            "legacy_successor": plan.successor_id,
        }
        await conn.execute(
            """UPDATE ai_model_config_models
                  SET is_relay_public = false,
                      is_default = CASE WHEN $3::text IS NOT NULL THEN false ELSE is_default END,
                      metadata = COALESCE(metadata, '{}'::jsonb) || $4::jsonb,
                      updated_at = now()
                WHERE config_id = $1 AND model_id = $2""",
            plan.config_id,
            plan.model_id,
            plan.successor_id,
            json.dumps(patch, ensure_ascii=False),
        )
        retired += 1

        if plan.successor_id:
            if bool(row["is_default"]):
                await conn.execute(
                    """UPDATE ai_model_config_models
                          SET is_default = true, updated_at = now()
                        WHERE config_id = $1 AND model_id = $2""",
                    plan.config_id,
                    plan.successor_id,
                )
            # provider 级默认/测试引用跟随
            for col in ("default_model_id", "model_id_for_test"):
                upd = await conn.execute(
                    f"""UPDATE ai_model_config
                          SET {col} = $2, updated_at = now()
                        WHERE id = $1 AND {col} = $3""",
                    plan.config_id,
                    plan.successor_id,
                    plan.model_id,
                )
                if str(upd).split()[-1] not in {"0", ""}:
                    refs_switched += 1
        else:
            if bool(row["is_default"]):
                await conn.execute(
                    """UPDATE ai_model_config_models
                          SET is_default = false, updated_at = now()
                        WHERE config_id = $1 AND model_id = $2""",
                    plan.config_id,
                    plan.model_id,
                )
            for col in ("default_model_id", "model_id_for_test"):
                await conn.execute(
                    f"""UPDATE ai_model_config
                          SET {col} = NULL, updated_at = now()
                        WHERE id = $1 AND {col} = $2""",
                    plan.config_id,
                    plan.model_id,
                )

    # ---- 复活分支:上一轮退役、但本轮重新落回两代窗口的 ----
    retired_rows = await conn.fetch(
        """SELECT m.id, m.config_id, c.provider_code, m.model_id, m.tags, m.metadata
           FROM ai_model_config_models m
           JOIN ai_model_config c ON c.id = m.config_id
           WHERE m.metadata ? 'legacy_retired'
             AND c.owner_uuid IS NULL"""
    )
    for row in retired_rows:
        meta = row["metadata"]
        if isinstance(meta, str):
            try:
                meta = json.loads(meta)
            except Exception:
                meta = {}
        if not isinstance(meta, dict):
            meta = {}
        provider = str(row["provider_code"] or "")
        cls = classify_model(
            str(row["model_id"]), provider=provider, tags=list(row["tags"] or [])
        )
        if cls.category not in FAMILY_COMPARABLE_CATEGORIES or not cls.generation:
            continue
        versions = version_cache.get(int(row["config_id"]), {}).get(cls.family, [])
        window = generation_window(versions, cls.family)
        if not window:
            continue
        ver_key = _version_sort_key(_version_tuple(cls.generation, cls.family))
        # 窗口只剩 1 代时 window[-1] 就是最高代;两代时 window[-1] 是前一小代
        if ver_key < window[-1]:
            continue
        # 回到窗口 → 按退役前的公开状态恢复
        was_public = bool(meta.get("legacy_retired_was_public"))
        await conn.execute(
            """UPDATE ai_model_config_models
                  SET is_relay_public = $3,
                      metadata = COALESCE(metadata, '{}'::jsonb)
                                 - 'legacy_retired' - 'legacy_retired_at'
                                 - 'legacy_retired_family' - 'legacy_retired_generation'
                                 - 'legacy_retired_was_public' - 'legacy_successor',
                      updated_at = now()
                WHERE id = $1 AND config_id = $2""",
            int(row["id"]),
            int(row["config_id"]),
            was_public,
        )
        restored += 1

    return retired, restored, refs_switched


async def retire_legacy_generations(dry_run: bool = True) -> dict[str, Any]:
    """执行一轮退役。dry_run=True 只返回计划,不写库。

    返回:候选数、实际退役数、恢复数、按厂商计数、样例。
    """
    from app.core.db_pool import get_shared_pool

    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """SELECT m.id, m.config_id, c.provider_code, m.model_id, m.display_name,
                      m.tags, m.is_relay_public, m.enabled, m.is_default, m.metadata
               FROM ai_model_config_models m
               JOIN ai_model_config c ON c.id = m.config_id
               WHERE c.owner_uuid IS NULL AND c.enabled = true"""
        )
    total_rows = len(rows)
    plans = plan_legacy_retirements(rows)
    by_provider: dict[str, int] = {}
    for p in plans:
        by_provider[p.provider_code] = by_provider.get(p.provider_code, 0) + 1

    result: dict[str, Any] = {
        "dry_run": dry_run,
        "total_rows": total_rows,
        "candidates": len(plans),
        "by_provider": dict(sorted(by_provider.items(), key=lambda kv: -kv[1])),
        "sample": [
            {
                "provider": p.provider_code,
                "model": p.model_id,
                "generation": p.generation,
                "successor": p.successor_id,
                "keep_versions": list(p.keep_versions),
            }
            for p in plans[:20]
        ],
    }

    if not plans and dry_run:
        result.update({"retired": 0, "restored": 0, "refs_switched": 0, "aborted": False})
        return result

    # 安全阀:一次性退役超过总行数 55% 且绝对数 > 10 → 判版本解析/上游清单异常
    if total_rows and len(plans) > RETIRE_ABS_FLOOR and len(plans) / total_rows > MAX_RETIRE_RATIO:
        logger.warning(
            "[legacy-retire] 候选 %d/%d 超过 %.0f%% 安全阀,本轮只告警不执行",
            len(plans), total_rows, MAX_RETIRE_RATIO * 100,
        )
        result.update({"retired": 0, "restored": 0, "refs_switched": 0, "aborted": True})
        return result

    if dry_run:
        result.update({"retired": 0, "restored": 0, "refs_switched": 0, "aborted": False})
        return result

    version_cache = _family_version_cache(rows)
    now_iso = datetime.now(UTC).isoformat()
    async with pool.acquire() as conn:
        async with conn.transaction():
            retired, restored, refs_switched = await _apply_plans(
                conn, rows, plans, now_iso, version_cache
            )

    logger.info(
        "[legacy-retire] 完成: 候选=%d 退役=%d 恢复=%d 引用切换=%d",
        len(plans), retired, restored, refs_switched,
    )
    result.update(
        {
            "retired": retired,
            "restored": restored,
            "refs_switched": refs_switched,
            "aborted": False,
        }
    )
    return result
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
