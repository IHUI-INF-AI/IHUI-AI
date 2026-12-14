// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { Checkbox } from '@/components/form'
import { LogPager } from '@/components/common/log-pager'
import { AdminTable } from '@/components/common/AdminTable'

export interface Column<T> {
  key: string
  /** 表头文字；传节点可用于在表头内附状态说明（如"续期能力未判定"角标） */
  title: React.ReactNode
  render?: (row: T, index: number) => React.ReactNode
  sortable?: boolean
  width?: string
  align?: 'left' | 'center' | 'right'
}

interface DataTableProps<T> {
  columns: Column<T>[]
  data: T[]
  rowKey?: (row: T, index: number) => string | number
  pagination?: { page: number; pageSize: number; total: number }
  onPageChange?: (page: number) => void
  selectable?: boolean
  onSelect?: (selectedRows: T[]) => void
  /**
   * 受控选中（按 rowKey）。传入即视为受控：选中态由页面持有，跨页/跨表批量
   * 操作与「取消选择」按钮才能与表格同步，组件不再自己存一份。
   */
  selectedKeys?: ReadonlyArray<string | number>
  onSelectionChange?: (keys: Array<string | number>) => void
  loading?: boolean
  /** 加载时骨架行数；不传默认 3 行，避免整表只显示一行「加载中」 */
  loadingRows?: number
  /** 空态自定义（保留业务图标与文案）；不传则用通用「暂无数据」 */
  emptyState?: React.ReactNode
  /** 失败态：与空态区分显示，传了就不再渲染「暂无数据」 */
  errorState?: React.ReactNode
  /** 整行点击（如进入详情）；操作列按钮需自行 stopPropagation */
  onRowClick?: (row: T) => void
  /** 行附加样式，可传字符串或按行计算（如命中缺失数据时整行淡黄底） */
  rowClassName?: string | ((row: T, index: number) => string | undefined)
  /** 行上其它属性（data-testid 等），按行计算；不影响行样式与点击逻辑 */
  rowProps?: (row: T, index: number) => Record<string, unknown> | undefined
  className?: string
  /**
   * 受控排序（服务端排序）。传入即视为受控：组件不再本地排序，
   * 只负责把点击结果交给 onSortChange，由页面按 key/dir 重新请求。
   */
  sort?: SortState | null
  /** 受控排序变化回调；传 null 表示取消排序 */
  onSortChange?: (next: SortState | null) => void
  /** 非受控初始排序 */
  defaultSort?: SortState | null
  /** 表格最大高度（数字按 px）。设置后内部滚动、表头吸顶，长列表不再把页面撑高 */
  maxHeight?: number | string
  /**
   * 已展开的行（受控）。与 renderExpanded 一起用：展开态由页面持有，
   * 组件只负责在对应记录下多渲染一行，避免各页自己拼 Fragment + 两个 tr。
   */
  expandedKeys?: ReadonlySet<string | number>
  /** 展开行内容；返回 null 表示该行不可展开 */
  renderExpanded?: (row: T) => React.ReactNode
}

type SortState = { key: string; dir: 'asc' | 'desc' } | null

/** 页码序列：总页数 ≤7 全显示，否则首尾 + 当前页邻域，断点用省略号。 */
function buildPageItems(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  if (current <= 4) return [1, 2, 3, 4, 5, 'ellipsis', total]
  if (current >= total - 3) {
    return [1, 'ellipsis', total - 4, total - 3, total - 2, total - 1, total]
  }
  return [1, 'ellipsis', current - 1, current, current + 1, 'ellipsis', total]
}

