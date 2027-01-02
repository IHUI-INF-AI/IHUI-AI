// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { X } from 'lucide-react'

import { Loading, Button } from '@ihui/ui-react'
import { MasterButton } from './master-button'
import type { CreatedAgentsCtx } from './created-agents-data'

type HeaderT = (key: string, values?: Record<string, string | number>) => string

/** 批量动作名来自数据层的中文枚举，这里只做展示映射，不改数据口径。 */
function bulkLabelOf(action: string, t: HeaderT): string {
  return action === 'restore'
    ? t('bulkRestore')
    : action === 'disable'
      ? t('bulkDisable')
      : action === 'enable'
        ? t('bulkEnable')
        : action
}

/**
 * 勾选后的批量动作条（2026-12-19 拆分自 created-agents-header）。
 * 按勾选条目的当前状态分开展示（2026-12-18）：只勾了已停用的智能体时
 * 不能再只摆一个「停用所选」，要给出「启用所选」；混合勾选时两组按钮都在，
 * 各自动自己那一拨，不把不需要改状态的条目也送去接口。
 */
export function CreatedAgentsBulkBar({ ctx, t }: { ctx: CreatedAgentsCtx; t: HeaderT }) {
  if (ctx.selectedCount <= 0) return null
  const selectedItems = ctx.selectableDefinitions.filter((item) => ctx.selected.has(item.id))
  const activeSelectedCount = selectedItems.filter((item) => item.status === 'active').length
  const stoppedSelectedCount = selectedItems.length - activeSelectedCount
  return (
    <div className="shrink-0 px-[calc(var(--spacing-2xl)_+_var(--spacing-xs))] pt-4">
      <div className="flex flex-wrap items-center gap-2 rounded-md bg-master-soft-2 px-3 py-2 text-size-label text-master-ink-muted">
        <span>{t('selected', { count: ctx.selectedCount })}</span>
        {ctx.bulkBusy ? (
          <span className="inline-flex items-center gap-1.5">
            <Loading iconOnly size="md" className="h-3.5 w-3.5" />
            {t('processing', { done: ctx.bulkDone, total: ctx.selectedCount })}
          </span>
        ) : (
          <>
            {ctx.view === 'deleted' ? (
              <MasterButton
                size="caption"
                type="button"
                onClick={() => void ctx.bulkAction('restore')}
                className="py-1 text-master-ink hover:bg-master-soft-3"
              >
                {t('restoreSelected')}
              </MasterButton>
            ) : (
              <>
                {activeSelectedCount > 0 && (
                  <MasterButton
                    size="caption"
                    type="button"
                    onClick={() => void ctx.bulkAction('disable')}
                    className="py-1 text-master-ink hover:bg-master-soft-3"
                  >
                    {t('disableSelected')}
                  </MasterButton>
                )}
                {stoppedSelectedCount > 0 && (
                  <MasterButton
                    size="caption"
                    type="button"
                    onClick={() => void ctx.bulkAction('enable')}
                    className="py-1 text-master-ink hover:bg-master-soft-3"
                  >
                    {t('enableSelected')}
                  </MasterButton>
                )}
              </>
            )}
            <Button variant="ghost" size="auto" padX="2" padY="1"
              type="button"
              onClick={() => ctx.setSelected(new Set())}
              className="hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal rounded-md text-size-caption text-master-ink-subtle transition hover:bg-master-soft-3"
            >
              {t('clearSelection')}
            </Button>
          </>
        )}
        <span className="text-size-caption text-master-ink-faint">{t('bulkNote')}</span>
      </div>
    </div>
  )
}

/** 批量动作回执：逐条成败 + 失败重试 / 成功撤销（2026-12-19 拆分自 created-agents-header）。 */
export function CreatedAgentsBulkReceipt({ ctx, t }: { ctx: CreatedAgentsCtx; t: HeaderT }) {
  if (!ctx.bulkReceipt) return null
  const receipt = ctx.bulkReceipt
  const label = bulkLabelOf(receipt.action, t)
  return (
    <div className="shrink-0 px-[calc(var(--spacing-2xl)_+_var(--spacing-xs))] pt-4">
      <div
        data-testid="created-agents-bulk-receipt"
        className="rounded-md bg-master-canvas px-4 py-2.5 text-size-label text-master-ink-muted"
      >
        <div className="flex items-start gap-2">
          <p className="min-w-0 flex-1">
            {t('receiptTitle', { label, succeeded: receipt.succeeded })}
            {receipt.failed > 0
              ? t('receiptFailed', { failed: receipt.failed })
              : t('receiptAllDone')}
            {t('receiptTotal', { total: receipt.total })}
          </p>
          <Button
            variant="icon-muted"
            size="icon-xs"
            type="button"
            aria-label={t('closeReceipt')}
            onClick={() => ctx.setBulkReceipt(null)}
            className="shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
        <ul className="mt-1.5 space-y-1">
          {receipt.items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-baseline gap-x-1.5 text-size-caption">
              <span className="font-medium text-master-ink">{item.name}</span>
              <span className={item.ok ? 'text-master-green' : 'text-master-red'}>
                {item.ok
                  ? t('doneLabel', { label })
                  : t('failedLabel', {
                      label,
                      reason: item.reason || t('unknownReason'),
                    })}
              </span>
            </li>
          ))}
        </ul>
        {receipt.failed > 0 ? (
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <MasterButton
              size="caption"
              type="button"
              disabled={ctx.bulkBusy}
              onClick={() => void ctx.retryFailedBulk()}
            >
              {t('retryFailed', { count: receipt.failed })}
            </MasterButton>
            <p className="text-size-caption text-master-ink-faint">{t('retryHint')}</p>
          </div>
        ) : receipt.action !== 'restore' && receipt.undoable !== false ? (
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <MasterButton
              size="caption"
              type="button"
              disabled={ctx.bulkBusy}
              onClick={() => void ctx.undoLastBulk()}
            >
              {t('undo', { label, count: receipt.succeeded })}
            </MasterButton>
            <p className="text-size-caption text-master-ink-faint">{t('undoHint')}</p>
          </div>
        ) : null}
      </div>
    </div>
  )
}
