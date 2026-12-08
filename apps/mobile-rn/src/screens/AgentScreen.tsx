// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native'
import { appAlert } from '../components/BottomPops'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BlurTargetView, backdropSourceFor } from '@/platform/blur'
import Clipboard from '@react-native-clipboard/clipboard'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { navigateDrawerTab } from '../navigation/tab-utils'
import {
  deleteConversation,
  fetchApi,
  getAgentCategories,
  getAgentDetail,
  getAgentUseHistory,
  getAgents,
  getAiModels,
  getTokenBalance,
  listConversations,
  type Agent,
  type AgentCategoryItem,
  type AiModel,
  type ConversationDetail,
} from '@ihui/api-client'
import { apiFailureToText, toFriendlyOr } from '@ihui/shared/utils'
import { publicModelLabel, resolveModelVendorAsset } from '@ihui/shared/model-vendor'
import { AgentScreen as SharedAgentScreen, type AgentScreenItem } from '@ihui/rn-app'
import { tokens } from '../theme/active-tokens'
// 头像等站内相对路径必须拼到 Web 底座才可渲染:直接传相对路径 RN <Image> 静默为空,呈现白块
// (见 lib/web-asset-url.ts 头注)。小程序侧同一含义走 @/utils/web-asset-url。
import { resolveWebAssetUrl } from '../lib/web-asset-url'
import Carousel from '../components/Carousel'
import Drawer, {
  type DrawerConversationItem,
  type DrawerExtraMenu,
  type DrawerTab,
} from '../components/Drawer'
import FloatBox, { type FloatBoxType } from '../components/FloatBox'
// 对齐 Uniapp tools/index.vue float-box:悬浮导航(赚米/客服/反馈),原页面 5 个核心 Tab 页均有,补齐 AgentScreen
// 底部导航(对齐原 customTabBar 5 主 Tab,AgentScreen 对应「AI」Tab)
import TabBar, { type TabBarKey } from '../components/TabBar'
import { tabBarScrollReserve } from '../components/TabBar.styles'
import ModelList, { type ModelListGroup, type ModelListItem } from '../components/ModelList'
import NavBar from '../components/NavBar'
import RecentAgents, { type RecentAgentItem } from '../components/RecentAgents'
import MyAgents, { type MyAgentItem } from '../components/MyAgents'
import IntelligentAssistant from '../components/IntelligentAssistant'
import { SearchOverlay } from '../components/SearchOverlay'
import { CategoryInlineBar, ScrollJumpButton, type CategoryItem } from '@ihui/rn-app'
import { scrollJumpInsetPx } from '@ihui/shared/ui/scroll-jump-spec'
import type { CarouselItem } from '@ihui/ui-native'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { useI18n, t as tStatic } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { rpx } from '../utils/rpx'
import { FREE_RESOURCE_URL } from '../constants/links'
import {
  type LucideIcon,
  Bot,
  ChevronRight,
  Film,
  LayoutGrid,
  Palette,
  Search,
  Sparkles,
} from 'lucide-react-native'

import { FONT_WEIGHTS, rnRadius, rnCssLight, rnType, taroSpacing } from '@ihui/design-tokens'
import { NavChrome, NAV_CHROME_OVERLAY_HEIGHT } from '../components/NavChrome'
import { PanelLeftRounded } from '../components/PanelLeftRounded'
import { useRefreshOnFocus } from '../hooks'
import { useHostPorts } from '../host/use-host-ports'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>
type RootNav = NativeStackNavigationProp<RootStackParamList>

type ViewMode = 'shared' | 'local'

// ── 赛道分类弹层静态 fallback(对齐 Uniapp tools/index.vue 两行并列结构) ──
// API(getAgentCategories)失败时使用,避免列表为空
//   第一行:agentCategory(赛道,首项"全公司" id='')—— 对应接口参数 agentCategory
//   第二行:agentMainCategory(主分类,首项"全部" id='all')—— 对应接口参数 agentMainCategory
const AGENT_CATEGORY_FALLBACK: ReadonlyArray<{ id: string; nameKey: string }> = [
  { id: '', nameKey: 'plaza.index.trackAll' },
  { id: 'tech', nameKey: 'plaza.index.trackTech' },
  { id: 'design', nameKey: 'plaza.index.trackDesign' },
  { id: 'market', nameKey: 'plaza.index.trackMarket' },
  { id: 'operation', nameKey: 'plaza.index.trackOperation' },
]
const AGENT_MAIN_CATEGORY_FALLBACK: ReadonlyArray<{ id: string; nameKey: string }> = [
  { id: 'all', nameKey: 'agent.mainAll' },
  { id: 'writing', nameKey: 'agent.mainWriting' },
  { id: 'coding', nameKey: 'agent.mainCoding' },
  { id: 'office', nameKey: 'agent.mainOffice' },
  { id: 'learning', nameKey: 'agent.mainLearning' },
]
/** fallback 表(nameKey)→ 消费类型 AgentCategoryItem(展示词由调用处 t 解析) */
function resolveFallback(
  items: ReadonlyArray<{ id: string; nameKey: string }>,
  t: (key: string) => string,
): AgentCategoryItem[] {
  return items.map((it) => ({ id: it.id, name: t(it.nameKey) }))
}

function mapToItem(a: Agent): AgentScreenItem {
  return {
    id: a.agentId,
    name: a.name,
    avatar: resolveWebAssetUrl(a.avatar),
    description: a.description,
    isVipExclusive: a.isVipExclusive,
    useCount: a.usageCount,
  }
}

function readNumber(v: unknown): number | null {
  return typeof v === 'number' && !Number.isNaN(v) ? v : null
}

