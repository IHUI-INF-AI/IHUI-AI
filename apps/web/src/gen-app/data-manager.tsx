// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 数据管理：集合记录、审核、CSV 导入。只对创建者/数据协作者开放。

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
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
import { Loading, Button, NativeSelect } from '@ihui/ui-react'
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
      setError(toFriendlyOr(err, '加载失败'))
    } finally {
      if (requestId === requestIdRef.current) setLoading(false)
    }
  }, [app.id, collection, debouncedQuery, page, status])

  React.useEffect(() => {
    void load()
  }, [load])

  if (!collection) {
    return (
      <div className="font-[weight:inherit] p-8 text-body text-slate-500">
        数据集合不存在。
        {/* back-label-exempt: 已配 ChevronLeft 矢量箭头,「返回」是按钮标签不是箭头替代 */}
        <Button
          variant="bare"
          size="auto"
          type="button"
          onClick={onBack}
          className="ml-2 text-[var(--gen-primary,#0f766e)] underline"
        >
          <ChevronLeft aria-hidden="true" className="inline size-4 align-[-3px]" />
          <span>返回</span>
        </Button>
      </div>
    )
  }

  const review = async (record: GenAppApiRecord, next: 'approved' | 'rejected') => {
    let reason: string | undefined
    if (next === 'rejected') {
      const input = await prompt({
        title: '驳回记录',
        description: '请输入驳回原因，访客可见。',
        placeholder: '例如：信息不完整，请补充联系方式',
        confirmText: '确认驳回',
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
      setNotice(next === 'approved' ? '已通过' : '已驳回')
    } catch (err) {
      setError(toFriendlyOr(err, '审核失败'))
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
      if (!headers.length) throw new Error('CSV 没有表头')
      const allowed = new Set(collection.fields.map((field) => field.key))
      const keyedRows = rows.map((row) => {
        const next: Record<string, unknown> = {}
        for (const [header, value] of Object.entries(row)) {
          if (allowed.has(header)) next[header] = value
        }
        return next
      })
      if (keyedRows.length === 0) throw new Error('CSV 没有数据行')
      const result = await importRecords(app.id, {
        collection: collection.key,
        rows: keyedRows,
        idempotencyKey: `${Date.now()}-${file.name}`,
      })
      setNotice(`导入完成：成功 ${result.imported} 条，跳过 ${result.skipped} 条`)
      await load()
    } catch (err) {
      setError(toFriendlyOr(err, '导入失败'))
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
            variant="bare"
            size="auto"
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 text-label font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            返回应用
          </Button>
          <div className="mt-2 flex items-center gap-2 text-label font-medium text-[var(--gen-primary,#0f766e)]">
            <Database className="h-4 w-4" />
            数据管理
          </div>
          <h1 className="mt-1 page-title text-slate-900">{collection.name}</h1>
          <p className="font-[weight:inherit] mt-1 text-body text-slate-500">
            共 {total} 条记录 · 访客提交后进入审核流，通过后锁定，只能驳回重提。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-line-container bg-white px-4 py-2 text-body font-medium text-slate-700 hover:bg-slate-50">
            {importing ? (
              <Loading iconOnly size="md" className="h-4 w-4" />
            ) : (
              <FileUp className="h-4 w-4" />
            )}
            导入 CSV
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
            className="h-auto inline-flex items-center gap-2 rounded-xl border border-line-container bg-white px-4 py-2 text-body font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            刷新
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
          placeholder="搜索记录内容"
          wrapperClassName="min-w-[220px] flex-1"
        />
        <NativeSelect
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          className="font-[weight:inherit] rounded-md border border-line-container px-3 py-2 text-body"
        >
          <option value="">全部状态</option>
          <option value="pending">待审核</option>
          <option value="approved">已通过</option>
          <option value="rejected">已驳回</option>
          <option value="cancelled">已取消</option>
        </NativeSelect>
        <span className="font-[weight:inherit] inline-flex items-center gap-1 text-label text-slate-400">
          <ShieldCheck className="h-3.5 w-3.5" />
          普通用户不可导出
        </span>
      </div>

      <div className="overflow-x-auto rounded-2xl bg-white shadow-elevation-sm">
        {loading ? (
          <div className="font-[weight:inherit] flex items-center justify-center gap-2 py-16 text-body text-slate-500">
            <Loading iconOnly size="md" className="h-4 w-4" />
            加载中…
          </div>
        ) : error && records.length === 0 ? (
          <div className="font-[weight:inherit] flex flex-col items-center gap-3 py-16 text-body text-slate-500">
            <span>记录加载失败，请重试</span>
            <Button
              variant="bare"
              type="button"
              onClick={() => void load()}
              className="h-auto inline-flex items-center gap-2 rounded-xl border border-line-container bg-white px-4 py-2 text-body font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-4 w-4" />
              重新加载
            </Button>
          </div>
        ) : records.length === 0 ? (
          <div className="font-[weight:inherit] py-16 text-center text-body text-slate-500">
            暂无记录
          </div>
        ) : (
          <table className="font-[weight:inherit] w-full min-w-[1000px] border-collapse text-body">
            <thead className="font-[weight:inherit] bg-slate-50 text-left text-label uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">状态</th>
                {visibleFields.map((field) => (
                  <th key={field.key} className="whitespace-nowrap px-4 py-3 font-medium">
                    {fieldLabel(field)}
                  </th>
                ))}
                <th className="px-4 py-3 font-medium">提交时间</th>
                <th className="px-4 py-3 font-medium">审核</th>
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
                        <Button
                          variant="bare"
                          type="button"
                          disabled={busy === record.id}
                          onClick={() => void review(record, 'approved')}
                          className="h-auto font-[weight:inherit] inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-label text-emerald-700 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          通过
                        </Button>
                        <Button
                          variant="bare"
                          type="button"
                          disabled={busy === record.id}
                          onClick={() => void review(record, 'rejected')}
                          className="h-auto font-[weight:inherit] inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-label text-rose-700 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          驳回
                        </Button>
                      </div>
                    ) : (
                      <span className="font-[weight:inherit] text-label text-slate-400">
                        已处理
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
          <span>
            第 {page} / {totalPages} 页，共 {total} 条
          </span>
          <div className="flex gap-2">
            <Button
              variant="bare"
              type="button"
              disabled={loading || page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              className="h-auto rounded-md border border-line-container bg-white px-4 py-2 font-medium text-slate-700 disabled:opacity-50"
            >
              上一页
            </Button>
            <Button
              variant="bare"
              type="button"
              disabled={loading || page >= totalPages}
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              className="h-auto rounded-md border border-line-container bg-white px-4 py-2 font-medium text-slate-700 disabled:opacity-50"
            >
              下一页
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