function DataTableImpl<T>({
  columns,
  data,
  rowKey = (_, i) => `row-${i}`,
  pagination,
  onPageChange,
  selectable = false,
  onSelect,
  selectedKeys,
  onSelectionChange,
  loading = false,
  loadingRows = 3,
  emptyState,
  errorState,
  onRowClick,
  rowClassName,
  rowProps,
  className,
  sort,
  onSortChange,
  defaultSort = null,
  maxHeight,
  expandedKeys,
  renderExpanded,
}: DataTableProps<T>) {
  const t = useTranslations('dataTable')
  const [innerSort, setInnerSort] = React.useState<SortState>(defaultSort)
  // sort 传入即受控：排序交给服务端，本地只负责展示
  const controlled = sort !== undefined
  const activeSort = controlled ? (sort ?? null) : innerSort
  // 选中态以 rowKey 为准,与排序/翻页解耦,避免"排序后勾选错行""跨页残留"
  const [selected, setSelected] = React.useState<Set<string | number>>(new Set())
  // 传入 selectedKeys 即受控:选中态由页面持有,组件只读不写
  const selectionControlled = selectedKeys !== undefined
  const selectedSet = React.useMemo(
    () => (selectionControlled ? new Set(selectedKeys) : selected),
    [selectionControlled, selectedKeys, selected],
  )
  const applySelection = (next: Set<string | number>) => {
    if (selectionControlled) onSelectionChange?.(Array.from(next))
    else setSelected(next)
    onSelect?.(data.filter((row, i) => next.has(rowKey(row, i))))
  }

  const sortedData = React.useMemo(() => {
    const indexed = data.map((row, i) => ({ row, index: i }))
    if (!activeSort) return indexed
    // 受控排序时保持服务端返回顺序，避免“只排当前页”的假排序
    if (controlled) return indexed
    return indexed.sort((a, b) => {
      const rowA = a.row as Record<string, unknown>
      const rowB = b.row as Record<string, unknown>
      const av = rowA[activeSort.key] as unknown
      const bv = rowB[activeSort.key] as unknown
      if (av === bv) return 0
      const cmp = (av as number) > (bv as number) ? 1 : -1
      return activeSort.dir === 'asc' ? cmp : -cmp
    })
  }, [data, activeSort, controlled])

  const handleSort = (key: string) => {
    const next: SortState =
      activeSort?.key === key
        ? activeSort.dir === 'asc'
          ? { key, dir: 'desc' }
          : null
        : { key, dir: 'asc' }
    if (controlled) onSortChange?.(next)
    else setInnerSort(next)
  }

  const allChecked = data.length > 0 && data.every((row, i) => selectedSet.has(rowKey(row, i)))
  const toggleAll = () => {
    const next = new Set(selectedSet)
    if (allChecked) {
      data.forEach((row, i) => next.delete(rowKey(row, i)))
    } else {
      data.forEach((row, i) => next.add(rowKey(row, i)))
    }
    applySelection(next)
  }

  const toggleRow = (row: T, idx: number) => {
    const key = rowKey(row, idx)
    const next = new Set(selectedSet)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    applySelection(next)
  }

  const alignMap = { left: 'text-left', center: 'text-center', right: 'text-right' }
  const totalPages = pagination ? Math.max(1, Math.ceil(pagination.total / pagination.pageSize)) : 1
  const pageItems = pagination ? buildPageItems(pagination.page, totalPages) : []

  return (
    <div className={cn('w-full', className)}>
      <div
        className={cn('overflow-x-auto rounded-md border', maxHeight && 'overflow-y-auto')}
        style={
          maxHeight
            ? { maxHeight: typeof maxHeight === 'number' ? `${maxHeight}px` : maxHeight }
            : undefined
        }
      >
        <AdminTable aria-busy={loading || undefined}>
          <thead className={cn('bg-muted/50', maxHeight && 'sticky top-0 z-10')}>
            <tr>
              {selectable && (
                <th className="w-10 px-3 py-2.5">
                  <Checkbox checked={allChecked} onChange={toggleAll} />
                </th>
              )}
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={cn(
                    'whitespace-nowrap px-3 py-2.5 font-medium',
                    alignMap[col.align ?? 'left'],
                    col.width,
                  )}
                >
                  {col.sortable ? (
                    <button
                      onClick={() => handleSort(col.key)}
                      className="inline-flex flex-nowrap items-center gap-1 hover:text-foreground"
                    >
                      <span className="truncate">{col.title}</span>
                      {activeSort?.key === col.key ? (
                        activeSort.dir === 'asc' ? (
                          <ChevronUp className="h-3 w-3 shrink-0" />
                        ) : (
                          <ChevronDown className="h-3 w-3 shrink-0" />
                        )
                      ) : (
                        <ChevronsUpDown className="h-3 w-3 shrink-0 opacity-40" />
                      )}
                    </button>
                  ) : (
                    col.title
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: Math.max(1, loadingRows) }).map((_, rowIndex) => (
                <tr key={`loading-${rowIndex}`}>
                  {selectable && (
                    <td className="w-10 px-3 py-2.5">
                      <div aria-hidden className="h-4 w-4 animate-pulse rounded-md bg-muted" />
                    </td>
                  )}
                  {columns.map((col) => (
                    <td key={col.key} className={cn('px-3 py-2.5', alignMap[col.align ?? 'left'])}>
                      <div
                        aria-hidden
                        className={cn(
                          'h-4 animate-pulse rounded-md bg-muted',
                          col.align === 'right' ? 'ml-auto w-16' : 'w-full max-w-[12rem]',
                        )}
                      />
                    </td>
                  ))}
                </tr>
              ))
            ) : errorState ? (
              <tr>
                <td
                  colSpan={columns.length + (selectable ? 1 : 0)}
                  className="px-3 py-8 text-center text-red-500"
                >
                  {errorState}
                </td>
              </tr>
            ) : sortedData.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + (selectable ? 1 : 0)}
                  className="px-3 py-5 text-center text-muted-foreground"
                >
                  {emptyState ?? t('emptyText')}
                </td>
              </tr>
            ) : (
              sortedData.map(({ row, index }) => {
                const key = rowKey(row, index)
                const expandable = !!renderExpanded
                const isExpanded = expandable && !!expandedKeys?.has(key)
                return (
                  <React.Fragment key={key}>
                    <tr
                      {...(rowProps?.(row, index) ?? {})}
                      onClick={onRowClick ? () => onRowClick(row) : undefined}
                      className={cn(
                        'transition-colors hover:bg-muted/30',
                        typeof rowClassName === 'function'
                          ? rowClassName(row, index)
                          : rowClassName,
                      )}
                    >
                      {selectable && (
                        <td className="w-10 px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
                          <Checkbox
                            checked={selectedSet.has(key)}
                            onChange={() => toggleRow(row, index)}
                          />
                        </td>
                      )}
                      {columns.map((col) => (
                        <td
                          key={col.key}
                          className={cn('px-3 py-2.5', alignMap[col.align ?? 'left'])}
                        >
                          {col.render
                            ? col.render(row, index)
                            : String((row as Record<string, unknown>)[col.key] ?? '')}
                        </td>
                      ))}
                    </tr>
                    {isExpanded && (
                      <tr className="bg-muted/20">
                        <td colSpan={columns.length + (selectable ? 1 : 0)} className="px-3 py-2">
                          {renderExpanded!(row)}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                )
              })
            )}
          </tbody>
        </AdminTable>
      </div>
      {pagination && (
        <div className="mt-3">
          <LogPager
            summary={t('paginationSummary', {
              total: pagination.total,
              page: pagination.page,
              pageCount: totalPages,
            })}
            page={pagination.page}
            totalPages={totalPages}
            onPrev={() => onPageChange?.(pagination.page - 1)}
            onNext={() => onPageChange?.(pagination.page + 1)}
            pageItems={pageItems}
            onPageChange={onPageChange}
            pageAriaLabel={(page) => t('pageAriaLabel', { page })}
          />
        </div>
      )}
    </div>
  )
}

export const DataTable = React.memo(DataTableImpl) as typeof DataTableImpl
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
