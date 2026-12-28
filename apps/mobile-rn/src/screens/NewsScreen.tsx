// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * NewsScreen AI资讯页(mobile-rn 端 wrapper)
 *
 * 保留 RN 特定逻辑: 导航/抽屉/浮层/底栏/已读持久化;数据与行为(搜索防抖/分类/参数构造/置顶)
 * 全部消费 @ihui/shared 跨端共享实现(Web 资讯页同一份)
 * 主 UI 委托给 @ihui/rn-app SquareScreen 共享组件
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { StyleSheet, View, type FlatList, type ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import {
  deleteConversation,
  getNews,
  getNewsCategories,
  getPinnedNewsArticles,
  listConversations,
} from '@ihui/api-client'
import { apiFailureToText, toUserFriendlyMessage } from '@ihui/shared/utils'
import { buildSiteShareUrl } from '@ihui/shared/share'
import { navigateRoot, type RootNav } from '../navigation/navigate-root'
import { tokens } from '../theme/active-tokens'
import { toDrawerConversationItem } from '../lib/conversation-drawer-item'
import Drawer, { type DrawerConversationItem, type DrawerTab } from '../components/Drawer'
import { FloatBox, type FloatBoxType } from '../components/FloatBox'
import { NavBar, type NavBarAction } from '../components/NavBar'
import { LayoutGrid } from 'lucide-react-native'
import { PanelLeftRounded } from '../components/PanelLeftRounded'
// 底部导航(对齐三端统一 5 主 Tab,NewsScreen 对应「资讯」Tab)
import TabBar, { type TabBarKey } from '../components/TabBar'
import { tabBarScrollReserve } from '../components/TabBar.styles'
import { useAuth } from '../context/AuthContext'
import { useI18n } from '../i18n'
import { usePaginatedList } from '@ihui/shared/hooks/use-paginated-list'
import { rnSpacing, rnSpacingFor } from '@ihui/design-tokens'
import { useNewsFeed } from '@ihui/shared/hooks/use-news-feed'
import { useNewsIntelligence } from '@ihui/shared/hooks/use-news-intelligence'
import { useNewsFavorites, useNewsFavoritesFeed } from '@ihui/shared/hooks/use-news-favorites'
import { useNewsReadIds } from '@ihui/shared/hooks/use-news-read-ids'
import {
  buildNewsCategoryOptions,
  NEWS_PAGE_SIZE,
  normalizeNewsArticleList,
  normalizeNewsCategories,
  pickPinnedNewsArticle,
  toArticleListItem,
  type NewsChannelId,
  type NewsListArticle,
  type NewsNormalizedCategory,
} from '@ihui/shared/news'
import { FREE_RESOURCE_URL } from '../constants/links'
import { useTheme } from '../context/ThemeContext'
import { NewsAnswerCard } from '@ihui/rn-app/features/NewsAnswerCard'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { navigateDrawerTab, navigateTabBar, type MainStackParamList } from '../navigation/tab-utils'
import {
  ArticleListScreen as SharedArticleListScreen,
  BarHaloBlurTarget,
  CategoryMenu,
  NewsAgentBoard,
  NewsChannelBar,
  NewsDailyBoard,
  NewsDeskHeader,
  NewsEngineBoard,
  NewsFreeTokensBoard,
  NewsHotBoard,
  NewsLeaderboardBoard,
  NewsResetsBoard,
  NewsStoriesBoard,
  NewsSubscriptionsBoard,
  NewsTopicsBoard,
  NewsTrendPanel,
  type NewsDeskView,
} from '@ihui/rn-app'
import type { ArticleListItem, CategoryItem } from '@ihui/types'
import { NavChrome, NAV_CHROME_OVERLAY_HEIGHT } from '../components/NavChrome'
import { useShare } from '../share/share-service'
import { NEWS_LOCAL_STORAGE } from '../lib/news-storage'
import { resolveContentCoverUrl } from '../lib/api-asset-url'

import { copyText } from '../lib/clipboard-copy'
type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/**
 * 资讯条目分页不再在本文件声明形状:`getNews`(@ihui/api-client)的返回面就是
 * `ApiResult<PageData<News>>`,再写一份 `KnowledgePage` 只会造出第二套真相(§0.6)。
 */
interface FloatBoxState {
  visible: boolean
  type: FloatBoxType
  message: string
}

const FLOAT_BOX_DEFAULT: FloatBoxState = { visible: false, type: 'info', message: '' }

const NEWS_DESK_VIEWS: readonly NewsDeskView[] = [
  'feed',
  'hot',
  'stories',
  'topics',
  'sources',
  'resets',
  'agent',
  'leaderboard',
  'daily',
  'freeTokens',
  'favorites',
  'subscriptions',
]

/** 深链/通知可带 `?desk=agent|leaderboard|sources|resets|stories|topics|daily|hot|feed|favorites|subscriptions` 直达情报台视图，非法值回落默认资讯流。 */
function normalizeDeskView(value: unknown): NewsDeskView {
  return typeof value === 'string' && (NEWS_DESK_VIEWS as readonly string[]).includes(value)
    ? (value as NewsDeskView)
    : 'feed'
}

/**
 * 资讯列表的搜索防抖(300ms)/分类筛选/参数构造/条目归一/置顶挑选/已读集合全部来自跨端共享层
 * (`@ihui/shared/hooks/use-news-feed` + `@ihui/shared/news`),与 Web `/news` 是同一份实现:
 * - 搜索键只认后端 `articlesQuerySchema` 认的 `search`(此前这里发 `keyword` 被 Zod 静默剥掉 ⇒ 搜索失效);
 * - 分类 chips 由 `GET /api/news/categories` 驱动(端内不再硬编码);
 * - 置顶只认 `/api/news/articles/pinned` 实回,不再「置顶为空拿首条顶替」。
 */

export default function NewsScreenWrapper() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const { user } = useAuth()
  const share = useShare()
  const navigation = useNavigation<NavigationProp>()
  const route = useRoute<RouteProp<MainStackParamList, 'NewsMain'>>()
  const rootNav = navigation.getParent<RootNav>()
  // 悬浮 TabBar 让位(2026-10-16):内容滚到底部时仍完整露在胶囊之上,可继续滚到玻璃底下
  const insets = useSafeAreaInsets()

  /** 底部 Tab 切换(对齐原 customTabBar 5 主 Tab;News 为 RootStack 独立路由) */
  const handleTabChange = (key: TabBarKey): void => {
    navigateTabBar(navigation, key, 'news')
  }

  /** 列表状态(items/loading/refreshing/loadingMore/error/page/hasMore)统一由 usePaginatedList 持有 */
  /** 分类选项数据源:`news_categories` 表实回(「全部」由 buildNewsCategoryOptions 统一合成在最前) */
  const [categories, setCategories] = useState<readonly NewsNormalizedCategory[]>([])
  /**
   * 搜索输入 / 防抖生效词 / 频道 / 分类筛选 / 请求参数:与 Web 资讯页共用同一个跨端状态 hook。
   * 频道（默认「精选」）与 Web /news 的 ?channel= 同一口径，频道→筛选参数唯一源在 @ihui/shared/news。
   */
  const feed = useNewsFeed({
    initialChannel: route.params?.channel,
    categories,
  })
  /** 资讯情报台(统计/热点/日报):跨端共享 Hook,Web /news 同一份取数与归一 */
  const intel = useNewsIntelligence()
  const [deskView, setDeskView] = useState<NewsDeskView>(() =>
    normalizeDeskView(route.params?.desk),
  )
  /** 深链/通知带 ?desk=daily|hot|feed|favorites 直达对应视图；手动切视图后参数不变不会被拉回。 */
  useEffect(() => {
    setDeskView(normalizeDeskView(route.params?.desk))
  }, [route.params?.desk])
  /** 深链/通知带 ?channel=paper|first-party 等直达频道（与 Web /news?channel= 同口径，非法值回落「精选」）。 */
  const routeChannel = typeof route.params?.channel === 'string' ? route.params.channel.trim() : ''
  const appliedChannelRef = useRef(routeChannel)
  useEffect(() => {
    if (appliedChannelRef.current === routeChannel) return
    appliedChannelRef.current = routeChannel
    if (!routeChannel) return
    setDeskView('feed')
    feed.selectChannel(routeChannel)
  }, [routeChannel, feed.selectChannel])
  /** 深链/通知带 ?q=<搜索词> 直达搜索态：情报直答卡片与资讯列表同步生效。 */
  const submitSearchRef = useRef(feed.submitSearch)
  submitSearchRef.current = feed.submitSearch
  useEffect(() => {
    const raw = typeof route.params?.q === 'string' ? route.params.q.trim().slice(0, 80) : ''
    if (!raw) return
    setDeskView('feed')
    submitSearchRef.current(raw)
  }, [route.params?.q])
  /** 已读/收藏 id(显式注入共享屏,屏内不碰存储;本端适配器落 AsyncStorage,与 Web 共用同一套共享 hook) */
  const { readIds, markRead } = useNewsReadIds(NEWS_LOCAL_STORAGE)
  const favorites = useNewsFavorites(NEWS_LOCAL_STORAGE, { accountId: user?.id ?? null })
  /** 仅进入「我的收藏」视图才按收藏 id 批量拉文章(平时不额外消耗接口) */
  const favoriteFeedIds = useMemo(
    () => (deskView === 'favorites' ? favorites.favoriteIds : []),
    [deskView, favorites.favoriteIds],
  )
  const favoritesFeed = useNewsFavoritesFeed(favoriteFeedIds)
  /** 置顶资讯(只认 /api/news/articles/pinned 实回,与 Web 侧栏同源) */
  const [pinnedArticles, setPinnedArticles] = useState<NewsListArticle[]>([])

  const [floatBox, setFloatBox] = useState<FloatBoxState>(FLOAT_BOX_DEFAULT)
  /** 顶栏分类呼出钮弹层显隐:复用项目统一 CategoryMenu 面板,顶栏只留 LayoutGrid 图标。 */
  const [categoryVisible, setCategoryVisible] = useState(false)
  const [drawerVisible, setDrawerVisible] = useState(false)
  const [drawerConversations, setDrawerConversations] = useState<DrawerConversationItem[]>([])
  const [drawerConversationsLoaded, setDrawerConversationsLoaded] = useState(false)
  /** 资讯列表 ref(共享 ArticleListScreen 通过 onListRef 暴露,用于返回顶部 scrollToOffset) */
  const listRef = useRef<FlatList<ArticleListItem> | null>(null)
  // 底栏透明区真背景模糊(2026-12-19 李总「底部透内容要有模糊啊」):列表整块作取样目标,
  // 底栏 TabBar 采这一块;代次只 bump 前两次,够 BlurView 绑上宿主。
  const blurRef = useRef<View | null>(null)
  const [blurVersion, setBlurVersion] = useState(0)
  const onBlurReady = useCallback(() => setBlurVersion((v) => (v < 2 ? v + 1 : v)), [])

  const showFloat = useCallback((message: string, type: FloatBoxType = 'info') => {
    setFloatBox({ visible: true, type, message })
  }, [])

  const hideFloat = useCallback(() => {
    setFloatBox((prev) => ({ ...prev, visible: false }))
  }, [])

  const loadDrawerConversations = useCallback(async () => {
    if (!user) return
    try {
      const res = await listConversations({ page: 1, pageSize: 20 })
      if (res.success) {
        const list: DrawerConversationItem[] = res.data.conversations.map((c) =>
          toDrawerConversationItem(c, t('plaza.index.untitledConv')),
        )
        setDrawerConversations(list)
      } else {
        setDrawerConversations([])
      }
    } catch {
      setDrawerConversations([])
    } finally {
      setDrawerConversationsLoaded(true)
    }
  }, [user, t])

  useEffect(() => {
    if (drawerVisible && !drawerConversationsLoaded && user) {
      void loadDrawerConversations()
    }
  }, [drawerVisible, drawerConversationsLoaded, user, loadDrawerConversations])

  const handleDrawerNavigate = useCallback(
    (tab: DrawerTab) => {
      setDrawerVisible(false)
      if (tab === 'square') {
        navigateRoot(rootNav, 'Plaza')
        return
      }
      if (tab === 'share') return // 已在 AI资讯页,仅收起抽屉
      navigateDrawerTab(rootNav, tab)
    },
    [rootNav],
  )

  const handleDrawerNavigateCompany = useCallback(() => {
    setDrawerVisible(false)
    navigateRoot(rootNav, 'Distribution')
  }, [rootNav])

  const handleDrawerClaimFree = useCallback(() => {
    setDrawerVisible(false)
    try {
      copyText(FREE_RESOURCE_URL)
      showFloat(t('aiAssistant.copyOkToast'), 'success')
    } catch {
      showFloat(t('profile.copyFailRetry'), 'warning')
    }
  }, [showFloat, t])

  const handleDrawerCreateNewChat = useCallback(() => {
    setDrawerVisible(false)
    rootNav?.navigate('Main', { screen: 'AiMain' })
  }, [rootNav])

  const handleDrawerSelectConversation = useCallback(
    (id: string) => {
      setDrawerVisible(false)
      const conv = drawerConversations.find((c) => c.id === id)
      rootNav?.navigate('Chat', {
        conversationId: id,
        title: conv?.title,
        modelName: conv?.modelConfig?.name,
      } as never)
    },
    [rootNav, drawerConversations],
  )

  const handleDrawerDeleteConversation = useCallback(
    (id: string) => {
      const snapshot = drawerConversations
      setDrawerConversations((prev) => prev.filter((c) => c.id !== id))
      void (async () => {
        const res = await deleteConversation(id)
        if (!res.success) {
          setDrawerConversations(snapshot)
          showFloat(t('profile.delFailedRetry'), 'warning')
        } else {
          showFloat(t('plaza.index.delOk'), 'success')
        }
      })()
    },
    [drawerConversations, showFloat, t],
  )

  const handleDrawerOpenSettings = useCallback(() => {
    setDrawerVisible(false)
    navigateRoot(rootNav, 'Settings')
  }, [rootNav])

  const handleDrawerOpenMessages = useCallback(() => {
    setDrawerVisible(false)
    navigateRoot(rootNav, 'MessageCenter')
  }, [rootNav])

  const handleDrawerGoHome = useCallback(() => {
    setDrawerVisible(false)
    rootNav?.navigate('Main', { screen: 'HomeMain' })
  }, [rootNav])

  const drawerUser = useMemo(
    () => ({
      avatar: resolveContentCoverUrl(user?.avatar),
      nickname: user?.nickname ?? user?.username ?? t('profile.notLoggedIn'),
      level: ((user as { isVip?: boolean } | null)?.isVip ? 'vip' : 'normal') as 'vip' | 'normal',
    }),
    [user, t],
  )

  const leftActions = useMemo<ReadonlyArray<NavBarAction>>(
    () => [
      {
        icon: PanelLeftRounded,
        a11yLabel: t('common.menu'),
        onPress: () => setDrawerVisible(true),
      },
    ],
    [t],
  )

  // 顶栏动作只留统一的 LayoutGrid 分类呼出图标;分享入口下放到每条资讯卡片各自承担
  const rightActions = useMemo<ReadonlyArray<NavBarAction>>(
    () => [
      {
        icon: LayoutGrid,
        a11yLabel: t('plaza.index.navCategory'),
        onPress: () => setCategoryVisible(true),
      },
    ],
    [t],
  )

  /**
   * 取一页资讯。分类与生效搜索词进依赖(经共享 hook 的 queryFor) —— 换分类/换词/输入停顿 300ms 后
   * hook 自动重取首屏(替换语义),不再手工 setLoading(true) + setItems([]) + setPage(1)。
   * 请求参数由 `@ihui/shared/news` 的 buildNewsArticlesQuery 统一构造:只发后端认的
   * page/pageSize/categoryId/search,绝不再发 keyword。
   */
  const fetcher = useCallback(
    async (q: { page: number; pageSize: number }) => {
      try {
        // 资讯域:`GET /api/news/articles`(news_articles 表),与 Web 同一端点封装 getNews。
        const res = await getNews(feed.queryFor(q.page, q.pageSize))
        if (!res.success || !res.data) {
          return {
            success: false as const,
            error: apiFailureToText(res, t('chat.notes.loadFailShort')),
          }
        }
        const rows: ArticleListItem[] = normalizeNewsArticleList(res.data.list).map((article) =>
          toArticleListItem(article, {
            anonymousAuthor: t('news.anonAuthor'),
            resolveCoverUrl: resolveContentCoverUrl,
          }),
        )
        return { success: true as const, data: rows }
      } catch (e: unknown) {
        const detail = e instanceof Error ? e.message : typeof e === 'string' ? e : ''
        return {
          success: false as const,
          error: detail.trim() ? toUserFriendlyMessage(e) : t('news.netFail'),
        }
      }
    },
    [feed.queryFor, t],
  )

  const list = usePaginatedList<ArticleListItem>(fetcher, NEWS_PAGE_SIZE, {
    dedupeBy: (item) => item.id,
  })
  /** 只看未读：与 Web 资讯页同一口径（客户端过滤当前已加载页，不额外打接口） */
  const unreadCount = useMemo(
    () => list.items.filter((item) => !readIds.includes(item.id)).length,
    [list.items, readIds],
  )
  const visibleItems = useMemo(
    () => (feed.onlyUnread ? list.items.filter((item) => !readIds.includes(item.id)) : list.items),
    [list.items, feed.onlyUnread, readIds],
  )

  /**
   * 分类 chips 取源头(GET /api/news/categories → news_categories 表,按 sort 升序),走 api-client 统一端点。
   * 失效方向:取不到 ⇒ 只留「全部」一枚,与 web 同口径;绝不拿端内硬编码那一组顶上。
   */
  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const res = await getNewsCategories()
        if (cancelled || !res.success || !res.data) return
        setCategories(normalizeNewsCategories(res.data.list))
      } catch {
        // 静默降级:分类拉取失败只留「全部」
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  /** 置顶资讯:与 Web 侧栏同走 /api/news/articles/pinned,不再从列表里挑或拿首条冒充 */
  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const res = await getPinnedNewsArticles()
        if (cancelled || !res.success || !res.data) return
        setPinnedArticles(normalizeNewsArticleList(res.data.list))
      } catch {
        // 置顶非关键路径:失败则不显示置顶卡
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const handleItemClick = useCallback(
    (item: ArticleListItem) => {
      // 已读态:乐观更新 + 落 AsyncStorage(共享 hook 负责幂等追加与存储键)
      markRead(item.id)
      // 列表与详情同域(news_articles)后才能真打开:web 资讯列表项跳 `/news/${id}`,RN 等价路由 = NewsArticle。
      rootNav?.navigate('NewsArticle', { id: item.id })
    },
    [markRead, rootNav],
  )

  /** 分类选项(含「全部」在最前):与 Web 共用 buildNewsCategoryOptions,端内不再自拼「全部」 */
  const categoriesForShared = useMemo<CategoryItem[]>(
    () => buildNewsCategoryOptions(categories, t('home.matAll')),
    [categories, t],
  )

  /** 置顶条目:只认置顶接口实回的 isPinned 行,取第一条;没有就为空(与 Web 同口径) */
  const pinnedItem = useMemo<ArticleListItem | null>(() => {
    const hit = pickPinnedNewsArticle(pinnedArticles)
    return hit
      ? toArticleListItem(hit, {
          anonymousAuthor: t('news.anonAuthor'),
          resolveCoverUrl: resolveContentCoverUrl,
        })
      : null
  }, [pinnedArticles, t])

  /** 收藏条目:共享 hook 回传的已发布文章 → 共享文章列表项(与资讯流同一转换函数) */
  const favoriteItems = useMemo<ArticleListItem[]>(
    () =>
      favoritesFeed.items.map((article) =>
        toArticleListItem(article, {
          anonymousAuthor: t('news.anonAuthor'),
          resolveCoverUrl: resolveContentCoverUrl,
        }),
      ),
    [favoritesFeed.items, t],
  )

  /** 返回顶部(对齐 Uniapp backToTop → pageScrollTo,RN 端用列表 ref scrollToOffset) */
  const handleBackToTop = useCallback(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: true })
  }, [])

  /** 频道条切换（与 Web NewsChannelBar 同语义）：切回资讯流，主题/分类清理由共享 hook 统一承担 */
  const handleSelectChannel = useCallback(
    (next: NewsChannelId) => {
      setDeskView('feed')
      feed.selectChannel(next)
    },
    [feed.selectChannel],
  )
  /** 另选主题：频道自带主题（模型/论文等）时退出到「全部」，避免频道高亮与实际筛选不一致（与 Web 一致） */
  const handleSelectTopic = useCallback(
    (slug: string | null) => {
      feed.selectTopic(slug)
      if (slug && feed.channelSpec.topic) feed.setChannel('all')
    },
    [feed.selectTopic, feed.setChannel, feed.channelSpec.topic],
  )

  const deskHeader = (
    <>
      <NewsChannelBar
        t={t}
        colorScheme={resolvedTheme}
        active={feed.channel}
        onChange={handleSelectChannel}
      />
      <NewsDeskHeader
        t={t}
        colorScheme={resolvedTheme}
        intel={intel.data}
        view={deskView}
        onChangeView={setDeskView}
        sort={feed.sort}
        onToggleSort={() => feed.setSort(feed.sort === 'score' ? 'latest' : 'score')}
        topic={feed.topic || null}
        onSelectTopic={handleSelectTopic}
        onlyUnread={feed.onlyUnread}
        onToggleOnlyUnread={() => feed.setOnlyUnread(!feed.onlyUnread)}
        unreadCount={unreadCount}
      />
    </>
  )

  const handleOpenArticle = useCallback(
    (id: string) => {
      rootNav?.navigate('NewsArticle', { id })
    },
    [rootNav],
  )

  /** 搜索态在资讯流头部追加「情报直答」,与 Web 搜索态同一共享 Hook/后端接口；非搜索态展示 7 日趋势 */
  const feedListHeader = (
    <>
      {deskHeader}
      {!feed.search.trim() ? (
        <View style={styles.trendWrap}>
          <NewsTrendPanel
            t={t}
            colorScheme={resolvedTheme}
            onSelectTopic={(slug) => {
              setDeskView('feed')
              handleSelectTopic(slug)
            }}
          />
        </View>
      ) : null}
      {feed.search.trim() ? (
        <View style={styles.answerCardWrap}>
          <NewsAnswerCard
            t={t}
            query={feed.search}
            colorScheme={resolvedTheme}
            onOpenArticle={handleOpenArticle}
            onAsk={(next) => {
              setDeskView('feed')
              feed.submitSearch(next)
            }}
          />
        </View>
      ) : null}
    </>
  )

  return (
    <View style={styles.container}>
      {/* 正文取样容器:底栏透明区真背景模糊采这一块(自身不含任何 halo,不会自糊) */}
      <BarHaloBlurTarget targetRef={blurRef} onReady={onBlurReady} style={StyleSheet.absoluteFill}>
        {deskView === 'feed' ? (
          <SharedArticleListScreen
            t={t}
            onRetry={() => {
              list.refresh()
              intel.refresh()
            }}
            onToast={(msg) => showFloat(msg, 'error')}
            colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
            items={visibleItems}
            loading={list.loading}
            refreshing={list.refreshing}
            error={list.error}
            keyword={feed.searchText}
            onKeywordChange={feed.setSearchText}
            onSearch={() => feed.submitSearch()}
            searchPlaceholder={t('common.searchPlaceholder')}
            categories={categoriesForShared}
            selectedCategory={feed.categoryId}
            onSelectCategory={feed.selectCategory}
            pinnedItem={pinnedItem}
            readIds={readIds}
            onRefresh={() => {
              list.refresh()
              intel.refresh()
            }}
            onEndReached={list.loadMore}
            onPressItem={handleItemClick}
            onPressArticleId={handleOpenArticle}
            onShareItem={(item) => {
              void share({
                title: item.title,
                text: item.summary || undefined,
                url: buildSiteShareUrl(`/news/${encodeURIComponent(String(item.id))}`),
              })
            }}
            favoriteIds={favorites.favoriteIds}
            onToggleFavorite={(item) => favorites.toggleFavorite(String(item.id))}
            onBack={() => navigation.goBack()}
            showBackTop={true}
            onBackToTop={handleBackToTop}
            onListRef={(ref) => {
              listRef.current = ref as FlatList<ArticleListItem> | null
            }}
            hideHeader
            contentTopPadding={NAV_CHROME_OVERLAY_HEIGHT}
            contentBottomPadding={tabBarScrollReserve(insets.bottom)}
            noMore={!list.hasMore}
            emptyTitle={feed.onlyUnread ? t('newsDesk.unreadEmptyTitle') : undefined}
            emptyDesc={feed.onlyUnread ? t('newsDesk.unreadEmptyHint') : undefined}
            listHeader={feedListHeader}
          />
        ) : deskView === 'favorites' ? (
          <SharedArticleListScreen
            t={t}
            onRetry={favoritesFeed.refresh}
            onToast={(msg) => showFloat(msg, 'error')}
            colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
            items={favoriteItems}
            loading={favoritesFeed.isLoading}
            refreshing={false}
            error={favoritesFeed.error ? t('newsDesk.favoritesLoadFailed') : ''}
            onRefresh={favoritesFeed.refresh}
            onPressItem={handleItemClick}
            onPressArticleId={handleOpenArticle}
            onBack={() => navigation.goBack()}
            readIds={readIds}
            favoriteIds={favorites.favoriteIds}
            onToggleFavorite={(item) => favorites.toggleFavorite(String(item.id))}
            showBackTop={true}
            onBackToTop={handleBackToTop}
            hideHeader
            contentTopPadding={NAV_CHROME_OVERLAY_HEIGHT}
            contentBottomPadding={tabBarScrollReserve(insets.bottom)}
            listHeader={deskHeader}
            emptyTitle={t('newsDesk.favoritesEmpty')}
            emptyDesc={t('newsDesk.favoritesEmptyHint')}
            hideEmptyAction
          />
        ) : deskView === 'stories' ? (
          <View
            style={[
              styles.boardWrap,
              {
                paddingTop: NAV_CHROME_OVERLAY_HEIGHT,
                paddingBottom: tabBarScrollReserve(insets.bottom),
              },
            ]}
          >
            <NewsStoriesBoard
              t={t}
              colorScheme={resolvedTheme}
              header={deskHeader}
              onOpenArticle={handleOpenArticle}
            />
          </View>
        ) : deskView === 'topics' ? (
          <View
            style={[
              styles.boardWrap,
              {
                paddingTop: NAV_CHROME_OVERLAY_HEIGHT,
                paddingBottom: tabBarScrollReserve(insets.bottom),
              },
            ]}
          >
            <NewsTopicsBoard
              t={t}
              colorScheme={resolvedTheme}
              header={deskHeader}
              onOpenArticle={handleOpenArticle}
              onSelectTopic={(slug) => {
                setDeskView('feed')
                handleSelectTopic(slug)
              }}
            />
          </View>
        ) : deskView === 'sources' ? (
          <View
            style={[
              styles.boardWrap,
              {
                paddingTop: NAV_CHROME_OVERLAY_HEIGHT,
                paddingBottom: tabBarScrollReserve(insets.bottom),
              },
            ]}
          >
            <NewsEngineBoard t={t} colorScheme={resolvedTheme} header={deskHeader} />
          </View>
        ) : deskView === 'resets' ? (
          <View
            style={[
              styles.boardWrap,
              {
                paddingTop: NAV_CHROME_OVERLAY_HEIGHT,
                paddingBottom: tabBarScrollReserve(insets.bottom),
              },
            ]}
          >
            <NewsResetsBoard t={t} colorScheme={resolvedTheme} header={deskHeader} />
          </View>
        ) : deskView === 'agent' ? (
          <View
            style={[
              styles.boardWrap,
              {
                paddingTop: NAV_CHROME_OVERLAY_HEIGHT,
                paddingBottom: tabBarScrollReserve(insets.bottom),
              },
            ]}
          >
            <NewsAgentBoard
              t={t}
              colorScheme={resolvedTheme}
              header={deskHeader}
              onCopy={(text) => copyText(text)}
            />
          </View>
        ) : deskView === 'leaderboard' ? (
          <View
            style={[
              styles.boardWrap,
              {
                paddingTop: NAV_CHROME_OVERLAY_HEIGHT,
                paddingBottom: tabBarScrollReserve(insets.bottom),
              },
            ]}
          >
            <NewsLeaderboardBoard t={t} colorScheme={resolvedTheme} header={deskHeader} />
          </View>
        ) : deskView === 'freeTokens' ? (
          <View
            style={[
              styles.boardWrap,
              {
                paddingTop: NAV_CHROME_OVERLAY_HEIGHT,
                paddingBottom: tabBarScrollReserve(insets.bottom),
              },
            ]}
          >
            <NewsFreeTokensBoard t={t} colorScheme={resolvedTheme} header={deskHeader} />
          </View>
        ) : deskView === 'subscriptions' ? (
          <View
            style={[
              styles.boardWrap,
              {
                paddingTop: NAV_CHROME_OVERLAY_HEIGHT,
                paddingBottom: tabBarScrollReserve(insets.bottom),
              },
            ]}
          >
            <NewsSubscriptionsBoard
              t={t}
              colorScheme={resolvedTheme}
              header={deskHeader}
              onCopy={(text) => copyText(text)}
            />
          </View>
        ) : (
          <View
            style={[
              styles.boardWrap,
              {
                paddingTop: NAV_CHROME_OVERLAY_HEIGHT,
                paddingBottom: tabBarScrollReserve(insets.bottom),
              },
            ]}
          >
            {deskView === 'hot' ? (
              <NewsHotBoard
                t={t}
                colorScheme={resolvedTheme}
                topics={intel.data.hotTopics}
                onOpenArticle={handleOpenArticle}
                header={deskHeader}
              />
            ) : (
              <NewsDailyBoard
                t={t}
                colorScheme={resolvedTheme}
                header={deskHeader}
                initialKind={route.params?.kind}
                initialPeriod={route.params?.period}
                onCopyLink={(url) => {
                  const ok = copyText(url)
                  showFloat(
                    ok ? t('newsDesk.copiedLink') : t('profile.copyFailRetry'),
                    ok ? 'success' : 'warning',
                  )
                  return ok
                }}
                onCopyReport={(markdown) => {
                  const ok = copyText(markdown)
                  showFloat(
                    ok ? t('newsDesk.copiedReport') : t('profile.copyFailRetry'),
                    ok ? 'success' : 'warning',
                  )
                  return ok
                }}
              />
            )}
          </View>
        )}
        <FloatBox
          visible={floatBox.visible}
          type={floatBox.type}
          message={floatBox.message}
          onHide={hideFloat}
        />
        <Drawer
          visible={drawerVisible}
          onClose={() => setDrawerVisible(false)}
          user={drawerUser}
          conversations={drawerConversations}
          onNavigate={handleDrawerNavigate}
          onNavigateCompany={handleDrawerNavigateCompany}
          onClaimFree={handleDrawerClaimFree}
          onCreateNewChat={handleDrawerCreateNewChat}
          onSelectConversation={handleDrawerSelectConversation}
          onDeleteConversation={handleDrawerDeleteConversation}
          onOpenSettings={handleDrawerOpenSettings}
          onOpenMessages={handleDrawerOpenMessages}
          onGoHome={handleDrawerGoHome}
        />
      </BarHaloBlurTarget>
      <View style={{ flex: 1 }} pointerEvents="none" />
      <NavChrome overlay>
        <NavBar
          title={t('news.title')}
          leftActions={leftActions}
          rightActions={rightActions}
          // 同 PlazaScreen:根 tab 传 onBack 会与抽屉菜单键并列成两条返回键
        />
      </NavChrome>
      {/* 项目统一分类面板:由顶栏 LayoutGrid 图标受控呼出,不再在顶栏塞「全部」胶囊。 */}
      <CategoryMenu
        items={categoriesForShared}
        selectedId={feed.categoryId}
        onSelect={feed.selectCategory}
        colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
        visible={categoryVisible}
        onVisibleChange={setCategoryVisible}
        hideTrigger
        panelTitle={t('plaza.index.navCategory')}
        testID="news-category-bar"
      />
      {/* 底部导航(对齐原 customTabBar 5 主 Tab) */}
      <TabBar
        activeTab="news"
        onChange={handleTabChange}
        docked
        blurTarget={blurRef}
        blurVersion={blurVersion}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: tokens.surface.bg,
  } as ViewStyle,
  boardWrap: {
    flex: 1,
    paddingHorizontal: rnSpacingFor.pagePadX,
  } as ViewStyle,
  answerCardWrap: {
    marginTop: rnSpacing.sm,
  } as ViewStyle,
  trendWrap: {
    marginTop: rnSpacing.xs,
  } as ViewStyle,
})

/** RootNavigator 默认导入 NewsScreenWrapper(具名导出 NewsScreen 保持兼容,见上) */
export { NewsScreenWrapper as NewsScreen }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
