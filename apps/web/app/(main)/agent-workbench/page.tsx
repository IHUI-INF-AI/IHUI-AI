// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'

import * as React from 'react'
import { Loader2, Plus, RefreshCw, Sparkles, AlertCircle, GitBranch, Activity } from 'lucide-react'
import {
  Button,
  Card,
  CardContent,
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
  cn,
  SearchInput,
  TapTarget,
} from '@ihui/ui-react'

import { fetchApi } from '@/lib/api'
import { AiAssistButton } from '@/components/ai/ai-assist'
import {
  AgentCard,
  AgentDetailCard,
  normalizeAgent,
  type Agent,
  type RawAgent,
} from './components/AgentCard'
import { AgentCreator } from './components/AgentCreator'
import { AgentRuntimeLog } from './components/AgentRuntimeLog'
import { AgentSessionList } from './components/AgentSessionList'
import { SessionTree } from './components/SessionTree'
import { SelfHealTimeline } from './components/SelfHealTimeline'
import { TokenStream } from './components/TokenStream'
import { ToolCallChain } from './components/ToolCallChain'
import { useAgentRuntime } from '@/hooks/use-agent-runtime'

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

type ViewMode = 'management' | 'runtime'

export default function AgentWorkbenchPage() {
  const t = useTranslations('agentWorkbench')
  const [agents, setAgents] = React.useState<Agent[]>([])
  const [loading, setLoading] = React.useState(false)
  const [err, setErr] = React.useState<string | null>(null)
  const [selectedId, setSelectedId] = React.useState<string | null>(null)
  const [statusFilter, setStatusFilter] = React.useState('all')
  const [modelFilter, setModelFilter] = React.useState('all')
  const [search, setSearch] = React.useState('')
  const [creatorOpen, setCreatorOpen] = React.useState(false)
  const [actionLoading, setActionLoading] = React.useState(false)
  const [toast, setToast] = React.useState<string | null>(null)
  const [viewMode, setViewMode] = React.useState<ViewMode>('management')

  const runtime = useAgentRuntime(selectedId)

  const loadAgents = React.useCallback(async () => {
    setLoading(true)
    setErr(null)
    try {
      const res = await fetchApi<{ list?: RawAgent[]; data?: RawAgent[] }>(
        '/api/agents?pageSize=200',
      )
      if (res.success) {
        const normalized = (res.data.list ?? res.data.data ?? []).map(normalizeAgent)
        setAgents(normalized)
        setSelectedId((prev) => (prev && normalized.find((a) => a.id === prev) ? prev : null))
      } else {
        setErr(res.error || t('errorLoadFailed'))
        setAgents([])
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : t('errorNetwork'))
      setAgents([])
    } finally {
      setLoading(false)
    }
  }, [t])

  React.useEffect(() => {
    void loadAgents()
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

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 2500)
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
      try {
        await navigator.clipboard.writeText(JSON.stringify(config, null, 2))
        showToast(`已复制 ${agent.name} 配置到剪贴板`)
      } catch {
        showToast('剪贴板不可用')
      }
      return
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
        const label = action === 'start' ? '启动' : action === 'stop' ? '停止' : '暂停'
        showToast(`${agent.name} 已${label}`)
        await loadAgents()
      } else {
        showToast(res.error || t('errorOperation'))
      }
    } catch (e) {
      showToast(e instanceof Error ? e.message : t('errorNetwork'))
    } finally {
      setActionLoading(false)
    }
  }

  return (
    <div className="mx-auto w-full space-y-4 px-4 py-4">
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-display font-bold tracking-tight">Agent 工作台</h1>
            <p className="mt-1 text-body text-muted-foreground">可视化创建、管理和监控 AI Agent</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex rounded-md border p-0.5">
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
            <Button variant="outline" size="sm" onClick={loadAgents} disabled={loading}>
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
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> 加载中...
              </CardContent>
            </Card>
          ) : err ? (
            <Card>
              <CardContent className="space-y-2 py-8 text-center text-body text-destructive">
                <AlertCircle className="mx-auto h-6 w-6" />
                <p>{err}</p>
                <Button variant="outline" size="sm" onClick={loadAgents}>
                  重试
                </Button>
              </CardContent>
            </Card>
          ) : filtered.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center gap-2 py-8 text-center text-muted-foreground">
                <Sparkles className="h-8 w-8 opacity-40" />
                <p className="text-body">
                  {isEmptyFilter ? '没有匹配的 Agent' : '还没有 Agent,点击右上角新建'}
                </p>
                <AiAssistButton ctx={{ channel: 'list', errorCode: 'agents.empty' }} />
              </CardContent>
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
                  <Loader2 className="h-3 w-3 animate-spin" /> 操作中...
                </div>
              )}
            </>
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
                  <div className="flex h-full items-center justify-center rounded-lg border bg-card p-3 text-center text-body text-muted-foreground">
                    选择一个 Agent 查看运行日志
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      <AgentCreator open={creatorOpen} onOpenChange={setCreatorOpen} onCreated={loadAgents} />

      {toast && (
        <div className="fixed bottom-4 left-1/2 z-notification -translate-x-1/2 rounded-md bg-foreground px-4 py-2 text-body text-background shadow-elevation-lg">
          {toast}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
