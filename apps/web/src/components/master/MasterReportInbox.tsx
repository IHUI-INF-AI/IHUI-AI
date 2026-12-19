// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管「值班汇报」收件箱（2026-12-17）。
 *
 * 7×24 常驻与定时任务每轮结果都落在 `master-notify` 会话里；此前只显示成
 * 一条普通会话，用户很难一眼看出今天跑了几轮、哪条常驻出过问题。本组件在
 * 会话工具条上增加固定入口：未读角标 + 今日汇总 + 按常驻班组分组 + 全部已读。
 * 取数与分组判据分别来自 `/api/master/chat/reports` 与 `@ihui/shared` 的
 * `buildReportDigest`，与 RN 端共用同一份分组口径。
 *
 * 2026-12-18 按 250 行上限拆分：取数/派生/单条动作在 use-master-report-inbox，
 * 批量动作在 use-master-report-batch，复制在 use-master-report-clipboard，
 * 搜索筛选与批量按钮在 MasterReportToolbar，回执与提示在 MasterReportNotices，
 * 分组列表与空态在 MasterReportGroups，单条汇报行在 MasterReportItemRow。
 */

import { useEffect, useRef } from 'react'
import { CheckCheck, Inbox, Loader2, LogIn, RefreshCw } from 'lucide-react'

import { REPORT_INBOX_TITLE, nextReportLimit } from '@ihui/shared/master'
import { Button, TapTarget } from '@ihui/ui-react'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { MasterReportGroups } from './MasterReportGroups'
import { MasterReportNotices } from './MasterReportNotices'
import { MasterReportToolbar } from './MasterReportToolbar'
import type { MasterReportInboxProps } from './master-report-inbox-model'
import { useMasterReportBatch } from './use-master-report-batch'
import { useMasterReportClipboard } from './use-master-report-clipboard'
import { useMasterReportInbox } from './use-master-report-inbox'
import { useMasterLayerEscape } from './use-master-layer-escape'
import { Tooltip } from '@/components/feedback'

export type { MasterReportInboxProps }

const REPORT_INBOX_OVERLAY_ID = 'master-report-inbox'

