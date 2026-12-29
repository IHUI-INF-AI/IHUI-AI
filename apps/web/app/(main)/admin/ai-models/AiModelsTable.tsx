// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Eye } from '@/components/icons/lucide-safe'
import { useLocale, useTranslations } from 'next-intl'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { Pencil, Zap } from 'lucide-react'
import { Button, Switch, TapTarget } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { formatNumber, formatDate } from '@/lib/date-utils'
import { formatCompact } from '@/lib/number-format'
import { GradeBadge, GradeRubric, GradeTooltip } from './AiModelGradeBadge'
import { formatClock, formatLatency, formatRate } from './telemetry-format'
import type { AiModelGovernance, ConfigTelemetry, ModelRow, TelemetryWindow } from './types'
import { DataTable, type Column } from '@/components/data/DataTable'

interface Props {
  list: ModelRow[]
  isLoading: boolean
  telemetry?: Record<string, ConfigTelemetry>
  telemetryReady?: boolean
  realtimeMinutes?: number
  window: TelemetryWindow
  governance?: AiModelGovernance
  togglePending: boolean
  testPending: boolean
  onToggle: (item: ModelRow) => void
  onTest: (id: number) => void
  onEdit: (item: ModelRow) => void
  onDelete: (item: ModelRow) => void
  onInspect: (id: number) => void
}

function endpointHost(baseUrl: string) {
  try {
    return new URL(baseUrl).host
  } catch {
    return baseUrl
  }
}

function RuntimeCell({
  metric,
  realtimeMinutes,
  window,
  ready,
}: {
  metric: ConfigTelemetry | undefined
  realtimeMinutes: number
  window: TelemetryWindow
  ready: boolean
}) {
  const locale = useLocale()
  const t = useTranslations('adminAiModels')

  if (!metric || metric.calls === 0) {
    return (
      <span className="text-label text-muted-foreground">
        {ready ? t('telemetry.cellNoCalls', { window }) : t('telemetry.cellUnavailable')}
      </span>
    )
  }

  const seconds = Math.max(realtimeMinutes * 60, 1)
  const qps = formatRate(metric.calls5m / seconds, locale)
  const tps = formatRate(metric.tokens5m / seconds, locale)
  const p95 = formatLatency(metric.p95LatencyMs, locale)
  const last = metric.lastCallAt ? formatClock(metric.lastCallAt, locale) : '—'

  return (
    <Tooltip
      content={t('telemetry.cellTip', {
        window,
        calls: formatNumber(metric.calls),
        tokens: formatCompact(metric.tokens, locale),
        errors: formatNumber(metric.errors),
        p95: p95 ?? t('telemetry.noLatency'),
        last,
      })}
    >
      <div className="space-y-0.5 text-label tabular-nums">
        <div className="whitespace-nowrap">
          <span className="font-medium">
            {t('telemetry.cellCalls', {
              count: formatCompact(metric.calls, locale),
              tokens: formatCompact(metric.tokens, locale),
            })}
          </span>
        </div>
        <div className="flex items-center gap-1 whitespace-nowrap text-size-caption text-muted-foreground">
          <span>{t('telemetry.cellRates', { qps, tps })}</span>
          {metric.errors > 0 && (
            <span className="text-danger-text">
              · {t('telemetry.cellErrors', { count: formatNumber(metric.errors) })}
            </span>
          )}
        </div>
      </div>
    </Tooltip>
  )
}

function GradeCell({ metric, ready }: { metric: ConfigTelemetry | undefined; ready: boolean }) {
  if (!ready) return <span className="text-label text-muted-foreground">—</span>
  const grade = metric?.grade ?? { tier: 'insufficient' as const, score: null, sample: 0 }
  return (
    <Tooltip
      content={
        <GradeTooltip
          grade={grade}
          calls={metric?.calls ?? 0}
          errors={metric?.errors ?? 0}
          p95LatencyMs={metric?.p95LatencyMs ?? null}
        />
      }
    >
      <TapTarget
        type="button"
        className="inline-flex cursor-default rounded-none border-0 border-transparent bg-transparent p-0 text-left focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-line-focus"
      >
        <GradeBadge grade={grade} />
      </TapTarget>
    </Tooltip>
  )
}

