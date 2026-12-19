// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 总管操作记录取数（2026-12-20，对齐 Web 的 MasterOperationLogDialog）。
 *
 * 与 Web 同源打 GET /api/master/audit：当前登录用户对智能体做过的
 * 新增、修改、启停、删除、恢复与回滚，全部来自服务端审计链，换设备也能查到。
 * 抽屉关着不发请求；切换类别或点刷新重读第一页，翻更多按页去重追加。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type {
  MasterAuditFilterKey,
  MasterServerAuditEntry,
  MasterServerAuditPayload,
} from '@ihui/shared/master'
import type { MasterRequest } from './master-chat-types'

const PAGE_SIZE = 20

function auditUrl(category: MasterAuditFilterKey, page: number): string {
  return `/api/master/audit?category=${encodeURIComponent(category)}&page=${page}&pageSize=${PAGE_SIZE}`
}

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message
  return fallback
}

export interface MasterOperationLogState {
  entries: MasterServerAuditEntry[]
  total: number
  loading: boolean
  loadingMore: boolean
  error: string
  refresh: () => void
  loadMore: () => void
}

export function useMasterOperationLog({
  request,
  open,
  category,
}: {
  request?: MasterRequest
  open: boolean
  category: MasterAuditFilterKey
}): MasterOperationLogState {
  const [entries, setEntries] = useState<MasterServerAuditEntry[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [refreshTick, setRefreshTick] = useState(0)
  const seqRef = useRef(0)

  useEffect(() => {
    if (!open || !request) return
    const seq = ++seqRef.current
    setLoading(true)
    setLoadingMore(false)
    setError('')
    request<MasterServerAuditPayload>(auditUrl(category, 1), { method: 'GET' })
      .then((res) => {
        if (seq !== seqRef.current) return
        if (!res.success || !res.data) {
          setEntries([])
          setTotal(0)
          setError(res.message || '操作记录读取失败')
          return
        }
        setEntries(Array.isArray(res.data.list) ? res.data.list : [])
        setTotal(typeof res.data.total === 'number' ? res.data.total : 0)
        setPage(1)
      })
      .catch((err) => {
        if (seq !== seqRef.current) return
        setEntries([])
        setTotal(0)
        setError(errorMessage(err, '操作记录读取失败'))
      })
      .finally(() => {
        if (seq === seqRef.current) setLoading(false)
      })
  }, [open, request, category, refreshTick])

  const loadMore = useCallback(() => {
    if (!request || loading || loadingMore || entries.length >= total) return
    const nextPage = page + 1
    const seq = ++seqRef.current
    setLoadingMore(true)
    request<MasterServerAuditPayload>(auditUrl(category, nextPage), { method: 'GET' })
      .then((res) => {
        if (seq !== seqRef.current) return
        if (!res.success || !res.data) {
          setError(res.message || '更多操作记录读取失败')
          return
        }
        const known = new Set(entries.map((entry) => entry.id))
        const fresh = (Array.isArray(res.data.list) ? res.data.list : []).filter(
          (entry) => !known.has(entry.id),
        )
        setEntries((previous) => [...previous, ...fresh])
        setTotal(typeof res.data.total === 'number' ? res.data.total : total)
        setPage(nextPage)
      })
      .catch((err) => {
        if (seq !== seqRef.current) return
        setError(errorMessage(err, '更多操作记录读取失败'))
      })
      .finally(() => {
        if (seq === seqRef.current) setLoadingMore(false)
      })
  }, [request, loading, loadingMore, entries, total, page, category])

  const refresh = useCallback(() => {
    setRefreshTick((tick) => tick + 1)
  }, [])

  return { entries, total, loading, loadingMore, error, refresh, loadMore }
}
