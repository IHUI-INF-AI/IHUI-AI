// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { resolveVendorDisplayName } from '@/components/chat/fallback-models'
import {
  ArrowRight,
  CheckCircle2,
  Gift,
  Grid2x2,
  Heart,
  List,
  Sparkles,
  TriangleAlert,
  History,
} from 'lucide-react'
import type { RelayPeakWindow } from './helpers'
import {
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useChatStore } from '@/stores/chat'
import { useAuthStore } from '@/stores/auth'
import { fetchConfigs } from '@/lib/user-llm-configs'
import { providerToTemplateCode, hasPresetTemplate } from '@/lib/llm-templates'
import { cn } from '@/lib/utils'
import {
  MODEL_CATEGORY_META,
  MODEL_CATEGORY_ORDER,
  isArchivedModel,
  normalizeCategory,
  normalizeTier,
  type ModelUsageCategory,
} from '@ihui/shared'
import { relayComparablePrice } from './RelayMeteredPrice'
import { getFavoriteModelIds, toggleFavoriteModel, SORT_KEY, QUICK_FILTER_KEY } from './helpers'
import { isFreeModel } from './helpers/models-format'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import type { Model, QuickFilter, SortKey, ViewMode } from './types'

/** 模型详情与一键配置 Key 弹窗按需加载,模型广场首屏不再打包两套弹窗。 */
const ModelDetailDialog = dynamic(
  () => import('./ModelDetailDialog').then((m) => m.ModelDetailDialog),
  { loading: () => null },
)
const QuickKeyDialog = dynamic(() => import('./QuickKeyDialog').then((m) => m.QuickKeyDialog), {
  loading: () => null,
})
import {
  EmptyState,
  FilterChip,
  ModelCardGridMemo,
  ModelCardListMemo,
  ProviderEmptyState,
  RelayPeakWindowsBar,
  TierHiddenEmptyState,
} from './model-card-parts'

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

  /** P0-5g 网关「获取 API Key」快捷入口:跳转到 developer/relay/keys(未登录先引导登录) */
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
        <SearchInput
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('market.searchPlaceholder')}
          wrapperClassName="w-full min-[1024px]:max-w-sm"
        />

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
            className="h-5 w-5 animate-spin rounded-full border-2 border-line-container border-t-line-selected"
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
      {dialogOpen ? (
        <ModelDetailDialog
          model={selected}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          isConfigured={selected ? isModelConfigured(selected) : false}
          canConfigure={selected ? hasPresetTemplate(selected.provider) : false}
          onConfigure={handleOpenQuickKey}
        />
      ) : null}

      {/* 一键配置 API Key 弹窗 */}
      {qkOpen ? (
        <QuickKeyDialog
          model={qkTarget}
          open={qkOpen}
          onOpenChange={setQkOpen}
          onSaved={() => {
            // 保存成功后刷新 cfgData(query 已 invalidate,useQuery 自动重取)
          }}
        />
      ) : null}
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
