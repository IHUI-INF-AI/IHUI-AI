// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// __PROVENANCE_HEAD_1__
// __PROVENANCE_HEAD_2__
// __PROVENANCE_HEAD_3__

'use client'

/**
 * 运营洞察页(2026-09-17 立,补强 62,差异化:竞品无 AI/自动化运营分析)。
 * 基于库内实测数据自动产出诊断与建议:错误突增/成本异常/容量预警/慢调用/免费敞口。
 * 规则驱动(数字全部来自 SQL 实测聚合),不做 LLM 臆断。
 */
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { BrainCircuit, Loader2, RefreshCw } from 'lucide-react'

import { Badge, Button, Card, CardContent } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { ADMIN_INSIGHTS_QUERY_KEY, useAdminInsightsStream } from '@/hooks/use-admin-insights-stream'
import { cn } from '@/lib/utils'
import { RelayInsightsPanel } from './components/relay-insights-panel'
import { MagpieProvidersPanel } from './components/magpie-providers-panel'
import { RoutingGroupsAdminPanel } from './components/routing-groups-admin-panel'
import { ContextBreakdownPanel } from './components/context-breakdown-panel'
import { MagpieUsagePanel } from './components/magpie-usage-panel'
import { AutoGroupsPanel } from './components/auto-groups-panel'
import { BackupSyncPanel } from './components/backup-sync-panel'
import { PrivacyMaskPanel } from './components/privacy-mask-panel'
import { PrivacyAuditPanel } from './components/privacy-audit-panel'
import { PluginSearchPanel } from './components/plugin-search-panel'
import { PluginAuthPanel } from './components/plugin-auth-panel'
import { PluginRuntimePanel } from './components/plugin-runtime-panel'
import { PluginMarketPanel } from './components/plugin-market-panel'
import { PluginPiPanel } from './components/plugin-pi-panel'
import { AgentLibraryPanel } from './components/agent-library-panel'
import { ArtifactsAdminPanel } from './components/artifacts-admin-panel'
import { ObservabilityPanel } from './components/observability-panel'
import { RelayImportPanel } from './components/relay-import-panel'
import { AgentCliUpdatePanel } from './components/agent-cli-update-panel'
import { MagpieMcpWhitelistPanel } from './components/magpie-mcp-whitelist-panel'

type Severity = 'critical' | 'warning' | 'info'

interface Insight {
  type: string
  severity: Severity
  title: string
  detail: string
  suggestion: string
}

interface InsightsResult {
  generatedAt: string
  insights: Insight[]
  summary: { critical: number; warning: number; info: number }
}

type TFn = (key: string, values?: Record<string, string | number>) => string
const SEV_STYLE: Record<Severity, { badge: string; border: string; labelKey: string }> = {
  critical: {
    badge: 'bg-red-500/10 text-red-600 dark:text-red-400',
    border: '',
    labelKey: 'sevCritical',
  },
  warning: {
    badge: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    border: '',
    labelKey: 'sevWarning',
  },
  info: {
    badge: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
    border: '',
    labelKey: 'sevInfo',
  },
}

export default function InsightsPage() {
  // 实时化升级(2026-09-19):60s 前端轮询 → SSE 推送(use-admin-insights-stream
  // 订阅 /relay/insights/stream,服务端每 60s 推一次并直写 react-query 缓存);
  // 保留"重新分析"手动刷新作为 SSE 断连/降级兜底。
  const t = useTranslations('admin.relayInsightsPage') as unknown as TFn
  const { live } = useAdminInsightsStream()
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ADMIN_INSIGHTS_QUERY_KEY,
    queryFn: async () => {
      const r = await fetchApi<InsightsResult>('/api/admin/relay/insights')
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })

  const insights = data?.insights ?? []
  const summary = data?.summary

  return (
    <AdminPageContainer>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <AdminPageTitle className="flex items-center gap-2">
            <BrainCircuit className="h-5 w-5" aria-hidden />
            {t('title')}
            {live && (
              <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-2 py-0.5 text-label font-normal text-emerald-600 dark:text-emerald-400">
                <span
                  className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500"
                  aria-hidden
                />
                {t('live')}
              </span>
            )}
          </AdminPageTitle>
          <p className="page-subtitle">{t('subtitle')}</p>
        </div>
        <Button size="sm" variant="outline" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw className={cn('h-4 w-4', isFetching && 'animate-spin')} aria-hidden />
          <span>{t('reanalyze')}</span>
        </Button>
      </div>

      {summary && (
        <div className="grid grid-cols-3 gap-3">
          {(['critical', 'warning', 'info'] as const).map((s) => (
            <div key={s} className="rounded-lg bg-card p-3 text-center">
              <p className="text-display font-medium tabular-nums">{summary[s]}</p>
              <p className={cn('mt-1 rounded-md px-2 py-0.5 text-label', SEV_STYLE[s].badge)}>
                {t(SEV_STYLE[s].labelKey)}
              </p>
            </div>
          ))}
        </div>
      )}

      {error && (
        <p className="rounded-md bg-destructive/5 p-3 text-body text-destructive">
          {toUserFriendlyMessage(error)}
        </p>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
          {t('analyzing')}
        </div>
      ) : insights.length === 0 ? (
        <p className="py-12 text-center text-body text-muted-foreground">{t('allNormal')}</p>
      ) : (
        <div className="space-y-3">
          {insights.map((i, idx) => (
            <Card
              key={idx}
              className={cn('border border-line-container', SEV_STYLE[i.severity].border)}
            >
              <CardContent className="min-[640px]:p-3 space-y-1.5 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant="outline"
                    className={cn(
                      'h-auto border-transparent hover:bg-transparent',
                      cn(
                        'rounded-md px-2 py-0.5 text-label font-medium',
                        SEV_STYLE[i.severity].badge,
                      ),
                    )}
                  >
                    {t(SEV_STYLE[i.severity].labelKey)}
                  </Badge>
                  <p className="text-body font-medium">{i.title}</p>
                </div>
                <p className="text-label text-muted-foreground">{i.detail}</p>
                <p className="text-label">
                  <span className="font-medium">{t('suggestion')}</span>
                  <span className="text-muted-foreground">{i.suggestion}</span>
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <RelayInsightsPanel />
      <MagpieProvidersPanel />
      <MagpieMcpWhitelistPanel />
      <RoutingGroupsAdminPanel />
      <ContextBreakdownPanel />
      <MagpieUsagePanel />
      <AutoGroupsPanel />
      <BackupSyncPanel />
      <RelayImportPanel />
      <ObservabilityPanel />
      <AgentLibraryPanel />
      <ArtifactsAdminPanel />
      <PrivacyMaskPanel />
      <PrivacyAuditPanel />
      <PluginSearchPanel />
      <PluginAuthPanel />
      <PluginRuntimePanel />
      <PluginMarketPanel />
      <PluginPiPanel />
      <AgentCliUpdatePanel />
    </AdminPageContainer>
  )
}
// __PROVENANCE_TAIL__
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
