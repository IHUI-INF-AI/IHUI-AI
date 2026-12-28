// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Eye } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'

import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { fetchModelSyncStatus, triggerModelSync } from '@ihui/api-client'
import {
  Loading,
  Card,
  CardContent,
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  TapTarget,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { Tooltip } from '@/components/feedback'
import { useAuthGate } from '@/hooks/use-auth-gate'
import {
  fetchProvidersHealthSummary,
  PROVIDERS_HEALTH_SUMMARY_TTL,
  type ProviderHealthInfo,
  type ProviderHealthStatus,
} from '@/lib/models-api'
import { ProviderStatusBadge } from '../../models/ProviderStatusBadge'
import { RefreshCw, ChevronRight, Clock } from 'lucide-react'

import type { ModelSyncResult } from './types'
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

import {
  SyncHealthPanel,
  SyncHistoryTimeline,
  SummaryCard,
  SyncConfigPanel,
  SyncStatsCard,
} from './provider-sync-panels'
import { createDateFormatter } from '@/lib/date-format'

export function ProvidersHealthTab() {
  const t = useTranslations('settings.gateway.providers')
  const tm = useTranslations('settings.gateway.modelSync')
  const locale = useLocale()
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

  const timeFmt = React.useMemo(() => createDateFormatter(locale, 'monthDayTimeSeconds'), [locale])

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
          <span>{t('lastChecked', { time: timeFmt.format(new Date(data.checked_at)) })}</span>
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
                      <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />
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
                  <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />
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
                ? `${tm('syncFailed')}: ${toFriendlyOr(syncMutation.error, tm('unknownError'))}`
                : `${tm('previewFailed')}: ${toFriendlyOr(dryRunMutation.error, tm('unknownError'))}`}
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
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="space-y-2">
          <AiAlert
            ctx={{ channel: 'list', errorCode: 'page.settings.gateway.error' }}
            variant="danger"
            title={t('loadFailed')}
            description={toFriendlyOr(error, t('retryHint'))}
          />
          <Button size="sm" variant="outline" onClick={() => void refetch()} disabled={isFetching}>
            {t('retry')}
          </Button>
        </div>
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
                <Loading iconOnly size="md" className="h-3.5 w-3.5" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span className="ml-1">{tm('sync')}</span>
            </Button>
          </span>
        </Tooltip>
        {syncError && (
          <p className="w-full text-size-badge text-red-600 dark:text-red-500">
            {toUserFriendlyMessage(syncError)}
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
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={tm('search')}
          wrapperClassName="ml-auto w-44"
        />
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
            {isSyncing && <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />}
            {tm('confirmSync')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// F4.13 同步健康度面板(后端未实现 GET /llm/models/sync/health 时静默降级,不渲染)
// v4:每个永久禁用 provider 旁加"重新启用"按钮(调 resetProviderSync)