export function MasterReportInbox({
  open,
  guest = false,
  onToggle,
  onClose,
  onOpenSession,
}: MasterReportInboxProps) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  // 点遮罩 / 按 Esc 收起时，若焦点原本在收件箱里，把它还给「值班汇报」入口按钮。
  const closeInbox = () => {
    const shouldReturnFocus = panelRef.current?.contains(document.activeElement) ?? false
    onClose()
    if (shouldReturnFocus) triggerRef.current?.focus()
  }
  // Esc 走共享浮层层栈并在捕获阶段截断，只收起收件箱，不再连带关掉底层 AI 面板。
  useMasterLayerEscape(open, REPORT_INBOX_OVERLAY_ID, closeInbox)
  // 打开时先把焦点交给面板本体（tabIndex=-1）：读屏会立刻播报「值班汇报」对话框，
  // 键盘用户按一下 Tab 就能进入复制简报 / 全部已读，而不是停在触发按钮上猜内容。
  useEffect(() => {
    if (!open) return
    panelRef.current?.focus()
  }, [open])
  const v = useMasterReportInbox({ open: open && !guest, enabled: !guest, onClose, onOpenSession })
  const b = useMasterReportBatch({
    open,
    batchTargets: v.batchTargets,
    batchFollowupTargets: v.batchFollowupTargets,
    requestingId: v.requestingId,
    refetch: v.reportsQuery.refetch,
  })
  const clip = useMasterReportClipboard()

  return (
    <div className="relative">
      {open ? (
        <div
          className="fixed inset-0 z-40"
          aria-hidden
          data-testid="master-report-inbox-backdrop"
          onClick={closeInbox}
        />
      ) : null}
      <TapTarget
        ref={triggerRef}
        type="button"
        onClick={() => {
          if (guest) {
            onClose()
            openLoginDialogOnce('/master')
            return
          }
          onToggle()
        }}
        aria-expanded={open && !guest}
        aria-controls={open && !guest ? 'master-report-inbox-panel' : undefined}
        aria-label={`${REPORT_INBOX_TITLE}${v.unread > 0 ? `，${v.unread} 条未读` : ''}${v.pendingCount > 0 ? `，${v.pendingCount} 条待处理` : ''}`}
        className="relative z-50 inline-flex items-center gap-1 rounded-md px-2 py-1 text-label text-master-ink-muted transition-colors hover:bg-master-soft hover:text-master-ink"
      >
        <Inbox className="h-3.5 w-3.5" aria-hidden />
        <span>{REPORT_INBOX_TITLE}</span>
        {v.unread > 0 ? (
          <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-md bg-master-red px-1 pt-px text-size-badge leading-none tabular-nums text-white">
            {v.unread > 99 ? '99+' : v.unread}
          </span>
        ) : v.pendingCount > 0 ? (
          <Tooltip content={`${v.pendingCount} 条待处理`}>
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-md bg-master-red-soft px-1 pt-px text-size-badge leading-none tabular-nums text-master-red">
              {v.pendingCount > 99 ? '99+' : v.pendingCount}
            </span>
          </Tooltip>
        ) : null}
      </TapTarget>

      {open ? (
        <div
          ref={panelRef}
          id="master-report-inbox-panel"
          role="dialog"
          aria-label={REPORT_INBOX_TITLE}
          tabIndex={-1}
          className="absolute left-0 top-full z-50 mt-1 max-h-[28rem] w-[22rem] max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-lg border border-line-container bg-master-surface p-2 shadow-elevation-lg outline-none"
        >
          <div className="flex items-center justify-between gap-2 px-1 pb-1.5">
            <span className="inline-flex items-center gap-1.5 text-label font-medium text-master-ink">
              <Inbox className="h-3.5 w-3.5 text-master-ink-muted" aria-hidden />
              {REPORT_INBOX_TITLE}
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="bare"
                type="button"
                size="2xs"
                disabled={clip.copyingBriefing || v.fullDigest.total === 0}
                onClick={() => void clip.copyBriefing(v.items, v.total, v.execution)}
                className="gap-1 px-1.5 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink disabled:opacity-45"
              >
                {clip.copyingBriefing ? (
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                ) : null}
                复制简报
              </Button>
              <Button
                variant="bare"
                type="button"
                size="2xs"
                disabled={v.marking || v.unread <= 0}
                onClick={() => void v.markAllRead()}
                className="gap-1 px-1.5 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink disabled:opacity-45"
              >
                {v.marking ? (
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                ) : (
                  <CheckCheck className="h-3 w-3" aria-hidden />
                )}
                全部已读
              </Button>
              <TapTarget
                type="button"
                onClick={() => void v.reportsQuery.refetch()}
                aria-label="刷新值班汇报"
                className="flex h-6 w-6 items-center justify-center rounded-md text-master-ink-faint transition-colors hover:bg-master-soft hover:text-master-ink"
              >
                <RefreshCw
                  className={`h-3 w-3 ${v.reportsQuery.isFetching ? 'animate-spin' : ''}`}
                  aria-hidden
                />
              </TapTarget>
            </div>
          </div>

          {guest ? (
            <div className="px-3 py-5 text-center">
              <p className="text-label leading-5 text-master-ink-muted">
                登录后查看值班汇报：7×24 常驻与定时任务每轮跑了什么、成没成、有没有待处理的事。
              </p>
              <Button
                variant="bare"
                type="button"
                onClick={() => openLoginDialogOnce('/master')}
                className="mt-2 inline-flex h-auto items-center gap-1 rounded-md border border-line-container px-2.5 py-1 text-label text-master-ink transition-colors hover:bg-master-soft"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden />
                登录查看值班汇报
              </Button>
            </div>
          ) : v.reportsQuery.isPending ? (
            <p className="px-3 py-6 text-center text-label text-master-ink-muted">正在读取…</p>
          ) : v.reportsQuery.isError ? (
            <div className="px-3 py-5 text-center">
              <p className="text-label text-master-ink-muted">值班汇报读取失败，稍后再试一次。</p>
              <Button
                variant="bare"
                type="button"
                onClick={() => void v.reportsQuery.refetch()}
                className="mt-1.5 h-auto rounded-md border border-line-container px-2.5 py-1 text-label text-master-ink-muted transition-colors hover:bg-master-soft hover:text-master-ink"
              >
                重新读取
              </Button>
            </div>
          ) : v.fullDigest.total === 0 ? (
            <p className="px-3 py-6 text-center text-label leading-5 text-master-ink-muted">
              还没有值班回报。开启 7×24 常驻或定时任务后，每一轮结果都会记在这里。
            </p>
          ) : (
            <>
              <div className="mx-1 mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md bg-master-soft px-2.5 py-1.5 text-size-caption tabular-nums text-master-ink-subtle">
                <span className="font-medium text-master-ink">
                  {v.hasMoreReports
                    ? `最近 ${v.items.length} 条里今日 ${v.fullDigest.todayTotal} 轮`
                    : `今日 ${v.fullDigest.todayTotal} 轮`}
                </span>
                <span>成功 {v.fullDigest.todayOk}</span>
                <span className={v.fullDigest.todayFailed > 0 ? 'text-master-red' : undefined}>
                  没跑成 {v.fullDigest.todayFailed}
                </span>
                <span className="text-master-ink-faint">累计 {v.total} 条</span>
                {v.execution ? (
                  <span className="text-master-ink-faint">
                    今日执行剩余 {v.execution.remaining}/{v.execution.dailyLimit}
                  </span>
                ) : null}
              </div>

              <MasterReportToolbar v={v} b={b} />
              <MasterReportNotices v={v} b={b} />
              <MasterReportGroups v={v} onCopyReport={(item) => void clip.copyReport(item)} />

              <div className="mt-2 flex items-center justify-between gap-2 border-t border-line-divider px-1 pt-2">
                <span className="text-size-caption text-master-ink-faint">
                  {v.hasMoreReports
                    ? v.filter === 'all'
                      ? `已展示最近 ${v.items.length} 条 / 共 ${v.total} 条`
                      : `当前筛选 ${v.filteredItems.length} 条 · 已展示最近 ${v.items.length} 条 / 共 ${v.total} 条`
                    : v.filter === 'all'
                      ? `共 ${v.items.length} 条`
                      : `当前筛选 ${v.filteredItems.length} 条 · 共最近 ${v.items.length} 条`}
                </span>
                <div className="flex shrink-0 items-center gap-1">
                  {v.hasMoreReports ? (
                    <Button
                      variant="bare"
                      type="button"
                      size="2xs"
                      disabled={v.reportsQuery.isFetching}
                      onClick={() => v.setReportLimit(nextReportLimit(v.reportLimit))}
                      className="gap-1 px-1.5 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink disabled:opacity-45"
                    >
                      {v.reportsQuery.isFetching ? (
                        <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                      ) : null}
                      {v.reportsQuery.isFetching
                        ? '正在加载更早…'
                        : `加载更早（还有 ${Math.max(0, v.total - v.items.length)} 条）`}
                    </Button>
                  ) : null}
                  <Button
                    variant="bare"
                    type="button"
                    size="2xs"
                    onClick={v.openFullHistory}
                    className="px-1.5 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
                  >
                    打开完整记录
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      ) : null}
    </div>
  )
}
