// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { MASTER_FOCUS_RING } from './master-form-fields'
import {
  MASTER_AUDIT_FILTERS,
  auditFilterLabel,
  type MasterAuditFilterKey,
} from './master-operation-log-model'
import { Button } from '@ihui/ui-react'

/** 操作记录弹层的类别筛选条：六个固定类别，单选用 aria-pressed 表达。 */
export function MasterOperationLogFilters({
  value,
  onChange,
}: {
  value: MasterAuditFilterKey
  onChange: (next: MasterAuditFilterKey) => void
}) {
  const t = useTranslations('masterCockpit')
  const rootT = useTranslations()
  return (
    <div
      className="mb-2 flex flex-wrap gap-1 px-0.5"
      role="group"
      aria-label={t('auditFilterAria')}
    >
      {MASTER_AUDIT_FILTERS.map((item) => {
        const active = value === item.key
        return (
          <Button
            variant="bare"
            key={item.key}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(item.key)}
            className={cn(
              'rounded-md px-2 py-1 text-size-caption transition',
              active
                ? 'bg-master-ink font-medium text-master-ink-foreground'
                : 'bg-master-soft text-master-ink-muted hover:text-master-ink',
              MASTER_FOCUS_RING,
            )}
          >
            {auditFilterLabel(item.key, rootT)}
          </Button>
        )
      })}
    </div>
  )
}
