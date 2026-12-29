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
 * 2026-12-19 拆分：各展示分区进 master-ledger-parts，本文件只留取数与状态分流。
 */

import * as React from 'react'
import { BookOpen, CircleCheck, Coins, Gauge, LogIn, RefreshCw, Timer, X } from 'lucide-react'

import { useTranslations } from 'next-intl'

import { toast } from '@/components/common/Toaster'
import { useMasterLedger } from '@/hooks/use-master-ledger'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { formatNumber } from '@/lib/format'
import {
  buildLedgerPrompt,
  buildWakeIdlePrompt,
  costText,
  EMPLOYEE_LIMIT,
  idleLedgerEmployees,
  percentText,
  tokenText,
} from '@ihui/shared/master'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterFollowupStore } from '@/stores/master-followup'
import { cn } from '@/lib/utils'
import { Button } from '@ihui/ui-react'
import { buildExpandPrompt } from './master-expand-kits'
import { formatMonthDayTime } from '@/lib/format'
import {
  LedgerEmployeeSection,
  LedgerFooterActions,
  LedgerModeSection,
  LedgerTiles,
  type LedgerTile,
} from './master-ledger-parts'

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
  const rootT = useTranslations()
  const ledger = useMasterLedger()
  const guest = ledger.guest === true
  const loading = !ledger.settled
  const summary = ledger.summary

  const activeRows = ledger.employees.filter((emp) => emp.runs7d > 0)
  const activeEmployees = activeRows.slice(0, EMPLOYEE_LIMIT)
  const idleEmployees = idleLedgerEmployees(ledger.employees)
  const idleCount = idleEmployees.length
  const wakePrompt = buildWakeIdlePrompt(ledger.employees, rootT)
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
  const tiles: LedgerTile[] = [
    {
      key: 'runs',
      label: t('tileRuns'),
      icon: Timer,
      tone: 'text-master-ink',
      bg: 'bg-master-soft',
      value: showNumbers ? formatNumber(summary.total) : '—',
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
          {guest ? null : (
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
          )}
          <Button
            variant="bare"
            size="icon-2xs"
            type="button"
            onClick={onClose}
            aria-label={t('closeAria')}
            className="flex text-master-ink-muted hover:bg-master-soft"
          >
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      </div>

      <LedgerTiles tiles={tiles} />

      <div className="flex shrink-0 items-center gap-1 px-3 pb-1.5">
        <span className="text-size-badge leading-4 text-master-ink-faint">
          {t('footnote')}
          {showNumbers && ledger.schedule?.nextRunAt
            ? ` ${t('nextRun', { time: timeText(ledger.schedule.nextRunAt) })}`
            : ''}
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {guest ? (
          <div className="mt-2 rounded-lg bg-master-soft px-3 py-2.5">
            <p className="text-size-label leading-5 text-master-ink-muted">{t('guestDesc')}</p>
            <Button size="xs" onClick={() => openLoginDialogOnce('/master')} className="mt-2 gap-1">
              <LogIn className="h-3 w-3" aria-hidden />
              {t('guestAction')}
            </Button>
          </div>
        ) : loading ? (
          <p className="mt-4 text-size-label text-master-ink-subtle">{t('loading')}</p>
        ) : ledger.unavailable ? (
          <div className="mt-4 rounded-lg bg-master-soft px-3 py-2.5">
            <p className="text-size-label leading-5 text-master-ink-muted">{t('unavailable')}</p>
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
            <LedgerModeSection byMode={summary.byMode} t={t} />
            <LedgerEmployeeSection
              totalEmployees={ledger.employees.length}
              activeEmployees={activeEmployees}
              hiddenActive={hiddenActive}
              idleCount={idleCount}
              t={t}
            />
          </>
        )}
      </div>

      {guest ? null : (
        <LedgerFooterActions
          onOpenExpand={onOpenExpand}
          onOpenMonetize={onOpenMonetize}
          wakePrompt={wakePrompt}
          idleCount={idleCount}
          askMaster={askMaster}
          expandPrompt={buildExpandPrompt(rootT)}
          ledgerPrompt={buildLedgerPrompt(rootT)}
          t={t}
        />
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
