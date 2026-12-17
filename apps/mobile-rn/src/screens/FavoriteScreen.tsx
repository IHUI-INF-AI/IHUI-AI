// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31
/**
 * Favorite 路由(mobile-rn 端 wrapper + 共享模型):收藏列表 —— 本仓收藏页的唯一取数与交互模型。
 *
 * 2026-10-28 跨端重复屏合并:共享层只保留一份 FavoriteScreen,模型与取数集中在下方
 * useFavoriteScreenModel;Favorites 路由与小程序壳都复用这一份,禁止另抄第二套取数/渲染。
 * 2026-12-17 旧 Favorite 路由已并入 Favorites;分类筛选与后端 GET /api/favorites 的
 * resourceType 枚举一一对齐(project/file/doc/post/comment/aiworld/agent),传错类型会 400。
 *
 * 传输层字段名以 packages/api-client/tests/favorites-field-contract.test.ts 锁定的契约为准
 * (后端列叫 resource*,共享视图模型 FavoriteItemRow 叫 target*),只在这一处边界转换。
 */
import { useCallback, useMemo, useState } from 'react'
import { appAlert } from '../components/BottomPops'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { getFavorites } from '@ihui/api-client'
import { AiAskScope, FavoriteScreen as SharedFavoriteScreen } from '@ihui/rn-app'
import type { FavoriteFilterTab, FavoriteItemRow, FavoriteScreenProps } from '@ihui/types'
import { deleteFavorite } from '../api/social'
import { usePaginatedList, useRefreshOnFocus } from '../hooks'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { formatShortDateWithYear } from '../utils/date-utils'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

const PAGE_SIZE = 20

/** 首页主推智能体是固定品牌资源(非 agents 表主键),点击回首页同款对话入口,其余 agent 进详情。 */
const FIXED_ASSISTANT_RESOURCE_ID = 'zhihui-ai-assistant'

/** 共享屏 FavoriteScreen 的完整 props(含 colorScheme);由 Favorites 路由与小程序壳共同使用。 */
export function useFavoriteScreenModel(): FavoriteScreenProps & { onRetry: () => void } {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const [tab, setTab] = useState<FavoriteFilterTab>('all')

  const fetcher = useCallback(
    async (query: { page: number; pageSize: number }) => {
      // 查询参数名按后端 GET /api/favorites 的 schema(favoritesListQuery 只认 resourceType,
      // 传 targetType 会被 zod 丢掉 ⇒ 切了 tab 却拿到全量,页面自己再在内存里过滤都算不上)。
      const apiQuery: { page: number; pageSize: number; resourceType?: string } = {
        page: query.page,
        pageSize: query.pageSize,
      }
      if (tab !== 'all') apiQuery.resourceType = tab
      const res = await getFavorites(apiQuery)
      if (res.success && res.data) {
        // 传输层 resource* → 共享视图模型 target*,只在这一处边界转换
        return {
          success: true as const,
          data: {
            ...res.data,
            list: res.data.list.map((f) => ({
              id: f.id,
              targetId: f.resourceId,
              targetType: f.resourceType,
              title: f.title ?? '',
              cover: null,
              // 展示文本在边界一次成型(原 favorites 屏即此口径):共享屏只渲染字符串
              createdAt: formatShortDateWithYear(f.createdAt),
            })),
          },
        }
      }
      return { success: false as const, error: res.error || t('favorite.loadFailed') }
    },
    [tab, t],
  )

  const { items, loading, refreshing, loadingMore, error, total, refresh, loadMore, removeItem } =
    usePaginatedList<FavoriteItemRow>(fetcher, PAGE_SIZE)
  // 回屏即重取(对齐小程序 useDidShow 的每次显示刷新):走分页 hook 的 refresh,重置分页并重载
  useRefreshOnFocus(refresh)

  const onSelectTab = (next: FavoriteFilterTab) => {
    if (next === tab) return
    // fetcher 依赖 tab,usePaginatedList 会自动重取;不要再调上一次闭包的 refresh 造成双请求竞速
    setTab(next)
  }

  const isItemOpenable = (item: FavoriteItemRow) =>
    item.targetType === 'project' ||
    item.targetType === 'post' ||
    item.targetType === 'aiworld' ||
    item.targetType === 'agent' ||
    item.targetType === 'course' ||
    item.targetType === 'live' ||
    item.targetType === 'article' ||
    item.targetType === 'news' ||
    item.targetType === 'note'

  const onPressItem = (item: FavoriteItemRow) => {
    switch (item.targetType) {
      case 'project':
        navigation.navigate('AiWorkspaceProject', { id: item.targetId })
        break
      case 'aiworld':
        navigation.navigate('AiWorldDetail', { id: item.targetId })
        break
      case 'agent':
        if (item.targetId === FIXED_ASSISTANT_RESOURCE_ID) {
          navigation.navigate('Chat', {})
        } else {
          navigation.navigate('AgentDetail', { id: item.targetId })
        }
        break
      case 'course':
        navigation.navigate('CourseDetail', { id: item.targetId })
        break
      case 'live':
        navigation.navigate('LiveDetail', { id: item.targetId })
        break
      case 'article':
        navigation.navigate('ArticleDetail', { id: item.targetId })
        break
      case 'news':
        navigation.navigate('NewsArticle', { id: item.targetId })
        break
      case 'post':
        navigation.navigate('PostDetail', { id: item.targetId })
        break
      case 'note':
        navigation.navigate('NoteDetail', { id: item.targetId })
        break
      default:
        break
    }
  }

  const onDelete = (item: FavoriteItemRow) => {
    appAlert(t('favorite.deleteTitle'), item.title, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          const res = await deleteFavorite(item.targetType, item.targetId)
          if (res.success) {
            removeItem((i) => i.id === item.id)
          } else {
            appAlert(t('common.failed'), res.error || t('favorite.deleteFailed'))
          }
        },
      },
    ])
  }

  return {
    t,
    items,
    total,
    activeTab: tab,
    onSelectTab,
    loading,
    refreshing,
    loadingMore,
    error,
    onRefresh: refresh,
    onRetry: () => void refresh(),
    onLoadMore: loadMore,
    onDelete,
    onPressItem,
    isItemOpenable,
    onBack: () => navigation.goBack(),
    colorScheme: resolvedTheme,
    hasMore: items.length < total,
    // 收藏空态「去发现」切到底部「社区」主 tab(HomeMain),不再另开旧首页路由。
    onGoDiscover: () => navigation.navigate('Main', { screen: 'HomeMain' }),
  }
}

/** 小程序壳 @rn-shells/FavoriteScreen 的承载出口(与 Favorites 路由同一份模型与共享屏)。 */
export function FavoriteScreen() {
  const model = useFavoriteScreenModel()
  const navigation = useNavigation<NavigationProp>()
  const { t } = useI18n()
  const askScope = useMemo(
    () => ({
      label: t('common.askAi'),
      onAskAi: () =>
        navigation.navigate('Chat', {
          autoSendPrompt: '我在「我的收藏」页遇到空态,帮我判断原因并给出下一步该做什么。',
        }),
    }),
    [navigation, t],
  )
  return (
    <AiAskScope value={askScope}>
      <SharedFavoriteScreen {...model} colorScheme={model.colorScheme} onRetry={model.onRetry} />
    </AiAskScope>
  )
}
