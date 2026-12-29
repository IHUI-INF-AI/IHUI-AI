// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

/**
 * 经营账本的展示分区（2026-12-19 拆分自 MasterLedgerBoard）：
 * 顶部四块总账数字、按活种分布、逐个员工产出、底部「交给总管」动作条。
 */
import { BookOpen, ChevronRight, Coins, Sparkles, UserPlus } from 'lucide-react'

import { Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { employeeText, modeLabel, percentText } from '@ihui/shared/master'
import type { LedgerEmployee, LedgerModeBucket } from '@ihui/shared/master'

type LedgerT = (key: string, values?: Record<string, string | number>) => string

export interface LedgerTile {
  key: string
  label: string
  icon: typeof BookOpen
  tone: string
  bg: string
  value: string
}

/** 顶部四块总账数字（派活 / 成功率 / 消耗积分 / Token 用量）。 */
export function LedgerTiles({ tiles }: { tiles: LedgerTile[] }) {
  return (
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
  )
}

/** 按活种看 7 天分布。 */
export function LedgerModeSection({ byMode, t }: { byMode: LedgerModeBucket[]; t: LedgerT }) {
  if (byMode.length === 0) return null
  return (
    <section className="mb-3">
      <h3 className="px-2 pb-1 text-size-caption font-medium text-master-ink-muted">
        {t('byModeTitle')}
      </h3>
      <ul className="space-y-0.5">
        {byMode.map((bucket) => (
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
  )
}

/** 逐个员工列产出与成本。 */
export function LedgerEmployeeSection({
  totalEmployees,
  activeEmployees,
  hiddenActive,
  idleCount,
  t,
}: {
  totalEmployees: number
  activeEmployees: LedgerEmployee[]
  hiddenActive: number
  idleCount: number
  t: LedgerT
}) {
  return (
    <section>
      <h3 className="px-2 pb-1 text-size-caption font-medium text-master-ink-muted">
        {t('employeeTitle')}
        <span className="ml-1 font-normal text-master-ink-faint">{t('employeeSort')}</span>
      </h3>
      {totalEmployees === 0 ? (
        <p className="px-2 text-size-label leading-5 text-master-ink-subtle">{t('rosterEmpty')}</p>
      ) : activeEmployees.length === 0 ? (
        <p className="px-2 text-size-label leading-5 text-master-ink-subtle">{t('noActive')}</p>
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
  )
}

/** 底部「交给总管」动作条：扩编 / 变现 / 唤醒闲置 / 扩岗 / 看账本。 */
export function LedgerFooterActions({
  onOpenExpand,
  onOpenMonetize,
  wakePrompt,
  idleCount,
  askMaster,
  expandPrompt,
  ledgerPrompt,
  t,
}: {
  onOpenExpand?: () => void
  onOpenMonetize?: () => void
  wakePrompt: string | null
  idleCount: number
  askMaster: (text: string) => void
  expandPrompt: string
  ledgerPrompt: string
  t: LedgerT
}) {
  return (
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
        onClick={() => askMaster(expandPrompt)}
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
        onClick={() => askMaster(ledgerPrompt)}
        className="w-full justify-between gap-1 px-2 py-1.5 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
      >
        <span className="inline-flex items-center gap-1.5">
          <BookOpen className="h-3 w-3" aria-hidden />
          {t('ledgerMasterLabel')}
        </span>
        <ChevronRight className="h-3 w-3" aria-hidden />
      </Button>
    </div>
  )
}
