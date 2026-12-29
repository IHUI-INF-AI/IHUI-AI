// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { History, Bot, Search, Sparkles, LayoutGrid, MessageSquare } from 'lucide-react'
import { Dialog, DialogContent, TapTarget } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { fetchApi } from '@ihui/api-client'
import { useNavVisibilityFilter } from '@/components/sidebar/use-nav-visibility'
import { collectSearchableNavItems, matchFunctionEntries } from '@/lib/search-functions'
import { buildConversationsListUrl } from '@/components/sidebar-chat-history-model'
import type { NavItem } from '@/components/sidebar/types'
import { useNavigateWithProgress } from '@/stores/navigation'
import { useIDEWorkspace } from '@/stores/ide-workspace'
import { useWorkPanelStore } from '@/stores/work-panel'
import { useAiPanelStore } from '@/stores/ai-panel'
import {
  isMasterAgent,
  unifiedRowLabel,
  unifiedStatusText,
} from '@/components/master/created-agents-unified-label'
import type { UnifiedAgentPayload } from '@/components/master/master-types'
import { askMaster } from '@/components/master/MasterQuickAsk'
import {
  BUILTIN_COMMANDS,
  COMMAND_GROUP_LABEL_KEY,
  COMMAND_LABEL_KEY,
  COMMAND_DESC_KEY,
  COMMAND_KEYWORDS_KEY,
  UNKNOWN_LABEL_KEY,
  UNKNOWN_DESC_KEY,
  filterCommands,
  getMruCommandIds,
  groupCommands,
  recordCommandUse,
  sortByMru,
  type CommandDef,
} from '@/lib/command-registry'

/** 命令面板里可直接打开的一条会话历史（2026-12-30）。 */
interface PaletteConversation {
  id: string
  title: string
}

/** 复用侧栏同一条服务端搜索接口的返回形状（仅取渲染所需两列）。 */
interface ConversationSearchPayload {
  conversations?: Array<{ id?: unknown; title?: unknown }>
}

/** 命令面板里可直达单聊的一只智能体（2026-12-17）。 */
interface PaletteAgent {
  /** 定义 id（/master?talk=<id> 认的那个）。 */
  id: string
  title: string
  detail: string
  haystack: string
}

/**
 * 统一命令面板(1-6 键盘优先交互)
 *
 * 2026-09-09 重写:原 6 项路由命令面板 + GlobalTopBar Plus 九宫格双面板割裂,
 * 现统一收编到 command-registry 单一事实源(21 项命令:6 路由 + 2 视图 + 5 IDE 工具
 * + 4 生态入口 + 4 ChatMode 切换)。
 *
 * 入口:
 * - Ctrl+K(编辑器聚焦时为 inline-edit,否则本面板,见 use-global-shortcuts)
 * - Ctrl+Shift+P(global-shortcut:open-plus,由 GlobalHooksProvider 转发到本面板)
 *
 * 键盘:↑↓ 导航 / Enter 执行 / Esc 关闭;空查询时展示「最近使用」MRU 组(持久化)。
 *
 * 2026-12-17 增智能体直达:查询非空时同时搜总管「全部（三套）」里的智能体，
 * 回车落 /master?talk=<定义 id>，进页直接弹这只智能体的单聊抽屉。
 *
 * 2026-12-25 增全站功能直达：与 /search 页共用 search-functions 同一份匹配实现，
 * 输入任意侧栏 / 域入口 /「全部功能」页面名称即可直接回车跳转，不必先落到搜索页；
 * 可见性仍走 useNavVisibilityFilter（与侧栏同一把权限与档位滤网），结果与内置命令
 * 指向同一地址时只保留命令行，避免重复入口。
 */
