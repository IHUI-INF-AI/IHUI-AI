// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import * as React from 'react'
import { AlertCircle } from '@/components/icons/lucide-safe'
import { Table2 } from 'lucide-react'
import { TruncatedText } from '@/components/common'
import { Loading } from '@ihui/ui-react'
import {
  datasetKindOf,
  readAvroTable,
  readOrcMetadata,
  readParquetTable,
  type DatasetCell,
  type DatasetTable,
} from '@/lib/dataset-reader'
import { fetchPreviewBytes } from '@/lib/preview-source'
import { cn } from '@/lib/utils'

interface DatasetPreviewProps {
  readonly src: string
  readonly name: string
  readonly ext: string
  readonly className?: string
}

function formatDatasetCell(value: DatasetCell | undefined): string {
  if (value === null || value === undefined) return 'NULL'
  if (value instanceof Uint8Array) {
    const hex = Array.from(value.subarray(0, 12), (b) => b.toString(16).padStart(2, '0')).join(' ')
    return `BLOB ${value.length} 字节${hex ? ` · ${hex}${value.length > 12 ? '…' : ''}` : ''}`
  }
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value)
    } catch {
      return String(value)
    }
  }
  return String(value)
}

/** Parquet / Avro / ORC 数据集预览:展示列结构与前 200 行表格。 */
export function DatasetPreview({ src, name, ext, className }: DatasetPreviewProps) {
  const [table, setTable] = React.useState<DatasetTable | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(true)

  React.useEffect(() => {
    const controller = new AbortController()
    let disposed = false
    setTable(null)
    setError(null)
    setLoading(true)
    void (async () => {
      try {
        const bytes = await fetchPreviewBytes(src, controller.signal)
        const kind = datasetKindOf(ext)
        let parsed: DatasetTable
        if (kind === 'parquet') parsed = await readParquetTable(bytes, 200)
        else if (kind === 'avro') parsed = await readAvroTable(bytes, 200)
        else if (kind === 'orc') parsed = await readOrcMetadata(bytes)
        else throw new Error(`不支持的数据集格式:${ext}`)
        if (disposed || controller.signal.aborted) return
        setTable(parsed)
      } catch (err) {
        if (disposed || controller.signal.aborted) return
        setError(err instanceof Error ? err.message : '数据集文件解析失败')
      } finally {
        if (!disposed && !controller.signal.aborted) setLoading(false)
      }
    })()
    return () => {
      disposed = true
      controller.abort()
    }
  }, [src, ext])

  if (loading) {
    return (
      <div
        className={cn(
          'flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-md bg-muted-soft p-6',
          className,
        )}
      >
        <Loading iconOnly size="md" className="h-6 w-6 text-primary" />
        <p className="text-body text-muted-foreground">正在读取数据集 {name}…</p>
      </div>
    )
  }

  if (error || !table) {
    return (
      <div
        role="alert"
        className={cn(
          'flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-md bg-muted-soft p-6 text-center',
          className,
        )}
      >
        <AlertCircle className="h-6 w-6 text-destructive" aria-hidden="true" />
        <p className="text-body font-medium">数据集解析失败</p>
        <p className="max-w-md text-label text-muted-foreground">
          {error ?? '文件可能已损坏或不是受支持的数据集格式'}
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

  return (
    <div className={cn('flex flex-col gap-3 rounded-md bg-muted-soft p-3', className)}>
      <div className="flex flex-wrap items-center gap-2 text-label text-muted-foreground">
        <Table2 className="h-4 w-4 text-primary" aria-hidden="true" />
        <span className="font-medium text-foreground">{name}</span>
        <span>
          · {table.columns.length} 列 ·{' '}
          {table.metadataOnly
            ? `${table.totalRows ?? 0} 行（仅元数据）`
            : `${table.rows.length} 行${table.truncated ? `（共 ${table.totalRows ?? '更多'} 行，仅显示前 200 行）` : ''}`}
        </span>
        <span className="ml-auto">{ext.toUpperCase()} 数据集</span>
      </div>
      {table.note ? (
        <p className="rounded-md border border-line-container bg-background px-2.5 py-1.5 text-label text-muted-foreground">
          {table.note}
        </p>
      ) : null}
      {table.metadataOnly ? (
        <div className="flex flex-col gap-2 rounded-md border border-line-container bg-background p-3">
          <p className="text-label text-muted-foreground">列结构</p>
          <div className="flex flex-wrap gap-1.5">
            {table.columns.map((column) => (
              <span
                key={column}
                className="rounded bg-secondary px-2 py-1 text-label text-foreground"
              >
                {column}
              </span>
            ))}
          </div>
          <p className="text-label text-muted-foreground">
            ORC 使用列式压缩编码，当前版本先提供列结构与总行数元数据；完整行解码将在后续批次补齐。
          </p>
        </div>
      ) : (
        <div className="max-h-[520px] overflow-auto rounded-md border border-line-container bg-background">
          <table className="w-full border-collapse text-left text-label">
            <thead className="sticky top-0 bg-muted">
              <tr>
                {table.columns.map((column, index) => (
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
              {table.rows.map((row, rowIndex) => (
                <tr key={rowIndex} className="hover:bg-muted/40">
                  {table.columns.map((_, cellIndex) => (
                    <td
                      key={cellIndex}
                      className="max-w-[280px] border-b border-r border-line-divider px-3 py-1.5 text-body last:border-r-0"
                    >
                      <TruncatedText
                        value={formatDatasetCell(row[cellIndex])}
                        className="max-w-[280px]"
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {table.rows.length === 0 ? (
            <p className="p-4 text-center text-label text-muted-foreground">
              数据集没有可显示的行。
            </p>
          ) : null}
        </div>
      )}
    </div>
  )
}
