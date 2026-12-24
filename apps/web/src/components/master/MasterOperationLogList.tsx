// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import {
  auditActionLabel,
  auditActionTone,
  formatMasterAuditTime,
  summarizeMasterAudit,
  type MasterAuditTone,
  type MasterServerAuditEntry,
} from './master-operation-log-model'

const TONE_DOT: Record<MasterAuditTone, string> = {
  success: 'bg-master-green',
  warning: 'bg-master-gold',
  danger: 'bg-master-red',
  neutral: 'bg-master-ink-faint',
}

/** 操作记录列表：逐条动作 + 版本/说明摘要 + 时间，底部显示总数与加载更多。 */
export function MasterOperationLogList({
  entries,
  total,
  loadingMore,
  onLoadMore,
}: {
  entries: MasterServerAuditEntry[]
  total: number
  loadingMore: boolean
  onLoadMore: () => void
}) {
  const t = useTranslations('masterCockpit')
  const remaining = Math.max(0, total - entries.length)
  return (
    <>
      <ul
        className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5"
        data-testid="master-operation-log-list"
        aria-label={t('auditListAria')}
      >
        {entries.map((entry) => {
          const detail = summarizeMasterAudit(entry)
          return (
            <li
              key={entry.id}
              data-testid="master-operation-log-item"
              className="flex items-start gap-2 rounded-lg bg-master-soft px-2.5 py-2 text-size-caption"
            >
              <span
                aria-hidden
                className={cn(
                  'mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full',
                  TONE_DOT[auditActionTone(entry.action)],
                )}
              />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-master-ink">
                  {auditActionLabel(entry.action)}
                  {entry.agentName ? ` · ${entry.agentName}` : ''}
                </p>
                {detail ? (
                  <p className="mt-0.5 break-words text-master-ink-muted">{detail}</p>
                ) : null}
              </div>
              <time
                className="shrink-0 text-size-badge tabular-nums text-master-ink-faint"
                dateTime={entry.timestamp}
              >
                {formatMasterAuditTime(entry.timestamp)}
              </time>
            </li>
          )
        })}
      </ul>
      <div className="mt-2 flex items-center justify-between gap-2 px-1">
        <span className="text-size-badge text-master-ink-faint">
          {t('auditCount', { total, shown: entries.length })}
        </span>
        {remaining > 0 ? (
          <Button
            variant="tertiary"
            size="2xs"
            type="button"
            onClick={onLoadMore}
            disabled={loadingMore}
          >
            {loadingMore ? t('auditLoadingMore') : t('auditLoadMore', { count: remaining })}
          </Button>
        ) : null}
      </div>
    </>
  )
}