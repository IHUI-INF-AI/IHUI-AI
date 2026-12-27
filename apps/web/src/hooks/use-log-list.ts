// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'

import { useBatchMutation } from '@/hooks/use-batch-mutation'
import { toggleSetValue } from '@ihui/shared/utils/toggle-set'

/**
 * 日志类列表页的公共壳(2026-12-07 P2 首批)。
 *
 * 抽取自 6 个日志页里逐字重复的容器骨架:分页 state / 排序 state / 勾选 state /
 * URLSearchParams 拼装 / useQuery / 批量删除 / 清空。各页此前各写一遍(每页约 120 行),
 * 修一处分页边界要改 6 次 —— 这正是「同质化模板」的代价。
 *
 * 刻意不接管:
 * - 筛选条 JSX(每页字段不同,由 pages 自己的 XxxFilter 渲染)
 * - 表格列与详情抽屉(列定义差异大,继续用各自的 XxxTable / XxxDetailDialog)
 * - 权限位(HasPermi)与按钮文案
 */
interface LogSort {
  col: string
  dir: 'asc' | 'desc'
}

interface UseLogListOptions {
  /** 后端资源段,如 `/system/loginlog` */
  resource: string
  /** react-query 缓存键前两段,如 ['admin','login-logs'] */
  queryKey: readonly [string, string]
  pageSize: number
  initialSort: LogSort
  /** 已提交的检索条件(未提交的 draft 由页面自己持有);按 string 值读取 */
  applied: Readonly<object>
  /** applied 里哪些字段要进 query string */
  fields: readonly string[]
  /** 页面注入的 api 函数(保持各页原有的错误处理与 baseURL) */
  request: <T>(path: string, init?: { method?: string }) => Promise<T>
  /** 行主键 */
  getId: (row: unknown) => string
  messages: {
    deleteSuccess: string
    cleanSuccess: string
  }
}

interface LogListResult<T> {
  list: T[]
  total: number
  totalPages: number
  isLoading: boolean
  page: number
  setPage: React.Dispatch<React.SetStateAction<number>>
  sort: LogSort
  handleSort: (col: string) => void
  selected: Set<string>
  toggleAll: () => void
  toggleOne: (id: string) => void
  /** 整批替换选中集(表格受控选中用);批量操作仍读 selected 与 delMut */
  setSelected: (ids: string[]) => void
  delMut: ReturnType<typeof useBatchMutation>
  cleanMut: ReturnType<typeof useMutation<unknown, Error, void>>
  /** 导出用:全量条数 + 当前检索条件 */
  buildExportUrl: (extra?: Record<string, string>) => string
}

interface ListResp<T> {
  list?: T[]
  total?: number
}

export function useLogList<T>(options: UseLogListOptions): LogListResult<T> {
  const { resource, queryKey, pageSize, initialSort, applied, fields, request, getId, messages } =
    options
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [sort, setSort] = React.useState<LogSort>(initialSort)
  const [selected, setSelected] = React.useState<Set<string>>(new Set())
  const appliedMap = applied as Readonly<Record<string, string | undefined>>

  const params = React.useMemo(() => {
    const qs = new URLSearchParams()
    qs.set('page', String(page))
    qs.set('pageSize', String(pageSize))
    for (const field of fields) {
      const value = appliedMap[field]
      if (value) qs.set(field, value)
    }
    qs.set('orderByColumn', sort.col)
    qs.set('isAsc', sort.dir)
    return qs.toString()
  }, [page, pageSize, appliedMap, fields, sort])

  const { data, isLoading } = useQuery({
    queryKey: [...queryKey, params],
    queryFn: () => request<ListResp<T>>(`${resource}?${params}`),
  })

  const list = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  const delMut = useBatchMutation({
    endpoint: resource,
    method: 'DELETE',
    queryKey,
    ids: [...selected],
    successMessage: messages.deleteSuccess,
    onSuccess: () => setSelected(new Set()),
  })

  const cleanMut = useMutation({
    mutationFn: () => request<unknown>(`${resource}/clean`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey })
      toast.success(messages.cleanSuccess)
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const toggleAll = React.useCallback(() => {
    setSelected((prev) =>
      prev.size === list.length ? new Set() : new Set(list.map((row) => getId(row))),
    )
  }, [list, getId])

  const toggleOne = React.useCallback((id: string) => {
    setSelected((prev) => {
      return toggleSetValue(prev, id)
    })
  }, [])

  const handleSort = React.useCallback((col: string) => {
    setSort((prev) => ({ col, dir: prev.col === col && prev.dir === 'desc' ? 'asc' : 'desc' }))
  }, [])

  const buildExportUrl = React.useCallback(
    (extra: Record<string, string> = {}) => {
      const qs = new URLSearchParams()
      qs.set('pageSize', '9999')
      for (const [k, v] of Object.entries({ ...appliedMap, ...extra })) {
        if (v !== undefined && v !== null) qs.set(k, String(v))
      }
      return `${resource}?${qs.toString()}`
    },
    [resource, appliedMap],
  )

  return {
    list,
    total,
    totalPages,
    isLoading,
    page,
    setPage,
    sort,
    handleSort,
    selected,
    toggleAll,
    toggleOne,
    setSelected: (ids: string[]) => setSelected(new Set(ids)),
    delMut,
    cleanMut,
    buildExportUrl,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

interface LogResetHandlerOptions<T> {
  emptySearch: T
  setSearch: (value: T) => void
  setApplied: (value: T) => void
  log: { setPage: (page: number) => void }
}

/** 构造日志查询重置处理器。 */
export function makeLogResetHandler<T>(options: LogResetHandlerOptions<T>): () => void {
  return () => {
    options.setSearch(options.emptySearch)
    options.setApplied(options.emptySearch)
    options.log.setPage(1)
  }
}