export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  const navigate = useNavigateWithProgress()
  const setActiveTopTab = useIDEWorkspace((s) => s.setActiveTopTab)
  const toggleWorkPanel = useWorkPanelStore((s) => s.toggle)
  const t = useTranslations('commandPalette')
  const tChat = useTranslations('chatHistory')
  const tNav = useTranslations('nav')
  const statusT = useTranslations('agentStatus')
  const filterNav = useNavVisibilityFilter()
  const allNavItems = React.useMemo(() => collectSearchableNavItems(), [])
  const [query, setQuery] = React.useState('')
  const trimmedQuery = query.trim()
  const [activeIndex, setActiveIndex] = React.useState(0)
  const [mruIds, setMruIds] = React.useState<string[]>([])
  const inputRef = React.useRef<HTMLInputElement>(null)
  const listRef = React.useRef<HTMLDivElement>(null)

  // 智能体直达（2026-12-17）：打开面板时懒拉一份「全部（三套）」清单（60 秒缓存），
  // 查询非空时按名字/描述过滤；只留真能对话的（总管自己、停用/归档/软删的不要）。
  const [agents, setAgents] = React.useState<PaletteAgent[]>([])
  const agentsAtRef = React.useRef(0)
  const agentsInFlightRef = React.useRef(false)

  React.useEffect(() => {
    if (!open || agentsInFlightRef.current) return
    if (Date.now() - agentsAtRef.current < 60_000) return
    agentsInFlightRef.current = true
    void fetchApi<UnifiedAgentPayload>('/api/agent-registry/unified', { credentials: 'include' })
      .then((body) => {
        if (!body.success || !body.data?.items) return
        const next: PaletteAgent[] = []
        for (const item of body.data.items) {
          if (isMasterAgent(item)) continue
          const status = String(item.status ?? '').toLowerCase()
          if (status === 'archived' || status === 'deleted' || status === 'disabled') continue
          const targetId = item.source === 'registry' ? item.id : (item.definitionId ?? '')
          if (!targetId) continue
          const { title, description } = unifiedRowLabel(item)
          const detail = [item.sourceLabel, unifiedStatusText(item.status, statusT), description]
            .filter(Boolean)
            .join(' · ')
          next.push({
            id: targetId,
            title,
            detail,
            haystack: `${title} ${item.name} ${description} ${item.role ?? ''}`.toLowerCase(),
          })
        }
        setAgents(next)
      })
      .catch(() => {
        // 读不到就只是搜不到智能体，不影响命令面板本身。
      })
      .finally(() => {
        agentsInFlightRef.current = false
        agentsAtRef.current = Date.now()
      })
  }, [open, statusT])

  const matchedAgents = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    return agents.filter((a) => a.haystack.includes(q)).slice(0, 6)
  }, [agents, query])

  // 会话历史直达（2026-12-30）：复用侧栏同一条服务端搜索（按标题+备注跨全量历史），
  // 250ms 防抖 + 过期响应丢弃；与侧栏搜索同一口径，不在已加载的最近会话里本地猜。
  const [matchedConversations, setMatchedConversations] = React.useState<PaletteConversation[]>([])
  React.useEffect(() => {
    if (!open || !trimmedQuery) {
      setMatchedConversations([])
      return
    }
    let cancelled = false
    setMatchedConversations([])
    const timer = setTimeout(() => {
      void fetchApi<ConversationSearchPayload>(buildConversationsListUrl(1, trimmedQuery), {
        credentials: 'include',
      })
        .then((body) => {
          if (cancelled) return
          if (!body?.success || !body.data?.conversations) return
          const next: PaletteConversation[] = []
          for (const item of body.data.conversations) {
            if (typeof item?.id !== 'string' || !item.id) continue
            const title =
              typeof item.title === 'string' && item.title.trim() ? item.title.trim() : trimmedQuery
            next.push({ id: item.id, title })
            if (next.length >= 6) break
          }
          setMatchedConversations(next)
        })
        .catch(() => {
          // 会话搜索失败不影响命令面板其它直达能力。
        })
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [open, trimmedQuery])

  const text = React.useMemo(
    () => ({
      getLabel: (id: string) => t(COMMAND_LABEL_KEY[id] ?? UNKNOWN_LABEL_KEY),
      getDescription: (id: string) => t(COMMAND_DESC_KEY[id] ?? UNKNOWN_DESC_KEY),
      getKeywords: (id: string) =>
        (t.raw(COMMAND_KEYWORDS_KEY[id] ?? 'commands.unknown.keywords') as string[]) ?? [],
    }),
    [t],
  )

  // 打开时:重置查询 + 读取 MRU + 聚焦
  React.useEffect(() => {
    if (open) {
      setQuery('')
      setActiveIndex(0)
      setMruIds(getMruCommandIds())
      const timer = setTimeout(() => inputRef.current?.focus(), 50)
      return () => clearTimeout(timer)
    }
  }, [open])

  // 分组结果:空查询 → MRU 组 + 分组;有查询 → 过滤 + MRU 优先排序
  const sections = React.useMemo(() => {
    const filtered = filterCommands(BUILTIN_COMMANDS, query, text)
    if (query.trim()) {
      const sorted = sortByMru(filtered, mruIds)
      return [{ group: null as string | null, items: sorted }]
    }
    const groups = groupCommands(filtered)
    const recentIds = mruIds
      .map((id) => filtered.find((c) => c.id === id))
      .filter((c): c is CommandDef => !!c)
    const recent = recentIds.length > 0 ? [{ group: null as string | null, items: recentIds }] : []
    return [...recent, ...groups.map((g) => ({ group: g.group as string | null, items: g.items }))]
  }, [query, text, mruIds])

  // 查询非空时同时搜全站功能页（与 /search 页共用同一份 collect + match 实现）。
  // 先取 24 条再剔除与已命中命令同地址的项，最后只展示前 8 条，避免面板被长列表淹没；
  // 其余结果由下方「去搜索页搜」承接。
  const commandHrefs = React.useMemo(() => {
    const set = new Set<string>()
    for (const section of sections) {
      for (const cmd of section.items) {
        if (cmd.action.type !== 'workPanel') set.add(cmd.action.href)
      }
    }
    return set
  }, [sections])
  const matchedFeatures = React.useMemo<{ item: NavItem; label: string }[]>(() => {
    if (!trimmedQuery) return []
    return matchFunctionEntries(
      filterNav(allNavItems),
      trimmedQuery,
      (item) => item.dynamicLabel ?? tNav(item.labelKey),
      24,
      { resolveGroupKey: tNav },
    )
      .filter(({ item }) => !commandHrefs.has(item.href))
      .slice(0, 8)
  }, [trimmedQuery, filterNav, allNavItems, tNav, commandHrefs])

  // 一维化(键盘导航索引与渲染对齐)：查询非空时智能体直达排最前，功能直达、问总管接在后面。
  type PaletteRow =
    | { kind: 'agent'; key: string; agent: PaletteAgent }
    | { kind: 'feature'; key: string; feature: { item: NavItem; label: string } }
    | { kind: 'ask'; key: string }
    | { kind: 'cmd'; key: string; cmd: CommandDef }
    | { kind: 'conversation'; key: string; conversation: PaletteConversation }
    | { kind: 'search'; key: string }
  const flatRows = React.useMemo<PaletteRow[]>(
    () => [
      ...matchedAgents.map((agent) => ({
        kind: 'agent' as const,
        key: `agent:${agent.id}`,
        agent,
      })),
      ...matchedFeatures.map((feature) => ({
        kind: 'feature' as const,
        key: `feature:${feature.item.href}`,
        feature,
      })),
      // 2026-12-19 问总管直达：搜不到现成命令时也不用退出去找入口，
      // 这一行把当前输入原样放进总管发送队列并打开总管对话面板。
      ...(trimmedQuery ? [{ kind: 'ask' as const, key: 'ask:master' }] : []),
      ...sections.flatMap((s) =>
        s.items.map((cmd) => ({ kind: 'cmd' as const, key: `cmd:${cmd.id}`, cmd })),
      ),
      ...matchedConversations.map((conversation) => ({
        kind: 'conversation' as const,
        key: `conversation:${conversation.id}`,
        conversation,
      })),
      // 2026-12-18 两套搜索打通:面板里输入任意关键词,行尾都挂一条「去搜索页搜」,
      // 落 /search?q=<词>(与顶栏搜索同一个落地页),不用再区分「这里搜」还是「那里搜」。
      ...(trimmedQuery ? [{ kind: 'search' as const, key: 'search:all' }] : []),
    ],
    [matchedAgents, matchedFeatures, matchedConversations, sections, trimmedQuery],
  )

  React.useEffect(() => {
    setActiveIndex(0)
  }, [query])

  React.useEffect(() => {
    if (activeIndex >= flatRows.length) setActiveIndex(0)
  }, [flatRows.length, activeIndex])

  /** 执行命令:解析声明式 action + 记录 MRU + 关闭面板 */
  const execute = React.useCallback(
    (cmd: CommandDef) => {
      recordCommandUse(cmd.id)
      onOpenChange(false)
      switch (cmd.action.type) {
        case 'navigate':
          if (cmd.id === 'chat') useAiPanelStore.getState().openPanel()
          navigate(cmd.action.href)
          break
        case 'ideTab':
          setActiveTopTab(cmd.action.tab)
          navigate(cmd.action.href)
          break
        case 'workPanel':
          toggleWorkPanel()
          break
      }
    },
    [navigate, onOpenChange, setActiveTopTab, toggleWorkPanel],
  )

  /** 智能体直达：落到 /master?talk=<定义 id>，进页自动打开它的单聊抽屉。 */
  const executeAgent = React.useCallback(
    (agent: PaletteAgent) => {
      onOpenChange(false)
      navigate(`/master?talk=${encodeURIComponent(agent.id)}`)
    },
    [navigate, onOpenChange],
  )

  /** 功能直达：直接落到对应页面。 */
  const executeFeature = React.useCallback(
    (href: string) => {
      onOpenChange(false)
      navigate(href)
    },
    [navigate, onOpenChange],
  )

  /** 会话历史直达：落 /chat?conversationId=<id>，ChatConversationSync 会自动打开 AI 面板并载入该会话。 */
  const executeConversation = React.useCallback(
    (conversation: PaletteConversation) => {
      onOpenChange(false)
      navigate(`/chat?conversationId=${encodeURIComponent(conversation.id)}`)
    },
    [navigate, onOpenChange],
  )

  /** 问总管直达：当前输入直接发给总管（打开总管对话面板，带上当前页上下文）。 */
  const executeAskMaster = React.useCallback(() => {
    const q = query.trim()
    if (!q) return
    onOpenChange(false)
    askMaster(q)
  }, [onOpenChange, query])

  /** 两套搜索打通:带着当前关键词落到全站搜索页(/search?q=...)。 */
  const executeSearch = React.useCallback(() => {
    const q = query.trim()
    if (!q) return
    onOpenChange(false)
    navigate(`/search?q=${encodeURIComponent(q)}`)
  }, [navigate, onOpenChange, query])

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((i) => (flatRows.length ? (i + 1) % flatRows.length : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((i) => (flatRows.length ? (i - 1 + flatRows.length) % flatRows.length : 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const row = flatRows[activeIndex]
      if (!row) return
      if (row.kind === 'agent') executeAgent(row.agent)
      else if (row.kind === 'feature') executeFeature(row.feature.item.href)
      else if (row.kind === 'ask') executeAskMaster()
      else if (row.kind === 'conversation') executeConversation(row.conversation)
      else if (row.kind === 'search') executeSearch()
      else execute(row.cmd)
    }
  }

  // 激活项滚动到可视区
  React.useEffect(() => {
    const activeEl = listRef.current?.querySelector(`[data-idx="${activeIndex}"]`)
    activeEl?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex])

  // 末尾「去搜索页搜」行在 flatRows 里的下标(前面是智能体直达 + 功能直达 + 问总管行 + 全部命令行 + 会话历史行)。
  const askRowIdx = matchedAgents.length + matchedFeatures.length
  const convStartIdx =
    matchedAgents.length +
    matchedFeatures.length +
    (trimmedQuery ? 1 : 0) +
    sections.reduce((acc, s) => acc + s.items.length, 0)
  const searchRowIdx = convStartIdx + matchedConversations.length

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* data-testid 为 Esc 无层栈协议真机逐层断言的把手(见 e2e/overlay-stack-esc.spec.ts):
          把尺子钉死在本面板,不受页面上其它 Radix Dialog 实例(如后端抖动时弹出的登录守卫)干扰 */}
      <DialogContent data-testid="command-palette" className="max-w-xl gap-0 p-0">
        <div className="flex items-center bg-muted/30 px-2 py-1.5">
          <SearchInput
            ref={inputRef}
            variant="bare"
            placeholder={t('searchPlaceholder')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            wrapperClassName="flex-1 min-w-0"
          />
          <kbd className="mr-2 shrink-0 rounded border border-line-container bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
            ESC
          </kbd>
        </div>
        <div ref={listRef} className="max-h-[50vh] overflow-y-auto p-1">
          {flatRows.length === 0 ? (
            <div className="py-8 text-center text-body text-muted-foreground">{t('noResults')}</div>
          ) : (
            <>
              {matchedAgents.length > 0 && (
                <div>
                  <div className="flex items-center gap-1.5 px-3 pt-2 pb-1 text-size-caption font-medium uppercase tracking-wide text-muted-foreground/70">
                    <Bot className="h-3 w-3" />
                    {t('agentsGroup')}
                  </div>
                  {matchedAgents.map((agent, idx) => (
                    <TapTarget
                      key={agent.id}
                      type="button"
                      data-idx={idx}
                      className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left transition-colors ${
                        idx === activeIndex ? 'bg-accent' : 'hover:bg-accent/50'
                      }`}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => executeAgent(agent)}
                    >
                      <Bot className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-body font-medium">{agent.title}</div>
                        <div className="truncate text-label text-muted-foreground">
                          {agent.detail}
                        </div>
                      </div>
                      <span className="shrink-0 rounded-md border border-line-container bg-muted px-1.5 py-0.5 text-size-badge text-muted-foreground">
                        {t('agentsActionHint')}
                      </span>
                    </TapTarget>
                  ))}
                </div>
              )}
              {matchedFeatures.length > 0 && (
                <div>
                  <div className="flex items-center gap-1.5 px-3 pt-2 pb-1 text-size-caption font-medium uppercase tracking-wide text-muted-foreground/70">
                    <LayoutGrid className="h-3 w-3" />
                    {t('functionsGroup')}
                  </div>
                  {matchedFeatures.map(({ item, label }, idx) => {
                    const Icon = item.icon
                    const flatIdx = matchedAgents.length + idx
                    return (
                      <TapTarget
                        key={item.href}
                        type="button"
                        data-idx={flatIdx}
                        className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left transition-colors ${
                          flatIdx === activeIndex ? 'bg-accent' : 'hover:bg-accent/50'
                        }`}
                        onMouseEnter={() => setActiveIndex(flatIdx)}
                        onClick={() => executeFeature(item.href)}
                      >
                        <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-body font-medium">{label}</div>
                          <div className="truncate text-label text-muted-foreground">
                            {item.href}
                          </div>
                        </div>
                      </TapTarget>
                    )
                  })}
                </div>
              )}
              {trimmedQuery && (
                <TapTarget
                  type="button"
                  data-idx={askRowIdx}
                  className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left transition-colors ${
                    activeIndex === askRowIdx ? 'bg-accent' : 'hover:bg-accent/50'
                  }`}
                  onMouseEnter={() => setActiveIndex(askRowIdx)}
                  onClick={executeAskMaster}
                >
                  <Sparkles className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-body font-medium">
                      {t('askMaster', { query: trimmedQuery })}
                    </div>
                    <div className="truncate text-label text-muted-foreground">
                      {t('askMasterHint')}
                    </div>
                  </div>
                </TapTarget>
              )}
              {sections.map((section, sIdx) => {
                // 计算该 section 在 flatRows 中的起始偏移（前面是智能体直达 + 功能直达 + 问总管行）
                const offset =
                  matchedAgents.length +
                  matchedFeatures.length +
                  (trimmedQuery ? 1 : 0) +
                  sections.slice(0, sIdx).reduce((acc, s) => acc + s.items.length, 0)
                return (
                  <div key={section.group ?? 'recent'}>
                    <div className="flex items-center gap-1.5 px-3 pt-2 pb-1 text-size-caption font-medium uppercase tracking-wide text-muted-foreground/70">
                      {section.group === null ? (
                        <>
                          <History className="h-3 w-3" />
                          {t('recentGroup')}
                        </>
                      ) : (
                        t(
                          COMMAND_GROUP_LABEL_KEY[
                            section.group as keyof typeof COMMAND_GROUP_LABEL_KEY
                          ] ?? 'groups.navigate',
                        )
                      )}
                    </div>
                    {section.items.map((item, idx) => {
                      const Icon = item.icon
                      const flatIdx = offset + idx
                      return (
                        <TapTarget
                          key={item.id}
                          type="button"
                          data-idx={flatIdx}
                          className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left transition-colors ${
                            flatIdx === activeIndex ? 'bg-accent' : 'hover:bg-accent/50'
                          }`}
                          onMouseEnter={() => setActiveIndex(flatIdx)}
                          onClick={() => execute(item)}
                        >
                          <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-body font-medium">
                              {text.getLabel(item.id)}
                            </div>
                            <div className="truncate text-label text-muted-foreground">
                              {text.getDescription(item.id)}
                            </div>
                          </div>
                          {item.shortcut && (
                            <kbd className="shrink-0 rounded-md border border-line-container bg-muted px-1.5 py-0.5 text-size-badge text-muted-foreground">
                              {item.shortcut}
                            </kbd>
                          )}
                        </TapTarget>
                      )
                    })}
                  </div>
                )
              })}
              {matchedConversations.length > 0 && (
                <div>
                  <div className="flex items-center gap-1.5 px-3 pt-2 pb-1 text-size-caption font-medium uppercase tracking-wide text-muted-foreground/70">
                    <MessageSquare className="h-3 w-3" />
                    {tChat('title')}
                  </div>
                  {matchedConversations.map((conversation, idx) => {
                    const flatIdx = convStartIdx + idx
                    return (
                      <TapTarget
                        key={conversation.id}
                        type="button"
                        data-idx={flatIdx}
                        className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left transition-colors ${
                          flatIdx === activeIndex ? 'bg-accent' : 'hover:bg-accent/50'
                        }`}
                        onMouseEnter={() => setActiveIndex(flatIdx)}
                        onClick={() => executeConversation(conversation)}
                      >
                        <MessageSquare className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-body font-medium">{conversation.title}</div>
                        </div>
                        <span className="shrink-0 rounded-md border border-line-container bg-muted px-1.5 py-0.5 text-size-badge text-muted-foreground">
                          {t('agentsActionHint')}
                        </span>
                      </TapTarget>
                    )
                  })}
                </div>
              )}
              {trimmedQuery && (
                <TapTarget
                  type="button"
                  data-idx={searchRowIdx}
                  className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left transition-colors ${
                    activeIndex === searchRowIdx ? 'bg-accent' : 'hover:bg-accent/50'
                  }`}
                  onMouseEnter={() => setActiveIndex(searchRowIdx)}
                  onClick={executeSearch}
                >
                  <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-body font-medium">
                      {t('searchAll', { query: trimmedQuery })}
                    </div>
                  </div>
                </TapTarget>
              )}
            </>
          )}
        </div>
        <div className="flex items-center justify-between bg-muted/30 px-4 py-2 text-label text-muted-foreground">
          <span>{t('keyboardHint')}</span>
          <span>{t('resultCount', { count: flatRows.length })}</span>
        </div>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
