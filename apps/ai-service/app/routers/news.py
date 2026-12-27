# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""L4 资讯板块自动刷新 admin 路由(2026-08-12 立,2026-12-19 改真实信源采集)。

2026-12-19 改造前,刷新链路依赖免费 LLM 凭训练知识生成"今天值得关注的资讯":
LLM 免费线路/代理一旦不可用就整天没有新文章(生产 12-02 起断更),
即便成功内容也缺少真实出处,且写库从未写 cover_image,导致全站文章没配图。

现在 refresh-daily 与调度器共用 app.services.news_ingestor:
- 从 AIHOT 公开接口采集 24 小时内真实 AI 资讯(只取库里没有的标题);
- 封面优先抓原文 og:image 转存站内 /uploads/news-covers/*.jpg,抓不到生成品牌封面;
- 写入 news_articles(草稿 status=0,由 publish-recent 或调度器发布)。

写/发布/调度面仍挂 require_permission(CONTENT_PUBLISH),与 2026-10-31 第 28 批一致。
"""
from __future__ import annotations

import logging
from datetime import datetime
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from app.core.config import settings
from app.core.cn_time import CN_TZ as _CN_TZ
from app.core.db_pool import get_shared_pool
from app.core.rbac import Permission, Principal, require_permission
from app.services.news_ingestor import (
    ALLOWED_CATEGORIES,
    NewsIngestError,
    ingest_real_news,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/admin/news", tags=["news-refresh"])

# 分类白名单唯一源在 news_ingestor(与 news_categories 表、前端 TAB_CATEGORY_MAP 同源)
_ALLOWED_CATEGORIES = ALLOWED_CATEGORIES


@router.get("/status")
async def get_status() -> dict[str, Any]:
    """返回最近一次刷新触发的统计(今日草稿/已发布/最近生成时间)。"""
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        draft_count = await conn.fetchval(
            """
            SELECT count(*) FROM news_articles
            WHERE status = 0
              AND created_at > now() - interval '24 hours'
            """
        )
        published_count = await conn.fetchval(
            """
            SELECT count(*) FROM news_articles
            WHERE status = 1
              AND published_at > now() - interval '24 hours'
            """
        )
        last_generated = await conn.fetchval(
            """
            SELECT max(created_at) FROM news_articles
            WHERE created_at > now() - interval '7 days'
            """
        )
    return {
        "lastGeneratedAt": last_generated.isoformat() if last_generated else None,
        "draftLast24h": draft_count,
        "publishedLast24h": published_count,
        "allowedCategories": sorted(_ALLOWED_CATEGORIES),
        "defaultModel": settings.litellm_model,
        "dataSource": "aihot-real-feed",
    }


@router.post("/refresh-daily")
async def refresh_daily(
    count: int = 6,
    _principal: Principal = Depends(require_permission(Permission.CONTENT_PUBLISH)),
) -> dict[str, Any]:
    """采集真实 AI 资讯写入 news_articles(status=0 草稿),带原文链接与封面图。"""
    if count < 1 or count > 12:
        raise HTTPException(status_code=400, detail="count 必须在 1-12 之间")
    try:
        result = await ingest_real_news(count=count)
    except NewsIngestError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e
    except Exception as e:
        logger.exception("[news-refresh] 真实资讯采集失败")
        raise HTTPException(status_code=502, detail=f"真实资讯采集失败: {e!s}") from e
    result.setdefault("executedAt", datetime.now(_CN_TZ).isoformat())
    return result


@router.post("/publish-recent")
async def publish_recent(
    hours: int = 24,
    _principal: Principal = Depends(require_permission(Permission.CONTENT_PUBLISH)),
) -> dict[str, Any]:
    """把最近 N 小时内 status=0 (draft) 的 article 批量发布。"""
    if hours < 1 or hours > 168:
        raise HTTPException(status_code=400, detail="hours 必须在 1-168 之间")
    pool = await get_shared_pool()
    async with pool.acquire() as conn:
        affected = await conn.fetchval(
            """
            UPDATE news_articles
            SET status = 1,
                is_published = true,
                published_at = $1,
                updated_at = $1
            WHERE status = 0
              AND created_at > now() - ($2 || ' hours')::interval
            RETURNING (SELECT count(*) FROM news_articles
                       WHERE status = 1
                         AND published_at > now() - ($2 || ' hours')::interval)
            """,
            datetime.now(_CN_TZ),
            str(hours),
        )
    return {"published": affected or 0, "windowHours": hours}


@router.post("/trigger-refresh")
async def trigger_refresh(
    _principal: Principal = Depends(require_permission(Permission.CONTENT_PUBLISH)),
) -> dict[str, Any]:
    """手动触发调度器立即执行每日刷新(不影响下次定时触发)。"""
    from app.services.news_scheduler import news_scheduler

    return await news_scheduler.trigger_refresh()


@router.get("/scheduler-status")
async def scheduler_status(
    _principal: Principal = Depends(require_permission(Permission.CONTENT_PUBLISH)),
) -> dict[str, Any]:
    """返回调度器当前状态(运行中 / 上次执行日期 / 历史记录)。"""
    from app.services.news_scheduler import news_scheduler

    return {
        **news_scheduler.get_status(),
        "history": news_scheduler.list_history(limit=5),
    }
