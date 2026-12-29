// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管动态栏 · 页头与各入口（2026-12-18 从 MasterPulseRail.tsx 拆出）。
 */

import { useTranslations } from 'next-intl'
import {
  Bell,
  BellOff,
  BookOpen,
  History,
  ListTodo,
  Stethoscope,
  Store,
  UserPlus,
} from 'lucide-react'

import { Tooltip, TooltipProvider } from '@/components/feedback'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { refreshMasterRunPulse } from '@/hooks/use-master-run-pulse'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterFollowupStore } from '@/stores/master-followup'
import { Button, CountBadge, TapTarget } from '@ihui/ui-react'
import { DIGEST_PROMPT } from './master-pulse-helpers'

export function MasterPulseHeader({
  loading,
  guest,
  unavailable,
  notifyOn,
  onToggleNotify,
  pending,
  onOpenSchedule,
  sickCount,
  onOpenHealth,
  onOpenLedger,
  onOpenExpand,
  onOpenMonetize,
}: {
  loading: boolean
  guest: boolean
  unavailable: boolean
  notifyOn: boolean
  onToggleNotify: () => void
  pending: number | null
  onOpenSchedule: () => void
  sickCount: number | null
  onOpenHealth?: () => void
  onOpenLedger?: () => void
  onOpenExpand?: () => void
  onOpenMonetize?: () => void
}) {
  const t = useTranslations('masterPulse')
  return (
    <header className="flex shrink-0 flex-col gap-1.5 px-3 pt-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="section-title-sm shrink-0 text-master-ink">{t('title')}</h2>
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-x-2 gap-y-1">
          {loading ? (
            <span className="inline-flex items-center gap-1 text-size-caption text-master-ink-faint">
              <span
                className="h-1.5 w-1.5 animate-pulse rounded-full bg-master-ink-faint"
                aria-hidden
              />
              {t('syncing')}
            </span>
          ) : guest ? (
            <TooltipProvider>
              <Tooltip content={t('guestTip')}>
                <TapTarget
                  type="button"
                  onClick={() => openLoginDialogOnce('/master')}
                  aria-label={t('guestTip')}
                  className="cursor-pointer text-size-caption text-master-ink-subtle underline decoration-dotted underline-offset-2 transition hover:text-master-ink"
                >
                  {t('guestBadge')}
                </TapTarget>
              </Tooltip>
            </TooltipProvider>
          ) : unavailable ? (
            <TooltipProvider>
              <Tooltip content={t('unavailableTip')}>
                <TapTarget
                  type="button"
                  onClick={refreshMasterRunPulse}
                  aria-label={t('retryPulseAria')}
                  className="cursor-pointer text-size-caption text-master-ink-subtle underline decoration-dotted underline-offset-2 transition hover:text-master-ink"
                >
                  {t('unsynced')}
                </TapTarget>
              </Tooltip>
            </TooltipProvider>
          ) : null}
          <Button
            variant="bare"
            size="icon-3xs"
            type="button"
            onClick={() => void onToggleNotify()}
            aria-pressed={notifyOn}
            aria-label={notifyOn ? t('notifyOffAria') : t('notifyOnAria')}
            className="flex items-center justify-center rounded-md text-master-ink-subtle transition hover:bg-master-soft hover:text-master-ink"
          >
            {notifyOn ? (
              <Bell className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <BellOff className="h-3.5 w-3.5" aria-hidden />
            )}
          </Button>
          <Button
            variant="ghost"
            size="xs"
            onClick={onOpenSchedule}
            aria-label={t('todoAria')}
            className="h-auto gap-1 px-1.5 py-0.5 text-size-caption text-master-ink-subtle hover:bg-master-soft hover:text-master-ink [&_svg]:size-3"
          >
            <ListTodo className="h-3 w-3" aria-hidden />
            {t('todo')}
            {/* 角标只在真读到条数且 >0 时出现:读不到不画 0,与侧栏/托盘同一份读数。 */}
            {typeof pending === 'number' && pending > 0 ? (
              <CountBadge count={pending} toneClassName="bg-master-gold-soft text-master-gold" />
            ) : null}
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Button
          variant="ghost"
          size="xs"
          onClick={() => {
            useAiPanelStore.getState().openMaster()
            useMasterFollowupStore.getState().enqueue(DIGEST_PROMPT)
          }}
          aria-label={t('digestAria')}
          className="h-auto gap-1 px-1.5 py-0.5 text-size-caption text-master-ink-subtle hover:bg-master-soft hover:text-master-ink [&_svg]:size-3"
        >
          <History className="h-3 w-3" aria-hidden />
          {t('digest')}
        </Button>
        {/* 体检入口（2026-12-14）：有红灯才出角标。健康时不画 0，
            避免「0」被读成「能力为空」；读不到也不画。 */}
        <Button
          variant="ghost"
          size="xs"
          onClick={() => onOpenHealth?.()}
          aria-label={
            typeof sickCount === 'number' && sickCount > 0
              ? t('healthSickAria', { count: sickCount })
              : t('healthAria')
          }
          className="h-auto gap-1 px-1.5 py-0.5 text-size-caption text-master-ink-subtle hover:bg-master-soft hover:text-master-ink [&_svg]:size-3"
        >
          <Stethoscope className="h-3 w-3" aria-hidden />
          {t('health')}
          {typeof sickCount === 'number' && sickCount > 0 ? (
            <CountBadge count={sickCount} toneClassName="bg-master-red-soft text-master-red" />
          ) : null}
        </Button>
        {/* 账本入口（2026-12-17）：产出与成本一屏，与「体检」同档；
            与其余运营入口统一显示短标签，窄栏也看得懂去向。 */}
        <Button
          variant="ghost"
          size="xs"
          onClick={() => onOpenLedger?.()}
          aria-label={t('ledgerAria')}
          className="h-auto gap-1 px-1.5 py-0.5 text-size-caption text-master-ink-subtle hover:bg-master-soft hover:text-master-ink [&_svg]:size-3"
        >
          <BookOpen className="h-3 w-3" aria-hidden />
          {t('ledger')}
        </Button>
        {/* 扩编 / 变现入口（2026-12-18）：与体检 / 账本同属运营四屏，四屏已并入
            工作区同一条页签；2026-12-29 起与其余运营入口统一显示短标签，窄栏也看得懂去向。 */}
        <Button
          variant="ghost"
          size="xs"
          onClick={() => onOpenExpand?.()}
          aria-label={t('expandAria')}
          className="h-auto gap-1 px-1.5 py-0.5 text-size-caption text-master-ink-subtle hover:bg-master-soft hover:text-master-ink [&_svg]:size-3"
        >
          <UserPlus className="h-3 w-3" aria-hidden />
          {t('expand')}
        </Button>
        <Button
          variant="ghost"
          size="xs"
          onClick={() => onOpenMonetize?.()}
          aria-label={t('monetizeAria')}
          className="h-auto gap-1 px-1.5 py-0.5 text-size-caption text-master-ink-subtle hover:bg-master-soft hover:text-master-ink [&_svg]:size-3"
        >
          <Store className="h-3 w-3" aria-hidden />
          {t('monetize')}
        </Button>
      </div>
    </header>
  )
}
