// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 经营账本面板（2026-12-17 立，一人公司路线）。
 *
 * 体检回答「谁不行了」，这本账回答「谁在产出、花了多少、钱花得值不值」：
 * 顶上一排是 7 天总账（派活 / 成功率 / 消耗积分 / Token 用量），中间按活种看分布，
 * 下面逐个员工列产出与成本。数据源 `use-master-ledger`（summary + unified + schedule 三路真实接口）。
 *
 * 三条硬规矩与体检同源：
 * 1. 统计口径全在后端（summarizeRuns / group by），前端只展示，不二次计算；
 * 2. 读不到就写读不到，绝不把「读不到」画成 0 消耗；
 * 3. 没派过活的员工不写「成功率 0%」，写「还没派过活」—— 0 不是结论。
 */

import * as React from 'react'
import {
  BookOpen,
  ChevronRight,
  CircleCheck,
  Coins,
  Gauge,
  RefreshCw,
  Sparkles,
  Timer,
  UserPlus,
  X,
} from 'lucide-react'

import { useTranslations } from 'next-intl'

import { toast } from '@/components/common/Toaster'
import { useMasterLedger } from '@/hooks/use-master-ledger'
import {
  buildWakeIdlePrompt,
  costText,
  employeeText,
  EMPLOYEE_LIMIT,
  idleLedgerEmployees,
  LEDGER_PROMPT,
  percentText,
  tokenText,
} from '@ihui/shared/master'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterFollowupStore } from '@/stores/master-followup'
import { cn } from '@/lib/utils'
import { Button, TapTarget } from '@ihui/ui-react'
import { modeLabel } from './my-tasks-labels'
import { EXPAND_PROMPT } from './master-expand-kits'
import { formatMonthDayTime } from '@/lib/format'

const timeText = formatMonthDayTime

