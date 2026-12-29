// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useParams } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowLeft, Circle } from 'lucide-react'

import { generateArticleSchema } from '@/lib/seo/schema-article'
import { jsonLdHtml } from '@/lib/seo/json-ld'
import { navigateBackOr } from '@/lib/browser-back'
import { Loading, Button } from '@ihui/ui-react'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { CircleDetailActions, CircleInfoCard } from './CircleDetailParts'
import { CirclePostList } from './CirclePostList'
import { useCircleDetail } from './useCircleDetail'

export default function CircleDetailPage() {
  const tCircles = useTranslations('circles')
  const tc = useTranslations('common')
  const locale = useLocale()
  const params = useParams<{ id: string }>()
  const detail = useCircleDetail(params.id)
  const {
    circle,
    circleLoading,
    circleError,
    refetchCircle,
    posts,
    postsLoading,
    postsError,
    refetchPosts,
    page,
    setPage,
    totalPages,
    joinMut,
    leaveMut,
    handleJoin,
    isAuthenticated,
    router,
  } = detail

  if (circleLoading) {
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {tc('loading')}
      </div>
    )
  }

  if (circleError || !circle) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4">
        <Button variant="ghost" size="sm" onClick={() => navigateBackOr(router, '/community/circles')}>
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

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
      <script
        type="application/ld+json"
        // 安全转义:JSON.stringify 不转义 `<`,含 `</script>` 的用户输入会提前闭合脚本标签导致存储型 XSS
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(circleJsonLd) }}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" onClick={() => navigateBackOr(router, '/community/circles')}>
          <ArrowLeft className="mr-1.5 h-4 w-4" />
          {tc('back')}
        </Button>
        <CircleDetailActions
          circleId={circle.id}
          isJoined={circle.isJoined}
          isAuthenticated={isAuthenticated}
          joinPending={joinMut.isPending}
          leavePending={leaveMut.isPending}
          onJoin={handleJoin}
          onLeave={() => leaveMut.mutate()}
        />
      </div>

      <CircleInfoCard circle={circle} />

      <CirclePostList
        posts={posts}
        isLoading={postsLoading}
        error={postsError}
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
        onRetry={() => void refetchPosts()}
      />
    </div>
  )
}
