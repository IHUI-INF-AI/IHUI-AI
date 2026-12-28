// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { Calendar, ChevronRight, Newspaper, Sparkles, TrendingUp } from 'lucide-react'

import { Button, Card } from '@ihui/ui-react'
import { getAiNewsFeed, type AiNewsItem } from '@/lib/models-api'
import { LIVE_2026_MODELS } from './helpers'
import { resolveVendorDisplayName } from '@/components/chat/fallback-models'

/**
 * 2026-07 真实 AI 资讯条带
 *
 * 数据流:packages/database/seed/ai-fresh-2026.ts 的 newsArticles 落地到 DB
 *         → 后端 /api/news/articles/pinned + /recommended(已存在)
 *         → 前端 getAiNewsFeed() 拉取
 *         → 失败 fallback:渲染 LIVE_2026_MODELS 的"模型名 + releasedAt"作为 6 条静态资讯
 *
 * 布局:
 *   - 标题栏(NewsFlash + 副标题)
 *   - 6 张资讯卡片(grid 2 / sm:3 / lg:6)
 *   - "暂无最新资讯"空态("AI 数据库暂未连接,显示 2026-07 真实模型列表"提示)
 *
 * 守门:无数据时**不渲染整条**(避免 200px+ 空容器),只在有数据时显示。
 */
export function AiNewsStrip({ initialNews }: { initialNews: AiNewsItem[] }) {
  const t = useTranslations('models')
  // initialData 来自 SSR,useQuery 客户端会接管并自动重取(revalidate 5min)
  const { data, isLoading } = useQuery({
    queryKey: ['ai-news-feed'],
    queryFn: () => getAiNewsFeed(6),
    initialData: initialNews.length > 0 ? initialNews : undefined,
    retry: 1,
    throwOnError: false,
    staleTime: 5 * 60 * 1000,
  })

  const news = data ?? []
  // API 无数据时 fallback:从 LIVE_2026_MODELS 派生 6 条"最新发布"条目
  const fallbackItems = React.useMemo<FallbackItem[]>(() => {
    return LIVE_2026_MODELS.slice(0, 6).map((m) => ({
      id: m.id,
      title: m.name,
      summary: m.description,
      date: m.releasedAt ?? '',
      provider: m.provider,
    }))
  }, [])

  if (news.length === 0 && !isLoading) {
    // 兜底态:显示 6 条 LIVE_2026_MODELS 的"模型发布"卡片,提示"暂无最新资讯"
    return (
      <Card className="flex flex-col gap-3 p-3">
        {/* 窄屏(≈390px):标题栏必须可换行、标题与日期徽标不收缩,副标题只在够宽时出现,
            否则 flex 会把标题/副标题压成逐字竖排(2026-12 真机截图问题) */}
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 [&>span]:translate-y-[var(--text-vcenter-offset)]">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
              <Newspaper className="h-3.5 w-3.5" />
            </div>
            <h2 className="min-w-0 shrink-0 truncate whitespace-nowrap section-title-sm">
              {t('aiNews.title')}
            </h2>
            <span className="hidden min-w-0 truncate text-size-badge text-muted-foreground md:inline">
              {t('aiNews.fallbackHint')}
            </span>
          </div>
          <span className="ml-auto inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md bg-muted px-2 py-0.5 text-size-badge font-medium text-muted-foreground [&>span]:translate-y-[var(--text-vcenter-offset)]">
            <Calendar className="h-3 w-3" />
            <span>2026-07</span>
          </span>
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,150px),1fr))] gap-2">
          {fallbackItems.map((item) => (
            <FallbackNewsCard key={item.id} item={item} />
          ))}
        </div>
      </Card>
    )
  }

  if (isLoading && news.length === 0) {
    return (
      <Card className="flex items-center gap-2 p-3 text-label text-muted-foreground">
        <div className="h-3 w-3 animate-pulse rounded-full bg-muted-foreground/40" />
        <span>{t('aiNews.loading')}</span>
      </Card>
    )
  }

  return (
    <Card className="flex flex-col gap-3 p-3">
      {/* 同兜底态:可换行标题栏 + 副标题窄屏隐藏,避免 390px 下标题竖排 */}
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 [&>span]:translate-y-[var(--text-vcenter-offset)]">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
            <Newspaper className="h-3.5 w-3.5" />
          </div>
          <h2 className="min-w-0 shrink-0 truncate whitespace-nowrap section-title-sm">
            {t('aiNews.title')}
          </h2>
          <span className="hidden min-w-0 truncate text-size-badge text-muted-foreground md:inline">
            {t('aiNews.subtitle')}
          </span>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <span className="hidden shrink-0 items-center gap-1 whitespace-nowrap rounded-md bg-emerald-100 px-2 py-0.5 text-size-badge font-medium text-emerald-700 md:inline-flex dark:bg-emerald-950 dark:text-emerald-400 [&>span]:translate-y-[var(--text-vcenter-offset)]">
            <TrendingUp className="h-3 w-3" />
            <span>{t('aiNews.liveTag')}</span>
          </span>
          <Button variant="ghost" size="default" className="gap-1 px-3 text-label" asChild>
            <Link href="/news" className="whitespace-nowrap">
              <span>{t('aiNews.viewAll')}</span>
              <ChevronRight className="h-3 w-3" />
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,150px),1fr))] gap-2">
        {news.map((n) => (
          <NewsCard key={n.id} item={n} />
        ))}
      </div>
    </Card>
  )
}

