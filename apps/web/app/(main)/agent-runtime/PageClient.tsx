// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import { RefreshCw, Zap } from 'lucide-react'
import {
  Loading,
  Button,
  Card,
  CardContent,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  Switch,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'

import { PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

/** 五块运行时观测面板在选中 Agent 后按需加载，首屏只保留筛选与刷新控制。 */
const panelLoading = () => <div className="min-h-64" aria-busy="true" />
const ToolCallTree = dynamic(
  () => import('./components/ToolCallTree').then((m) => m.ToolCallTree),
  { ssr: false, loading: panelLoading },
)
const MemoryPanel = dynamic(
  () => import('./components/MemoryPanel').then((m) => m.MemoryPanel),
  { ssr: false, loading: panelLoading },
)
const SessionTree = dynamic(
  () => import('./components/SessionTree').then((m) => m.SessionTree),
  { ssr: false, loading: panelLoading },
)
const TokenUsageChart = dynamic(
  () => import('./components/TokenUsageChart').then((m) => m.TokenUsageChart),
  { ssr: false, loading: panelLoading },
)
const ErrorHeatmap = dynamic(
  () => import('./components/ErrorHeatmap').then((m) => m.ErrorHeatmap),
  { ssr: false, loading: panelLoading },
)

interface Agent {
  id: string
  name: string
}

const TIME_RANGES = [
  { value: '1h', labelKey: 'range1h' },
  { value: '24h', labelKey: 'range24h' },
  { value: '7d', labelKey: 'range7d' },
] as const

export default function AgentRuntimePage() {
  const t = useTranslations('agentRuntime')
  const [agents, setAgents] = React.useState<Agent[]>([])
  const [agentId, setAgentId] = React.useState('')
  const [timeRange, setTimeRange] = React.useState('24h')
  const [autoRefresh, setAutoRefresh] = React.useState(true)
  const [refreshKey, setRefreshKey] = React.useState(0)
  const [agentsError, setAgentsError] = React.useState<string | null>(null)
  const [agentsReloadKey, setAgentsReloadKey] = React.useState(0)

  React.useEffect(() => {
    let cancelled = false
    // 后端 GET /agents 回 success({list,total,page,pageSize})；此前只取第一页 50 个，Agent 超过 50 个时后面的选不到。
    // 这里按页拉全量（每页 100，最多 20 页兜底），保证下拉列表不再被静默截断。
    void (async () => {
      try {
        const collected: Agent[] = []
        let page = 1
        let total = 0
        for (; page <= 20; page += 1) {
          const r = await fetchApi<{ list: Agent[]; total?: number }>(
            `/api/agents?page=${page}&pageSize=100`,
          )
          if (cancelled) return
          if (!r.success) {
            setAgentsError(r.error ?? '加载 Agent 列表失败')
            return
          }
          const batch = r.data?.list ?? []
          collected.push(...batch)
          total = r.data?.total ?? collected.length
          if (batch.length === 0 || collected.length >= total || batch.length < 100) break
        }
        if (cancelled) return
        setAgentsError(null)
        setAgents(collected)
        if (collected.length > 0 && !agentId) setAgentId(collected[0]?.id ?? '')
      } catch (e: unknown) {
        if (!cancelled) setAgentsError(toFriendlyOr(e, '加载 Agent 列表失败'))
      }
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 仅在挂载或重试时拉取 agent 列表;若把 agentId 加入依赖,用户切换 agent 会重复请求,且自动选中首个 agent 应只基于初始空值
  }, [agentsReloadKey])

  React.useEffect(() => {
    if (!autoRefresh) return
    const timer = setInterval(() => setRefreshKey((k) => k + 1), 5000)
    return () => clearInterval(timer)
  }, [autoRefresh])

  const handleRefresh = React.useCallback(() => setRefreshKey((k) => k + 1), [])

  return (
    <PageShell className="mx-auto w-full max-w-[1240px] space-y-5">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 page-title">
          <Zap className="h-6 w-6 text-primary" />
          {t('pageTitle')}
        </h1>
        <p className="text-label text-muted-foreground">{t('pageSubtitle')}</p>
      </header>

      {agentsError ? (
        <ErrorState
          message="Agent 列表加载失败"
          hint={agentsError}
          onRetry={() => setAgentsReloadKey((k) => k + 1)}
          retryLabel="重试"
          dense
        />
      ) : null}

      <Card>
        <CardContent className="min-[640px]:p-3 flex flex-wrap items-center gap-3 p-3">
          <div className="flex items-center gap-2">
            <label htmlFor="rt-agent" className="text-body text-muted-foreground">
              Agent
            </label>
            <Select value={agentId} onValueChange={setAgentId}>
              <SelectTrigger id="rt-agent" className="w-48">
                <SelectValue placeholder={t('selectAgent')} />
              </SelectTrigger>
              <SelectContent>
                {agents.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="rt-time" className="text-body text-muted-foreground">
              {t('timeRange')}
            </label>
            <Select value={timeRange} onValueChange={setTimeRange}>
              <SelectTrigger id="rt-time" className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIME_RANGES.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    {t(r.labelKey)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button variant="outline" size="sm" onClick={handleRefresh} className="gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" />
            {t('refresh')}
          </Button>

          <div className="ml-auto flex items-center gap-2">
            <label htmlFor="rt-auto" className="text-body text-muted-foreground">
              {t('autoRefresh')}
            </label>
            <Switch id="rt-auto" checked={autoRefresh} onCheckedChange={setAutoRefresh} />
          </div>
        </CardContent>
      </Card>

      {!agentId ? (
        <Card>
          <CardContent className="empty-state-center">
            <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
            {t('loadingAgents')}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 min-[1024px]:grid-cols-2">
          <ToolCallTree agentId={agentId} timeRange={timeRange} refreshKey={refreshKey} />
          <MemoryPanel agentId={agentId} timeRange={timeRange} refreshKey={refreshKey} />
          <SessionTree agentId={agentId} timeRange={timeRange} refreshKey={refreshKey} />
          <Tabs defaultValue="token">
            <TabsList className="mb-1">
              <TabsTrigger value="token">{t('tabToken')}</TabsTrigger>
              <TabsTrigger value="error">{t('tabError')}</TabsTrigger>
            </TabsList>
            <TabsContent value="token" className="mt-0">
              <TokenUsageChart agentId={agentId} timeRange={timeRange} refreshKey={refreshKey} />
            </TabsContent>
            <TabsContent value="error" className="mt-0">
              <ErrorHeatmap agentId={agentId} timeRange={timeRange} refreshKey={refreshKey} />
            </TabsContent>
          </Tabs>
        </div>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
