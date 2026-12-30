// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 数据管理：集合记录、审核、CSV 导入。只对创建者/数据协作者开放。

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import {
  ArrowLeft,
  CheckCircle2,
  CircleAlert,
  Database,
  FileUp,
  ChevronLeft,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react'

import type { GenAppApiRecord, GenAppDetail } from './types'
import { importRecords, listRecords, reviewRecord } from './client'
import { usePrompt } from '@/hooks/use-confirm'
import { useDebounce } from '@/hooks/use-debounce'
import { cn } from '@/lib/utils'
import { formatDateTimeWithSeconds } from '@/lib/format'
import { fieldLabel, statusLabel, statusTone } from './spec'
import { Input, Loading, Button, NativeSelect } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
function parseCsv(text: string): { headers: string[]; rows: Array<Record<string, string>> } {
  const lines = text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((line) => line.trim())
  if (lines.length === 0) return { headers: [], rows: [] }
  const split = (line: string) => {
    const cells: string[] = []
    let current = ''
    let quoted = false
    for (let index = 0; index < line.length; index += 1) {
      const char = line[index]
      if (char === '"') {
        if (quoted && line[index + 1] === '"') {
          current += '"'
          index += 1
        } else {
          quoted = !quoted
        }
      } else if (char === ',' && !quoted) {
        cells.push(current)
        current = ''
      } else {
        current += char
      }
    }
    cells.push(current)
    return cells.map((cell) => cell.trim())
  }
  const headers = split(lines[0] ?? '')
  const rows = lines.slice(1).map((line) => {
    const cells = split(line)
    return Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? '']))
  })
  return { headers, rows }
}

