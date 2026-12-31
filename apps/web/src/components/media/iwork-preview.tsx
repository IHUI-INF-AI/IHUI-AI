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

type IworkRenderedLike = {
  unmount?: () => void | Promise<void>
  destroy?: () => void | Promise<void>
  $destroy?: () => void | Promise<void>
}

function disposeRendered(instance: IworkRenderedLike | null): void {
  if (!instance) return
  try {
    let pending: void | Promise<void> | undefined
    if (typeof instance.unmount === 'function') pending = instance.unmount()
    else if (typeof instance.$destroy === 'function') pending = instance.$destroy()
    else if (typeof instance.destroy === 'function') pending = instance.destroy()
    if (pending && typeof pending.then === 'function') void pending.catch(() => undefined)
  } catch {
    // 卸载清理失败不影响用户继续查看文档
  }
}

/**
 * Apple iWork（pages / numbers / key）预览：
 * 默认渲染文档内嵌 QuickLook 预览（PDF 或缩略图），右上角可切到归档目录查看包内文件。
 */
export function IworkPreview({ src, name, ext, className }: IworkPreviewProps) {
  const [mode, setMode] = React.useState<'preview' | 'archive'>('preview')
  const [result, setResult] = React.useState<IworkPreviewResult | null>(null)
  const [bytes, setBytes] = React.useState<Uint8Array | null>(null)
  const [url, setUrl] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [renderState, setRenderState] = React.useState<'idle' | 'loading' | 'ready' | 'error'>(
    'idle',
  )
  const [renderError, setRenderError] = React.useState<string | null>(null)
  const [renderKey, setRenderKey] = React.useState(0)
  const renderHostRef = React.useRef<HTMLDivElement | null>(null)
  const renderedRef = React.useRef<IworkRenderedLike | null>(null)

  React.useEffect(() => {
    const controller = new AbortController()
    let disposed = false
    let objectUrl: string | null = null
    setResult(null)
    setBytes(null)
    setUrl(null)
    setError(null)
    setLoading(true)
    setRenderState('idle')
    setRenderError(null)
    setMode('preview')
    void (async () => {
      try {
        const loaded = await fetchPreviewBytes(src, controller.signal)
        const opened = await openIworkPreview(loaded)
        if (disposed || controller.signal.aborted) return
        setResult(opened)
        setBytes(loaded)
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

  // 没有内嵌 QuickLook 预览时，直接用 renderer-iwork 解析 IWA 文档结构并渲染
  React.useEffect(() => {
    if (loading || mode !== 'preview' || !result || result.kind !== 'none' || !bytes) return
    const host = renderHostRef.current
    if (!host) return
    const controller = new AbortController()
    let cancelled = false
    const type =
      ext === 'pages' ? 'pages' : ext === 'numbers' ? 'numbers' : ext === 'key' ? 'keynote' : null
    if (!type) {
      setRenderError(`不支持的 iWork 文档类型：${ext}`)
      setRenderState('error')
      return
    }
    setRenderState('loading')
    setRenderError(null)
    host.innerHTML = ''
    void (async () => {
      try {
        const mod = await import('@file-viewer/renderer-iwork')
        const buffer = bytes.slice().buffer as ArrayBuffer
        const instance = await mod.renderFileViewerIwork(buffer, host, type, {
          filename: name,
          signal: controller.signal,
          options: { iwork: { useWorker: false } },
        })
        if (cancelled) {
          disposeRendered(instance as unknown as IworkRenderedLike)
          return
        }
        renderedRef.current = instance as unknown as IworkRenderedLike
        setRenderState('ready')
      } catch (err) {
        if (cancelled) return
        host.innerHTML = ''
        setRenderError(err instanceof Error ? err.message : 'iWork 文档结构渲染失败')
        setRenderState('error')
      }
    })()
    return () => {
      cancelled = true
      controller.abort()
      disposeRendered(renderedRef.current)
      renderedRef.current = null
      host.innerHTML = ''
    }
  }, [loading, mode, result, bytes, ext, name, renderKey])

  const previewExt = extOfPreviewPath(result?.path, result?.kind === 'pdf' ? 'pdf' : 'jpg')

  return (
    <div className={cn('flex flex-col gap-3 rounded-md bg-muted-soft p-3', className)}>
      <div className="flex flex-wrap items-center gap-2 text-label text-muted-foreground">
        <span className="rounded bg-background px-2 py-0.5 font-medium text-foreground">
          {ext.toUpperCase()} 文档
        </span>
        <span className="truncate font-medium text-foreground">{name}</span>
        {result && result.kind !== 'none' ? (
          <span>· 内嵌快速查看预览（{result.kind === 'pdf' ? 'PDF' : '缩略图'}）</span>
        ) : result && result.kind === 'none' && renderState === 'ready' ? (
          <span>· 直接解析 iWork 文档结构（IWA）</span>
        ) : null}
        <div className="ml-auto flex items-center gap-1">
          <Button
            type="button"
            size="sm"
            variant={mode === 'preview' ? 'default' : 'ghost'}
            onClick={() => setMode('preview')}
          >
            文档预览
          </Button>
          <Button
            type="button"
            size="sm"
            variant={mode === 'archive' ? 'default' : 'ghost'}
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
      ) : result ? (
        <div className="flex flex-col gap-2">
          <div className="relative overflow-auto rounded-md border border-line-container bg-background p-3">
            <div ref={renderHostRef} className="min-h-[320px]" />
            {renderState === 'loading' || renderState === 'idle' ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/90">
                <Loading iconOnly size="md" className="h-6 w-6 text-primary" />
                <p className="text-label text-muted-foreground">正在解析 iWork 文档结构（IWA）…</p>
              </div>
            ) : null}
          </div>
          {renderState === 'error' ? (
            <div
              role="alert"
              className="flex flex-col items-center gap-2 rounded-md border border-line-container bg-background p-4 text-center"
            >
              <AlertCircle className="h-5 w-5 text-destructive" aria-hidden="true" />
              <p className="text-body font-medium">iWork 文档结构渲染失败</p>
              <p className="max-w-xl text-label text-muted-foreground">
                {renderError ?? result.note}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button type="button" size="sm" onClick={() => setRenderKey((value) => value + 1)}>
                  重试结构渲染
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setMode('archive')}>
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
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-label text-muted-foreground">
                {renderState === 'ready' ? '已直接解析文档内部 IWA 结构并渲染。' : result.note}
              </p>
              <div className="flex items-center gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => setMode('archive')}>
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
      ) : null}
    </div>
  )
}
