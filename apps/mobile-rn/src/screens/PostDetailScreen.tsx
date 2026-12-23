// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useReloadKey } from '@ihui/shared/hooks/use-reload-key'
import { useCallback, useEffect, useState } from 'react'
import { useTheme } from '../context/ThemeContext'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi, getComments, getLikeCounts, getPlazaDetail } from '@ihui/api-client'
import { apiFailureToText } from '@ihui/shared/utils'
import { PostDetailScreen as SharedPostDetailScreen, type PostDetailItem } from '@ihui/rn-app'
import { resolveContentCoverUrl } from '../lib/api-asset-url'
import { useI18n } from '../i18n'
import { useRefreshOnFocus } from '../hooks'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { useHostPorts } from '../host/use-host-ports'
import { appAlert } from '../components/BottomPops'
import { CommentPanel } from '../components/CommentPanel'
import ImagePreviewModal from '../components/ImagePreviewModal'
import { selectIsAuthenticated, useAuthStore } from '../stores/auth-store'

type Route = RouteProp<RootStackParamList, 'PostDetail'>
type NavigationProp = NativeStackNavigationProp<RootStackParamList>

function normalizePostImgs(imgs: PostDetailItem['imgs']): PostDetailItem['imgs'] {
  if (typeof imgs === 'string') {
    return imgs
      .split(',')
      .map((url) => url.trim())
      .filter(Boolean)
      .map((url) => resolveContentCoverUrl(url) ?? url)
      .join(',')
  }
  if (Array.isArray(imgs)) {
    return imgs.map((url) => resolveContentCoverUrl(url) ?? url)
  }
  return imgs
}

export function PostDetailScreen() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const route = useRoute<Route>()
  const navigation = useNavigation<NavigationProp>()
  const { id } = route.params
  const isAuthenticated = useAuthStore(selectIsAuthenticated)
  const [post, setPost] = useState<PostDetailItem | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [likePending, setLikePending] = useState(false)
  const [commentVisible, setCommentVisible] = useState(false)
  const [preview, setPreview] = useState<{ urls: string[]; index: number } | null>(null)

  const { reloadKey, reload } = useReloadKey()

  useEffect(() => {
    let cancelled = false
    void (async () => {
      setLoading(true)
      setError('')
      const res = await getPlazaDetail(id)
      if (cancelled) return
      if (res.success) {
        const item = res.data
        // 详情回包不带点赞/评论计数,走既有查询面取真实数;计数取不到不得拖垮详情本身,回落 0。
        const [likeRes, commentRes, likeCheckRes] = await Promise.allSettled([
          getLikeCounts('post', [String(item.id)]),
          getComments({ resourceType: 'post', resourceId: String(item.id), page: 1, pageSize: 1 }),
          isAuthenticated
            ? fetchApi<{ liked: boolean }>(
                `/api/behavior/like/check?topicId=${encodeURIComponent(String(item.id))}&topicType=post`,
              )
            : Promise.resolve(null),
        ])
        if (cancelled) return
        const likes =
          likeRes.status === 'fulfilled' && likeRes.value.success
            ? (likeRes.value.data.find((row) => row.resourceId === String(item.id))?.count ?? 0)
            : 0
        const comments =
          commentRes.status === 'fulfilled' && commentRes.value.success
            ? (commentRes.value.data.total ?? 0)
            : 0
        setPost({
          id: item.id,
          title: item.title,
          content: item.description ?? '',
          author: item.creator ?? t('ranking.anonymous'),
          createdAt: item.createdAt ?? '',
          likes,
          comments,
          liked:
            likeCheckRes.status === 'fulfilled' &&
            likeCheckRes.value?.success &&
            likeCheckRes.value.data.liked === true,
          status: item.status,
          taskStatus: item.taskStatus,
          imgs: normalizePostImgs(item.imgs),
          types: item.types,
          categories: item.categories,
          lowestPrice: item.lowestPrice,
          peakPrice: item.peakPrice,
          contact: item.contact,
          cycle: item.cycle,
          cycleUnit: item.cycleUnit,
          closingTime: item.closingTime,
        })
      } else setError(apiFailureToText(res, t('postDetail.loadFailed')))
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [id, isAuthenticated, t, reloadKey])

  // 回屏即重取(对齐小程序 useDidShow 的每次显示刷新):bump reloadKey 让上面的 effect 重跑
  useRefreshOnFocus(reload)

  const handleLike = useCallback(async (): Promise<void> => {
    if (!post || likePending) return
    if (!isAuthenticated) {
      appAlert('点赞', '请先登录后再点赞', [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('common.login'), onPress: () => navigation.navigate('Login') },
      ])
      return
    }
    const next = !post.liked
    setLikePending(true)
    try {
      const q = `topicId=${encodeURIComponent(String(post.id))}&topicType=post`
      const res = next
        ? await fetchApi<{ liked: boolean }>('/api/behavior/like', {
            method: 'POST',
            body: JSON.stringify({ topicId: String(post.id), topicType: 'post' }),
          })
        : await fetchApi<{ liked: boolean }>(`/api/behavior/like?${q}`, { method: 'DELETE' })
      if (!res.success) throw new Error()
      setPost((prev) =>
        prev
          ? {
              ...prev,
              liked: next,
              likes: Math.max(0, (prev.likes ?? 0) + (next ? 1 : -1)),
            }
          : prev,
      )
    } catch {
      appAlert('点赞', t('common.failed'))
    } finally {
      setLikePending(false)
    }
  }, [isAuthenticated, likePending, navigation, post, t])

  const handleCommentTotal = useCallback((total: number): void => {
    setPost((prev) => (prev ? { ...prev, comments: total } : prev))
  }, [])

  const { onNavigate, onToast } = useHostPorts()

  return (
    <>
      <SharedPostDetailScreen
        t={t}
        item={post}
        loading={loading}
        error={error}
        onRetry={reload}
        onBack={() => navigation.goBack()}
        colorScheme={resolvedTheme}
        onNavigate={onNavigate}
        onToast={onToast}
        actionHandlers={{
          onLike: () => void handleLike(),
          onComment: () => setCommentVisible(true),
        }}
        onPressImage={(urls, index) => setPreview({ urls: [...urls], index })}
      />
      <CommentPanel
        visible={commentVisible}
        onClose={() => setCommentVisible(false)}
        resourceId={String(id)}
        onTotalChange={handleCommentTotal}
      />
      <ImagePreviewModal
        visible={preview !== null}
        source={null}
        sources={(preview?.urls ?? []).map((uri) => ({ uri }))}
        initialIndex={preview?.index ?? 0}
        onClose={() => setPreview(null)}
      />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