export function AppDataManager({
  app,
  collectionKey,
  onBack,
}: {
  app: GenAppDetail
  collectionKey: string
  onBack: () => void
}) {
  const t = useTranslations('genAppData')
  const collection = app.spec.collections.find((item) => item.key === collectionKey)
  const PAGE_SIZE = 100
  const [records, setRecords] = React.useState<GenAppApiRecord[]>([])
  const [total, setTotal] = React.useState(0)
  const [page, setPage] = React.useState(1)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [status, setStatus] = React.useState('')
  const [query, setQuery] = React.useState('')
  const debouncedQuery = useDebounce(query, 300)
  const [busy, setBusy] = React.useState<string | null>(null)
  const [notice, setNotice] = React.useState<string | null>(null)
  const [importing, setImporting] = React.useState(false)
  const { prompt, PromptDialogRenderer } = usePrompt()
  const requestIdRef = React.useRef(0)

  React.useEffect(() => {
    setPage(1)
  }, [debouncedQuery, status])

  const load = React.useCallback(async () => {
    if (!collection) return
    const requestId = requestIdRef.current + 1
    requestIdRef.current = requestId
    setLoading(true)
    setError(null)
    try {
      const result = await listRecords(app.id, {
        collection: collection.key,
        status: status || undefined,
        q: debouncedQuery || undefined,
        page,
        pageSize: PAGE_SIZE,
      })
      if (requestId !== requestIdRef.current) return
      setRecords(result.items)
      setTotal(result.total)
    } catch (err) {
      if (requestId !== requestIdRef.current) return
      setRecords([])
      setTotal(0)
      setError(toFriendlyOr(err, t('loadFailed')))
    } finally {
      if (requestId === requestIdRef.current) setLoading(false)
    }
  }, [app.id, collection, debouncedQuery, page, status, t])

  React.useEffect(() => {
    void load()
  }, [load])

  if (!collection) {
    return (
      <div className="font-[weight:inherit] p-8 text-body text-slate-500">
        {t('collectionNotFound')}
        {/* back-label-exempt: 已配 ChevronLeft 矢量箭头,「返回」是按钮标签不是箭头替代 */}
        <Button
          type="button"
          variant="bare"
          size="auto"
          onClick={onBack}
          className="ml-2 gap-0 text-[var(--gen-primary,#0f766e)] underline"
        >
          <ChevronLeft aria-hidden="true" className="inline size-4 align-[-3px]" />
          <span>{t('back')}</span>
        </Button>
      </div>
    )
  }

  const review = async (record: GenAppApiRecord, next: 'approved' | 'rejected') => {
    let reason: string | undefined
    if (next === 'rejected') {
      const input = await prompt({
        title: t('rejectTitle'),
        description: t('rejectDesc'),
        placeholder: t('rejectPlaceholder'),
        confirmText: t('rejectConfirm'),
      })
      if (input === null) return
      reason = input
      if (!reason.trim()) return
    }
    setBusy(record.id)
    setError(null)
    try {
      const updated = await reviewRecord(app.id, record.id, { status: next, reason })
      setRecords((current) => current.map((item) => (item.id === updated.id ? updated : item)))
      setNotice(next === 'approved' ? t('approved') : t('rejected'))
    } catch (err) {
      setError(toFriendlyOr(err, t('reviewFailed')))
    } finally {
      setBusy(null)
    }
  }

  const handleImport = async (file: File) => {
    setImporting(true)
    setError(null)
    setNotice(null)
    try {
      const text = await file.text()
      const { headers, rows } = parseCsv(text)
      if (!headers.length) throw new Error(t('csvNoHeader'))
      const allowed = new Set(collection.fields.map((field) => field.key))
      const keyedRows = rows.map((row) => {
        const next: Record<string, unknown> = {}
        for (const [header, value] of Object.entries(row)) {
          if (allowed.has(header)) next[header] = value
        }
        return next
      })
      if (keyedRows.length === 0) throw new Error(t('csvNoRows'))
      const result = await importRecords(app.id, {
        collection: collection.key,
        rows: keyedRows,
        idempotencyKey: `${Date.now()}-${file.name}`,
      })
      setNotice(t('importDone', { imported: result.imported, skipped: result.skipped }))
      await load()
    } catch (err) {
      setError(toFriendlyOr(err, t('importFailed')))
    } finally {
      setImporting(false)
    }
  }

  const visibleFields = collection.fields.slice(0, 8)
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <div className="mx-auto max-w-[1500px] space-y-5 p-4 sm:p-6 lg:p-8">
      <PromptDialogRenderer />
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Button
            type="button"
            variant="bare"
            size="auto"
            onClick={onBack}
            className="inline-flex items-center gap-1 text-label font-medium text-slate-500 hover:text-slate-900 [&_svg]:size-3.5"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t('backToApp')}
          </Button>
          <div className="mt-2 flex items-center gap-2 text-label font-medium text-[var(--gen-primary,#0f766e)]">
            <Database className="h-4 w-4" />
            {t('dataManager')}
          </div>
          <h1 className="mt-1 page-title text-slate-900">{collection.name}</h1>
          <p className="font-[weight:inherit] mt-1 text-body text-slate-500">
            {t('summary', { total })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-line-container bg-white px-4 py-2 text-body font-medium text-slate-700 hover:bg-slate-50">
            {importing ? (
              <Loading iconOnly size="md" className="h-4 w-4" />
            ) : (
              <FileUp className="h-4 w-4" />
            )}
            {t('importCsv')}
            <Input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              disabled={importing}
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void handleImport(file)
                event.target.value = ''
              }}
            />
          </label>
          <Button size="auto"
            variant="bare"
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-2 rounded-xl border border-line-container bg-white px-4 py-2 text-body font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            {t('refresh')}
          </Button>
        </div>
      </header>

      {(notice || error) && (
        <div
          className={cn(
            'font-[weight:inherit] flex items-center gap-2 rounded-xl border border-line-container px-4 py-3 text-body',
            error
              ? 'border-line-danger bg-rose-50 text-rose-700'
              : 'bg-emerald-50 text-emerald-700',
          )}
        >
          {error ? <CircleAlert className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
          {error || notice}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-white p-3">
        <SearchInput
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('searchPlaceholder')}
          wrapperClassName="min-w-[220px] flex-1"
        />
        <NativeSelect
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          className="font-[weight:inherit] rounded-md border border-line-container px-3 py-2 text-body"
        >
          <option value="">{t('allStatuses')}</option>
          <option value="pending">{t('statusPending')}</option>
          <option value="approved">{t('statusApproved')}</option>
          <option value="rejected">{t('statusRejected')}</option>
          <option value="cancelled">{t('statusCancelled')}</option>
        </NativeSelect>
        <span className="font-[weight:inherit] inline-flex items-center gap-1 text-label text-slate-400">
          <ShieldCheck className="h-3.5 w-3.5" />
          {t('noExport')}
        </span>
      </div>

      <div className="overflow-x-auto rounded-2xl bg-white shadow-elevation-sm">
        {loading ? (
          <div className="font-[weight:inherit] flex items-center justify-center gap-2 py-16 text-body text-slate-500">
            <Loading iconOnly size="md" className="h-4 w-4" />
            {t('loading')}
          </div>
        ) : error && records.length === 0 ? (
          <div className="font-[weight:inherit] flex flex-col items-center gap-3 py-16 text-body text-slate-500">
            <span>{t('recordsLoadFailed')}</span>
            <Button size="auto"
              variant="bare"
              type="button"
              onClick={() => void load()}
              className="inline-flex items-center gap-2 rounded-xl border border-line-container bg-white px-4 py-2 text-body font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-4 w-4" />
              {t('reload')}
            </Button>
          </div>
        ) : records.length === 0 ? (
          <div className="font-[weight:inherit] py-16 text-center text-body text-slate-500">
            {t('empty')}
          </div>
        ) : (
          <table className="font-[weight:inherit] w-full min-w-[1000px] border-collapse text-body">
            <thead className="font-[weight:inherit] bg-slate-50 text-left text-label uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">{t('colStatus')}</th>
                {visibleFields.map((field) => (
                  <th key={field.key} className="whitespace-nowrap px-4 py-3 font-medium">
                    {fieldLabel(field)}
                  </th>
                ))}
                <th className="px-4 py-3 font-medium">{t('colSubmittedAt')}</th>
                <th className="px-4 py-3 font-medium">{t('colReview')}</th>
              </tr>
            </thead>
            <tbody>
              {records.map((record) => (
                <tr key={record.id} className="align-top even:bg-muted/30">
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        'inline-flex rounded-md border border-line-container px-2 py-0.5 text-caption font-medium',
                        statusTone(record.status),
                      )}
                    >
                      {statusLabel(record.status)}
                    </span>
                    {record.reviewReason && (
                      <p className="mt-1 max-w-[160px] text-caption text-rose-600">
                        {record.reviewReason}
                      </p>
                    )}
                  </td>
                  {visibleFields.map((field) => (
                    <td key={field.key} className="max-w-[240px] px-4 py-3 text-slate-700">
                      {Array.isArray(record.data?.[field.key])
                        ? (record.data[field.key] as unknown[]).join('、')
                        : String(record.data?.[field.key] ?? '—')}
                    </td>
                  ))}
                  <td className="font-[weight:inherit] whitespace-nowrap px-4 py-3 text-label text-slate-400">
                    {formatDateTimeWithSeconds(record.createdAt, { locale: 'zh-CN' })}
                  </td>
                  <td className="px-4 py-3">
                    {record.status === 'pending' ? (
                      <div className="flex gap-2">
                        <Button size="auto"
                          variant="bare"
                          type="button"
                          disabled={busy === record.id}
                          onClick={() => void review(record, 'approved')}
                          className="font-[weight:inherit] inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-label text-emerald-700 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {t('approve')}
                        </Button>
                        <Button size="auto"
                          variant="bare"
                          type="button"
                          disabled={busy === record.id}
                          onClick={() => void review(record, 'rejected')}
                          className="font-[weight:inherit] inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-label text-rose-700 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          {t('reject')}
                        </Button>
                      </div>
                    ) : (
                      <span className="font-[weight:inherit] text-label text-slate-400">
                        {t('handled')}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {total > PAGE_SIZE && (
        <div className="font-[weight:inherit] flex items-center justify-between gap-3 text-body text-slate-500">
          <span>{t('pageInfo', { page, totalPages, total })}</span>
          <div className="flex gap-2">
            <Button size="auto"
              variant="bare"
              type="button"
              disabled={loading || page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="rounded-md border border-line-container bg-white px-4 py-2 font-medium text-slate-700 disabled:opacity-50"
            >
              {t('prevPage')}
            </Button>
            <Button size="auto"
              variant="bare"
              type="button"
              disabled={loading || page >= totalPages}
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              className="rounded-md border border-line-container bg-white px-4 py-2 font-medium text-slate-700 disabled:opacity-50"
            >
              {t('nextPage')}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
