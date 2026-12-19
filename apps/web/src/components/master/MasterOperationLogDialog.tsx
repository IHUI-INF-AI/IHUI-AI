// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

/**
 * 总管操作记录（服务端审计链版，2026-12-20）。
 *
 * 数据来自 GET /api/master/audit：当前登录用户对智能体做过的
 * 新增、修改、启停、删除、恢复与回滚，全部来自 audit_logs_chain，换设备也能查到。
 * 只读展示；弹层统一走 useMasterOverlayTrap（Tab 圈定 / Esc 只退自己 / 关闭还焦点）。
 */
import { useEffect, useRef, useState } from 'react'
import { RefreshCw, ScrollText, X } from 'lucide-react'

import { Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { describeMasterError } from './master-error-text'
import { MASTER_FOCUS_RING } from './master-form-fields'
import { MasterInlineNotice } from './master-inline-notice'
import { masterApi } from './master-api'
import {
  auditActionLabel,
  auditActionTone,
  formatMasterAuditTime,
  MASTER_AUDIT_FILTERS,
  summarizeMasterAudit,
  type MasterAuditFilterKey,
  type MasterAuditTone,
  type MasterServerAuditEntry,
  type MasterServerAuditPayload,
} from './master-operation-log-model'
import { useMasterOverlayTrap } from './use-master-overlay-trap'

const SHELL = 'fixed inset-0 z-modal flex items-center justify-center p-4'
const PANEL =
  'relative flex max-h-[80vh] w-full max-w-[560px] flex-col rounded-xl bg-master-canvas p-3 shadow-elevation-lg outline-none'
const TONE_DOT: Record<MasterAuditTone, string> = {
  success: 'bg-master-green',
  warning: 'bg-master-gold',
  danger: 'bg-master-red',
  neutral: 'bg-master-ink-faint',
}
const PAGE_SIZE = 20

function auditUrl(category: MasterAuditFilterKey, page: number): string {
  const params = new URLSearchParams({
    category,
    page: String(page),
    pageSize: String(PAGE_SIZE),
  })
  return `/api/master/audit?${params.toString()}`
}

export function MasterOperationLogDialog({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  const requestSeq = useRef(0)
  const [filter, setFilter] = useState<MasterAuditFilterKey>('all')
  const [entries, setEntries] = useState<MasterServerAuditEntry[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [refreshTick, setRefreshTick] = useState(0)

  useMasterOverlayTrap('master-operation-log-dialog', panelRef, onClose, undefined, open)

  useEffect(() => {
    if (!open) return
    const seq = ++requestSeq.current
    setLoading(true)
    setError('')
    masterApi<MasterServerAuditPayload>(auditUrl(filter, 1))
      .then((payload) => {
        if (seq !== requestSeq.current) return
        setEntries(Array.isArray(payload.list) ? payload.list : [])
        setTotal(typeof payload.total === 'number' ? payload.total : 0)
        setPage(1)
      })
      .catch((err) => {
        if (seq !== requestSeq.current) return
        setEntries([])
        setTotal(0)
        setError(describeMasterError(err, '操作记录读取失败'))
      })
      .finally(() => {
        if (seq === requestSeq.current) setLoading(false)
      })
  }, [open, filter, refreshTick])

  const loadMore = async () => {
    if (loading || loadingMore || entries.length >= total) return
    const nextPage = page + 1
    const seq = ++requestSeq.current
    setLoadingMore(true)
    try {
      const payload = await masterApi<MasterServerAuditPayload>(auditUrl(filter, nextPage))
      if (seq !== requestSeq.current) return
      const known = new Set(entries.map((entry) => entry.id))
      const more = (Array.isArray(payload.list) ? payload.list : []).filter(
        (entry) => !known.has(entry.id),
      )
      setEntries((previous) => [...previous, ...more])
      setTotal(typeof payload.total === 'number' ? payload.total : total)
      setPage(nextPage)
    } catch (err) {
      if (seq !== requestSeq.current) return
      setError(describeMasterError(err, '更多操作记录读取失败'))
    } finally {
      if (seq === requestSeq.current) setLoadingMore(false)
    }
  }

  if (!open) return null

  const remaining = Math.max(0, total - entries.length)

  return (
    <div className={SHELL}>
      <button
        type="button"
        tabIndex={-1}
        aria-label="关闭操作记录弹层背景"
        className="absolute inset-0 bg-black/25"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="操作记录"
        tabIndex={-1}
        className={PANEL}
      >
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-master-ink">
            <ScrollText className="h-4 w-4 text-master-ink-muted" aria-hidden />
            操作记录
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setRefreshTick((tick) => tick + 1)}
              disabled={loading}
              aria-label="刷新操作记录"
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-md text-master-ink-muted hover:bg-master-soft disabled:opacity-50',
                MASTER_FOCUS_RING,
              )}
            >
              <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} aria-hidden />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭操作记录"
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-md text-master-ink-muted hover:bg-master-soft',
                MASTER_FOCUS_RING,
              )}
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>
        <p className="mb-2 px-1 text-size-caption text-master-ink-subtle">
          你在总管里对智能体的新增、修改、启停、删除、恢复与回滚都会写入服务端审计链，换设备也能查到。
        </p>

        <div className="mb-2 flex flex-wrap gap-1 px-0.5" role="group" aria-label="按操作类别筛选">
          {MASTER_AUDIT_FILTERS.map((item) => {
            const active = filter === item.key
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(item.key)}
                className={cn(
                  'rounded-md px-2 py-1 text-size-caption transition',
                  active
                    ? 'bg-master-ink font-medium text-master-ink-foreground'
                    : 'bg-master-soft text-master-ink-muted hover:text-master-ink',
                  MASTER_FOCUS_RING,
                )}
              >
                {item.label}
              </button>
            )
          })}
        </div>

        {error ? (
          <MasterInlineNotice
            tone="error"
            testId="master-operation-log-error"
            action={
              <button
                type="button"
                onClick={() => setRefreshTick((tick) => tick + 1)}
                className={cn(
                  'rounded-md px-2 py-1 text-size-caption font-medium',
                  MASTER_FOCUS_RING,
                )}
              >
                重试
              </button>
            }
          >
            {error}
          </MasterInlineNotice>
        ) : null}

        {loading && entries.length === 0 ? (
          <div
            role="status"
            className="rounded-lg bg-master-soft px-3 py-5 text-center text-size-label text-master-ink-muted"
          >
            正在读取操作记录…
          </div>
        ) : entries.length === 0 ? (
          <div className="rounded-lg bg-master-soft px-3 py-5 text-center text-size-label text-master-ink-muted">
            {error
              ? '操作记录暂时没有读到，点上面的重试再试一次。'
              : filter === 'all'
                ? '还没有服务端操作记录。新增、修改、启停、删除或回滚智能体后，这里会留下带时间的凭据。'
                : '这个类别下还没有记录，换一个类别看看。'}
          </div>
        ) : (
          <>
            <ul
              className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5"
              data-testid="master-operation-log-list"
              aria-label="服务端操作记录列表"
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
                共 {total} 条，已显示 {entries.length} 条
              </span>
              {remaining > 0 ? (
                <Button
                  variant="tertiary"
                  size="2xs"
                  type="button"
                  onClick={() => void loadMore()}
                  disabled={loadingMore}
                >
                  {loadingMore ? '正在加载…' : `加载更多（还有 ${remaining} 条）`}
                </Button>
              ) : null}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
