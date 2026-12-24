// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管定时任务弹窗（2026-12-11 立）。
 *
 * 总管对话里建的提醒/自动派活此前只在会话里看得见，驾驶舱没有可查可撤的地方。
 * 本组件从 `/api/master/schedule` 取当前账号的任务（归属过滤在服务端完成），
 * 逐条显示类型、内容、触发规则与下次触发时间，并允许撤销（只撤自己的）。
 *
 * 纪律：读不到就说读不到（「未同步」），不拿空列表冒充「一条都没有」。
 *
 * 2026-12-18 按 250 行上限拆分：数据与动作在 use-master-schedule，
 * 数据形态与文案在 master-schedule-model，单条任务行在 MasterScheduleItemRow。
 */

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { ChevronRight, Clock, Loader2, Plus, ShieldCheck, X } from 'lucide-react'

import { cn } from '@/lib/utils'
import { Button, TapTarget } from '@ihui/ui-react'
import { MasterScheduleComposer } from './MasterScheduleComposer'
import { MasterScheduleItemRow } from './MasterScheduleItemRow'
import { useMasterSchedule } from './use-master-schedule'
import { useMasterOverlayTrap } from './use-master-overlay-trap'

interface MasterScheduleDialogProps {
  open: boolean
  onClose: () => void
  /** 待你确认的条数（右栏同一份读数）。null / 未给 = 读不到，不显示提示条，不拿 0 冒充。 */
  pendingCount?: number | null
  /** 点「去处理」时的去处（通常切到审批视图）。 */
  onOpenApprovals?: () => void
}

export function MasterScheduleDialog({
  open,
  onClose,
  pendingCount,
  onOpenApprovals,
}: MasterScheduleDialogProps) {
  if (!open) return null
  // 真正打开时才挂载内部体：焦点圈定 / Esc 退栈 / 关闭后焦点归还由 useMasterOverlayTrap 统一负责，
  // 不打开时不登记浮层、也不发定时任务请求。
  return (
    <MasterScheduleDialogBody
      onClose={onClose}
      pendingCount={pendingCount}
      onOpenApprovals={onOpenApprovals}
    />
  )
}

