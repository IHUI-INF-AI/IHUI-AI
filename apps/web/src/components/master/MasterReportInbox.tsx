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

import { CheckCheck, Inbox, Loader2, RefreshCw } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { REPORT_INBOX_TITLE, nextReportLimit } from '@ihui/shared/master'
import { Button, TapTarget } from '@ihui/ui-react'
import { MasterReportGroups } from './MasterReportGroups'
import { MasterReportNotices } from './MasterReportNotices'
import { MasterReportToolbar } from './MasterReportToolbar'
import type { MasterReportInboxProps } from './master-report-inbox-model'
import { useMasterReportBatch } from './use-master-report-batch'
import { useMasterReportClipboard } from './use-master-report-clipboard'
import { useMasterReportInbox } from './use-master-report-inbox'

export type { MasterReportInboxProps }

export function MasterReportInbox({
  open,
  onToggle,
  onClose,
  onOpenSession,
}: MasterReportInboxProps) {
  const t = useTranslations('masterReport')
  const v = useMasterReportInbox({ open, onClose, onOpenSession })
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
      {open ? <div className="fixed inset-0 z-40" aria-hidden onClick={onClose} /> : null}
      <TapTarget
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-label={`${REPORT_INBOX_TITLE}${v.unread > 0 ? t('unreadSuffix', { count: v.unread }) : ''}${v.pendingCount > 0 ? t('pendingSuffix', { count: v.pendingCount }) : ''}`}
        className="relative z-50 inline-flex items-center gap-1 rounded-md px-2 py-1 text-label text-master-ink-muted transition-colors hover:bg-master-soft hover:text-master-ink"
      >
        <Inbox className="h-3.5 w-3.5" aria-hidden />
        <span>{REPORT_INBOX_TITLE}</span>
        {v.unread > 0 ? (
          <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-md bg-master-red px-1 pt-px text-size-badge leading-none tabular-nums text-white">
            {v.unread > 99 ? '99+' : v.unread}
          </span>
        ) : v.pendingCount > 0 ? (
          <span
            title={t('pendingTitle', { count: v.pendingCount })}
            className="inline-flex h-4 min-w-4 items-center justify-center rounded-md bg-master-red-soft px-1 pt-px text-size-badge leading-none tabular-nums text-master-red"
          >
            {v.pendingCount > 99 ? '99+' : v.pendingCount}
          </span>
        ) : null}
      </TapTarget>

      {open ? (
        <div
          role="dialog"
          aria-label={REPORT_INBOX_TITLE}
          className="absolute left-0 top-full z-50 mt-1 max-h-[28rem] w-[22rem] max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-lg border border-stroke-default bg-master-surface p-2 shadow-elevation-lg"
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
                {clip.copyingBriefing ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden /> : null}
                {t('copyBriefing')}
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
                {t('markAllRead')}
              </Button>
              <TapTarget
                type="button"
                onClick={() => void v.reportsQuery.refetch()}
                aria-label={t('refreshAria')}
                className="flex h-6 w-6 items-center justify-center rounded-md text-master-ink-faint transition-colors hover:bg-master-soft hover:text-master-ink"
              >
                <RefreshCw
                  className={`h-3 w-3 ${v.reportsQuery.isFetching ? 'animate-spin' : ''}`}
                  aria-hidden
                />
              </TapTarget>
            </div>
          </div>

          {v.reportsQuery.isPending ? (
            <p className="px-3 py-6 text-center text-label text-master-ink-muted">{t('loading')}</p>
          ) : v.reportsQuery.isError ? (
            <div className="px-3 py-5 text-center">
              <p className="text-label text-master-ink-muted">{t('loadFailed')}</p>
              <Button
                variant="bare"
                type="button"
                onClick={() => void v.reportsQuery.refetch()}
                className="mt-1.5 h-auto rounded-md border border-stroke-default px-2.5 py-1 text-label text-master-ink-muted transition-colors hover:bg-master-soft hover:text-master-ink"
              >
                {t('reload')}
              </Button>
            </div>
          ) : v.fullDigest.total === 0 ? (
            <p className="px-3 py-6 text-center text-label leading-5 text-master-ink-muted">
              {t('emptyInbox')}
            </p>
          ) : (
            <>
              <div className="mx-1 mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md bg-master-soft px-2.5 py-1.5 text-size-caption tabular-nums text-master-ink-subtle">
                <span className="font-medium text-master-ink">
                  {v.hasMoreReports
                    ? t('todayWithRecent', {
                        shown: v.items.length,
                        total: v.fullDigest.todayTotal,
                      })
                    : t('todayRounds', { total: v.fullDigest.todayTotal })}
                </span>
                <span>{t('todayOk', { ok: v.fullDigest.todayOk })}</span>
                <span className={v.fullDigest.todayFailed > 0 ? 'text-master-red' : undefined}>
                  {t('todayFailed', { failed: v.fullDigest.todayFailed })}
                </span>
                <span className="text-master-ink-faint">{t('totalRuns', { total: v.total })}</span>
                {v.execution ? (
                  <span className="text-master-ink-faint">
                    {t('execRemaining', {
                      remaining: v.execution.remaining,
                      limit: v.execution.dailyLimit,
                    })}
                  </span>
                ) : null}
              </div>

              <MasterReportToolbar v={v} b={b} />
              <MasterReportNotices v={v} b={b} />
              <MasterReportGroups v={v} onCopyReport={(item) => void clip.copyReport(item)} />

              <div className="mt-2 flex items-center justify-between gap-2 border-t border-stroke-subtle px-1 pt-2">
                <span className="text-size-caption text-master-ink-faint">
                  {v.hasMoreReports
                    ? v.filter === 'all'
                      ? t('shownMoreAll', { shown: v.items.length, total: v.total })
                      : t('shownMoreFiltered', {
                          filtered: v.filteredItems.length,
                          shown: v.items.length,
                          total: v.total,
                        })
                    : v.filter === 'all'
                      ? t('countAll', { shown: v.items.length })
                      : t('countFiltered', {
                          filtered: v.filteredItems.length,
                          shown: v.items.length,
                        })}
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
                        ? t('loadingMore')
                        : t('loadMore', { count: Math.max(0, v.total - v.items.length) })}
                    </Button>
                  ) : null}
                  <Button
                    variant="bare"
                    type="button"
                    size="2xs"
                    onClick={v.openFullHistory}
                    className="px-1.5 text-size-caption text-master-ink-muted hover:bg-master-soft hover:text-master-ink"
                  >
                    {t('openFullHistory')}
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
