// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Input, Button } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { cn } from '@/lib/utils'
import type { SpecEventAudit } from '@/gen-ui/spec/events'
import { formatMetaTime, SPEC_SOURCE_KEYS } from '../gen-ui-shared'
import { Tooltip } from '@/components/feedback'

export interface AuditVerifyState {
  status: 'idle' | 'checking' | 'valid' | 'invalid'
  message: string
}

interface SpecAuditPanelProps {
  audit?: SpecEventAudit
  isLoading: boolean
  isError: boolean
  errorMessage?: string
  filter: string
  onFilterChange: (value: string) => void
  onExport: () => void
  onExportAll: () => void
  verify: AuditVerifyState
  onVerify: (file: File) => void
  reconciling: boolean
  onReconcile: () => void
}

const BAD_INTEGRITY = [
  'chain_broken',
  'signature_invalid',
  'signature_missing',
  'anchor_mismatch',
  'ledger_missing',
  'ledger_corrupt',
  'ledger_ahead',
  'ledger_behind',
  'ledger_mismatch',
]

export function SpecAuditPanel({
  audit,
  isLoading,
  isError,
  errorMessage,
  filter,
  onFilterChange,
  onExport,
  onExportAll,
  verify,
  onVerify,
  reconciling,
  onReconcile,
}: SpecAuditPanelProps) {
  const t = useTranslations('genUiPanels')
  const locale = useLocale()
  const filteredEvents = React.useMemo(() => {
    const list = audit?.list ?? []
    const query = filter.trim().toLowerCase()
    if (!query) return list
    return list.filter((event) =>
      [event.actorName, event.action, event.source, event.model, event.instruction, event.note]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(query),
    )
  }, [audit, filter])

  const integrity = audit?.integrity

  return (
    <div data-testid="gen-ui-audit-panel" className="space-y-2 rounded-xl p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-label font-medium">
          {audit
            ? t('auditTitleCount', { shown: filteredEvents.length, total: audit.list.length })
            : t('auditTitle')}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            data-testid="gen-ui-audit-filter"
            value={filter}
            onChange={(event) => onFilterChange(event.target.value)}
            placeholder={t('auditFilterPlaceholder')}
            wrapperClassName="w-40"
          />
          <Button
            variant="outline"
            type="button"
            data-testid="gen-ui-audit-export"
            className="rounded-md border border-line-container px-2 py-1 text-size-caption text-muted-foreground hover:bg-muted disabled:opacity-50"
            disabled={!audit}
            onClick={onExport}
          >
            {t('exportJson')}
          </Button>
          <Button
            variant="outline"
            type="button"
            data-testid="gen-ui-audit-export-all"
            className="rounded-md border border-line-container px-2 py-1 text-size-caption text-muted-foreground hover:bg-muted"
            onClick={onExportAll}
          >
            {t('exportAll')}
          </Button>
          <label className="cursor-pointer rounded border border-line-container px-2 py-1 text-size-caption text-muted-foreground hover:bg-muted">
            <Input
              data-testid="gen-ui-audit-verify-import"
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (file) onVerify(file)
              }}
            />
            {t('verifyExport')}
          </label>
          <a
            data-testid="gen-ui-public-verify-link"
            href="/gen-ui-audit-verify"
            target="_blank"
            rel="noreferrer"
            className="rounded border border-line-container px-2 py-1 text-size-caption text-muted-foreground hover:bg-muted"
          >
            {t('publicVerify')}
          </a>
          {verify.status !== 'idle' && (
            <span
              data-testid="gen-ui-audit-verify-status"
              className={cn(
                'text-size-caption',
                verify.status === 'valid'
                  ? 'text-emerald-700'
                  : verify.status === 'invalid'
                    ? 'text-red-600'
                    : 'text-muted-foreground',
              )}
            >
              {verify.message}
            </span>
          )}
          <span className="text-size-caption text-muted-foreground">{t('auditChainHint')}</span>
        </div>
      </div>

      {integrity && (
        <div
          data-testid="gen-ui-audit-integrity"
          className={cn(
            'rounded-md border border-line-container px-2 py-1.5 text-size-caption',
            integrity.status === 'ok'
              ? 'bg-emerald-50 text-emerald-700'
              : BAD_INTEGRITY.includes(integrity.status)
                ? 'border-line-danger bg-red-50 text-red-700'
                : 'bg-amber-50 text-amber-700',
          )}
        >
          <span className="font-medium">
            {integrity.status === 'ok'
              ? t('integrityOk')
              : BAD_INTEGRITY.includes(integrity.status)
                ? t('integrityBad')
                : t('integrityReview')}
          </span>
          {' · '}
          {integrity.message}
          {integrity.windowStart ? ` · ${t('windowStart', { start: integrity.windowStart })}` : ''}
          {` · ${t('signedUnsigned', { signed: integrity.signedEvents, unsigned: integrity.unsignedEvents })}`}
        </div>
      )}

      {integrity && (integrity.status === 'missing' || integrity.status === 'stale') ? (
        <Button size="auto"
          variant="bare"
          type="button"
          data-testid="gen-ui-audit-reconcile"
          className="rounded-md bg-amber-50 px-2 py-1 text-size-caption text-amber-800 hover:bg-amber-100 disabled:opacity-50"
          disabled={reconciling}
          onClick={onReconcile}
        >
          {reconciling ? t('reconciling') : t('reconcileAudit')}
        </Button>
      ) : null}

      {isLoading ? (
        <p className="text-size-caption text-muted-foreground">{t('loadingAuditEvents')}</p>
      ) : isError ? (
        <p className="text-size-caption text-destructive">
          {t('auditReadFailed', { error: errorMessage ?? '' })}
        </p>
      ) : audit ? (
        filteredEvents.length > 0 ? (
          <ul className="max-h-44 space-y-1 overflow-y-auto pr-1">
            {filteredEvents.map((event) => (
              <li
                key={event.version}
                data-testid={`gen-ui-audit-entry-${event.version}`}
                className="rounded-md border border-line-container px-2 py-1.5 text-size-caption"
              >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-mono text-muted-foreground">#{event.version}</span>
                  <span className="font-medium">
                    {event.action === 'rollback'
                      ? t('actionRollback')
                      : event.action === 'reconcile'
                        ? t('actionReconcile')
                        : t('actionPublish')}
                  </span>
                  <span className="rounded-md bg-muted px-1.5 py-0.5 text-size-badge text-muted-foreground">
                    {t(SPEC_SOURCE_KEYS[event.source])}
                  </span>
                  <span
                    className={cn(
                      'rounded px-1.5 py-0.5 text-size-badge',
                      event.signature
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-muted text-muted-foreground',
                    )}
                  >
                    {event.signature ? t('signed') : t('unsigned')}
                  </span>
                  <span className="text-muted-foreground">
                    {event.actorName} · {formatMetaTime(event.at, locale)}
                  </span>
                </div>
                {(event.instruction || event.note) && (
                  <Tooltip content={event.instruction || event.note || ''}>
                    <div className="mt-0.5 truncate text-muted-foreground">
                      {event.instruction || event.note}
                    </div>
                  </Tooltip>
                )}
                <div className="mt-0.5 font-mono text-size-badge text-muted-foreground">
                  {t('contentHash', { hash: event.specHash.slice(0, 12), bytes: event.specBytes })}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-size-caption text-muted-foreground">{t('noMatchingAudit')}</p>
        )
      ) : (
        <p className="text-size-caption text-muted-foreground">{t('noServerEvents')}</p>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