function MasterScheduleDialogBody({
  onClose,
  pendingCount,
  onOpenApprovals,
}: Omit<MasterScheduleDialogProps, 'open'>) {
  const t = useTranslations('masterSchedule')
  const s = useMasterSchedule(true)
  const { composing, setComposing, setEditing } = s
  const panelRef = React.useRef<HTMLDivElement>(null)
  const overlayId = `master-schedule:${React.useId()}`
  // 浮层层栈（2026-12-14）+ 捕获阶段截断：
  // 定时任务弹窗常叠在驾驶舱工作区/编辑器之上，只在栈顶消费 Esc（只退最上面那层）；
  // Tab 圈在面板内循环，关闭后焦点还给打开它的按钮。
  // 新建/编辑表单展开时，Esc 先收起表单（不丢写到一半的内容），再按一次才关整个弹窗。
  const handleEscape = React.useCallback(() => {
    if (composing) {
      setComposing(false)
      setEditing(null)
      return
    }
    onClose()
  }, [onClose, composing, setComposing, setEditing])
  useMasterOverlayTrap(overlayId, panelRef, handleEscape)

  return (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-black/25 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t('todo')}
    >
      <div
        ref={panelRef}
        className="flex max-h-[80vh] w-full max-w-[560px] flex-col overflow-hidden rounded-xl border border-line-container bg-master-surface shadow-elevation-lg"
      >
        <header className="flex h-11 shrink-0 items-center justify-between border-b border-line-container px-3">
          <span className="inline-flex items-center gap-1.5 text-body font-medium text-master-ink">
            <Clock className="h-4 w-4 text-master-ink-muted" aria-hidden />
            {t('todo')}
            <span className="text-size-badge font-normal text-master-ink-faint">
              {t('subtitle')}
            </span>
          </span>
          <div className="flex items-center gap-0.5">
            <Button
              variant="bare"
              size="xs"
              type="button"
              onClick={() => {
                // 已在新建态 → 收起；在编辑态或关闭态 → 切到新建。
                if (s.composing && !s.editing) {
                  s.setComposing(false)
                  return
                }
                s.setEditing(null)
                s.setComposing(true)
              }}
              aria-label={s.composing && !s.editing ? t('collapseComposeAria') : t('newTaskAria')}
              aria-expanded={s.composing}
              className=" inline-flex items-center gap-1 rounded-md px-1.5 text-size-badge text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
            >
              <Plus className="h-3 w-3" aria-hidden />
              {t('newBtn')}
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
        </header>

        {/* 待办合流(2026-12-12):定时任务和「待你确认」本来是两个入口,进来先看见今天压着的事。
            条数来自右栏同一份读数;读不到(number 之外)就不显示,不拿 0 冒充「没有」。 */}
        {typeof pendingCount === 'number' && pendingCount > 0 && onOpenApprovals ? (
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line-container bg-master-gold-soft px-3 py-1.5">
            <span className="inline-flex items-center gap-1 text-size-badge text-master-gold">
              <ShieldCheck className="h-3 w-3" aria-hidden />
              {t('pendingConfirm', { count: pendingCount })}
            </span>
            <button
              type="button"
              onClick={onOpenApprovals}
              className="inline-flex items-center gap-0.5 text-size-badge text-master-ink-muted transition hover:text-master-ink"
            >
              {t('goHandle')}
              <ChevronRight className="h-3 w-3" aria-hidden />
            </button>
          </div>
        ) : null}

        {s.composing ? (
          <div className="shrink-0 border-b border-line-container bg-master-soft-4">
            <MasterScheduleComposer
              key={s.editing?.taskId ?? 'new'}
              initial={s.editing}
              onCreated={() => {
                s.setComposing(false)
                s.setEditing(null)
                void s.load()
              }}
              onCancel={() => {
                s.setComposing(false)
                s.setEditing(null)
              }}
            />
          </div>
        ) : null}

        {s.ordered.length > 1 ? (
          <div className="flex shrink-0 items-center gap-1 border-b border-line-container px-3 py-1.5">
            {(
              [
                { key: 'all', label: t('filterAll', { count: s.ordered.length }) },
                { key: 'remind', label: t('filterRemind', { count: s.remindCount }) },
                { key: 'dispatch', label: t('filterDispatch', { count: s.dispatchCount }) },
              ] as const
            ).map((chip) => (
              <TapTarget
                key={chip.key}
                type="button"
                onClick={() => s.setKindFilter(chip.key)}
                aria-pressed={s.kindFilter === chip.key}
                className={cn(
                  'rounded-md px-1.5 py-0.5 text-size-badge transition',
                  s.kindFilter === chip.key
                    ? 'bg-master-soft text-master-ink'
                    : 'text-master-ink-subtle hover:bg-master-soft hover:text-master-ink',
                )}
              >
                {chip.label}
              </TapTarget>
            ))}
            <span className="ml-auto text-size-badge text-master-ink-subtle">{t('soonestFirst')}</span>
          </div>
        ) : null}

        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
          {s.items === null && !s.unavailable ? (
            <p className="inline-flex items-center gap-2 text-size-label text-master-ink-subtle">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
              {t('loading')}
            </p>
          ) : s.unavailable ? (
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-size-label leading-5 text-master-ink-subtle">
                {t('unavailable')}
              </p>
              <TapTarget
                type="button"
                onClick={() => {
                  s.setItems(null)
                  s.setUnavailable(false)
                  void s.load()
                }}
                className="rounded-md border border-line-container px-2 py-1 text-size-caption text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink"
              >
                {t('reload')}
              </TapTarget>
            </div>
          ) : s.items && s.items.length === 0 ? (
            <p className="text-size-label leading-5 text-master-ink-subtle">
              {t('emptyAll')}
            </p>
          ) : s.visible.length === 0 ? (
            <p className="text-size-label leading-5 text-master-ink-subtle">
              {t('emptyFiltered')}
            </p>
          ) : (
            <ul className="space-y-2">
              {s.visible.map((item) => (
                <MasterScheduleItemRow
                  key={item.taskId}
                  item={item}
                  busyId={s.busyId}
                  toggleBusyId={s.toggleBusyId}
                  runBusyId={s.runBusyId}
                  confirmId={s.confirmId}
                  expandedId={s.expandedId}
                  onTogglePause={(it) => void s.togglePause(it)}
                  onRunNow={(it) => void s.runNow(it)}
                  onEdit={(it) => {
                    s.setEditing(it)
                    s.setComposing(true)
                  }}
                  onCancelClick={(it) => {
                    if (s.confirmId === it.taskId) {
                      void s.cancel(it)
                      return
                    }
                    s.armCancel(it)
                  }}
                  onToggleExpand={(taskId) =>
                    s.setExpandedId(s.expandedId === taskId ? null : taskId)
                  }
                />
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}