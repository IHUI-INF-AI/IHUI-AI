// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import {
  cleanupSyncHistory,
  fetchModelSyncHealth,
  fetchModelSyncHistory,
  fetchModelSyncStatus,
  fetchSyncStats,
  resetProviderSync,
  triggerModelSync,
  updateSyncConfig,
} from '@ihui/api-client'
import { Card, CardContent, Badge, Button, Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, Input, TapTarget } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { useAuthGate } from '@/hooks/use-auth-gate'
import {
  fetchProvidersHealthSummary,
  PROVIDERS_HEALTH_SUMMARY_TTL,
  type ProviderHealthInfo,
  type ProviderHealthStatus,
} from '@/lib/models-api'
import { ProviderStatusBadge } from '../../models/ProviderStatusBadge'
import {
  Loader2,
  RefreshCw,
  ChevronRight,
  History,
  Eye,
  Search,
  RotateCcw,
  Save,
  Trash2,
  Clock,
} from 'lucide-react'

import type { ModelSyncResult, ModelSyncHistoryRecord, SyncStatsResult } from './types'
import { AiAlert } from '@/components/ai/ai-assist'

// 筛选项的**取值**是状态机(与后端 ProviderHealthStatus 对齐),**文案**走 i18n。
// 2026-10-26:此前这里硬编码英文 All/OK/Invalid Key/Unreachable/Not Configured ——
// 中文界面出现英文产品词,且与同页 ProviderStatusBadge 的中文文案不一致。
// 文案键落在 settings.gateway.providers.filter.*(五语言齐备)。

// F4.3 dry-run 预览结果聚合(供 Dialog 渲染)
interface DryRunPreview {
  totalNew: number
  totalRemoved: number
  byProvider: Array<{
    provider_code: string
    new_model_ids: string[]
    removed_model_ids: string[]
  }>
}

