// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Loader2, RefreshCw } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { CheckinCreditsDailyResponse } from '@ihui/types'
import type { CheckinAccount, CheckinCreditsHistoryItem, CheckinRecord } from '@ihui/api-client'
import { rnRadius } from '@ihui/design-tokens'
import {
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  NativeSelect,
} from '@ihui/ui-react'
import { EChart } from '@/components/charts/EChart'
import { TruncatedText } from '@/components/common/TruncatedText'

export interface CheckinBoardData {
  ranked: Array<{ name: string; credits: number }>
  trend: Array<{ day: string; cumulative: number }>
  todayGain: number
  hasData: boolean
}

interface CheckinTabsProps {
  accounts: CheckinAccount[]
  records: CheckinRecord[]
  credits: CheckinCreditsHistoryItem[]
  creditsTotal: number
  recordFilter: number | null
  creditFilter: number | null
  onRecordFilterChange: (value: number | null) => void
  onCreditFilterChange: (value: number | null) => void
  recordHasMore: boolean
  creditHasMore: boolean
  loadingMoreRecords: boolean
  loadingMoreCredits: boolean
  onLoadMoreRecords: () => void
  onLoadMoreCredits: () => void
  board: CheckinBoardData
  hasDailySeries: boolean
  creditsDaily: CheckinCreditsDailyResponse | null
  refreshingCredits: boolean
  allChecking: boolean
  onRefreshCreditsSnapshots: () => void
}

