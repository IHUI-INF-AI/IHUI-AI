// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useParams } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Sparkles } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { addFavorite, checkFavorite, deleteFavorite } from '@ihui/api-client'
import { useAuthStore } from '@/stores/auth'
import { useTheme } from '@/hooks/use-theme'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { AiWorldDetailScreen, type AiWorldDetailData } from '@ihui/rn-app/pilot'

interface AiWorldItemRaw {
  id: string
  kind?: string | null
  title: string
  summary?: string | null
  content?: string | null
  coverImage?: string | null
  viewCount?: number | null
  createdAt?: string | null
  updatedAt?: string | null
  metadata?: Record<string, unknown> | null
}

interface RelatedItem {
  id: string
  title: string
  summary?: string | null
  coverImage?: string | null
}

interface RelatedList {
  items?: RelatedItem[]
}

interface CategoryRow {
  id: string
  name: string
}

const asText = (v: unknown): string => (typeof v === 'string' ? v : '')
const asNum = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const asArr = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []

/**
 * AI 世界条目详情承载器:主取数 / 收藏 / 分类解析 / 相关推荐四段注入,
 * 渲染体走共享屏 AiWorldDetailScreen。相关推荐与「无正文时的 AI 助手入口」
 * 经屏新增的 footer 槽回填,屏本身不为 web 长专有逻辑。
 */
