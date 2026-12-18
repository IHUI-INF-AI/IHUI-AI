// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useParams, useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { ArrowLeft, Loader2, Users, MessageSquare, Circle } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Button, Card, CardHeader, CardTitle, CardDescription, CardContent } from '@ihui/ui-react'
import { generateArticleSchema } from '@/lib/seo/schema-article'
import { jsonLdHtml } from '@/lib/seo/json-ld'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

interface CircleDetail {
  id: string
  name: string
  description?: string | null
  memberCount: number
  postCount: number
  createdAt: string
}

interface PostItem {
  id: string
  title: string
  content?: string | null
  authorName?: string | null
  replyCount: number
  createdAt: string
}

interface PostsData {
  list: PostItem[]
  total: number
  page: number
  pageSize: number
}

const PAGE_SIZE = 20

export default function CircleDetailPage() {
  const t = useTranslations('circles')
  const tc = useTranslations('common')
  const locale = useLocale()
  const router = useRouter()
  const params = useParams<{ id: string }>()

  const {
    data: circleData,
    isLoading: circleLoading,
    error: circleError,
    refetch: refetchCircle,
  } = useQuery({
    queryKey: ['circle', params.id],
    queryFn: () => apiOrThrow<{ circle: CircleDetail }>(`/api/circles/${params.id}`),
    enabled: !!params.id,
  })

  const {
    data: postsData,
    isLoading: postsLoading,
    error: postsError,
    refetch: refetchPosts,
  } = useQuery({
    queryKey: ['circle-posts', params.id],
    queryFn: () =>
      apiOrThrow<PostsData>(`/api/circles/${params.id}/posts?page=1&pageSize=${PAGE_SIZE}`),
    enabled: !!params.id,
  })

  const dateFmt = new Intl.DateTimeFormat(locale, {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
  const circle = circleData?.circle
  const posts = postsData?.list ?? []

  if (circleLoading) {
    return (
      <div className="empty-state-center">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {t('loading')}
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
            message={(circleError as Error).message || tc('loadFailed')}
            onRetry={() => void refetchCircle()}
            retryLabel={tc('retry')}
          />
        ) : (
          <Empty icon={Circle} title={t('empty')} />
        )}
      </div>
    )
  }

  // 2026-08-02 P0-5 GEO 强化:Article JSON-LD 注入(圈子详情页,客户端渲染,Googlebot 2024+ 可解析)
  const circleJsonLd = generateArticleSchema({
    headline: circle.name,
    description:
      circle.description || `智汇 AI 社区圈子 · ${circle.name} · ${circle.memberCount} 成员`,
    url: `https://www.aizhs.top/circles/${circle.id}`,
    datePublished: circle.createdAt,
    authorName: '智汇 AI 社区',
    keywords: ['IHUI AI', '社区圈子', circle.name],
    articleBody:
      circle.description ||
      `智汇 AI 社区圈子,${circle.memberCount} 位成员,${circle.postCount} 篇帖子。`,
    articleSection: '社区圈子',
    inLanguage: locale === 'zh-TW' ? 'zh-TW' : 'zh-CN',
  })

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
      <script
        type="application/ld+json"
        // 安全转义:JSON.stringify 不转义 `<`,含 `</script>` 的用户输入会提前闭合脚本标签导致存储型 XSS
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(circleJsonLd) }}
      />
      <Button variant="ghost" size="sm" onClick={() => router.back()}>
        <ArrowLeft className="mr-1.5 h-4 w-4" />
        {tc('back')}
      </Button>

      <Card>
        <CardHeader className="p-3">
          <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Circle className="h-6 w-6" />
          </div>
          <CardTitle className="text-heading">{circle.name}</CardTitle>
          {circle.description && (
            <CardDescription className="text-body">{circle.description}</CardDescription>
          )}
          <div className="flex items-center gap-4 pt-2 text-label text-muted-foreground">
            <span className="flex items-center gap-1">
              <Users className="h-3.5 w-3.5" />
              {t('memberCount', { count: circle.memberCount })}
            </span>
            <span className="flex items-center gap-1">
              <MessageSquare className="h-3.5 w-3.5" />
              {t('postCount', { count: circle.postCount })}
            </span>
          </div>
        </CardHeader>
      </Card>

      <div className="space-y-3">
        <h2 className="section-title">{tc('posts')}</h2>
        {postsLoading ? (
          <div className="empty-state-center">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            {t('loading')}
          </div>
        ) : postsError ? (
          <ErrorState
            dense
            message={(postsError as Error).message || tc('loadFailed')}
            onRetry={() => void refetchPosts()}
            retryLabel={tc('retry')}
          />
        ) : posts.length === 0 ? (
          <Empty icon={MessageSquare} title={tc('noPosts')} />
        ) : (
          <div className="space-y-2">
            {posts.map((p: PostItem) => (
              <Card key={p.id} className="transition-colors hover:bg-accent">
                <CardContent className="min-[640px]:p-3 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-body font-medium">{p.title}</p>
                      {p.content && (
                        <p className="mt-1 text-label text-muted-foreground">{p.content}</p>
                      )}
                      <div className="mt-1.5 flex items-center gap-3 text-label text-muted-foreground">
                        {p.authorName && <span>{p.authorName}</span>}
                        <span>{dateFmt.format(new Date(p.createdAt))}</span>
                        <span className="flex items-center gap-0.5">
                          <MessageSquare className="h-3 w-3" />
                          {p.replyCount}
                        </span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
