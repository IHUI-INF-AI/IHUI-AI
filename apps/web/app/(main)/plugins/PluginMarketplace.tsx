// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import {
  ArrowRight,
  Boxes,
  Check,
  Gift,
  Layers,
  Pin,
  Plus,
  Power,
  Search,
  Shield,
  Sparkles,
  X,
  Zap,
} from 'lucide-react'

import { Tooltip } from '@/components/feedback'
import { ChevronDown, ExternalLink } from '@/components/icons/lucide-safe'
import { Card, TapTarget, Button } from '@ihui/ui-react'
import { BrandIcon } from '@/components/ai/brand-icon'
import { Input } from '@ihui/ui-react'
import { usePlugins } from '@/hooks/use-plugins'
import { useDebounce } from '@/hooks/use-debounce'
import { useLocalStorage } from '@/hooks/use-local-storage'
import { useToast } from '@/hooks/use-toast'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useChat } from '@/hooks/use-chat'
import { useChatStore } from '@/stores/chat'

import {
  PROJECT_PLUGINS,
  MARKET_PLUGINS,
  type ProjectPlugin,
  type MarketPlugin,
  type PluginCategory,
  getPluginIntegration,
} from '@ihui/shared/plugins-data'
import { cn } from '@/lib/utils'

type SourceFilter = 'all' | 'builtin' | 'market'
type StatusFilter = 'all' | 'installed' | 'pinned'
type CategoryFilter = 'all' | PluginCategory
type Sort = 'default' | 'name' | 'installed'

interface PluginUIPrefs {
  source: SourceFilter
  status: StatusFilter
  category: CategoryFilter
  sort: Sort
}

const DEFAULT_PREFS: PluginUIPrefs = {
  source: 'all',
  status: 'all',
  category: 'all',
  sort: 'default',
}

const MARKET_PAGE_SIZE = 24

const CATEGORY_LABEL_KEYS: Record<PluginCategory, string> = {
  builtin: 'catBuiltin',
  browser: 'catBrowser',
  computer: 'catComputer',
  video: 'catVideo',
  devops: 'catDevops',
  mcp: 'catMcp',
  agent: 'catAgent',
  search: 'catSearch',
  data: 'catData',
  ide: 'catIde',
  workflow: 'catWorkflow',
  design: 'catDesign',
  productivity: 'catProductivity',
  communication: 'catCommunication',
  security: 'catSecurity',
  model: 'catModel',
  market: 'catPlatform',
  tool: 'catTool',
  knowledge: 'catKnowledge',
  creation: 'catCreation',
}

const RELATED_MARKETS = [
  { href: '/ai-skills', labelKey: 'marketAiSkills', icon: Sparkles },
  { href: '/capability-market', labelKey: 'marketCapabilityMarket', icon: Boxes },
  { href: '/skills/market', labelKey: 'marketSkillsMarket', icon: Layers },
] as const

const SORT_OPTIONS_ALL: readonly Sort[] = ['default', 'name', 'installed']
const SORT_OPTIONS_GUEST: readonly Sort[] = ['default', 'name']

/** 旧版 localStorage 曾把来源/状态/分类混在单一 filter 字段；统一归一成三组独立筛选。 */
function normalizePluginPrefs(raw: unknown): PluginUIPrefs {
  const value = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const source: SourceFilter =
    value.source === 'builtin' || value.source === 'market' ? value.source : 'all'
  const status: StatusFilter =
    value.status === 'installed' || value.status === 'pinned' ? value.status : 'all'
  const category: CategoryFilter =
    typeof value.category === 'string' && value.category in CATEGORY_LABEL_KEYS
      ? (value.category as PluginCategory)
      : 'all'
  const sort: Sort = value.sort === 'name' || value.sort === 'installed' ? value.sort : 'default'
  return { source, status, category, sort }
}

/**
 * 插件市场客户端组件(2026-07-22 重构 v2 — 真实接入版)
 *
 * 配套能力:
 *  - 实时搜索(防抖 300ms,名称 / 描述 / 标签)
 *  - 三组独立筛选:来源(all/builtin/market)、使用状态(installed/pinned)、用途分类下拉
 *  - 排序(default/name/installed — installed 按 installedAt desc + pinned 优先)
 *  - 真实接入:启用/禁用按钮 + 收藏/置顶按钮(持久化到 user_preferences 表)
 *  - 市场插件首屏只渲染 24 个,底部「加载更多」分批展开,避免 200+ 卡片一次铺满
 *  - UI 偏好持久化:来源/状态/用途/排序存 localStorage(启用态走 server 避免跨设备不一致)
 *  - 空状态提示
 *  - 未登录隐藏操作按钮(isAuthenticated=false)
 *
 * 卡片设计:
 *  - 圆角 rounded-lg,无 rounded-full
 *  - hover:bg-accent/40 + ui-lift 浮起数值源,无蓝色发光边框
 *  - icon + 中文 span 同行 [&>span]:translate-y-[var(--text-vcenter-offset)] 视觉对齐(button/a 由全局 CSS 自动处理)
 */
