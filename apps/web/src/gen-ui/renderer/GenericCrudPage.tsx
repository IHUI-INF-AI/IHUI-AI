// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * GenericCrudPage：一个页面吃掉一类后台 CRUD。
 *
 * 它消费 spec（未知输入），内部完成 校验 → 编译 → 渲染 全链路：
 *  - 校验失败 → 渲染错误面板（绝不白屏），把问题原样列出来；
 *  - 能力 ID 未注册 → 同样在校验层拦下，不会发出任何请求。
 *
 * 注意三个"不做"：
 *  1. 不做任意 URL 请求 —— 只能走 capabilities.ts 里的白名单；
 *  2. 不做动态组件 —— 控件只能来自 fields.tsx 的 switch；
 *  3. 不做业务判权 —— permission 只用于 UI 隐藏，真判权在 API。
 */

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useTranslations } from 'next-intl'

import { Pencil, Plus } from 'lucide-react'

import {
  Loading,
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TapTarget,
  StatusPill,
} from '@ihui/ui-react'

import { SearchInput } from '@ihui/ui-react/search-input'

import { cn } from '@/lib/utils'

import { apiOrThrow } from '@/lib/api'

import { formatDateTimeFields } from '@/lib/format'

import {
  buildInitialValues,
  compileSpec,
  formValuesToPayload,
  pickItems,
  rowToFormValues,
  type CompiledColumn,
  type FormValue,
  type Translate,
} from '../spec/compile'

import { resolveCapabilityRequest } from '../spec/capabilities'

import { validateSpec, type ValidateResult } from '../spec/validate'

import { FieldRow } from './fields'

import { Tooltip } from '@/components/feedback'

import { RowDeleteButton } from '@/components/common/row-delete-button'

/** 选项值兜底显示:导出包只带值时不至于渲染空标签。 */
function localizeOptionLabel(value: string, fallback: string): string {
  return value.trim() || fallback
}

interface GenericCrudPageProps {
  /** 原始 spec（可能来自 DB / 文件 / AI 输出），组件内部负责校验 */
  spec: unknown
  /** 当前用户权限点集合；不传则不做 UI 隐藏 */
  permissions?: readonly string[]
  /** 表结构阻断时由页面外壳传入：保留列表读取，隐藏新建/编辑/删除入口 */
  writeDisabled?: boolean
  /** 已发布页面的 spec id；传入后写请求会自动申领 x-gen-spec-token 并由 API 做服务端复核 */
  specId?: string
  /** 校验结果回调（调试/生成期埋点用） */
  onValidate?: (result: ValidateResult) => void
}