export function AiModelsTable({
  list,
  isLoading,
  telemetry,
  telemetryReady = false,
  realtimeMinutes = 5,
  window,
  governance,
  togglePending,
  testPending,
  onToggle,
  onTest,
  onEdit,
  onDelete,
  onInspect,
}: Props) {
  const t = useTranslations('adminAiModels')
  // 同名不同端点(典型:Qoder 的 gateway 反代行与 openapi 上游登记行)只靠 Base URL 区分,
  // 在名称下补一行 host,避免用户看成两条重复配置。
  const nameCounts = new Map<string, number>()
  for (const item of list) nameCounts.set(item.name, (nameCounts.get(item.name) ?? 0) + 1)

  const columns: Column<ModelRow>[] = [
    {
      key: 'name',
      title: t('table.name'),
      render: (item) => (
        <>
          <Tooltip content={t('table.openTelemetryTip')}>
            <Button
              variant="bare"
              size="auto"
              type="button"
              className="text-left font-medium text-foreground underline-offset-2 hover:underline"
              onClick={() => onInspect(item.id)}
            >
              {item.name}
            </Button>
          </Tooltip>
          {(nameCounts.get(item.name) ?? 0) > 1 && (
            <div className="mt-0.5 font-mono text-size-caption text-muted-foreground">
              {endpointHost(item.baseUrl)}
            </div>
          )}
          {governance &&
            (() => {
              const meta = governance.byConfig[String(item.id)]
              if (!meta) return null
              const badges: Array<{ text: string; tone: string }> = []
              if (meta.duplicateName)
                badges.push({
                  text: t('table.dupName'),
                  tone: 'text-amber-700 dark:text-amber-400',
                })
              if (meta.aliasConflictModels.length > 0)
                badges.push({
                  text: t('table.aliasConflict', { count: meta.aliasConflictModels.length }),
                  tone: 'text-destructive',
                })
              if (meta.publicModelCount > 0 && !item.enabled)
                badges.push({
                  text: t('table.publicDisabled'),
                  tone: 'text-destructive',
                })
              if (
                meta.publicModelCount > 0 &&
                meta.accountPool &&
                meta.accountPool.opsHealthy === 0
              )
                badges.push({
                  text: t('table.noOpsAccount'),
                  tone: 'text-destructive',
                })
              if (badges.length === 0) return null
              return (
                <div className="mt-1 flex flex-wrap gap-1">
                  {badges.map((badge) => (
                    <span
                      key={badge.text}
                      className={`rounded-md border border-line-container px-1 py-0 text-size-badge ${badge.tone}`}
                    >
                      {badge.text}
                    </span>
                  ))}
                </div>
              )
            })()}
        </>
      ),
    },
    {
      key: 'grade',
      title: (
        <Tooltip content={<GradeRubric />}>
          <span className="underline decoration-dotted underline-offset-2">
            {t('telemetry.grade.column')}
          </span>
        </Tooltip>
      ),
      width: '86px',
      render: (item) => <GradeCell metric={telemetry?.[String(item.id)]} ready={telemetryReady} />,
    },
    {
      key: 'provider',
      title: 'Provider',
      render: (item) => (
        <>
          <div className="flex items-center gap-1.5 font-mono text-label">
            <span>{item.providerCode}</span>
            {item.isRelayProvider && (
              <Tooltip content={t('providerRelayHint')}>
                <span className="cursor-help whitespace-nowrap rounded-md bg-violet-50 px-1 py-0.5 font-sans text-size-badge font-medium leading-4 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300">
                  {t('providerRelay')}
                </span>
              </Tooltip>
            )}
          </div>
          {governance?.byConfig[String(item.id)] && (
            <div className="mt-0.5 font-sans text-size-badge text-muted-foreground">
              {t('table.providerModels', {
                models: governance.byConfig[String(item.id)]!.modelCount,
                publicModels: governance.byConfig[String(item.id)]!.publicModelCount,
              })}
            </div>
          )}
        </>
      ),
    },
    {
      key: 'baseUrl',
      title: 'Base URL',
      render: (item) => (
        <span className="block max-w-[200px] truncate font-mono text-label text-muted-foreground">
          {item.baseUrl}
        </span>
      ),
    },
    {
      key: 'apiFormat',
      title: t('table.format'),
      render: (item) => <span className="text-label">{item.apiFormat}</span>,
    },
    {
      key: 'hasApiKey',
      title: 'Key',
      render: (item) => (
        <span
          className={`inline-flex items-center whitespace-nowrap rounded px-1.5 py-0.5 text-label ${
            item.hasApiKey
              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400'
              : 'bg-muted text-muted-foreground'
          }`}
        >
          {item.hasApiKey ? t('table.configured') : t('table.notConfigured')}
        </span>
      ),
    },
    {
      key: 'enabled',
      title: t('table.enabled'),
      render: (item) => (
        <Switch
          checked={item.enabled}
          onCheckedChange={() => onToggle(item)}
          disabled={togglePending}
        />
      ),
    },
    {
      key: 'runtime',
      title: (
        <Tooltip content={t('telemetry.columnHint')}>
          <span className="underline decoration-dotted underline-offset-2">
            {t('telemetry.column', { window })}
          </span>
        </Tooltip>
      ),
      width: '150px',
      render: (item) => (
        <RuntimeCell
          metric={telemetry?.[String(item.id)]}
          realtimeMinutes={realtimeMinutes}
          window={window}
          ready={telemetryReady}
        />
      ),
    },
    {
      key: 'lastTest',
      title: t('table.test'),
      render: (item) =>
        item.lastTestStatus ? (
          <Tooltip
            content={[
              item.lastTestError ||
                (item.lastTestStatus === 'success'
                  ? t('table.connected')
                  : t('table.connectFailed')),
              item.lastTestedAt
                ? t('table.lastTestedAt', { time: formatDate(new Date(item.lastTestedAt)) })
                : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          >
            <span
              className={`cursor-help text-label ${
                item.lastTestStatus === 'success'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {item.lastTestStatus === 'success'
                ? t('table.successMs', { ms: item.lastTestResponseMs ?? 0 })
                : t('table.failed')}
            </span>
          </Tooltip>
        ) : (
          <span className="text-label text-muted-foreground">{t('table.untested')}</span>
        ),
    },
    {
      key: 'actions',
      title: t('table.actions'),
      render: (item) => (
        <div className="flex items-center gap-1">
          <Tooltip content={t('table.telemetry')}>
            <span className="inline-flex">
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => onInspect(item.id)}
                aria-label={t('table.telemetry')}
              >
                <Eye className="h-4 w-4" />
              </Button>
            </span>
          </Tooltip>
          <Tooltip content={t('table.testConnectivity')}>
            <span className="inline-flex">
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => onTest(item.id)}
                disabled={testPending}
              >
                <Zap className="h-3.5 w-3.5" />
              </Button>
            </span>
          </Tooltip>
          <Tooltip content={t('table.edit')}>
            <Button variant="ghost" size="icon-sm" onClick={() => onEdit(item)}>
              <Pencil className="h-3.5 w-3.5" />
            </Button>
          </Tooltip>
          <Tooltip content={t('table.delete')}>
            <RowDeleteButton
              variant="ghost"
              size="sm"
              onClick={() => onDelete(item)}
              tone="default"
              iconClassName="h-3.5 w-3.5"
            />
          </Tooltip>
        </div>
      ),
    },
  ]

  return (
    <DataTable<ModelRow>
      columns={columns}
      data={list}
      rowKey={(item) => String(item.id)}
      loading={isLoading}
      emptyState={t('table.noData')}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