function NewsCard({ item }: { item: AiNewsItem }) {
  const t = useTranslations('models')
  const dateLabel = item.publishedAt ? formatDate(item.publishedAt) : '2026-07'

  return (
    <Link
      href={
        item.relatedModelIds[0]
          ? `/models?provider=${item.relatedModelIds[0]}`
          : `/news/${encodeURIComponent(item.id)}`
      }
      className="group flex h-full flex-col gap-1.5 rounded-md border border-line-container bg-background p-2.5 transition-colors hover:border-line-container-strong hover:bg-accent/40"
    >
      <div className="flex items-center gap-1 text-size-badge text-muted-foreground [&>span]:translate-y-[var(--text-vcenter-offset)]">
        <Calendar className="h-2.5 w-2.5" />
        <span>{dateLabel}</span>
        {item.relatedModelIds.length > 0 && (
          <>
            <span className="text-muted-foreground/60">·</span>
            <span className="inline-flex items-center gap-0.5 text-primary">
              <Sparkles className="h-2.5 w-2.5" />
              <span>{t('aiNews.relatedModels', { count: item.relatedModelIds.length })}</span>
            </span>
          </>
        )}
      </div>
      <h3 className="line-clamp-2 text-label font-medium leading-snug text-foreground group-hover:text-primary">
        {item.title}
      </h3>
      {item.summary && (
        <p className="line-clamp-2 text-size-caption leading-relaxed text-muted-foreground">
          {item.summary}
        </p>
      )}
    </Link>
  )
}

function FallbackNewsCard({ item }: { item: FallbackItem }) {
  const tChat = useTranslations('chat')
  return (
    <Link
      href="/models"
      className="group flex h-full flex-col gap-1.5 rounded-md border border-line-container bg-muted/30 p-2.5 transition-colors hover:border-line-container-strong hover:bg-accent/40"
    >
      <div className="flex items-center gap-1 text-size-badge text-muted-foreground [&>span]:translate-y-[var(--text-vcenter-offset)]">
        <Calendar className="h-2.5 w-2.5" />
        <span>{item.date || '2026-07'}</span>
        <span className="text-muted-foreground/60">·</span>
        <span>{resolveVendorDisplayName(item.provider, tChat)}</span>
      </div>
      <h3 className="line-clamp-1 text-label font-medium leading-snug text-foreground group-hover:text-primary">
        {item.title}
      </h3>
      <p className="line-clamp-2 text-size-caption leading-relaxed text-muted-foreground">
        {item.summary}
      </p>
    </Link>
  )
}

interface FallbackItem {
  id: string
  title: string
  summary: string
  date: string
  provider: string
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return '2026-07'
    return d.toISOString().slice(0, 10)
  } catch {
    return '2026-07'
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