export function CheckinTabs({
  accounts,
  records,
  credits,
  creditsTotal,
  recordFilter,
  creditFilter,
  onRecordFilterChange,
  onCreditFilterChange,
  recordHasMore,
  creditHasMore,
  loadingMoreRecords,
  loadingMoreCredits,
  onLoadMoreRecords,
  onLoadMoreCredits,
  board,
  hasDailySeries,
  creditsDaily,
  refreshingCredits,
  allChecking,
  onRefreshCreditsSnapshots,
}: CheckinTabsProps) {
  const t = useTranslations('checkinAssistant')
  const formatTime = (iso: string | null) => (iso ? iso.replace('T', ' ').slice(0, 19) : t('none'))
  const truncate = (text: string, max: number) =>
    text.length > max ? `${text.slice(0, max)}…` : text
  const renderResult = (ok: boolean | null) =>
    ok === true ? t('resultOk') : ok === false ? t('resultFail') : t('resultUnknown')

  const renderAccountFilter = (
    testId: string,
    value: number | null,
    onChange: (value: number | null) => void,
  ) => (
    <NativeSelect
      data-testid={testId}
      aria-label={t('filterAll')}
      value={value ?? 'all'}
      onChange={(e) => onChange(e.target.value === 'all' ? null : Number(e.target.value))}
      className="h-8 rounded-md border border-stroke-default bg-background px-2 text-label"
    >
      <option value="all">{t('filterAll')}</option>
      {accounts.map((account) => (
        <option key={account.id} value={account.id}>
          {account.name}
        </option>
      ))}
    </NativeSelect>
  )

  return (
    <Tabs defaultValue="records" className="mt-6">
      <TabsList>
        <TabsTrigger value="records">{t('recordsTab')}</TabsTrigger>
        <TabsTrigger value="credits">{t('creditsTab')}</TabsTrigger>
        <TabsTrigger value="board">{t('boardTab')}</TabsTrigger>
      </TabsList>

      <TabsContent value="records" className="mt-3">
        <div className="mb-3">
          {renderAccountFilter('record-filter', recordFilter, onRecordFilterChange)}
        </div>
        {records.length === 0 ? (
          <div className="rounded-xl border border-stroke-default p-10 text-center text-body text-muted-foreground">
            {t('emptyRecords')}
          </div>
        ) : (
          <div className="rounded-xl border border-stroke-default">
            <Table className="table-fixed">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[140px]">{t('colTime')}</TableHead>
                  <TableHead className="w-[76px]">{t('colResult')}</TableHead>
                  <TableHead className="checkin-col-action w-[104px]">{t('colAction')}</TableHead>
                  <TableHead className="checkin-col-message">{t('colMessage')}</TableHead>
                  <TableHead className="w-[96px]">{t('colCreditsDelta')}</TableHead>
                  <TableHead className="checkin-col-error-class w-[148px]">
                    {t('colErrorClass')}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {records.map((record) => (
                  <TableRow key={record.id}>
                    <TableCell className="text-label">{formatTime(record.created_at)}</TableCell>
                    <TableCell>
                      <span
                        className={
                          record.ok === true
                            ? 'text-green-600'
                            : record.ok === false
                              ? 'text-destructive'
                              : 'text-muted-foreground'
                        }
                      >
                        {renderResult(record.ok)}
                      </span>
                    </TableCell>
                    <TableCell className="checkin-col-action text-label">
                      {record.action ?? '-'}
                    </TableCell>
                    <TableCell className="checkin-col-message text-label">
                      {record.message ? (
                        <TruncatedText
                          value={truncate(record.message, 60)}
                          className="max-w-full"
                        />
                      ) : (
                        '-'
                      )}
                    </TableCell>
                    <TableCell className="text-label">
                      {record.credits_delta === null ? '-' : record.credits_delta}
                    </TableCell>
                    <TableCell className="checkin-col-error-class text-label">
                      {record.classified_error ?? '-'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        {recordHasMore && (
          <div className="mt-3 text-center">
            <Button
              variant="outline"
              size="sm"
              disabled={loadingMoreRecords}
              onClick={onLoadMoreRecords}
            >
              {loadingMoreRecords && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
              {t('loadMore')}
            </Button>
          </div>
        )}
      </TabsContent>

      <TabsContent value="credits" className="mt-3">
        <div className="mb-3">
          {renderAccountFilter('credit-filter', creditFilter, onCreditFilterChange)}
        </div>
        <p className="mb-3 text-body text-muted-foreground">
          {t('totalCreditsDelta', { delta: creditsTotal })}
        </p>
        {credits.length === 0 ? (
          <div className="rounded-xl border border-stroke-default p-10 text-center text-body text-muted-foreground">
            {t('emptyCredits')}
          </div>
        ) : (
          <div className="rounded-xl border border-stroke-default">
            <Table className="table-fixed">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[180px]">{t('colTime')}</TableHead>
                  <TableHead>{t('colAction')}</TableHead>
                  <TableHead className="w-[120px]">{t('colCreditsDelta')}</TableHead>
                  <TableHead className="checkin-col-current-credits w-[120px]">
                    {t('colCurrentCredits')}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {credits.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="text-label">{formatTime(item.created_at)}</TableCell>
                    <TableCell className="text-label">{item.action}</TableCell>
                    <TableCell className="text-label">
                      <span
                        className={item.credits_delta >= 0 ? 'text-green-600' : 'text-destructive'}
                      >
                        {item.credits_delta >= 0 ? `+${item.credits_delta}` : item.credits_delta}
                      </span>
                    </TableCell>
                    <TableCell className="checkin-col-current-credits text-label">
                      {item.credits ?? '-'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        {creditHasMore && (
          <div className="mt-3 text-center">
            <Button
              variant="outline"
              size="sm"
              disabled={loadingMoreCredits}
              onClick={onLoadMoreCredits}
            >
              {loadingMoreCredits && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
              {t('loadMore')}
            </Button>
          </div>
        )}
      </TabsContent>

      <TabsContent value="board" className="mt-3">
        {!board.hasData ? (
          <div className="rounded-xl border border-stroke-default p-10 text-center text-body text-muted-foreground">
            {t('boardEmpty')}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-stroke-default p-3">
                <p className="mb-2 text-body font-medium">{t('boardRankingTitle')}</p>
                <EChart
                  height={260}
                  option={{
                    tooltip: { trigger: 'axis' },
                    grid: { left: 8, right: 24, top: 8, bottom: 8, containLabel: true },
                    xAxis: { type: 'value' },
                    yAxis: {
                      type: 'category',
                      data: board.ranked.map((r) => r.name),
                      inverse: true,
                    },
                    series: [
                      {
                        type: 'bar',
                        data: board.ranked.map((r) => r.credits),
                        itemStyle: { borderRadius: rnRadius.md },
                      },
                    ],
                  }}
                />
              </div>
              <div className="rounded-xl border border-stroke-default p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-body font-medium">
                    {hasDailySeries
                      ? t('boardTrendTitle')
                      : t('boardTodayGain', { delta: board.todayGain })}
                  </p>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={refreshingCredits || allChecking}
                    onClick={onRefreshCreditsSnapshots}
                    aria-label={t('refreshCredits')}
                  >
                    {refreshingCredits ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <RefreshCw className="h-4 w-4" />
                    )}
                    {t('refreshCredits')}
                  </Button>
                </div>
                <EChart
                  height={260}
                  option={
                    hasDailySeries
                      ? {
                          tooltip: { trigger: 'axis' },
                          legend: { top: 0 },
                          grid: { left: 8, right: 16, top: 28, bottom: 8, containLabel: true },
                          xAxis: { type: 'category', data: creditsDaily!.days },
                          yAxis: { type: 'value' },
                          series: [
                            {
                              name: t('boardLineTotal'),
                              type: 'line',
                              data: creditsDaily!.series.total,
                              smooth: true,
                              connectNulls: false,
                            },
                            {
                              name: t('boardLineGained'),
                              type: 'line',
                              data: creditsDaily!.series.gained,
                              smooth: true,
                              areaStyle: { opacity: 0.15 },
                            },
                            {
                              name: t('boardLineConsumed'),
                              type: 'line',
                              data: creditsDaily!.series.consumed,
                              smooth: true,
                              connectNulls: false,
                            },
                          ],
                        }
                      : {
                          tooltip: { trigger: 'axis' },
                          grid: { left: 8, right: 16, top: 8, bottom: 8, containLabel: true },
                          xAxis: { type: 'category', data: board.trend.map((p) => p.day) },
                          yAxis: { type: 'value' },
                          series: [
                            {
                              type: 'line',
                              data: board.trend.map((p) => p.cumulative),
                              smooth: true,
                              areaStyle: { opacity: 0.15 },
                            },
                          ],
                        }
                  }
                />
              </div>
            </div>
          </div>
        )}
      </TabsContent>
    </Tabs>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
