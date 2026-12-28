// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import * as React from 'react'
import { AlertCircle } from '@/components/icons/lucide-safe'
import { Button, Loading } from '@ihui/ui-react'
import { ArchivePreview } from './archive-preview'
import { FilePreview } from './FilePreview'
import { fetchPreviewBytes } from '@/lib/preview-source'
import { openIworkPreview, type IworkPreviewResult } from '@/lib/iwork-reader'
import { cn } from '@/lib/utils'

interface IworkPreviewProps {
  readonly src: string
  readonly name: string
  readonly ext: string
  readonly className?: string
}

function extOfPreviewPath(path: string | undefined, fallback: string): string {
  if (!path) return fallback
  const lower = path.toLowerCase()
  if (lower.endsWith('.pdf')) return 'pdf'
  if (lower.endsWith('.png')) return 'png'
  if (lower.endsWith('.webp')) return 'webp'
  return 'jpg'
}

/**
 * Apple iWork（pages / numbers / key）预览：
 * 默认渲染文档内嵌 QuickLook 预览（PDF 或缩略图），右上角可切到归档目录查看包内文件。
 */
export function IworkPreview({ src, name, ext, className }: IworkPreviewProps) {
  const [mode, setMode] = React.useState<'preview' | 'archive'>('preview')
  const [result, setResult] = React.useState<IworkPreviewResult | null>(null)
  const [url, setUrl] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(true)

  React.useEffect(() => {
    const controller = new AbortController()
    let disposed = false
    let objectUrl: string | null = null
    setResult(null)
    setUrl(null)
    setError(null)
    setLoading(true)
    setMode('preview')
    void (async () => {
      try {
        const bytes = await fetchPreviewBytes(src, controller.signal)
        const opened = await openIworkPreview(bytes)
        if (disposed || controller.signal.aborted) return
        setResult(opened)
        if (opened.kind !== 'none' && opened.bytes && opened.mime) {
          const blob = new Blob([opened.bytes.slice()], { type: opened.mime })
          objectUrl = URL.createObjectURL(blob)
          setUrl(objectUrl)
        }
      } catch (err) {
        if (disposed || controller.signal.aborted) return
        setError(err instanceof Error ? err.message : 'iWork 文档解析失败')
      } finally {
        if (!disposed && !controller.signal.aborted) setLoading(false)
      }
    })()
    return () => {
      disposed = true
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [src, name, ext])

  const previewExt = extOfPreviewPath(result?.path, result?.kind === 'pdf' ? 'pdf' : 'jpg')

  return (
    <div className={cn('flex flex-col gap-3 rounded-md bg-muted/20 p-3', className)}>
      <div className="flex flex-wrap items-center gap-2 text-label text-muted-foreground">
        <span className="rounded bg-background px-2 py-0.5 font-medium text-foreground">
          {ext.toUpperCase()} 文档
        </span>
        <span className="truncate font-medium text-foreground">{name}</span>
        {result && result.kind !== 'none' ? (
          <span>· 内嵌快速查看预览（{result.kind === 'pdf' ? 'PDF' : '缩略图'}）</span>
        ) : null}
        <div className="ml-auto flex items-center gap-1">
          <Button
            type="button"
            size="sm"
            variant={mode === 'preview' ? undefined : 'bare'}
            onClick={() => setMode('preview')}
          >
            文档预览
          </Button>
          <Button
            type="button"
            size="sm"
            variant={mode === 'archive' ? undefined : 'bare'}
            onClick={() => setMode('archive')}
          >
            归档目录
          </Button>
        </div>
      </div>

      {mode === 'archive' ? (
        <ArchivePreview src={src} name={name} ext={ext} />
      ) : loading ? (
        <div className="flex min-h-[320px] flex-col items-center justify-center gap-3 rounded-md border border-line-container bg-background p-6">
          <Loading iconOnly size="md" className="h-6 w-6 text-primary" />
          <p className="text-label text-muted-foreground">正在读取 iWork 内嵌预览…</p>
        </div>
      ) : error ? (
        <div
          role="alert"
          className="flex min-h-[280px] flex-col items-center justify-center gap-2 rounded-md border border-line-container bg-background p-6 text-center"
        >
          <AlertCircle className="h-6 w-6 text-destructive" aria-hidden="true" />
          <p className="text-body font-medium">iWork 文档解析失败</p>
          <p className="max-w-md text-label text-muted-foreground">{error}</p>
          <a
            className="mt-1 rounded border border-line-container px-3 py-1.5 text-label text-primary hover:bg-muted"
            href={src}
            download={name}
          >
            下载原文件
          </a>
        </div>
      ) : result && result.kind !== 'none' && url ? (
        <>
          <div className="overflow-hidden rounded-md border border-line-container bg-background">
            <FilePreview
              url={url}
              type={result.kind === 'pdf' ? 'pdf' : 'image'}
              name={name}
              ext={previewExt}
              className="h-[560px]"
            />
          </div>
          <p className="text-label text-muted-foreground">{result.note}</p>
        </>
      ) : (
        <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-md border border-line-container bg-background p-6 text-center">
          <AlertCircle className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
          <p className="max-w-xl text-label text-muted-foreground">{result?.note}</p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button type="button" size="sm" onClick={() => setMode('archive')}>
              查看归档目录
            </Button>
            <a
              className="rounded border border-line-container px-3 py-1.5 text-label text-primary hover:bg-muted"
              href={src}
              download={name}
            >
              下载原文件
            </a>
          </div>
        </div>
      )}
    </div>
  )
}