export function ProvidersHealthTab() {
  const t = useTranslations('settings.gateway.providers')
  const tm = useTranslations('settings.gateway.modelSync')
  // 登录态门(与签到助手同型):未就绪/未登录不发注定 401 的挂载请求
  const { allow } = useAuthGate()

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['gateway-providers-health'],
    queryFn: () => fetchProvidersHealthSummary(true),
    refetchInterval: PROVIDERS_HEALTH_SUMMARY_TTL,
    enabled: allow,
  })

  // F4.9 同步中时 2s 高频刷新,空闲 10s(用函数式 refetchInterval 避免自引用)
  const { data: syncStatus } = useQuery({
    queryKey: ['model-sync-status'],
    queryFn: fetchModelSyncStatus,
    refetchInterval: (query) => (query.state.data?.is_syncing ? 2_000 : 10_000),
    enabled: allow,
  })

  const queryClient = useQueryClient()

  // 全局立即同步
  const syncMutation = useMutation({
    mutationFn: () => triggerModelSync(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['model-sync-status'] })
      queryClient.invalidateQueries({ queryKey: ['gateway-providers-health'] })
      queryClient.invalidateQueries({ queryKey: ['llm-models'] })
      queryClient.invalidateQueries({ queryKey: ['model-sync-health'] })
    },
  })

  // F4.3 dry-run 预览
  const [dryRunOpen, setDryRunOpen] = React.useState(false)
  const [dryRunPreview, setDryRunPreview] = React.useState<DryRunPreview | null>(null)
  const dryRunMutation = useMutation({
    mutationFn: () => triggerModelSync({ dry_run: true }),
    onSuccess: (status) => {
      const byProvider = (status.results ?? []).map((r) => ({
        provider_code: r.provider_code,
        new_model_ids: r.new_model_ids ?? [],
        removed_model_ids: r.removed_model_ids ?? [],
      }))
      setDryRunPreview({
        totalNew: status.total_new_models,
        totalRemoved: status.total_removed_models,
        byProvider,
      })
      setDryRunOpen(true)
    },
  })

  // F4.2 单 provider 同步(in-flight provider 集合,spinner 只显示在对应行)
  const [syncingProviders, setSyncingProviders] = React.useState<Set<string>>(new Set())
  const syncProviderMutation = useMutation({
    mutationFn: (provider: string) => {
      setSyncingProviders((prev) => new Set(prev).add(provider))
      return triggerModelSync({ provider })
    },
    onSuccess: (_data, provider) => {
      setSyncingProviders((prev) => {
        const next = new Set(prev)
        next.delete(provider)
        return next
      })
      queryClient.invalidateQueries({ queryKey: ['model-sync-status'] })
      queryClient.invalidateQueries({ queryKey: ['gateway-providers-health'] })
      queryClient.invalidateQueries({ queryKey: ['llm-models'] })
      queryClient.invalidateQueries({ queryKey: ['model-sync-health'] })
    },
    onError: (_err, provider) => {
      setSyncingProviders((prev) => {
        const next = new Set(prev)
        next.delete(provider)
        return next
      })
    },
  })

  const [filter, setFilter] = React.useState<'all' | ProviderHealthStatus>('all')

  const filterOptions = React.useMemo(
    () => [
      { value: 'all' as const, label: t('filter.all') },
      { value: 'ok' as const, label: t('filter.ok') },
      { value: 'invalid_key' as const, label: t('filter.invalidKey') },
      { value: 'unreachable' as const, label: t('filter.unreachable') },
      { value: 'not_configured' as const, label: t('filter.notConfigured') },
    ],
    [t],
  )

  const summary = React.useMemo(() => {
    if (!data) return { total: 0, ok: 0, invalid_key: 0, unreachable: 0, not_configured: 0 }
    const counts = { ok: 0, invalid_key: 0, unreachable: 0, not_configured: 0 }
    for (const p of data.providers) {
      counts[p.status]++
    }
    return { total: data.total, ...counts }
  }, [data])
  const providers: ProviderHealthInfo[] = React.useMemo(() => {
    const list = data?.providers ?? []
    return filter === 'all' ? list : list.filter((p) => p.status === filter)
  }, [data, filter])

  const timeFmt = React.useMemo(
    () =>
      new Intl.DateTimeFormat('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    [],
  )

  return (
    <div className="space-y-3">
      {/* Summary + 最后检测时间(H4 Phase B) */}
      <div className="grid grid-cols-2 gap-2 min-[640px]:grid-cols-5">
        <SummaryCard label={t('summary.total')} value={summary.total} />
        <SummaryCard label={t('summary.ok')} value={summary.ok} tone="emerald" />
        <SummaryCard label={t('summary.invalidKey')} value={summary.invalid_key} tone="red" />
        <SummaryCard label={t('summary.unreachable')} value={summary.unreachable} tone="orange" />
        <SummaryCard
          label={t('summary.notConfigured')}
          value={summary.not_configured}
          tone="muted"
        />
      </div>
      {/* H4 Phase B:最后检测时间(checked_at) */}
      {data?.checked_at && (
        <div className="flex items-center gap-1.5 text-size-caption text-muted-foreground">
          <Clock className="h-3 w-3" />
          <span>最后检测:{timeFmt.format(new Date(data.checked_at))}</span>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap gap-1">
          {filterOptions.map((opt) => (
            <Button
              key={opt.value}
              size="xs"
              variant={filter === opt.value ? 'default' : 'outline'}
              onClick={() => setFilter(opt.value)}
              className="px-2.5 text-label"
            >
              {opt.label}
            </Button>
          ))}
        </div>
        <Button
          size="xs"
          variant="ghost"
          onClick={() => refetch()}
          className="shrink-0 px-2.5 text-label"
          disabled={isFetching}
        >
          <RefreshCw className={`mr-1 h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          {t('refresh')}
        </Button>
      </div>

      {/* 模型自动同步 + F4.3 dry-run 预览按钮 + F4.9 进度条 */}
      <Card>
        <CardContent className="min-[640px]:p-3 space-y-2 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-body font-medium">{tm('title')}</p>
              <p className="truncate text-size-caption text-muted-foreground">
                {syncStatus?.last_sync_at ? (
                  <>
                    {tm('lastSync')}: {timeFmt.format(new Date(syncStatus.last_sync_at))} ·{' '}
                    {syncStatus.total_providers} {tm('providers')} · +{syncStatus.total_new_models}{' '}
                    {tm('newModels')} / -{syncStatus.total_removed_models} {tm('removedModels')} ·{' '}
                    {syncStatus.last_sync_duration_ms}ms
                  </>
                ) : (
                  tm('neverSynced')
                )}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <Tooltip content={tm('previewSyncTooltip')}>
                <span className="inline-flex">
                  <Button
                    size="xs"
                    variant="ghost"
                    onClick={() => dryRunMutation.mutate()}
                    disabled={
                      dryRunMutation.isPending ||
                      syncMutation.isPending ||
                      syncStatus?.is_syncing === true
                    }
                    className="px-2.5 text-label"
                  >
                    {dryRunMutation.isPending ? (
                      <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Eye className="mr-1 h-3.5 w-3.5" />
                    )}
                    {tm('previewSync')}
                  </Button>
                </span>
              </Tooltip>
              <Button
                size="xs"
                variant="outline"
                onClick={() => syncMutation.mutate()}
                disabled={syncMutation.isPending || syncStatus?.is_syncing === true}
                className="px-2.5 text-label"
              >
                {syncMutation.isPending || syncStatus?.is_syncing ? (
                  <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="mr-1 h-3.5 w-3.5" />
                )}
                {syncStatus?.is_syncing ? tm('syncing') : tm('syncNow')}
              </Button>
            </div>
          </div>
          {/* F4.9 同步进度条(同步中展示,indeterminate pulse;后端 results 非逐 provider 实时更新,故不显示假百分比) */}
          {syncStatus?.is_syncing && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-size-caption text-muted-foreground">
                <span>{tm('syncing')}</span>
                <span>
                  {syncStatus.total_providers} {tm('providers')}
                </span>
              </div>
              <div className="h-1 w-full overflow-hidden rounded-xs bg-muted">
                <div className="h-full w-full animate-pulse bg-primary" />
              </div>
            </div>
          )}
          {(syncMutation.isError || dryRunMutation.isError) && (
            <p className="text-size-caption text-red-600 dark:text-red-500">
              {syncMutation.isError
                ? `${tm('syncFailed')}: ${syncMutation.error instanceof Error ? syncMutation.error.message : tm('unknownError')}`
                : `${tm('previewFailed')}: ${dryRunMutation.error instanceof Error ? dryRunMutation.error.message : tm('unknownError')}`}
            </p>
          )}
          {/* F4.1 同步详情可展开(每个 provider 一行,点击展开看 new_model_ids/removed_model_ids) */}
          {syncStatus?.results && syncStatus.results.length > 0 && (
            <div className="space-y-0.5">
              {syncStatus.results.map((r) => (
                <SyncDiffDetail key={r.provider_code} result={r} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* F4.13 同步健康度面板(后端未实现 GET /llm/models/sync/health 时静默降级,不渲染) */}
      <SyncHealthPanel />

      {/* v4:同步配置面板(运行时调整 interval/concurrency,无需重启) */}
      <SyncConfigPanel />

      {/* v4:聚合统计卡片(7/30/90 天切换 + by_provider 明细) */}
      <SyncStatsCard />

      {/* F4.4 同步历史时间轴(默认折叠,展开时拉取最近 10 条) */}
      <SyncHistoryTimeline />

      {/* Loading */}
      {isLoading && (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        </div>
      )}

      {/* Error */}
      {error && (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.settings.gateway.error' }}
          variant="danger"
          title="Error"
          description={error instanceof Error ? error.message : 'Failed to load'}
        />
      )}

      {/* Provider list(F4.2 每行加单 provider 同步按钮) */}
      {!isLoading && !error && (
        <div className="space-y-2">
          {providers.map((p) => (
            <ProviderRow
              key={p.provider}
              provider={p}
              t={t}
              isSyncing={syncingProviders.has(p.provider)}
              onSync={() => syncProviderMutation.mutate(p.provider)}
              syncError={
                syncProviderMutation.isError &&
                syncProviderMutation.variables === p.provider &&
                syncProviderMutation.error instanceof Error
                  ? syncProviderMutation.error
                  : undefined
              }
            />
          ))}
          {providers.length === 0 && (
            <p className="py-6 text-center text-label text-muted-foreground">—</p>
          )}
        </div>
      )}

      {/* F4.3 dry-run 预览 Dialog(内含 F4.10 SyncDiffCard) */}
      <DryRunDialog
        open={dryRunOpen}
        onOpenChange={setDryRunOpen}
        preview={dryRunPreview}
        onConfirm={() => {
          setDryRunOpen(false)
          syncMutation.mutate()
        }}
        isSyncing={syncMutation.isPending}
      />
    </div>
  )
}

// F4.1 同步详情可展开子组件(显示 new_model_ids/removed_model_ids 列表)
function SyncDiffDetail({ result }: { result: ModelSyncResult }) {
  const tm = useTranslations('settings.gateway.modelSync')
  const [open, setOpen] = React.useState(false)
  const newIds = result.new_model_ids ?? []
  const removedIds = result.removed_model_ids ?? []
  const hasDiff = newIds.length > 0 || removedIds.length > 0
  return (
    <div className="rounded">
      <TapTarget
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full flex-wrap items-center gap-2 rounded-md px-1 py-0.5 text-left text-size-caption transition-colors hover:bg-accent/50"
        aria-expanded={open}
      >
        <ChevronRight
          className={`h-3 w-3 shrink-0 transition-transform ${open ? 'rotate-90' : ''}`}
        />
        <span className="font-medium">{result.provider_code}</span>
        {result.success ? (
          <>
            <Badge variant="outline" className="text-size-badge">
              {result.total_models} {tm('totalModels')}
            </Badge>
            {result.new_models > 0 && (
              <Badge className="border-transparent bg-emerald-500/15 text-size-badge text-emerald-600 dark:text-emerald-500">
                +{result.new_models} {tm('newModels')}
              </Badge>
            )}
            {result.removed_models > 0 && (
              <Badge className="border-transparent bg-red-500/15 text-size-badge text-red-600 dark:text-red-500">
                -{result.removed_models} {tm('removedModels')}
              </Badge>
            )}
            <span className="text-muted-foreground">{result.latency_ms}ms</span>
          </>
        ) : (
          <Badge className="border-transparent bg-red-500/15 text-size-badge text-red-600 dark:text-red-500">
            {tm('failed')}: {result.error}
          </Badge>
        )}
      </TapTarget>
      {open && (
        <div className="ml-4 mt-1 space-y-1 pb-1">
          {hasDiff ? (
            <>
              {newIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-size-badge text-emerald-600 dark:text-emerald-500">
                    {tm('newModels')}:
                  </span>
                  {newIds.map((id) => (
                    <Badge
                      key={`new-${id}`}
                      className="border-transparent bg-emerald-500/15 font-mono text-size-badge text-emerald-600 dark:text-emerald-500"
                    >
                      {id}
                    </Badge>
                  ))}
                </div>
              )}
              {removedIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-size-badge text-red-600 dark:text-red-500">
                    {tm('removedModels')}:
                  </span>
                  {removedIds.map((id) => (
                    <Badge
                      key={`rm-${id}`}
                      className="border-transparent bg-red-500/15 font-mono text-size-badge text-red-600 dark:text-red-500"
                    >
                      {id}
                    </Badge>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="text-size-badge text-muted-foreground">{tm('noDiff')}</p>
          )}
        </div>
      )}
    </div>
  )
}

// F4.2 单 provider 行(含单 provider 同步按钮)
// H4 Phase B:用 ProviderStatusBadge 显示状态徽章 + 延迟/模型数 tooltip
function ProviderRow({
  provider,
  t,
  isSyncing,
  onSync,
  syncError,
}: {
  provider: ProviderHealthInfo
  t: ReturnType<typeof useTranslations>
  isSyncing: boolean
  onSync: () => void
  syncError?: Error
}) {
  const tm = useTranslations('settings.gateway.modelSync')
  return (
    <Card>
      <CardContent className="min-[640px]:p-3 flex flex-wrap items-center gap-2 p-3">
        <div className="min-w-[140px] flex-1">
          <p className="text-body font-medium">{provider.display_name || provider.provider}</p>
          <p className="text-size-caption text-muted-foreground">{provider.provider}</p>
        </div>
        {/* H4 Phase B:ProviderStatusBadge(圆点 + 状态文字 + tooltip 延迟/模型数) */}
        <ProviderStatusBadge
          status={provider.status}
          latency_ms={provider.latency_ms}
          model_count={provider.model_count}
          compact
        />
        {typeof provider.latency_ms === 'number' && (
          <span className="text-size-caption text-muted-foreground">{provider.latency_ms}ms</span>
        )}
        {typeof provider.model_count === 'number' && (
          <Badge variant="secondary" className="text-size-caption">
            {provider.model_count} {t('models')}
          </Badge>
        )}
        {provider.category && (
          <Badge variant="outline" className="text-size-caption">
            {provider.category}
          </Badge>
        )}
        {provider.free_quota && (
          <span className="text-size-caption text-muted-foreground">{provider.free_quota}</span>
        )}
        {provider.is_in_cooldown && (
          <Badge className="border-transparent bg-red-500/15 text-size-caption text-red-600 dark:text-red-500">
            {t('cooldown')} · {provider.consecutive_failures ?? 0} {t('failures')}
          </Badge>
        )}
        <Tooltip content={tm('syncProviderOnly', { provider: provider.provider })}>
          <span className="inline-flex">
            <Button
              size="xs"
              variant="ghost"
              onClick={onSync}
              disabled={isSyncing}
              className="px-2.5 text-label"
            >
              {isSyncing ? (
                <Loader2 className="h-3.5 w-3.5" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span className="ml-1">{tm('sync')}</span>
            </Button>
          </span>
        </Tooltip>
        {syncError && (
          <p className="w-full text-size-badge text-red-600 dark:text-red-500">
            {syncError.message}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

// F4.10 模型差异卡片(搜索 + tab 过滤,用于 DryRunDialog)
function SyncDiffCard({ preview }: { preview: DryRunPreview }) {
  const tm = useTranslations('settings.gateway.modelSync')
  const [tab, setTab] = React.useState<'new' | 'removed' | 'all'>('new')
  const [search, setSearch] = React.useState('')

  const items = React.useMemo(() => {
    const all: Array<{ id: string; provider: string; type: 'new' | 'removed' }> = [
      ...preview.byProvider.flatMap((p) =>
        p.new_model_ids.map((id) => ({ id, provider: p.provider_code, type: 'new' as const })),
      ),
      ...preview.byProvider.flatMap((p) =>
        p.removed_model_ids.map((id) => ({
          id,
          provider: p.provider_code,
          type: 'removed' as const,
        })),
      ),
    ]
    const q = search.trim().toLowerCase()
    return all.filter(
      (it) => (tab === 'all' || it.type === tab) && (!q || it.id.toLowerCase().includes(q)),
    )
  }, [preview, tab, search])

  const tabs: Array<{ value: 'new' | 'removed' | 'all'; label: string; count: number }> = [
    { value: 'new', label: tm('newModels'), count: preview.totalNew },
    { value: 'removed', label: tm('removedModels'), count: preview.totalRemoved },
    { value: 'all', label: tm('all'), count: preview.totalNew + preview.totalRemoved },
  ]

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {tabs.map((tb) => (
          <Button
            key={tb.value}
            size="xs"
            variant={tab === tb.value ? 'default' : 'outline'}
            onClick={() => setTab(tb.value)}
            className="px-2.5 text-label"
          >
            {tb.label} ({tb.count})
          </Button>
        ))}
        <div className="relative ml-auto w-44">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tm('search')}
            className="h-7 pl-7 text-label"
          />
        </div>
      </div>
      <div className="max-h-64 space-y-1 overflow-y-auto rounded bg-muted/40 p-2">
        {items.length === 0 ? (
          <p className="py-4 text-center text-label text-muted-foreground">{tm('noChanges')}</p>
        ) : (
          items.map((it) => (
            <div
              key={`${it.type}-${it.provider}-${it.id}`}
              className="flex items-center gap-2 text-size-caption"
            >
              <Badge
                className={
                  it.type === 'new'
                    ? 'border-transparent bg-emerald-500/15 text-size-badge text-emerald-600 dark:text-emerald-500'
                    : 'border-transparent bg-red-500/15 text-size-badge text-red-600 dark:text-red-500'
                }
              >
                {it.type === 'new' ? tm('newModels') : tm('removedModels')}
              </Badge>
              <span className="font-mono">{it.id}</span>
              <Badge variant="outline" className="ml-auto text-size-badge">
                {it.provider}
              </Badge>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

// F4.3 dry-run 预览 Dialog(内含 F4.10 SyncDiffCard)
function DryRunDialog({
  open,
  onOpenChange,
  preview,
  onConfirm,
  isSyncing,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  preview: DryRunPreview | null
  onConfirm: () => void
  isSyncing: boolean
}) {
  const tm = useTranslations('settings.gateway.modelSync')
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{tm('dryRunTitle')}</DialogTitle>
        </DialogHeader>
        {preview ? (
          <div className="space-y-3 text-body">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="border-transparent bg-emerald-500/15 text-emerald-600 dark:text-emerald-500">
                {tm('willAddModels', { count: preview.totalNew })}
              </Badge>
              <Badge className="border-transparent bg-red-500/15 text-red-600 dark:text-red-500">
                {tm('willRemoveModels', { count: preview.totalRemoved })}
              </Badge>
            </div>
            <SyncDiffCard preview={preview} />
          </div>
        ) : (
          <p className="text-body text-muted-foreground">{tm('noData')}</p>
        )}
        <DialogFooter>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={isSyncing}
          >
            {tm('cancel')}
          </Button>
          <Button size="sm" onClick={onConfirm} disabled={isSyncing}>
            {isSyncing && <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />}
            {tm('confirmSync')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// F4.13 同步健康度面板(后端未实现 GET /llm/models/sync/health 时静默降级,不渲染)
// v4:每个永久禁用 provider 旁加"重新启用"按钮(调 resetProviderSync)
function SyncHealthPanel() {
  const tm = useTranslations('settings.gateway.modelSync')
  // 登录态门:未登录不发注定 401 的挂载请求
  const { allow } = useAuthGate()
  const { data, isError } = useQuery({
    queryKey: ['model-sync-health'],
    queryFn: fetchModelSyncHealth,
    retry: false,
    staleTime: 30_000,
    enabled: allow,
  })
  // 共享 query 缓存:获取 is_syncing 状态用于禁用 reset 按钮(无额外请求)
  const { data: syncStatus } = useQuery({
    queryKey: ['model-sync-status'],
    queryFn: fetchModelSyncStatus,
    enabled: allow,
  })
  const isSyncing = syncStatus?.is_syncing === true

  // 后端未实现(404 等)→ 静默降级,不渲染面板
  if (isError || !data) return null

  const threshold = data.failure_threshold > 0 ? data.failure_threshold : 3
  const entries = Object.entries(data.failure_counters).sort((a, b) => b[1] - a[1])
  const disabledExtra = data.permanently_disabled.filter((d) => !(d in data.failure_counters))

  return (
    <Card>
      <CardContent className="min-[640px]:p-3 space-y-2 p-3">
        <div className="flex items-center justify-between">
          <p className="text-body font-medium">{tm('health')}</p>
          <span className="text-size-caption text-muted-foreground">
            {tm('threshold')}: {threshold}
          </span>
        </div>
        {entries.length === 0 && disabledExtra.length === 0 ? (
          <p className="text-size-caption text-muted-foreground">{tm('noProvidersDisabled')}</p>
        ) : (
          <div className="space-y-1">
            {entries.map(([code, count]) => {
              const isDisabled = data.permanently_disabled.includes(code)
              const danger = count >= threshold || isDisabled
              return (
                <div key={code} className="flex items-center gap-2 text-size-caption">
                  <span className="shrink-0 font-medium">{code}</span>
                  <span
                    className={`min-w-0 flex-1 truncate ${danger ? 'text-red-600 dark:text-red-500' : 'text-muted-foreground'}`}
                  >
                    {tm('failureCounter')}: {count}
                  </span>
                  <div className="ml-auto flex shrink-0 items-center gap-1">
                    {isDisabled && (
                      <Badge className="border-transparent bg-muted text-size-badge text-muted-foreground">
                        {tm('disabled')}
                      </Badge>
                    )}
                    {isDisabled && <ResetProviderButton provider={code} disabled={isSyncing} />}
                  </div>
                </div>
              )
            })}
            {disabledExtra.map((code) => (
              <div key={`d-${code}`} className="flex items-center gap-2 text-size-caption">
                <span className="font-medium">{code}</span>
                <div className="ml-auto flex items-center gap-1">
                  <Badge className="border-transparent bg-muted text-size-badge text-muted-foreground">
                    {tm('disabled')}
                  </Badge>
                  <ResetProviderButton provider={code} disabled={isSyncing} />
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// F4.4 同步历史时间轴(默认折叠,展开时拉取最近 10 条)
function SyncHistoryTimeline() {
  const tm = useTranslations('settings.gateway.modelSync')
  const [open, setOpen] = React.useState(false)
  const { data, isLoading, error } = useQuery({
    queryKey: ['model-sync-history'],
    queryFn: () => fetchModelSyncHistory(10),
    enabled: open,
    staleTime: 30_000,
  })

  const timeFmt = React.useMemo(
    () =>
      new Intl.DateTimeFormat('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    [],
  )

  return (
    <div>
      <TapTarget
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 rounded-md px-1 py-1 text-label text-muted-foreground transition-colors hover:text-foreground"
        aria-expanded={open}
      >
        <History className="h-3.5 w-3.5" />
        <span>{tm('history')}</span>
        <ChevronRight className={`h-3 w-3 transition-transform ${open ? 'rotate-90' : ''}`} />
      </TapTarget>
      {open && (
        <div className="relative ml-2 mt-2 space-y-2 pl-4">
          {/* 时间轴线(absolute span,非单边 border) */}
          <span aria-hidden className="absolute bottom-0 left-0 top-0 w-px bg-border/60" />
          {isLoading ? (
            <div className="flex items-center gap-2 py-2 text-label text-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin" />
              {tm('loading')}
            </div>
          ) : error ? (
            <p className="py-2 text-label text-red-600 dark:text-red-500">
              {error instanceof Error ? error.message : tm('loadFailed')}
            </p>
          ) : data && data.length > 0 ? (
            data.map((rec) => <SyncHistoryItem key={rec.id} rec={rec} timeFmt={timeFmt} />)
          ) : (
            <p className="py-2 text-label text-muted-foreground">{tm('noHistory')}</p>
          )}
          {/* v4:清理旧日志按钮(展开时显示在底部) */}
          <CleanupHistoryButton />
        </div>
      )}
    </div>
  )
}

function SyncHistoryItem({
  rec,
  timeFmt,
}: {
  rec: ModelSyncHistoryRecord
  timeFmt: Intl.DateTimeFormat
}) {
  const tm = useTranslations('settings.gateway.modelSync')
  const startedAt = rec.sync_started_at ? new Date(rec.sync_started_at) : null
  return (
    <div className="relative">
      {/* 时间轴圆点(装饰点,豁免 rounded-full) */}
      <span
        aria-hidden
        className="absolute -left-4 top-1.5 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-border"
      />
      <div className="flex flex-wrap items-center gap-2 text-size-caption">
        <span className="tabular-nums text-muted-foreground">
          {startedAt ? timeFmt.format(startedAt) : '—'}
        </span>
        <span className="font-medium">{rec.provider_code}</span>
        {rec.success ? (
          <Badge className="border-transparent bg-emerald-500/15 text-size-badge text-emerald-600 dark:text-emerald-500">
            {tm('success')}
          </Badge>
        ) : (
          <Badge className="border-transparent bg-red-500/15 text-size-badge text-red-600 dark:text-red-500">
            {tm('failed')}
          </Badge>
        )}
        <Badge variant="outline" className="text-size-badge">
          {rec.sync_type}
        </Badge>
        {rec.new_models > 0 && (
          <span className="text-emerald-600 dark:text-emerald-500">+{rec.new_models}</span>
        )}
        {rec.removed_models > 0 && (
          <span className="text-red-600 dark:text-red-500">-{rec.removed_models}</span>
        )}
        <span className="text-muted-foreground">{rec.latency_ms}ms</span>
      </div>
      {!rec.success && rec.error && (
        <p className="mt-0.5 text-size-badge text-red-600 dark:text-red-500">{rec.error}</p>
      )}
    </div>
  )
}

function SummaryCard({
  label,
  value,
  tone,
}: {
  label: string
  value: number
  tone?: 'emerald' | 'red' | 'orange' | 'muted'
}) {
  const toneClass =
    tone === 'emerald'
      ? 'text-emerald-600 dark:text-emerald-500'
      : tone === 'red'
        ? 'text-red-600 dark:text-red-500'
        : tone === 'orange'
          ? 'text-orange-600 dark:text-orange-500'
          : tone === 'muted'
            ? 'text-muted-foreground'
            : 'text-foreground'
  return (
    <Card>
      <CardContent className="min-[640px]:p-3 p-3">
        <p className="text-size-caption text-muted-foreground">{label}</p>
        <p className={`text-heading font-bold tabular-nums ${toneClass}`}>{value}</p>
      </CardContent>
    </Card>
  )
}

// ============= v4:模型同步运维子组件(2026-07-31 立)=============

// v4 3.1:重新启用按钮(用于 SyncHealthPanel 中永久禁用的 provider)
// 点击 → 确认 Dialog → 调 resetProviderSync → toast + invalidate health query
function ResetProviderButton({ provider, disabled }: { provider: string; disabled?: boolean }) {
  const tm = useTranslations('settings.gateway.modelSync')
  const queryClient = useQueryClient()
  const [open, setOpen] = React.useState(false)
  const resetMutation = useMutation({
    mutationFn: () => resetProviderSync(provider),
    onSuccess: () => {
      toast.success(tm('resetSuccess', { provider }))
      queryClient.invalidateQueries({ queryKey: ['model-sync-health'] })
      setOpen(false)
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : tm('unknownError')),
  })
  return (
    <>
      <Tooltip content={tm('resetProvider')}>
        <span className="inline-flex">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setOpen(true)}
            disabled={disabled}
            className="h-6 px-2 text-size-badge"
          >
            <RotateCcw className="mr-1 h-3 w-3" />
            {tm('resetProvider')}
          </Button>
        </span>
      </Tooltip>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{tm('resetProvider')}</DialogTitle>
          </DialogHeader>
          <p className="text-body">{tm('resetConfirm', { provider })}</p>
          <DialogFooter>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setOpen(false)}
              disabled={resetMutation.isPending}
            >
              {tm('cancel')}
            </Button>
            <Button
              size="sm"
              onClick={() => resetMutation.mutate()}
              disabled={resetMutation.isPending}
            >
              {resetMutation.isPending && <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />}
              {tm('resetProvider')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

// v4 3.2:同步配置面板(运行时调整 interval/concurrency,无需重启)
// 输入校验:间隔 60-86400 秒,并发 1-20
function SyncConfigPanel() {
  const tm = useTranslations('settings.gateway.modelSync')
  const queryClient = useQueryClient()
  // 用 string state 避免 number 输入中间态 NaN 问题
  const [intervalInput, setIntervalInput] = React.useState<string>('21600')
  const [concurrencyInput, setConcurrencyInput] = React.useState<string>('5')
  const [validationError, setValidationError] = React.useState<string | null>(null)

  const configMutation = useMutation({
    mutationFn: () => {
      const interval_s = Number(intervalInput)
      const concurrency = Number(concurrencyInput)
      if (!Number.isFinite(interval_s) || interval_s < 60 || interval_s > 86400) {
        throw new Error(tm('configError'))
      }
      if (!Number.isFinite(concurrency) || concurrency < 1 || concurrency > 20) {
        throw new Error(tm('configError'))
      }
      return updateSyncConfig({ interval_s, concurrency })
    },
    onSuccess: () => {
      toast.success(tm('configSaved'))
      setValidationError(null)
      queryClient.invalidateQueries({ queryKey: ['model-sync-status'] })
    },
    onError: (e: unknown) => {
      const msg = e instanceof Error ? e.message : tm('unknownError')
      setValidationError(msg)
      toast.error(msg)
    },
  })

  return (
    <Card>
      <CardContent className="min-[640px]:p-3 space-y-2 p-3">
        <p className="text-body font-medium">{tm('config')}</p>
        <div className="grid grid-cols-1 gap-2 min-[640px]:grid-cols-2">
          <div className="space-y-1">
            <label className="text-size-caption text-muted-foreground">{tm('interval')}</label>
            <Input
              type="number"
              value={intervalInput}
              onChange={(e) => setIntervalInput(e.target.value)}
              min={60}
              max={86400}
              className="h-7 text-label"
              disabled={configMutation.isPending}
            />
            <p className="text-size-badge text-muted-foreground">{tm('intervalHint')}</p>
          </div>
          <div className="space-y-1">
            <label className="text-size-caption text-muted-foreground">{tm('concurrency')}</label>
            <Input
              type="number"
              value={concurrencyInput}
              onChange={(e) => setConcurrencyInput(e.target.value)}
              min={1}
              max={20}
              className="h-7 text-label"
              disabled={configMutation.isPending}
            />
            <p className="text-size-badge text-muted-foreground">{tm('concurrencyHint')}</p>
          </div>
        </div>
        {validationError && (
          <p className="text-size-caption text-red-600 dark:text-red-500">{validationError}</p>
        )}
        <div className="flex justify-end">
          <Button
            size="xs"
            onClick={() => configMutation.mutate()}
            disabled={configMutation.isPending}
            className="px-2.5 text-label"
          >
            {configMutation.isPending ? (
              <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="mr-1 h-3.5 w-3.5" />
            )}
            {tm('saveConfig')}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

// v4 3.3:聚合统计卡片(7/30/90 天切换 + 指标网格 + by_provider 表)
function SyncStatsCard() {
  const tm = useTranslations('settings.gateway.modelSync')
  // 登录态门:未登录不发注定 401 的挂载请求
  const { allow } = useAuthGate()
  const [days, setDays] = React.useState<7 | 30 | 90>(7)
  const { data, isLoading, error } = useQuery({
    queryKey: ['model-sync-stats', days],
    queryFn: () => fetchSyncStats(days),
    staleTime: 60_000,
    enabled: allow,
  })

  const dayOptions: Array<{ value: 7 | 30 | 90; label: string }> = [
    { value: 7, label: tm('last7days') },
    { value: 30, label: tm('last30days') },
    { value: 90, label: tm('last90days') },
  ]

  const timeFmt = React.useMemo(
    () =>
      new Intl.DateTimeFormat('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }),
    [],
  )

  return (
    <Card>
      <CardContent className="min-[640px]:p-3 space-y-2 p-3">
        <div className="flex items-center justify-between">
          <p className="text-body font-medium">{tm('stats')}</p>
          <div className="flex gap-1">
            {dayOptions.map((opt) => (
              <Button
                key={opt.value}
                size="sm"
                variant={days === opt.value ? 'default' : 'outline'}
                onClick={() => setDays(opt.value)}
                className="h-6 px-2 text-size-badge"
              >
                {opt.label}
              </Button>
            ))}
          </div>
        </div>
        {isLoading ? (
          <div className="flex items-center gap-2 py-4 text-label text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" />
            {tm('loading')}
          </div>
        ) : error ? (
          <p className="py-2 text-label text-red-600 dark:text-red-500">
            {error instanceof Error ? error.message : tm('loadFailed')}
          </p>
        ) : data ? (
          <SyncStatsGrid data={data} timeFmt={timeFmt} />
        ) : null}
      </CardContent>
    </Card>
  )
}

function SyncStatsGrid({ data, timeFmt }: { data: SyncStatsResult; timeFmt: Intl.DateTimeFormat }) {
  const tm = useTranslations('settings.gateway.modelSync')
  const successRatePct = (data.success_rate * 100).toFixed(1)
  const rateTone = data.success_rate > 0.9 ? 'emerald' : data.success_rate > 0.7 ? 'amber' : 'red'
  const rateClass =
    rateTone === 'emerald'
      ? 'text-emerald-600 dark:text-emerald-500'
      : rateTone === 'amber'
        ? 'text-amber-600 dark:text-amber-500'
        : 'text-red-600 dark:text-red-500'

  const stats: Array<{
    label: string
    value: string
    tone?: 'emerald' | 'red' | 'rate'
  }> = [
    { label: tm('totalSyncs'), value: String(data.total_syncs) },
    { label: tm('successRate'), value: `${successRatePct}%`, tone: 'rate' },
    { label: tm('avgLatency'), value: `${data.avg_latency_ms}ms` },
    { label: tm('newModels'), value: `+${data.total_new_models}`, tone: 'emerald' },
    { label: tm('removedModels'), value: `-${data.total_removed_models}`, tone: 'red' },
    { label: tm('failureCount'), value: String(data.failure_count), tone: 'red' },
    { label: tm('maxLatency'), value: `${data.max_latency_ms}ms` },
    { label: tm('minLatency'), value: `${data.min_latency_ms}ms` },
  ]

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2 min-[640px]:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded bg-muted/40 p-2">
            <p className="text-size-badge text-muted-foreground">{s.label}</p>
            <p
              className={`text-body font-semibold tabular-nums ${
                s.tone === 'emerald'
                  ? 'text-emerald-600 dark:text-emerald-500'
                  : s.tone === 'red'
                    ? 'text-red-600 dark:text-red-500'
                    : s.tone === 'rate'
                      ? rateClass
                      : 'text-foreground'
              }`}
            >
              {s.value}
            </p>
          </div>
        ))}
      </div>
      {data.by_provider.length > 0 && (
        <div className="overflow-x-auto rounded bg-muted/30 p-2">
          <div className="min-w-0 min-[768px]:min-w-[400px] space-y-0.5">
            <div className="grid grid-cols-2 gap-2 pb-1 text-size-badge text-muted-foreground min-[640px]:grid-cols-5">
              <span>{tm('provider')}</span>
              <span>{tm('totalSyncs')}</span>
              <span>{tm('successRate')}</span>
              <span>{tm('avgLatency')}</span>
              <span>{tm('lastSyncAt')}</span>
            </div>
            {data.by_provider.map((p) => {
              const pRate =
                p.success_rate > 0.9
                  ? 'text-emerald-600 dark:text-emerald-500'
                  : p.success_rate > 0.7
                    ? 'text-amber-600 dark:text-amber-500'
                    : 'text-red-600 dark:text-red-500'
              return (
                <div
                  key={p.provider_code}
                  className="grid grid-cols-2 gap-2 text-size-caption min-[640px]:grid-cols-5"
                >
                  <span className="truncate font-medium">{p.provider_code}</span>
                  <span className="tabular-nums">{p.total}</span>
                  <span className={`tabular-nums ${pRate}`}>
                    {(p.success_rate * 100).toFixed(1)}%
                  </span>
                  <span className="tabular-nums text-muted-foreground">{p.avg_latency_ms}ms</span>
                  <span className="truncate tabular-nums text-muted-foreground">
                    {p.last_sync_at ? timeFmt.format(new Date(p.last_sync_at)) : '—'}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

// v4 3.4:清理旧日志按钮(用于 SyncHistoryTimeline 展开区域底部)
// 点击 → 确认 Dialog(含 before_days 输入)→ 调 cleanupSyncHistory → toast + invalidate history query
function CleanupHistoryButton() {
  const tm = useTranslations('settings.gateway.modelSync')
  const queryClient = useQueryClient()
  const [open, setOpen] = React.useState(false)
  const [days, setDays] = React.useState<string>('30')
  const cleanupMutation = useMutation({
    mutationFn: () => {
      const n = Number(days)
      if (!Number.isFinite(n) || n < 1) {
        throw new Error(tm('configError'))
      }
      return cleanupSyncHistory(n)
    },
    onSuccess: (res) => {
      toast.success(tm('cleanupSuccess', { count: res.deleted_count }))
      queryClient.invalidateQueries({ queryKey: ['model-sync-history'] })
      setOpen(false)
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : tm('unknownError')),
  })

  return (
    <>
      <Tooltip content={tm('cleanup')}>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setOpen(true)}
          className="h-6 px-2 text-size-badge text-muted-foreground"
        >
          <Trash2 className="mr-1 h-3 w-3" />
          {tm('cleanup')}
        </Button>
      </Tooltip>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{tm('cleanup')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <div className="space-y-1">
              <label className="text-size-caption text-muted-foreground">{tm('cleanupDays')}</label>
              <Input
                type="number"
                value={days}
                onChange={(e) => setDays(e.target.value)}
                min={1}
                className="h-7 text-label"
                disabled={cleanupMutation.isPending}
              />
            </div>
            <p className="text-body text-red-600 dark:text-red-500">
              {tm('cleanupConfirm', { days })}
            </p>
          </div>
          <DialogFooter>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setOpen(false)}
              disabled={cleanupMutation.isPending}
            >
              {tm('cancel')}
            </Button>
            <Button
              size="sm"
              onClick={() => cleanupMutation.mutate()}
              disabled={cleanupMutation.isPending}
            >
              {cleanupMutation.isPending && <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />}
              {tm('cleanup')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