export default function AiWorldDetailPage() {
  const params = useParams<{ id: string }>()
  const id = params?.id ?? ''
  const t = useTranslations()
  const queryClient = useQueryClient()
  const isAuthed = useAuthStore((s) => s.isAuthenticated)
  const { resolvedTheme } = useTheme()

  const worldQ = useQuery({
    queryKey: ['ai-world', 'detail', id],
    queryFn: () => apiOrThrow<AiWorldItemRaw>(`/api/ai-world/items/${id}`),
    enabled: Boolean(id),
  })

  const favQ = useQuery({
    queryKey: ['ai-world', 'favorite', id],
    queryFn: () =>
      checkFavorite('aiworld', id).then((r) => {
        if (!r.success) throw new Error(r.error ?? '')
        return r.data.favorited
      }),
    enabled: Boolean(id) && isAuthed,
  })

  const favMut = useMutation({
    mutationFn: async (favorited: boolean) => {
      if (favorited) {
        const r = await deleteFavorite('aiworld', id)
        if (!r.success) throw new Error(r.error ?? '')
        return false
      }
      const r = await addFavorite('aiworld', id)
      if (!r.success) throw new Error(r.error ?? '')
      return true
    },
    onSuccess: (next) => {
      queryClient.setQueryData(['ai-world', 'favorite', id], next)
    },
  })

  const catQ = useQuery({
    queryKey: ['ai-world', 'categories'],
    queryFn: () => apiOrThrow<CategoryRow[]>('/api/ai-world/categories'),
  })

  const world = worldQ.data
  const metadata = (world?.metadata ?? {}) as Record<string, unknown>
  const isNews = world?.kind === 'news'
  const metadataCategory = isNews ? asText(metadata.newsCategory) : asText(metadata.category)

  const relatedQ = useQuery({
    queryKey: ['ai-world', 'related', world?.kind, metadataCategory, world?.id],
    queryFn: () => {
      if (isNews) {
        return apiOrThrow<RelatedList>(
          `/api/ai-world/news?limit=8&provider=aihot${metadataCategory ? `&newsCategory=${metadataCategory}` : ''}`,
        )
      }
      return apiOrThrow<RelatedList>(
        `/api/ai-world/apps?limit=8${metadataCategory ? `&category=${metadataCategory}` : ''}`,
      )
    },
    enabled: Boolean(world?.id),
  })

  const data: AiWorldDetailData | null = useMemo(() => {
    if (!world) return null
    const categoryId = asText(metadata.categoryId)
    const cat = (catQ.data ?? []).find((c) => c.id === categoryId)
    return {
      id: world.id,
      title: world.title,
      summary: world.summary ?? null,
      content: world.content ?? null,
      coverImage: world.coverImage ?? null,
      categoryName: cat?.name ?? (asText(metadata.category) || null),
      officialUrl: asText(metadata.officialUrl) || null,
      source: asText(metadata.source) || null,
      language: asText(metadata.language) || null,
      license: asText(metadata.license) || null,
      stars: asNum(metadata.stars),
      topics: asArr(metadata.topics),
      viewCount: world.viewCount ?? 0,
      createdAt: world.createdAt ?? '',
      updatedAt: world.updatedAt ?? '',
    }
  }, [world, metadata, catQ.data])

<<<<<<< 1911bbb5b771de8065210d5954c9809370a69e27
  const related = (relatedQ.data?.items ?? []).filter((r) => r.id !== id).slice(0, 4)
=======
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8 text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        加载中...
      </div>
    )
  }

  if (error || !world) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4">
        <Link
          href="/ai-world"
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          返回
        </Link>
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-body text-destructive">
          {(error as Error)?.message ?? '条目不存在'}
        </div>
      </div>
    )
  }

  const metadata = world.metadata ?? {}
  const trending = world.trendingMetrics ?? {}
  const categorySlug = isNews ? asText(metadata.newsCategory) : asText(metadata.category)
  const categoryName =
    catData?.find((c) => c.id === world.categoryId)?.name ?? CATEGORY_LABEL[categorySlug] ?? '-'
  const sourceName = asText(metadata.sourceName) || world.source
  const isAihotNews = isNews && asText(metadata.provider) === 'AIHOT'
  const aihotUrl = asText(metadata.aihotUrl)
  const summary = world.summary?.trim() ?? ''
  const body = world.content?.trim() || summary
  const kindLabel = KIND_LABEL[world.kind] ?? '条目'
  const stars = asNumber(trending.githubStars ?? metadata.githubStars ?? metadata.stars)
  const forks = asNumber(trending.githubForks ?? metadata.githubForks ?? metadata.forks)
  const issues = asNumber(trending.githubOpenIssues ?? metadata.githubOpenIssues)
  const language = asText(metadata.language)
  const license = asText(metadata.license)
  const topics = asStringArray(metadata.topics).slice(0, 8)
  const homepage = asText(metadata.homepage)
  const websiteUrl = isNews
    ? asText(metadata.originalUrl) || world.url || ''
    : homepage || (world.kind === 'tool' ? '' : world.url || '')
  const repoUrl = world.kind === 'tool' ? world.sourceUrl || world.url || '' : ''
  const updatedAt = world.trendingUpdatedAt ?? world.fetchedAt ?? world.updatedAt
  const related = (relatedData?.items ?? []).filter((item) => item.id !== world.id).slice(0, 4)

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4">
      <Link
        href="/ai-world"
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        返回
      </Link>

      <Card className="overflow-hidden">
        <div className="relative flex h-48 w-full items-center justify-center bg-white p-8">
          {world.coverImage ? (
            <div className="relative h-24 w-24">
              <Image
                src={world.coverImage}
                alt={world.title}
                fill
                className="object-contain"
                sizes="96px"
                priority
              />
            </div>
          ) : (
            <Sparkles className="h-10 w-10 text-muted-foreground/40" />
          )}
          <span className="absolute left-3 top-3 rounded-md bg-background px-2 py-0.5 text-label font-semibold text-foreground shadow-elevation-sm">
            {kindLabel}
          </span>
        </div>

        <CardContent className="space-y-5 p-4 min-[640px]:p-5">
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-display font-bold tracking-tight">{world.title}</h1>
                {summary && summary !== body && (
                  <p className="mt-1 text-body text-muted-foreground">{summary}</p>
                )}
              </div>
              {isAuthed && (
                <button
                  type="button"
                  onClick={() => favMutation.mutate(favorited)}
                  disabled={favPending}
                  aria-pressed={favorited}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1.5 rounded-md border px-3 py-1.5 text-label font-medium transition-colors',
                    favorited
                      ? 'border-stroke-selected bg-primary/10 text-primary hover:bg-primary/15'
                      : 'border-border bg-card text-muted-foreground hover:bg-accent/50 hover:text-foreground',
                  )}
                >
                  {favPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Star className={favorited ? 'h-3.5 w-3.5 fill-current' : 'h-3.5 w-3.5'} />
                  )}
                  {favorited ? '已收藏' : '收藏'}
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-label text-muted-foreground">
              <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5">
                <Tag className="h-3 w-3" />
                {categoryName}
              </span>
              {isAihotNews && (
                <span className="inline-flex items-center gap-1 rounded-md bg-foreground px-2 py-0.5 text-background">
                  <Sparkles className="h-3 w-3" />
                  AIHOT
                </span>
              )}
              {sourceName && <span className="rounded-md bg-muted px-2 py-0.5">@{sourceName}</span>}
              <span className="inline-flex items-center gap-1">
                <Eye className="h-3 w-3" />
                {world.viewCount} 次浏览
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                收录 {fmt(world.publishedAt ?? world.createdAt)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {websiteUrl && (
                <a
                  href={websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md bg-cta px-3 py-1.5 text-label font-medium text-cta-foreground transition-colors hover:bg-cta/90"
                >
                  <Globe className="h-3.5 w-3.5" />
                  {isNews ? '查看原文' : '访问官网'}
                </a>
              )}
              {isNews && aihotUrl && (
                <a
                  href={aihotUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-label font-medium text-foreground transition-colors hover:bg-accent/50"
                >
                  <Radar className="h-3.5 w-3.5" />
                  AIHOT 情报页
                  <ExternalLink className="h-3 w-3 text-muted-foreground" />
                </a>
              )}
              {repoUrl && (
                <a
                  href={repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-label font-medium text-foreground transition-colors hover:bg-accent/50"
                >
                  <Code2 className="h-3.5 w-3.5" />
                  GitHub 仓库
                  <ExternalLink className="h-3 w-3 text-muted-foreground" />
                </a>
              )}
            </div>
          </div>

          {world.kind === 'tool' && (stars > 0 || forks > 0 || issues > 0) && (
            <div className="grid grid-cols-2 gap-2 min-[640px]:grid-cols-4">
              <div className="rounded-lg border bg-muted/30 p-3">
                <div className="flex items-center gap-1 text-label text-muted-foreground">
                  <Star className="h-3 w-3" />
                  GitHub Stars
                </div>
                <div className="mt-1 text-body font-semibold">{compact(stars)}</div>
              </div>
              <div className="rounded-lg border bg-muted/30 p-3">
                <div className="flex items-center gap-1 text-label text-muted-foreground">
                  <GitFork className="h-3 w-3" />
                  Forks
                </div>
                <div className="mt-1 text-body font-semibold">{compact(forks)}</div>
              </div>
              <div className="rounded-lg border bg-muted/30 p-3">
                <div className="flex items-center gap-1 text-label text-muted-foreground">
                  <Code2 className="h-3 w-3" />
                  主语言
                </div>
                <div className="mt-1 truncate text-body font-semibold">{language || '-'}</div>
              </div>
              <div className="rounded-lg border bg-muted/30 p-3">
                <div className="flex items-center gap-1 text-label text-muted-foreground">
                  <BookOpen className="h-3 w-3" />
                  Open Issues
                </div>
                <div className="mt-1 text-body font-semibold">{compact(issues)}</div>
              </div>
            </div>
          )}

          <div className="grid gap-3 rounded-lg border bg-muted/20 p-3 text-label min-[640px]:grid-cols-2">
            <div>
              <span className="text-muted-foreground">数据更新时间</span>
              <div className="mt-0.5 text-foreground">{fmt(updatedAt)}</div>
            </div>
            <div>
              <span className="text-muted-foreground">数据来源</span>
              <div className="mt-0.5 text-foreground">
                {world.kind === 'tool'
                  ? 'GitHub API · 每 4 小时同步'
                  : isAihotNews
                    ? 'AIHOT · 每 10 分钟同步'
                    : world.kind === 'news'
                      ? '全网 RSS 聚合 · 每 6 小时同步'
                      : '官方产品信息 · 每 12 小时同步'}
              </div>
            </div>
            {license && (
              <div>
                <span className="text-muted-foreground">开源许可证</span>
                <div className="mt-0.5 text-foreground">{license}</div>
              </div>
            )}
            {world.publishedAt && (
              <div>
                <span className="text-muted-foreground">发布时间</span>
                <div className="mt-0.5 text-foreground">{fmt(world.publishedAt)}</div>
              </div>
            )}
          </div>

          {topics.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {topics.map((topic) => (
                <span
                  key={topic}
                  className="rounded-md bg-muted px-2 py-0.5 text-label text-muted-foreground"
                >
                  #{topic}
                </span>
              ))}
            </div>
          )}

          <div className="space-y-2">
            <h2 className="flex items-center gap-1.5 text-body font-semibold">
              <Clock3 className="h-4 w-4 text-muted-foreground" />
              详细介绍
            </h2>
            {body ? (
              <article className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap text-body leading-relaxed text-foreground/90">
                {body}
              </article>
            ) : (
              <div className="flex flex-col items-start gap-2">
                <p className="text-body text-muted-foreground">暂无详细介绍</p>
                <AiAssistButton ctx={{ channel: 'generic', errorCode: 'ai_world.detail_empty' }} />
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-3 text-label text-muted-foreground">
            <span>最后更新：{fmt(updatedAt)}</span>
            <span>{fmt(world.createdAt)} 收录</span>
          </div>
        </CardContent>
      </Card>
>>>>>>> origin/main

  const footer = (
    <div className="space-y-4">
      {!world?.content && (
        <AiAssistButton ctx={{ channel: 'generic', errorCode: 'ai_world.detail_empty' }} />
      )}
      {related.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-body font-semibold">{isNews ? '相关情报' : '同类推荐'}</h2>
          <div className="grid grid-cols-2 gap-3 min-[640px]:grid-cols-4">
            {related.map((item) => (
              <Link
                key={item.id}
                href={`/ai-world/${item.id}`}
                className="rounded-lg border p-3 transition-colors hover:bg-accent/40"
              >
                <div className="mb-2 flex h-12 items-center justify-center rounded-md bg-white p-1">
                  {item.coverImage ? (
                    <Image
                      src={item.coverImage}
                      alt={item.title}
                      width={36}
                      height={36}
                      className="h-9 w-9 object-contain"
                    />
                  ) : (
                    <Sparkles className="h-4 w-4 text-primary" />
                  )}
                </div>
                <span className="line-clamp-2 text-body font-medium">{item.title}</span>
                {item.summary && (
                  <p className="mt-1 line-clamp-2 text-label text-muted-foreground">{item.summary}</p>
                )}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  )

  return (
    <AiWorldDetailScreen
      t={t}
      colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      onBack={() => window.history.back()}
      loading={worldQ.isLoading}
      error={worldQ.error ? (worldQ.error as Error).message : ''}
      data={data}
      onRetry={() => void worldQ.refetch()}
      showFavorite={isAuthed}
      favorited={favQ.data ?? false}
      favoritePending={favMut.isPending}
      onToggleFavorite={() => favMut.mutate(favQ.data ?? false)}
      favoriteError={favMut.error ? (favMut.error as Error).message : ''}
      footer={footer}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
