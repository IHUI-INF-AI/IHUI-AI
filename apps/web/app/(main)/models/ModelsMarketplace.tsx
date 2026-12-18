// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { resolveVendorDisplayName } from '@/components/chat/fallback-models'
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Cpu,
  Gift,
  Grid2x2,
  Heart,
  KeyRound,
  List,
  RotateCcw,
  Search,
  Sparkles,
  TriangleAlert,
  Trophy,
  Zap,
  Cable,
  Clock,
  History,
} from 'lucide-react'
import type { RelayPeakWindow } from './helpers'
import { formatContextLength as formatContext } from './helpers/models-format'

import {
  Button,
  Card,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TapTarget,
} from '@ihui/ui-react'
import { BrandIcon } from '@/components/ai/brand-icon'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useChatStore } from '@/stores/chat'
import { useAuthStore } from '@/stores/auth'
import { fetchConfigs } from '@/lib/user-llm-configs'
import { providerToTemplateCode, hasPresetTemplate } from '@/lib/llm-templates'
import { Tooltip } from '@/components/feedback'
import { cn } from '@/lib/utils'
// 展示货币换算(2026-11-14 立):卡片 USD 价与中转站 CNY 价统一按实时汇率折算
import { formatCny, formatUsd } from '@/lib/display-currency'
import { formatDateOnly } from '@ihui/shared/utils/date-utils'
import {
  MODEL_CATEGORY_META,
  MODEL_CATEGORY_ORDER,
  isArchivedModel,
  normalizeCategory,
  normalizeTier,
  type ModelUsageCategory,
} from '@ihui/shared'

import { ModelDetailDialog } from './ModelDetailDialog'
import {
  RelayMeteredInline,
  RelayMeteredPanel,
  RelayMeteredSummary,
  isMeteredRelay,
  relayComparablePrice,
} from './RelayMeteredPrice'
import { QuickKeyDialog } from './QuickKeyDialog'
import { getFavoriteModelIds, toggleFavoriteModel, SORT_KEY, QUICK_FILTER_KEY } from './helpers'
import { isFreeModel } from './helpers/models-format'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import type { Model, QuickFilter, SortKey, ViewMode } from './types'

interface Props {
  list: Model[]
  /** 分时(高峰/低谷)定价规则(2026-09-16 立);空数组 = 无启用规则,整条隐藏 */
  peakWindows?: RelayPeakWindow[]
  /** 当前列表是否由 ?provider= 筛选而来:为空时给「查看全部模型」出口,而不是无意义的「重置筛选」 */
  providerFiltered?: boolean
  /** 首次加载中:避免数据未到时把「还没加载完」误显示成「该厂商暂无可用模型 / 未找到匹配的模型」 */
  loading?: boolean
}

const QUICK_FILTERS: QuickFilter[] = [
  'favorite',
  'configured',
  'notConfigured',
  'free',
  'longContext',
  'reasoning',
  'vision',
  'coding',
  'chinese',
  'openSource',
]

const SORT_KEYS: SortKey[] = ['recommended', 'priceAsc', 'priceDesc', 'contextDesc', 'nameAsc']

const INITIAL_PAGE_SIZE = 24
const PAGE_SIZE_STEP = 12

/**
 * 模型市场客户端组件
 *
 * 功能矩阵:
 * - 搜索(模糊匹配 name / id / provider / 厂商中文名)
 * - 用途分类筛选(全部用途 / 对话推理 / 图像生成 / 视频生成 / 语音合成 / 语音识别 / 安全审核…)
 * - 快捷能力筛选(全部 / 收藏 / 免费 / 长上下文 / 推理 / 视觉 / 编程 / 中文优化 / 开源)
 * - 排序(推荐 / 价格↑ / 价格↓ / 上下文↑ / 名称 A-Z)
 * - 视图切换(网格 / 列表)
 * - 卡片点击 → 详情对话框
 * - "立即体验" → setModel + openPanel + router.push('/chat') SPA 导航,无全页刷新
 * - 加载更多(初始 24,每次 +12,避免 100+ 卡片一次性渲染卡顿)
 * - 空态带"重置筛选"按钮
 *
 * 项目规范遵守:
 * - 无 rounded-full 容器(改用 rounded-md / rounded-lg)
 * - 无单边 border 分割线(改用容器背景色对比 + gap)
 * - icon + 中文 span 父容器加 [&>span]:translate-y-[var(--text-vcenter-offset)] 视觉居中
 * - 输入框 focus 用 ring/20,无蓝光描边
 */
