// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { toast } from '@/components/common'
import {
  cleanupSyncHistory,
  fetchModelSyncHealth,
  fetchModelSyncHistory,
  fetchModelSyncStatus,
  fetchSyncStats,
  resetProviderSync,
  updateSyncConfig,
} from '@ihui/api-client'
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
  Input,
  TapTarget,
} from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { ChevronRight, History, RotateCcw, Save } from 'lucide-react'

import type { ModelSyncHistoryRecord, SyncStatsResult } from './types'
import { createDateFormatter } from '@/lib/date-format'

export function SyncHealthPanel() {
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
export function SyncHistoryTimeline() {
  const tm = useTranslations('settings.gateway.modelSync')
  const tc = useTranslations('common')
  const locale = useLocale()
  const [open, setOpen] = React.useState(false)
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['model-sync-history'],
    queryFn: () => fetchModelSyncHistory(10),
    enabled: open,
    staleTime: 30_000,
  })

  const timeFmt = React.useMemo(() => createDateFormatter(locale, 'monthDayTimeSeconds'), [locale])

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
          <span aria-hidden className="absolute bottom-0 left-0 top-0 w-px bg-line-container/60" />
          {isLoading ? (
            <div className="flex items-center gap-2 py-2 text-label text-muted-foreground">
              <Loading iconOnly size="md" className="h-3 w-3" />
              {tm('loading')}
            </div>
          ) : error ? (
            <div className="flex items-center gap-2 py-2">
              <p className="text-label text-red-600 dark:text-red-500">
                {toFriendlyOr(error, tm('loadFailed'))}
              </p>
              <Button size="sm" variant="outline" onClick={() => void refetch()}>
                {tc('retry')}
              </Button>
            </div>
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
        className="absolute -left-4 top-1.5 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-line-container"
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

export function SummaryCard({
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
    onError: (e: unknown) => toast.error(toFriendlyOr(e, tm('unknownError'))),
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
              {resetMutation.isPending && <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />}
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
export function SyncConfigPanel() {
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
      const msg = toFriendlyOr(e, tm('unknownError'))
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
              <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />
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
export function SyncStatsCard() {
  const tm = useTranslations('settings.gateway.modelSync')
  const tc = useTranslations('common')
  const locale = useLocale()
  // 登录态门:未登录不发注定 401 的挂载请求
  const { allow } = useAuthGate()
  const [days, setDays] = React.useState<7 | 30 | 90>(7)
  const { data, isLoading, error, refetch } = useQuery({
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

  const timeFmt = React.useMemo(() => createDateFormatter(locale, 'monthDayTime'), [locale])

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
            <Loading iconOnly size="md" className="h-3 w-3" />
            {tm('loading')}
          </div>
        ) : error ? (
          <div className="flex items-center gap-2 py-2">
            <p className="text-label text-red-600 dark:text-red-500">
              {toFriendlyOr(error, tm('loadFailed'))}
            </p>
            <Button size="sm" variant="outline" onClick={() => void refetch()}>
              {tc('retry')}
            </Button>
          </div>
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
              className={`section-title-sm tabular-nums ${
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
    onError: (e: unknown) => toast.error(toFriendlyOr(e, tm('unknownError'))),
  })

  return (
    <>
      <Tooltip content={tm('cleanup')}>
        <RowDeleteButton
          size="sm"
          variant="ghost"
          onClick={() => setOpen(true)}
          className="h-6 px-2 text-size-badge text-muted-foreground"
          tone="default"
          iconClassName="mr-1 h-3 w-3"
        >
          {tm('cleanup')}
        </RowDeleteButton>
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
              {cleanupMutation.isPending && <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />}
              {tm('cleanup')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
