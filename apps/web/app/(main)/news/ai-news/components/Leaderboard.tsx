// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import {
  Trophy,
  TrendingUp,
  TrendingDown,
  Minus,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  GitCompare,
  Star,
  Settings2,
  Bot,
  MessageSquare,
  Palette,
  Film,
  Music,
  Ruler,
  Sparkles,
  Check,
} from 'lucide-react'
import { ArrowUpDown } from '@/components/icons/lucide-safe'
import { Button, SelectableChip, TapTarget } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import type { LeaderboardEntry, LeaderboardCategory } from '@/lib/ai-news-api'
import { ModelDetailDialog } from './ModelDetailDialog'
import { ModelCompareBar } from './ModelCompareBar'
import { ModelCompareDialog } from './ModelCompareDialog'
import { LeaderboardFrontier } from './LeaderboardFrontier'
import { LeaderboardSliceBar } from './LeaderboardInsights'
import {
  applyLeaderboardSlice,
  leaderboardEntryTraits,
  type LeaderboardSliceKey,
} from '@ihui/shared/news'
import { parseNumeric, highlight } from './text-utils'
// 向后兼容:旧导入 `import { parseNumeric } from './Leaderboard'` 仍可用

import { toast } from '@/components/common/Toaster'
import { Tooltip } from '@/components/feedback'

interface Props {
  entries: LeaderboardEntry[]
}

/** 可排序字段 */
type SortField =
  | 'arenaScore'
  | 'winRate'
  | 'voteCount'
  | 'contextWindow'
  | 'maxOutput'
  | 'inputPrice'
  | 'outputPrice'
  | 'releaseDate'

type SortDir = 'asc' | 'desc'

/** localStorage 排序偏好:按分类记忆 sortField + sortDir */
const SORT_PREF_KEY = 'leaderboard-sort-pref'
const DEFAULT_SORT = { field: 'arenaScore' as SortField, dir: 'desc' as SortDir }

function readSortPref(category: string): { field: SortField; dir: SortDir } {
  try {
    const raw = localStorage.getItem(SORT_PREF_KEY)
    if (!raw) return DEFAULT_SORT
    const all = JSON.parse(raw) as Record<string, { field: SortField; dir: SortDir }>
    return all[category] ?? DEFAULT_SORT
  } catch {
    return DEFAULT_SORT
  }
}

function writeSortPref(category: string, field: SortField, dir: SortDir) {
  try {
    const raw = localStorage.getItem(SORT_PREF_KEY)
    const all = raw ? (JSON.parse(raw) as Record<string, { field: SortField; dir: SortDir }>) : {}
    all[category] = { field, dir }
    localStorage.setItem(SORT_PREF_KEY, JSON.stringify(all))
  } catch {
    // SSR / 隐私模式 / 配额溢出,静默降级
  }
}

/** localStorage 对比列表:只存 id 数组,恢复时按 id 匹配 entries */
const COMPARE_KEY = 'ai-news-compare-list'

function readCompareList(): string[] {
  try {
    const raw = localStorage.getItem(COMPARE_KEY)
    if (!raw) return []
    return JSON.parse(raw) as string[]
  } catch {
    return []
  }
}

function writeCompareList(entries: LeaderboardEntry[]) {
  try {
    const ids = entries.map((e) => e.id)
    localStorage.setItem(COMPARE_KEY, JSON.stringify(ids))
  } catch {
    // SSR / 隐私模式 / 配额溢出,静默降级
  }
}

/** localStorage 收藏列表:存 id 数组 */
const FAV_KEY = 'ai-news-fav-list'

function readFavList(): string[] {
  try {
    const raw = localStorage.getItem(FAV_KEY)
    if (!raw) return []
    return JSON.parse(raw) as string[]
  } catch {
    return []
  }
}

function writeFavList(ids: string[]) {
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify(ids))
  } catch {
    // SSR / 隐私模式 / 配额溢出,静默降级
  }
}

/** localStorage 列显隐:存被隐藏的字段数组 */
const COLS_KEY = 'ai-news-col-hidden'

/** 可隐藏的 sortable 列(模型/厂商/变化/排名/操作不可隐藏) */
const HIDABLE_COLS: SortField[] = [
  'arenaScore',
  'winRate',
  'voteCount',
  'contextWindow',
  'maxOutput',
  'inputPrice',
  'outputPrice',
  'releaseDate',
]

function readColHidden(): string[] {
  try {
    const raw = localStorage.getItem(COLS_KEY)
    if (!raw) return []
    return JSON.parse(raw) as string[]
  } catch {
    return []
  }
}

