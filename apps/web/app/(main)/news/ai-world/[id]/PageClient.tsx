// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useMemo } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useParams, useRouter } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Calendar, ChevronLeft, Sparkles, Star, Tag } from 'lucide-react'
import { Eye, ExternalLink } from '@/components/icons/lucide-safe'

import { apiOrThrow } from '@/lib/api'
import { navigateBackOr } from '@/lib/browser-back'
import { finiteNumberOrNull as asNum } from '@ihui/shared/utils/number-guard'
import { asStringOrEmpty as asText } from '@ihui/shared/utils/string-guards'
import { addFavorite, checkFavorite, deleteFavorite } from '@ihui/api-client'
import { useAuthStore } from '@/stores/auth'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { Loading, Button, Card, CardContent, StatusPill } from '@ihui/ui-react'
import { PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { formatDateTimeYmdHm } from '@ihui/shared/utils/date-utils'
import { resolveAiWorldCover } from '@ihui/shared/constants'
import { formatNumber } from '@/lib/format'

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
  kind?: string | null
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

const asArr = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []

/** AI 世界条目详情（Web 原生版，2026-12-20 收口）。 */
export default function AiWorldDetailPage() {
  const params = useParams<{ id: string }>()
  const id = params?.id ?? ''
  const router = useRouter()
  const t = useTranslations()
  const queryClient = useQueryClient()
  const isAuthed = useAuthStore((s) => s.isAuthenticated)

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
  const metadata = useMemo(
    () => (world?.metadata ?? {}) as Record<string, unknown>,
    [world?.metadata],
  )
  const isNews = world?.kind === 'news'
  const isWideCover = isNews || world?.kind === 'paper'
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

  const data = useMemo(() => {
    if (!world) return null
    const categoryId = asText(metadata.categoryId)
    const cat = (catQ.data ?? []).find((c) => c.id === categoryId)
    return {
      id: world.id,
      title: world.title,
      summary: world.summary ?? null,
      content: world.content ?? null,
      coverImage: resolveAiWorldCover(world.coverImage, world.kind, world.id),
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

  const backLink = (
    <Button variant="ghost" size="sm" onClick={() => navigateBackOr(router, '/news/ai-world')}>
      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      {t('common.back')}
    </Button>
  )

  if (worldQ.isLoading && !data) {
    return (
      <PageShell backFallbackHref="/news/ai-world" className="mx-auto w-full max-w-3xl space-y-4">
        {backLink}
        <div className="space-y-1">
          <p className="text-label font-medium uppercase tracking-wide text-muted-foreground">
            IHUI AI
          </p>
          <h1 className="text-display font-semibold tracking-tight">
            {t('aiWorldDetailPage.title')}
          </h1>
        </div>
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
          {t('common.loading')}
        </div>
      </PageShell>
    )
  }

  if ((worldQ.error && !data) || !data) {
    return (
      <PageShell backFallbackHref="/news/ai-world" className="mx-auto w-full max-w-3xl space-y-4">
        {backLink}
        <div className="space-y-1">
          <p className="text-label font-medium uppercase tracking-wide text-muted-foreground">
            IHUI AI
          </p>
          <h1 className="text-display font-semibold tracking-tight">
            {t('aiWorldDetailPage.title')}
          </h1>
        </div>
        <ErrorState
          message={
            worldQ.error ? toUserFriendlyMessage(worldQ.error) : t('aiWorldDetailPage.fetchFailed')
          }
          onRetry={() => void worldQ.refetch()}
          retryLabel={t('common.retry')}
        />
      </PageShell>
    )
  }

  const favorited = favQ.data ?? false

  return (
    <PageShell backFallbackHref="/news/ai-world" className="mx-auto w-full max-w-3xl space-y-4">
      {backLink}
      <div className="space-y-1">
        <p className="text-label font-medium uppercase tracking-wide text-muted-foreground">
          IHUI AI
        </p>
        <h1 className="text-display font-semibold tracking-tight">
          {t('aiWorldDetailPage.title')}
        </h1>
      </div>

      <Card>
        <CardContent className="space-y-5 p-4 min-[640px]:p-6">
          {isWideCover ? (
            <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl bg-muted">
              <Image
                src={data.coverImage}
                alt={data.title}
                fill
                sizes="(max-width: 768px) 100vw, 720px"
                unoptimized
                priority
                className="object-cover"
              />
            </div>
          ) : data.coverImage ? (
            <div className="flex h-40 items-center justify-center rounded-xl bg-muted/40 p-4">
              <Image
                src={data.coverImage}
                alt={data.title}
                width={120}
                height={120}
                unoptimized
                className="h-28 w-28 object-contain"
              />
            </div>
          ) : (
            <div className="flex h-32 items-center justify-center rounded-xl bg-muted/40">
              <Sparkles className="h-10 w-10 text-muted-foreground" aria-hidden="true" />
            </div>
          )}

          <div className="flex flex-wrap items-start justify-between gap-3">
            <h2 className="min-w-0 flex-1 text-title font-semibold leading-snug">{data.title}</h2>
            {isAuthed ? (
              <Button
                size="sm"
                variant={favorited ? 'default' : 'outline'}
                disabled={favMut.isPending}
                onClick={() => favMut.mutate(favorited)}
                aria-pressed={favorited}
              >
                <Star className="h-4 w-4" aria-hidden="true" />
                {favorited ? t('aiWorldDetailPage.favorited') : t('aiWorld.favorites')}
              </Button>
            ) : null}
          </div>

          {data.summary && data.summary !== data.content ? (
            <p className="text-body leading-relaxed text-foreground/90">{data.summary}</p>
          ) : null}

          {favMut.error ? (
            <div className="rounded-xl bg-destructive/10 p-3 text-body text-destructive">
              {t('aiWorldDetailPage.favoriteFailed')}
              {' · '}
              {toUserFriendlyMessage(favMut.error)}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-3 text-label text-muted-foreground">
            {data.categoryName ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-muted/60 px-2 py-0.5">
                <Tag className="h-3 w-3" aria-hidden="true" />
                {data.categoryName}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1">
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              {data.viewCount} {t('aiWorld.viewCount')}
            </span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              {t('aiWorldDetailPage.createdLabel')} {formatDateTimeYmdHm(data.createdAt)}
            </span>
          </div>

          {data.officialUrl ||
          data.source ||
          data.language ||
          data.license ||
          (data.stars ?? 0) > 0 ? (
            <div className="grid grid-cols-1 gap-2 min-[640px]:grid-cols-2">
              {data.officialUrl ? (
                <a
                  href={data.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 rounded-xl bg-muted/50 p-3 transition-colors hover:bg-muted"
                >
                  <span className="min-w-0">
                    <span className="block text-label text-muted-foreground">
                      {t('aiWorldDetailPage.officialUrl')}
                    </span>
                    <span className="block truncate text-body font-medium text-primary">
                      {data.officialUrl}
                    </span>
                  </span>
                  <ExternalLink className="h-4 w-4 shrink-0 text-muted-foreground" />
                </a>
              ) : null}
              {data.source ? (
                <div className="rounded-xl bg-muted/50 p-3">
                  <p className="text-label text-muted-foreground">
                    {t('aiWorldDetailPage.source')}
                  </p>
                  <p className="text-body font-medium">{data.source}</p>
                </div>
              ) : null}
              {data.language ? (
                <div className="rounded-xl bg-muted/50 p-3">
                  <p className="text-label text-muted-foreground">
                    {t('aiWorldDetailPage.language')}
                  </p>
                  <p className="text-body font-medium">{data.language}</p>
                </div>
              ) : null}
              {data.license ? (
                <div className="rounded-xl bg-muted/50 p-3">
                  <p className="text-label text-muted-foreground">
                    {t('aiWorldDetailPage.license')}
                  </p>
                  <p className="text-body font-medium">{data.license}</p>
                </div>
              ) : null}
              {(data.stars ?? 0) > 0 ? (
                <div className="rounded-xl bg-muted/50 p-3">
                  <p className="text-label text-muted-foreground">GitHub Stars</p>
                  <p className="text-body font-medium">{formatNumber(data.stars)}</p>
                </div>
              ) : null}
            </div>
          ) : null}

          {data.topics && data.topics.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {data.topics.slice(0, 8).map((topic) => (
                <StatusPill
                  key={topic}
                  className="rounded-md bg-muted px-2 py-0.5 text-label text-muted-foreground"
                >
                  #{topic}
                </StatusPill>
              ))}
            </div>
          ) : null}

          <section className="space-y-3">
            <h3 className="text-title font-semibold">{t('aiWorldDetailPage.intro')}</h3>
            {data.content ? (
              <p className="whitespace-pre-wrap text-body leading-relaxed">{data.content}</p>
            ) : (
              <p className="text-body text-muted-foreground">{t('aiWorld.empty')}</p>
            )}
          </section>

          {isNews && (score !== null || reason) ? (
            <section className="space-y-2 rounded-xl bg-muted/50 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-title font-semibold">{t('aiWorldDetailPage.aiReview')}</h3>
                {score !== null ? (
                  <span className="text-label font-semibold text-primary">
                    AI {Math.round(score)}
                  </span>
                ) : null}
                {storyPublicId ? (
                  <Link
                    href={`/news/story/${storyPublicId}`}
                    className="text-label text-primary hover:underline"
                  >
                    {t('aiWorldDetailPage.viewStory')}
                  </Link>
                ) : null}
              </div>
              {reason ? (
                <p className="text-body leading-relaxed text-foreground/90">{reason}</p>
              ) : null}
            </section>
          ) : null}

          {!data.content ? (
            <AiAssistButton ctx={{ channel: 'generic', errorCode: 'ai_world.detail_empty' }} />
          ) : null}

          {related.length > 0 ? (
            <section className="space-y-3">
              <h3 className="text-title font-semibold">
                {isNews
                  ? t('aiWorldDetailPage.relatedNews')
                  : t('aiWorldDetailPage.relatedSimilar')}
              </h3>
              <div className="grid grid-cols-2 gap-3 min-[640px]:grid-cols-4">
                {related.map((item) => {
                  const relatedCover = resolveAiWorldCover(item.coverImage, item.kind, item.id)
                  return (
                    <Link key={item.id} href={`/news/ai-world/${item.id}`} className="group block">
                      <Card className="h-full transition-colors hover:bg-accent/40">
                        <CardContent className="space-y-2 p-4">
                          <div className="flex h-16 items-center justify-center overflow-hidden rounded-md bg-muted/40">
                            <Image
                              src={relatedCover}
                              alt={item.title}
                              width={64}
                              height={64}
                              unoptimized
                              loading="eager"
                              className={
                                item.coverImage
                                  ? 'h-12 w-12 object-contain'
                                  : 'h-full w-full object-cover'
                              }
                            />
                          </div>
                          <span className="line-clamp-2 text-body font-medium group-hover:text-primary">
                            {item.title}
                          </span>
                          {item.summary ? (
                            <p className="line-clamp-2 text-label text-muted-foreground">
                              {item.summary}
                            </p>
                          ) : null}
                        </CardContent>
                      </Card>
                    </Link>
                  )
                })}
              </div>
            </section>
          ) : null}

          <p className="text-label text-muted-foreground">
            {t('aiWorldDetailPage.updatedLabel')} {formatDateTimeYmdHm(data.updatedAt)}
          </p>
        </CardContent>
      </Card>
    </PageShell>
  )
}
