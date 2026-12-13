// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Loader2, RefreshCw, Table2 } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { apiOrThrow } from '@/lib/api'
import { generateFromGenTable } from '@/gen-ui/generator/from-gen-table'
import { savePageSpec } from '@/gen-ui/spec/store'
import { webSpecStore } from '@/gen-ui/spec/store-web'
import { validateSpec } from '@/gen-ui/spec/validate'
import {
  type DictTypeOption,
  type GenAuditRow,
  type GenTableColumnRow,
  type GenTableDetail,
  type GenTableRow,
} from '../gen-ui-shared'
import { AdminTable } from '@/components/common'

const TABLE_PAGE_SIZE = 100

interface TableImportPanelProps {
  open: boolean
  onDraftCreated: (specId: string) => void
}

export function TableImportPanel({ open, onDraftCreated }: TableImportPanelProps) {
  const queryClient = useQueryClient()
  const [importTableId, setImportTableId] = React.useState<number | null>(null)
  const [importName, setImportName] = React.useState('')
  const [tablePage, setTablePage] = React.useState(1)
  const [notice, setNotice] = React.useState<string | null>(null)
  const [panelError, setPanelError] = React.useState<string | null>(null)

  const tablesQuery = useQuery({
    queryKey: ['gen-ui', 'gen-tables', tablePage],
    queryFn: () =>
      apiOrThrow<{ list: GenTableRow[]; total: number }>(
        `/api/gen-table/tables?page=${tablePage}&pageSize=${TABLE_PAGE_SIZE}`,
      ),
    enabled: open,
  })
  const tableTotalPages = Math.max(1, Math.ceil((tablesQuery.data?.total ?? 0) / TABLE_PAGE_SIZE))

  const detailQuery = useQuery({
    queryKey: ['gen-ui', 'gen-table', importTableId],
    queryFn: () => apiOrThrow<GenTableDetail>(`/api/gen-table/tables/${importTableId}`),
    enabled: open && importTableId !== null,
  })

  const auditQuery = useQuery({
    queryKey: ['gen-ui', 'gen-table-audit', importTableId],
    queryFn: () =>
      apiOrThrow<{ tableName: string; list: GenAuditRow[] }>(
        `/api/gen-table/tables/${importTableId}/audit?limit=10`,
      ),
    enabled: open && importTableId !== null,
  })

  const dictTypesQuery = useQuery({
    queryKey: ['gen-ui', 'dict-types'],
    queryFn: async () => {
      const result = await apiOrThrow<{ list: DictTypeOption[] }>(
        '/api/admin/dict/type/optionselect',
      )
      return result.list.filter((item) => String(item.status ?? '0') !== '1')
    },
    enabled: open,
  })

  const generated = React.useMemo(() => {
    const detail = detailQuery.data
    if (!detail) return null
    try {
      return {
        ok: true as const,
        page: generateFromGenTable(
          {
            table: detail.table,
            columns: detail.columns,
            dictionaries: detail.dictionaries,
            readOnly: detail.readOnly,
          },
          { generic: true, pageSize: 20 },
        ),
      }
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? e.message : String(e) }
    }
  }, [detailQuery.data])

  const generatedCheck = React.useMemo(
    () => (generated?.ok ? validateSpec(generated.page.spec) : null),
    [generated],
  )

  const importTable = useMutation({
    mutationFn: async () => {
      const tableName = importName.trim().toLowerCase()
      if (!tableName) throw new Error('请先填写要导入的表名')
      return apiOrThrow<{ tableId: number; tableName: string; columnCount: number }>(
        '/api/gen-table/import',
        { method: 'POST', body: JSON.stringify({ tableName }) },
      )
    },
    onSuccess: (result) => {
      setPanelError(null)
      setNotice(`已导入 ${result.tableName}（${result.columnCount} 列），可以生成页面草稿。`)
      setImportTableId(result.tableId)
      void queryClient.invalidateQueries({ queryKey: ['gen-ui', 'gen-tables'] })
    },
    onError: (mutationError: Error) => {
      setNotice(null)
      setPanelError(mutationError.message)
    },
  })

  const saveColumn = useMutation({
    mutationFn: async (input: {
      columnId: number
      columnName: string
      patch: Record<string, string>
    }) => {
      if (importTableId === null) throw new Error('请先选择一张已导入的表')
      return apiOrThrow<{ column: GenTableColumnRow }>(
        `/api/gen-table/tables/${importTableId}/columns/${input.columnId}`,
        { method: 'PATCH', body: JSON.stringify(input.patch) },
      )
    },
    onSuccess: (_result, input) => {
      setPanelError(null)
      const changed =
        Object.entries(input.patch)
          .map(([key, value]) => `${key}=${value === '' ? '自动/未设置' : value}`)
          .join('，') || '无变化'
      setNotice(`字段设置已保存：${input.columnName}（${changed}），草稿摘要已重算。`)
      void queryClient.invalidateQueries({ queryKey: ['gen-ui', 'gen-table', importTableId] })
    },
    onError: (mutationError: Error) => {
      setNotice(null)
      setPanelError(mutationError.message)
    },
  })

  function patchColumn(column: GenTableColumnRow, patch: Record<string, string>) {
    if (saveColumn.isPending) return
    saveColumn.mutate({ columnId: column.columnId, columnName: column.columnName, patch })
  }

  const saveReadOnly = useMutation({
    mutationFn: async (readOnly: boolean) => {
      if (importTableId === null) throw new Error('请先选择一张已导入的表')
      return apiOrThrow<{ tableId: number; tableName: string; readOnly: boolean }>(
        `/api/gen-table/tables/${importTableId}/options`,
        { method: 'PATCH', body: JSON.stringify({ readOnly }) },
      )
    },
    onSuccess: (result) => {
      setPanelError(null)
      setNotice(
        result.readOnly
          ? `已开启「${result.tableName}」只读保护：新建/编辑/删除能力不再生成，接口写请求返回 403。`
          : `已关闭「${result.tableName}」只读保护：重新生成后可恢复新建/编辑/删除。`,
      )
      void queryClient.invalidateQueries({ queryKey: ['gen-ui', 'gen-table', importTableId] })
    },
    onError: (mutationError: Error) => {
      setNotice(null)
      setPanelError(mutationError.message)
    },
  })

  const importDraft = useMutation({
    mutationFn: async () => {
      if (!generated) throw new Error('请先选择一张表')
      if (!generated.ok) throw new Error(generated.error)
      const specId = generated.page.spec.id
      await savePageSpec(specId, generated.page.spec, webSpecStore, 'draft')
      return specId
    },
    onSuccess: (specId) => {
      onDraftCreated(specId)
    },
    onError: (mutationError: Error) => {
      setNotice(null)
      setPanelError(mutationError.message)
    },
  })

  return (
    <div className="space-y-3 rounded-lg border border-dashed border-stroke-field bg-muted/20 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-body font-medium">
          <Table2 className="h-4 w-4" />从 gen_table 导入（生成 gen.&lt;表名&gt; 草稿）
        </div>
        <span className="font-[weight:inherit] text-label text-muted-foreground">
          能力指向 /api/gen-data/&lt;表名&gt;，表未导入时接口返回 404
        </span>
      </div>

      {notice && (
        <div className="font-[weight:inherit] rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-label text-primary">
          {notice}
        </div>
      )}
      {panelError && (
        <div className="font-[weight:inherit] rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-label text-destructive">
          {panelError}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <input
          value={importName}
          onChange={(event) => setImportName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') importTable.mutate()
          }}
          placeholder="直接输入业务表名，如 e2e_gen_widget"
          className="font-[weight:inherit] h-9 w-64 rounded-md border border-input bg-transparent px-3 text-body"
        />
        <Button
          variant="outline"
          onClick={() => importTable.mutate()}
          disabled={importTable.isPending || !importName.trim()}
        >
          {importTable.isPending ? (
            <Loader2 className="mr-1 h-4 w-4 animate-spin" />
          ) : (
            <Table2 className="mr-1 h-4 w-4" />
          )}
          导入并读取结构
        </Button>
        <span className="font-[weight:inherit] text-label text-muted-foreground">
          表必须在 public schema 中真实存在；重复导入返回 409。
        </span>
      </div>

      {tablesQuery.isLoading ? (
        <div className="font-[weight:inherit] text-label text-muted-foreground">
          <Loader2 className="mr-1 inline h-4 w-4 animate-spin" />
          读取已导入表…
        </div>
      ) : tablesQuery.data && tablesQuery.data.list.length > 0 ? (
        <select
          value={importTableId ?? ''}
          onChange={(event) => {
            const value = event.target.value
            setImportTableId(value ? Number(value) : null)
          }}
          className="font-[weight:inherit] h-9 w-full max-w-md rounded-md border border-input bg-transparent px-3 text-body"
        >
          <option value="">选择一张已导入的表</option>
          {tablesQuery.data.list.map((table) => (
            <option key={table.tableId} value={table.tableId}>
              {table.tableName}
              {table.tableComment ? ` — ${table.tableComment}` : ''}
            </option>
          ))}
        </select>
      ) : (
        <div className="font-[weight:inherit] text-label text-muted-foreground">
          还没有导入的表。在上方输入业务表名，点“导入并读取结构”即可。
        </div>
      )}

      {tablesQuery.data && tablesQuery.data.total > TABLE_PAGE_SIZE && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-label text-muted-foreground">
          <span>
            共 {tablesQuery.data.total} 张表，第 {tablePage} / {tableTotalPages} 页
          </span>
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              variant="outline"
              disabled={tablePage <= 1}
              onClick={() => setTablePage((p) => Math.max(1, p - 1))}
            >
              上一页
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={tablePage >= tableTotalPages}
              onClick={() => setTablePage((p) => Math.min(tableTotalPages, p + 1))}
            >
              下一页
            </Button>
          </div>
        </div>
      )}

      {detailQuery.isFetching && (
        <div className="font-[weight:inherit] text-label text-muted-foreground">
          <Loader2 className="mr-1 inline h-4 w-4 animate-spin" />
          读取表结构…
        </div>
      )}

      {detailQuery.data && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-label font-medium">
              字段元数据（{detailQuery.data.columns.length} 列，可改字典与可见性）
            </span>
            <span className="text-size-caption text-muted-foreground">
              改完立即保存；表结构本身仍以数据库为准
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 rounded-md border border-stroke-field bg-muted/20 px-3 py-2">
            <label className="flex items-center gap-2 text-label font-medium">
              <input
                id="gen-ui-table-readonly"
                type="checkbox"
                checked={detailQuery.data.readOnly ?? false}
                disabled={saveReadOnly.isPending}
                onChange={(event) => saveReadOnly.mutate(event.target.checked)}
                className="h-4 w-4"
              />
              只读保护（禁止新建/编辑/删除）
            </label>
            <span className="text-size-caption text-muted-foreground">
              开启后重新生成只生成列表能力；直接写接口返回 403；不改物理表结构
            </span>
          </div>
          {saveReadOnly.isSuccess && saveReadOnly.data && (
            <div
              data-testid="gen-ui-readonly-save-status"
              className="rounded-md border border-primary/30 bg-primary/5 px-2 py-1 text-size-caption text-primary"
            >
              只读保护已{saveReadOnly.data.readOnly ? '开启' : '关闭'}：
              {saveReadOnly.data.tableName}
            </div>
          )}
          {saveReadOnly.isError && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1 text-size-caption text-destructive">
              保存只读保护失败：{saveReadOnly.error.message}
            </div>
          )}
          <div className="overflow-x-auto rounded-md border border-stroke-field bg-background">
            <AdminTable className="font-[weight:inherit] w-full min-w-[760px] border-collapse text-label">
              <thead>
                <tr className="bg-muted/40 text-muted-foreground">
                  <th className="px-2 py-1.5 text-left font-medium">字段</th>
                  <th className="px-2 py-1.5 text-left font-medium">类型</th>
                  <th className="px-2 py-1.5 text-left font-medium">DB 默认值</th>
                  <th className="px-2 py-1.5 text-left font-medium">字典类型</th>
                  <th className="px-2 py-1.5 text-center font-medium">列表</th>
                  <th className="px-2 py-1.5 text-center font-medium">表单</th>
                  <th className="px-2 py-1.5 text-center font-medium">筛选</th>
                </tr>
              </thead>
              <tbody>
                {detailQuery.data.columns.map((column) => {
                  const dictType = column.dictType ?? ''
                  const known = dictTypesQuery.data?.some((item) => item.dictType === dictType)
                  return (
                    <tr key={column.columnId} className="even:bg-muted/30">
                      <td className="px-2 py-1.5 align-top">
                        <div className="font-mono text-size-caption">{column.columnName}</div>
                        {column.columnComment && (
                          <div className="mt-0.5 max-w-[180px] truncate text-size-caption text-muted-foreground">
                            {column.columnComment}
                          </div>
                        )}
                      </td>
                      <td className="px-2 py-1.5 align-top font-mono text-size-caption text-muted-foreground">
                        {column.columnType}
                      </td>
                      <td className="max-w-[190px] truncate px-2 py-1.5 align-top font-mono text-size-caption text-muted-foreground">
                        {column.columnDefault || '—'}
                      </td>
                      <td className="px-2 py-1.5 align-top">
                        <select
                          id={`gen-ui-col-dict-${column.columnName}`}
                          value={dictType}
                          disabled={saveColumn.isPending}
                          onChange={(event) =>
                            patchColumn(column, { dictType: event.target.value })
                          }
                          className="font-[weight:inherit] h-8 w-full min-w-[180px] rounded-md border border-input bg-transparent px-2 text-label"
                        >
                          <option value="">自动/未设置</option>
                          {dictTypesQuery.data?.map((item) => (
                            <option key={item.dictType} value={item.dictType}>
                              {item.dictName}（{item.dictType}）
                            </option>
                          ))}
                          {dictType && !known && (
                            <option value={dictType}>{dictType}（未在字典类型表）</option>
                          )}
                        </select>
                      </td>
                      {(['isList', 'isEdit', 'isQuery'] as const).map((flag) => (
                        <td key={flag} className="px-2 py-1.5 text-center align-top">
                          <input
                            type="checkbox"
                            aria-label={`${column.columnName} ${flag}`}
                            checked={column[flag] !== '0'}
                            disabled={saveColumn.isPending}
                            onChange={(event) =>
                              patchColumn(column, { [flag]: event.target.checked ? '1' : '0' })
                            }
                            className="h-4 w-4"
                          />
                        </td>
                      ))}
                    </tr>
                  )
                })}
              </tbody>
            </AdminTable>
          </div>
          {saveColumn.isSuccess && saveColumn.variables && (
            <div
              data-testid="gen-ui-column-save-status"
              className="rounded-md border border-primary/30 bg-primary/5 px-2 py-1 text-size-caption text-primary"
            >
              字段设置已保存：{saveColumn.variables.columnName}（
              {Object.entries(saveColumn.variables.patch)
                .map(([key, value]) => `${key}=${value === '' ? '自动/未设置' : value}`)
                .join('，')}
              ）
            </div>
          )}
          {saveColumn.isError && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1 text-size-caption text-destructive">
              保存字段失败：{saveColumn.error.message}
            </div>
          )}
          {dictTypesQuery.isError && (
            <div className="text-size-caption text-destructive">
              字典类型读取失败：{dictTypesQuery.error.message}
            </div>
          )}
        </div>
      )}

      {importTableId !== null && (
        <div className="space-y-2 rounded-md border border-stroke-field bg-background p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-label font-medium">最近写入（审计）</span>
            <Button
              variant="outline"
              type="button"
              onClick={() => void auditQuery.refetch()}
              disabled={auditQuery.isFetching}
              className="inline-flex items-center gap-1 rounded-md border border-stroke-field px-2 py-1 text-size-caption text-muted-foreground hover:text-foreground disabled:opacity-50"
            >
              <RefreshCw className={cn('h-3 w-3', auditQuery.isFetching && 'animate-spin')} />
              刷新
            </Button>
          </div>
          <p className="text-size-caption text-muted-foreground">
            来自全局 audit_logs：记录{' '}
            {auditQuery.data?.tableName ?? detailQuery.data?.table.tableName ?? ''} 的
            POST/PATCH/DELETE，参数只展示字段名，不展示值。
          </p>
          {auditQuery.isLoading ? (
            <div className="flex items-center text-size-caption text-muted-foreground">
              <Loader2 className="mr-1 h-3 w-3 animate-spin" />
              读取审计记录…
            </div>
          ) : auditQuery.data ? (
            <div data-testid="gen-ui-audit-list" className="overflow-x-auto">
              <AdminTable className="font-[weight:inherit] w-full min-w-[640px] border-collapse text-label">
                <thead>
                  <tr className="bg-muted/40 text-muted-foreground">
                    <th className="px-2 py-1.5 text-left font-medium">时间</th>
                    <th className="px-2 py-1.5 text-left font-medium">动作</th>
                    <th className="px-2 py-1.5 text-left font-medium">行 id</th>
                    <th className="px-2 py-1.5 text-left font-medium">操作者</th>
                    <th className="px-2 py-1.5 text-left font-medium">结果</th>
                    <th className="px-2 py-1.5 text-left font-medium">字段</th>
                  </tr>
                </thead>
                <tbody>
                  {auditQuery.data.list.map((row) => {
                    const actionLabel =
                      row.action === 'POST'
                        ? '新建'
                        : row.action === 'PATCH'
                          ? '更新'
                          : row.action === 'DELETE'
                            ? '删除'
                            : row.action
                    const ok =
                      row.statusCode !== null && row.statusCode >= 200 && row.statusCode < 300
                    return (
                      <tr key={row.id} className="even:bg-muted/30">
                        <td className="whitespace-nowrap px-2 py-1.5 text-size-caption text-muted-foreground">
                          {new Date(row.createdAt).toLocaleString('zh-CN', {
                            hour12: false,
                          })}
                        </td>
                        <td className="px-2 py-1.5">
                          <span className="rounded bg-muted px-1.5 py-0.5 text-size-caption">
                            {actionLabel}
                          </span>
                        </td>
                        <td className="px-2 py-1.5 font-mono text-size-caption text-muted-foreground">
                          {row.resourceId ?? '—'}
                        </td>
                        <td className="px-2 py-1.5 text-size-caption">{row.actor}</td>
                        <td className="px-2 py-1.5">
                          <span
                            className={cn(
                              'text-size-caption',
                              ok ? 'text-primary' : 'text-destructive',
                            )}
                          >
                            {row.statusCode ?? '—'}
                          </span>
                        </td>
                        <td className="max-w-[240px] truncate px-2 py-1.5 text-size-caption text-muted-foreground">
                          {row.changedFields.length > 0 ? row.changedFields.join('、') : '—'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </AdminTable>
              {auditQuery.data.list.length === 0 && (
                <div className="py-2 text-size-caption text-muted-foreground">暂无写操作记录</div>
              )}
            </div>
          ) : null}
          {auditQuery.isError && (
            <div className="text-size-caption text-destructive">
              审计记录读取失败：{auditQuery.error.message}
            </div>
          )}
        </div>
      )}

      {generated &&
        (generated.ok ? (
          <div className="font-[weight:inherit] space-y-2 text-label">
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
              <span>表 {detailQuery.data?.table.tableName}</span>
              <span>{generated.page.spec.columns.length} 列</span>
              <span>{generated.page.spec.form.fields.length} 表单字段</span>
              <span>{generated.page.spec.filters.length} 筛选</span>
              <span data-testid="gen-ui-generated-actions">
                {generated.page.spec.actions.length} 动作
              </span>
            </div>
            <div className="text-muted-foreground">
              跳过列：
              {generated.page.skipped.map((item) => `${item.column}(${item.reason})`).join('、') ||
                '无'}
            </div>
            <div className="font-mono text-size-caption text-muted-foreground">
              {generated.page.capabilities.map((capability) => capability.id).join(' · ')}
            </div>
            {generatedCheck && (
              <div
                className={cn(
                  'rounded-md border px-2 py-1',
                  generatedCheck.ok
                    ? 'border-primary/30 bg-primary/5 text-primary'
                    : 'border-destructive/40 bg-destructive/10 text-destructive',
                )}
              >
                校验{generatedCheck.ok ? '通过' : '未通过'} · 错误 {generatedCheck.errors.length}
                ，警告 {generatedCheck.warnings.length}
                {generatedCheck.errors[0] ? ` · ${generatedCheck.errors[0]}` : ''}
              </div>
            )}
            <Button
              onClick={() => importDraft.mutate()}
              disabled={importDraft.isPending || !generatedCheck?.ok}
            >
              {importDraft.isPending ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="mr-1 h-4 w-4" />
              )}
              生成并存草稿
            </Button>
          </div>
        ) : (
          <div className="font-[weight:inherit] rounded-md border border-destructive/40 bg-destructive/10 px-2 py-1 text-label text-destructive">
            生成失败：{generated.error}
          </div>
        ))}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