function writeColHidden(fields: string[]) {
  try {
    localStorage.setItem(COLS_KEY, JSON.stringify(fields))
  } catch {
    // SSR / 隐私模式 / 配额溢出,静默降级
  }
}

/** 分类 Tab 配置(labelKey 指向 i18n 键,运行时用 t() 读取) */
const CATEGORY_TABS: Array<{
  key: LeaderboardCategory
  labelKey: string
  icon: React.ComponentType<{ className?: string }>
}> = [
  { key: 'overall', labelKey: 'leaderboard.categoryOverall', icon: Trophy },
  { key: 'llm', labelKey: 'leaderboard.categoryLlm', icon: MessageSquare },
  { key: 'image', labelKey: 'leaderboard.categoryImage', icon: Palette },
  { key: 'video', labelKey: 'leaderboard.categoryVideo', icon: Film },
  { key: 'multimodal', labelKey: 'leaderboard.categoryMultimodal', icon: Sparkles },
  { key: 'agent', labelKey: 'leaderboard.categoryAgent', icon: Bot },
  { key: 'audio', labelKey: 'leaderboard.categoryAudio', icon: Music },
  { key: 'embedding', labelKey: 'leaderboard.categoryEmbedding', icon: Ruler },
]

/** LLM 子分类 Tab */
const LLM_SUBCATS: Array<{ key: string; labelKey: string }> = [
  { key: 'general', labelKey: 'leaderboard.subcatGeneral' },
  { key: 'coding', labelKey: 'leaderboard.subcatCoding' },
  { key: 'reasoning', labelKey: 'leaderboard.subcatReasoning' },
]

/** 排名颜色:Top 3 高亮 */
function rankBg(idx: number): string {
  if (idx === 0) return 'bg-amber-500 text-white'
  if (idx === 1) return 'bg-slate-400 text-white'
  if (idx === 2) return 'bg-orange-700 text-white'
  return 'bg-muted text-muted-foreground'
}

/** 排名变化箭头 */
function RankDelta({ delta }: { delta: number | null }) {
  if (delta === null) return <span className="text-size-badge text-muted-foreground/40">NEW</span>
  if (delta > 0)
    return (
      <span className="inline-flex items-center text-size-badge font-medium text-emerald-600">
        <TrendingUp className="h-2.5 w-2.5" />
        {delta}
      </span>
    )
  if (delta < 0)
    return (
      <span className="inline-flex items-center text-size-badge font-medium text-rose-600">
        <TrendingDown className="h-2.5 w-2.5" />
        {Math.abs(delta)}
      </span>
    )
  return <Minus className="h-2.5 w-2.5 text-muted-foreground/40" />
}

