// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useTranslations } from 'next-intl'
import { formatDate } from '@/lib/date-utils'

import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, RefreshCw, Table2 } from 'lucide-react'
import { Loading, Button, NativeSelect, Input } from '@ihui/ui-react'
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
import { DataTable } from '@/components/data/DataTable'

const TABLE_PAGE_SIZE = 100

interface TableImportPanelProps {
  open: boolean
  onDraftCreated: (specId: string) => void
}

export function TableImportPanel({ open, onDraftCreated }: TableImportPanelProps) {
  const t = useTranslations('admin.genTableImport')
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
      return { ok: false as const, error: toUserFriendlyMessage(e) }
    }
  }, [detailQuery.data])

  const generatedCheck = React.useMemo(
    () => (generated?.ok ? validateSpec(generated.page.spec) : null),
    [generated],
  )

  const importTable = useMutation({
    mutationFn: async () => {
      const tableName = importName.trim().toLowerCase()
      if (!tableName) throw new Error(t('errTableName'))
      return apiOrThrow<{ tableId: number; tableName: string; columnCount: number }>(
        '/api/gen-table/import',
        { method: 'POST', body: JSON.stringify({ tableName }) },
      )
    },
    onSuccess: (result) => {
      setPanelError(null)
      setNotice(t('importSuccess', { table: result.tableName, cols: result.columnCount }))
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
      if (importTableId === null) throw new Error(t('errChooseImported'))
      return apiOrThrow<{ column: GenTableColumnRow }>(
        `/api/gen-table/tables/${importTableId}/columns/${input.columnId}`,
        { method: 'PATCH', body: JSON.stringify(input.patch) },
      )
    },
    onSuccess: (_result, input) => {
      setPanelError(null)
      const changed =
        Object.entries(input.patch)
          .map(([key, value]) => `${key}=${value === '' ? t('patchAuto') : value}`)
          .join(t('listSep')) || t('patchNone')
      setNotice(t('saveColumnSuccess', { column: input.columnName, changed }))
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
      if (importTableId === null) throw new Error(t('errChooseImported'))
      return apiOrThrow<{ tableId: number; tableName: string; readOnly: boolean }>(
        `/api/gen-table/tables/${importTableId}/options`,
        { method: 'PATCH', body: JSON.stringify({ readOnly }) },
      )
    },
    onSuccess: (result) => {
      setPanelError(null)
      setNotice(
        result.readOnly
          ? t('readOnlyOn', { table: result.tableName })
          : t('readOnlyOff', { table: result.tableName }),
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
      if (!generated) throw new Error(t('errChooseTable'))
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
    <div className="space-y-3 rounded-lg bg-muted/20 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-body font-medium">
          <Table2 className="h-4 w-4" />{t('headerTitle')}
        </div>
        <span className="font-[weight:inherit] text-label text-muted-foreground">
          {t('headerHint')}
        </span>
      </div>

      {notice && (
        <div className="font-[weight:inherit] rounded-md bg-primary/10 px-3 py-2 text-label text-primary">
          {notice}
        </div>
      )}
      {panelError && (
        <div className="font-[weight:inherit] rounded-md bg-destructive/10 px-3 py-2 text-label text-destructive">
          {panelError}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={importName}
          onChange={(event) => setImportName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') importTable.mutate()
          }}
          placeholder={t('namePlaceholder')}
          className="font-[weight:inherit] h-9 w-64 rounded-md border border-line-container bg-transparent px-3 text-body focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
        />
        <Button
          variant="outline"
          onClick={() => importTable.mutate()}
          disabled={importTable.isPending || !importName.trim()}
        >
          {importTable.isPending ? (
            <Loading iconOnly size="md" className="mr-1 h-4 w-4" />
          ) : (
            <Table2 className="mr-1 h-4 w-4" />
          )}
          {t('importAction')}
        </Button>
        <span className="font-[weight:inherit] text-label text-muted-foreground">
          {t('schemaHint')}
        </span>
      </div>

      {tablesQuery.isLoading ? (
        <div className="font-[weight:inherit] text-label text-muted-foreground">
          <Loading iconOnly size="md" className="mr-1 inline h-4 w-4" />
          {t('loadingTables')}
        </div>
      ) : tablesQuery.data && tablesQuery.data.list.length > 0 ? (
        <NativeSelect
          value={importTableId ?? ''}
          onChange={(event) => {
            const value = event.target.value
            setImportTableId(value ? Number(value) : null)
          }}
          className="font-[weight:inherit] h-9 w-full max-w-md rounded-md border border-line-container bg-transparent px-3 text-body"
        >
          <option value="">{t('selectImported')}</option>
          {tablesQuery.data.list.map((table) => (
            <option key={table.tableId} value={table.tableId}>
              {table.tableName}
              {table.tableComment ? ` — ${table.tableComment}` : ''}
            </option>
          ))}
        </NativeSelect>
      ) : (
        <div className="font-[weight:inherit] text-label text-muted-foreground">
          {t('emptyTables')}
        </div>
      )}

      {tablesQuery.data && tablesQuery.data.total > TABLE_PAGE_SIZE && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-label text-muted-foreground">
          <span>
            {t('pageSummary', { total: tablesQuery.data.total, page: tablePage, pages: tableTotalPages })}
          </span>
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              variant="outline"
              disabled={tablePage <= 1}
              onClick={() => setTablePage((p) => Math.max(1, p - 1))}
            >
              {t('prevPage')}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={tablePage >= tableTotalPages}
              onClick={() => setTablePage((p) => Math.min(tableTotalPages, p + 1))}
            >
              {t('nextPage')}
            </Button>
          </div>
        </div>
      )}

      {detailQuery.isFetching && (
        <div className="font-[weight:inherit] text-label text-muted-foreground">
          <Loading iconOnly size="md" className="mr-1 inline h-4 w-4" />
          {t('loadingDetail')}
        </div>
      )}

      {detailQuery.data && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-label font-medium">
              {t('fieldsTitle', { count: detailQuery.data.columns.length })}
            </span>
            <span className="text-size-caption text-muted-foreground">
              {t('fieldsHint')}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 rounded-md bg-muted/20 px-3 py-2">
            <label className="flex items-center gap-2 text-label font-medium">
              <input
                id="gen-ui-table-readonly"
                type="checkbox"
                checked={detailQuery.data.readOnly ?? false}
                disabled={saveReadOnly.isPending}
                onChange={(event) => saveReadOnly.mutate(event.target.checked)}
                className="h-4 w-4"
              />
              {t('readOnlyLabel')}
            </label>
            <span className="text-size-caption text-muted-foreground">
              {t('readOnlyHint')}
            </span>
          </div>
          {saveReadOnly.isSuccess && saveReadOnly.data && (
            <div
              data-testid="gen-ui-readonly-save-status"
              className="rounded-md bg-primary/5 px-2 py-1 text-size-caption text-primary"
            >
              {saveReadOnly.data.readOnly
                ? t('readOnlyStatusOn', { table: saveReadOnly.data.tableName })
                : t('readOnlyStatusOff', { table: saveReadOnly.data.tableName })}
            </div>
          )}
          {saveReadOnly.isError && (
            <div className="rounded-md bg-destructive/10 px-2 py-1 text-size-caption text-destructive">
              {t('saveReadonlyFailed', { msg: toUserFriendlyMessage(saveReadOnly.error) })}
            </div>
          )}
          <DataTable<GenTableColumnRow>
            columns={[
              {
                key: 'columnName',
                title: t('colField'),
                render: (column) => (
                  <>
                    <div className="font-mono text-size-caption">{column.columnName}</div>
                    {column.columnComment && (
                      <div className="mt-0.5 max-w-[180px] truncate text-size-caption text-muted-foreground">
                        {column.columnComment}
                      </div>
                    )}
                  </>
                ),
              },
              {
                key: 'columnType',
                title: t('colType'),
                render: (column) => (
                  <span className="font-mono text-size-caption text-muted-foreground">
                    {column.columnType}
                  </span>
                ),
              },
              {
                key: 'columnDefault',
                title: t('colDefault'),
                render: (column) => (
                  <span className="font-mono text-size-caption text-muted-foreground">
                    {column.columnDefault || '—'}
                  </span>
                ),
              },
              {
                key: 'dictType',
                title: t('colDictType'),
                render: (column) => {
                  const dictType = column.dictType ?? ''
                  const known = dictTypesQuery.data?.some((item) => item.dictType === dictType)
                  return (
                    <NativeSelect
                      id={`gen-ui-col-dict-${column.columnName}`}
                      value={dictType}
                      disabled={saveColumn.isPending}
                      onChange={(event) => patchColumn(column, { dictType: event.target.value })}
                      className="font-[weight:inherit] h-8 w-full min-w-[180px] rounded-md border border-line-container bg-transparent px-2 text-label"
                    >
                      <option value="">{t('dictAuto')}</option>
                      {dictTypesQuery.data?.map((item) => (
                        <option key={item.dictType} value={item.dictType}>
                          {t('dictOption', { name: item.dictName, code: item.dictType })}
                        </option>
                      ))}
                      {dictType && !known && (
                        <option value={dictType}>{t('dictUnknown', { code: dictType })}</option>
                      )}
                    </NativeSelect>
                  )
                },
              },
              ...(['isList', 'isEdit', 'isQuery'] as const).map((flag) => ({
                key: flag,
                title: flag === 'isList' ? t('colList') : flag === 'isEdit' ? t('colForm') : t('colFilter'),
                align: 'center' as const,
                render: (column: GenTableColumnRow) => (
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
                ),
              })),
            ]}
            data={detailQuery.data.columns}
            rowKey={(column) => column.columnId}
            rowClassName="even:bg-muted/30"
          />
          {saveColumn.isSuccess && saveColumn.variables && (
            <div
              data-testid="gen-ui-column-save-status"
              className="rounded-md bg-primary/5 px-2 py-1 text-size-caption text-primary"
            >
              {t('saveColumnStatus', { column: saveColumn.variables.columnName, changed: Object.entries(saveColumn.variables.patch)
                .map(([key, value]) => `${key}=${value === '' ? t('patchAuto') : value}`)
                .join(t('listSep')) })}
            </div>
          )}
          {saveColumn.isError && (
            <div className="rounded-md bg-destructive/10 px-2 py-1 text-size-caption text-destructive">
              {t('saveColumnFailed', { msg: toUserFriendlyMessage(saveColumn.error) })}
            </div>
          )}
          {dictTypesQuery.isError && (
            <div className="text-size-caption text-destructive">
              {t('dictLoadFailed', { msg: toUserFriendlyMessage(dictTypesQuery.error) })}
            </div>
          )}
        </div>
      )}

      {importTableId !== null && (
        <div className="space-y-2 rounded-md bg-background p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-label font-medium">{t('auditTitle')}</span>
            <Button
              variant="outline"
              type="button"
              onClick={() => void auditQuery.refetch()}
              disabled={auditQuery.isFetching}
              className="inline-flex items-center gap-1 rounded-md border border-line-container px-2 py-1 text-size-caption text-muted-foreground hover:text-foreground disabled:opacity-50"
            >
              <RefreshCw className={cn('h-3 w-3', auditQuery.isFetching && 'animate-spin')} />
              {t('refresh')}
            </Button>
          </div>
          <p className="text-size-caption text-muted-foreground">
            {t('auditDesc', { table: auditQuery.data?.tableName ?? detailQuery.data?.table.tableName ?? '' })}
          </p>
          {auditQuery.isLoading ? (
            <div className="flex items-center text-size-caption text-muted-foreground">
              <Loading iconOnly size="md" className="mr-1 h-3 w-3" />
              {t('loadingAudit')}
            </div>
          ) : auditQuery.data ? (
            <div data-testid="gen-ui-audit-list">
              <DataTable<GenAuditRow>
                columns={[
                  {
                    key: 'createdAt',
                    title: t('colTime'),
                    render: (row) => (
                      <span className="whitespace-nowrap text-size-caption text-muted-foreground">
                        {formatDate(new Date(row.createdAt))}
                      </span>
                    ),
                  },
                  {
                    key: 'action',
                    title: t('colAction'),
                    render: (row) => (
                      <span className="rounded bg-muted px-1.5 py-0.5 text-size-caption">
                        {row.action === 'POST'
                          ? t('actionCreate')
                          : row.action === 'PATCH'
                            ? t('actionUpdate')
                            : row.action === 'DELETE'
                              ? t('actionDelete')
                              : row.action}
                      </span>
                    ),
                  },
                  {
                    key: 'resourceId',
                    title: t('colRowId'),
                    render: (row) => (
                      <span className="font-mono text-size-caption text-muted-foreground">
                        {row.resourceId ?? '—'}
                      </span>
                    ),
                  },
                  {
                    key: 'actor',
                    title: t('colActor'),
                    render: (row) => <span className="text-size-caption">{row.actor}</span>,
                  },
                  {
                    key: 'statusCode',
                    title: t('colResult'),
                    render: (row) => {
                      const ok =
                        row.statusCode !== null && row.statusCode >= 200 && row.statusCode < 300
                      return (
                        <span
                          className={cn(
                            'text-size-caption',
                            ok ? 'text-primary' : 'text-destructive',
                          )}
                        >
                          {row.statusCode ?? '—'}
                        </span>
                      )
                    },
                  },
                  {
                    key: 'changedFields',
                    title: t('colField'),
                    render: (row) => (
                      <span className="text-size-caption text-muted-foreground">
                        {row.changedFields.length > 0 ? row.changedFields.join(t('listSep')) : '—'}
                      </span>
                    ),
                  },
                ]}
                data={auditQuery.data.list}
                rowKey={(row) => row.id}
                rowClassName="even:bg-muted/30"
                emptyState={t('auditEmpty')}
              />
            </div>
          ) : null}
          {auditQuery.isError && (
            <div className="text-size-caption text-destructive">
              {t('auditFailed', { msg: toUserFriendlyMessage(auditQuery.error) })}
            </div>
          )}
        </div>
      )}

      {generated &&
        (generated.ok ? (
          <div className="font-[weight:inherit] space-y-2 text-label">
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
              <span>{t('summaryTable', { name: detailQuery.data?.table.tableName ?? '' })}</span>
              <span>{t('summaryColumns', { count: generated.page.spec.columns.length })}</span>
              <span>{t('summaryFormFields', { count: generated.page.spec.form.fields.length })}</span>
              <span>{t('summaryFilters', { count: generated.page.spec.filters.length })}</span>
              <span data-testid="gen-ui-generated-actions">
                {t('summaryActions', { count: generated.page.spec.actions.length })}
              </span>
            </div>
            <div className="text-muted-foreground">
              {t('skipped', { list: generated.page.skipped.map((item) => `${item.column}(${item.reason})`).join(t('listSep')) || t('none') })}
            </div>
            <div className="font-mono text-size-caption text-muted-foreground">
              {generated.page.capabilities.map((capability) => capability.id).join(' · ')}
            </div>
            {generatedCheck && (
              <div
                className={cn(
                  'rounded-md border border-line-container px-2 py-1',
                  generatedCheck.ok
                    ? 'bg-primary/5 text-primary'
                    : 'bg-destructive/10 text-destructive',
                )}
              >
                {generatedCheck.ok
                  ? t('validateOk', { errors: generatedCheck.errors.length, warnings: generatedCheck.warnings.length })
                  : t('validateFail', { errors: generatedCheck.errors.length, warnings: generatedCheck.warnings.length })}
                {generatedCheck.errors[0] ? ` · ${generatedCheck.errors[0]}` : ''}
              </div>
            )}
            <Button
              onClick={() => importDraft.mutate()}
              disabled={importDraft.isPending || !generatedCheck?.ok}
            >
              {importDraft.isPending ? (
                <Loading iconOnly size="md" className="mr-1 h-4 w-4" />
              ) : (
                <CheckCircle2 className="mr-1 h-4 w-4" />
              )}
              {t('genDraft')}
            </Button>
          </div>
        ) : (
          <div className="font-[weight:inherit] rounded-md bg-destructive/10 px-2 py-1 text-label text-destructive">
            {t('genFailed', { msg: generated.error })}
          </div>
        ))}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