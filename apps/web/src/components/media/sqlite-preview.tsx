// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import * as React from 'react'
import { AlertCircle } from '@/components/icons/lucide-safe'
import { Database } from 'lucide-react'
import { TruncatedText } from '@/components/common'
import { Button, Loading } from '@ihui/ui-react'
import { fetchPreviewBytes } from '@/lib/preview-source'
import { readSqliteDatabase, type SqliteDatabase, type SqliteValue } from '@/lib/sqlite-reader'
import { cn } from '@/lib/utils'

interface SqlitePreviewProps {
  readonly src: string
  readonly name: string
  readonly ext: string
  readonly className?: string
}

function formatCell(value: SqliteValue | undefined): string {
  if (value === null || value === undefined) return 'NULL'
  if (value instanceof Uint8Array) {
    const hex = Array.from(value.subarray(0, 16), (b) => b.toString(16).padStart(2, '0')).join(' ')
    return `BLOB ${value.length} 字节${value.length > 16 ? ` · ${hex}…` : hex ? ` · ${hex}` : ''}`
  }
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : String(value)
  return value
}

/**
 * SQLite 数据库预览:左侧列出 sqlite_master 中的表/视图,右侧按表读取前 200 行。
 * 纯前端解析,不写盘、不执行 SQL;损坏数据库直接给出错误卡与下载出口。
 */
export function SqlitePreview({ src, name, ext, className }: SqlitePreviewProps) {
  const [database, setDatabase] = React.useState<SqliteDatabase | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [selected, setSelected] = React.useState<string | null>(null)
  const [tableError, setTableError] = React.useState<string | null>(null)

  React.useEffect(() => {
    const controller = new AbortController()
    let disposed = false
    setDatabase(null)
    setSelected(null)
    setError(null)
    setLoading(true)
    void (async () => {
      try {
        const bytes = await fetchPreviewBytes(src, controller.signal)
        const parsed = readSqliteDatabase(bytes)
        if (disposed || controller.signal.aborted) return
        setDatabase(parsed)
        setSelected(parsed.tables[0]?.name ?? null)
      } catch (err) {
        if (disposed || controller.signal.aborted) return
        setError(err instanceof Error ? err.message : 'SQLite 数据库解析失败')
      } finally {
        if (!disposed && !controller.signal.aborted) setLoading(false)
      }
    })()
    return () => {
      disposed = true
      controller.abort()
    }
  }, [src])

  const tableData = React.useMemo(() => {
    if (!database || !selected) return null
    try {
      return database.readTable(selected, 200)
    } catch (err) {
      return { error: err instanceof Error ? err.message : '数据表读取失败' }
    }
  }, [database, selected])

  React.useEffect(() => {
    if (tableData && 'error' in tableData) setTableError(tableData.error)
    else setTableError(null)
  }, [tableData])

  if (loading) {
    return (
      <div
        className={cn(
          'flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-md bg-muted-soft p-6',
          className,
        )}
      >
        <Loading iconOnly size="md" className="h-6 w-6 text-primary" />
        <p className="text-body text-muted-foreground">正在读取 SQLite 数据库 {name}…</p>
      </div>
    )
  }

  if (error || !database) {
    return (
      <div
        role="alert"
        className={cn(
          'flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-md bg-muted-soft p-6 text-center',
          className,
        )}
      >
        <AlertCircle className="h-6 w-6 text-destructive" aria-hidden="true" />
        <p className="text-body font-medium">SQLite 数据库解析失败</p>
        <p className="max-w-md text-label text-muted-foreground">
          {error ?? '文件可能已损坏或不是有效的 SQLite 3 数据库'}
        </p>
        <a
          className="text-label text-primary underline underline-offset-4"
          href={src}
          download={name}
        >
          下载原文件
        </a>
      </div>
    )
  }

  const selectedInfo = database.tables.find((t) => t.name === selected)
  const rows = tableData && !('error' in tableData) ? tableData.rows : []
  const columns = tableData && !('error' in tableData) ? tableData.columns : []
  const truncated = tableData && !('error' in tableData) ? tableData.truncated : false

  return (
    <div className={cn('flex flex-col gap-3 rounded-md bg-muted-soft p-3', className)}>
      <div className="flex flex-wrap items-center gap-2 text-label text-muted-foreground">
        <Database className="h-4 w-4 text-primary" aria-hidden="true" />
        <span className="font-medium text-foreground">{name}</span>
        <span>
          · {database.tables.length} 个表/视图 · 页大小 {database.pageSize} 字节 ·{' '}
          {database.pageCount} 页 · {database.encoding}
        </span>
        <span className="ml-auto">{ext.toUpperCase()} 数据库浏览</span>
      </div>
      <div className="grid gap-3 md:grid-cols-[minmax(180px,240px)_minmax(0,1fr)]">
        <div className="flex max-h-[540px] flex-col overflow-auto rounded-md border border-line-container bg-background p-1">
          {database.tables.map((table) => (
            <Button
              size="sm"
              key={`${table.type}:${table.name}`}
              type="button"
              variant="ghost"
              className={cn(
                'flex w-full text-left text-body',
                selected === table.name && 'bg-muted text-primary',
              )}
              onClick={() => setSelected(table.name)}
            >
              <span className="shrink-0 rounded bg-secondary px-1.5 py-0.5 text-label text-muted-foreground">
                {table.type === 'view' ? '视图' : '表'}
              </span>
              <span className="truncate">{table.name}</span>
            </Button>
          ))}
        </div>
        <div className="flex min-h-[260px] min-w-0 flex-col rounded-md border border-line-container bg-background">
          <div className="flex flex-wrap items-center gap-2 border-b border-line-container px-3 py-2 text-label text-muted-foreground">
            <span className="font-medium text-foreground">{selectedInfo?.name ?? '未选择表'}</span>
            <span>
              · {rows.length} 行{truncated ? '（仅显示前 200 行）' : ''}
            </span>
          </div>
          {tableError ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
              <AlertCircle className="h-5 w-5 text-destructive" aria-hidden="true" />
              <p className="text-label text-muted-foreground">{tableError}</p>
            </div>
          ) : (
            <div className="max-h-[480px] overflow-auto">
              <table className="w-full border-collapse text-left text-label">
                <thead className="sticky top-0 bg-muted">
                  <tr>
                    {columns.map((column, index) => (
                      <th
                        key={`${column}:${index}`}
                        className="whitespace-nowrap border-b border-r border-line-container px-3 py-2 font-medium text-foreground last:border-r-0"
                      >
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, rowIndex) => (
                    <tr key={rowIndex} className="hover:bg-muted/40">
                      {columns.map((_, cellIndex) => (
                        <td
                          key={cellIndex}
                          className="max-w-[280px] border-b border-r border-line-divider px-3 py-1.5 text-body last:border-r-0"
                        >
                          <TruncatedText
                            value={formatCell(row[cellIndex])}
                            className="max-w-[280px]"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {selectedInfo?.sql ? (
            <pre className="max-h-[120px] overflow-auto border-t border-line-container bg-muted-soft px-3 py-2 text-label text-muted-foreground whitespace-pre-wrap">
              {selectedInfo.sql}
            </pre>
          ) : null}
        </div>
      </div>
    </div>
  )
}
