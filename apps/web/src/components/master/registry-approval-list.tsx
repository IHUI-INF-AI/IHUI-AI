// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 审批收件箱：待确认 / 已处理两档，含过期提示与「加载更多」。
 * 从 registry-console-views.tsx 原样搬出（2026-12-10 O76 收口）。
 */
'use client'

import { RefreshCw } from 'lucide-react'

import { stripInternalIds } from './master-utils'
import { MasterInlineNotice } from './master-inline-notice'
import type { RegistryConsoleData } from './registry-console-data'
import {
  approvalStatusStyle,
  approvalStatusText,
  formatMoment,
  formatWhen,
  impactSummary,
} from './registry-console-shared'
import { TapTarget, Button } from '@ihui/ui-react'

export function RegistryApprovalList({ ctx }: { ctx: RegistryConsoleData }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-wrap items-end justify-between gap-3 px-7 py-5">
        <div>
          <h2 className="text-size-headline font-semibold leading-8 text-master-ink">
            {ctx.approvalTab === 'pending' ? '待你确认' : '已处理'}
          </h2>
          <p className="mt-1 text-size-label text-master-ink-subtle">
            {ctx.approvalTab === 'pending'
              ? '删除前，需要你点一下头；也可以直接拒绝。'
              : '已经批准、拒绝或收起的申请，留在这里回看。'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center gap-0.5 rounded-md bg-master-surface p-0.5"
            role="tablist"
            aria-label="审批记录"
          >
            <Button
              variant="bare"
              type="button"
              role="tab"
              aria-selected={ctx.approvalTab === 'pending'}
              onClick={() => ctx.switchApprovalTab('pending')}
              className={`h-auto inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-size-caption transition ${
                ctx.approvalTab === 'pending'
                  ? 'bg-master-soft-3 text-master-ink-muted'
                  : 'text-master-ink-subtle hover:bg-master-canvas'
              }`}
            >
              待你确认
              {ctx.pendingApprovalCount > 0 && (
                <span className="rounded bg-master-gold-soft px-1 text-size-badge text-master-gold">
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
              已处理
            </TapTarget>
          </div>
          <Button
            variant="bare"
            type="button"
            onClick={() => void ctx.reload()}
            disabled={ctx.loading}
            className="h-auto inline-flex items-center gap-1.5 rounded-md border border-stroke-default bg-master-surface px-3 py-2 text-size-label text-master-ink-muted transition hover:bg-master-soft-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${ctx.loading ? 'animate-spin' : ''}`} />
            刷新
          </Button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-7 py-5">
        {((ctx.approvalTab === 'pending' && ctx.expiredApprovalCount > 0) ||
          (ctx.approvals.length > 0 && ctx.approvalApiCount < ctx.approvalTotal)) && (
          <MasterInlineNotice
            tone="warning"
            className="mb-3"
            action={
              ctx.approvalApiCount < ctx.approvalTotal ? (
                <Button
                  variant="bare"
                  type="button"
                  onClick={() => ctx.setApprovalLimit(ctx.approvalLimit + 20)}
                  className="h-auto rounded-md border border-stroke-warning-soft bg-master-surface px-2 py-1 text-size-caption text-master-gold"
                >
                  加载更多
                </Button>
              ) : undefined
            }
          >
            <span>
              {ctx.approvalTab === 'pending' && ctx.expiredApprovalCount > 0
                ? `已自动隐藏 ${ctx.expiredApprovalCount} 条过期审批。`
                : ctx.approvalTab === 'pending'
                  ? '还有更多待确认记录。'
                  : `共 ${ctx.approvalTotal} 条已处理记录。`}
              {ctx.approvalApiCount < ctx.approvalTotal
                ? ` 当前显示 ${ctx.approvalApiCount}/${ctx.approvalTotal} 条。`
                : ''}
            </span>
          </MasterInlineNotice>
        )}
        {ctx.approvals.length === 0 ? (
          <p className="rounded-lg border border-stroke-subtle bg-master-canvas py-14 text-center text-size-label text-master-ink-faint">
            {ctx.approvalTab === 'pending'
              ? '没有待确认。删除申请会出现在这里，过期后会自动收起。'
              : '还没有处理记录。批准、拒绝或过期的申请会留在这里。'}
          </p>
        ) : (
          <ul className="space-y-2">
            {ctx.approvals.map((item) => {
              const when = item.decidedAt || item.consumedAt || item.requestedAt
              return (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stroke-subtle bg-master-canvas px-4 py-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-size-body font-medium text-master-ink-muted">
                      <span className="min-w-0 break-words">删除「{ctx.approvalName(item)}」</span>
                      {ctx.approvalTab === 'history' && (
                        <span
                          className={`rounded px-1.5 py-0.5 text-size-badge ${approvalStatusStyle(item.status)}`}
                        >
                          {approvalStatusText(item.status)}
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-size-label text-master-ink-faint">
                      {ctx.approvalTab === 'pending' ? (
                        <>
                          {impactSummary(item.impactSnapshot)}
                          {item.expiresAt ? ` · ${formatWhen(item.expiresAt)}确认` : ''}
                        </>
                      ) : (
                        <>
                          {approvalStatusText(item.status)}
                          {when ? ` · ${formatMoment(when)}` : ''}
                          {item.expiresAt && item.status === 'expired'
                            ? ` · 原定 ${formatWhen(item.expiresAt)}确认`
                            : ''}
                        </>
                      )}
                    </p>
                    {item.reason && (
                      <p className="mt-0.5 truncate text-size-caption text-master-ink-faint">
                        原因：{stripInternalIds(item.reason)}
                      </p>
                    )}
                  </div>
                  {ctx.approvalTab === 'pending' && (
                    <Button
                      variant="bare"
                      type="button"
                      onClick={() => {
                        ctx.setApproval(item)
                      }}
                      className="h-auto rounded-md border border-stroke-default bg-master-surface px-3 py-1.5 text-size-label text-master-ink-muted transition hover:bg-master-soft-3"
                    >
                      去确认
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
