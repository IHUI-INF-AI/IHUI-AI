// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import {
  ArrowLeft,
  Eye,
  Heart,
  Loader2,
  MessageSquare,
  Send,
  ThumbsUp,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'

import { apiOrThrow } from '@/lib/api'
import { generateArticleSchema } from '@/lib/seo/schema-article'
import { jsonLdHtml } from '@/lib/seo/json-ld'
import { Button, Card, CardContent, Textarea } from '@ihui/ui-react'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuth } from '@/hooks/use-auth'
import { useConfirm } from '@/hooks/use-confirm'
import { fetchPost, fetchPostComments } from '../../../_shared/api'
import { formatCommunityDate, normalizeImages, totalPagesOf } from '../../../_shared/format'
import { CommunityCover, CommunityPager, LoginRequiredCard } from '../../../_shared/ui'
import type { CommunityComment } from '../../../_shared/types'

const COMMENTS_PAGE_SIZE = 20

export default function CirclePostDetailPage() {
  const t = useTranslations('circlePostDetail')
  const ta = useTranslations('asks')
  const tc = useTranslations('common')
  const locale = useLocale()
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const qc = useQueryClient()
  const { user, isAuthenticated } = useAuth()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const postId = params.id

  const [page, setPage] = React.useState(1)
  const [comment, setComment] = React.useState('')
  const [liked, setLiked] = React.useState(false)
  const [formError, setFormError] = React.useState<string | null>(null)

  const {
    data: postData,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['circle-post', postId],
    queryFn: () => fetchPost(postId),
    enabled: !!postId && isAuthenticated,
  })

  const {
    data: commentsData,
    isLoading: commentsLoading,
    error: commentsError,
    refetch: refetchComments,
  } = useQuery({
    queryKey: ['circle-post-comments', postId, page],
    queryFn: () => fetchPostComments(postId, { page, pageSize: COMMENTS_PAGE_SIZE }),
    enabled: !!postId && isAuthenticated,
    placeholderData: (prev) => prev,
  })

  const refreshAll = React.useCallback(() => {
    void qc.invalidateQueries({ queryKey: ['circle-post', postId] })
    void qc.invalidateQueries({ queryKey: ['circle-post-comments', postId] })
  }, [qc, postId])

  const likeMut = useMutation({
    mutationFn: () =>
      apiOrThrow<{ liked: boolean; likeCount: number }>('/api/circles/dynamic/like', {
        method: 'POST',
        body: JSON.stringify({ dynamicId: postId }),
      }),
    onSuccess: (res) => {
      setLiked(res.liked)
      qc.setQueryData<{ post: { likeCount?: number } }>(['circle-post', postId], (prev) =>
        prev ? { post: { ...prev.post, likeCount: res.likeCount } } : prev,
      )
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const commentMut = useMutation({
    mutationFn: (content: string) =>
      apiOrThrow<{ comment: CommunityComment }>('/api/circles/dynamic/comment', {
        method: 'POST',
        body: JSON.stringify({ dynamicId: postId, content }),
      }),
    onSuccess: () => {
      setComment('')
      setFormError(null)
      setPage(1)
      toast.success(t('commentSuccess'))
      refreshAll()
    },
    onError: (e: Error) => setFormError(toUserFriendlyMessage(e)),
  })

  const deleteCommentMut = useMutation({
    mutationFn: (commentId: string) =>
      apiOrThrow<{ id: string; deleted: boolean }>(
        `/api/circles/dynamic/comment?commentId=${encodeURIComponent(commentId)}`,
        { method: 'DELETE' },
      ),
    onSuccess: () => {
      toast.success(ta('deleteSuccess'))
      if (page > 1 && (commentsData?.list?.length ?? 0) <= 1) setPage(page - 1)
      refreshAll()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const deletePostMut = useMutation({
    mutationFn: () =>
      apiOrThrow<{ id: string; deleted: boolean }>(`/api/circles/posts/${encodeURIComponent(postId)}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      toast.success(t('postDeleted'))
      void qc.invalidateQueries({ queryKey: ['circle-posts'] })
      const circleId = post?.circleId
      router.push(circleId ? `/community/circles/${circleId}` : '/community/circles')
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const post = postData?.post
  const comments = commentsData?.list ?? []
  const totalComments = commentsData?.total ?? post?.replyCount ?? 0

  React.useEffect(() => {
    if (typeof postData?.liked === 'boolean') setLiked(postData.liked)
  }, [postData?.liked])

  const totalPages = totalPagesOf(totalComments, COMMENTS_PAGE_SIZE)
  const images = normalizeImages(post?.images)
  const isOwner = !!post?.userId && !!user?.id && post.userId === user.id
  const backHref = post?.circleId ? `/community/circles/${post.circleId}` : '/community/circles'

  if (!isAuthenticated) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/community/circles">
            <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
            {t('back')}
          </Link>
        </Button>
        <LoginRequiredCard title={t('loginTitle')} hint={t('loginHint')} actionLabel={tc('login')} />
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

  const handleDeletePost = async () => {
    const ok = await confirm({
      title: t('deletePost'),
      description: t('confirmDeletePost'),
      confirmText: tc('delete'),
      cancelText: tc('cancel'),
      variant: 'destructive',
    })
    if (ok) deletePostMut.mutate()
  }

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    const trimmed = comment.trim()
    if (!trimmed) {
      setFormError(t('commentRequired'))
      return
    }
    commentMut.mutate(trimmed)
  }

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

      <Card>
        <CardContent className="space-y-3 p-4">
          <h1 className="text-heading font-semibold">{post.title}</h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-label text-muted-foreground">
            <span>
              {t('author')}: {post.authorName || t('anonymous')}
            </span>
            <span>{formatCommunityDate(post.createdAt, locale)}</span>
            <span className="flex items-center gap-1">
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              {t('views', { count: post.viewCount ?? 0 })}
            </span>
          </div>
          {post.content ? (
            <p className="whitespace-pre-wrap text-body">{post.content}</p>
          ) : null}
          {images.length > 0 ? (
            <div className="grid grid-cols-2 gap-2 min-[640px]:grid-cols-3">
              {images.map((src) => (
                <CommunityCover
                  key={src}
                  src={src}
                  alt={post.title}
                  className="aspect-square w-full rounded-md"
                  fallbackClassName="aspect-square w-full rounded-md"
                />
              ))}
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-3 border-t border-line-divider pt-3">
            <Button
              variant={liked ? 'default' : 'outline'}
              size="sm"
              onClick={() => likeMut.mutate()}
              disabled={likeMut.isPending}
              aria-pressed={liked}
            >
              <ThumbsUp className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              {liked ? t('liked') : t('like')}
              <span className="ml-1 opacity-80">{post.likeCount ?? 0}</span>
            </Button>
            <span className="flex items-center gap-1 text-label text-muted-foreground">
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              {t('replies', { count: totalComments })}
            </span>
            <span className="flex items-center gap-1 text-label text-muted-foreground">
              <Heart className="h-3.5 w-3.5" aria-hidden="true" />
              {t('likes', { count: post.likeCount ?? 0 })}
            </span>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-3">
        <h2 className="section-title">{t('comments')}</h2>
        {commentsLoading ? (
          <div className="empty-state-center">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            {tc('loading')}
          </div>
        ) : commentsError ? (
          <ErrorState
            dense
            message={toUserFriendlyMessage(commentsError)}
            onRetry={() => void refetchComments()}
            retryLabel={tc('retry')}
          />
        ) : comments.length === 0 ? (
          <Empty icon={MessageSquare} title={t('commentsEmpty')} />
        ) : (
          <>
            <div className="space-y-2">
              {comments.map((c: CommunityComment) => {
                const mine = !!user?.id && c.userId === user.id
                return (
                  <Card key={c.id}>
                    <CardContent className="p-3 min-[640px]:p-3">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-label font-medium">
                          {c.nickname || t('anonymous')}
                        </span>
                        {mine ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteCommentMut.mutate(c.id)}
                            disabled={deleteCommentMut.isPending}
                          >
                            <Trash2 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                            {t('deleteComment')}
                          </Button>
                        ) : null}
                      </div>
                      <p className="mt-1 whitespace-pre-wrap text-body">{c.content}</p>
                      <p className="mt-1.5 text-label text-muted-foreground">
                        {formatCommunityDate(c.createdAt, locale)}
                      </p>
                    </CardContent>
                  </Card>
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

      <form onSubmit={handleSubmitComment} className="space-y-3">
        {formError ? <div className="form-error">{formError}</div> : null}
        <Textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={3}
          placeholder={t('commentPlaceholder')}
          className="flex w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-body shadow-elevation-sm placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
        />
        <Button type="submit" disabled={commentMut.isPending}>
          {commentMut.isPending ? (
            <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="mr-1.5 h-4 w-4" aria-hidden="true" />
          )}
          {t('submitComment')}
        </Button>
      </form>
      <ConfirmDialogRenderer />
    </div>
  )
}