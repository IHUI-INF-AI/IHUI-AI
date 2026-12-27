// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowLeft, Loader2, MessageSquare, Trash2 } from 'lucide-react'

import { generateArticleSchema } from '@/lib/seo/schema-article'
import { jsonLdHtml } from '@/lib/seo/json-ld'
import { Button } from '@ihui/ui-react'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { LoginRequiredCard } from '../../../_shared/ui'
import { CirclePostCard } from './CirclePostCard'
import { CirclePostCommentForm, CirclePostCommentsPanel } from './CirclePostComments'
import { useCirclePostDetail } from './useCirclePostDetail'

export default function CirclePostDetailPage() {
  const t = useTranslations('circlePostDetail')
  const tc = useTranslations('common')
  const locale = useLocale()
  const params = useParams<{ id: string }>()
  const postId = params.id
  const detail = useCirclePostDetail(postId)
  const {
    post,
    images,
    liked,
    totalComments,
    comments,
    page,
    totalPages,
    isOwner,
    backHref,
    isAuthenticated,
    isLoading,
    error,
    commentsLoading,
    commentsError,
    likeMut,
    deletePostMut,
    deleteCommentMut,
    commentMut,
    handleDeletePost,
    handleSubmitComment,
    ConfirmDialogRenderer,
    refetch,
    refetchComments,
    setPage,
    setComment,
    comment,
    formError,
    user,
  } = detail

  if (!isAuthenticated) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/community/circles">
            <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
            {t('back')}
          </Link>
        </Button>
        <LoginRequiredCard
          title={t('loginTitle')}
          hint={t('loginHint')}
          actionLabel={tc('login')}
        />
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="empty-state-center">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {tc('loading')}
      </div>
    )
  }

  if (error || !post) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/community/circles">
            <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
            {t('back')}
          </Link>
        </Button>
        {error ? (
          <ErrorState
            message={toUserFriendlyMessage(error)}
            onRetry={() => void refetch()}
            retryLabel={tc('retry')}
          />
        ) : (
          <Empty icon={MessageSquare} title={t('loadFailed')} />
        )}
      </div>
    )
  }

  const postJsonLd = generateArticleSchema({
    headline: post.title,
    description: post.content?.slice(0, 160) || post.title,
    url: `https://www.aizhs.top/community/circles/posts/${post.id}`,
    datePublished: post.createdAt,
    authorName: post.authorName || '智汇 AI 社区',
    keywords: ['IHUI AI', '社区帖子', post.title],
    articleBody: post.content?.slice(0, 5000) || '',
    articleSection: '社区圈子',
    inLanguage: locale === 'zh-TW' ? 'zh-TW' : 'zh-CN',
  })

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4">
      <script
        type="application/ld+json"
        // 安全转义:JSON.stringify 不转义 `<`,含 `</script>` 的用户输入会提前闭合脚本标签导致存储型 XSS
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(postJsonLd) }}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link href={backHref}>
            <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
            {t('back')}
          </Link>
        </Button>
        {isOwner ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleDeletePost()}
            disabled={deletePostMut.isPending}
          >
            {deletePostMut.isPending ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Trash2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            )}
            {t('deletePost')}
          </Button>
        ) : null}
      </div>

      <CirclePostCard
        post={post}
        images={images}
        liked={liked}
        totalComments={totalComments}
        likePending={likeMut.isPending}
        onLike={() => likeMut.mutate()}
      />

      <CirclePostCommentsPanel
        comments={comments}
        commentsLoading={commentsLoading}
        commentsError={commentsError}
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
        onRetry={() => void refetchComments()}
        userId={user?.id}
        deletePending={deleteCommentMut.isPending}
        onDelete={(commentId) => deleteCommentMut.mutate(commentId)}
      />

      <CirclePostCommentForm
        comment={comment}
        onChange={setComment}
        onSubmit={handleSubmitComment}
        formError={formError}
        isPending={commentMut.isPending}
      />
      <ConfirmDialogRenderer />
    </div>
  )
}
