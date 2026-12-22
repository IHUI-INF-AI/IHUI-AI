// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname, useParams, useRouter } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import {
  ArrowLeft,
  Circle,
  Eye,
  Heart,
  Loader2,
  MessageSquare,
  PenSquare,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'

import { apiOrThrow } from '@/lib/api'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { generateArticleSchema } from '@/lib/seo/schema-article'
import { jsonLdHtml } from '@/lib/seo/json-ld'
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@ihui/ui-react'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuth } from '@/hooks/use-auth'
import { COMMUNITY_PAGE_SIZE, fetchCircle, fetchCirclePosts } from '../../_shared/api'
import {
  excerptOf,
  formatCommunityDate,
  normalizeImages,
  totalPagesOf,
} from '../../_shared/format'
import { CommunityCover, CommunityPager } from '../../_shared/ui'
import type { CommunityPost } from '../../_shared/types'

export default function CircleDetailPage() {
  const t = useTranslations('circleDetail')
  const tCircles = useTranslations('circles')
  const tc = useTranslations('common')
  const locale = useLocale()
  const router = useRouter()
  const pathname = usePathname()
  const params = useParams<{ id: string }>()
  const qc = useQueryClient()
  const { isAuthenticated } = useAuth()
  const circleId = params.id
  const [page, setPage] = React.useState(1)

  const {
    data: circleData,
    isLoading: circleLoading,
    error: circleError,
    refetch: refetchCircle,
  } = useQuery({
    queryKey: ['circle', circleId],
    queryFn: () => fetchCircle(circleId),
    enabled: !!circleId,
  })

  const {
    data: postsData,
    isLoading: postsLoading,
    error: postsError,
    refetch: refetchPosts,
  } = useQuery({
    queryKey: ['circle-posts', circleId, page],
    queryFn: () => fetchCirclePosts(circleId, { page, pageSize: COMMUNITY_PAGE_SIZE }),
    enabled: !!circleId,
    placeholderData: (prev) => prev,
  })

  const joinMut = useMutation({
    mutationFn: () =>
      apiOrThrow<{ joined: boolean }>(`/api/circles/${encodeURIComponent(circleId)}/join`, {
        method: 'POST',
      }),
    onSuccess: () => {
      toast.success(t('joinSuccess'))
      void qc.invalidateQueries({ queryKey: ['circle', circleId] })
      void qc.invalidateQueries({ queryKey: ['circles'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const leaveMut = useMutation({
    mutationFn: () =>
      apiOrThrow<{ joined: boolean }>(`/api/circles/${encodeURIComponent(circleId)}/leave`, {
        method: 'POST',
      }),
    onSuccess: () => {
      toast.success(t('leaveSuccess'))
      void qc.invalidateQueries({ queryKey: ['circle', circleId] })
      void qc.invalidateQueries({ queryKey: ['circles'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const circle = circleData?.circle
  const posts = postsData?.list ?? []
  const totalPages = totalPagesOf(postsData?.total ?? 0, COMMUNITY_PAGE_SIZE)

  if (circleLoading) {
    return (
      <div className="empty-state-center">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {tc('loading')}
      </div>
    )
  }

  if (circleError || !circle) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4">
        <Button variant="ghost" size="sm" onClick={() => router.back()}>
          <ArrowLeft className="mr-1.5 h-4 w-4" />
          {tc('back')}
        </Button>
        {circleError ? (
          <ErrorState
            message={toUserFriendlyMessage(circleError)}
            onRetry={() => void refetchCircle()}
            retryLabel={tc('retry')}
          />
        ) : (
          <Empty icon={Circle} title={tCircles('empty')} />
        )}
      </div>
    )
  }

  // 2026-08-02 P0-5 GEO 强化:Article JSON-LD 注入(圈子详情页,客户端渲染,Googlebot 2024+ 可解析)
  const circleJsonLd = generateArticleSchema({
    headline: circle.name,
    description:
      circle.description || `智汇 AI 社区圈子 · ${circle.name} · ${circle.memberCount} 成员`,
    url: `https://www.aizhs.top/community/circles/${circle.id}`,
    datePublished: circle.createdAt || new Date().toISOString(),
    authorName: '智汇 AI 社区',
    keywords: ['IHUI AI', '社区圈子', circle.name],
    articleBody:
      circle.description ||
      `智汇 AI 社区圈子,${circle.memberCount} 位成员,${circle.postCount} 篇帖子。`,
    articleSection: '社区圈子',
    inLanguage: locale === 'zh-TW' ? 'zh-TW' : 'zh-CN',
  })

  const handleJoin = () => {
    if (!isAuthenticated) {
      openLoginDialogOnce(pathname || `/community/circles/${circle.id}`)
      return
    }
    joinMut.mutate()
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
      <script
        type="application/ld+json"
        // 安全转义:JSON.stringify 不转义 `<`,含 `</script>` 的用户输入会提前闭合脚本标签导致存储型 XSS
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(circleJsonLd) }}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" onClick={() => router.back()}>
          <ArrowLeft className="mr-1.5 h-4 w-4" />
          {tc('back')}
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          {circle.isJoined ? (
            <>
              <Button variant="outline" size="sm" asChild>
                <Link href={`/community/circles/post?circleId=${encodeURIComponent(circle.id)}`}>
                  <PenSquare className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  {t('publishPost')}
                </Link>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => leaveMut.mutate()}
                disabled={leaveMut.isPending}
              >
                {leaveMut.isPending ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <UserMinus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                )}
                {t('leave')}
              </Button>
            </>
          ) : (
            <Button size="sm" onClick={handleJoin} disabled={joinMut.isPending}>
              {joinMut.isPending ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <UserPlus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              )}
              {isAuthenticated ? t('join') : t('loginToJoin')}
            </Button>
          )}
        </div>
      </div>

      <Card className="overflow-hidden">
        <CommunityCover
          src={circle.coverImage}
          alt={circle.name}
          className="h-36 w-full"
          fallbackClassName="h-36 w-full"
        />
        <CardHeader className="p-4">
          <CardTitle className="text-heading">{circle.name}</CardTitle>
          {circle.description ? (
            <CardDescription className="text-body">{circle.description}</CardDescription>
          ) : null}
          <div className="flex flex-wrap items-center gap-4 pt-2 text-label text-muted-foreground">
            <span className="flex items-center gap-1">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              {t('members', { count: circle.memberCount })}
            </span>
            <span className="flex items-center gap-1">
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              {t('posts', { count: circle.postCount })}
            </span>
          </div>
        </CardHeader>
      </Card>

      <div className="space-y-3">
        <h2 className="section-title">{tCircles('postAction')}</h2>
        {postsLoading ? (
          <div className="empty-state-center">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            {tc('loading')}
          </div>
        ) : postsError ? (
          <ErrorState
            dense
            message={toUserFriendlyMessage(postsError)}
            onRetry={() => void refetchPosts()}
            retryLabel={tc('retry')}
          />
        ) : posts.length === 0 ? (
          <Empty icon={MessageSquare} title={t('emptyPosts')} />
        ) : (
          <>
            <div className="space-y-2">
              {posts.map((p: CommunityPost) => {
                const cover = normalizeImages(p.images)[0]
                return (
                  <Link
                    key={p.id}
                    href={`/community/circles/posts/${p.id}`}
                    className="block rounded-lg bg-card transition-colors hover:bg-accent/40"
                  >
                    <Card className="border-0 shadow-elevation-sm">
                      <CardContent className="flex gap-3 p-3 min-[640px]:p-4">
                        <div className="min-w-0 flex-1">
                          <p className="break-words text-body font-medium">{p.title}</p>
                          {p.content ? (
                            <p className="mt-1 line-clamp-2 text-label text-muted-foreground">
                              {excerptOf(p.content, 120)}
                            </p>
                          ) : null}
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-label text-muted-foreground">
                            {p.authorName ? <span>{p.authorName}</span> : null}
                            <span>{formatCommunityDate(p.createdAt, locale)}</span>
                            <span className="flex items-center gap-0.5">
                              <MessageSquare className="h-3 w-3" aria-hidden="true" />
                              {p.replyCount ?? 0}
                            </span>
                            <span className="flex items-center gap-0.5">
                              <Heart className="h-3 w-3" aria-hidden="true" />
                              {p.likeCount ?? 0}
                            </span>
                            <span className="flex items-center gap-0.5">
                              <Eye className="h-3 w-3" aria-hidden="true" />
                              {p.viewCount ?? 0}
                            </span>
                          </div>
                        </div>
                        {cover ? (
                          <CommunityCover
                            src={cover}
                            alt={p.title}
                            className="h-20 w-20 shrink-0 rounded-md"
                            fallbackClassName="h-20 w-20 shrink-0 rounded-md"
                          />
                        ) : null}
                      </CardContent>
                    </Card>
                  </Link>
                )
              })}
            </div>
            <CommunityPager
              page={page}
              totalPages={totalPages}
              onPageChange={setPage}
              labels={{
                prev: tc('prevPage'),
                next: tc('nextPage'),
                info: tc('pageOf', { page, total: totalPages }),
              }}
            />
          </>
        )}
      </div>
    </div>
  )
}