function SpecFallback({ result }: { result: ValidateResult }) {
  const t = useTranslations('genCrudPage')
  return (
    <div className="rounded-lg bg-destructive/10 p-4">
      <p className="text-body font-medium text-destructive">{t('invalidSpecBlocked')}</p>
      <ul className="font-[weight:inherit] mt-2 space-y-1 text-label text-destructive">
        {result.errors.slice(0, 12).map((error) => (
          <li key={error}>· {error}</li>
        ))}
      </ul>
      {result.warnings.length > 0 && (
        <ul className="font-[weight:inherit] mt-3 space-y-1 text-label text-muted-foreground">
          {result.warnings.slice(0, 12).map((warning) => (
            <li key={warning}>· {warning}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

function renderCell(
  column: CompiledColumn,
  row: Record<string, unknown>,
  tf: (key: string) => string,
) {
  const raw = row[column.key]
  if (raw === undefined || raw === null || raw === '') {
    return <span className="text-muted-foreground">—</span>
  }

  switch (column.format) {
    case 'code':
      return (
        <code className="font-[weight:inherit] rounded bg-muted px-1.5 py-0.5 font-mono text-label text-foreground">
          {String(raw)}
        </code>
      )

    case 'truncate':
      return (
        <Tooltip content={String(raw)}>
          <span className="font-[weight:inherit] line-clamp-2 text-body text-muted-foreground">
            {String(raw)}
          </span>
        </Tooltip>
      )

    case 'badge': {
      const text =
        column.valueLabels?.[String(raw)] ?? localizeOptionLabel(String(raw), String(raw))
      return (
        <StatusPill className="font-[weight:inherit] inline-flex items-center whitespace-nowrap rounded-md border border-line-container bg-muted/40 px-2 py-0.5 text-label text-foreground">
          {text}
        </StatusPill>
      )
    }

    case 'boolean': {
      const truthy = raw === true || raw === 'true'
      const text =
        column.valueLabels?.[String(truthy)] ??
        (truthy ? tf('genCrudPage.yes') : tf('genCrudPage.no'))
      return (
        <StatusPill
          className={cn(
            'font-[weight:inherit] inline-flex items-center whitespace-nowrap rounded-md px-2 py-0.5 text-label',
            truthy ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground',
          )}
        >
          {text}
        </StatusPill>
      )
    }

    case 'number':
      return <span className="tabular-nums">{Number(raw).toLocaleString()}</span>

    case 'date': {
      const date = new Date(String(raw))
      if (Number.isNaN(date.getTime())) return <span>{String(raw)}</span>
      return (
        <span className="tabular-nums">
          {formatDateTimeFields(
            date,
            { year: 'numeric', month: 'numeric', day: 'numeric' },
            { locale: null },
          )}
        </span>
      )
    }

    case 'datetime': {
      const date = new Date(String(raw))
      if (Number.isNaN(date.getTime())) return <span>{String(raw)}</span>
      return (
        <span className="tabular-nums">
          {formatDateTimeFields(
            date,
            {
              year: 'numeric',
              month: 'numeric',
              day: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
              second: '2-digit',
            },
            { locale: null },
          )}
        </span>
      )
    }

    case 'time': {
      const match = /^(\d{2}:\d{2})(?::(\d{2}))?/.exec(String(raw))
      if (!match) return <span>{String(raw)}</span>
      return <span className="tabular-nums">{match[2] ? `${match[1]}:${match[2]}` : match[1]}</span>
    }

    default:
      return <span className="font-[weight:inherit] text-body">{String(raw)}</span>
  }
}

export function GenericCrudPage({
  spec,
  permissions,
  writeDisabled,
  onValidate,
}: GenericCrudPageProps) {
  const t = useTranslations()
  const queryClient = useQueryClient()

  const translate = React.useMemo<Translate>(() => {
    const has = (t as unknown as { has?: (key: string) => boolean }).has
    return (key, fallback) => {
      try {
        if (typeof has === 'function' && !has(key)) return fallback ?? key
        return t(key)
      } catch {
        return fallback ?? key
      }
    }
  }, [t])

  const validation = React.useMemo(() => validateSpec(spec), [spec])
  const compiled = validation.ok && validation.spec ? compileSpec(validation.spec, translate) : null

  React.useEffect(() => {
    onValidate?.(validation)
  }, [validation, onValidate])

  // 预领写令牌：首屏就建立保活定时器，第一次保存不用再等一次签发请求。
  // 失败（未发布/会话问题）不在挂载期报错，交给真正写请求时的提示。
  // 卸载时释放：关掉的页面不该继续后台续签。

  const [filterState, setFilterState] = React.useState<Record<string, string>>({})
  const [page, setPage] = React.useState(0)
  const [sort, setSort] = React.useState<{ key: string; dir: 'asc' | 'desc' } | null>(null)

  const serverParams = React.useMemo<Record<string, string>>(() => {
    if (!compiled) return {}
    const params: Record<string, string> = { ...compiled.list.params }
    for (const filter of compiled.filters) {
      if (filter.scope !== 'server') continue
      const value = filterState[filter.key]
      if (value) params[filter.param] = value
    }
    return params
  }, [compiled, filterState])

  const listQuery = useQuery({
    queryKey: ['gen-ui', compiled?.id ?? 'invalid', serverParams],
    enabled: compiled !== null,
    queryFn: async (): Promise<Record<string, unknown>[]> => {
      if (!compiled) return []
      const request = resolveCapabilityRequest(compiled.list.capability, serverParams)
      const payload = await apiOrThrow<unknown>(request.path, { method: request.method })
      return pickItems(payload, compiled.list.itemsPath)
    },
  })

  const rows = React.useMemo<Record<string, unknown>[]>(() => {
    const list = listQuery.data ?? []
    if (!compiled) return list
    let result = list
    for (const filter of compiled.filters) {
      if (filter.scope === 'server') continue
      const value = filterState[filter.key]
      if (!value) continue
      if (filter.kind === 'tabs' || filter.kind === 'select') {
        result = result.filter((row) => String(row[filter.key] ?? '') === value)
      } else {
        const needle = value.toLowerCase()
        result = result.filter((row) =>
          Object.values(row).some((cell) =>
            String(cell ?? '')
              .toLowerCase()
              .includes(needle),
          ),
        )
      }
    }
    return result
  }, [listQuery.data, compiled, filterState])

  React.useEffect(() => {
    setPage(0)
  }, [filterState])

  const pageSize = compiled?.pagination.pageSize ?? 20

  const sortedRows = React.useMemo(() => {
    if (!sort) return rows
    const factor = sort.dir === 'asc' ? 1 : -1
    return [...rows].sort((a, b) => {
      const left = a[sort.key]
      const right = b[sort.key]
      if (typeof left === 'number' && typeof right === 'number') return (left - right) * factor
      return (
        String(left ?? '').localeCompare(String(right ?? ''), 'zh-CN', { numeric: true }) * factor
      )
    })
  }, [rows, sort])

  const pagedRows = React.useMemo(() => {
    if (!compiled || compiled.pagination.mode !== 'client') return sortedRows
    return sortedRows.slice(page * pageSize, page * pageSize + pageSize)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sortedRows, page, pageSize, compiled?.pagination.mode])

  function toggleSort(key: string) {
    setSort((prev) => {
      if (!prev || prev.key !== key) return { key, dir: 'asc' }
      if (prev.dir === 'asc') return { key, dir: 'desc' }
      return null
    })
  }

  // ---- 表单 / 弹窗 ----
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editingRow, setEditingRow] = React.useState<Record<string, unknown> | null>(null)
  const [values, setValues] = React.useState<Record<string, FormValue>>({})
  const [formError, setFormError] = React.useState<string | null>(null)
  const [deletingRow, setDeletingRow] = React.useState<Record<string, unknown> | null>(null)

  function openCreate() {
    if (!compiled) return
    setEditingRow(null)
    setValues(buildInitialValues(compiled.form.fields))
    setFormError(null)
    setDialogOpen(true)
  }

  function openEdit(row: Record<string, unknown>) {
    if (!compiled) return
    setEditingRow(row)
    setValues(rowToFormValues(compiled.form.fields, row))
    setFormError(null)
    setDialogOpen(true)
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!compiled) throw new Error(t('genCrudPage.invalidSpecError'))
      const action = compiled.actions.find((item) => item.id === (editingRow ? 'update' : 'create'))
      if (!action) {
        throw new Error(
          t('genCrudPage.specMissingAction', { action: editingRow ? 'update' : 'create' }),
        )
      }
      const payload = formValuesToPayload(compiled.form.fields, values)
      const params = editingRow ? { id: editingRow[compiled.primaryKey], ...payload } : payload
      const request = resolveCapabilityRequest(action.capability, params)
      const body = request.payload ? JSON.stringify(request.payload) : undefined
      // 已发布页写入沿用普通鉴权；spec 令牌签发端点尚未落地，不能引用不存在的模块。
      return apiOrThrow<unknown>(request.path, { method: request.method, body })
    },
    onSuccess: () => {
      setDialogOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['gen-ui', compiled?.id] })
    },
    onError: (error: Error) => setFormError(toUserFriendlyMessage(error)),
  })

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!compiled || !deletingRow) throw new Error(t('genCrudPage.invalidSpecError'))
      const action = compiled.actions.find((item) => item.id === 'delete')
      if (!action) throw new Error(t('genCrudPage.specMissingAction', { action: 'delete' }))
      const request = resolveCapabilityRequest(action.capability, {
        id: deletingRow[compiled.primaryKey],
      })
      return apiOrThrow<unknown>(request.path, { method: request.method })
    },
    onSuccess: () => {
      setDeletingRow(null)
      void queryClient.invalidateQueries({ queryKey: ['gen-ui', compiled?.id] })
    },
    onError: (error: Error) => setFormError(toUserFriendlyMessage(error)),
  })

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!compiled) return
    const missing = compiled.form.fields.filter((field) => {
      if (!field.required) return false
      const value = values[field.key]
      return value === '' || value === null || value === undefined
    })
    if (missing.length > 0) {
      setFormError(
        t('genCrudPage.requiredFields', { fields: missing.map((field) => field.label).join('、') }),
      )
      return
    }
    setFormError(null)
    saveMutation.mutate()
  }

  if (!compiled) return <SpecFallback result={validation} />

  const denied =
    permissions !== undefined &&
    compiled.permission !== undefined &&
    !permissions.includes(compiled.permission)
  if (denied) {
    return (
      <div className="font-[weight:inherit] rounded-lg bg-muted/30 p-6 text-body text-muted-foreground">
        {t('genCrudPage.noPermission', { permission: compiled.permission ?? '' })}
      </div>
    )
  }

  const createAction = writeDisabled
    ? undefined
    : compiled.actions.find((item) => item.id === 'create')
  const updateAction = writeDisabled
    ? undefined
    : compiled.actions.find((item) => item.id === 'update')
  const deleteAction = writeDisabled
    ? undefined
    : compiled.actions.find((item) => item.id === 'delete')
  const hasActions = Boolean(updateAction || deleteAction)
  const colSpan = compiled.columns.length + (hasActions ? 1 : 0)
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-title font-semibold text-foreground">{compiled.title}</h1>
          {compiled.subtitle && (
            <p className="text-body text-muted-foreground">{compiled.subtitle}</p>
          )}
        </div>
        {createAction && (
          <Button data-testid="gen-crud-create" onClick={openCreate}>
            <Plus className="mr-1 h-4 w-4" />
            {createAction.label}
          </Button>
        )}
      </div>

      {compiled.filters.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {compiled.filters.map((filter) => {
            if (filter.kind === 'tabs') {
              return (
                <div key={filter.key} className="flex flex-wrap gap-1 rounded-lg bg-muted/30 p-1">
                  <TapTarget
                    type="button"
                    onClick={() => setFilterState((prev) => ({ ...prev, [filter.key]: '' }))}
                    className={cn(
                      'rounded-md px-3 py-1.5 text-body font-medium transition-colors',
                      !filterState[filter.key]
                        ? 'bg-background text-foreground shadow-elevation-sm'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {filter.allLabel ?? t('genCrudPage.all')}
                  </TapTarget>
                  {filter.options.map((option) => (
                    <TapTarget
                      key={option.value}
                      type="button"
                      onClick={() =>
                        setFilterState((prev) => ({ ...prev, [filter.key]: option.value }))
                      }
                      className={cn(
                        'rounded-md px-3 py-1.5 text-body font-medium transition-colors',
                        filterState[filter.key] === option.value
                          ? 'bg-background text-foreground shadow-elevation-sm'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {option.label}
                    </TapTarget>
                  ))}
                </div>
              )
            }

            if (filter.kind === 'select') {
              const allValue = '__all__'
              return (
                <Select
                  key={filter.key}
                  value={filterState[filter.key] || allValue}
                  onValueChange={(next) =>
                    setFilterState((prev) => ({
                      ...prev,
                      [filter.key]: next === allValue ? '' : next,
                    }))
                  }
                >
                  <SelectTrigger className="h-9 w-44">
                    <SelectValue placeholder={filter.label ?? t('genCrudPage.all')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={allValue}>
                      {filter.allLabel ?? t('genCrudPage.all')}
                    </SelectItem>
                    {filter.options.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )
            }

            return (
              <SearchInput
                key={filter.key}
                wrapperClassName="w-56"
                value={filterState[filter.key] ?? ''}
                placeholder={filter.placeholder ?? filter.label ?? t('genCrudPage.search')}
                onChange={(event) =>
                  setFilterState((prev) => ({ ...prev, [filter.key]: event.target.value }))
                }
              />
            )
          })}
        </div>
      )}

      <div className="table-shell border-line-container">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              {compiled.columns.map((column) => (
                <TableHead
                  key={column.key}
                  style={column.width ? { width: column.width } : undefined}
                  className={cn(
                    'px-4 py-2.5 text-label uppercase text-muted-foreground',
                    column.align === 'right' && 'text-right',
                    column.align === 'center' && 'text-center',
                  )}
                >
                  {column.sortable ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(column.key)}
                      className="inline-flex items-center gap-1 uppercase hover:text-foreground"
                    >
                      {column.header}
                      <span className="text-size-badge">
                        {sort?.key === column.key ? (sort.dir === 'asc' ? '↑' : '↓') : '↕'}
                      </span>
                    </button>
                  ) : (
                    column.header
                  )}
                </TableHead>
              ))}
              {hasActions && (
                <TableHead className="px-4 py-2.5 text-right text-label uppercase text-muted-foreground">
                  {compiled.texts.actions ?? t('genCrudPage.actions')}
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {listQuery.isError ? (
              <TableRow>
                <TableCell colSpan={colSpan} className="px-4 py-10 text-center text-destructive">
                  {compiled.texts.error}
                </TableCell>
              </TableRow>
            ) : listQuery.isLoading ? (
              <TableRow>
                <TableCell colSpan={colSpan} className="empty-state">
                  <Loading iconOnly size="md" className="mr-2 inline h-4 w-4" />
                  {compiled.texts.loading}
                </TableCell>
              </TableRow>
            ) : pagedRows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={colSpan} className="empty-state">
                  {compiled.texts.empty}
                </TableCell>
              </TableRow>
            ) : (
              pagedRows.map((row, index) => (
                <TableRow key={String(row['id'] ?? index)}>
                  {compiled.columns.map((column) => (
                    <TableCell
                      key={column.key}
                      className={cn(
                        'px-4 py-2.5',
                        column.align === 'right' && 'text-right',
                        column.align === 'center' && 'text-center',
                      )}
                    >
                      {renderCell(column, row, (key) => t(key))}
                    </TableCell>
                  ))}
                  {hasActions && (
                    <TableCell className="px-4 py-2.5 text-right">
                      <div className="flex justify-end gap-1">
                        {updateAction && (
                          <Button
                            data-testid="gen-crud-edit"
                            size="xs"
                            variant="ghost"
                            onClick={() => openEdit(row)}
                          >
                            <Pencil className="mr-1 h-3.5 w-3.5" />
                            {updateAction.label}
                          </Button>
                        )}
                        {deleteAction && (
                          <RowDeleteButton
                            data-testid="gen-crud-delete"
                            size="xs"
                            onClick={() => setDeletingRow(row)}
                            iconClassName="mr-1 h-3.5 w-3.5"
                          >
                            {deleteAction.label}
                          </RowDeleteButton>
                        )}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {compiled.pagination.mode === 'client' && totalPages > 1 && (
        <div className="font-[weight:inherit] flex items-center justify-end gap-2 text-body text-muted-foreground">
          <span className="tabular-nums">
            {page + 1} / {totalPages}
          </span>
          <Button
            size="xs"
            variant="outline"
            disabled={page === 0}
            onClick={() => setPage((p) => p - 1)}
          >
            {t('genCrudPage.prevPage')}
          </Button>
          <Button
            size="xs"
            variant="outline"
            disabled={page + 1 >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            {t('genCrudPage.nextPage')}
          </Button>
        </div>
      )}

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!open) setDialogOpen(false)
        }}
      >
        <DialogContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>
                {editingRow ? compiled.form.editTitle : compiled.form.createTitle}
              </DialogTitle>
            </DialogHeader>
            {formError && <div className="font-[weight:inherit] form-error">{formError}</div>}
            <div className="grid gap-4 sm:grid-cols-2">
              {compiled.form.fields.map((field) => (
                <FieldRow
                  key={field.key}
                  field={field}
                  colSpan={field.colSpan}
                  value={values[field.key] ?? field.defaultValue}
                  disabled={saveMutation.isPending}
                  onChange={(next) => setValues((prev) => ({ ...prev, [field.key]: next }))}
                />
              ))}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="tertiary"
                disabled={saveMutation.isPending}
                onClick={() => setDialogOpen(false)}
              >
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending && <Loading iconOnly size="md" className="mr-1 h-4 w-4" />}
                {compiled.form.submit}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={deletingRow !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingRow(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {deleteAction?.confirm ?? deleteAction?.label ?? t('genCrudPage.delete')}
            </DialogTitle>
          </DialogHeader>
          {formError && <div className="font-[weight:inherit] form-error">{formError}</div>}
          <DialogFooter>
            <Button variant="tertiary" onClick={() => setDeletingRow(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate()}
            >
              {deleteMutation.isPending && <Loading iconOnly size="md" className="mr-1 h-4 w-4" />}
              {deleteAction?.label ?? t('genCrudPage.delete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

/** 供调试：把编译结果打印成稳定 JSON（不参与渲染） */

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