export function PluginMarketplace() {
  const t = useTranslations('plugins')
  const toast = useToast()
  const plugins = usePlugins()
  const openAiPanel = useAiPanelStore((s) => s.openPanel)
  const { sendMessage } = useChat()
  // 订阅已选工具列表(用于卡片"已添加"状态显示)
  const selectedToolsIds = useChatStore((s) => s.selectedTools)

  /** 内置插件调用:打开 AI 对话面板并注入"使用该插件"消息(2026-07-22 新增)
   *  用户点击插件卡片后,不跳转外部,而是在平台内通过 AI 对话调用该插件能力。
   *  AI 会根据插件类型(category)和描述,调用对应工具或引导用户完成操作。
   *
   *  2026-07-22 升级:按 category 选择精准调用指令,而非通用模板。
   *  - browser/computer:强调"控制浏览器/电脑执行操作"
   *  - video:强调"生成/剪辑视频内容"
   *  - devops:强调"部署/运维操作"
   *  - mcp/agent:强调"调用 MCP 工具/Agent 能力"
   *  - 其他:走通用模板 */
  const handleInvokePlugin = React.useCallback(
    (plugin: MarketPlugin) => {
      const store = useChatStore.getState()
      // 直接调用前先把插件加入已选工具，发送链路才会携带对应工具，避免只发一句空指令。
      if (!store.selectedTools.includes(plugin.id)) {
        store.addSelectedTool(plugin.id)
      }
      openAiPanel()
      // 按 category 选择精准 prompt 模板(找不到则 fallback 到通用模板)
      const promptKeyMap: Partial<Record<PluginCategory, string>> = {
        browser: 'invokePromptBrowser',
        computer: 'invokePromptComputer',
        video: 'invokePromptVideo',
        devops: 'invokePromptDevops',
        mcp: 'invokePromptMcp',
        agent: 'invokePromptAgent',
      }
      const promptKey = promptKeyMap[plugin.category] ?? 'invokePromptTemplate'
      const invokePrompt = t(promptKey, {
        name: plugin.name,
        category: plugin.category,
        description: plugin.description,
      })
      void sendMessage(invokePrompt)
      toast.info(t('invokeToast', { name: plugin.name }))
    },
    [openAiPanel, sendMessage, t, toast],
  )

  /** 添加到对话:仅真实接入的插件展示此按钮,避免未接入插件被误认为 AI 能直接调用。 */
  const handleAddToChat = React.useCallback(
    (plugin: MarketPlugin) => {
      const store = useChatStore.getState()
      if (store.selectedTools.includes(plugin.id)) {
        // 已添加:移除(toggle 行为)
        store.removeSelectedTool(plugin.id)
        toast.info(t('removedFromChat', { name: plugin.name }))
        return
      }
      store.addSelectedTool(plugin.id)
      openAiPanel()
      toast.success(t('addedToChatReal', { name: plugin.name }))
    },
    [openAiPanel, t, toast],
  )

  // UI 偏好持久化到 localStorage(来源 / 状态 / 用途 / 排序分开存,启用态仍走服务端)
  const [storedPrefs, setStoredPrefs] = useLocalStorage<PluginUIPrefs>(
    'ihui:plugins:ui-prefs-v2',
    DEFAULT_PREFS,
  )
  const uiPrefs = React.useMemo(() => normalizePluginPrefs(storedPrefs), [storedPrefs])
  const { source, status, category, sort } = uiPrefs
  // 未登录时服务端必然没有启用/置顶数据,隐藏的状态筛选不能继续生效,避免残留筛选把列表锁成空。
  const effectiveStatus: StatusFilter = plugins.isAuthenticated ? status : 'all'
  const effectiveSort: Sort = !plugins.isAuthenticated && sort === 'installed' ? 'default' : sort
  const sortOptions = plugins.isAuthenticated ? SORT_OPTIONS_ALL : SORT_OPTIONS_GUEST
  const updatePrefs = React.useCallback(
    (patch: Partial<PluginUIPrefs>) => {
      setStoredPrefs((prev) => ({ ...normalizePluginPrefs(prev), ...patch }))
    },
    [setStoredPrefs],
  )

  // 搜索输入(立即更新) + 防抖值(300ms 后才触发过滤)
  const [queryInput, setQueryInput] = React.useState('')
  const query = useDebounce(queryInput, 300)

  // 合并两类插件为统一列表,带 source 标记
  const allPlugins = React.useMemo(() => {
    const project = PROJECT_PLUGINS.map((p) => ({ ...p, source: 'project' as const }))
    const market = MARKET_PLUGINS.map((p) => ({ ...p, source: 'market' as const }))
    return [...project, ...market]
  }, [])

  // 当前来源下的插件,状态筛选计数与用途选项都基于这个子集,避免切到某一来源后仍看到大量空分类
  const sourcePlugins = React.useMemo(() => {
    if (source === 'builtin') return allPlugins.filter((p) => p.source === 'project')
    if (source === 'market') return allPlugins.filter((p) => p.source === 'market')
    return allPlugins
  }, [allPlugins, source])

  // 计数:来源 tab、状态筛选、用途下拉共用一套统计
  const counts = React.useMemo(() => {
    let installed = 0
    let pinned = 0
    for (const p of sourcePlugins) {
      if (plugins.isInstalled(p.id)) installed += 1
      if (plugins.isPinned(p.id)) pinned += 1
    }
    return {
      all: allPlugins.length,
      builtin: PROJECT_PLUGINS.length,
      market: MARKET_PLUGINS.length,
      installed,
      pinned,
    }
  }, [allPlugins, sourcePlugins, plugins])

  const sourceTabs = React.useMemo(
    () =>
      [
        { key: 'all' as SourceFilter, label: t('catAll'), count: counts.all },
        { key: 'builtin' as SourceFilter, label: t('catBuiltin'), count: counts.builtin },
        { key: 'market' as SourceFilter, label: t('catMarket'), count: counts.market },
      ] satisfies Array<{ key: SourceFilter; label: string; count: number }>,
    [counts, t],
  )

  const categoryBase = React.useMemo(() => {
    if (effectiveStatus === 'installed') {
      return sourcePlugins.filter((p) => plugins.isInstalled(p.id))
    }
    if (effectiveStatus === 'pinned') {
      return sourcePlugins.filter((p) => plugins.isPinned(p.id))
    }
    return sourcePlugins
  }, [sourcePlugins, effectiveStatus, plugins])

  const categoryOptions = React.useMemo(() => {
    const byCategory = new Map<PluginCategory, number>()
    for (const p of categoryBase) {
      byCategory.set(p.category, (byCategory.get(p.category) ?? 0) + 1)
    }
    return (Object.keys(CATEGORY_LABEL_KEYS) as PluginCategory[])
      .filter((key) => (byCategory.get(key) ?? 0) > 0)
      .sort((a, b) => (byCategory.get(b) ?? 0) - (byCategory.get(a) ?? 0) || a.localeCompare(b))
      .map((key) => ({
        key,
        label: t(CATEGORY_LABEL_KEYS[key]),
        count: byCategory.get(key) ?? 0,
      }))
  }, [categoryBase, t])

  // 切换来源/状态后,已选用途若在当前子集不存在则立即按全部用途展示并回写,避免空闪与下拉不一致
  const effectiveCategory: CategoryFilter =
    category === 'all' || categoryOptions.some((opt) => opt.key === category) ? category : 'all'
  React.useEffect(() => {
    if (category !== effectiveCategory) {
      updatePrefs({ category: effectiveCategory })
    }
  }, [category, effectiveCategory, updatePrefs])

  // 过滤 + 排序
  const filtered = React.useMemo(() => {
    let list = allPlugins
    if (source === 'builtin') {
      list = list.filter((p) => p.source === 'project')
    } else if (source === 'market') {
      list = list.filter((p) => p.source === 'market')
    }
    if (effectiveStatus === 'installed') {
      list = list.filter((p) => plugins.isInstalled(p.id))
    } else if (effectiveStatus === 'pinned') {
      list = list.filter((p) => plugins.isPinned(p.id))
    }
    if (effectiveCategory !== 'all') {
      list = list.filter((p) => p.category === effectiveCategory)
    }

    const q = query.trim().toLowerCase()
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.tags.some((tag) => tag.toLowerCase().includes(q)),
      )
    }

    if (effectiveSort === 'name') {
      list = [...list].sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
    } else if (effectiveSort === 'installed') {
      // pinned 优先,然后按 installedAt desc,未安装排最后
      list = [...list].sort((a, b) => {
        const sa = plugins.getState(a.id)
        const sb = plugins.getState(b.id)
        if (sa && sb) {
          if (sa.pinned !== sb.pinned) return sa.pinned ? -1 : 1
          return sb.installedAt.localeCompare(sa.installedAt)
        }
        if (sa) return -1
        if (sb) return 1
        return 0
      })
    }

    return list
  }, [allPlugins, source, effectiveStatus, effectiveCategory, query, effectiveSort, plugins])

  // 按来源分组渲染;市场插件首屏只渲染前 24 个,避免 200+ 卡片一次铺满页面
  const projectList = filtered.filter((p) => p.source === 'project')
  const marketListAll = filtered.filter((p) => p.source === 'market')
  const [marketLimit, setMarketLimit] = React.useState(MARKET_PAGE_SIZE)
  React.useEffect(() => {
    setMarketLimit(MARKET_PAGE_SIZE)
  }, [source, effectiveStatus, effectiveCategory, query, effectiveSort])
  const marketList = marketListAll.slice(0, marketLimit)
  const remainingMarketCount = marketListAll.length - marketList.length

  // 操作处理(带 toast 反馈)
  const handleToggleInstall = React.useCallback(
    async (pluginId: string, pluginName: string) => {
      const wasInstalled = plugins.isInstalled(pluginId)
      const ok = await plugins.toggleInstall(pluginId)
      if (ok) {
        if (wasInstalled) {
          toast.success(t('uninstalled', { name: pluginName }))
        } else {
          toast.success(t('installed', { name: pluginName }))
        }
      } else {
        toast.error(t('mutationError'))
      }
    },
    [plugins, toast, t],
  )

  const handleTogglePinned = React.useCallback(
    async (pluginId: string, pluginName: string) => {
      const wasPinned = plugins.isPinned(pluginId)
      const ok = await plugins.togglePinned(pluginId)
      if (ok) {
        if (wasPinned) {
          toast.info(t('unpinned', { name: pluginName }))
        } else {
          toast.success(t('pinned', { name: pluginName }))
        }
      } else {
        toast.error(t('mutationError'))
      }
    },
    [plugins, toast, t],
  )

  return (
    <div className="space-y-4">
      {/* 更多市场直达:连接器/MCP 商店已在顶部工具族导航,这里只保留未重复的 3 个入口 */}
      <div className="flex flex-wrap items-center gap-1.5 text-label">
        <span className="mr-1 text-muted-foreground [&>span]:translate-y-[var(--text-vcenter-offset)]">
          <span>{t('relatedMarkets')}</span>
        </span>
        {RELATED_MARKETS.map(({ href, labelKey, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="inline-flex h-7 items-center gap-1.5 rounded-md border border-stroke-subtle bg-background px-2.5 text-label font-medium text-muted-foreground transition-colors hover:border-stroke-strong hover:bg-accent hover:text-foreground [&>span]:translate-y-[var(--text-vcenter-offset)]"
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t(labelKey)}</span>
          </Link>
        ))}
      </div>

      {/* 工具栏:搜索 + 排序 */}
      <div className="flex flex-col gap-3 min-[640px]:flex-row min-[640px]:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder={t('searchPlaceholder')}
            className="h-9 pl-9 pr-9 [&>span]:translate-y-[var(--text-vcenter-offset)]"
          />
          {queryInput && (
            <TapTarget
              type="button"
              onClick={() => setQueryInput('')}
              aria-label={t('clear')}
              className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </TapTarget>
          )}
        </div>
        <div className="flex items-center gap-2 [&>span]:translate-y-[var(--text-vcenter-offset)]">
          <span className="text-label text-muted-foreground">{t('sortLabel')}</span>
          <div className="flex rounded-md bg-muted/60 p-0.5">
            {sortOptions.map((s) => (
              <TapTarget
                key={s}
                type="button"
                aria-pressed={effectiveSort === s}
                onClick={() => updatePrefs({ sort: s })}
                className={cn(
                  'rounded-md px-2.5 py-1 text-label font-medium transition-colors [&>span]:translate-y-[var(--text-vcenter-offset)]',
                  effectiveSort === s
                    ? 'bg-background text-foreground shadow-elevation-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <span>
                  {t(s === 'default' ? 'sortDefault' : s === 'name' ? 'sortName' : 'sortInstalled')}
                </span>
              </TapTarget>
            ))}
          </div>
        </div>
      </div>

      {/* 组合筛选:来源 / 使用状态 / 用途 */}
      <div className="flex flex-wrap items-center gap-2">
        <div
          role="group"
          aria-label={t('filterSource')}
          className="flex rounded-md bg-muted/60 p-0.5"
        >
          {sourceTabs.map((tab) => (
            <TapTarget
              key={tab.key}
              type="button"
              aria-pressed={source === tab.key}
              onClick={() => updatePrefs({ source: tab.key })}
              className={cn(
                'rounded-md px-2.5 py-1 text-label font-medium transition-colors [&>span]:translate-y-[var(--text-vcenter-offset)]',
                source === tab.key
                  ? 'bg-background text-foreground shadow-elevation-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <span>{tab.label}</span>
              <span className="ml-1 text-size-badge opacity-60">{tab.count}</span>
            </TapTarget>
          ))}
        </div>

        {plugins.isAuthenticated && (
          <div role="group" aria-label={t('filterStatus')} className="flex items-center gap-1.5">
            {[
              {
                key: 'installed' as StatusFilter,
                label: t('catInstalled'),
                count: counts.installed,
              },
              { key: 'pinned' as StatusFilter, label: t('catPinned'), count: counts.pinned },
            ].map((tab) => (
              <Button
                variant="bare"
                key={tab.key}
                type="button"
                aria-pressed={status === tab.key}
                onClick={() => updatePrefs({ status: status === tab.key ? 'all' : tab.key })}
                className={cn(
                  'h-auto inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-label font-medium transition-colors [&>span]:translate-y-[var(--text-vcenter-offset)]',
                  status === tab.key
                    ? 'bg-foreground/10 text-foreground'
                    : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                <span>{tab.label}</span>
                <span className="text-size-badge opacity-70">{tab.count}</span>
              </Button>
            ))}
          </div>
        )}

        <label className="relative inline-flex items-center">
          <span className="sr-only">{t('filterCategory')}</span>
          <select
            aria-label={t('filterCategory')}
            value={effectiveCategory}
            onChange={(e) => updatePrefs({ category: e.target.value as CategoryFilter })}
            className="h-8 appearance-none rounded-md bg-muted/60 py-1 pl-2.5 pr-7 text-label font-medium text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-stroke-focus"
          >
            <option value="all">{t('categoryAll')}</option>
            {categoryOptions.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label} ({opt.count})
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-muted-foreground"
            aria-hidden="true"
          />
        </label>
      </div>

      {/* 空状态 */}
      {filtered.length === 0 && (
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <Search className="mb-3 h-10 w-10 text-muted-foreground/40" />
          <p className="text-body font-medium text-muted-foreground">{t('emptyTitle')}</p>
          <p className="mt-1 text-label text-muted-foreground/70">{t('emptyDesc')}</p>
          <Button
            variant="bare"
            type="button"
            onClick={() => {
              setQueryInput('')
              updatePrefs({ source: 'all', status: 'all', category: 'all' })
            }}
            className="h-auto mt-4 rounded-md bg-foreground/10 px-3 py-1.5 text-label font-medium text-foreground hover:bg-foreground/15"
          >
            {t('emptyReset')}
          </Button>
        </div>
      )}

      {/* 项目内置插件区 */}
      {projectList.length > 0 && (
        <section>
          <SectionHeader
            title={t('sectionProject')}
            desc={t('sectionProjectDesc')}
            count={projectList.length}
          />
          <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3 min-[1280px]:grid-cols-4">
            {projectList.map((p) => (
              <ProjectPluginCard
                key={p.id}
                plugin={p}
                openLabel={t('open')}
                builtinLabel={t('builtin')}
                isAuthenticated={plugins.isAuthenticated}
                isInstalled={plugins.isInstalled(p.id)}
                isPinned={plugins.isPinned(p.id)}
                onToggleInstall={() => handleToggleInstall(p.id, p.name)}
                onTogglePinned={() => handleTogglePinned(p.id, p.name)}
                installedBadgeLabel={t('installedBadge')}
                installLabel={t('install')}
                uninstallLabel={t('uninstall')}
                pinLabel={t('pin')}
                unpinLabel={t('unpin')}
              />
            ))}
          </div>
        </section>
      )}

      {/* 市场插件区 */}
      {marketList.length > 0 && (
        <section>
          <SectionHeader
            title={t('sectionMarket')}
            desc={t('sectionMarketDesc')}
            count={marketListAll.length}
          />
          <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3 min-[1280px]:grid-cols-4">
            {marketList.map((p) => (
              <MarketPluginCard
                key={p.id}
                plugin={p}
                visitLabel={t('visit')}
                openLabel={t('open')}
                invokeLabel={t('invoke')}
                freeLabel={t('free')}
                isAuthenticated={plugins.isAuthenticated}
                isInstalled={plugins.isInstalled(p.id)}
                isPinned={plugins.isPinned(p.id)}
                onToggleInstall={() => handleToggleInstall(p.id, p.name)}
                onTogglePinned={() => handleTogglePinned(p.id, p.name)}
                onRecordClick={() => plugins.recordClick(p.id)}
                onInvoke={() => handleInvokePlugin(p)}
                onAddToChat={() => handleAddToChat(p)}
                isAddedToChat={selectedToolsIds.includes(p.id)}
                integrationLevel={getPluginIntegration(p.id)}
                addToChatLabel={t('addToChat')}
                addedToChatLabel={t('addedToChat')}
                realIntegratedLabel={t('realIntegrated')}
                modelIntegratedLabel={t('modelIntegrated')}
                installedBadgeLabel={t('installedBadge')}
                installLabel={t('install')}
                uninstallLabel={t('uninstall')}
                pinLabel={t('pin')}
                unpinLabel={t('unpin')}
              />
            ))}
          </div>
          {remainingMarketCount > 0 && (
            <div className="mt-4 flex justify-center">
              <Button
                variant="bare"
                type="button"
                onClick={() => setMarketLimit((n) => n + MARKET_PAGE_SIZE)}
                className="h-auto rounded-md border border-stroke-subtle bg-background px-4 py-1.5 text-label font-medium text-foreground transition-colors hover:bg-accent [&>span]:translate-y-[var(--text-vcenter-offset)]"
              >
                <span>{t('loadMoreCount', { count: remainingMarketCount })}</span>
              </Button>
            </div>
          )}
        </section>
      )}
    </div>
  )
}

function SectionHeader({ title, desc, count }: { title: string; desc: string; count: number }) {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-3">
      <div className="min-w-0">
        <h2 className="section-title leading-tight">{title}</h2>
        <p className="page-subtitle">{desc}</p>
      </div>
      <span className="shrink-0 rounded-md bg-muted/60 px-2 py-1 text-label font-medium text-muted-foreground [&>span]:translate-y-[var(--text-vcenter-offset)]">
        <span>{count}</span>
      </span>
    </div>
  )
}

/** 卡片右上角操作按钮组:Pin + Enable/Disable */
function PluginCardActions({
  isAuthenticated,
  isInstalled,
  isPinned,
  onToggleInstall,
  onTogglePinned,
  installLabel,
  uninstallLabel,
  pinLabel,
  unpinLabel,
}: {
  isAuthenticated: boolean
  isInstalled: boolean
  isPinned: boolean
  onToggleInstall: () => void
  onTogglePinned: () => void
  installLabel: string
  uninstallLabel: string
  pinLabel: string
  unpinLabel: string
}) {
  // 未登录:不显示操作按钮(前端隐藏,后端兜底鉴权)
  if (!isAuthenticated) return null
  return (
    <div className="flex items-center gap-1">
      {isInstalled && (
        <Tooltip content={isPinned ? unpinLabel : pinLabel}>
          <TapTarget
            type="button"
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              onTogglePinned()
            }}
            aria-label={isPinned ? unpinLabel : pinLabel}
            className={cn(
              'flex h-7 w-7 items-center justify-center rounded-md transition-colors [&>span]:translate-y-[var(--text-vcenter-offset)]',
              isPinned
                ? 'text-amber-500 hover:bg-amber-500/10'
                : 'text-muted-foreground hover:bg-accent hover:text-foreground',
            )}
          >
            {isPinned ? (
              <Pin className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Pin className="h-3.5 w-3.5" />
            )}
          </TapTarget>
        </Tooltip>
      )}
      <Tooltip content={isInstalled ? uninstallLabel : installLabel}>
        <TapTarget
          type="button"
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            onToggleInstall()
          }}
          aria-label={isInstalled ? uninstallLabel : installLabel}
          className={cn(
            'flex h-7 w-7 items-center justify-center rounded-md transition-colors [&>span]:translate-y-[var(--text-vcenter-offset)]',
            isInstalled
              ? 'text-emerald-500 hover:bg-emerald-500/10'
              : 'text-muted-foreground hover:bg-accent hover:text-foreground',
          )}
        >
          <Power className="h-3.5 w-3.5" />
        </TapTarget>
      </Tooltip>
    </div>
  )
}

