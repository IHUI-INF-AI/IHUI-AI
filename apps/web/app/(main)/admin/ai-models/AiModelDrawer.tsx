// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ExternalLink } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { X, Cpu, KeyRound, RefreshCw } from 'lucide-react'
import { Button, Sheet, SheetContent, SheetHeader, SheetTitle } from '@ihui/ui-react'
import { DataTable } from '@/components/data/DataTable'
import { cn } from '@/lib/utils'
import { formatNumber } from '@/lib/date-utils'
import { formatCompact } from '@/lib/number-format'
import { GradeBadge } from './AiModelGradeBadge'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { api } from './helpers'
import { formatCost, formatDateTime, formatLatency, formatPercent } from './telemetry-format'
import type {
  AiModelGovernance,
  AiModelModelsTelemetry,
  ModelRow,
  RecentAiModelCall,
  TelemetryWindow,
} from './types'
import { Tooltip } from '@/components/feedback'

interface Props {
  configId: number
  row: ModelRow | undefined
  governance?: AiModelGovernance
  onClose: () => void
}

const WINDOWS: TelemetryWindow[] = ['1h', '24h', '7d']

export function AiModelDrawer({ configId, row, governance, onClose }: Props) {
  const locale = useLocale()
  const t = useTranslations('admin.aiModelDrawer')
  const [window, setWindow] = React.useState<TelemetryWindow>('24h')
  const [model, setModel] = React.useState<string | null>(null)
  React.useEffect(() => {
    setModel(null)
  }, [configId])
  const pool = governance?.byConfig[String(configId)]?.accountPool
  const runtimeMode = governance?.byConfig[String(configId)]?.runtimeMode
  const runtimeLabel =
    runtimeMode === 'account_pool'
      ? t('runtimeAccountPool')
      : runtimeMode === 'local_bridge'
        ? t('runtimeLocalBridge')
        : runtimeMode === 'mock'
          ? 'Mock'
          : runtimeMode === 'http'
            ? 'HTTP'
            : null

  const modelsQuery = useQuery({
    queryKey: ['admin', 'ai-model-config', 'telemetry', 'models', configId, window],
    queryFn: () =>
      api<AiModelModelsTelemetry>(
        `/api/admin/ai-model-config/telemetry/models?configId=${configId}&window=${window}`,
      ),
    staleTime: 15_000,
  })

  const callsQuery = useQuery({
    queryKey: ['admin', 'ai-model-config', 'telemetry', 'calls', configId, window, model],
    queryFn: () => {
      const qs = new URLSearchParams({
        configId: String(configId),
        window,
        limit: '50',
      })
      if (model) qs.set('model', model)
      return api<RecentAiModelCall[]>(`/api/admin/ai-model-config/telemetry/calls?${qs.toString()}`)
    },
    staleTime: 15_000,
  })

  const models = modelsQuery.data?.models ?? []
  const calls = callsQuery.data ?? []
  const totalCalls = models.reduce((sum, item) => sum + item.calls, 0)
  const totalTokens = models.reduce((sum, item) => sum + item.tokens, 0)
  const totalErrors = models.reduce((sum, item) => sum + item.errors, 0)

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="flex w-full flex-col overflow-hidden p-0 sm:max-w-4xl">
        <SheetHeader className="px-5 py-4">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <SheetTitle className="truncate text-title">
                {row?.name ?? t('configFallback', { id: configId })}
              </SheetTitle>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-label text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Cpu className="h-3.5 w-3.5" />
                  {row?.providerCode ?? '—'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <KeyRound className="h-3.5 w-3.5" />
                  {row?.hasApiKey ? t('keyConfigured') : t('keyNotConfigured')}
                </span>
                {runtimeLabel && (
                  <span className="rounded border border-line-container px-1.5 py-0.5">
                    {runtimeLabel}
                  </span>
                )}
                <span
                  className={cn(
                    'rounded-md border border-line-container px-1.5 py-0.5',
                    row?.enabled
                      ? 'text-emerald-700'
                      : 'border-line-container text-muted-foreground',
                  )}
                >
                  {row?.enabled ? t('statusEnabled') : t('statusDisabled')}
                </span>
              </div>
              {row?.baseUrl && (
                <a
                  href={row.baseUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-flex max-w-full items-center gap-1 truncate text-label text-muted-foreground hover:text-foreground"
                >
                  <ExternalLink className="h-3 w-3 shrink-0" />
                  <span className="truncate">{row.baseUrl}</span>
                </a>
              )}
              {pool && (
                <div className="mt-1 text-label text-muted-foreground">
                  {t('poolOpsPrefix')}{' '}
                  <span
                    className={
                      pool.opsHealthy > 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-destructive'
                    }
                  >
                    {pool.opsHealthy}/{pool.opsTotal}
                  </span>
                  {pool.sharedToOps > 0 && t('poolSharedSuffix', { count: pool.sharedToOps })}
                  {t('poolPersonalSuffix', { healthy: pool.personalHealthy, total: pool.personalTotal })}
                  {pool.opsTotal === 0 && (
                    <span className="ml-1 text-destructive">{t('poolNoOps')}</span>
                  )}
                </div>
              )}
            </div>
            <Button variant="ghost" size="icon" onClick={onClose} aria-label={t('close')}>
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {WINDOWS.map((value) => (
                <Button
                  key={value}
                  size="xs"
                  variant={window === value ? 'default' : 'ghost'}
                  className="px-2 text-label"
                  onClick={() => {
                    setWindow(value)
                    setModel(null)
                  }}
                >
                  {value}
                </Button>
              ))}
            </div>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => {
                void modelsQuery.refetch()
                void callsQuery.refetch()
              }}
            >
              <RefreshCw
                className={cn(
                  'h-3.5 w-3.5',
                  (modelsQuery.isFetching || callsQuery.isFetching) && 'animate-spin',
                )}
              />
              {t('refresh')}
            </Button>
          </div>
        </SheetHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
          <div className="grid grid-cols-3 gap-2">
            <Metric label={t('metricCalls')} value={formatNumber(totalCalls)} />
            <Metric label="Token" value={formatCompact(totalTokens, locale)} />
            <Metric
              label={t('metricErrors')}
              value={formatNumber(totalErrors)}
              tone={totalErrors > 0 ? 'text-destructive' : undefined}
            />
          </div>

          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="section-title-sm text-foreground">{t('modelTelemetry')}</h3>
              {model && (
                <Button variant="ghost" size="xs" onClick={() => setModel(null)}>
                  {t('clearModelFilter', { model })}
                </Button>
              )}
            </div>
            {modelsQuery.isError ? (
              <Empty
                text={t('telemetryLoadFailed')}
                action={
                  <AiAssistButton
                    ctx={{ channel: 'generic', errorCode: 'aiModels.telemetry_failed' }}
                  />
                }
              />
            ) : models.length === 0 ? (
              <Empty text={t('noModelCalls')} />
            ) : (
              <DataTable<(typeof models)[number]>
                columns={[
                  {
                    key: 'c1',
                    title: t('colModel'),
                    width: 'min-w-[220px]',
                    render: (item) => (
                      <>
                        <Tooltip content={item.model}>
                          <span className="block truncate font-mono text-label">
                            {item.displayName || item.model}
                          </span>
                        </Tooltip>
                        {(item.displayName ||
                          item.isRelayPublic ||
                          item.configured === false ||
                          item.enabled === false) && (
                          <span className="mt-0.5 flex flex-wrap items-center gap-1 text-size-badge text-muted-foreground">
                            {item.displayName && (
                              <span className="truncate font-mono">{item.model}</span>
                            )}
                            {item.isRelayPublic && (
                              <span className="rounded px-1 text-emerald-700 dark:text-emerald-400">
                                {t('badgePublic')}
                              </span>
                            )}
                            {item.enabled === false && (
                              <span className="rounded border border-line-container px-1">
                                {t('badgeDisabled')}
                              </span>
                            )}
                            {item.configured === false && (
                              <span className="rounded px-1 text-amber-700 dark:text-amber-400">
                                {t('badgeUnregistered')}
                              </span>
                            )}
                          </span>
                        )}
                      </>
                    ),
                  },
                  {
                    key: 'c2',
                    title: t('colCalls'),
                    align: 'right',
                    render: (item) =>
                      item.calls === 0 ? (
                        <span className="text-muted-foreground">{t('notCalled')}</span>
                      ) : (
                        <>{formatNumber(item.calls)}</>
                      ),
                  },
                  {
                    key: 'c3',
                    title: t('colErrorRate'),
                    align: 'right',
                    render: (item) => <>{formatPercent(item.errorRate, locale)}</>,
                  },
                  {
                    key: 'c4',
                    title: 'P95',
                    align: 'right',
                    render: (item) => <>{formatLatency(item.p95LatencyMs, locale) ?? '—'}</>,
                  },
                  {
                    key: 'c5',
                    title: 'TTFT',
                    align: 'right',
                    render: (item) => <>{formatLatency(item.ttftP95Ms, locale) ?? '—'}</>,
                  },
                  {
                    key: 'c6',
                    title: t('colCost'),
                    align: 'right',
                    render: (item) => (
                      <>{item.pricedCalls > 0 ? formatCost(item.costCents, locale) : '—'}</>
                    ),
                  },
                  {
                    key: 'c7',
                    title: t('colGrade'),
                    render: (item) => <GradeBadge grade={item.grade} size="sm" />,
                  },
                ]}
                data={models}
                rowKey={(item) => String(item.model)}
                onRowClick={(item) => setModel(item.model)}
                rowClassName="cursor-pointer"
              />
            )}
          </section>

          <section>
            <h3 className="mb-2 section-title-sm text-foreground">
              {t('recentCalls')}
              <span className="ml-2 text-label font-normal text-muted-foreground">
                {model ? t('modelFilter', { model }) : t('allModels')} {t('atMost50')}
              </span>
            </h3>
            {callsQuery.isError ? (
              <Empty
                text={t('callsLoadFailed')}
                action={
                  <AiAssistButton
                    ctx={{ channel: 'generic', errorCode: 'aiModels.calls_failed' }}
                  />
                }
              />
            ) : calls.length === 0 ? (
              <Empty text={t('noCalls')} />
            ) : (
              <DataTable<(typeof calls)[number]>
                columns={[
                  {
                    key: 'c1',
                    title: t('colTime'),
                    render: (call) => <>{formatDateTime(call.createdAt, locale)}</>,
                  },
                  {
                    key: 'c2',
                    title: t('colModel'),
                    render: (call) => (
                      <Tooltip content={call.model}>
                        <span className="block max-w-[16rem] truncate font-mono text-label">
                          {call.model}
                        </span>
                      </Tooltip>
                    ),
                  },
                  {
                    key: 'c3',
                    title: t('colStatus'),
                    render: (call) => (
                      <span
                        className={cn(
                          'inline-flex rounded-md border border-line-container px-1.5 py-0.5 text-size-caption',
                          call.status === 'success'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-destructive',
                        )}
                      >
                        {call.status}
                        {call.httpStatus ? ` ${call.httpStatus}` : ''}
                      </span>
                    ),
                  },
                  {
                    key: 'c4',
                    title: t('colLatency'),
                    align: 'right',
                    render: (call) => <>{formatLatency(call.latencyMs, locale) ?? '—'}</>,
                  },
                  {
                    key: 'c5',
                    title: 'Token',
                    align: 'right',
                    render: (call) => <>{formatNumber(call.totalTokens)}</>,
                  },
                  {
                    key: 'c6',
                    title: t('colError'),
                    render: (call) => (
                      <Tooltip content={call.errorMessage ?? undefined}>
                        <span className="block max-w-[12rem] truncate text-label text-muted-foreground">
                          {call.errorMessage ?? (call.retryable ? t('retryable') : '—')}
                        </span>
                      </Tooltip>
                    ),
                  },
                ]}
                data={calls}
                rowKey={(call) => String(call.id)}
              />
            )}
          </section>
        </div>
      </SheetContent>
    </Sheet>
  )
}

function Metric({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-md bg-muted/30 px-3 py-2">
      <div className="text-label text-muted-foreground">{label}</div>
      <div className={cn('mt-1 text-title font-semibold tabular-nums', tone)}>{value}</div>
    </div>
  )
}

function Empty({ text, action }: { text: string; action?: React.ReactNode }) {
  return (
    <div className="rounded-md px-3 py-6 text-center text-label text-muted-foreground">
      {text}
      {action ? <div className="mt-2 flex justify-center">{action}</div> : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