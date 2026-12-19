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
const asNum = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null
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

  const related = (relatedQ.data?.items ?? []).filter((r) => r.id !== id).slice(0, 4)
  const score = isNews ? asNum(metadata.score) : null
  const reason = isNews ? asText(metadata.reason) : ''
  const storyPublicId = isNews ? asText(metadata.storyPublicId) : ''

  const footer = (
    <div className="space-y-4">
      {isNews && (score !== null || reason) && (
        <div className="space-y-2 rounded-lg border border-line-divider bg-card p-4">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="section-title-sm">AI 速评</h2>
            {score !== null && (
              <span className="text-caption font-semibold text-primary">
                AI {Math.round(score)}
              </span>
            )}
            {storyPublicId && (
              <Link
                href={`/news/story/${storyPublicId}`}
                className="text-caption text-primary hover:underline"
              >
                查看事件脉络
              </Link>
            )}
          </div>
          {reason && <p className="text-body-sm leading-relaxed text-foreground/90">{reason}</p>}
        </div>
      )}
      {!world?.content && (
        <AiAssistButton ctx={{ channel: 'generic', errorCode: 'ai_world.detail_empty' }} />
      )}
      {related.length > 0 && (
        <div className="space-y-3">
          <h2 className="section-title-sm">{isNews ? '相关情报' : '同类推荐'}</h2>
          <div className="grid grid-cols-2 gap-3 min-[640px]:grid-cols-4">
            {related.map((item) => (
              <Link
                key={item.id}
                href={`/news/ai-world/${item.id}`}
                className="rounded-lg border border-line-container p-3 transition-colors hover:bg-accent/40"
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
                  <p className="mt-1 line-clamp-2 text-label text-muted-foreground">
                    {item.summary}
                  </p>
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