function readModelType(v: unknown): 'image' | 'av' | 'text' {
  return v === 'image' || v === 'av' ? v : 'text'
}

function modelIcon(type: 'image' | 'av' | 'text' | string | undefined): LucideIcon {
  if (type === 'image') return Palette
  if (type === 'av') return Film
  return Bot
}

function toModelListItem(m: AiModel): ModelListItem {
  const inputPrice = readNumber(m.inputPrice) ?? 0
  const outputPrice = readNumber(m.outputPrice) ?? 0
  return {
    id: m.id,
    name: publicModelLabel(m.name),
    description: m.description ?? '',
    icon: modelIcon(readModelType(m.type)),
    vendor: resolveModelVendorAsset({ id: m.id, name: m.name, provider: m.provider }),
    isFree: inputPrice === 0 && outputPrice === 0,
  }
}

/** 普通用户只看一份统一模型目录：不再按接入平台（provider）分组，厂商只决定图标。 */
function buildModelGroups(models: AiModel[], groupLabel: string): ModelListGroup[] {
  return [{ vendor: groupLabel, models: models.map(toModelListItem) }]
}

// 目录一次取全(服务端 findAgentsList 的 limit(pageSize) 无上限钳制),首屏只渲染一页,
// 余下由「加载更多」按 AGENT_PAGE_STEP 递增 —— 该屏 nestedInScrollView 分支是 items.map()(无虚拟化),
// 一次把 124 张卡全挂上去会卡;分开「取数上限」与「渲染步长」两个量才是这两者的正解。
const AGENT_FETCH_LIMIT = 200
const AGENT_PAGE_STEP = 24