/** 已安装徽章(右上角,与操作按钮同区) */
function InstalledBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-size-badge font-medium text-emerald-600 dark:text-emerald-400 [&>span]:translate-y-[var(--text-vcenter-offset)]">
      <span>{label}</span>
    </span>
  )
}

function ProjectPluginCard({
  plugin,
  openLabel,
  builtinLabel,
  isAuthenticated,
  isInstalled,
  isPinned,
  onToggleInstall,
  onTogglePinned,
  installedBadgeLabel,
  installLabel,
  uninstallLabel,
  pinLabel,
  unpinLabel,
}: {
  plugin: ProjectPlugin
  openLabel: string
  builtinLabel: string
  isAuthenticated: boolean
  isInstalled: boolean
  isPinned: boolean
  onToggleInstall: () => void
  onTogglePinned: () => void
  installedBadgeLabel: string
  installLabel: string
  uninstallLabel: string
  pinLabel: string
  unpinLabel: string
}) {
  const Icon = plugin.icon
  const focusClass =
    'rounded-md focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus'
  return (
    <div className="group h-full">
      <Card className="flex h-full flex-col gap-3 p-3 transition-all hover:bg-accent/40">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground transition-colors group-hover:bg-cta/10 group-hover:text-primary">
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <Link href={plugin.href} className={cn('block', focusClass)}>
              <h3 className="truncate section-title-sm leading-tight">{plugin.name}</h3>
            </Link>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-label [&>span]:translate-y-[var(--text-vcenter-offset)]">
              <span className="inline-flex items-center text-emerald-600 dark:text-emerald-400">
                <Shield className="mr-0.5 h-3 w-3" />
                {builtinLabel}
              </span>
              {isInstalled && <InstalledBadge label={installedBadgeLabel} />}
            </div>
          </div>
          <PluginCardActions
            isAuthenticated={isAuthenticated}
            isInstalled={isInstalled}
            isPinned={isPinned}
            onToggleInstall={onToggleInstall}
            onTogglePinned={onTogglePinned}
            installLabel={installLabel}
            uninstallLabel={uninstallLabel}
            pinLabel={pinLabel}
            unpinLabel={unpinLabel}
          />
        </div>
        <Link href={plugin.href} className={cn('flex flex-1 flex-col gap-3', focusClass)}>
          <p className="line-clamp-2 min-h-[2.5rem] text-label text-muted-foreground">
            {plugin.description}
          </p>
          <div className="mt-auto flex flex-wrap gap-1">
            {plugin.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-cta/8 px-1.5 py-0.5 text-size-badge font-medium text-primary"
              >
                {tag}
              </span>
            ))}
          </div>
        </Link>
        <Link
          href={plugin.href}
          className={cn(
            'flex items-center justify-end text-label font-medium text-primary [&>span]:translate-y-[var(--text-vcenter-offset)]',
            focusClass,
          )}
        >
          <span>{openLabel}</span>
          <ArrowRight className="ml-1 h-3 w-3 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </Card>
    </div>
  )
}