export function MasterLedgerBoard({
  onClose,
  onOpenExpand,
  onOpenMonetize,
  className,
}: {
  onClose: () => void
  /** 打开扩编面板（现成班组套件一键补岗）；不传就不出这颗按钮。 */
  onOpenExpand?: () => void
  /** 打开变现路径面板（盘点产出 → 出变现方案 → 去落地）；不传就不出这颗按钮。 */
  onOpenMonetize?: () => void
  className?: string
}) {
  const t = useTranslations('masterLedger')
  const ledger = useMasterLedger()
  const loading = !ledger.settled
  const summary = ledger.summary

  const activeRows = ledger.employees.filter((emp) => emp.runs7d > 0)
  const activeEmployees = activeRows.slice(0, EMPLOYEE_LIMIT)
  const idleEmployees = idleLedgerEmployees(ledger.employees)
  const idleCount = idleEmployees.length
  const wakePrompt = buildWakeIdlePrompt(ledger.employees)
  const hiddenActive = activeRows.length - activeEmployees.length

  const askMaster = React.useCallback(
    (text: string) => {
      useAiPanelStore.getState().openMaster()
      useMasterFollowupStore.getState().enqueue(text)
      toast.success(t('handedToMaster'), { description: t('handedDesc') })
      onClose()
    },
    [onClose, t],
  )

  const showNumbers = ledger.settled && !ledger.unavailable && summary !== null
  const tiles = [
    {
      key: 'runs',
      label: t('tileRuns'),
      icon: Timer,
      tone: 'text-master-ink',
      bg: 'bg-master-soft',
      value: showNumbers ? summary.total.toLocaleString('zh-CN') : '—',
    },
    {
      key: 'success',
      label: t('tileSuccess'),
      icon: CircleCheck,
      tone: 'text-master-green',
      bg: 'bg-master-green-soft',
      value: showNumbers ? percentText(summary.successRate) : '—',
    },
    {
      key: 'cost',
      label: t('tileCost'),
      icon: Coins,
      tone: 'text-master-gold',
      bg: 'bg-master-gold-soft',
      value: showNumbers ? costText(summary.totalCostPoints) : '—',
    },
    {
      key: 'tokens',
      label: t('tileTokens'),
      icon: Gauge,
      tone: 'text-master-ink-subtle',
      bg: 'bg-master-soft',
      value: showNumbers ? tokenText(summary.totalTokens) : '—',
    },
  ]

  return (
    <div className={cn('flex h-full min-h-0 flex-col bg-master-surface', className)}>
      <div className="flex h-10 shrink-0 items-center justify-between px-3">
        <span className="inline-flex items-center gap-1.5 text-body font-medium">
          <BookOpen className="h-4 w-4 text-master-ink-muted" aria-hidden />
          {t('title')}
          {showNumbers ? (
            <span className="text-caption font-normal text-master-ink-subtle">
              {t('windowNear', { days: summary.windowDays })}
              {ledger.roster ? t('rosterSuffix', { count: ledger.roster.total }) : ''}
              {ledger.schedule ? t('scheduleSuffix', { count: ledger.schedule.total }) : ''}
            </span>
          ) : null}
        </span>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="2xs"
            onClick={ledger.refresh}
            aria-label={t('refreshAria')}
            className="gap-1 px-1.5 text-size-caption text-master-ink-subtle hover:bg-master-soft hover:text-master-ink [&_svg]:size-3"
          >
            <RefreshCw className={cn('h-3 w-3', loading && 'animate-spin')} aria-hidden />
            {t('refresh')}
          </Button>
          <TapTarget
            type="button"
            onClick={onClose}
            aria-label={t('closeAria')}
            className="flex h-7 w-7 items-center justify-center rounded-md text-master-ink-muted hover:bg-master-soft"
          >
            <X className="h-4 w-4" aria-hidden />
          </TapTarget>
        </div>
      </div>

      <div className="grid shrink-0 grid-cols-4 gap-1.5 px-3 pb-2">
        {tiles.map((tile) => {
          const Icon = tile.icon
          return (
            <div
              key={tile.key}
              className={cn('flex flex-col items-start gap-0.5 rounded-lg px-2 py-1.5', tile.bg)}
            >
              <span className={cn('inline-flex items-center gap-1 text-size-caption', tile.tone)}>
                <Icon className="h-3 w-3" aria-hidden />
                {tile.label}
              </span>
              <span className={cn('text-base font-semibold tabular-nums', tile.tone)}>
                {tile.value}
              </span>
            </div>
          )
        })}
      </div>

      <div className="flex shrink-0 items-center gap-1 px-3 pb-1.5">
        <span className="text-size-badge leading-4 text-master-ink-faint">
          {t('footnote')}
          {showNumbers && ledger.schedule?.nextRunAt
            ? ` ${t('nextRun', { time: timeText(ledger.schedule.nextRunAt) })}`
            : ''}
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {loading ? (
          <p className="mt-4 text-size-label text-master-ink-subtle">{t('loading')}</p>
        ) : ledger.unavailable ? (
          <div className="mt-4 rounded-lg bg-master-soft px-3 py-2.5">
            <p className="text-size-label leading-5 text-master-ink-muted">
              {t('unavailable')}
            </p>
            <Button
              variant="ghost"
              size="xs"
              onClick={ledger.refresh}
              className="mt-1 gap-1 px-2 py-1 text-size-caption text-master-ink-subtle hover:bg-master-surface hover:text-master-ink"
            >
              <RefreshCw className="h-3 w-3" aria-hidden />
              {t('retry')}
            </Button>
          </div>
        ) : !summary || summary.total === 0 ? (
          <p className="mt-4 text-size-label leading-5 text-master-ink-subtle">
            {t('emptyBefore', { days: summary?.windowDays ?? 7 })}
          </p>
        ) : (
          <>
            {summary.byMode.length > 0 ? (
              <section className="mb-3">
                <h3 className="px-2 pb-1 text-size-caption font-medium text-master-ink-muted">
                  {t('byModeTitle')}
                </h3>
                <ul className="space-y-0.5">
                  {summary.byMode.map((bucket) => (
                    <li key={bucket.mode} className="flex items-center gap-2 rounded-lg px-2 py-1">
                      <span className="min-w-0 truncate text-size-label text-master-ink">
                        {modeLabel(bucket.mode)}
                      </span>
                      <span className="ml-auto shrink-0 text-size-badge tabular-nums text-master-ink-subtle">
                        {t('bucketLine', { total: bucket.total, rate: percentText(bucket.successRate) })}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section>
              <h3 className="px-2 pb-1 text-size-caption font-medium text-master-ink-muted">
                {t('employeeTitle')}
                <span className="ml-1 font-normal text-master-ink-faint">{t('employeeSort')}</span>
              </h3>
              {ledger.employees.length === 0 ? (
                <p className="px-2 text-size-label leading-5 text-master-ink-subtle">
                  {t('rosterEmpty')}
                </p>
              ) : activeEmployees.length === 0 ? (
                <p className="px-2 text-size-label leading-5 text-master-ink-subtle">
                  {t('noActive')}
                </p>
              ) : (
                <ul className="space-y-0.5">
                  {activeEmployees.map((emp) => (
                    <li key={emp.id} className="rounded-lg px-2 py-1">
                      <div className="flex items-center gap-2">
                        <span className="min-w-0 truncate text-size-label font-medium text-master-ink">
                          {emp.title}
                        </span>
                        <span className="ml-auto shrink-0 text-size-badge tabular-nums text-master-ink-subtle">
                          {employeeText(emp)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {hiddenActive > 0 ? (
                <p className="mt-1 px-2 text-size-badge leading-4 text-master-ink-faint">
                  {t('hiddenActive', { count: hiddenActive })}
                </p>
              ) : null}
              {idleCount > 0 ? (
                <p className="mt-1 px-2 text-size-badge leading-4 text-master-ink-faint">
                  {t('idleNote', { count: idleCount })}
                </p>
              ) : null}
            </section>
          </>
        )}
      </div>

      <div className="shrink-0 bg-master-soft px-2 py-2">
        {onOpenExpand ? (
          <Button
            variant="ghost"
            size="xs"
            onClick={onOpenExpand}
            className="w-full justify-between gap-1 px-2 py-1.5 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
            aria-label={t('expandAria')}
          >
            <span className="inline-flex items-center gap-1.5">
              <UserPlus className="h-3 w-3" aria-hidden />
              {t('expandLabel')}
            </span>
            <ChevronRight className="h-3 w-3" aria-hidden />
          </Button>
        ) : null}
        {onOpenMonetize ? (
          <Button
            variant="ghost"
            size="xs"
            onClick={onOpenMonetize}
            className="w-full justify-between gap-1 px-2 py-1.5 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
            aria-label={t('monetizeAria')}
          >
            <span className="inline-flex items-center gap-1.5">
              <Coins className="h-3 w-3" aria-hidden />
              {t('monetizeLabel')}
            </span>
            <ChevronRight className="h-3 w-3" aria-hidden />
          </Button>
        ) : null}
        {wakePrompt ? (
          <Button
            variant="ghost"
            size="xs"
            onClick={() => askMaster(wakePrompt)}
            className="w-full justify-between gap-1 px-2 py-1.5 text-size-caption text-master-gold hover:bg-master-soft hover:text-master-ink"
            aria-label={t('wakeAria', { count: idleCount })}
          >
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3 w-3" aria-hidden />
              {t('wakeLabel', { count: idleCount })}
            </span>
            <ChevronRight className="h-3 w-3" aria-hidden />
          </Button>
        ) : null}
        <Button
          variant="ghost"
          size="xs"
          onClick={() => askMaster(EXPAND_PROMPT)}
          className="w-full justify-between gap-1 px-2 py-1.5 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
          aria-label={t('expandMasterAria')}
        >
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3 w-3" aria-hidden />
            {t('expandMasterLabel')}
          </span>
          <ChevronRight className="h-3 w-3" aria-hidden />
        </Button>
        <Button
          variant="ghost"
          size="xs"
          onClick={() => askMaster(LEDGER_PROMPT)}
          className="w-full justify-between gap-1 px-2 py-1.5 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
        >
          <span className="inline-flex items-center gap-1.5">
            <BookOpen className="h-3 w-3" aria-hidden />
            {t('ledgerMasterLabel')}
          </span>
          <ChevronRight className="h-3 w-3" aria-hidden />
        </Button>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