export function AgentScreen({ showTabBar = true }: { showTabBar?: boolean } = {}) {
  const { onNavigate } = useHostPorts()
  const { t } = useI18n()
  const { token, user } = useAuth()
  const { resolvedTheme } = useTheme()
  const insets = useSafeAreaInsets()
  const navigation = useNavigation<NavigationProp>()
  const rootNav = navigation.getParent<RootNav>()
  const [viewMode, setViewMode] = useState<ViewMode>('shared')
  const [items, setItems] = useState<AgentScreenItem[]>([])
  // 首屏只渲染前 visibleCount 条,余量由「加载更多」递增(见 AGENT_FETCH_LIMIT 头注)
  const [visibleCount, setVisibleCount] = useState(AGENT_PAGE_STEP)
  // 完整智能体列表(与 items 同源,保留 model 等映射时丢失的字段,供点击跳转带模型参数)
  const [agents, setAgents] = useState<Agent[]>([])
  const [aiModels, setAiModels] = useState<AiModel[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedModelIds, setSelectedModelIds] = useState<string[]>([])
  const [banners, setBanners] = useState<CarouselItem[]>([])
  const [recentAgents, setRecentAgents] = useState<RecentAgentItem[]>([])
  // 我的AI APP(对齐 Uniapp tools/index MyAgents.vue):走 GET /api/agents/my 的**真实「我的」**集合。
  // 2026-11-26 实拍:此前「与智能体列表同源取前 6 条」,首屏「最近使用」与「我的 AI APP」渲染成
  // 同一批卡片(轮播也派生自同一列表 ⇒ 三重重复),用户看到的是同一批卡被贴了三遍。
  const [myAgents, setMyAgents] = useState<MyAgentItem[]>([])
  // 智汇值卡(对齐 Uniapp Intelligent-assistant.vue):getTokenBalance 返回余额,失败保持 0
  const [tokenQuantity, setTokenQuantity] = useState(0)
  // 搜索弹窗(2026-10-15 与 web 端一致):顶栏搜索按钮开 SearchOverlay(遮罩 + 三段面板,
  // 弹窗内直接出结果),取代原页内展开搜索框(showSearchBox/searchKeyword 已删)
  const [searchOverlayVisible, setSearchOverlayVisible] = useState(false)
  // 返回顶部按钮(对齐 Uniapp toodown-wrapper)
  const [showBackToTop, setShowBackToTop] = useState(false)
  const contentScrollRef = useRef<ScrollView>(null)
  /** Android 真模糊取样目标:页面内容包进 BlurTargetView,底栏 BlurView 才有内容可模糊(缺 ref 会退 0.88 实底) */
  const tabBarBlurTargetRef = useRef<View>(null)
  // FloatBox toast 提示
  const [toast, setToast] = useState<{ visible: boolean; type: FloatBoxType; message: string }>({
    visible: false,
    type: 'info',
    message: '',
  })
  const showToast = useCallback((message: string, type: FloatBoxType = 'info'): void => {
    setToast({ visible: true, type, message })
  }, [])
  // Drawer 侧滑抽屉
  const [drawerVisible, setDrawerVisible] = useState(false)
  const [drawerConversations, setDrawerConversations] = useState<DrawerConversationItem[]>([])
  const [drawerHistoryTotal, setDrawerHistoryTotal] = useState(0)
  const [drawerConversationsLoaded, setDrawerConversationsLoaded] = useState(false)
  // 赛道分类弹层(对齐 Uniapp s_t_b 两行并列)
  const [tagWrapVisible, setTagWrapVisible] = useState(false)
  const [activeCategory, setActiveCategory] = useState<string>('')
  const [activeMain, setActiveMain] = useState<string>('all')
  // 分类字典:初始用静态 fallback,API 成功后覆盖
  const [agentCategoryList, setAgentCategoryList] = useState<ReadonlyArray<AgentCategoryItem>>(() =>
    resolveFallback(AGENT_CATEGORY_FALLBACK, t),
  )
  const [agentMainCategoryList, setAgentMainCategoryList] = useState<
    ReadonlyArray<AgentCategoryItem>
  >(() => resolveFallback(AGENT_MAIN_CATEGORY_FALLBACK, t))

  /** 最近使用智能体(对齐 HomeScreen loadRecentAgents:getAgentUseHistory → 并行查详情关联
   *  名称/头像;失败降级用智能体列表前 5 条) */
  const loadRecentAgents = useCallback(async (fallback: Agent[] = []): Promise<void> => {
    try {
      const res = await getAgentUseHistory({ page: 1, pageSize: 5 })
      if (res.success && (res.data.list?.length ?? 0) > 0) {
        const bots = (res.data.list ?? []).slice(0, 5)
        const details = await Promise.all(
          bots.map((b) =>
            getAgentDetail(b.botId).then(
              (d) => (d.success ? d.data : null),
              () => null,
            ),
          ),
        )
        const items: RecentAgentItem[] = details
          .filter((d): d is Agent => d !== null)
          .map((d) => ({ id: d.agentId, name: d.name, avatar: resolveWebAssetUrl(d.avatar) }))
        if (items.length > 0) {
          setRecentAgents(items)
          return
        }
      }
    } catch {
      // 接口失败走降级
    }
    setRecentAgents(
      fallback
        .slice(0, 5)
        .map((a) => ({ id: a.agentId, name: a.name, avatar: resolveWebAssetUrl(a.avatar) })),
    )
  }, [])

  /** 我的 AI APP:走 GET /api/agents/my 取真实「我的」集合。
   *
   * 为什么不复用 loadAgents 的列表:`/api/agents` 是**公开广场**,其前 6 条与「最近使用」重合 ⇒
   * 首屏两段展示同一批卡片(2026-11-26 RN 实拍)。`/api/agents/my` 只返回当前账号拥有的智能体,
   * 与「最近使用」天然错开。
   *
   * 该接口不回 avatar(后端 `MyAgentApiRow` 只有 agentId/name/description/status/price/isFree),
   * 故按 agentId 从已加载的 published 列表里补;补不到由 AgentMyApps 的首字母兜底(不显白块)。
   * 失败静默保持空数组 —— 整段由消费方的条件渲染隐藏,不阻塞首屏其它区。 */
  const loadMyAgents = useCallback(async (known: readonly Agent[]): Promise<void> => {
    try {
      const res = await fetchApi<{ list?: { agentId: string; name: string }[] }>('/api/agents/my', {
        params: { page: 1, pageSize: 6 },
      })
      if (!res.success) return
      const byId = new Map(known.map((a) => [a.agentId, a]))
      setMyAgents(
        (res.data?.list ?? []).slice(0, 6).map((a) => ({
          agentId: a.agentId,
          agentName: a.name,
          avatar: resolveWebAssetUrl(byId.get(a.agentId)?.avatar),
        })),
      )
    } catch {
      // 接口异常或未登录:保持空态(段隐藏),不打断首屏其它区
    }
  }, [])

  const loadAgents = useCallback(
    async (opts?: { agentCategory?: string; agentMainCategory?: string }): Promise<void> => {
      const res = await getAgents({
        status: 'published',
        pageSize: AGENT_FETCH_LIMIT,
        agentCategory: opts?.agentCategory,
        agentMainCategory: opts?.agentMainCategory,
      })
      if (res.success) {
        setAgents(res.data.list ?? [])
        setItems((res.data.list ?? []).map(mapToItem))
        setVisibleCount(AGENT_PAGE_STEP)
        // MyAgents 我的AI APP:走 GET /api/agents/my 真实「我的」集合(见 loadMyAgents 头注),
        // 不再用公开列表前 6 条冒名 —— 那会让本段与「最近使用」显示同一批卡
        void loadMyAgents(res.data.list ?? [])
        // RecentAgents 最近使用:走 getAgentUseHistory 独立加载(见 loadRecentAgents),
        // 失败时降级取列表前 5 条(对齐 HomeScreen 模式)
        void loadRecentAgents(res.data.list ?? [])
      } else setError(apiFailureToText(res, t('agentScreen.loadFailed')))
    },
    [t, loadRecentAgents, loadMyAgents],
  )

  const loadModels = useCallback(async () => {
    try {
      const res = await getAiModels({ pageSize: 100 })
      if (res.success) {
        setAiModels(res.data.list ?? [])
      } else {
        // 模型列表加载失败不阻塞页面,toast 提示(模型选择视图降级为空)
        showToast(res.error || t('agentScreen.loadFailed'), 'warning')
      }
    } catch {
      showToast(t('agentScreen.loadFailed'), 'warning')
    }
  }, [showToast, t])

  const loadCategories = useCallback(async (): Promise<void> => {
    try {
      const res = await getAgentCategories()
      if (res.success && res.data) {
        const main = Array.isArray(res.data.agentMainCategory) ? res.data.agentMainCategory : []
        const sub = Array.isArray(res.data.agentCategory) ? res.data.agentCategory : []
        setAgentMainCategoryList([
          ...resolveFallback(AGENT_MAIN_CATEGORY_FALLBACK.slice(0, 1), t),
          ...main,
        ])
        setAgentCategoryList([...resolveFallback(AGENT_CATEGORY_FALLBACK.slice(0, 1), t), ...sub])
      } else {
        // 分类加载失败不阻塞页面,toast 提示(分类弹层降级为静态 fallback)
        showToast(res?.error || t('agentScreen.loadFailed'), 'warning')
      }
    } catch {
      showToast(t('agentScreen.loadFailed'), 'warning')
    }
  }, [showToast, t])

  const load = useCallback(async () => {
    setError(null)
    try {
      await Promise.all([loadAgents(), loadModels(), loadCategories()])
    } catch (e) {
      setError(toFriendlyOr(e, t('agentScreen.loadFailed')))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [loadAgents, loadModels, loadCategories, t])

  useEffect(() => {
    void load()
  }, [load])

  // 回屏即重取(对齐小程序 useDidShow 的每次显示刷新;首次挂载由上面的 useEffect 负责)
  useRefreshOnFocus(load)

  /** 顶部轮播(对齐 Uniapp tools/index.vue banner_carousel):
   *  api-client 无 getBanners 端点,从智能体列表派生:取前 5 条有头像的智能体转 CarouselItem
   *  (对齐 HomeScreen bannerItems 派生模式,独立于分类筛选,仅在挂载时加载一次) */
  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const res = await getAgents({ status: 'published', pageSize: 50 })
        if (!cancelled && res.success) {
          setBanners(
            (res.data.list ?? [])
              .filter((a) => Boolean(a.avatar))
              .slice(0, 5)
              .map((a) => ({
                img: resolveWebAssetUrl(a.avatar) ?? '',
                title: a.name,
                link: a.agentId,
              })),
          )
        }
      } catch {
        // 轮播加载失败静默,保持空态(条件渲染仍由 banners.length > 0 控制)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  /** 智汇值卡余额(对齐 Uniapp Intelligent-assistant.vue getTokenCount):
   *  调 getTokenBalance 取真实余额,失败保持 0 */
  useEffect(() => {
    if (!token) return
    let cancelled = false
    void (async () => {
      try {
        const res = await getTokenBalance()
        if (!cancelled && res.success) setTokenQuantity(res.data.balance)
      } catch {
        // 失败保持 0(未登录/网络异常/接口不可用均静默,不阻塞页面)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [token])

  const modelGroups = useMemo<ModelListGroup[]>(
    () => buildModelGroups(aiModels, t('home.availableModels')),

    [aiModels, t],
  )

  /** 已选模型名(消费 selectedModelIds,供"开始对话"入口展示;未命中回退 id) */
  const selectedModelName = useMemo<string>(() => {
    if (selectedModelIds.length === 0) return ''
    const id = selectedModelIds[0] ?? ''
    for (const g of modelGroups) {
      const m = g.models.find((x) => x.id === id)
      if (m) return m.name
    }
    return id
  }, [selectedModelIds, modelGroups])

  /** 开始对话(对齐 handleItemClick 跳 AiAssistantN8n,仅带模型名进入对话页) */
  const handleStartModelChat = useCallback((): void => {
    if (selectedModelIds.length === 0) return
    onNavigate('AiAssistantN8n', { title: selectedModelName })
  }, [onNavigate, selectedModelIds.length, selectedModelName])

  const handleToastHide = useCallback((): void => {
    setToast((prev) => ({ ...prev, visible: false }))
  }, [])

  const handleContentScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>): void => {
      setShowBackToTop(event.nativeEvent.contentOffset.y > 200)
    },
    [],
  )

  const handleBackToTop = useCallback((): void => {
    contentScrollRef.current?.scrollTo({ y: 0, animated: true })
  }, [])

  const handleItemClick = useCallback(
    (id: string) => {
      if (!token) {
        appAlert(t('common.hint'), t('profile.userCard.loginRequired'), [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('common.login'), onPress: () => navigation.navigate('Login') },
        ])
        return
      }
      const agent = items.find((a) => a.id === id)
      // 完整智能体详情(取绑定模型,补全跳转参数;对齐 Uniapp handleAgentPitch 带 modelNamea/type)
      const full = agents.find((a) => a.agentId === id)
      onNavigate('AiAssistantN8n', {
        agentId: id,
        title: agent?.name ?? full?.name,
      })
    },
    [token, t, onNavigate, items, agents, navigation],
  )

  // ── MyAgents 我的AI APP 点击(对齐 Uniapp MyAgents.vue navigateTo → ai_assistant/ai_assistant_n8n) ──
  const handleMyAgentPress = useCallback(
    (item: MyAgentItem): void => {
      if (!token) {
        appAlert(t('common.hint'), t('profile.userCard.loginRequired'), [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('common.login'), onPress: () => navigation.navigate('Login') },
        ])
        return
      }
      const id = item.agentId ?? item.id
      if (!id) return
      onNavigate('AiAssistantN8n', { agentId: id, title: item.agentName ?? item.name })
    },
    [token, t, onNavigate, navigation],
  )
  /** 我的AI员工(对齐 Uniapp MyAgents.vue goToTeam → /pages/tools/ai_group/index) */
  const handleTeamPress = useCallback((): void => {
    onNavigate('AiGroup')
  }, [onNavigate])
  /** 智汇值卡充值(对齐 Uniapp Intelligent-assistant.vue topupClick → /pagesA/top-up/index) */
  const handleRechargePress = useCallback((): void => {
    if (!token) {
      navigation.navigate('Login')
      return
    }
    onNavigate('AppTopup')
  }, [token, navigation, onNavigate])

  // ── 两行分类按钮回调 ──
  const handleCategorySelect = useCallback((id: string): void => {
    setActiveCategory(id)
  }, [])
  const handleMainSelect = useCallback(
    (id: string): void => {
      setActiveMain(id)
      setTagWrapVisible(false)
      const mainParam = id === 'all' ? '' : id
      void loadAgents({ agentCategory: activeCategory, agentMainCategory: mainParam })
    },
    [activeCategory, loadAgents],
  )
  const trackCategoryItems = useMemo<CategoryItem[]>(
    () => agentCategoryList.map((cat) => ({ id: cat.id, label: cat.name })),
    [agentCategoryList],
  )
  const mainCategoryItems = useMemo<CategoryItem[]>(
    () => agentMainCategoryList.map((main) => ({ id: main.id, label: main.name })),
    [agentMainCategoryList],
  )

  // ── Drawer 历史对话懒加载(对齐 ProfileScreen loadDrawerConversations:
  // 首次打开 Drawer 时拉取,后续复用缓存) ──
  const loadDrawerConversations = useCallback(async (): Promise<void> => {
    try {
      const res = await listConversations({ page: 1, pageSize: 50 })
      if (res.success) {
        const items: DrawerConversationItem[] = (res.data.conversations ?? []).map((c) =>
          mapConversationToDrawer(c, t('plaza.index.untitledConv')),
        )
        setDrawerConversations(items)
        setDrawerHistoryTotal(res.data.total ?? items.length)
      } else {
        // 静默失败:不弹错误(对齐 ProfileScreen 写法)
        setDrawerConversations([])
        setDrawerHistoryTotal(0)
      }
    } catch {
      // 网络/数据异常静默降级,避免 useEffect void 调用产生未捕获 promise 拒绝
      setDrawerConversations([])
      setDrawerHistoryTotal(0)
    }
    setDrawerConversationsLoaded(true)
  }, [t])

  useEffect(() => {
    if (drawerVisible && !drawerConversationsLoaded && token) {
      void loadDrawerConversations()
    }
  }, [drawerVisible, drawerConversationsLoaded, token, loadDrawerConversations])

  // ── NavBar 按钮回调 ──
  const handleCategoryPress = useCallback((): void => {
    setTagWrapVisible((prev) => !prev)
  }, [])
  const handleMenuPress = useCallback((): void => {
    setDrawerVisible(true)
  }, [])
  const handleSearchPress = useCallback((): void => {
    // 与 web 端一致(2026-10-15):开 SearchOverlay 弹窗,取代页内展开搜索框
    setSearchOverlayVisible(true)
  }, [])

  // ── Drawer 回调 ──
  const closeDrawer = useCallback((): void => setDrawerVisible(false), [])
  const handleDrawerNavigate = useCallback(
    (tab: DrawerTab): void => {
      setDrawerVisible(false)
      navigateDrawerTab(rootNav, tab)
    },
    [rootNav],
  )
  const handleDrawerNavigateCompany = useCallback((): void => {
    setDrawerVisible(false)
    navigation.navigate('Distribution')
  }, [navigation])
  const handleDrawerClaimFree = useCallback((): void => {
    setDrawerVisible(false)
    try {
      Clipboard.setString(FREE_RESOURCE_URL)
      showToast(t('aiAssistant.copyOkToast'), 'success')
    } catch {
      showToast(t('profile.copyFailRetry'), 'warning')
    }
  }, [showToast, t])
  const handleDrawerCreateNewChat = useCallback((): void => {
    setDrawerVisible(false)
    // 对齐 Uniapp addNewChat → ai_index2/ai_assistant 对话页;带默认标题进入全新对话
    navigation.navigate('AiAssistantN8n', { title: t('aiAssistantN8n.title') })
  }, [navigation, t])
  const handleDrawerSelectConversation = useCallback(
    (id: string): void => {
      setDrawerVisible(false)
      const conv = drawerConversations.find((c) => c.id === id)
      navigation.navigate('AiAssistantN8n', { agentId: id, title: conv?.title })
    },
    [navigation, drawerConversations],
  )
  const handleDrawerDeleteConversation = useCallback(
    (id: string): void => {
      appAlert(t('profile.dlgDelConvTitle'), t('profile.dlgDelConvBody'), [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('profile.deleteBtn'),
          style: 'destructive',
          onPress: () => {
            // 乐观删除:先从本地列表移除,API 失败时回滚(对齐 ProfileScreen 删除对话体验)
            const snapshot = drawerConversations
            setDrawerConversations((prev) => prev.filter((c) => c.id !== id))
            void (async () => {
              const res = await deleteConversation(id)
              if (!res.success) {
                setDrawerConversations(snapshot)
                showToast(t('profile.delFailedRetry'), 'warning')
              } else {
                showToast(t('home.matDeletedOk'), 'success')
              }
            })()
          },
        },
      ])
    },
    [drawerConversations, showToast, t],
  )
  const handleDrawerOpenSettings = useCallback((): void => {
    setDrawerVisible(false)
    navigation.navigate('Settings')
  }, [navigation])
  const handleDrawerOpenMessages = useCallback((): void => {
    setDrawerVisible(false)
    navigation.navigate('MessageCenter')
  }, [navigation])
  const handleDrawerGoHome = useCallback((): void => {
    setDrawerVisible(false)
    navigation.navigate('Main', { screen: 'HomeMain' })
  }, [navigation])
  const handleNavigateExtra = useCallback(
    (menu: DrawerExtraMenu): void => {
      setDrawerVisible(false)
      switch (menu) {
        case 'aigc':
          navigation.navigate('AigcList')
          break
        case 'learn':
          navigation.navigate('Learn')
          break
        case 'modelPlaza':
          navigation.navigate('ModelPlaza')
          break
        case 'company':
          navigation.navigate('Distribution')
          break
        case 'assistant':
          navigation?.navigate('Assistant')

          break

        case 'tools':
          navigation.navigate('Settings')
          break
      }
    },
    [navigation],
  )

  const drawerUser = {
    avatar: user?.avatar,
    nickname: user?.nickname ?? user?.username ?? t('home.notLoggedIn'),
    level: (user?.isVip === 1 ? 'vip' : 'normal') as 'vip' | 'normal',
  }

  /** 底部 Tab 切换(对齐原 customTabBar 5 主 Tab;广场/动态为 RootStack 独立路由) */
  const handleTabChange = (key: TabBarKey): void => {
    switch (key) {
      case 'home':
        rootNav?.navigate('Main', { screen: 'HomeMain' })
        break
      case 'plaza':
        // 2026-11-29:原来 navigate('Plaza') 指向不存在的 root 路由(RootStackParamList
        // 无 Plaza,PlazaScreen 实际挂在 MainTabs.PlazaMain),点击静默失效 → 广场 Tab 打不开。
        rootNav?.navigate('Main', { screen: 'PlazaMain' })
        break
      case 'news':
        // 2026-11-29:RootStack 无 News 路由(NewsScreen 挂在 MainTabs.NewsMain),
        // 原 navigate('News') 同样静默失效 → 动态 Tab 打不开。
        rootNav?.navigate('Main', { screen: 'NewsMain' })
        break
      case 'mine':
        rootNav?.navigate('Main', { screen: 'ProfileMain' })
        break
      case 'aiShop':
        break // 当前 Tab
    }
  }

  return (
    <View style={styles.shell}>
      <BlurTargetView ref={tabBarBlurTargetRef} style={StyleSheet.absoluteFill}>
        <ScrollView
          ref={contentScrollRef}
          style={styles.contentScroll}
          contentContainerStyle={{
            paddingTop: NAV_CHROME_OVERLAY_HEIGHT,
            paddingBottom: tabBarScrollReserve(insets.bottom),
          }}
          onScroll={handleContentScroll}
          scrollEventThrottle={16}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true)
                void load()
              }}
            />
          }
        >
          {/* 2026-12-06:总管是主通用智能体,入口必须首屏可见。抽屉里它排在整列
              历史对话之后,进 App 根本看不到,所以在 AI 首屏顶部常驻一张入口卡。 */}
          <Pressable
            onPress={() => navigation.navigate('Master')}
            accessibilityRole="button"
            accessibilityLabel={t('nav.master')}
            style={styles.masterEntry}
            android_ripple={{ color: tokens.surface.muted }}
          >
            <View style={styles.masterEntryIcon}>
              <Sparkles size={18} color={tokens.text.primary} />
            </View>
            <View style={styles.masterEntryText}>
              <Text numberOfLines={1} style={styles.masterEntryTitle}>
                {t('nav.master')}
              </Text>
              <Text numberOfLines={1} style={styles.masterEntryHint}>
                {t('nav.masterHint')}
              </Text>
            </View>
            <ChevronRight size={18} color={tokens.text.medium} />
          </Pressable>
          {banners.length > 0 ? (
            <View style={styles.carouselWrap}>
              <Carousel
                banner={banners}
                onItemPress={(item) => {
                  // 点击轮播跳转对应智能体对话(banner 派生自智能体列表,link 为智能体 id;
                  // 对齐 Uniapp banner_carousel @item-click → ai_assistant)
                  if (!token) {
                    appAlert(t('common.hint'), t('profile.userCard.loginRequired'), [
                      { text: t('common.cancel'), style: 'cancel' },
                      { text: t('common.login'), onPress: () => navigation.navigate('Login') },
                    ])
                    return
                  }
                  onNavigate('AiAssistantN8n', {
                    agentId: item.link,
                    title: item.title,
                  })
                }}
              />
            </View>
          ) : null}
          {/* 搜索框已改弹窗形态(2026-10-15 与 web 端一致):原页内展开的 SearchInput(showSearchBox)
            已删,顶栏搜索按钮统一开文件尾 <SearchOverlay /> */}
          {recentAgents.length > 0 ? (
            <RecentAgents items={recentAgents} onItemClick={(item) => handleItemClick(item.id)} />
          ) : null}
          {/* IntelligentAssistant 智汇值卡(对齐 Uniapp Intelligent-assistant.vue:小方欢迎卡 + 剩余智汇值 + 充值) */}
          <View style={styles.sectionWrap}>
            <IntelligentAssistant tokenQuantity={tokenQuantity} onRecharge={handleRechargePress} />
          </View>
          {/* MyAgents 我的AI APP(对齐 Uniapp tools/index MyAgents.vue:标题 + 我的AI员工入口 + 横滑卡片) */}
          <View style={styles.sectionWrap}>
            <MyAgents
              items={myAgents}
              onItemClick={handleMyAgentPress}
              onTeamPress={handleTeamPress}
            />
          </View>
          <View style={styles.tabBar}>
            <TouchableOpacity
              style={[styles.tab, viewMode === 'shared' && styles.tabActive]}
              onPress={() => setViewMode('shared')}
              activeOpacity={0.8}
            >
              <Text style={viewMode === 'shared' ? styles.tabTextActive : styles.tabText}>
                {t('chat.navAgent')}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tab, viewMode === 'local' && styles.tabActive]}
              onPress={() => setViewMode('local')}
              activeOpacity={0.8}
            >
              <Text style={viewMode === 'local' ? styles.tabTextActive : styles.tabText}>
                {t('home.modelSelectTitle')}
              </Text>
            </TouchableOpacity>
          </View>
          <View style={styles.viewport}>
            {viewMode === 'shared' ? (
              <SharedAgentScreen
                t={t}
                onRetry={() => {
                  void load()
                }}
                colorScheme={resolvedTheme}
                items={items.slice(0, visibleCount)}
                loading={loading}
                refreshing={refreshing}
                error={error}
                onRefresh={() => {
                  setRefreshing(true)
                  void load()
                }}
                onPressItem={(id) => handleItemClick(id)}
                onBack={() => navigation.goBack()}
                nestedInScrollView
                onNavigate={onNavigate}
              />
            ) : (
              <>
                <ModelList
                  groups={modelGroups}
                  selectionMode="single"
                  selectedIds={selectedModelIds}
                  onSelectChange={setSelectedModelIds}
                />
                {/* 已选模型操作条(对齐 Uniapp 模型选择后进入对话;消费 selectedModelIds,避免死状态) */}
                {selectedModelIds.length > 0 ? (
                  <View style={styles.modelSelectionBar}>
                    <Text style={styles.modelSelectionText} numberOfLines={1}>
                      {tStatic('uiText.selectedModel')}
                      {selectedModelName}
                    </Text>
                    <TouchableOpacity
                      style={styles.modelStartBtn}
                      activeOpacity={0.8}
                      onPress={handleStartModelChat}
                      accessibilityRole="button"
                      accessibilityLabel={t('aiAssistant.startChat')}
                    >
                      <Text style={styles.modelStartBtnText}>{t('aiAssistant.startChat')}</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
              </>
            )}
          </View>
          {viewMode === 'shared' && items.length > visibleCount ? (
            <TouchableOpacity
              style={styles.loadMoreBtn}
              activeOpacity={0.8}
              onPress={() => setVisibleCount((n) => n + AGENT_PAGE_STEP)}
              accessibilityRole="button"
              accessibilityLabel={t('resources.loadMore')}
            >
              <Text style={styles.loadMoreText}>{t('resources.loadMore')}</Text>
            </TouchableOpacity>
          ) : null}
        </ScrollView>
      </BlurTargetView>
      <View style={{ flex: 1 }} pointerEvents="none" />
      <NavChrome overlay backdropSource={backdropSourceFor(tabBarBlurTargetRef)}>
        <NavBar
          title={t('agentScreen.title')}
          // 分类钮(2026-10-28 用户定):FolderOpen「分类」换 LayoutGrid 纯图标去文字,
          // 并从左侧移到右侧操作区(左侧只留导航菜单,右侧并列搜索,左导航/右操作)
          leftActions={[
            { icon: PanelLeftRounded, a11yLabel: t('home.navMenu'), onPress: handleMenuPress },
          ]}
          rightActions={[
            {
              icon: LayoutGrid,
              a11yLabel: t('plaza.index.navCategory'),
              onPress: handleCategoryPress,
            },
            { icon: Search, a11yLabel: t('common.search'), onPress: handleSearchPress },
          ]}
        />
      </NavChrome>
      {showBackToTop ? (
        <ScrollJumpButton
          direction="top"
          onPress={handleBackToTop}
          label={t('common.backToTop')}
          colorScheme={resolvedTheme}
          style={{ position: 'absolute', right: scrollJumpInsetPx(), bottom: scrollJumpInsetPx() }}
        />
      ) : null}
      <FloatBox
        visible={toast.visible}
        type={toast.type}
        message={toast.message}
        onHide={handleToastHide}
      />
      {/* 悬浮栏(赚米/客服/反馈)由 App.tsx 的 GlobalFloatBox 单点渲染;
          此处曾另挂一份,两份同屏叠出双栏,且这份的「反馈」错跳 Settings。 */}
      <Drawer
        visible={drawerVisible}
        onClose={closeDrawer}
        user={drawerUser}
        conversations={drawerConversations}
        historyTotal={drawerHistoryTotal}
        onNavigate={handleDrawerNavigate}
        onNavigateCompany={handleDrawerNavigateCompany}
        onClaimFree={handleDrawerClaimFree}
        onCreateNewChat={handleDrawerCreateNewChat}
        onSelectConversation={handleDrawerSelectConversation}
        onDeleteConversation={handleDrawerDeleteConversation}
        onOpenSettings={handleDrawerOpenSettings}
        onOpenMessages={handleDrawerOpenMessages}
        onGoHome={handleDrawerGoHome}
        onNavigateExtra={handleNavigateExtra}
      />
      <Modal
        visible={tagWrapVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setTagWrapVisible(false)}
      >
        <View style={styles.trackOverlay}>
          <Pressable style={{ flex: 1 }} onPress={() => setTagWrapVisible(false)} />
          {/* 顶距自加 `insets.top`:targetSdk 36 起 Android 强制 edge-to-edge,本 Modal 的窗口
           *  同样铺进状态栏带,而它渲染在 App.tsx `<SafeAreaView edges={['top']}>` 单点之外
           *  (守门 97 M1)。真机实测两行赛道 chip 曾落在 y=10..74,压在时钟/电量下面。 */}
          <View style={[styles.trackContent, { paddingTop: insets.top + TRACK_PADDING_V }]}>
            <CategoryInlineBar
              items={trackCategoryItems}
              selectedId={activeCategory}
              onSelect={handleCategorySelect}
              colorScheme={resolvedTheme}
              contentPaddingHorizontal={0}
              itemGap={6}
              testID="agent-track-bar"
            />
            <CategoryInlineBar
              items={mainCategoryItems}
              selectedId={activeMain}
              onSelect={handleMainSelect}
              colorScheme={resolvedTheme}
              contentPaddingHorizontal={0}
              itemGap={6}
              testID="agent-main-category-bar"
            />
          </View>
        </View>
      </Modal>
      {/* 搜索弹窗(2026-10-15 与 web 端一致:顶栏搜索钮开此弹层,遮罩 + 三段面板,
       *  弹窗内直接出结果,与 HomeScreen 共用同一 SearchOverlay 形态) */}
      <SearchOverlay
        visible={searchOverlayVisible}
        onClose={() => setSearchOverlayVisible(false)}
      />
      {/* 底部导航(对齐原 customTabBar 5 主 Tab);小程序承载时传 showTabBar=false,避免与端内原生 tabBar 重影 */}
      {showTabBar ? (
        <TabBar
          activeTab="aiShop"
          onChange={handleTabChange}
          blurTarget={tabBarBlurTargetRef}
          docked
        />
      ) : null}
    </View>
  )
}