/** 格式化投票数 */
function formatVotes(n: number | null): string {
  if (n === null) return ''
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`
  return String(n)
}

/**
 * 大模型排行榜(参考 arena.ai/leaderboard)。
 * 竖向排列模型行(排名 + 模型名 + 厂商 + 评分 + 胜率 + 价格 + 上下文 + 发布时间)。
 * 分类 Tab 切换(总榜 + 6 类 + Agent),LLM 类有子分类 Tab。
 */
export function Leaderboard({ entries }: Props) {
  const t = useTranslations('aiNews')
  const [activeCategory, setActiveCategory] = React.useState<LeaderboardCategory>('overall')
  const [activeSubcat, setActiveSubcat] = React.useState<string>('general')
  const [viewMode, setViewMode] = React.useState<'table' | 'frontier'>('table')
  const [selectedEntry, setSelectedEntry] = React.useState<LeaderboardEntry | null>(null)
  // 列排序:从 localStorage 恢复 overall 分类的偏好
  const [sortField, setSortField] = React.useState<SortField>(() => readSortPref('overall').field)
  const [sortDir, setSortDir] = React.useState<SortDir>(() => readSortPref('overall').dir)
  const [compareList, setCompareList] = React.useState<LeaderboardEntry[]>([])
  const [showCompareDialog, setShowCompareDialog] = React.useState(false)
  const [searchQuery, setSearchQuery] = React.useState('')
  const [activeVendor, setActiveVendor] = React.useState<string | null>(null)
  const [activeSlice, setActiveSlice] = React.useState<LeaderboardSliceKey>('all')
  // 收藏:id 集合 + 仅看收藏筛选
  const [favIds, setFavIds] = React.useState<Set<string>>(() => new Set(readFavList()))
  const [favOnly, setFavOnly] = React.useState(false)
  // 列显隐:被隐藏的字段集合 + dropdown 开关
  const [colHidden, setColHidden] = React.useState<Set<string>>(() => new Set(readColHidden()))
  const [showColMenu, setShowColMenu] = React.useState(false)
  // URL ?model= 参数定位:从模型市场跳转过来时,自动切换分类 + 滚动到对应行 + 临时高亮
  const [highlightedModelId, setHighlightedModelId] = React.useState<string | null>(null)

  // 当前分类/子类下的基础集合（不含切片、搜索与厂商过滤，供切片计数与厂商索引联动）
  const scopeEntries = React.useMemo(() => {
    if (activeCategory === 'overall') return entries.filter((e) => e.isOverall)
    let list = entries.filter((e) => e.category === activeCategory && !e.isOverall)
    if (activeCategory === 'llm' && activeSubcat) {
      list = list.filter((e) => e.subcategory === activeSubcat)
    }
    return list
  }, [entries, activeCategory, activeSubcat])

  // 按当前 Tab 过滤 + 情报切片 + 搜索 + 厂商筛选
  const filtered = React.useMemo(() => {
    let list = applyLeaderboardSlice(scopeEntries, activeSlice)
    const q = searchQuery.trim().toLowerCase()
    if (q) {
      list = list.filter(
        (e) => e.modelName.toLowerCase().includes(q) || e.vendor.toLowerCase().includes(q),
      )
    }
    if (activeVendor) {
      list = list.filter((e) => e.vendor === activeVendor)
    }
    // 仅看收藏
    if (favOnly) {
      list = list.filter((e) => favIds.has(e.id))
    }
    return list
  }, [scopeEntries, activeSlice, searchQuery, activeVendor, favOnly, favIds])

  // 厂商索引点击：若当前分类没有该厂商，自动切到厂商的主分类，避免点完空白
  function selectVendorFromIndex(vendor: string, primaryCategory: string | null) {
    if (activeVendor === vendor) {
      setActiveVendor(null)
      return
    }
    setActiveSlice('all')
    setSearchQuery('')
    if (!scopeEntries.some((e) => e.vendor === vendor)) {
      const nextCategory = (
        primaryCategory && primaryCategory !== 'overall' ? primaryCategory : 'llm'
      ) as LeaderboardCategory
      if (CATEGORY_TABS.some((tab) => tab.key === nextCategory)) {
        setActiveCategory(nextCategory)
        if (nextCategory === 'llm') {
          const subcats = entries
            .filter(
              (e) => e.category === 'llm' && !e.isOverall && e.vendor === vendor && e.subcategory,
            )
            .map((e) => e.subcategory as string)
          setActiveSubcat(subcats[0] ?? 'general')
        }
      }
    }
    setActiveVendor(vendor)
  }

  // 当前分类下唯一厂商列表(用于厂商筛选 chip)
  const vendors = React.useMemo(() => {
    const set = new Set<string>()
    filtered.forEach((e) => set.add(e.vendor))
    return Array.from(set).sort()
  }, [filtered])

  // 排序:null 值永远排末尾(不管 asc/desc)
  const sorted = React.useMemo(() => {
    const dir = sortDir === 'asc' ? 1 : -1
    // 预计算每项的数值化字段,避免 sort 回调内重复 parseNumeric
    const cache = new Map<string, Record<SortField, number | string | null>>()
    for (const e of filtered) {
      cache.set(e.id, {
        arenaScore: e.arenaScore,
        winRate: e.winRate,
        voteCount: e.voteCount,
        contextWindow: parseNumeric(e.contextWindow),
        maxOutput: parseNumeric(e.maxOutput),
        inputPrice: parseNumeric(e.inputPrice),
        outputPrice: parseNumeric(e.outputPrice),
        releaseDate: e.releaseDate,
      })
    }
    const valueSort = activeSlice === 'value' && sortField === 'arenaScore'
    const valueScores = new Map<string, number | null>()
    if (valueSort) {
      for (const e of filtered) valueScores.set(e.id, leaderboardEntryTraits(e).valueScore)
    }
    return [...filtered].sort((a, b) => {
      if (valueSort) {
        const va = valueScores.get(a.id) ?? null
        const vb = valueScores.get(b.id) ?? null
        return (vb ?? -Infinity) - (va ?? -Infinity)
      }
      const va = cache.get(a.id)![sortField]
      const vb = cache.get(b.id)![sortField]
      // null 排末尾
      if (va === null && vb === null) return 0
      if (va === null) return 1
      if (vb === null) return -1
      if (va < vb) return -1 * dir
      if (va > vb) return 1 * dir
      return 0
    })
  }, [filtered, sortField, sortDir, activeSlice])

  // 点击表头排序:同字段切方向,不同字段切字段并默认降序 + 写入 localStorage
  function toggleSort(field: SortField) {
    if (field === sortField) {
      const next: SortDir = sortDir === 'asc' ? 'desc' : 'asc'
      setSortDir(next)
      writeSortPref(activeCategory, field, next)
    } else {
      setSortField(field)
      setSortDir('desc')
      writeSortPref(activeCategory, field, 'desc')
    }
  }

  /** 切换对比列表(最多 5 个) */
  function toggleCompare(entry: LeaderboardEntry) {
    setCompareList((prev) => {
      const exists = prev.some((e) => e.id === entry.id)
      let next: LeaderboardEntry[]
      if (exists) {
        next = prev.filter((e) => e.id !== entry.id)
      } else {
        if (prev.length >= 5) {
          toast.error(t('compare.maxToast'))
          return prev
        }
        next = [...prev, entry]
      }
      writeCompareList(next)
      return next
    })
  }

  /** 切换收藏 */
  function toggleFav(entry: LeaderboardEntry) {
    setFavIds((prev) => {
      const next = new Set(prev)
      if (next.has(entry.id)) {
        next.delete(entry.id)
      } else {
        next.add(entry.id)
      }
      writeFavList(Array.from(next))
      return next
    })
  }

  /** 切换列显隐 */
  function toggleCol(field: SortField) {
    setColHidden((prev) => {
      const next = new Set(prev)
      if (next.has(field)) {
        next.delete(field)
      } else {
        next.add(field)
      }
      writeColHidden(Array.from(next))
      return next
    })
  }

  /** 列是否可见 */
  function colVisible(field: SortField): boolean {
    return !colHidden.has(field)
  }

  // 切换分类时重置子分类 + 恢复该分类的排序偏好 + 重置搜索
  // 注：厂商筛选由分类 Tab 点击处清理；厂商索引用「切分类 + 设厂商」一次完成，不能被 effect 覆盖
  React.useEffect(() => {
    if (activeCategory !== 'llm') setActiveSubcat('')
    const pref = readSortPref(activeCategory)
    setSortField(pref.field)
    setSortDir(pref.dir)
    setSearchQuery('')
  }, [activeCategory])

  // 从 localStorage 恢复对比列表(按 id 匹配 entries)
  React.useEffect(() => {
    const ids = readCompareList()
    if (ids.length > 0) {
      const restored = entries.filter((e) => ids.includes(e.id))
      if (restored.length > 0) setCompareList(restored)
    }
  }, [entries])

  // URL ?model= 参数定位:从模型市场「查看排名」按钮跳转过来时,
  // 自动切换到该模型所在的分类 + 子分类,滚动到对应行并临时高亮 3 秒
  React.useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    const modelId = params.get('model')
    if (!modelId || entries.length === 0) return
    // 同时匹配 modelId 和 id(模型市场侧传的是 Model.id,可能与 LeaderboardEntry.modelId 或 .id 一致)
    const targetEntry = entries.find((e) => e.modelId === modelId || e.id === modelId)
    if (!targetEntry) return
    // 切换到该模型所在的分类 + 子分类
    if (targetEntry.category !== activeCategory) {
      setActiveCategory(targetEntry.category)
    }
    if (targetEntry.category === 'llm' && targetEntry.subcategory) {
      setActiveSubcat(targetEntry.subcategory)
    }
    // 等待分类切换 + DOM 渲染完成后,滚动到对应行 + 高亮 3 秒
    const scrollTimer = setTimeout(() => {
      const row = document.getElementById(`leaderboard-row-${targetEntry.modelId}`)
      if (!row) return
      row.scrollIntoView({ behavior: 'smooth', block: 'center' })
      setHighlightedModelId(targetEntry.modelId)
    }, 600)
    // 3.6 秒后清除高亮(scrollTimer 600ms + 高亮持续 3000ms)
    const clearTimer = setTimeout(() => setHighlightedModelId(null), 3600)
    return () => {
      clearTimeout(scrollTimer)
      clearTimeout(clearTimer)
    }
    // 仅 mount 时执行一次(entries 已由服务端 fetch 传入)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries])

  /** 渲染排序图标 */
  function SortIcon({ field }: { field: SortField }) {
    if (sortField !== field)
      return <ArrowUpDown className="ml-0.5 inline h-2.5 w-2.5 text-muted-foreground/40" />
    return sortDir === 'asc' ? (
      <ArrowUp className="ml-0.5 inline h-2.5 w-2.5 text-primary" />
    ) : (
      <ArrowDown className="ml-0.5 inline h-2.5 w-2.5 text-primary" />
    )
  }

  /** 可排序表头 props */
  function sortableTh(field: SortField, labelKey: string, align: 'left' | 'right' = 'right') {
    if (!colVisible(field)) return null
    return (
      <Tooltip content={t('leaderboard.sortHint')}>
        <th
          className={`px-3 py-2 ${align === 'right' ? 'text-right' : 'text-left'} font-medium cursor-pointer select-none hover:text-foreground transition-colors`}
          onClick={() => toggleSort(field)}
        >
          <span className="inline-flex items-center">
            {t(labelKey)}
            <SortIcon field={field} />
          </span>
        </th>
      </Tooltip>
    )
  }

  return (
    <section
      aria-label={t('leaderboard.label')}
      className="overflow-hidden rounded-lg bg-card shadow-elevation-sm"
    >
      {/* 头部 */}
      <div className="flex flex-wrap items-center gap-2 bg-cta/5 px-5 py-3">
        <Trophy className="h-4 w-4 text-primary" />
        <h2 className="section-title-sm">{t('leaderboard.title')}</h2>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label={t('leaderboard.viewSwitchLabel')}
            className="flex items-center gap-0.5 rounded-lg bg-muted/50 p-0.5"
          >
            {(['table', 'frontier'] as const).map((mode) => (
              <Button
                key={mode}
                variant="bare"
                type="button"
                aria-pressed={viewMode === mode}
                onClick={() => setViewMode(mode)}
                className={`h-auto rounded-md px-2.5 py-1 text-size-caption font-medium transition-colors ${
                  viewMode === mode
                    ? 'bg-cta text-cta-foreground'
                    : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                }`}
              >
                {t(mode === 'table' ? 'leaderboard.viewTable' : 'leaderboard.viewFrontier')}
              </Button>
            ))}
          </div>
          <span className="text-size-badge text-muted-foreground">{t('leaderboard.subtitle')}</span>
        </div>
      </div>

      {/* 分类 Tab */}
      <div className="flex flex-wrap items-center gap-1 bg-muted/20 px-3 py-2">
        {CATEGORY_TABS.map((tab) => (
          <Button
            variant="bare"
            key={tab.key}
            type="button"
            onClick={() => {
              setActiveVendor(null)
              setActiveCategory(tab.key)
            }}
            className={`h-auto inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-label font-medium transition-colors ${
              activeCategory === tab.key
                ? 'bg-cta text-cta-foreground'
                : 'text-muted-foreground hover:bg-accent hover:text-foreground'
            }`}
          >
            <tab.icon className="h-3.5 w-3.5" />
            {t(tab.labelKey)}
          </Button>
        ))}
      </div>

      {/* LLM 子分类 Tab */}
      {activeCategory === 'llm' ? (
        <div className="flex items-center gap-1 bg-muted/10 px-3 py-1.5">
          <span className="mr-1 text-size-badge text-muted-foreground">
            {t('leaderboard.llmSubcatLabel')}
          </span>
          {LLM_SUBCATS.map((sub) => (
            <TapTarget
              key={sub.key}
              type="button"
              onClick={() => setActiveSubcat(sub.key)}
              className={`rounded-md px-2 py-0.5 text-size-caption font-medium transition-colors ${
                activeSubcat === sub.key
                  ? 'bg-foreground text-background'
                  : 'text-muted-foreground hover:bg-accent'
              }`}
            >
              {t(sub.labelKey)}
            </TapTarget>
          ))}
        </div>
      ) : null}

      {/* 情报切片 + 厂商索引 + 口径说明 */}
      <LeaderboardSliceBar
        entries={entries}
        scopeEntries={scopeEntries}
        activeSlice={activeSlice}
        onSliceChange={setActiveSlice}
        activeVendor={activeVendor}
        onVendorSelect={selectVendorFromIndex}
        visibleCount={filtered.length}
      />

      {/* 搜索 + 厂商筛选 */}
      <div className="space-y-2 bg-muted/10 px-3 py-2">
        <SearchInput
          size="sm"
          clearable
          clearAriaLabel="clear"
          wrapperClassName="w-full"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t('leaderboard.searchPlaceholder')}
        />
        {vendors.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            <SelectableChip
              variant="tinted"
              size="sm"
              selected={activeVendor === null}
              onClick={() => setActiveVendor(null)}
              className="px-1.5 py-0.5 text-size-badge"
            >
              {t('leaderboard.allVendors')}
            </SelectableChip>
            {vendors.map((v) => (
              <SelectableChip
                key={v}
                variant="tinted"
                size="sm"
                selected={activeVendor === v}
                onClick={() => setActiveVendor((cur) => (cur === v ? null : v))}
                className="px-1.5 py-0.5 text-size-badge"
              >
                {v}
              </SelectableChip>
            ))}
          </div>
        ) : null}

        {/* 收藏筛选 + 列显隐 */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {/* 收藏筛选 Tab */}
          <div className="flex items-center gap-1">
            <SelectableChip
              variant="muted"
              size="sm"
              selected={!favOnly}
              onClick={() => setFavOnly(false)}
              className="gap-1 px-2 py-0.5 text-size-badge"
            >
              {t('leaderboard.favAll')}
            </SelectableChip>
            <SelectableChip
              variant="muted"
              size="sm"
              selected={favOnly}
              onClick={() => setFavOnly(true)}
              disabled={favIds.size === 0}
              className="gap-1 px-2 py-0.5 text-size-badge data-[state=on]:bg-amber-500/15 data-[state=on]:font-semibold data-[state=on]:text-amber-700 dark:data-[state=on]:text-amber-400"
            >
              <Star className={`h-2.5 w-2.5 ${favOnly ? 'fill-current' : ''}`} />
              {t('leaderboard.favOnly')}
              {favIds.size > 0 ? <span className="tabular-nums">{favIds.size}</span> : null}
            </SelectableChip>
          </div>

          {/* 列显隐 dropdown */}
          <div className="relative">
            <Button
              variant="ghost"
              size="xs"
              onClick={() => setShowColMenu((v) => !v)}
              className="h-auto gap-1 px-2 py-0.5 text-size-badge text-muted-foreground/70 hover:bg-accent/60 hover:text-foreground [&_svg]:size-2.5"
              aria-label={t('leaderboard.colVisibility')}
            >
              <Settings2 className="h-2.5 w-2.5" />
              {t('leaderboard.colVisibility')}
            </Button>
            {showColMenu ? (
              <>
                {/* 点击外部关闭 */}
                {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- 下拉菜单遮罩点击外部关闭;键盘用户通过 Escape/菜单项提供等价交互 */}
                <div className="fixed inset-0 z-overlay" onClick={() => setShowColMenu(false)} />
                <div className="absolute right-0 top-full z-popover mt-1 w-40 rounded-md border border-line-container-strong bg-popover p-1 shadow-elevation-md">
                  <p className="px-2 py-1 text-size-badge uppercase tracking-wide text-muted-foreground">
                    {t('leaderboard.colVisibilityHint')}
                  </p>
                  {HIDABLE_COLS.map((field) => {
                    const visible = colVisible(field)
                    const labelKeyMap: Record<SortField, string> = {
                      arenaScore: 'leaderboard.colArenaScore',
                      winRate: 'leaderboard.colWinRate',
                      voteCount: 'leaderboard.colVoteCount',
                      contextWindow: 'leaderboard.colContextWindow',
                      maxOutput: 'leaderboard.colMaxOutput',
                      inputPrice: 'leaderboard.colInputPrice',
                      outputPrice: 'leaderboard.colOutputPrice',
                      releaseDate: 'leaderboard.colReleaseDate',
                    }
                    return (
                      <TapTarget
                        key={field}
                        type="button"
                        onClick={() => toggleCol(field)}
                        className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-size-caption transition-colors hover:bg-accent"
                      >
                        <span
                          className={`inline-flex h-3 w-3 items-center justify-center rounded-md border border-line-container ${
                            visible
                              ? 'border-line-selected bg-cta text-cta-foreground'
                              : 'border-line-container-strong'
                          }`}
                        >
                          {visible ? <Check className="h-2.5 w-2.5" /> : null}
                        </span>
                        {t(labelKeyMap[field])}
                      </TapTarget>
                    )
                  })}
                </div>
              </>
            ) : null}
          </div>
        </div>
      </div>

      {viewMode === 'frontier' ? (
        <LeaderboardFrontier entries={filtered} onSelect={setSelectedEntry} />
      ) : null}

      {/* 表格 — 竖向排列模型行,参数横向排列 */}
      <div className="overflow-x-auto" hidden={viewMode !== 'table'}>
        <table className="w-full min-w-[920px] border-collapse text-body">
          <thead>
            <tr className="bg-muted/30 text-size-badge uppercase tracking-wide text-muted-foreground">
              <th className="w-8 px-2 py-2 text-center">
                <GitCompare className="inline h-3 w-3 text-muted-foreground" />
              </th>
              <th className="w-8 px-2 py-2 text-center">
                <Star className="inline h-3 w-3 text-muted-foreground" />
              </th>
              <th className="px-3 py-2 text-left font-medium">#</th>
              <th className="px-3 py-2 text-left font-medium">{t('leaderboard.colModel')}</th>
              <th className="px-3 py-2 text-left font-medium">{t('leaderboard.colVendor')}</th>
              {sortableTh('arenaScore', 'leaderboard.colArenaScore')}
              {sortableTh('winRate', 'leaderboard.colWinRate')}
              {sortableTh('voteCount', 'leaderboard.colVoteCount')}
              {sortableTh('contextWindow', 'leaderboard.colContextWindow')}
              {sortableTh('maxOutput', 'leaderboard.colMaxOutput')}
              {sortableTh('inputPrice', 'leaderboard.colInputPrice')}
              {sortableTh('outputPrice', 'leaderboard.colOutputPrice')}
              <th className="px-3 py-2 text-center font-medium">{t('leaderboard.colChange')}</th>
              {sortableTh('releaseDate', 'leaderboard.colReleaseDate', 'left')}
              <th className="px-3 py-2 text-right font-medium" />
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? (
              <tr>
                <td colSpan={15} className="px-3 py-8 text-center text-label text-muted-foreground">
                  {searchQuery || activeVendor || activeSlice !== 'all' ? (
                    <div className="space-y-2">
                      <p>{t('leaderboard.noMatch')}</p>
                      <Button
                        variant="bare"
                        type="button"
                        onClick={() => {
                          setSearchQuery('')
                          setActiveVendor(null)
                          setActiveSlice('all')
                        }}
                        className="h-auto inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-1 text-size-badge font-medium text-primary transition-colors hover:bg-cta/20"
                      >
                        {t('leaderboard.clearFilter')}
                      </Button>
                    </div>
                  ) : (
                    t('leaderboard.empty')
                  )}
                </td>
              </tr>
            ) : (
              sorted.map((entry, idx) => {
                const rank = entry.arenaRank ?? idx + 1
                return (
                  <tr
                    key={entry.id}
                    id={`leaderboard-row-${entry.modelId}`}
                    onClick={() => setSelectedEntry(entry)}
                    className={`cursor-pointer transition-colors hover:bg-accent/30 ${
                      highlightedModelId === entry.modelId
                        ? 'bg-amber-100 dark:bg-amber-950/40'
                        : ''
                    }`}
                  >
                    {/* 对比勾选 */}
                    <td className="px-2 py-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={compareList.some((c) => c.id === entry.id)}
                        onChange={() => toggleCompare(entry)}
                        className="h-3.5 w-3.5 cursor-pointer accent-primary"
                        aria-label={t('compare.label')}
                      />
                    </td>
                    {/* 收藏 */}
                    <td className="px-2 py-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                      <Button
                        variant="bare"
                        size="icon-3xs"
                        type="button"
                        onClick={() => toggleFav(entry)}
                        className="transition-colors hover:bg-accent"
                        aria-label={t('leaderboard.favToggle')}
                      >
                        <Star
                          className={`h-3.5 w-3.5 transition-colors ${
                            favIds.has(entry.id)
                              ? 'fill-amber-400 text-amber-500'
                              : 'text-muted-foreground/40 hover:text-amber-400'
                          }`}
                        />
                      </Button>
                    </td>
                    {/* 排名 */}
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded text-size-caption font-bold tabular-nums ${rankBg(idx)}`}
                      >
                        {rank}
                      </span>
                    </td>
                    {/* 模型名 — 单行竖向排列,核心亮点移至详情弹窗 */}
                    <td className="px-3 py-2.5">
                      <span className="text-label font-semibold leading-tight">
                        {highlight(entry.modelName, searchQuery)}
                      </span>
                    </td>
                    {/* 厂商 */}
                    <td className="px-3 py-2.5 text-label text-muted-foreground">
                      {highlight(entry.vendor, searchQuery)}
                    </td>
                    {/* Arena 评分 */}
                    {colVisible('arenaScore') ? (
                      <td className="px-3 py-2.5 text-right">
                        {entry.arenaScore ? (
                          <div className="flex flex-col items-end">
                            <span className="text-label font-bold tabular-nums">
                              {entry.arenaScore}
                            </span>
                            {entry.scoreCi ? (
                              <span className="text-size-badge text-muted-foreground">
                                ±{entry.scoreCi}
                              </span>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-label text-muted-foreground">-</span>
                        )}
                      </td>
                    ) : null}
                    {/* 胜率 */}
                    {colVisible('winRate') ? (
                      <td className="px-3 py-2.5 text-right text-label tabular-nums">
                        {entry.winRate !== null ? `${entry.winRate.toFixed(1)}%` : '-'}
                      </td>
                    ) : null}
                    {/* 投票数 */}
                    {colVisible('voteCount') ? (
                      <td className="px-3 py-2.5 text-right text-size-badge tabular-nums text-muted-foreground">
                        {formatVotes(entry.voteCount) || '-'}
                      </td>
                    ) : null}
                    {/* 上下文窗口 */}
                    {colVisible('contextWindow') ? (
                      <td className="px-3 py-2.5 text-right text-label tabular-nums">
                        {entry.contextWindow ?? '-'}
                      </td>
                    ) : null}
                    {/* 最大输出 */}
                    {colVisible('maxOutput') ? (
                      <td className="px-3 py-2.5 text-right text-label tabular-nums">
                        {entry.maxOutput ?? '-'}
                      </td>
                    ) : null}
                    {/* 输入价 */}
                    {colVisible('inputPrice') ? (
                      <td className="px-3 py-2.5 text-right text-label tabular-nums">
                        {entry.inputPrice ?? '-'}
                      </td>
                    ) : null}
                    {/* 输出价 */}
                    {colVisible('outputPrice') ? (
                      <td className="px-3 py-2.5 text-right text-label tabular-nums">
                        {entry.outputPrice ?? '-'}
                      </td>
                    ) : null}
                    {/* 排名变化 */}
                    <td className="px-3 py-2.5">
                      <div className="flex justify-center">
                        <RankDelta delta={entry.rankDelta} />
                      </div>
                    </td>
                    {/* 发布时间 */}
                    {colVisible('releaseDate') ? (
                      <td className="px-3 py-2.5 text-size-badge tabular-nums text-muted-foreground">
                        {entry.releaseDate ?? '-'}
                      </td>
                    ) : null}
                    {/* 独立详情页外链（阻止冒泡，避免触发弹窗） */}
                    <td className="px-3 py-2.5">
                      <Button
                        asChild
                        variant="bare"
                        size="icon-3xs"
                        aria-label={t('modelPage.detailLink')}
                        className="text-muted-foreground/60 transition-colors hover:bg-accent hover:text-foreground"
                      >
                        <Link
                          href={`/news/models/${encodeURIComponent(entry.modelId || entry.id)}`}
                          onClick={(e) => e.stopPropagation()}
                          aria-label={t('modelPage.detailLink')}
                          data-tooltip={t('modelPage.detailLink')}
                        >
                          <ChevronRight />
                        </Link>
                      </Button>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {/* 底部说明 */}
      <div
        className="flex items-center gap-2 bg-muted/10 px-4 py-2 text-size-badge text-muted-foreground"
        hidden={viewMode !== 'table'}
      >
        <span>{t('leaderboard.footerDataRef')}</span>
        <span className="ml-auto">
          {t('leaderboard.sortHint')} · {t('leaderboard.footerClickHint')}
        </span>
      </div>

      {/* 对比栏 */}
      {compareList.length >= 2 ? (
        <ModelCompareBar
          entries={compareList}
          onRemove={(id) =>
            setCompareList((prev) => {
              const next = prev.filter((e) => e.id !== id)
              writeCompareList(next)
              return next
            })
          }
          onClear={() => {
            setCompareList([])
            writeCompareList([])
          }}
          onCompare={() => setShowCompareDialog(true)}
        />
      ) : null}

      {/* 对比弹窗 */}
      <ModelCompareDialog
        entries={compareList}
        open={showCompareDialog}
        onClose={() => setShowCompareDialog(false)}
      />

      {/* 详情弹窗 */}
      {selectedEntry ? (
        <ModelDetailDialog
          entry={selectedEntry}
          open={!!selectedEntry}
          onClose={() => setSelectedEntry(null)}
          searchQuery={searchQuery}
        />
      ) : null}
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
