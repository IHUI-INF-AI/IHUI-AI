// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 总管操作记录取数（2026-12-20，对齐 Web 的 MasterOperationLogDialog）。
 *
 * 与 Web 同源打 GET /api/master/audit：当前登录用户对智能体做过的
 * 新增、修改、启停、删除、恢复与回滚，全部来自服务端审计链，换设备也能查到。
 * 抽屉关着不发请求；切换类别或点刷新重读第一页，翻更多按页去重追加。
 * 分页状态统一走共享 usePaginatedList，不再自建状态机。
 */
import { useCallback } from 'react'
import { usePaginatedList } from '@ihui/shared/hooks/use-paginated-list'
import { errorMessageWithFallback } from '@ihui/shared/utils/error-messages'
import type {
  MasterAuditFilterKey,
  MasterServerAuditEntry,
  MasterServerAuditPayload,
} from '@ihui/shared/master'
import type { MasterRequest } from './master-chat-types'
import { useMasterT } from './master-i18n'

const PAGE_SIZE = 20

function auditUrl(category: MasterAuditFilterKey, page: number, pageSize: number): string {
  return `/api/master/audit?category=${encodeURIComponent(category)}&page=${page}&pageSize=${pageSize}`
}

interface MasterOperationLogState {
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
  const t = useMasterT()
  const fetchPage = useCallback(
    async ({ page, pageSize }: { page: number; pageSize: number }) => {
      if (!open || !request) {
        return { success: true as const, data: { list: [], total: 0 } }
      }
      try {
        const res = await request<MasterServerAuditPayload>(auditUrl(category, page, pageSize), {
          method: 'GET',
        })
        if (!res.success || !res.data) {
          return { success: false as const, error: res.message || t('master.operationLog.readFailed') }
        }
        const list = Array.isArray(res.data.list) ? res.data.list : []
        const total = typeof res.data.total === 'number' ? res.data.total : list.length
        return { success: true as const, data: { list, total } }
      } catch (error) {
        return {
          success: false as const,
          error: errorMessageWithFallback(error, t('master.operationLog.readFailed')),
        }
      }
    },
    [open, request, category, t],
  )

  const paged = usePaginatedList<MasterServerAuditEntry>(fetchPage, PAGE_SIZE, {
    dedupeBy: (entry) => entry.id,
  })

  return {
    entries: paged.items,
    total: paged.total,
    loading: paged.loading || paged.refreshing,
    loadingMore: paged.loadingMore,
    error: paged.error,
    refresh: paged.refresh,
    loadMore: paged.loadMore,
  }
}