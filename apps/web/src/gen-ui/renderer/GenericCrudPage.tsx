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

import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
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
} from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { apiOrThrow } from '@/lib/api'
import { localizeOptionLabel } from '../spec/labels'
import {
  buildInitialValues,
  compileSpec,
  formValuesToPayload,
  pickItems,
  rowToFormValues,
  type CompiledColumn,
  type CompiledCrud,
  type FormValue,
  type Translate,
} from '../spec/compile'
import { resolveCapabilityRequest } from '../spec/capabilities'
import { specWriteApiOrThrow, getSpecToken, retainSpecToken } from '../spec/spec-token'
import { validateSpec, type ValidateResult } from '../spec/validate'
import { FieldRow } from './fields'

export interface GenericCrudPageProps {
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
  return (
    <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4">
      <p className="text-sm font-medium text-destructive">页面规格校验未通过，已阻止渲染</p>
      <ul className="mt-2 space-y-1 text-xs text-destructive">
        {result.errors.slice(0, 12).map((error) => (
          <li key={error}>· {error}</li>
        ))}
      </ul>
      {result.warnings.length > 0 && (
        <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
          {result.warnings.slice(0, 12).map((warning) => (
            <li key={warning}>· {warning}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

function renderCell(column: CompiledColumn, row: Record<string, unknown>) {
  const raw = row[column.key]
  if (raw === undefined || raw === null || raw === '') {
    return <span className="text-muted-foreground">—</span>
  }

  switch (column.format) {
    case 'code':
      return (
        <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
          {String(raw)}
        </code>
      )

    case 'truncate':
      return (
        <span className="line-clamp-2 text-sm text-muted-foreground" title={String(raw)}>
          {String(raw)}
        </span>
      )

    case 'badge': {
      const text = column.valueLabels?.[String(raw)] ?? localizeOptionLabel(String(raw), String(raw))
      return (
        <span className="inline-flex items-center whitespace-nowrap rounded-full border border-stroke-field bg-muted/40 px-2 py-0.5 text-xs text-foreground">
          {text}
        </span>
      )
    }

    case 'boolean': {
      const truthy = raw === true || raw === 'true'
      const text = column.valueLabels?.[String(truthy)] ?? (truthy ? '是' : '否')
      return (
        <span
          className={cn(
            'inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs',
            truthy ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground',
          )}
        >
          {text}
        </span>
      )
    }

    case 'number':
      return <span className="tabular-nums">{Number(raw).toLocaleString()}</span>

    case 'date': {
      const date = new Date(String(raw))
      if (Number.isNaN(date.getTime())) return <span>{String(raw)}</span>
      return <span className="tabular-nums">{date.toLocaleDateString()}</span>
    }

    case 'datetime': {
      const date = new Date(String(raw))
      if (Number.isNaN(date.getTime())) return <span>{String(raw)}</span>
      return <span className="tabular-nums">{date.toLocaleString()}</span>
    }

    case 'time': {
      const match = /^(\d{2}:\d{2})(?::(\d{2}))?/.exec(String(raw))
      if (!match) return <span>{String(raw)}</span>
      return <span className="tabular-nums">{match[2] ? `${match[1]}:${match[2]}` : match[1]}</span>
    }

    default:
      return <span className="text-sm">{String(raw)}</span>
  }
}

export function GenericCrudPage({
  spec,
  permissions,
  writeDisabled,
  specId,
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
  React.useEffect(() => {
    if (!specId) return
    const release = retainSpecToken(specId)
    void getSpecToken(specId).catch(() => undefined)
    return release
  }, [specId])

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
      if (!compiled) throw new Error('spec 无效')
      const action = compiled.actions.find((item) => item.id === (editingRow ? 'update' : 'create'))
      if (!action) throw new Error(`spec 未声明 ${editingRow ? 'update' : 'create'} 动作`)
      const payload = formValuesToPayload(compiled.form.fields, values)
      const params = editingRow ? { id: editingRow[compiled.primaryKey], ...payload } : payload
      const request = resolveCapabilityRequest(action.capability, params)
      const body = request.payload ? JSON.stringify(request.payload) : undefined
      // 已发布页必须凭服务端签发的 spec 令牌写入（令牌绑定来源表与生产内容 sha）；
      // 过期/无效由 specWriteApiOrThrow 重签一次再放行；页面已重发（STALE）则直接提示刷新。
      return specId
        ? specWriteApiOrThrow<unknown>(specId, request.path, { method: request.method, body })
        : apiOrThrow<unknown>(request.path, { method: request.method, body })
    },
    onSuccess: () => {
      setDialogOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['gen-ui', compiled?.id] })
    },
    onError: (error: Error) => setFormError(error.message),
  })

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!compiled || !deletingRow) throw new Error('spec 无效')
      const action = compiled.actions.find((item) => item.id === 'delete')
      if (!action) throw new Error('spec 未声明 delete 动作')
      const request = resolveCapabilityRequest(action.capability, {
        id: deletingRow[compiled.primaryKey],
      })
      return specId
        ? specWriteApiOrThrow<unknown>(specId, request.path, { method: request.method })
        : apiOrThrow<unknown>(request.path, { method: request.method })
    },
    onSuccess: () => {
      setDeletingRow(null)
      void queryClient.invalidateQueries({ queryKey: ['gen-ui', compiled?.id] })
    },
    onError: (error: Error) => setFormError(error.message),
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
      setFormError(`必填：${missing.map((field) => field.label).join('、')}`)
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
      <div className="rounded-lg border border-stroke-field bg-muted/30 p-6 text-sm text-muted-foreground">
        当前账号没有访问此页的权限（{compiled.permission}）。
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
                <div
                  key={filter.key}
                  className="flex flex-wrap gap-1 rounded-lg border border-stroke-field bg-muted/30 p-1"
                >
                  <button
                    type="button"
                    onClick={() => setFilterState((prev) => ({ ...prev, [filter.key]: '' }))}
                    className={cn(
                      'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                      !filterState[filter.key]
                        ? 'bg-background text-foreground shadow-elevation-sm'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {filter.allLabel ?? '全部'}
                  </button>
                  {filter.options.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() =>
                        setFilterState((prev) => ({ ...prev, [filter.key]: option.value }))
                      }
                      className={cn(
                        'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                        filterState[filter.key] === option.value
                          ? 'bg-background text-foreground shadow-elevation-sm'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {option.label}
                    </button>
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
                    <SelectValue placeholder={filter.label ?? '全部'} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={allValue}>{filter.allLabel ?? '全部'}</SelectItem>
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
              <Input
                key={filter.key}
                className="h-9 w-56"
                value={filterState[filter.key] ?? ''}
                placeholder={filter.placeholder ?? filter.label ?? '搜索'}
                onChange={(event) =>
                  setFilterState((prev) => ({ ...prev, [filter.key]: event.target.value }))
                }
              />
            )
          })}
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-stroke-field">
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
                  {compiled.texts.actions ?? '操作'}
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
                <TableCell
                  colSpan={colSpan}
                  className="px-4 py-10 text-center text-muted-foreground"
                >
                  <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
                  {compiled.texts.loading}
                </TableCell>
              </TableRow>
            ) : pagedRows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={colSpan}
                  className="px-4 py-10 text-center text-muted-foreground"
                >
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
                      {renderCell(column, row)}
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
                          <Button
                            data-testid="gen-crud-delete"
                            size="xs"
                            variant="ghost"
                            className="text-destructive hover:text-destructive"
                            onClick={() => setDeletingRow(row)}
                          >
                            <Trash2 className="mr-1 h-3.5 w-3.5" />
                            {deleteAction.label}
                          </Button>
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
        <div className="flex items-center justify-end gap-2 text-sm text-muted-foreground">
          <span className="tabular-nums">
            {page + 1} / {totalPages}
          </span>
          <Button
            size="xs"
            variant="outline"
            disabled={page === 0}
            onClick={() => setPage((p) => p - 1)}
          >
            上一页
          </Button>
          <Button
            size="xs"
            variant="outline"
            disabled={page + 1 >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            下一页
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
            {formError && (
              <div className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {formError}
              </div>
            )}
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
                variant="outline"
                disabled={saveMutation.isPending}
                onClick={() => setDialogOpen(false)}
              >
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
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
            <DialogTitle>{deleteAction?.confirm ?? deleteAction?.label ?? '删除'}</DialogTitle>
          </DialogHeader>
          {formError && (
            <div className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {formError}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingRow(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate()}
            >
              {deleteMutation.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
              {deleteAction?.label ?? '删除'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

/** 供调试：把编译结果打印成稳定 JSON（不参与渲染） */
export function debugCompiled(crud: CompiledCrud): string {
  return JSON.stringify(crud, null, 2)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
