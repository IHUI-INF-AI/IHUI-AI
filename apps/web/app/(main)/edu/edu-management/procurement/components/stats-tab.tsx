// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Search, RotateCcw, FileDown, Receipt, BarChart3, Truck, CheckCircle2 } from 'lucide-react'

import { apiOrThrow, fetchRaw } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { toast } from '@/components/common'
import {
  Loading,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Label,
} from '@ihui/ui-react'
import { StatCard } from '@/components/data'
import type { StatsResp } from '../types'
import { buildQuery, fmtAmount, todayStr } from '../helpers'

/* ═══════════════════════ Tab 4 · 统计分析 ═══════════════════════ */

interface StatsFilters {
  scope: string
  startDate: string
  endDate: string
}

const emptyStatsFilters: StatsFilters = { scope: 'confirmed', startDate: '', endDate: '' }

/** 榜单行:label + 金额 + 次数 + 占比条。 */
function RankList({
  rows,
  amountKey,
  countKey,
  countLabel,
}: {
  rows: Array<Record<string, unknown>>
  amountKey: string
  countKey: string
  countLabel: string
}) {
  const t = useTranslations('eduProcurement')
  if (rows.length === 0) {
    return (
      <p className="px-1 py-6 text-center text-body text-muted-foreground">{t('common.noData')}</p>
    )
  }
  const max = Math.max(...rows.map((r) => Number(r[amountKey] ?? 0)), 1)
  return (
    <div className="space-y-2.5">
      {rows.map((r, i) => {
        const amount = Number(r[amountKey] ?? 0)
        const count = Number(r[countKey] ?? 0)
        const pct = Math.round((amount / max) * 100)
        return (
          <div key={i} className="space-y-1">
            <div className="flex items-baseline justify-between gap-2 text-body">
              <span className="truncate">
                {String(r.category ?? r.supplierName ?? r.month ?? '—')}
              </span>
              <span className="shrink-0 tabular-nums font-medium">
                {fmtAmount(amount)}
                <span className="ml-2 text-label font-normal text-muted-foreground">
                  {countLabel} {count}
                </span>
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-xs bg-muted">
              <div
                className="h-full rounded-md bg-primary/70"
                style={{ width: `${Math.max(pct, 2)}%` }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function StatsTab() {
  const [filters, setFilters] = React.useState<StatsFilters>(emptyStatsFilters)
  const [applied, setApplied] = React.useState<StatsFilters>(emptyStatsFilters)
  const t = useTranslations('eduProcurement')
  const [exporting, setExporting] = React.useState(false)
  // 登录态门:未就绪/未登录不发注定 401 的查询(edu-canteen 全端点需权限)
  const { allow } = useAuthGate()

  const statsQuery = useQuery({
    queryKey: ['edu-canteen-stats', applied],
    enabled: allow,
    queryFn: () =>
      apiOrThrow<StatsResp>(
        `/api/edu-canteen/statistics${buildQuery({
          scope: applied.scope,
          startDate: applied.startDate || undefined,
          endDate: applied.endDate || undefined,
        })}`,
      ),
  })

  const s = statsQuery.data

  const apply = () => setApplied(filters)

  const reset = () => {
    setFilters(emptyStatsFilters)
    setApplied(emptyStatsFilters)
  }

  // 导出台账(xlsx 真 Excel / CSV),按明细行展开
  const exportData = async (format: 'xlsx' | 'csv') => {
    setExporting(true)
    try {
      const qs = buildQuery({
        scope: applied.scope,
        startDate: applied.startDate || undefined,
        endDate: applied.endDate || undefined,
        format,
      })
      const blob = await fetchRaw(`/api/edu-canteen/export${qs}`)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `canteen-procurement-${todayStr()}.${format}`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      toast.success(format === 'xlsx' ? t('stats.exportXlsx') : t('stats.exportCsv'))
    } catch {
      toast.error(t('stats.exportFailed'))
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* 口径与日期 */}
      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 py-4">
          <div className="grid w-48 gap-1.5">
            <Label>{t('stats.scope')}</Label>
            <Select
              value={filters.scope}
              onValueChange={(v) => setFilters({ ...filters, scope: v })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="confirmed">{t('stats.scopeConfirmed')}</SelectItem>
                <SelectItem value="all">{t('stats.scopeAll')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label>{t('common.startDate')}</Label>
            <Input
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
            />
          </div>
          <div className="grid gap-1.5">
            <Label>{t('common.endDate')}</Label>
            <Input
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
            />
          </div>
          <Button onClick={apply}>
            <Search className="h-4 w-4" />
            {t('stats.apply')}
          </Button>
          <Button variant="outline" onClick={reset}>
            <RotateCcw className="h-4 w-4" />
            {t('common.reset')}
          </Button>
          <Button
            variant="outline"
            className="ml-auto"
            disabled={exporting}
            onClick={() => exportData('xlsx')}
          >
            {exporting ? (
              <Loading iconOnly size="md" className="h-4 w-4" />
            ) : (
              <FileDown className="h-4 w-4" />
            )}
            {t('stats.exportExcel')}
          </Button>
          <Button variant="outline" disabled={exporting} onClick={() => exportData('csv')}>
            {exporting ? (
              <Loading iconOnly size="md" className="h-4 w-4" />
            ) : (
              <FileDown className="h-4 w-4" />
            )}
            {t('stats.exportCsvBtn')}
          </Button>
        </CardContent>
      </Card>

      {/* 汇总卡片 */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title={t('stats.totalAmount')}
          value={s ? fmtAmount(s.summary.totalAmount) : '—'}
          icon={Receipt}
          loading={statsQuery.isLoading}
        />
        <StatCard
          title={t('stats.docCount')}
          value={s ? String(s.summary.procurementCount) : '—'}
          icon={BarChart3}
          loading={statsQuery.isLoading}
        />
        <StatCard
          title={t('stats.itemCount')}
          value={s ? String(s.summary.itemCount) : '—'}
          icon={Truck}
          loading={statsQuery.isLoading}
        />
        <StatCard
          title={t('stats.avgAmount')}
          value={s ? fmtAmount(s.summary.avgAmount) : '—'}
          icon={CheckCircle2}
          loading={statsQuery.isLoading}
        />
      </div>

      {/* 榜单 */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('stats.categoryRank')}</CardTitle>
          </CardHeader>
          <CardContent>
            <RankList
              rows={(s?.byCategory ?? []) as unknown as Array<Record<string, unknown>>}
              amountKey="amount"
              countKey="itemCount"
              countLabel={t('stats.countItem')}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('stats.supplierRank')}</CardTitle>
          </CardHeader>
          <CardContent>
            <RankList
              rows={(s?.bySupplier ?? []) as unknown as Array<Record<string, unknown>>}
              amountKey="amount"
              countKey="procurementCount"
              countLabel={t('stats.countDoc')}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('stats.monthlyTrend')}</CardTitle>
          </CardHeader>
          <CardContent>
            <RankList
              rows={(s?.byMonth ?? []) as unknown as Array<Record<string, unknown>>}
              amountKey="amount"
              countKey="procurementCount"
              countLabel={t('stats.countDoc')}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
