// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 端「话题详情」薄壳 —— 渲染全部委托共享屏
 * `packages/app/src/features/topic-detail/TopicDetailScreen.tsx`,本文件只管平台侧:
 * 路由取参、取数与分页游标、关注翻转与提示(appAlert 平台特有:依赖本端 BottomPops)、
 * 导航落点(CircleCreate / CircleDetail)与主题接线。
 *
 * 数据源与端语义(与收敛前保持一致):
 * - GET /topics/:id(帖子随详情一次性返回,客户端分页 slice,PAGE_SIZE=10)
 * - 关注 POST /circles/topic/:id/follow(翻转 isFollowed ± followerCount,toast 走 appAlert)
 * - 此前本屏自带一份 478 行实现并挂 RN 独占白名单;本轮立共享屏后白名单由发起人统一摘除。
 */
import { useCallback, useEffect, useState } from 'react'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import {
  TopicDetailScreen as SharedTopicDetailScreen,
  type TopicDetailPostView,
  type TopicDetailView,
} from '@ihui/rn-app'
import { appAlert } from '../components/BottomPops'
import { resolveContentCoverUrl } from '../lib/api-asset-url'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { useRefreshOnFocus } from '../hooks'

type Route = RouteProp<RootStackParamList, 'TopicDetail'>
type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/** /topics/:id 响应(对齐 miniapp TopicData;posts 只作分页源,不上屏由共享屏渲染) */
interface TopicApiData extends TopicDetailView {
  posts?: TopicDetailPostView[]
}

const PAGE_SIZE = 10

export function TopicDetailScreen() {
  const { t, locale } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const route = useRoute<Route>()

  const { id } = route.params
  const [topic, setTopic] = useState<TopicApiData>({})
  /**
   * 本屏**没有取数分页**:`/topics/:id` 一次回全部帖子,上拉只是把本地切片放大一屏。
   * 所以不用 usePaginatedList(它会发第二页请求),也不该拿 hasMore/loadingMore/page
   * 三枚 state 去模拟 —— 一个"已展开条数"就够,其余全部派生。
   */
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [following, setFollowing] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await fetchApi<TopicApiData>(`/topics/${encodeURIComponent(id)}`)
      if (res.success && res.data) {
        setTopic({
          ...res.data,
          posts: res.data.posts?.map((post) => ({
            ...post,
            avatar: resolveContentCoverUrl(post.avatar),
            images: post.images
              ?.map((img) => resolveContentCoverUrl(img) ?? img)
              .filter((img): img is string => !!img),
          })),
        })
        setVisibleCount(PAGE_SIZE)
      } else {
        appAlert(t('common.hint'), t('topic.detail.loadFailed'))
      }
    } catch {
      appAlert(t('common.hint'), t('topic.detail.loadFailed'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [id, t])

  useEffect(() => {
    void load()
  }, [load])

  // 回屏即重取(对齐小程序 useDidShow 的每次显示刷新;首次挂载由上面的 useEffect 负责)
  useRefreshOnFocus(load)

  const onRefresh = useCallback(() => {
    setRefreshing(true)
    void load()
  }, [load])

  /** 本地上拉 = 把切片再放大一屏,同步完成,没有"加载中"可显示 */
  const onLoadMore = useCallback(() => {
    setVisibleCount((n) => n + PAGE_SIZE)
  }, [])

  const allPosts = topic.posts ?? []
  const displayPosts = allPosts.slice(0, visibleCount)
  const hasMore = visibleCount < allPosts.length

  const onFollow = useCallback(async () => {
    if (!id || following) return
    setFollowing(true)
    try {
      const res = await fetchApi(`/circles/topic/${encodeURIComponent(id)}/follow`, {
        method: 'POST',
        body: JSON.stringify({}),
      })
      if (res.success) {
        setTopic((prev) => ({
          ...prev,
          isFollowed: !prev.isFollowed,
          followerCount: (prev.followerCount ?? 0) + (prev.isFollowed ? -1 : 1),
        }))
        appAlert(
          t('common.hint'),
          topic.isFollowed ? t('topic.detail.unfollowed') : t('topic.detail.followSuccess'),
        )
      } else {
        appAlert(t('common.hint'), t('topic.detail.followFailed'))
      }
    } catch {
      appAlert(t('common.hint'), t('topic.detail.followFailed'))
    } finally {
      setFollowing(false)
    }
  }, [id, following, topic.isFollowed, t])

  const goPublish = useCallback(() => {
    navigation.navigate('CircleCreate', { topicId: id, topicName: topic.name ?? '' })
  }, [navigation, id, topic.name])

  const goPost = useCallback(
    (postId: string) => navigation.navigate('CircleDetail', { id: postId }),
    [navigation],
  )

  return (
    <SharedTopicDetailScreen
      t={t}
      colorScheme={resolvedTheme}
      locale={locale}
      topic={topic}
      posts={displayPosts}
      loading={loading}
      refreshing={refreshing}
      loadingMore={false}
      hasMore={hasMore}
      followBusy={following}
      onBack={() => navigation.goBack()}
      onFollow={() => void onFollow()}
      onPublish={goPublish}
      onPostPress={goPost}
      onLoadMore={onLoadMore}
      onRefresh={onRefresh}
    />
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
