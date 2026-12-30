// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 审批收件箱：待确认 / 已处理两档，含过期提示与「加载更多」。
 * 从 registry-console-views.tsx 原样搬出（2026-12-10 O76 收口）。
 */
'use client'

import { RefreshCw } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { stripInternalIds } from './master-utils'
import { MasterInlineNotice } from './master-inline-notice'
import type { RegistryConsoleData } from './registry-console-data'
import {
  approvalStatusStyle,
  approvalStatusText,
  formatMoment,
  impactSummary,
} from './registry-console-shared'
import { TapTarget, Button } from '@ihui/ui-react'

export function RegistryApprovalList({ ctx }: { ctx: RegistryConsoleData }) {
  const t = useTranslations('registryConsole')
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-wrap items-end justify-between gap-3 px-[calc(var(--spacing-2xl)_+_var(--spacing-xs))] py-5">
        <div>
          <h2 className="text-size-headline font-semibold leading-8 text-master-ink">
            {ctx.approvalTab === 'pending' ? t('navApprovals') : t('tabHistory')}
          </h2>
          <p className="mt-1 text-size-label text-master-ink-subtle">
            {ctx.approvalTab === 'pending' ? t('pendingSubtitle') : t('historySubtitle')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center gap-0.5 rounded-md bg-master-surface p-0.5"
            role="tablist"
            aria-label={t('approvalsAria')}
          >
            <Button size="auto"
              variant="bare"
              type="button"
              role="tab"
              aria-selected={ctx.approvalTab === 'pending'}
              onClick={() => ctx.switchApprovalTab('pending')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-size-caption transition ${
                ctx.approvalTab === 'pending'
                  ? 'bg-master-soft-3 text-master-ink-muted'
                  : 'text-master-ink-subtle hover:bg-master-canvas'
              }`}
            >
              {t('navApprovals')}
              {ctx.pendingApprovalCount > 0 && (
                <span className="rounded-md bg-master-gold-soft px-1 text-size-badge text-master-gold">
                  {ctx.pendingApprovalCount}
                </span>
              )}
            </Button>
            <TapTarget
              type="button"
              role="tab"
              aria-selected={ctx.approvalTab === 'history'}
              onClick={() => ctx.switchApprovalTab('history')}
              className={`rounded-md px-2.5 py-1.5 text-size-caption transition ${
                ctx.approvalTab === 'history'
                  ? 'bg-master-soft-3 text-master-ink-muted'
                  : 'text-master-ink-subtle hover:bg-master-canvas'
              }`}
            >
              {t('tabHistory')}
            </TapTarget>
          </div>
          <Button size="auto"
            variant="bare"
            type="button"
            onClick={() => void ctx.reload()}
            disabled={ctx.loading}
            className="inline-flex items-center gap-1.5 rounded-md border border-line-container bg-master-surface px-3 py-2 text-size-label text-master-ink-muted transition hover:bg-master-soft-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${ctx.loading ? 'animate-spin' : ''}`} />
            {t('refresh')}
          </Button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-[calc(var(--spacing-2xl)_+_var(--spacing-xs))] py-5">
        {((ctx.approvalTab === 'pending' && ctx.expiredApprovalCount > 0) ||
          (ctx.approvals.length > 0 && ctx.approvalApiCount < ctx.approvalTotal)) && (
          <MasterInlineNotice
            tone="warning"
            className="mb-3"
            action={
              ctx.approvalApiCount < ctx.approvalTotal ? (
                <Button size="auto"
                  variant="bare"
                  type="button"
                  onClick={() => ctx.setApprovalLimit(ctx.approvalLimit + 20)}
                  className="rounded-md bg-master-surface px-2 py-1 text-size-caption text-master-gold"
                >
                  {t('loadMore')}
                </Button>
              ) : undefined
            }
          >
            <span>
              {ctx.approvalTab === 'pending' && ctx.expiredApprovalCount > 0
                ? t('expiredHidden', { count: ctx.expiredApprovalCount })
                : ctx.approvalTab === 'pending'
                  ? t('morePending')
                  : t('historyTotal', { total: ctx.approvalTotal })}
              {ctx.approvalApiCount < ctx.approvalTotal
                ? ` ${t('showingCount', { shown: ctx.approvalApiCount, total: ctx.approvalTotal })}`
                : ''}
            </span>
          </MasterInlineNotice>
        )}
        {ctx.approvals.length === 0 ? (
          <p className="rounded-lg border border-line-divider bg-master-canvas py-[calc(var(--spacing-4xl)_+_var(--spacing-lg))] text-center text-size-label text-master-ink-faint">
            {ctx.approvalTab === 'pending' ? t('emptyPending') : t('emptyHistory')}
          </p>
        ) : (
          <ul className="space-y-2">
            {ctx.approvals.map((item) => {
              const when = item.decidedAt || item.consumedAt || item.requestedAt
              return (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line-divider bg-master-canvas px-4 py-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-size-body font-medium text-master-ink-muted">
                      <span className="min-w-0 break-words">{t('deleteItem', { name: ctx.approvalName(item) })}</span>
                      {ctx.approvalTab === 'history' && (
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-size-badge ${approvalStatusStyle(item.status)}`}
                        >
                          {approvalStatusText(item.status, t)}
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-size-label text-master-ink-faint">
                      {ctx.approvalTab === 'pending' ? (
                        <>
                          {impactSummary(item.impactSnapshot, t)}
                          {item.expiresAt
                            ? ` · ${t('dueConfirm', { time: formatMoment(item.expiresAt, t) })}`
                            : ''}
                        </>
                      ) : (
                        <>
                          {approvalStatusText(item.status, t)}
                          {when ? ` · ${formatMoment(when, t)}` : ''}
                          {item.expiresAt && item.status === 'expired'
                            ? ` · ${t('originallyDue', { time: formatMoment(item.expiresAt, t) })}`
                            : ''}
                        </>
                      )}
                    </p>
                    {item.reason && (
                      <p className="mt-0.5 truncate text-size-caption text-master-ink-faint">
                        {t('itemReason', { reason: stripInternalIds(item.reason) })}
                      </p>
                    )}
                  </div>
                  {ctx.approvalTab === 'pending' && (
                    <Button size="auto"
                      variant="bare"
                      type="button"
                      onClick={() => {
                        ctx.setApproval(item)
                      }}
                      className="rounded-md border border-line-container bg-master-surface px-3 py-1.5 text-size-label text-master-ink-muted transition hover:bg-master-soft-3"
                    >
                      {t('goConfirm')}
                    </Button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}

/** 智能体详情抽屉：编号/版本/工具/最近更新 + 历史版本。 */
