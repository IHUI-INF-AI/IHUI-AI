// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { ScrollText, BarChart3, Activity, Timer } from 'lucide-react'
import {
  Loading,
  Button,
  Label,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  SelectableChip,
} from '@ihui/ui-react'
import { cn } from '@/lib/utils'

import { LogFilter } from './LogFilter'
import { LogTable } from './LogTable'
import { LogDetailDialog } from './LogDetailDialog'
import {
  PAGE_SIZE,
  STATS_DAYS_OPTS,
  CLEANUP_DAYS_OPTS,
  statusClass,
  Badge,
  MetricCard,
} from './helpers'
import { apiOrThrow } from '@/lib/api'
import type { ApiLog, LogsData, LogStats } from './types'
import { formatNumber } from '@/lib/date-utils'
import { LogPager, AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { createDateFormatter } from '@/lib/date-format'

export default function AdminLogsPage() {
  const t = useTranslations('admin.logs')
  const tc = useTranslations('common')
  const locale = useLocale()
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [method, setMethod] = React.useState('all')
  const [statusCode, setStatusCode] = React.useState('')
  const [path, setPath] = React.useState('')
  const [selected, setSelected] = React.useState<ApiLog | null>(null)
  const [statsDays, setStatsDays] = React.useState(7)
  const [cleanupOpen, setCleanupOpen] = React.useState(false)
  const [cleanupDays, setCleanupDays] = React.useState(30)
  const [cleanupErr, setCleanupErr] = React.useState<string | null>(null)
  const [cleanupResult, setCleanupResult] = React.useState<{
    deleted: number
    days: number
  } | null>(null)

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'logs', page, method, statusCode, path],
    queryFn: async () => {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
      if (method !== 'all') qs.set('method', method)
      if (statusCode.trim()) qs.set('statusCode', statusCode.trim())
      if (path.trim()) qs.set('path', path.trim())
      return apiOrThrow<LogsData>(`/api/admin/logs?${qs.toString()}`)
    },
  })

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['admin', 'logs', 'stats', statsDays],
    queryFn: () => apiOrThrow<LogStats>(`/api/admin/logs/stats?days=${statsDays}`),
  })

  const cleanupMut = useMutation({
    mutationFn: () =>
      apiOrThrow<{ deletedCount: number; days: number }>(`/api/admin/logs/cleanup`, {
        method: 'POST',
        body: JSON.stringify({ days: cleanupDays }),
      }),
    onSuccess: (res) => {
      setCleanupResult({ deleted: res.deletedCount, days: res.days })
      qc.invalidateQueries({ queryKey: ['admin', 'logs'] })
    },
    onError: (e: Error) => setCleanupErr(toUserFriendlyMessage(e)),
  })

  function openCleanup() {
    setCleanupErr(null)
    setCleanupResult(null)
    setCleanupOpen(true)
  }
  function closeCleanup() {
    if (cleanupMut.isPending) return
    setCleanupOpen(false)
    setCleanupErr(null)
    setCleanupResult(null)
  }
  function doCleanup() {
    setCleanupErr(null)
    cleanupMut.mutate()
  }

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const logs = data?.list ?? []
  const dateFmt = createDateFormatter(locale, 'yearMonthDayTimeSeconds24')
  const resetPage = () => setPage(1)

  const statsTotal = stats?.total ?? 0
  const statsAvg = stats?.avgDuration ?? 0
  const byStatus = stats?.byStatus ?? []
  const errorCount = byStatus
    .filter((s) => s.statusCode >= 400)
    .reduce((sum, s) => sum + s.count, 0)
  const errorRate = statsTotal > 0 ? ((errorCount / statsTotal) * 100).toFixed(1) : '0.0'
  const maxCount = Math.max(1, ...byStatus.map((s) => s.count))

  return (
    <AdminPageContainer>
      <div className="flex items-start justify-between">
        <AdminPageHeading icon={ScrollText} title={t('title')} subtitle={t('subtitle')} />
        <RowDeleteButton
          size="sm"
          variant="outline"
          onClick={openCleanup}
          tone="default"
          iconClassName="h-4 w-4"
        >
          {t('cleanup')}
        </RowDeleteButton>
      </div>

      <div className="space-y-3 rounded-lg p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-body font-medium">
            <BarChart3 className="h-4 w-4 text-primary" />
            {t('statsTitle')}
          </div>
          <div className="flex items-center gap-1 rounded-md bg-muted-soft p-0.5">
            {STATS_DAYS_OPTS.map((d) => (
              <Button type="button" variant="ghost" size="auto" padX="2.5" padY="1"
                key={d}
                onClick={() => setStatsDays(d)}
                className={'hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal ' + (cn( 'rounded-md text-label font-medium transition-colors', statsDays === d ? 'bg-background text-foreground shadow-elevation-sm' : 'text-muted-foreground hover:text-foreground', ))}
              >
                {t('days', { count: d })}
              </Button>
            ))}
          </div>
        </div>

        {statsLoading ? (
          <div className="flex items-center py-6 text-body text-muted-foreground">
            <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
            {t('loading')}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 min-[768px]:grid-cols-4">
              <MetricCard
                icon={Activity}
                label={t('metricTotal')}
                value={formatNumber(statsTotal)}
              />
              <MetricCard
                icon={Timer}
                label={t('metricAvgDuration')}
                value={`${statsAvg} ${t('ms')}`}
              />
              <MetricCard
                icon={BarChart3}
                label={t('metricErrorCount')}
                value={formatNumber(errorCount)}
              />
              <MetricCard icon={Activity} label={t('metricErrorRate')} value={`${errorRate}%`} />
            </div>

            {byStatus.length > 0 && (
              <div className="space-y-2">
                <div className="text-label uppercase text-muted-foreground">{t('byStatus')}</div>
                <div className="space-y-1.5">
                  {byStatus
                    .slice()
                    .sort((a, b) => a.statusCode - b.statusCode)
                    .map((s) => (
                      <div key={s.statusCode} className="flex items-center gap-2 text-label">
                        <Badge cls={statusClass(s.statusCode)}>{s.statusCode}</Badge>
                        <div className="relative h-5 flex-1 overflow-hidden rounded bg-muted-soft">
                          <div
                            className={cn(
                              'h-full rounded transition-all',
                              statusClass(s.statusCode).split(' ')[0],
                            )}
                            style={{ width: `${(s.count / maxCount) * 100}%` }}
                          />
                        </div>
                        <span className="w-12 shrink-0 text-right font-mono text-muted-foreground">
                          {s.count}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <LogFilter
        method={method}
        onMethodChange={(v) => {
          setMethod(v)
          resetPage()
        }}
        statusCode={statusCode}
        onStatusCodeChange={(v) => {
          setStatusCode(v)
          resetPage()
        }}
        path={path}
        onPathChange={(v) => {
          setPath(v)
          resetPage()
        }}
      />

      <LogTable
        list={logs}
        isLoading={isLoading}
        error={error as Error | null}
        dateFmt={dateFmt}
        onSelect={setSelected}
      />

      <LogPager
        summary={t('total', { total })}
        page={page}
        totalPages={totalPages}
        pageLabel={t('page', { page, total: totalPages })}
        prevLabel={t('prev')}
        nextLabel={t('next')}
        onPrev={() => setPage((p) => Math.max(1, p - 1))}
        onNext={() => setPage((p) => p + 1)}
      />

      <LogDetailDialog selected={selected} dateFmt={dateFmt} onClose={() => setSelected(null)} />

      <Dialog
        open={cleanupOpen}
        onOpenChange={(o) => (!o && !cleanupMut.isPending ? closeCleanup() : null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('cleanupTitle')}</DialogTitle>
            <DialogDescription>{t('cleanupDesc')}</DialogDescription>
          </DialogHeader>
          {cleanupErr && <div className="form-error">{cleanupErr}</div>}
          {cleanupResult ? (
            <div className="rounded-md bg-success-tint px-3 py-2.5 text-body text-emerald-600 dark:text-emerald-500">
              {t('cleanupSuccess', { count: cleanupResult.deleted, days: cleanupResult.days })}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-2">
                <Label>{t('cleanupDays')}</Label>
                <div className="flex flex-wrap gap-2">
                  {CLEANUP_DAYS_OPTS.map((d) => (
                    <SelectableChip
                      key={d}
                      className="font-medium"
                      selected={cleanupDays === d}
                      onClick={() => setCleanupDays(d)}
                    >
                      {t('days', { count: d })}
                    </SelectableChip>
                  ))}
                </div>
              </div>
              <div className="rounded-md bg-warning-tint px-3 py-2 text-label text-amber-600 dark:text-amber-500">
                {t('cleanupWarn')}
              </div>
            </div>
          )}
          <DialogFooter>
            {cleanupResult ? (
              <Button type="button" onClick={closeCleanup}>
                {tc('close')}
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  variant="tertiary"
                  onClick={closeCleanup}
                  disabled={cleanupMut.isPending}
                >
                  {tc('cancel')}
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={cleanupMut.isPending}
                  onClick={doCleanup}
                >
                  {cleanupMut.isPending && <Loading iconOnly size="md" className="h-4 w-4" />}
                  {t('cleanupConfirm')}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
