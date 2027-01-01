// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { TapTarget, Button } from '@ihui/ui-react'
import { ChevronUp, ChevronDown } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { ChevronsUpDown } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { Checkbox } from '@/components/form'
import { LogPager } from '@/components/common/log-pager'
import { AdminTable } from '@/components/common/AdminTable'

export interface Column<T> {
  key: string
  /** 表头内容。允许 ReactNode：部分表头带图标/徽标，或来自 i18n 的可选文案 */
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
   * 受控多选（与 selectedKeys 一起用）。传了即视为受控：勾选态由页面持有，
   * 组件只负责把新的 key 集合交回 onSelectionChange，避免各表自己维护一份勾选。
   */
  selectedKeys?: readonly (string | number)[]
  onSelectionChange?: (keys: Array<string | number>) => void
  loading?: boolean
  /** 加载时骨架行数；不传默认 3 行，避免整表只显示一行「加载中」 */
  loadingRows?: number
  /** 空态自定义（保留业务图标与文案）；不传则用通用「暂无数据」 */
  emptyState?: React.ReactNode
  /**
   * 出错态（请求失败）。data 为空时优先于 emptyState 展示：让「没拿到数据」和
   * 「确实没有数据」是两句不同的话，避免把失败谎报成空列表。
   */
  errorState?: React.ReactNode
  /** 整行点击（如进入详情）；操作列按钮需自行 stopPropagation */
  onRowClick?: (row: T) => void
  /** 行附加样式，如 cursor-pointer */
  rowClassName?:
    | string
    | ((row: T, index: number) => string | undefined)
    | ((row: T, index: number) => string | undefined)
  /** 行级 DOM 属性（data-*、title、aria-* 等），按行计算 */
  // 2026-12-15:显式声明 data-* 索引签名。React.HTMLAttributes 是弱类型（全可选），
  // 只返回 { 'data-testid': ... } 这类 data 属性时 TS 的弱类型检测会判「没有共同属性」
  // 而拒收（org-governance 五处表格实测）。补上 data-* 通道既保留原约束，又让
  // 纯 data 属性的返回可赋值，且展开到 <tr> 依然合法。
  rowProps?: (
    row: T,
    index: number,
  ) => React.HTMLAttributes<HTMLTableRowElement> & {
    [dataAttr: `data-${string}`]: string | undefined
  }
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
  expandedKeys?: ReadonlySet<string | number> | readonly (string | number)[]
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
  const [innerSelected, setInnerSelected] = React.useState<Set<string | number>>(new Set())
  // 传了 selectedKeys 就受控：勾选态归页面，组件只做展示与回调
  const controlledSelection = selectedKeys !== undefined
  const selected: ReadonlySet<string | number> = React.useMemo(
    () => (controlledSelection ? new Set(selectedKeys) : innerSelected),
    [controlledSelection, selectedKeys, innerSelected],
  )
  const commitSelection = (next: Set<string | number>) => {
    if (!controlledSelection) setInnerSelected(next)
    onSelectionChange?.(Array.from(next))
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

  const allChecked = data.length > 0 && data.every((row, i) => selected.has(rowKey(row, i)))
  const toggleAll = () => {
    const next = new Set(selected)
    if (allChecked) {
      data.forEach((row, i) => next.delete(rowKey(row, i)))
    } else {
      data.forEach((row, i) => next.add(rowKey(row, i)))
    }
    commitSelection(next)
  }

  const toggleRow = (row: T, idx: number) => {
    const key = rowKey(row, idx)
    const next = new Set(selected)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    commitSelection(next)
  }

  const alignMap = { left: 'text-left', center: 'text-center', right: 'text-right' }
  const totalPages = pagination ? Math.max(1, Math.ceil(pagination.total / pagination.pageSize)) : 1
  const pageItems = pagination ? buildPageItems(pagination.page, totalPages) : []

  return (
    <div className={cn('w-full', className)}>
      <div
        className={cn(
          'overflow-x-auto rounded-md border border-line-container',
          maxHeight && 'overflow-y-auto',
        )}
        style={
          maxHeight
            ? { maxHeight: typeof maxHeight === 'number' ? `${maxHeight}px` : maxHeight }
            : undefined
        }
      >
        <AdminTable aria-busy={loading || undefined}>
          <thead className={cn('bg-muted', maxHeight && 'sticky top-0 z-10')}>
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
                    <Button
                      variant="ghost"
                      size="auto"
                      onClick={() => handleSort(col.key)}
                      className="flex-nowrap gap-1"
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
                    </Button>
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
            ) : sortedData.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + (selectable ? 1 : 0)}
                  className="px-3 py-5 text-center text-muted-foreground"
                >
                  {errorState ?? emptyState ?? t('emptyText')}
                </td>
              </tr>
            ) : (
              sortedData.map(({ row, index }) => {
                const key = rowKey(row, index)
                const expandable = !!renderExpanded
                const expandedSet =
                  expandedKeys && !Array.isArray(expandedKeys)
                    ? (expandedKeys as ReadonlySet<string | number>)
                    : null
                const expandedArr =
                  expandedKeys && Array.isArray(expandedKeys)
                    ? (expandedKeys as readonly (string | number)[])
                    : null
                const isExpanded =
                  expandable &&
                  (expandedSet
                    ? expandedSet.has(key)
                    : expandedArr
                      ? expandedArr.includes(key)
                      : false)
                // rowClassName 既支持固定字符串，也支持按行计算（状态色带按行不同）
                const rowClass =
                  typeof rowClassName === 'function' ? rowClassName(row, index) : rowClassName
                return (
                  <React.Fragment key={key}>
                    <TapTarget asChild><tr
                      {...(rowProps ? rowProps(row, index) : {})}
                      onClick={onRowClick ? () => onRowClick(row) : undefined}
                      className={cn('transition-colors hover:bg-muted/30', rowClass)}
                    >
                      {selectable && (
                        <TapTarget asChild><td className="w-10 px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
                          <Checkbox
                            checked={selected.has(key)}
                            onChange={() => toggleRow(row, index)}
                          />
                        </td></TapTarget>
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
                    </tr></TapTarget>
                    {isExpanded && (
                      <tr className="bg-muted-soft">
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
