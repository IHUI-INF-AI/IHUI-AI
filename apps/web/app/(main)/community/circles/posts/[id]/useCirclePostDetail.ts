// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'

import { apiOrThrow } from '@/lib/api'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useAuth } from '@/hooks/use-auth'
import { useConfirm } from '@/hooks/use-confirm'
import { fetchPost, fetchPostComments } from '../../../_shared/api'
import { normalizeImages, totalPagesOf } from '../../../_shared/format'
import type { CommunityComment } from '../../../_shared/types'

const COMMENTS_PAGE_SIZE = 20

export function useCirclePostDetail(postId: string) {
  const t = useTranslations('circlePostDetail')
  const ta = useTranslations('asks')
  const tc = useTranslations('common')
  const router = useRouter()
  const qc = useQueryClient()
  const { user, isAuthenticated } = useAuth()
  const { confirm, ConfirmDialogRenderer } = useConfirm()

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

  const post = postData?.post

  const deletePostMut = useMutation({
    mutationFn: () =>
      apiOrThrow<{ id: string; deleted: boolean }>(
        `/api/circles/posts/${encodeURIComponent(postId)}`,
        {
          method: 'DELETE',
        },
      ),
    onSuccess: () => {
      toast.success(t('postDeleted'))
      void qc.invalidateQueries({ queryKey: ['circle-posts'] })
      const circleId = post?.circleId
      router.push(circleId ? `/community/circles/${circleId}` : '/community/circles')
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const comments = commentsData?.list ?? []
  const totalComments = commentsData?.total ?? post?.replyCount ?? 0

  React.useEffect(() => {
    if (typeof postData?.liked === 'boolean') setLiked(postData.liked)
  }, [postData?.liked])

  const totalPages = totalPagesOf(totalComments, COMMENTS_PAGE_SIZE)
  const images = normalizeImages(post?.images)
  const isOwner = !!post?.userId && !!user?.id && post.userId === user.id
  const backHref = post?.circleId ? `/community/circles/${post.circleId}` : '/community/circles'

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

  return {
    router,
    user,
    isAuthenticated,
    ConfirmDialogRenderer,
    page,
    setPage,
    comment,
    setComment,
    liked,
    formError,
    postData,
    isLoading,
    error,
    refetch,
    commentsData,
    commentsLoading,
    commentsError,
    refetchComments,
    post,
    comments,
    totalComments,
    totalPages,
    images,
    isOwner,
    backHref,
    likeMut,
    commentMut,
    deleteCommentMut,
    deletePostMut,
    handleDeletePost,
    handleSubmitComment,
  }
}
