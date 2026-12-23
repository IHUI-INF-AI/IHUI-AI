// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useState } from 'react'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import { apiFailureToText } from '@ihui/shared/utils'
import {
  CirclePostDetailScreen as SharedCirclePostDetailScreen,
  ErrorToast,
  type CirclePostCommentItem,
  type CirclePostDetailItem,
} from '@ihui/rn-app'
import { appAlert } from '../components/BottomPops'
import { resolveContentCoverUrl } from '../lib/api-asset-url'
import { useTheme } from '../context/ThemeContext'
import { useAuth } from '../context/AuthContext'
import { useI18n } from '../i18n'
import { useRefreshOnFocus } from '../hooks'
import type { RootStackParamList } from '../navigation/RootNavigator'

interface ApiCirclePost {
  id: string
  circleId: string
  userId?: string
  authorName?: string | null
  title: string
  content?: string | null
  images?: string[] | string | null
  viewCount?: number
  likeCount?: number
  replyCount?: number
  createdAt: string
}

interface ApiComment {
  id: string
  userId?: string
  nickname?: string | null
  authorName?: string | null
  content: string
  createdAt: string
}

function normalizeImageUrl(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  return resolveContentCoverUrl(trimmed) ?? trimmed
}

function normalizeImages(images: ApiCirclePost['images']): string[] {
  if (Array.isArray(images)) {
    return images
      .map((v) => (typeof v === 'string' ? normalizeImageUrl(v) : null))
      .filter((v): v is string => !!v)
  }
  if (typeof images === 'string' && images.trim()) {
    const raw = images.trim()
    if (raw.startsWith('[')) {
      try {
        const parsed: unknown = JSON.parse(raw)
        if (Array.isArray(parsed)) {
          return parsed
            .map((v) => (typeof v === 'string' ? normalizeImageUrl(v) : null))
            .filter((v): v is string => !!v)
        }
      } catch {
        return []
      }
    }
    const single = normalizeImageUrl(raw)
    return single ? [single] : []
  }
  return []
}

type Route = RouteProp<RootStackParamList, 'CirclePostDetail'>
type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/**
 * 圈子帖子详情(Web /community/circles/posts/[id] 的 RN 原生承载)。
 * 帖子详情接口对游客也要登录:未登录时接口回 401,由 apiFailureToText 映射成登录提示。
 */
