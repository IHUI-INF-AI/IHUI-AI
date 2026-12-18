// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 数据管理：集合记录、审核、CSV 导入。只对创建者/数据协作者开放。

'use client'

import * as React from 'react'
import { useLocale, useTranslations } from 'next-intl'
import {
  ArrowLeft,
  CheckCircle2,
  CircleAlert,
  Database,
  FileUp,
  ChevronLeft,
  Loader2,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react'

import type { GenAppApiRecord, GenAppDetail } from './types'
import { importRecords, listRecords, reviewRecord } from './client'
import { usePrompt } from '@/hooks/use-confirm'
import { cn } from '@/lib/utils'
import { fieldLabel, statusTone } from './spec'
import { Button, NativeSelect, SearchInput } from '@ihui/ui-react'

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

function statusKey(
  status: string,
  translate: (key: 'statusPending' | 'statusApproved' | 'statusRejected' | 'statusCancelled') => string,
): string {
  if (status === 'approved') return translate('statusApproved')
  if (status === 'rejected') return translate('statusRejected')
  if (status === 'cancelled') return translate('statusCancelled')
  return translate('statusPending')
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
  const locale = useLocale()
  const collection = app.spec.collections.find((item) => item.key === collectionKey)
  const [records, setRecords] = React.useState<GenAppApiRecord[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [status, setStatus] = React.useState('')
  const [query, setQuery] = React.useState('')
  const [busy, setBusy] = React.useState<string | null>(null)
  const [notice, setNotice] = React.useState<string | null>(null)
  const [importing, setImporting] = React.useState(false)
  const { prompt, PromptDialogRenderer } = usePrompt()

  const load = React.useCallback(async () => {
    if (!collection) return
    setLoading(true)
    setError(null)
    try {
      const result = await listRecords(app.id, {
        collection: collection.key,
        status: status || undefined,
        q: query || undefined,
        pageSize: 200,
      })
      setRecords(result.items)
    } catch (err) {
      setError(err instanceof Error ? err.message : t('loadFailed'))
    } finally {
      setLoading(false)
    }
  }, [app.id, collection, query, status])

  React.useEffect(() => {
    void load()
  }, [load])

  if (!collection) {
    return (
      <div className="font-[weight:inherit] p-8 text-body text-slate-500">
        {t('collectionMissing')}
        {/* back-label-exempt: 已配 ChevronLeft 矢量箭头,「返回」是按钮标签不是箭头替代 */}
        <button
          type="button"
          onClick={onBack}
          className="ml-2 text-[var(--gen-primary,#0f766e)] underline"
        >
          <ChevronLeft aria-hidden="true" className="inline size-4 align-[-3px]" />
          <span>{t('back')}</span>
        </button>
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
      setError(err instanceof Error ? err.message : t('reviewFailed'))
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
      setError(err instanceof Error ? err.message : t('importFailed'))
    } finally {
      setImporting(false)
    }
  }

  const visibleFields = collection.fields.slice(0, 8)

  return (
    <div className="mx-auto max-w-[1500px] space-y-5 p-4 sm:p-6 lg:p-8">
      <PromptDialogRenderer />
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 text-label font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t('backApp')}
          </button>
          <div className="mt-2 flex items-center gap-2 text-label font-medium text-[var(--gen-primary,#0f766e)]">
            <Database className="h-4 w-4" />
            {t('title')}
          </div>
          <h1 className="mt-1 page-title text-slate-900">{collection.name}</h1>
          <p className="font-[weight:inherit] mt-1 text-body text-slate-500">
            {t('summary', { count: records.length })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-stroke-default bg-white px-4 py-2 text-body font-medium text-slate-700 hover:bg-slate-50">
            {importing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileUp className="h-4 w-4" />
            )}
            {t('importCsv')}
            <input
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
          <Button
            variant="bare"
            type="button"
            onClick={() => void load()}
            className="h-auto inline-flex items-center gap-2 rounded-xl border border-stroke-default bg-white px-4 py-2 text-body font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            {t('refresh')}
          </Button>
        </div>
      </header>

      {(notice || error) && (
        <div
          className={cn(
            'font-[weight:inherit] flex items-center gap-2 rounded-xl border border-stroke-default px-4 py-3 text-body',
            error
              ? 'border-stroke-danger bg-rose-50 text-rose-700'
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
          className="font-[weight:inherit] rounded-md border border-stroke-default px-3 py-2 text-body"
        >
          <option value="">{t('allStatus')}</option>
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
            <Loader2 className="h-4 w-4 animate-spin" />
            {t('loading')}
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
                        'inline-flex rounded-md border border-stroke-default px-2 py-0.5 text-caption font-medium',
                        statusTone(record.status),
                      )}
                    >
                      {statusKey(record.status, t)}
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
                        ? (record.data[field.key] as unknown[]).join(', ')
                        : String(record.data?.[field.key] ?? '—')}
                    </td>
                  ))}
                  <td className="font-[weight:inherit] whitespace-nowrap px-4 py-3 text-label text-slate-400">
                    {new Date(record.createdAt).toLocaleString(locale)}
                  </td>
                  <td className="px-4 py-3">
                    {record.status === 'pending' ? (
                      <div className="flex gap-2">
                        <Button
                          variant="bare"
                          type="button"
                          disabled={busy === record.id}
                          onClick={() => void review(record, 'approved')}
                          className="h-auto font-[weight:inherit] inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-label text-emerald-700 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {t('approve')}
                        </Button>
                        <Button
                          variant="bare"
                          type="button"
                          disabled={busy === record.id}
                          onClick={() => void review(record, 'rejected')}
                          className="h-auto font-[weight:inherit] inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-label text-rose-700 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          {t('reject')}
                        </Button>
                      </div>
                    ) : (
                      <span className="font-[weight:inherit] text-label text-slate-400">
                        {t('processed')}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
