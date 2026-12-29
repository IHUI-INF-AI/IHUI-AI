// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管操作记录（服务端审计链版，2026-12-20）。
 *
 * 数据来自 GET /api/master/audit：当前登录用户对智能体做过的
 * 新增、修改、启停、删除、恢复与回滚，全部来自 audit_logs_chain，换设备也能查到。
 * 只读展示；弹层统一走 useMasterOverlayTrap（Tab 圈定 / Esc 只退自己 / 关闭还焦点）。
 */
import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { LogIn, RefreshCw, ScrollText, X } from 'lucide-react'

import { Button } from '@ihui/ui-react'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { cn } from '@/lib/utils'
import { describeMasterError } from './master-error-text'
import { MASTER_FOCUS_RING } from './master-form-fields'
import { MasterInlineNotice } from './master-inline-notice'
import { masterApi } from './master-api'
import { MasterOperationLogFilters } from './MasterOperationLogFilters'
import { MasterOperationLogList } from './MasterOperationLogList'
import type {
  MasterAuditFilterKey,
  MasterServerAuditEntry,
  MasterServerAuditPayload,
} from './master-operation-log-model'
import { useMasterOverlayTrap } from './use-master-overlay-trap'

const SHELL = 'fixed inset-0 z-modal flex items-center justify-center p-4'
const PANEL =
  'relative flex max-h-full w-full max-w-[560px] flex-col rounded-xl bg-master-canvas p-3 shadow-elevation-lg outline-none'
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
  guest = false,
}: {
  open: boolean
  onClose: () => void
  /** 未登录访客不读服务端审计链，直接给登录出口，避免拿 401 当空记录展示。 */
  guest?: boolean
}) {
  const t = useTranslations('masterCockpit')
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
    if (!open || guest) return
    const seq = ++requestSeq.current
    setLoading(true)
    setLoadingMore(false)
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
        setError(describeMasterError(err, t('auditLoadFailed')))
      })
      .finally(() => {
        if (seq === requestSeq.current) setLoading(false)
      })
  }, [open, guest, filter, refreshTick])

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
      setError(describeMasterError(err, t('auditMoreLoadFailed')))
    } finally {
      setLoadingMore(false)
    }
  }

  if (!open) return null

  return (
    <div className={SHELL}>
      <Button
        variant="bare"
        size="auto"
        type="button"
        tabIndex={-1}
        aria-label={t('auditBackdropAria')}
        className="absolute inset-0 rounded-none bg-black/25"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={t('auditTitle')}
        tabIndex={-1}
        className={PANEL}
      >
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-body font-medium text-master-ink">
            <ScrollText className="h-4 w-4 text-master-ink-muted" aria-hidden />
            {t('auditTitle')}
          </span>
          <div className="flex items-center gap-1">
            {guest ? null : (
              <Button
                size="icon-xs"
                variant="bare"
                type="button"
                onClick={() => setRefreshTick((tick) => tick + 1)}
                disabled={loading}
                aria-label={t('auditRefreshAria')}
                className={cn(
                  'flex items-center justify-center rounded-md text-master-ink-muted hover:bg-master-soft disabled:opacity-50',
                  MASTER_FOCUS_RING,
                )}
              >
                <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} aria-hidden />
              </Button>
            )}
            <Button
              size="icon-xs"
              variant="bare"
              type="button"
              onClick={onClose}
              aria-label={t('auditCloseAria')}
              className={cn(
                'flex items-center justify-center rounded-md text-master-ink-muted hover:bg-master-soft',
                MASTER_FOCUS_RING,
              )}
            >
              <X className="h-4 w-4" aria-hidden />
            </Button>
          </div>
        </div>
        <p className="mb-2 px-1 text-size-caption text-master-ink-subtle">{t('auditDesc')}</p>

        {guest ? (
          <div className="rounded-lg bg-master-soft px-3 py-5 text-center text-size-label text-master-ink-muted">
            <p>{t('auditGuestDesc')}</p>
            <Button
              size="xs"
              type="button"
              onClick={() => openLoginDialogOnce('/master')}
              className="mt-2 gap-1"
            >
              <LogIn className="h-3 w-3" aria-hidden />
              {t('auditGuestLogin')}
            </Button>
          </div>
        ) : (
          <>
            <MasterOperationLogFilters value={filter} onChange={setFilter} />

            {error ? (
              <MasterInlineNotice
                tone="error"
                testId="master-operation-log-error"
                action={
                  <Button
                    variant="bare"
                    type="button"
                    onClick={() => setRefreshTick((tick) => tick + 1)}
                    className={cn(
                      'rounded-md px-2 py-1 text-size-caption font-medium',
                      MASTER_FOCUS_RING,
                    )}
                  >
                    {t('auditRetry')}
                  </Button>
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
                {t('auditLoading')}
              </div>
            ) : entries.length === 0 ? (
              <div className="rounded-lg bg-master-soft px-3 py-5 text-center text-size-label text-master-ink-muted">
                {error
                  ? t('auditEmptyError')
                  : filter === 'all'
                    ? t('auditEmptyAll')
                    : t('auditEmptyFiltered')}
              </div>
            ) : (
              <MasterOperationLogList
                entries={entries}
                total={total}
                loadingMore={loadingMore}
                onLoadMore={() => void loadMore()}
              />
            )}
          </>
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
