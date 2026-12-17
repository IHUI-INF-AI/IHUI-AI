// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import type { SpecEventAudit } from '@/gen-ui/spec/events'
import { formatMetaTime, SPEC_SOURCE_LABEL } from '../gen-ui-shared'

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
    <div
      data-testid="gen-ui-audit-panel"
      className="space-y-2 rounded-xl border border-stroke-field p-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-label font-medium">
          变更审计
          {audit ? `（${filteredEvents.length}/${audit.list.length}）` : ''}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <input
            data-testid="gen-ui-audit-filter"
            type="search"
            value={filter}
            onChange={(event) => onFilterChange(event.target.value)}
            placeholder="筛选操作者/动作/指令"
            className="w-40 rounded-md border border-stroke-field bg-background px-2 py-1 text-size-caption outline-none focus:border-stroke-focus"
          />
          <Button
            variant="outline"
            type="button"
            data-testid="gen-ui-audit-export"
            className="rounded-md border border-stroke-field px-2 py-1 text-size-caption text-muted-foreground hover:bg-muted disabled:opacity-50"
            disabled={!audit}
            onClick={onExport}
          >
            导出 JSON
          </Button>
          <Button
            variant="outline"
            type="button"
            data-testid="gen-ui-audit-export-all"
            className="rounded-md border border-stroke-field px-2 py-1 text-size-caption text-muted-foreground hover:bg-muted"
            onClick={onExportAll}
          >
            导出全部
          </Button>
          <label className="cursor-pointer rounded border border-stroke-field px-2 py-1 text-size-caption text-muted-foreground hover:bg-muted">
            <input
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
            校验导出包
          </label>
          <a
            data-testid="gen-ui-public-verify-link"
            href="/gen-ui-audit-verify"
            target="_blank"
            rel="noreferrer"
            className="rounded border border-stroke-field px-2 py-1 text-size-caption text-muted-foreground hover:bg-muted"
          >
            公开验签页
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
          <span className="text-size-caption text-muted-foreground">
            服务端追加 · 操作者取登录会话 · 与生产内容 sha256 绑定 · HMAC 签名
          </span>
        </div>
      </div>

      {integrity && (
        <div
          data-testid="gen-ui-audit-integrity"
          className={cn(
            'rounded-md border border-stroke-default px-2 py-1.5 text-size-caption',
            integrity.status === 'ok'
              ? 'border-stroke-success bg-emerald-50 text-emerald-700'
              : BAD_INTEGRITY.includes(integrity.status)
                ? 'border-stroke-danger bg-red-50 text-red-700'
                : 'border-stroke-warning bg-amber-50 text-amber-700',
          )}
        >
          <span className="font-medium">
            {integrity.status === 'ok'
              ? '审计链通过'
              : BAD_INTEGRITY.includes(integrity.status)
                ? '审计异常'
                : '审计需复核'}
          </span>
          {' · '}
          {integrity.message}
          {integrity.windowStart ? ` · 窗口从 #${integrity.windowStart} 开始` : ''}
          {` · 已签名 ${integrity.signedEvents} / 未签名 ${integrity.unsignedEvents}`}
        </div>
      )}

      {integrity && (integrity.status === 'missing' || integrity.status === 'stale') ? (
        <Button
          variant="bare"
          type="button"
          data-testid="gen-ui-audit-reconcile"
          className="h-auto rounded-md border border-stroke-warning bg-amber-50 px-2 py-1 text-size-caption text-amber-800 hover:bg-amber-100 disabled:opacity-50"
          disabled={reconciling}
          onClick={onReconcile}
        >
          {reconciling ? '补记中…' : '补记审计（需人工确认生产内容）'}
        </Button>
      ) : null}

      {isLoading ? (
        <p className="text-size-caption text-muted-foreground">读取审计事件…</p>
      ) : isError ? (
        <p className="text-size-caption text-destructive">审计读取失败：{errorMessage}</p>
      ) : audit ? (
        filteredEvents.length > 0 ? (
          <ul className="max-h-44 space-y-1 overflow-y-auto pr-1">
            {filteredEvents.map((event) => (
              <li
                key={event.version}
                data-testid={`gen-ui-audit-entry-${event.version}`}
                className="rounded-md border border-stroke-field px-2 py-1.5 text-size-caption"
              >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-mono text-muted-foreground">#{event.version}</span>
                  <span className="font-medium">
                    {event.action === 'rollback'
                      ? '回滚'
                      : event.action === 'reconcile'
                        ? '补记'
                        : '发布'}
                  </span>
                  <span className="rounded bg-muted px-1.5 py-0.5 text-size-badge text-muted-foreground">
                    {SPEC_SOURCE_LABEL[event.source]}
                  </span>
                  <span
                    className={cn(
                      'rounded px-1.5 py-0.5 text-size-badge',
                      event.signature
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-muted text-muted-foreground',
                    )}
                  >
                    {event.signature ? '已签名' : '未签名'}
                  </span>
                  <span className="text-muted-foreground">
                    {event.actorName} · {formatMetaTime(event.at)}
                  </span>
                </div>
                {(event.instruction || event.note) && (
                  <div
                    className="mt-0.5 truncate text-muted-foreground"
                    title={event.instruction || event.note || ''}
                  >
                    {event.instruction || event.note}
                  </div>
                )}
                <div className="mt-0.5 font-mono text-size-badge text-muted-foreground">
                  内容哈希 {event.specHash.slice(0, 12)}… · {event.specBytes} B
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-size-caption text-muted-foreground">没有匹配的审计事件。</p>
        )
      ) : (
        <p className="text-size-caption text-muted-foreground">
          还没有服务端事件；下一次发布/回滚会写入。
        </p>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
