// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import * as React from 'react'
import { AlertCircle } from '@/components/icons/lucide-safe'
import { Button, Loading, NativeSelect } from '@ihui/ui-react'
import { ArchivePreview } from './archive-preview'
import { fetchPreviewBytes } from '@/lib/preview-source'
import { openXps, type XpsDocument } from '@/lib/xps-reader'
import { cn } from '@/lib/utils'

interface XpsPreviewProps {
  readonly src: string
  readonly name: string
  readonly ext: string
  readonly className?: string
}

/**
 * XPS / OXPS 分页预览：
 * 默认展示纯前端解析出的固定页（文本 / 矢量 / 内嵌位图），右上角可切到归档目录查看包内资源。
 */
export function XpsPreview({ src, name, ext, className }: XpsPreviewProps) {
  const [mode, setMode] = React.useState<'document' | 'archive'>('document')
  const [doc, setDoc] = React.useState<XpsDocument | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [pageIndex, setPageIndex] = React.useState(0)
  const [loadedFontCount, setLoadedFontCount] = React.useState(0)

  React.useEffect(() => {
    const controller = new AbortController()
    let disposed = false
    setDoc(null)
    setError(null)
    setLoading(true)
    setPageIndex(0)
    setMode('document')
    void (async () => {
      try {
        const bytes = await fetchPreviewBytes(src, controller.signal)
        const opened = await openXps(bytes)
        if (disposed || controller.signal.aborted) return
        setDoc(opened)
      } catch (err) {
        if (disposed || controller.signal.aborted) return
        setError(err instanceof Error ? err.message : 'XPS/OXPS 解析失败')
      } finally {
        if (!disposed && !controller.signal.aborted) setLoading(false)
      }
    })()
    return () => {
      disposed = true
      controller.abort()
    }
  }, [src, name, ext])

  React.useEffect(() => {
    setLoadedFontCount(0)
    if (!doc || doc.fonts.length === 0) return
    let cancelled = false
    const faces: FontFace[] = []
    void (async () => {
      if (typeof FontFace === 'undefined' || typeof document === 'undefined' || !document.fonts) {
        return
      }
      let added = 0
      for (const font of doc.fonts) {
        try {
          const copy = new Uint8Array(font.bytes.byteLength)
          copy.set(font.bytes)
          const loaded = await new FontFace(font.family, copy.buffer as ArrayBuffer).load()
          if (cancelled) return
          document.fonts.add(loaded)
          faces.push(loaded)
          added += 1
        } catch {
          // 单个内嵌字体损坏或格式不受支持时，继续加载其余字体并回落系统字体。
        }
      }
      if (!cancelled) setLoadedFontCount(added)
    })()
    return () => {
      cancelled = true
      if (typeof document !== 'undefined' && document.fonts) {
        for (const face of faces) document.fonts.delete(face)
      }
    }
  }, [doc])

  const page = doc ? (doc.pages[Math.min(pageIndex, doc.pages.length - 1)] ?? null) : null

  return (
    <div className={cn('flex flex-col gap-3 rounded-md bg-muted-soft p-3', className)}>
      <div className="flex flex-wrap items-center gap-2 text-label text-muted-foreground">
        <span className="rounded bg-background px-2 py-0.5 font-medium text-foreground">
          {ext.toUpperCase()} 分页文档
        </span>
        <span className="truncate font-medium text-foreground">{name}</span>
        {doc && page ? (
          <span>
            · 共 {doc.pages.length} 页 · 第 {page.index + 1} 页
          </span>
        ) : null}
        <div className="ml-auto flex items-center gap-1">
          <Button
            type="button"
            size="sm"
            variant={mode === 'document' ? 'default' : 'ghost'}
            onClick={() => setMode('document')}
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
          <p className="text-label text-muted-foreground">正在解析 XPS 固定页…</p>
        </div>
      ) : error || !doc || !page ? (
        <div
          role="alert"
          className="flex min-h-[280px] flex-col items-center justify-center gap-2 rounded-md border border-line-container bg-background p-6 text-center"
        >
          <AlertCircle className="h-6 w-6 text-destructive" aria-hidden="true" />
          <p className="text-body font-medium">XPS/OXPS 解析失败</p>
          <p className="max-w-md text-label text-muted-foreground">
            {error ?? '文件中没有可渲染的固定页'}
          </p>
          <a
            className="mt-1 rounded border border-line-container px-3 py-1.5 text-label text-primary hover:bg-muted"
            href={src}
            download={name}
          >
            下载原文件
          </a>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 rounded-md border border-line-container bg-background px-2.5 py-1.5 text-label text-muted-foreground">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={pageIndex <= 0}
              onClick={() => setPageIndex((index) => Math.max(0, index - 1))}
            >
              上一页
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={pageIndex >= doc.pages.length - 1}
              onClick={() => setPageIndex((index) => Math.min(doc.pages.length - 1, index + 1))}
            >
              下一页
            </Button>
            <label className="flex items-center gap-1.5">
              <span>跳到</span>
              <NativeSelect
                aria-label="选择 XPS 页码"
                className="h-7 rounded-md border border-line-container bg-background px-1.5 text-label text-foreground"
                value={page.index}
                onChange={(event) => setPageIndex(Number(event.target.value) || 0)}
              >
                {doc.pages.map((item) => (
                  <option key={item.index} value={item.index}>
                    第 {item.index + 1} 页
                  </option>
                ))}
              </NativeSelect>
            </label>
            <span className="ml-auto">
              页面尺寸 {Math.round(page.width)} × {Math.round(page.height)}（96 DPI 固定页坐标）
            </span>
          </div>
          <div className="max-h-[620px] overflow-auto rounded-md border border-line-container bg-muted-soft p-3">
            <svg
              viewBox={`0 0 ${page.width} ${page.height}`}
              className="mx-auto block h-auto w-full max-w-[860px] rounded-xs bg-white shadow-elevation-sm"
              role="img"
              aria-label={`${name} 第 ${page.index + 1} 页`}
            >
              <defs>
                {page.items.map((item, index) => {
                  if (item.kind !== 'image') return null
                  return (
                    <clipPath
                      key={`clip-${page.index}-${index}`}
                      id={`xps-clip-${page.index}-${index}`}
                    >
                      <path d={item.clipD} />
                    </clipPath>
                  )
                })}
              </defs>
              <rect x={0} y={0} width={page.width} height={page.height} fill="#ffffff" />
              {page.items.map((item, index) => {
                if (item.kind === 'text') {
                  return (
                    <text
                      key={`text-${page.index}-${index}`}
                      x={item.x}
                      y={item.y}
                      fontSize={item.fontSize}
                      fill={item.fill}
                      fontStyle={item.fontStyle}
                      fontWeight={item.fontWeight}
                      fontFamily={item.fontFamily}
                      transform={item.transform}
                      style={{ whiteSpace: 'pre' }}
                    >
                      {item.text}
                    </text>
                  )
                }
                if (item.kind === 'path') {
                  return (
                    <path
                      key={`path-${page.index}-${index}`}
                      d={item.d}
                      fill={item.fill}
                      fillRule={item.fillRule}
                      stroke={item.stroke}
                      strokeWidth={item.strokeWidth}
                      transform={item.transform}
                    />
                  )
                }
                const clipId = `xps-clip-${page.index}-${index}`
                return (
                  <g key={`image-${page.index}-${index}`} transform={item.transform}>
                    <image
                      href={item.href}
                      x={item.x}
                      y={item.y}
                      width={item.width}
                      height={item.height}
                      preserveAspectRatio="none"
                      clipPath={`url(#${clipId})`}
                    />
                  </g>
                )
              })}
            </svg>
          </div>
          {page.items.length === 0 ? (
            <p className="rounded-md border border-line-container bg-background px-2.5 py-1.5 text-label text-muted-foreground">
              这一页没有解析到文本、矢量或内嵌位图；可能是空页或使用了当前未覆盖的 XPS 画刷类型。
            </p>
          ) : null}
          <p className="text-label text-muted-foreground">
            {doc.fonts.length > 0
              ? `${doc.note}；已注入 ${loadedFontCount} 个内嵌字体，缺失字形由系统字体兜底。可切换到「归档目录」查看或解压包内全部资源。`
              : `${doc.note}；文件未内嵌字体，文字使用系统字体近似排版。可切换到「归档目录」查看或解压包内全部资源。`}
          </p>
        </>
      )}
    </div>
  )
}
