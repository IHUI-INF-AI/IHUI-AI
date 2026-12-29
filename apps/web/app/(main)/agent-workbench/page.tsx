'use client'

import { AlertCircle } from '@/components/icons/lucide-safe'
import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { Empty, toast } from '@/components/common'
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTranslations } from 'next-intl'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { Plus, RefreshCw, Sparkles, GitBranch, Activity } from 'lucide-react'
import {
  Loading,
  Button,
  Card,
  CardContent,
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
  cn,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { fetchApi } from '@/lib/api'
import { copyTextToClipboard } from '@/lib/clipboard'
import {
  AgentCard,
  AgentDetailCard,
  normalizeAgent,
  type Agent,
  type RawAgent,
} from './components/AgentCard'
import { useAgentRuntime } from '@/hooks/use-agent-runtime'
import { useConfirm } from '@/hooks/use-confirm'

/** AI 辅助按钮只在空态出现：按需分包，避免把 AI 辅助弹窗整包带进工作台首屏。 */
const AiAssistButton = dynamic(
  () => import('@/components/ai/ai-assist').then((m) => m.AiAssistButton),
  { loading: () => null },
)

/** 运行时标签面板与新建弹窗按需分包:管理工作台首屏不再下载整套运行时/日志组件。 */
const AgentCreator = dynamic(
  () => import('./components/AgentCreator').then((m) => m.AgentCreator),
  { loading: () => null },
)
const AgentRuntimeLog = dynamic(
  () => import('./components/AgentRuntimeLog').then((m) => m.AgentRuntimeLog),
  { loading: () => null },
)
const AgentSessionList = dynamic(
  () => import('./components/AgentSessionList').then((m) => m.AgentSessionList),
  { loading: () => null },
)
const SessionTree = dynamic(() => import('./components/SessionTree').then((m) => m.SessionTree), {
  loading: () => null,
})
const SelfHealTimeline = dynamic(
  () => import('./components/SelfHealTimeline').then((m) => m.SelfHealTimeline),
  { loading: () => null },
)
const TokenStream = dynamic(() => import('./components/TokenStream').then((m) => m.TokenStream), {
  loading: () => null,
})
const ToolCallChain = dynamic(
  () => import('./components/ToolCallChain').then((m) => m.ToolCallChain),
  { loading: () => null },
)

const STATUS_FILTERS = [
  { value: 'all', label: 'filterAll' },
  { value: 'running', label: 'filterRunning' },
  { value: 'paused', label: 'filterPaused' },
  { value: 'stopped', label: 'filterStopped' },
  { value: 'error', label: 'filterError' },
]

// 模型名(如 "gpt-4o")是展示文本,不是 i18n key,不能传给 t();
// 只有"全部模型"这类文案需要翻译,用 i18nKey 显式声明。
const MODEL_FILTERS: Array<{ value: string; label?: string; i18nKey?: string }> = [
  { value: 'all', i18nKey: 'filterAllModels' },
  { value: 'gpt-4o', label: 'gpt-4o' },
  { value: 'claude-3-5-sonnet', label: 'claude-3-5-sonnet' },
  { value: 'glm-4.5', label: 'glm-4.5' },
  { value: 'default', label: 'default' },
]

const AGENTS_PAGE_SIZE = 50

type ViewMode = 'management' | 'runtime'

export default function AgentWorkbenchPage() {
  const t = useTranslations('agentWorkbench')
  const tc = useTranslations('common')
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [agents, setAgents] = React.useState<Agent[]>([])
  const [total, setTotal] = React.useState(0)
  const [page, setPage] = React.useState(1)
  const [loading, setLoading] = React.useState(false)
  const [loadingMore, setLoadingMore] = React.useState(false)
  const [err, setErr] = React.useState<string | null>(null)
  const [selectedId, setSelectedId] = React.useState<string | null>(null)
  const [statusFilter, setStatusFilter] = React.useState('all')
  const [modelFilter, setModelFilter] = React.useState('all')
  const [search, setSearch] = React.useState('')
  const [creatorOpen, setCreatorOpen] = React.useState(false)
  const [actionLoading, setActionLoading] = React.useState(false)
  const [viewMode, setViewMode] = React.useState<ViewMode>('management')

  const runtime = useAgentRuntime(selectedId)

  const loadAgents = React.useCallback(
    async (targetPage = 1, append = false) => {
      if (append) setLoadingMore(true)
      else {
        setLoading(true)
        setErr(null)
      }
      try {
        const res = await fetchApi<{
          list?: RawAgent[]
          data?: RawAgent[]
          total?: number
        }>(`/api/agents?page=${targetPage}&pageSize=${AGENTS_PAGE_SIZE}`)
        if (res.success) {
          const payload = res.data ?? {}
          const rows = payload.list ?? payload.data ?? []
          const normalized = rows.map(normalizeAgent)
          const nextTotal = typeof payload.total === 'number' ? payload.total : normalized.length
          setTotal(nextTotal)
          setPage(targetPage)
          setAgents((prev) => {
            if (!append) return normalized
            const seen = new Set(prev.map((item) => item.id))
            return [...prev, ...normalized.filter((item) => !seen.has(item.id))]
          })
          if (!append) {
            setSelectedId((prev) =>
              prev && normalized.find((a) => a.id === prev) ? prev : null,
            )
          }
        } else if (append) {
          toast.error(res.error || t('errorLoadFailed'))
        } else {
          setErr(res.error || t('errorLoadFailed'))
          setAgents([])
        }
      } catch (e) {
        const message = toFriendlyOr(e, t('errorNetwork'))
        if (append) toast.error(message)
        else {
          setErr(message)
          setAgents([])
        }
      } finally {
        setLoading(false)
        setLoadingMore(false)
      }
    },
    [t],
  )

  React.useEffect(() => {
    void loadAgents(1, false)
    // 首屏只拉第一页,后续由“加载更多”按页追加,避免超过 100 个智能体时看不到。
  }, [loadAgents])

  const filtered = agents.filter((a) => {
    if (statusFilter !== 'all' && a.status !== statusFilter) return false
    if (modelFilter !== 'all' && a.model !== modelFilter) return false
    const kw = search.trim().toLowerCase()
    if (kw && !a.name.toLowerCase().includes(kw) && !a.role.toLowerCase().includes(kw)) return false
    return true
  })

  const selected = agents.find((a) => a.id === selectedId) ?? null
  const isEmptyFilter = !!(search || statusFilter !== 'all' || modelFilter !== 'all')

  const showToast = (msg: string, kind: 'success' | 'error' = 'success') => {
    if (kind === 'success') toast.success(msg)
    else toast.error(msg)
  }

  const handleAction = async (
    action: 'start' | 'stop' | 'pause' | 'copy' | 'delete',
    agent: Agent,
  ) => {
    if (action === 'copy') {
      const config = {
        name: agent.name,
        role: agent.role,
        model: agent.model,
        tools: agent.tools ?? [],
        permissionMode: agent.permissionMode ?? 'default',
        maxIterations: agent.maxIterations ?? 25,
        systemPrompt: agent.systemPrompt ?? '',
      }
      if (await copyTextToClipboard(JSON.stringify(config, null, 2))) {
        showToast(`已复制 ${agent.name} 配置到剪贴板`)
      } else {
        showToast('剪贴板不可用', 'error')
      }
      return
    }
    if (action === 'delete') {
      const confirmed = await confirm({
        title: t('deleteConfirmTitle'),
        description: t('deleteConfirmDesc', { name: agent.name }),
        variant: 'destructive',
      })
      if (!confirmed) return
    }
    setActionLoading(true)
    const endpoint =
      action === 'delete'
        ? `/api/agents/${encodeURIComponent(agent.id)}`
        : `/api/agents/${encodeURIComponent(agent.id)}/${action}`
    try {
      const res = await fetchApi<unknown>(endpoint, {
        method: action === 'delete' ? 'DELETE' : 'POST',
      })
      if (res.success) {
        if (action === 'delete') {
          showToast(`${agent.name} ${t('deleteSuccess')}`)
        } else {
          const label =
            action === 'start'
              ? t('card.actionStart')
              : action === 'stop'
                ? t('card.actionStop')
                : t('card.actionPause')
          showToast(`${agent.name} · ${label}`)
        }
        await loadAgents(1, false)
      } else {
        showToast(res.error || t('errorOperation'), 'error')
      }
    } catch (e) {
      showToast(toFriendlyOr(e, t('errorNetwork')), 'error')
    } finally {
      setActionLoading(false)
    }
  }

  return (
    <div className="mx-auto w-full space-y-4 px-4 py-4">
      <ConfirmDialogRenderer />
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="page-title">Agent 工作台</h1>
            <p className="page-subtitle">可视化创建、管理和监控 AI Agent</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex rounded-md p-0.5">
              <Button
                variant="bare"
                type="button"
                onClick={() => setViewMode('management')}
                className={cn(
                  'flex items-center gap-1 rounded-md px-2.5 py-1 text-label transition-colors',
                  viewMode === 'management'
                    ? 'bg-cta text-cta-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <GitBranch className="h-3.5 w-3.5" /> 管理
              </Button>
              <Button
                variant="bare"
                type="button"
                onClick={() => setViewMode('runtime')}
                className={cn(
                  'h-auto',
                  'flex items-center gap-1 rounded-md px-2.5 py-1 text-label transition-colors',
                  viewMode === 'runtime'
                    ? 'bg-cta text-cta-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Activity className="h-3.5 w-3.5" /> 运行时
              </Button>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadAgents(1, false)}
              disabled={loading}
            >
              <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
              刷新
            </Button>
            <Button size="sm" onClick={() => setCreatorOpen(true)}>
              <Plus className="h-4 w-4" />
              新建 Agent
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            size="lg"
            wrapperClassName="min-w-[140px] min-[640px]:min-w-[180px] flex-1"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索 Agent 名字或角色..."
          />
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_FILTERS.map((f) => (
                <SelectItem key={f.value} value={f.value}>
                  {t(f.label)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={modelFilter} onValueChange={setModelFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MODEL_FILTERS.map((f) => (
                <SelectItem key={f.value} value={f.value}>
                  {f.i18nKey ? t(f.i18nKey) : f.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 min-[1024px]:grid-cols-12">
        <div className="space-y-2 min-[1024px]:col-span-3">
          {loading && agents.length === 0 ? (
            <Card>
              <CardContent className="flex items-center justify-center py-8 text-body text-muted-foreground">
                <Loading iconOnly size="md" className="mr-2 h-4 w-4" /> 加载中...
              </CardContent>
            </Card>
          ) : err ? (
            <Card>
              <CardContent className="space-y-2 py-8 text-center text-body text-destructive">
                <AlertCircle className="mx-auto h-6 w-6" />
                <p>{err}</p>
                <Button variant="outline" size="sm" onClick={() => void loadAgents(1, false)}>
                  重试
                </Button>
              </CardContent>
            </Card>
          ) : filtered.length === 0 ? (
            <Card>
              <Empty
                variant="dense"
                icon={Sparkles}
                title={isEmptyFilter ? '没有匹配的 Agent' : '还没有 Agent,点击右上角新建'}
                action={<AiAssistButton ctx={{ channel: 'list', errorCode: 'agents.empty' }} />}
              />
            </Card>
          ) : (
            <>
              {filtered.map((a) => (
                <AgentCard
                  key={a.id}
                  agent={a}
                  selected={a.id === selectedId}
                  onSelect={() => setSelectedId(a.id)}
                  onAction={(action) => handleAction(action, a)}
                />
              ))}
              {actionLoading && (
                <div className="flex items-center justify-center gap-2 py-2 text-label text-muted-foreground">
                  <Loading iconOnly size="md" className="h-3 w-3" /> 操作中...
                </div>
              )}
            </>
          )}
          {!loading && !err && agents.length < total && (
            <div className="flex justify-center pt-1">
              <Button
                variant="outline"
                size="sm"
                disabled={loadingMore}
                onClick={() => void loadAgents(page + 1, true)}
              >
                {loadingMore ? tc('loading') : t('loadMore')}
              </Button>
            </div>
          )}
        </div>

        {viewMode === 'management' ? (
          <>
            <div className="space-y-4 min-[1024px]:col-span-6">
              {selected ? (
                <>
                  <AgentDetailCard agent={selected} />
                  <div className="h-[480px]">
                    <AgentRuntimeLog
                      agentId={selected.id}
                      running={selected.status === 'running'}
                    />
                  </div>
                </>
              ) : (
                <Card>
                  <CardContent className="flex min-h-[400px] items-center justify-center text-body text-muted-foreground">
                    从左侧选择一个 Agent 查看详情和运行日志
                  </CardContent>
                </Card>
              )}
            </div>
            <div className="min-[1024px]:col-span-3">
              <div className="h-[360px] min-[768px]:h-[420px] min-[1024px]:h-full min-[1024px]:min-h-[540px]">
                <AgentSessionList agentId={selectedId} />
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="min-[1024px]:col-span-3">
              <div className="h-[400px] min-[1024px]:h-[600px]">
                <SessionTree nodes={runtime.sessionTree} loading={runtime.loading} />
              </div>
            </div>
            <div className="space-y-4 min-[1024px]:col-span-5">
              <div className="h-[290px]">
                <TokenStream
                  tokens={runtime.tokenStream}
                  connected={runtime.connected}
                  running={selected?.status === 'running'}
                />
              </div>
              <div className="h-[290px]">
                <ToolCallChain
                  toolCalls={runtime.toolCallChain}
                  running={selected?.status === 'running'}
                />
              </div>
              {/* 2-3 第四批(2026-09-12):自愈时间线(事件到达时才渲染,平时不占布局) */}
              {runtime.healEvents.length > 0 && (
                <div className="h-[240px]">
                  <SelfHealTimeline events={runtime.healEvents} />
                </div>
              )}
            </div>
            <div className="min-[1024px]:col-span-4">
              <div className="h-[420px] min-[1024px]:h-[600px]">
                {selected ? (
                  <AgentRuntimeLog agentId={selected.id} running={selected.status === 'running'} />
                ) : (
                  <div className="flex h-full items-center justify-center rounded-lg bg-card p-3 text-center text-body text-muted-foreground">
                    选择一个 Agent 查看运行日志
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {creatorOpen ? (
        <AgentCreator
          open={creatorOpen}
          onOpenChange={setCreatorOpen}
          onCreated={() => void loadAgents(1, false)}
        />
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