function MarketPluginCard({
  plugin,
  visitLabel,
  openLabel,
  invokeLabel,
  freeLabel,
  isAuthenticated,
  isInstalled,
  isPinned,
  onToggleInstall,
  onTogglePinned,
  onRecordClick,
  onInvoke,
  onAddToChat,
  isAddedToChat,
  integrationLevel,
  addToChatLabel,
  addedToChatLabel,
  realIntegratedLabel,
  modelIntegratedLabel,
  installedBadgeLabel,
  installLabel,
  uninstallLabel,
  pinLabel,
  unpinLabel,
}: {
  plugin: MarketPlugin
  visitLabel: string
  openLabel: string
  invokeLabel: string
  freeLabel: string
  isAuthenticated: boolean
  isInstalled: boolean
  isPinned: boolean
  onToggleInstall: () => void
  onTogglePinned: () => void
  onRecordClick: () => void
  onInvoke: () => void
  onAddToChat: () => void
  isAddedToChat: boolean
  integrationLevel?: boolean | 'model'
  addToChatLabel: string
  addedToChatLabel: string
  realIntegratedLabel: string
  modelIntegratedLabel: string
  installedBadgeLabel: string
  installLabel: string
  uninstallLabel: string
  pinLabel: string
  unpinLabel: string
}) {
  // 调用模式:默认 'dialog'(内置可调用),少数为 'external'(纯外链参考)
  const invokeMode = plugin.invokeMode ?? 'dialog'
  const isInternal = plugin.url.startsWith('/')
  const FallbackIcon = plugin.fallbackIcon
  // dialog 模式:通过底部的真实「调用」按钮触发,避免整卡点击误触发送
  const isDialogMode = invokeMode === 'dialog' && !isInternal
  // 只有后端真实接入的插件才提供「添加到对话 / 调用」,其余统一引导前往官网
  const isCallable = integrationLevel === true

  // 集成度徽章只保留有行动意义的两档;未集成的不展示灰色徽章,避免噪音
  const integrationBadge = (() => {
    if (integrationLevel === true) {
      return {
        label: realIntegratedLabel,
        className: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
      }
    }
    if (integrationLevel === 'model') {
      return {
        label: modelIntegratedLabel,
        className: 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
      }
    }
    return null
  })()

  return (
    <div className="group h-full">
      <Card className="flex h-full flex-col gap-3 p-3 transition-all hover:bg-accent/40">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground transition-colors group-hover:bg-cta/10 group-hover:text-primary">
            {plugin.vendor ? (
              <BrandIcon vendor={plugin.vendor} size={22} fallbackIcon={FallbackIcon} />
            ) : (
              <FallbackIcon className="h-5 w-5" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="truncate section-title-sm leading-tight">{plugin.name}</h3>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-label [&>span]:translate-y-[var(--text-vcenter-offset)]">
              {plugin.free && (
                <span className="inline-flex items-center text-amber-600 dark:text-amber-400">
                  <Gift className="mr-0.5 h-3 w-3" />
                  {freeLabel}
                </span>
              )}
              {isInstalled && <InstalledBadge label={installedBadgeLabel} />}
              {integrationBadge && (
                <span
                  className={cn(
                    'rounded-md px-1.5 py-0.5 text-size-badge font-medium',
                    integrationBadge.className,
                  )}
                >
                  {integrationBadge.label}
                </span>
              )}
            </div>
          </div>
          <PluginCardActions
            isAuthenticated={isAuthenticated}
            isInstalled={isInstalled}
            isPinned={isPinned}
            onToggleInstall={onToggleInstall}
            onTogglePinned={onTogglePinned}
            installLabel={installLabel}
            uninstallLabel={uninstallLabel}
            pinLabel={pinLabel}
            unpinLabel={unpinLabel}
          />
        </div>
        <p className="line-clamp-2 min-h-[2.5rem] text-label text-muted-foreground">
          {plugin.description}
        </p>
        <div className="mt-auto flex flex-wrap gap-1">
          {plugin.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-md bg-muted/60 px-1.5 py-0.5 text-size-badge font-medium text-muted-foreground"
            >
              {tag}
            </span>
          ))}
        </div>
        {/* 底部行动条:真实接入才可添加/调用;未接入只保留前往官网的一条出口 */}
        <div className="flex items-center gap-2">
          {isCallable ? (
            <>
              <Button
                variant="bare"
                size="sm"
                type="button"
                aria-pressed={isAddedToChat}
                onClick={onAddToChat}
                className={cn(
                  'flex-1 inline-flex items-center justify-center gap-1 rounded-md border px-2.5 text-label font-medium transition-colors [&>span]:translate-y-[var(--text-vcenter-offset)]',
                  isAddedToChat
                    ? 'border-stroke-selected-soft bg-cta/10 text-primary'
                    : 'border-stroke-subtle bg-background text-foreground hover:bg-accent',
                )}
              >
                {isAddedToChat ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                <span>{isAddedToChat ? addedToChatLabel : addToChatLabel}</span>
              </Button>
              {isInternal ? (
                <Link
                  href={plugin.url}
                  onClick={onRecordClick}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md bg-cta px-3 text-label font-medium text-cta-foreground transition-colors hover:bg-cta/90 [&>span]:translate-y-[var(--text-vcenter-offset)]"
                >
                  <span>{openLabel}</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              ) : isDialogMode ? (
                <Button
                  variant="bare"
                  size="sm"
                  type="button"
                  onClick={() => {
                    onRecordClick()
                    onInvoke()
                  }}
                  className="shrink-0 inline-flex items-center gap-1 rounded-md bg-cta px-3 text-label font-medium text-cta-foreground transition-colors hover:bg-cta/90 [&>span]:translate-y-[var(--text-vcenter-offset)]"
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span>{invokeLabel}</span>
                </Button>
              ) : (
                <a
                  href={plugin.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onRecordClick}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md bg-cta px-3 text-label font-medium text-cta-foreground transition-colors hover:bg-cta/90 [&>span]:translate-y-[var(--text-vcenter-offset)]"
                >
                  <span>{visitLabel}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </>
          ) : isInternal ? (
            <Link
              href={plugin.url}
              onClick={onRecordClick}
              className="inline-flex h-8 w-full items-center justify-center gap-1 rounded-md border border-stroke-subtle bg-background px-3 text-label font-medium text-foreground transition-colors hover:bg-accent [&>span]:translate-y-[var(--text-vcenter-offset)]"
            >
              <span>{openLabel}</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          ) : (
            <a
              href={plugin.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onRecordClick}
              className="inline-flex h-8 w-full items-center justify-center gap-1 rounded-md border border-stroke-subtle bg-background px-3 text-label font-medium text-foreground transition-colors hover:bg-accent [&>span]:translate-y-[var(--text-vcenter-offset)]"
            >
              <span>{visitLabel}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </Card>
    </div>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