export function CirclePostDetailScreen() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const { user } = useAuth()
  const route = useRoute<Route>()
  const navigation = useNavigation<NavigationProp>()
  const { id } = route.params

  const [item, setItem] = useState<CirclePostDetailItem | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [comments, setComments] = useState<CirclePostCommentItem[]>([])
  const [commentsLoading, setCommentsLoading] = useState(true)
  const [commentText, setCommentText] = useState('')
  const [commentSubmitting, setCommentSubmitting] = useState(false)
  const [liked, setLiked] = useState(false)
  const [toastError, setToastError] = useState('')

  const load = useCallback(async () => {
    setError('')
    setCommentsLoading(true)
    try {
      const [postRes, commentsRes] = await Promise.all([
        fetchApi<{ post: ApiCirclePost; liked?: boolean }>(
          `/api/circles/posts/${encodeURIComponent(id)}`,
        ),
        fetchApi<{ list: ApiComment[]; total: number }>('/api/circles/dynamic/comments', {
          params: { dynamicId: id, page: 1, pageSize: 50 },
        }),
      ])
      if (postRes.success && postRes.data?.post) {
        const post = postRes.data.post
        setItem({
          id: post.id,
          circleId: post.circleId,
          userId: post.userId,
          title: post.title,
          content: post.content ?? '',
          images: normalizeImages(post.images),
          authorName: post.authorName ?? null,
          likeCount: post.likeCount ?? 0,
          viewCount: post.viewCount ?? 0,
          replyCount: post.replyCount ?? 0,
          createdAt: post.createdAt ?? '',
        })
        setLiked(Boolean(postRes.data.liked))
      } else {
        setItem(null)
        setLiked(false)
        setError(apiFailureToText(postRes, t('circlePostDetail.loadFailed')))
      }
      if (commentsRes.success && commentsRes.data) {
        setComments(
          (commentsRes.data.list ?? []).map((c) => ({
            id: c.id,
            userId: c.userId,
            nickname: c.nickname ?? c.authorName ?? null,
            content: c.content,
            createdAt: c.createdAt ?? '',
          })),
        )
      } else {
        setComments([])
      }
    } catch {
      setError(t('circlePostDetail.loadFailed'))
    } finally {
      setLoading(false)
      setCommentsLoading(false)
    }
  }, [id, t])

  useEffect(() => {
    void load()
  }, [load])

  useRefreshOnFocus(load)

  const onToggleLike = useCallback(async () => {
    const res = await fetchApi<{ liked: boolean; likeCount: number }>('/api/circles/dynamic/like', {
      method: 'POST',
      body: JSON.stringify({ dynamicId: id }),
    })
    if (res.success && res.data) {
      setLiked(res.data.liked)
      setItem((prev) => (prev ? { ...prev, likeCount: res.data.likeCount } : prev))
    } else if (!res.success) {
      setToastError(apiFailureToText(res, t('common.failed')))
    }
  }, [id, t])

  const onSubmitComment = useCallback(async () => {
    const content = commentText.trim()
    if (!content) {
      setToastError(t('circlePostDetail.commentRequired'))
      return
    }
    setCommentSubmitting(true)
    const res = await fetchApi<{ comment: ApiComment }>('/api/circles/dynamic/comment', {
      method: 'POST',
      body: JSON.stringify({ dynamicId: id, content }),
    })
    setCommentSubmitting(false)
    if (res.success && res.data?.comment) {
      const c = res.data.comment
      setComments((prev) => [
        {
          id: c.id,
          userId: c.userId,
          nickname: c.nickname ?? c.authorName ?? null,
          content: c.content,
          createdAt: c.createdAt ?? '',
        },
        ...prev,
      ])
      setItem((prev) => (prev ? { ...prev, replyCount: prev.replyCount + 1 } : prev))
      setCommentText('')
    } else if (!res.success) {
      setToastError(apiFailureToText(res, t('circlePostDetail.commentRequired')))
    }
  }, [commentText, id, t])

  const onDeleteComment = useCallback(
    async (commentId: string) => {
      const res = await fetchApi<{ id: string; deleted: boolean }>('/api/circles/dynamic/comment', {
        method: 'DELETE',
        params: { commentId },
      })
      if (res.success) {
        setComments((prev) => prev.filter((c) => c.id !== commentId))
        setItem((prev) => (prev ? { ...prev, replyCount: Math.max(0, prev.replyCount - 1) } : prev))
      } else if (!res.success) {
        setToastError(apiFailureToText(res, t('common.failed')))
      }
    },
    [t],
  )

  const removePost = useCallback(async () => {
    const res = await fetchApi<{ id: string; deleted: boolean }>(
      `/api/circles/posts/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    )
    if (res.success) {
      navigation.goBack()
    } else if (!res.success) {
      setToastError(apiFailureToText(res, t('common.failed')))
    }
  }, [id, navigation, t])

  const confirmDeletePost = useCallback(() => {
    appAlert(t('circlePostDetail.deletePost'), t('circlePostDetail.confirmDeletePost'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.confirm'),
        style: 'destructive',
        onPress: () => {
          void removePost()
        },
      },
    ])
  }, [removePost, t])

  const isOwner = !!item?.userId && !!user?.id && item.userId === user.id
  const canDeleteComment = useCallback(
    (commentId: string) => {
      if (!user?.id) return false
      const target = comments.find((c) => c.id === commentId)
      return !!target?.userId && target.userId === user.id
    },
    [comments, user?.id],
  )

  return (
    <>
      <SharedCirclePostDetailScreen
        t={t}
        item={item}
        loading={loading}
        error={error}
        comments={comments}
        commentsLoading={commentsLoading}
        commentText={commentText}
        onCommentChange={setCommentText}
        onSubmitComment={() => {
          void onSubmitComment()
        }}
        commentSubmitting={commentSubmitting}
        liked={liked}
        onToggleLike={() => {
          void onToggleLike()
        }}
        onDeleteComment={
          isOwner || comments.some((c) => canDeleteComment(c.id))
            ? (commentId) => {
                void onDeleteComment(commentId)
              }
            : undefined
        }
        canDeleteComment={canDeleteComment}
        onDeletePost={isOwner ? confirmDeletePost : undefined}
        onBack={() => navigation.goBack()}
        onRetry={() => {
          void load()
        }}
        colorScheme={resolvedTheme}
      />
      <ErrorToast message={toastError} />
    </>
  )
}
