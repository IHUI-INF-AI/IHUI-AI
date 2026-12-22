// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useSyncExternalStore } from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { ScrollText, X } from 'lucide-react'

import { formatMonthDayTime } from '@/lib/format'
import {
  clearMasterAuditLog,
  getMasterAuditSnapshot,
  subscribeMasterAudit,
  type MasterAuditEntry,
} from './master-audit-log'
import { useMasterLayerEscape } from './use-master-layer-escape'

const SHELL = 'fixed inset-0 z-modal flex items-center justify-center bg-black/25 p-4'
const PANEL =
  'flex max-h-[80vh] w-full max-w-[440px] flex-col rounded-xl bg-master-canvas p-3 shadow-elevation-lg'

function toneDot(tone: MasterAuditEntry['tone']): string {
  if (tone === 'danger') return 'bg-master-red'
  if (tone === 'success') return 'bg-master-green'
  return 'bg-master-ink-faint'
}

export function MasterAuditDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const entries = useSyncExternalStore(subscribeMasterAudit, getMasterAuditSnapshot, () => [])
  useMasterLayerEscape(open, 'master-audit-dialog', onClose)
  if (!open) return null
  return (
    <div className={SHELL} role="dialog" aria-modal="true" aria-label="操作记录" onClick={onClose}>
      <div className={PANEL} onClick={(event) => event.stopPropagation()}>
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-body font-medium text-master-ink">
            <ScrollText className="h-4 w-4 text-master-ink-muted" aria-hidden />
            操作记录
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭操作记录"
            className="flex h-7 w-7 items-center justify-center rounded-md text-master-ink-muted hover:bg-master-soft"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <p className="mb-2 px-1 text-size-caption text-master-ink-subtle">
          最近 50 条删除、批量启停、恢复与记忆清理记录，只保存在这台设备的浏览器里。
        </p>
        {entries.length === 0 ? (
          <div className="rounded-lg bg-master-soft px-3 py-5 text-center text-size-label text-master-ink-muted">
            还没有操作记录。删除、批量启停或清理记忆后，会在这里留一条凭据。
          </div>
        ) : (
          <>
            <ul
              className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5"
              data-testid="master-audit-list"
            >
              {entries.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-start gap-2 rounded-lg bg-master-soft px-2.5 py-2 text-size-caption"
                >
                  <span
                    aria-hidden
                    className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${toneDot(entry.tone)}`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-master-ink">{entry.action}</p>
                    {entry.detail ? (
                      <p className="mt-0.5 break-words text-master-ink-muted">{entry.detail}</p>
                    ) : null}
                  </div>
                  <time
                    className="shrink-0 text-size-badge tabular-nums text-master-ink-faint"
                    dateTime={new Date(entry.at).toISOString()}
                  >
                    {formatMonthDayTime(entry.at)}
                  </time>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex justify-end">
              <RowDeleteButton
                variant="tertiary"
                size="2xs"
                type="button"
                onClick={() => clearMasterAuditLog()}
                className="gap-1 text-master-ink-muted"
                tone="default"
                iconClassName="h-3 w-3"
                iconProps={{ 'aria-hidden': true }}
              >
                清空记录
              </RowDeleteButton>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