/** ConversationDetail → DrawerConversationItem 映射(对齐 ProfileScreen mapConversationToDrawer;
 *  空标题兜底文案由调用方以 i18n 传入,禁止端内写死) */
function mapConversationToDrawer(c: ConversationDetail, untitled: string): DrawerConversationItem {
  const tsStr = c.lastMessageAt ?? c.updatedAt ?? c.createdAt
  const createdAt = tsStr ? new Date(tsStr).getTime() : Date.now()
  const model = c.model ?? ''
  return {
    id: c.id,
    title: c.title?.trim() || untitled,
    modelConfig: model ? { id: model, name: model, icon: undefined } : undefined,
    createdAt,
    favorited: c.favorite === true,
    source: c.source,
  }
}

/** 赛道弹层自身上下留白(与状态栏避让无关,单列以免和 `insets.top` 混成一个数) */
const TRACK_PADDING_V = rpx(10)

const styles = StyleSheet.create({
  shell: { flex: 1, backgroundColor: tokens.surface.bg },
  contentScroll: { flex: 1 },
  carouselWrap: {
    marginTop: rpx(18),
    marginHorizontal: rpx(taroSpacing['sm-loose']),
    borderRadius: rnRadius['2xl'],
    overflow: 'hidden',
  },
  sectionWrap: { marginHorizontal: rpx(taroSpacing.md), marginTop: rpx(16) },
  // 总管入口卡(2026-12-06):AI 首屏顶部常驻,点一下进 Master 屏
  masterEntry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rpx(12),
    marginTop: rpx(16),
    marginHorizontal: rpx(taroSpacing.md),
    paddingHorizontal: rpx(taroSpacing.md),
    paddingVertical: rpx(12),
    borderRadius: rnRadius.lg,
    borderWidth: 1,
    borderColor: tokens.stroke.default,
    backgroundColor: tokens.surface.card,
  },
  masterEntryIcon: {
    width: rpx(36),
    height: rpx(36),
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: rnRadius.md,
    backgroundColor: tokens.surface.muted,
  },
  masterEntryText: { flex: 1, minWidth: 0 },
  masterEntryTitle: {
    fontSize: rnType.body.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  masterEntryHint: {
    marginTop: rpx(2),
    fontSize: rnType.caption.size,
    color: tokens.text.secondary,
  },
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: rpx(taroSpacing.md),
    paddingTop: rpx(20),
    paddingBottom: rpx(16),
    gap: rpx(16),
    backgroundColor: tokens.surface.bg,
  },
  tab: {
    paddingHorizontal: rpx(taroSpacing['md-loose']),
    paddingVertical: rpx(12),
    borderRadius: rnRadius.lg,
    backgroundColor: tokens.surface.muted,
  },
  // 2026-11-26:「智能体 / 模型选择」与下方「推荐 / 办公 / 写作…」两排此前都拿黑底做实底选中,
  // 同一屏出现**两个主选中**(两个维度同形同权重,实拍一眼分不清哪个是当前视图、哪个是分类)。
  // 这里把视图切换降一档:选中态改白卡 + 中灰描边 + 墨字加粗,黑底交给分类 chips 独占。
  tabActive: {
    backgroundColor: tokens.surface.card,
    borderWidth: 1,
    borderColor: tokens.stroke.default,
  },
  tabText: { fontSize: rnType.bodySm.size, color: tokens.text.secondary },
  tabTextActive: {
    fontSize: rnType.bodySm.size,
    color: tokens.text.primary,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  viewport: { minHeight: 400, paddingHorizontal: rpx(taroSpacing['sm-loose']) },
  // 已选模型操作条(模型选择视图下方,消费 selectedModelIds)
  modelSelectionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: rpx(12),
    paddingHorizontal: rpx(taroSpacing.sm),
    paddingVertical: rpx(10),
    borderRadius: rnRadius.lg,
    backgroundColor: tokens.surface.card,
  },
  modelSelectionText: {
    flex: 1,
    fontSize: rnType.bodySm.size,
    color: tokens.text.primary,
    marginRight: rpx(taroSpacing['xs-loose']),
  },
  modelStartBtn: {
    paddingHorizontal: rpx(taroSpacing['sm-loose']),
    paddingVertical: rpx(8),
    borderRadius: rnRadius.md,
    backgroundColor: tokens.brand.cta,
  },
  modelStartBtnText: {
    fontSize: rnType.bodySm.size,
    color: tokens.brand.ctaForeground,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  loadMoreBtn: {
    marginTop: rpx(12),
    marginBottom: rpx(24),
    marginHorizontal: rpx(taroSpacing.sm),
    paddingVertical: rpx(10),
    alignItems: 'center',
    borderRadius: rnRadius.md,
    backgroundColor: tokens.surface.card,
  },
  loadMoreText: {
    fontSize: rnType.bodySm.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  // 返回顶部按钮样式已收进 @ihui/shared/ui/scroll-jump-spec(2026-10-20 用户定「不许单独设定」),
  // 端内不得再留第二份盒档 —— 见 @ihui/rn-app ScrollJumpButton 头注。
  trackOverlay: { flex: 1, backgroundColor: rnCssLight.black50 },
  trackContent: {
    backgroundColor: tokens.surface.card,
    paddingHorizontal: rpx(taroSpacing['sm-loose']),
    // paddingTop 由组件内联注入 `insets.top + TRACK_PADDING_V`(见弹层处注释)
    paddingBottom: TRACK_PADDING_V,
    borderBottomLeftRadius: rnRadius.xl,
    borderBottomRightRadius: rnRadius.xl,
    gap: rpx(10),
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