export function ModelsMarketplace({
  list,
  peakWindows = [],
  providerFiltered = false,
  loading = false,
}: Props) {
  const t = useTranslations('models')
  const tChat = useTranslations('chat')
  const tCommon = useTranslations('common')
  const router = useRouter()
  const openPanel = useAiPanelStore((s) => s.openPanel)
  const setModel = useChatStore((s) => s.setModel)
  const isAuthenticated = useAuthStore((s) => !!s.token)

  const [query, setQuery] = React.useState('')
  const [quickFilter, setQuickFilter] = React.useState<QuickFilter | 'all'>('all')
  /** 用途分类筛选(2026-12-16 立):图像/视频/语音等非对话模型此前只能靠关掉「只看最新最强」大海捞针 */
  const [categoryFilter, setCategoryFilter] = React.useState<ModelUsageCategory | 'all'>('all')
  /**
   * 2026-08-29 立:默认"只看最新最强"。
   * 后端同步进来的模型有上千个,绝大多数是历史过时版本和嵌入/语音/图像等非对话专用模型,
   * 平铺会把真正能用的旗舰模型淹掉。关闭开关即可浏览全量(含历史模型)。
   */
  const [latestOnly, setLatestOnly] = React.useState(true)
  const [sortKey, setSortKey] = React.useState<SortKey>('recommended')
  const [viewMode, setViewMode] = React.useState<ViewMode>('grid')
  const [visibleCount, setVisibleCount] = React.useState(INITIAL_PAGE_SIZE)
  const [selected, setSelected] = React.useState<Model | null>(null)
  const [dialogOpen, setDialogOpen] = React.useState(false)
  // 一键配置 API Key 弹窗
  const [qkTarget, setQkTarget] = React.useState<Model | null>(null)
  const [qkOpen, setQkOpen] = React.useState(false)
  // 收藏模型 id 集合(localStorage 持久化)
  const [favoriteIds, setFavoriteIds] = React.useState<Set<string>>(() => getFavoriteModelIds())

  // 拉取用户 LLM 配置(用于配置感知徽章 + configured/notConfigured 筛选)
  // enabled: isAuthenticated:未登录时不触发请求(避免 401 触发自动登录弹窗,让未登录用户也能浏览模型市场)
  // retry: false + throwOnError: false:网络异常时静默失败,不阻塞渲染
  const { data: cfgData } = useQuery({
    queryKey: ['user-llm-configs'],
    queryFn: () => fetchConfigs(),
    enabled: isAuthenticated,
    retry: false,
    throwOnError: false,
    staleTime: 60_000,
  })
  // 已配置(且启用)的 templateCode 集合,用于 O(1) 查询
  const configuredTemplateCodes = React.useMemo(() => {
    const set = new Set<string>()
    for (const c of cfgData?.list ?? []) {
      if (c.enabled) set.add(c.providerCode)
    }
    return set
  }, [cfgData])
  // 某个模型是否已配置(根据 provider 推 templateCode)
  const isModelConfigured = React.useCallback(
    (m: Model): boolean => {
      const code = providerToTemplateCode(m.provider)
      return code ? configuredTemplateCodes.has(code) : false
    },
    [configuredTemplateCodes],
  )

  const matchesQuickFilter = React.useCallback(
    (m: Model, filter: QuickFilter | 'all'): boolean => {
      if (filter === 'all') return true
      switch (filter) {
        case 'free':
          // 媒体/动态成本模型可能没有 token 标价(0),但它们不是免费模型。
          // 判据单源:与统计卡 freeCount 共用 isFreeModel,不再在此各写一份。
          return isFreeModel(m)
        case 'longContext':
          return m.contextLength >= 200000
        case 'reasoning':
          return m.features.some((f) => f === 'Reasoning')
        case 'vision':
          return m.features.some((f) => f === 'Vision' || f === 'Multimodal')
        case 'coding':
          return m.features.some((f) => f === 'Coding')
        case 'chinese':
          return m.features.some((f) => f === 'Chinese-Optimized' || f === 'Bilingual')
        case 'openSource':
          return m.features.some((f) => f === 'Open Source')
        case 'favorite':
          return favoriteIds.has(m.id)
        case 'configured':
          return isModelConfigured(m)
        case 'notConfigured':
          return !isModelConfigured(m)
        default:
          return true
      }
    },
    [favoriteIds, isModelConfigured],
  )

  const handleToggleFavorite = React.useCallback((modelId: string) => {
    const ids = toggleFavoriteModel(modelId)
    setFavoriteIds(new Set(ids))
  }, [])

  /** 用途分类计数:按目录真实分布生成筛选项,0 条的用途不占位 */
  const categoryCounts = React.useMemo(() => {
    const counts = new Map<ModelUsageCategory, number>()
    for (const m of list) {
      const cat = normalizeCategory(m.category)
      counts.set(cat, (counts.get(cat) ?? 0) + 1)
    }
    return counts
  }, [list])
  const categoryOptions = React.useMemo(
    () => MODEL_CATEGORY_ORDER.filter((c) => (categoryCounts.get(c) ?? 0) > 0),
    [categoryCounts],
  )

  const preTierFiltered = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    return list.filter((m) => {
      const matchQuery =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q) ||
        m.provider.toLowerCase().includes(q) ||
        resolveVendorDisplayName(m.provider, tChat).toLowerCase().includes(q) ||
        m.features.some((f) => f.toLowerCase().includes(q))
      const matchFilter = matchesQuickFilter(m, quickFilter)
      const matchCategory =
        categoryFilter === 'all' || normalizeCategory(m.category) === categoryFilter
      return matchQuery && matchFilter && matchCategory
    })
  }, [list, query, quickFilter, matchesQuickFilter, categoryFilter, tChat])

  const filtered = React.useMemo(
    () =>
      preTierFiltered.filter(
        (m) =>
          !latestOnly ||
          // 只看最新最强:剔除历史过时版本 + 非对话专用模型。
          // 已明确选定某一用途(图像生成/视频生成/语音…)时,该用途就是用户要找的目标,
          // 不能再被「非对话专用」挡掉,只在 latestOnly 下挡 legacy 代次。
          (categoryFilter === 'all'
            ? !isArchivedModel(normalizeCategory(m.category), normalizeTier(m.modelTier))
            : normalizeTier(m.modelTier) !== 'legacy'),
      ),
    [preTierFiltered, latestOnly, categoryFilter],
  )
  /** 仅因「只看最新最强」被折叠掉的数量:用于空态给出「一键切换含历史模型」出口 */
  const hiddenByLatestOnly = latestOnly ? preTierFiltered.length - filtered.length : 0
  const sorted = React.useMemo(() => {
    const arr = [...filtered]
    switch (sortKey) {
      case 'recommended':
        return arr.sort((a, b) => {
          if (a.highlight !== b.highlight) return a.highlight ? -1 : 1
          const pa = a.popularity ?? 50
          const pb = b.popularity ?? 50
          if (pa !== pb) return pb - pa
          return a.name.localeCompare(b.name, 'zh-CN')
        })
      case 'priceAsc':
        return arr.sort(
          (a, b) =>
            (relayComparablePrice(a) ?? a.inputPrice ?? Number.POSITIVE_INFINITY) -
              (relayComparablePrice(b) ?? b.inputPrice ?? Number.POSITIVE_INFINITY) ||
            a.name.localeCompare(b.name, 'zh-CN'),
        )
      case 'priceDesc':
        return arr.sort(
          (a, b) =>
            (relayComparablePrice(b) ?? b.inputPrice ?? Number.NEGATIVE_INFINITY) -
              (relayComparablePrice(a) ?? a.inputPrice ?? Number.NEGATIVE_INFINITY) ||
            a.name.localeCompare(b.name, 'zh-CN'),
        )
      case 'contextDesc':
        return arr.sort((a, b) => b.contextLength - a.contextLength)
      case 'nameAsc':
        return arr.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
      default:
        return arr
    }
  }, [filtered, sortKey])

  // 筛选 / 排序变化时重置分页
  React.useEffect(() => {
    setVisibleCount(INITIAL_PAGE_SIZE)
  }, [query, quickFilter, categoryFilter, sortKey, latestOnly])

  /** 被"只看最新最强"折叠掉的模型数(历史过时版本 + 非对话专用模型) */
  const archivedTotal = React.useMemo(
    () =>
      list.filter((m) => isArchivedModel(normalizeCategory(m.category), normalizeTier(m.modelTier)))
        .length,
    [list],
  )

  const visible = React.useMemo(
    () => sorted.slice(0, Math.min(visibleCount, sorted.length)),
    [sorted, visibleCount],
  )

  const freeTotal = React.useMemo(() => list.filter(isFreeModel).length, [list])
  const highlightTotal = React.useMemo(() => list.filter((m) => m.highlight).length, [list])
  const favoriteTotal = React.useMemo(
    () => list.filter((m) => favoriteIds.has(m.id)).length,
    [list, favoriteIds],
  )
  const configuredTotal = React.useMemo(
    () => list.filter((m) => isModelConfigured(m)).length,
    [list, isModelConfigured],
  )

  const handleTryModel = React.useCallback(
    (m: Model) => {
      // 2026-12-15(李总定档):模型市场匿名可浏览 —— 看不需要账号,「立即体验」才需要。
      // 未登录时不再跳到 /chat 撞 401 再被踢回,而是就地弹登录框,登录后回跳模型页。
      if (!isAuthenticated) {
        openLoginDialogOnce('/models')
        return
      }
      setModel(m.id)
      openPanel()
      router.push('/chat')
    },
    [isAuthenticated, setModel, openPanel, router],
  )

  /** P0-5g 中转站「获取 API Key」快捷入口:跳转到 developer/relay/keys(未登录先引导登录) */
  const handleRelayKeys = React.useCallback(() => {
    if (!isAuthenticated) {
      openLoginDialogOnce('/models')
      return
    }
    router.push('/developer/relay/keys')
  }, [isAuthenticated, router])

  const handleCardClick = React.useCallback((m: Model) => {
    setSelected(m)
    setDialogOpen(true)
  }, [])

  const handleOpenQuickKey = React.useCallback((m: Model) => {
    setQkTarget(m)
    setQkOpen(true)
  }, [])

  const handleResetFilters = React.useCallback(() => {
    setQuery('')
    setQuickFilter('all')
    setCategoryFilter('all')
    setSortKey('recommended')
  }, [])

  const handleLoadMore = React.useCallback(() => {
    setVisibleCount((c) => c + PAGE_SIZE_STEP)
  }, [])

  return (
    <div className="space-y-4">
      {/* 工具栏:搜索 + 排序 + 视图切换 */}
      <div className="flex flex-col gap-3 min-[1024px]:flex-row min-[1024px]:items-center min-[1024px]:justify-between">
        <div className="relative w-full min-[1024px]:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('market.searchPlaceholder')}
            className="h-10 w-full rounded-md border border-stroke-default bg-background pl-9 pr-3 text-body text-foreground transition-colors placeholder:text-muted-foreground/70 focus:border-stroke-default focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-stroke-focus dark:bg-stroke-default/30"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select value={sortKey} onValueChange={(v) => setSortKey(v as SortKey)}>
            <SelectTrigger className="h-9 w-[140px] gap-1.5 rounded-md text-label">
              <SelectValue placeholder={t('sort.recommended')} />
            </SelectTrigger>
            <SelectContent>
              {SORT_KEYS.map((k) => (
                <SelectItem key={k} value={k} className="text-label">
                  {t(SORT_KEY[k] ?? 'sort.unknown')}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="flex items-center gap-0.5 rounded-md bg-muted/40 p-0.5">
            <Button
              size="icon"
              aria-label={t('view.grid')}
              onClick={() => setViewMode('grid')}
              className={cn(
                viewMode === 'grid'
                  ? 'bg-background text-foreground shadow-elevation-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
              variant="icon-muted"
            >
              <Grid2x2 />
            </Button>
            <Button
              size="icon"
              aria-label={t('view.list')}
              onClick={() => setViewMode('list')}
              className={cn(
                viewMode === 'list'
                  ? 'bg-background text-foreground shadow-elevation-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
              variant="icon-muted"
            >
              <List />
            </Button>
          </div>
        </div>
      </div>

      {/* 用途分类筛选(2026-12-16 立):目录含对话/图像/视频/语音/审核等,按用途一屏归类 */}
      <div
        className="flex flex-wrap items-center gap-1.5"
        role="group"
        aria-label={t('market.categoryLabel')}
      >
        <FilterChip
          active={categoryFilter === 'all'}
          onClick={() => setCategoryFilter('all')}
          label={t('market.allCategories', { count: list.length })}
        />
        {categoryOptions.map((cat) => (
          <FilterChip
            key={cat}
            active={categoryFilter === cat}
            onClick={() => setCategoryFilter(cat)}
            label={`${tChat(MODEL_CATEGORY_META[cat].labelKey)} ${categoryCounts.get(cat) ?? 0}`}
          />
        ))}
      </div>

      {/* 代次开关:只看最新最强 / 含历史模型(2026-08-29 立) */}
      <div className="flex flex-wrap items-center gap-1.5">
        <FilterChip
          active={latestOnly}
          onClick={() => setLatestOnly(true)}
          label={t('market.latestOnly')}
          icon={<Sparkles className="h-3 w-3" />}
        />
        <FilterChip
          active={!latestOnly}
          onClick={() => setLatestOnly(false)}
          label={t('market.includeHistory', { count: archivedTotal })}
          icon={<History className="h-3 w-3" />}
        />
      </div>

      {/* 快捷能力筛选 */}
      <div className="flex flex-wrap items-center gap-1.5">
        <FilterChip
          active={quickFilter === 'all'}
          onClick={() => setQuickFilter('all')}
          label={t('market.allCapabilities')}
        />
        {QUICK_FILTERS.map((f) => {
          const icon =
            f === 'favorite' ? (
              <Heart className="h-3 w-3" />
            ) : f === 'configured' ? (
              <CheckCircle2 className="h-3 w-3" />
            ) : f === 'notConfigured' ? (
              <TriangleAlert className="h-3 w-3" />
            ) : undefined
          return (
            <FilterChip
              key={f}
              active={quickFilter === f}
              onClick={() => setQuickFilter(f)}
              label={t(QUICK_FILTER_KEY[f] ?? 'quickFilters.unknown')}
              icon={icon}
            />
          )
        })}
      </div>

      {/* 结果统计 */}
      <div className="flex flex-wrap items-center gap-2 text-label text-muted-foreground [&>span]:translate-y-[var(--text-vcenter-offset)]">
        <span>{t('market.resultCount', { count: filtered.length, total: list.length })}</span>
        <span className="text-muted-foreground/60">·</span>
        <span className="inline-flex items-center gap-0.5">
          <Gift className="h-3 w-3 text-emerald-500" />
          {t('market.freeCount', { count: freeTotal })}
        </span>
        <span className="text-muted-foreground/60">·</span>
        <span className="inline-flex items-center gap-0.5">
          <Sparkles className="h-3 w-3 text-amber-500" />
          {t('market.highlightCount', { count: highlightTotal })}
        </span>
        {cfgData && (
          <>
            <span className="text-muted-foreground/60">·</span>
            <span className="inline-flex items-center gap-0.5">
              <CheckCircle2 className="h-3 w-3 text-emerald-500" />
              {t('market.configuredCount', { count: configuredTotal })}
            </span>
          </>
        )}
        {favoriteTotal > 0 && (
          <>
            <span className="text-muted-foreground/60">·</span>
            <span className="inline-flex items-center gap-0.5">
              <Heart className="h-3 w-3 text-rose-500" />
              {t('market.favoriteCount', { count: favoriteTotal })}
            </span>
          </>
        )}
      </div>

      {/* 分时(高峰/低谷)定价规则条(2026-09-16 立):有启用规则才展示 */}
      {peakWindows.length > 0 && <RelayPeakWindowsBar windows={peakWindows} />}

      {/* 卡片网格 / 列表。
          列数按「容器宽度」而非「视口宽度」决定(2026-12-15 修):本页常驻右侧工作区面板(≈440px),
          视口 1280 时按 min-[1024px] 会排 3 列、每列压到 130px,「官方价/实付价/输出价」被挤成竖排单字;
          改 auto-fit + minmax 后,全屏 3 列、窄面板 1 列,同一份类名都成立。 */}
      {loading && list.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl bg-muted/30 py-12 text-center">
          <div
            className="h-5 w-5 animate-spin rounded-full border-2 border-stroke-default border-t-stroke-selected"
            aria-hidden
          />
          <p className="text-body text-muted-foreground">{tCommon('loading')}</p>
        </div>
      ) : list.length === 0 && providerFiltered ? (
        <ProviderEmptyState onViewAll={() => router.push('/models')} />
      ) : visible.length === 0 && hiddenByLatestOnly > 0 ? (
        <TierHiddenEmptyState count={hiddenByLatestOnly} onShowAll={() => setLatestOnly(false)} />
      ) : visible.length === 0 ? (
        <EmptyState onReset={handleResetFilters} />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-3">
          {visible.map((m) => (
            <ModelCardGridMemo
              key={m.id}
              model={m}
              isFavorite={favoriteIds.has(m.id)}
              isConfigured={isModelConfigured(m)}
              canConfigure={hasPresetTemplate(m.provider)}
              onCardClick={handleCardClick}
              onTry={handleTryModel}
              onToggleFavorite={handleToggleFavorite}
              onConfigure={handleOpenQuickKey}
              onRelayKeys={handleRelayKeys}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {visible.map((m) => (
            <ModelCardListMemo
              key={m.id}
              model={m}
              isFavorite={favoriteIds.has(m.id)}
              isConfigured={isModelConfigured(m)}
              canConfigure={hasPresetTemplate(m.provider)}
              onCardClick={handleCardClick}
              onTry={handleTryModel}
              onToggleFavorite={handleToggleFavorite}
              onConfigure={handleOpenQuickKey}
              onRelayKeys={handleRelayKeys}
            />
          ))}
        </div>
      )}

      {/* 加载更多 */}
      {visible.length < sorted.length && (
        <div className="flex justify-center pt-2">
          <Button variant="outline" size="sm" onClick={handleLoadMore} className="gap-1.5">
            {t('market.loadMore', { count: sorted.length - visible.length })}
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}

      {/* 详情对话框 */}
      <ModelDetailDialog
        model={selected}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        isConfigured={selected ? isModelConfigured(selected) : false}
        canConfigure={selected ? hasPresetTemplate(selected.provider) : false}
        onConfigure={handleOpenQuickKey}
      />

      {/* 一键配置 API Key 弹窗 */}
      <QuickKeyDialog
        model={qkTarget}
        open={qkOpen}
        onOpenChange={setQkOpen}
        onSaved={() => {
          // 保存成功后刷新 cfgData(query 已 invalidate,useQuery 自动重取)
        }}
      />
    </div>
  )
}

/* ---------------- Sub Components ---------------- */

/**
 * 用途分类徽章(2026-08-29 立)。
 * 聊天/推理类不显示标签(避免满屏"对话推理"),只有嵌入、重排、语音、图像等
 * 专业用途才标注,让用户一眼看出这模型不是拿来聊天的。
 * 文案复用 chat 命名空间的 modelCategoryXxx 键(组件单独取 translator)。
 */
function ModelUsageBadge({ category }: { category?: ModelUsageCategory }) {
  const t = useTranslations('chat')
  const cat = normalizeCategory(category)
  if (cat === 'chat') return null
  return (
    <span className="rounded-md bg-sky-500/10 px-1.5 py-0.5 text-size-badge font-medium text-sky-700 dark:text-sky-300">
      {t(MODEL_CATEGORY_META[cat].labelKey)}
    </span>
  )
}

function FilterChip({
  active,
  onClick,
  label,
  icon,
}: {
  active: boolean
  onClick: () => void
  label: string
  icon?: React.ReactNode
}) {
  return (
    <Button
      variant="bare"
      size="xs"
      type="button"
      onClick={onClick}
      className={cn(
        '',
        'inline-flex items-center gap-1 rounded-md border border-stroke-default px-2.5 text-label font-medium transition-colors [&>span]:translate-y-[var(--text-vcenter-offset)]',
        active
          ? 'border-stroke-selected bg-cta text-cta-foreground'
          : 'border-stroke-default bg-background text-muted-foreground hover:bg-accent hover:text-foreground',
      )}
    >
      {icon}
      <span>{label}</span>
    </Button>
  )
}

// 2026-09-13 性能重构:模型卡片包 memo。父组件因数据分批到达而多次重渲染时,
// 只有 props 真正变化的卡片才重渲染(model/布尔位/handler 全部 useCallback/useMemo 稳定),
// 整列表不再随每批数据全量重渲染。函数声明已提升,此处引用安全。
const ModelCardGridMemo = React.memo(ModelCardGrid)
const ModelCardListMemo = React.memo(ModelCardList)

function ModelCardGrid({
  model,
  isFavorite,
  isConfigured,
  canConfigure,
  onCardClick,
  onTry,
  onToggleFavorite,
  onConfigure,
  onRelayKeys,
}: {
  model: Model
  isFavorite: boolean
  isConfigured: boolean
  canConfigure: boolean
  onCardClick: (m: Model) => void
  onTry: (m: Model) => void
  onToggleFavorite: (id: string) => void
  onConfigure: (m: Model) => void
  /** P0-5g 中转站「获取 API Key」回调(跳转 developer/relay/keys) */
  onRelayKeys: () => void
}) {
  const t = useTranslations('models')
  const tChat = useTranslations('chat')
  const router = useRouter()
  const outputPrice =
    model.outputPrice ?? (typeof model.inputPrice === 'number' ? model.inputPrice * 3 : undefined)
  const vendorLabel = resolveVendorDisplayName(model.provider, tChat)
  const description = model.description ? t(model.description) : t('market.defaultDescription')

  const handleViewRanking = () => {
    router.push(`/news/ai-news?model=${encodeURIComponent(model.id)}`)
  }

  return (
    <Card
      role="button"
      tabIndex={0}
      onClick={() => onCardClick(model)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onCardClick(model)
        }
      }}
      className="group relative flex cursor-pointer flex-col gap-3 p-3 transition-all hover:bg-accent/40 focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-stroke-focus ui-lift"
    >
      {/* 收藏星标按钮(右上角) */}
      <FavoriteStar
        isFavorite={isFavorite}
        onClick={(e) => {
          e.stopPropagation()
          onToggleFavorite(model.id)
        }}
        className="absolute right-3 top-3"
      />

      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground transition-colors group-hover:bg-cta/10 group-hover:text-primary">
          <BrandIcon vendor={model.provider} size={20} />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="flex items-center gap-1.5 section-title-sm leading-tight [&>span]:translate-y-[var(--text-vcenter-offset)]">
            <span className="truncate">
              {model.name.startsWith('model.') ? t(model.name) : model.name}
            </span>
            {model.highlight && (
              <Sparkles
                className="h-3 w-3 shrink-0 text-amber-500"
                aria-label={t('detail.highlight')}
              />
            )}
          </h3>
          <p className="mt-0.5 truncate text-label text-muted-foreground">{vendorLabel}</p>
        </div>
      </div>

      {/* 配置状态徽章(右上角已配置 ✓ / 右上角可配置 ⚠) */}
      <ConfiguredBadge
        isConfigured={isConfigured}
        canConfigure={canConfigure}
        onConfigure={(e) => {
          e.stopPropagation()
          onConfigure(model)
        }}
        variant="absolute"
      />

      <p className="line-clamp-2 min-h-[2.5rem] text-label text-muted-foreground">{description}</p>

      {/* 上下文长度 — 单独一行,无容器包裹 */}
      <div className="flex items-center gap-1 text-label text-muted-foreground [&>span]:translate-y-[var(--text-vcenter-offset)]">
        <Cpu className="h-3 w-3" />
        <span>{t('contextLength')}</span>
        <span className="ml-auto font-medium text-foreground">
          {formatContext(model.contextLength)}
        </span>
      </div>

      {/* 价格 — token 模型展示输入/输出价;媒体/动态成本模型展示单位价,避免 0 被当成免费 */}
      {isMeteredRelay(model) ? (
        <RelayMeteredSummary model={model} />
      ) : model.relayPublic ? null : (
        <div className="rounded-md bg-muted/50 px-2 py-1.5 text-label">
          <div className="flex items-center justify-between [&>span]:translate-y-[var(--text-vcenter-offset)]">
            <span className="inline-flex items-center gap-1 text-muted-foreground">
              <Zap className="h-3 w-3" />
              {t('market.inputPrice')}
            </span>
            <span className="font-medium text-foreground" suppressHydrationWarning>
              {typeof model.inputPrice !== 'number'
                ? '—'
                : model.inputPrice === 0
                  ? t('free')
                  : formatUsd(model.inputPrice)}
              {typeof model.inputPrice === 'number' && (
                <span className="ml-1 text-muted-foreground">{t('perMillion')}</span>
              )}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between [&>span]:translate-y-[var(--text-vcenter-offset)]">
            <span className="text-muted-foreground">{t('market.outputPrice')}</span>
            <span className="font-medium text-foreground" suppressHydrationWarning>
              {typeof outputPrice !== 'number'
                ? '—'
                : outputPrice === 0
                  ? t('free')
                  : formatUsd(outputPrice)}
              {typeof outputPrice === 'number' && (
                <span className="ml-1 text-muted-foreground">{t('perMillion')}</span>
              )}
            </span>
          </div>
        </div>
      )}

      {/* 中转站价格对比(2026-09-16 立):官方价 vs 实付价 + 倍率 + 缓存读写价 */}
      {model.relayPublic && !isMeteredRelay(model) && <RelayPriceCompare model={model} />}

      {/* 上架时间 — 单独一行,无容器包裹(仅当存在 releasedAt) */}
      {model.releasedAt && (
        <div className="flex items-center gap-1 text-label text-muted-foreground [&>span]:translate-y-[var(--text-vcenter-offset)]">
          <Calendar className="h-3 w-3" />
          <span>{t('market.releasedAt')}</span>
          <span className="ml-auto font-medium text-foreground">
            {formatDateOnly(model.releasedAt)}
          </span>
        </div>
      )}

      {model.features.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {/* P0-5g 中转站可用徽章(优先展示,占第一位) */}
          {model.relayPublic && (
            <RelayBadge multiplier={model.relayPriceMultiplier} variant="tag" />
          )}
          {/* 2026-08-29 立:用途分类徽章(聊天类不显示,避免刷屏) */}
          <ModelUsageBadge category={model.category} />
          {model.features.slice(0, model.relayPublic ? 3 : 4).map((f) => (
            <span
              key={f}
              className="rounded-md bg-cta/8 px-1.5 py-0.5 text-size-badge font-medium text-primary"
            >
              {f}
            </span>
          ))}
        </div>
      )}
      {/* P0-5g 中转站可用徽章(独立行展示,当无 features 时也要显示) */}
      {model.relayPublic && model.features.length === 0 && (
        <div className="flex flex-wrap gap-1">
          <RelayBadge multiplier={model.relayPriceMultiplier} variant="tag" />
        </div>
      )}

      {/*
        底部动作条(2026-12-15 立,李总定档):原来这里是整行「查看排名」按钮 +
        一行双按钮,两行三块实心按钮在 439px 窄面板里吃掉卡片近三分之一高度。
        现在收成一行小字链接,信息优先、动作仍可达:左边去排行榜,右边配置密钥与立即体验。
        可点层用 TapTarget(无外观可点层唯一出口),不覆盖按钮高度宽度,也不自搓外观。
      */}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-label [&>span]:translate-y-[var(--text-vcenter-offset)]">
        <TapTarget
          className="inline-flex items-center gap-1 rounded-xs text-muted-foreground transition-colors hover:text-foreground [&>span]:translate-y-[var(--text-vcenter-offset)]"
          onClick={(e) => {
            e.stopPropagation()
            handleViewRanking()
          }}
        >
          <Trophy className="h-3.5 w-3.5 text-amber-500" aria-hidden />
          <span>{t('market.viewRanking')}</span>
        </TapTarget>
        <div className="flex items-center gap-2.5 [&>span]:translate-y-[var(--text-vcenter-offset)]">
          {canConfigure && !isConfigured ? (
            <TapTarget
              className="inline-flex items-center gap-1 rounded-xs text-muted-foreground transition-colors hover:text-foreground [&>span]:translate-y-[var(--text-vcenter-offset)]"
              onClick={(e) => {
                e.stopPropagation()
                onConfigure(model)
              }}
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden />
              <span>{t('market.configureKey')}</span>
            </TapTarget>
          ) : model.relayPublic ? (
            <TapTarget
              className="inline-flex items-center gap-1 rounded-xs text-muted-foreground transition-colors hover:text-foreground [&>span]:translate-y-[var(--text-vcenter-offset)]"
              onClick={(e) => {
                e.stopPropagation()
                onRelayKeys()
              }}
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden />
              <span>{t('market.getRelayKey')}</span>
            </TapTarget>
          ) : null}
          <TapTarget
            className="inline-flex items-center gap-1 rounded-xs font-medium text-primary transition-colors hover:text-primary/80 [&>span]:translate-y-[var(--text-vcenter-offset)]"
            onClick={(e) => {
              e.stopPropagation()
              onTry(model)
            }}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
            <span>{t('market.tryNow')}</span>
            <ArrowRight className="h-3 w-3" aria-hidden />
          </TapTarget>
        </div>
      </div>
    </Card>
  )
}

function ModelCardList({
  model,
  isFavorite,
  isConfigured,
  canConfigure,
  onCardClick,
  onTry,
  onToggleFavorite,
  onConfigure,
  onRelayKeys,
}: {
  model: Model
  isFavorite: boolean
  isConfigured: boolean
  canConfigure: boolean
  onCardClick: (m: Model) => void
  onTry: (m: Model) => void
  onToggleFavorite: (id: string) => void
  onConfigure: (m: Model) => void
  /** P0-5g 中转站「获取 API Key」回调(跳转 developer/relay/keys) */
  onRelayKeys: () => void
}) {
  const t = useTranslations('models')
  const tChat = useTranslations('chat')
  const router = useRouter()
  const vendorLabel = resolveVendorDisplayName(model.provider, tChat)

  const handleViewRanking = () => {
    router.push(`/news/ai-news?model=${encodeURIComponent(model.id)}`)
  }

  return (
    <Card
      role="button"
      tabIndex={0}
      onClick={() => onCardClick(model)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onCardClick(model)
        }
      }}
      className="group flex cursor-pointer flex-wrap items-center gap-3 p-3 transition-all hover:bg-accent/40 focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-stroke-focus"
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-muted text-foreground transition-colors group-hover:bg-cta/10 group-hover:text-primary">
        <BrandIcon vendor={model.provider} size={18} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5 [&>span]:translate-y-[var(--text-vcenter-offset)]">
          <span className="truncate section-title-sm">
            {model.name.startsWith('model.') ? t(model.name) : model.name}
          </span>
          {model.highlight && (
            <Sparkles
              className="h-3 w-3 shrink-0 text-amber-500"
              aria-label={t('detail.highlight')}
            />
          )}
          <span className="truncate text-label text-muted-foreground">{vendorLabel}</span>
          {/* 配置状态 inline 徽章 */}
          {isConfigured && (
            <Tooltip content={t('quickKey.configured')}>
              <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-emerald-100 px-1.5 py-0.5 text-size-badge font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
                <CheckCircle2 className="h-2.5 w-2.5" />
                {t('quickKey.configured')}
              </span>
            </Tooltip>
          )}
          {/* P0-5g 中转站可用 inline 徽章(nowrap:439px 面板里被挤时宁可换行,不竖排四字) */}
          {model.relayPublic && (
            <span className="shrink-0 whitespace-nowrap">
              <RelayBadge multiplier={model.relayPriceMultiplier} variant="tag" />
            </span>
          )}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-size-caption text-muted-foreground [&>span]:translate-y-[var(--text-vcenter-offset)]">
          <span className="inline-flex items-center gap-0.5">
            <Cpu className="h-3 w-3" />
            {formatContext(model.contextLength)}
          </span>
          {isMeteredRelay(model) ? (
            <RelayMeteredInline model={model} />
          ) : model.relayPublic ? (
            <span className="inline-flex items-center gap-0.5" suppressHydrationWarning>
              <Zap className="h-3 w-3" />
              {formatCny(
                (model.relayEffectiveInputPricePer1k ?? model.relayInputPricePer1k ?? 0) * 10,
              )}
              {t('perMillion')}
            </span>
          ) : (
            <span className="inline-flex items-center gap-0.5" suppressHydrationWarning>
              <Zap className="h-3 w-3" />
              {typeof model.inputPrice !== 'number'
                ? '—'
                : model.inputPrice === 0
                  ? t('free')
                  : formatUsd(model.inputPrice)}
              {typeof model.inputPrice === 'number' && (
                <span className="text-muted-foreground/70">
                  /{t('perMillion').replace('/', '')}
                </span>
              )}
            </span>
          )}
          {model.releasedAt && (
            <span className="inline-flex items-center gap-0.5">
              <Calendar className="h-3 w-3" />
              {formatDateOnly(model.releasedAt)}
            </span>
          )}
          {model.features.slice(0, 2).map((f) => (
            <span
              key={f}
              className="rounded-md bg-cta/8 px-1.5 py-0.5 text-size-badge font-medium text-primary"
            >
              {f}
            </span>
          ))}
        </div>
      </div>

      <FavoriteStar
        isFavorite={isFavorite}
        onClick={(e) => {
          e.stopPropagation()
          onToggleFavorite(model.id)
        }}
        className="shrink-0"
      />

      {/*
        List 视图动作区(2026-12-15 二修):第一版把四颗描边按钮收成"右侧一列小字",
        但列宽仍有 ~87px,在 439px 面板里模型名被截成「OpenAI Fas…」、「中转站可用」
        徽章被压成竖排四字。二修改成**信息区内的第三行**横排小字:动作拿到整行宽度,
        名称/价格/徽章各归其位,一行放不下时自然换行,不再挤压信息。
      */}
      <div className="flex basis-full flex-wrap items-center gap-x-3 gap-y-1 pl-12 text-label">
        <TapTarget
          className="inline-flex items-center gap-1 rounded-xs text-muted-foreground transition-colors hover:text-foreground"
          onClick={(e) => {
            e.stopPropagation()
            handleViewRanking()
          }}
        >
          <Trophy className="h-3.5 w-3.5 text-amber-500" aria-hidden />
          <span>{t('market.viewRanking')}</span>
        </TapTarget>
        {canConfigure && !isConfigured && (
          <TapTarget
            className="inline-flex items-center gap-1 rounded-xs text-muted-foreground transition-colors hover:text-foreground"
            onClick={(e) => {
              e.stopPropagation()
              onConfigure(model)
            }}
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden />
            <span>{t('market.configureKey')}</span>
          </TapTarget>
        )}
        {model.relayPublic && !canConfigure && (
          <TapTarget
            className="inline-flex items-center gap-1 rounded-xs text-muted-foreground transition-colors hover:text-foreground"
            onClick={(e) => {
              e.stopPropagation()
              onRelayKeys()
            }}
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden />
            <span>{t('market.getRelayKey')}</span>
          </TapTarget>
        )}
        <TapTarget
          className="inline-flex items-center gap-1 rounded-xs font-medium text-primary transition-colors hover:text-primary/80"
          onClick={(e) => {
            e.stopPropagation()
            onTry(model)
          }}
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          <span>{t('market.tryNow')}</span>
        </TapTarget>
      </div>
    </Card>
  )
}

/** 收藏星标按钮:点击切换收藏状态,stopPropagation 防止触发卡片点击 */
function FavoriteStar({
  isFavorite,
  onClick,
  className,
}: {
  isFavorite: boolean
  onClick: (e: React.MouseEvent) => void
  className?: string
}) {
  const t = useTranslations('models')
  return (
    <Button
      size="icon"
      aria-label={
        isFavorite ? t('market.ariaLabel.removeFavorite') : t('market.ariaLabel.addFavorite')
      }
      onClick={onClick}
      className={cn(
        isFavorite ? 'text-rose-500' : 'text-muted-foreground/60 hover:text-rose-500',
        className,
      )}
      variant="icon-muted"
    >
      <Heart className={cn('transition-transform hover:scale-110', isFavorite && 'fill-current')} />
    </Button>
  )
}

/**
 * 配置状态徽章:
 * - 已配置: 绿色 ✓「已配置」
 * - 可配置但未配置: 黄色 ⚠「可配置」(点击 → 一键配置)
 * - 无预置模板: 不渲染
 *
 * variant=absolute: 右上角浮层(grid 视图,绝对定位避开收藏按钮 right-3)
 * variant=inline: 内嵌一行(list 视图或详情对话框 header)
 */
function ConfiguredBadge({
  isConfigured,
  canConfigure,
  onConfigure,
  variant = 'inline',
}: {
  isConfigured: boolean
  canConfigure: boolean
  onConfigure?: (e: React.MouseEvent) => void
  variant?: 'absolute' | 'inline'
}) {
  const t = useTranslations('models')

  if (isConfigured) {
    const baseCls =
      'inline-flex items-center gap-0.5 rounded bg-emerald-100 px-1.5 py-0.5 text-size-badge font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400'
    return (
      <Tooltip content={t('quickKey.configured')}>
        <span className={cn(baseCls, variant === 'absolute' && 'absolute left-3 top-3 z-10')}>
          <CheckCircle2 className="h-2.5 w-2.5" />
          {t('quickKey.configured')}
        </span>
      </Tooltip>
    )
  }

  if (canConfigure && onConfigure) {
    const baseCls =
      'inline-flex h-5 items-center gap-0.5 rounded bg-amber-50 px-1.5 text-size-badge font-medium text-amber-700 transition-colors hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-400 dark:hover:bg-amber-950/60'
    if (variant === 'absolute') {
      return (
        <Tooltip content={t('market.configureKey')}>
          <button
            type="button"
            className={cn(baseCls, 'absolute left-3 top-3 z-10')}
            onClick={onConfigure}
          >
            <TriangleAlert className="h-2.5 w-2.5" />
            {t('quickKey.notConfigured')}
          </button>
        </Tooltip>
      )
    }
    return (
      <Tooltip content={t('market.configureKey')}>
        <button type="button" className={baseCls} onClick={onConfigure}>
          <TriangleAlert className="h-2.5 w-2.5" />
          {t('quickKey.notConfigured')}
        </button>
      </Tooltip>
    )
  }

  return null
}

/** 厂商筛选下一款模型都没有时的专属空态(2026-12-16 立):不再误导成"筛选没选对" */
function ProviderEmptyState({ onViewAll }: { onViewAll: () => void }) {
  const t = useTranslations('models')
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl bg-muted/30 py-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <TriangleAlert className="h-5 w-5" />
      </div>
      <div className="space-y-1">
        <p className="text-body font-medium text-foreground">{t('market.providerEmptyTitle')}</p>
        <p className="max-w-md text-label text-muted-foreground">{t('market.providerEmptyHint')}</p>
      </div>
      <Button variant="outline" size="sm" className="gap-1.5" onClick={onViewAll}>
        <ArrowRight className="h-3.5 w-3.5" />
        {t('market.viewAllModels')}
      </Button>
    </div>
  )
}

/** 被「只看最新最强」全部折叠时的空态:给出真实原因与一键切换出口(2026-12-16 立) */
function TierHiddenEmptyState({ count, onShowAll }: { count: number; onShowAll: () => void }) {
  const t = useTranslations('models')
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl bg-muted/30 py-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <History className="h-5 w-5" />
      </div>
      <div className="space-y-1">
        <p className="text-body font-medium text-foreground">
          {t('market.hiddenByLatestOnlyTitle')}
        </p>
        <p className="max-w-md text-label text-muted-foreground">
          {t('market.hiddenByLatestOnlyHint', { count })}
        </p>
      </div>
      <Button variant="outline" size="sm" className="gap-1.5" onClick={onShowAll}>
        <History className="h-3.5 w-3.5" />
        {t('market.includeHistory', { count })}
      </Button>
    </div>
  )
}

function EmptyState({ onReset }: { onReset: () => void }) {
  const t = useTranslations('models')
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl bg-muted/30 py-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <Search className="h-5 w-5" />
      </div>
      <p className="text-body text-muted-foreground">{t('market.empty')}</p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button variant="outline" size="sm" className="gap-1.5" onClick={onReset}>
          <RotateCcw className="h-3.5 w-3.5" />
          {t('market.resetFilters')}
        </Button>
        {/* 筛选无结果不再只有"重置"一条路:让 AI 按用途反推候选模型(§0b) */}
        <AiAssistButton ctx={{ channel: 'search', errorCode: 'models.market_empty' }} />
      </div>
    </div>
  )
}

/**
 * 中转站可用徽章(P0-5g,2026-07-29 立)。
 *
 * 模型已上架到中转站(isRelayPublic=true)时展示,提示用户可:
 * - 用平台 API Key 通过 OpenAI 兼容 /v1/chat/completions 端点调用此模型
 * - 在 developer/relay/keys 创建/管理 API Key
 *
 * variant:
 * - 'badge': 仅徽章(用在 grid 卡片 features 区 / list 卡片 inline)
 * - 'tag': 小尺寸 tag(用在 grid 卡片 features 内)
 */
function RelayBadge({
  multiplier,
  variant = 'badge',
}: {
  multiplier?: number
  variant?: 'badge' | 'tag'
}) {
  const t = useTranslations('models')
  const hasMultiplier =
    typeof multiplier === 'number' && multiplier > 0 && Math.abs(multiplier - 1) > 0.001
  const tooltipText = hasMultiplier
    ? t('market.relayBadgeTooltipMultiplier', { multiplier: multiplier!.toFixed(2) })
    : t('market.relayBadgeTooltip')

  if (variant === 'tag') {
    return (
      <Tooltip content={tooltipText}>
        <span className="inline-flex items-center gap-0.5 rounded-md bg-sky-100 px-1.5 py-0.5 text-size-badge font-medium text-sky-700 dark:bg-sky-950 dark:text-sky-400">
          <Cable className="h-2.5 w-2.5" />
          {t('market.relayAvailable')}
        </span>
      </Tooltip>
    )
  }
  return (
    <Tooltip content={tooltipText}>
      <span className="inline-flex items-center gap-0.5 rounded-md bg-sky-100 px-1.5 py-0.5 text-size-badge font-medium text-sky-700 dark:bg-sky-950 dark:text-sky-400">
        <Cable className="h-2.5 w-2.5" />
        {t('market.relayAvailable')}
      </span>
    </Tooltip>
  )
}

/** 分/千 token → 元/百万 token(换算 = 分/千 × 1000 ÷ 100 = ×10);展示时按实时汇率折算 */
function toYuanPerMillion(centsPer1k: number): number {
  const yuan = (Number(centsPer1k) || 0) * 10
  return Number.isFinite(yuan) ? yuan : 0
}

/**
 * 中转站价格对比块(2026-09-16 立)。
 *
 * 对齐同类中转站的价格透明度:把"官方参考价 vs 中转站实付价"并排展示,
 * 并给出定价倍率(含分时高峰)、缓存读/写价与订阅专享标记。
 * 价格统一换算为「¥/百万 token」,与卡片上方既有价格行口径一致。
 * 仅在模型已上架中转站(relayPublic)时渲染。
 */
function RelayPriceCompare({ model }: { model: Model }) {
  const t = useTranslations('models')
  // 媒体/动态成本模型没有 token 单价,不能走“标准价/实付价”这一套 token 展示。
  if (isMeteredRelay(model)) return <RelayMeteredPanel model={model} />
  const officialIn = model.relayOfficialInputPricePer1k ?? 0
  const paidIn = model.relayEffectiveInputPricePer1k ?? model.relayInputPricePer1k ?? 0
  const paidOut = model.relayEffectiveOutputPricePer1k ?? model.relayOutputPricePer1k ?? 0
  const cacheRead = model.relayCacheReadPricePer1k ?? 0
  const cacheWrite = model.relayCacheWritePricePer1k ?? 0
  const peak = model.relayPeakMultiplier ?? 1
  const plans = model.relaySubscriptionPlans ?? []
  const isPeak = peak > 1.001
  const isOffPeak = peak < 0.999
  const cheaper = officialIn > 0 && paidIn > 0 && paidIn < officialIn

  return (
    <div className="space-y-1 rounded-md border border-stroke-info-soft bg-sky-500/5 px-2 py-1.5 text-label">
      {officialIn > 0 && (
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">{t('relay.officialPrice')}</span>
          <span className="tabular-nums text-muted-foreground" suppressHydrationWarning>
            {formatCny(toYuanPerMillion(officialIn))}
            <span className="ml-0.5">{t('perMillion')}</span>
          </span>
        </div>
      )}
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground">{t('relay.paidPrice')}</span>
        <span
          className={cn(
            'inline-flex items-center gap-1 font-medium tabular-nums',
            cheaper ? 'text-emerald-600' : 'text-foreground',
          )}
          suppressHydrationWarning
        >
          {formatCny(toYuanPerMillion(paidIn))}
          <span className="font-normal text-muted-foreground">{t('perMillion')}</span>
        </span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground">{t('market.outputPrice')}</span>
        <span className="tabular-nums" suppressHydrationWarning>
          {formatCny(toYuanPerMillion(paidOut))}
          <span className="ml-0.5 text-muted-foreground">{t('perMillion')}</span>
        </span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground">{t('relay.multiplier')}</span>
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <span>×{(model.relayPriceMultiplier ?? 1).toFixed(2)}</span>
          {isPeak && (
            <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-size-badge font-medium text-amber-700 dark:bg-amber-950 dark:text-amber-400">
              {t('relay.peak')} ×{peak.toFixed(2)}
            </span>
          )}
          {isOffPeak && (
            <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-size-badge font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
              {t('relay.offPeak')} ×{peak.toFixed(2)}
            </span>
          )}
        </span>
      </div>
      {(cacheRead > 0 || cacheWrite > 0) && (
        <div className="flex items-center justify-between text-size-caption text-muted-foreground">
          <span>
            {t('relay.cacheRead')} / {t('relay.cacheWrite')}
          </span>
          <span className="tabular-nums" suppressHydrationWarning>
            {formatCny(toYuanPerMillion(cacheRead))} / {formatCny(toYuanPerMillion(cacheWrite))}
          </span>
        </div>
      )}
      {plans.length > 0 && (
        <div className="flex items-center justify-between text-size-caption">
          <span className="text-muted-foreground">{t('relay.subscriptionOnly')}</span>
          <span className="truncate pl-2 text-sky-700 dark:text-sky-400">{plans.join(' · ')}</span>
        </div>
      )}
    </div>
  )
}

/** 压缩连续星期为区间显示(如 [1,2,3,4,5] → "周一-周五");按语言取星期名,空 = 每天文本 */
function peakDaysLabel(days: number[], weekdayNames: string[], allDaysText: string): string {
  if (!days.length) return allDaysText
  const sorted = [...days].sort((a, b) => a - b)
  const parts: string[] = []
  let start = sorted[0]!
  let prev = start
  for (let i = 1; i <= sorted.length; i++) {
    const cur = sorted[i]
    if (cur !== prev + 1) {
      parts.push(
        start === prev
          ? (weekdayNames[start] ?? String(start))
          : `${weekdayNames[start] ?? start}-${weekdayNames[prev] ?? prev}`,
      )
      start = cur!
    }
    prev = cur!
  }
  return parts.join('/')
}

/**
 * 分时(高峰/低谷)定价规则条(2026-09-16 立)。
 * 紧凑展示启用中的规则:规则名 / 适用范围 / 星期 / 时段 / 倍率。
 * 数据源 /api/relay/models/public 的 peakWindows;接口失败降级空数组,整条隐藏。
 */
function RelayPeakWindowsBar({ windows }: { windows: RelayPeakWindow[] }) {
  const t = useTranslations('models')
  const weekdayNames = t('relay.timeRuleWeekdayNames').split(',')
  const minuteLabel = (m: number) =>
    `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  return (
    <div className="rounded-md border border-stroke-info-soft bg-sky-500/5 px-3 py-2">
      <p className="flex items-center gap-1.5 text-label font-medium text-sky-700 dark:text-sky-400 [&>span]:translate-y-[var(--text-vcenter-offset)]">
        <Clock className="h-3 w-3" aria-hidden />
        <span>{t('relay.timeRules')}</span>
      </p>
      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-size-caption text-muted-foreground">
        {windows.map((w) => (
          <span key={w.ruleName} className="inline-flex flex-wrap items-center gap-1">
            <span className="font-medium text-foreground">{w.ruleName}</span>
            <span>{w.modelId ?? t('relay.timeRuleAllModels')}</span>
            <span>{peakDaysLabel(w.daysOfWeek, weekdayNames, t('relay.timeRuleAllDays'))}</span>
            <span className="tabular-nums">
              {minuteLabel(w.startMinute)}–{minuteLabel(w.endMinute === 1440 ? 1439 : w.endMinute)}
            </span>
            <span className="font-medium tabular-nums text-foreground">
              ×{w.multiplier.toFixed(2)}
            </span>
          </span>
        ))}
      </div>
    </div>
  )
}

// 上下文长度格式化已收口到 helpers/models-format.ts（2026-12-15）：
// 一张卡片 + 详情弹窗共用同一实现，缺失值统一显示「—」而不是 undefined。
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
