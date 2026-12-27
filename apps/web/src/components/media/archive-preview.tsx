// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import * as React from 'react'
import { Archive, File as FileIcon, Folder } from 'lucide-react'
import { AlertCircle } from '@/components/icons/lucide-safe'
import { Loading, Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { UniversalFilePreview } from './universal-file-preview'
import {
  looksLikeUtf8Text,
  openArchive,
  type ArchiveKind,
  type ArchiveListing,
  type ArchiveEntry,
} from '@/lib/archive-reader'
import { previewExtOf, previewKindOf } from '@/lib/file-preview-kind'
import { blobForBytes, fetchPreviewBytes, formatPreviewBytes } from '@/lib/preview-source'
import { cn } from '@/lib/utils'

interface ArchivePreviewProps {
  readonly src: string
  readonly name: string
  readonly ext: string
  readonly className?: string
}

interface SelectedView {
  readonly path: string
  readonly size: number
  readonly ext: string
  readonly kind: ReturnType<typeof previewKindOf>
  readonly url: string | null
  readonly loading: boolean
  readonly error: string | null
}

function archiveKindOf(ext: string): ArchiveKind {
  if (ext === 'tar' || ext === 'tgz' || ext === 'gz' || ext === 'rar' || ext === 'cbr') {
    return ext === 'cbr' ? 'rar' : ext
  }
  if (ext === 'iso' || ext === 'cab' || ext === 'cpio') return ext
  if (ext === 'ar' || ext === 'deb') return 'ar'
  if (ext === '7z' || ext === 'rpm') return ext
  if (ext === 'xz' || ext === 'txz') return 'xz'
  if (ext === 'bz2' || ext === 'tbz' || ext === 'tbz2') return 'bz2'
  if (ext === 'zst' || ext === 'tzst') return 'zst'
  return 'zip'
}

/**
 * 压缩包目录浏览(zip / kmz / APK/JAR/WHL 等 ZIP 壳 / tar / tgz / gz / rar / cbz / cbr / usdz):
 * 左侧列出条目,选中后按唯一判型表交给 UniversalFilePreview 预览条目内容(文本/图片/PDF/Office/音视频/字体/EPUB/3D/EML 等);
 * RAR/CBR 支持目录浏览与未压缩条目直读,压缩条目会提示下载后解压;嵌套压缩包不无限递归,只给单文件下载出口。
 */
export function ArchivePreview({ src, name, ext, className }: ArchivePreviewProps) {
  const [listing, setListing] = React.useState<ArchiveListing | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [selected, setSelected] = React.useState<SelectedView | null>(null)
  const urlRef = React.useRef<string | null>(null)
  const requestRef = React.useRef(0)

  React.useEffect(() => {
    const controller = new AbortController()
    let disposed = false
    setListing(null)
    setSelected(null)
    setError(null)
    setLoading(true)
    void (async () => {
      try {
        const bytes = await fetchPreviewBytes(src, controller.signal)
        const opened = await openArchive(archiveKindOf(ext), bytes, name)
        if (disposed || controller.signal.aborted) return
        setListing(opened)
      } catch (err) {
        if (disposed || controller.signal.aborted) return
        setError(err instanceof Error ? err.message : '压缩包解析失败')
      } finally {
        if (!disposed && !controller.signal.aborted) setLoading(false)
      }
    })()
    return () => {
      disposed = true
      controller.abort()
      requestRef.current += 1
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
      urlRef.current = null
    }
  }, [src, ext, name])

  const selectEntry = React.useCallback(async (archive: ArchiveListing, entry: ArchiveEntry) => {
    if (entry.dir) return
    const requestId = ++requestRef.current
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current)
      urlRef.current = null
    }
    const entryExt = previewExtOf(entry.path)
    const kind = previewKindOf(entryExt)
    setSelected({
      path: entry.path,
      size: entry.size,
      ext: entryExt,
      kind,
      url: null,
      loading: true,
      error: null,
    })
    try {
      const bytes = await archive.read(entry.path)
      if (requestRef.current !== requestId) return
      // 归档内无后缀条目(如 text.gz 解出的 text)无法按扩展名判型,保守按 UTF-8 文本兜底预览。
      const textFallback = !entryExt && kind === 'download' && looksLikeUtf8Text(bytes)
      const resolvedExt = textFallback ? 'txt' : entryExt
      const resolvedKind = textFallback ? 'text' : kind
      const url = URL.createObjectURL(blobForBytes(bytes, resolvedExt))
      urlRef.current = url
      setSelected({
        path: entry.path,
        size: bytes.byteLength,
        ext: resolvedExt,
        kind: resolvedKind,
        url,
        loading: false,
        error: null,
      })
    } catch (err) {
      if (requestRef.current !== requestId) return
      setSelected({
        path: entry.path,
        size: entry.size,
        ext: entryExt,
        kind,
        url: null,
        loading: false,
        error: err instanceof Error ? err.message : '条目读取失败',
      })
    }
  }, [])

  // 单文件压缩包(.gz 或只含一个文件的压缩包)自动打开该条目,少点一步。
  React.useEffect(() => {
    if (!listing || selected) return
    const files = listing.entries.filter((e) => !e.dir)
    const onlyFile = files[0]
    if (files.length === 1 && onlyFile) void selectEntry(listing, onlyFile)
  }, [listing, selected, selectEntry])

  if (loading) {
    return (
      <div
        className={cn(
          'flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-md bg-muted/30 p-6',
          className,
        )}
      >
        <Loading iconOnly size="md" className="h-6 w-6 text-primary" />
        <p className="text-body text-muted-foreground">正在读取压缩包 {name}…</p>
      </div>
    )
  }

  if (error || !listing) {
    return (
      <div
        role="alert"
        className={cn(
          'flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-md bg-muted/30 p-6 text-center',
          className,
        )}
      >
        <AlertCircle className="h-6 w-6 text-destructive" aria-hidden="true" />
        <p className="text-body font-medium">压缩包解析失败</p>
        <p className="max-w-md text-label text-muted-foreground">
          {error ?? '文件可能已损坏或不是受支持的归档格式'}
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

  const fileCount = listing.entries.filter((e) => !e.dir).length
  const previewable = selected?.url && selected.kind !== 'archive' && selected.kind !== 'download'
  return (
    <div className={cn('flex flex-col gap-3 rounded-md bg-muted/20 p-3', className)}>
      <div className="flex flex-wrap items-center gap-2 text-label text-muted-foreground">
        <Archive className="h-4 w-4 text-primary" aria-hidden="true" />
        <span className="font-medium text-foreground">{name}</span>
        <span>
          · {fileCount} 个文件 · 解压后约 {formatPreviewBytes(listing.totalBytes)}
        </span>
        <span className="ml-auto">{ext.toUpperCase()} 目录浏览</span>
      </div>
      {listing.note ? (
        <p className="rounded-md border border-line-container bg-background px-2.5 py-1.5 text-label text-muted-foreground">
          {listing.note}
        </p>
      ) : null}
      <div className="grid gap-3 md:grid-cols-[minmax(220px,300px)_minmax(0,1fr)]">
        <div className="flex max-h-[540px] flex-col overflow-auto rounded-md border border-line-container bg-background p-1">
          {listing.entries.length === 0 ? (
            <p className="p-3 text-label text-muted-foreground">压缩包是空的，没有可列出的文件。</p>
          ) : (
            listing.entries.map((entry) => {
              const active = selected?.path === entry.path
              if (entry.dir) {
                return (
                  <div
                    key={`dir:${entry.path}`}
                    className="flex items-center gap-2 px-2 py-1.5 text-label text-muted-foreground"
                  >
                    <Folder className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{entry.path}</span>
                  </div>
                )
              }
              return (
                <Tooltip key={entry.path} content={entry.path}>
                  <Button
                    type="button"
                    variant="bare"
                    className={cn(
                      'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-body hover:bg-muted',
                      active && 'bg-muted text-primary',
                    )}
                    onClick={() => void selectEntry(listing, entry)}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <FileIcon
                        className="h-4 w-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <span className="truncate">{entry.path}</span>
                    </span>
                    <span className="shrink-0 text-label text-muted-foreground">
                      {formatPreviewBytes(entry.size)}
                    </span>
                  </Button>
                </Tooltip>
              )
            })
          )}
        </div>
        <div className="flex min-h-[220px] flex-col rounded-md border border-line-container bg-background">
          {!selected ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
              <Archive className="h-7 w-7 text-muted-foreground" aria-hidden="true" />
              <p className="text-body text-muted-foreground">
                从左侧选择压缩包里的文件，即可在这里直接预览内容。
              </p>
            </div>
          ) : selected.loading ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6">
              <Loading iconOnly size="md" className="h-5 w-5 text-primary" />
              <p className="text-label text-muted-foreground">正在解包 {selected.path}…</p>
            </div>
          ) : selected.error ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
              <AlertCircle className="h-5 w-5 text-destructive" aria-hidden="true" />
              <p className="text-label text-muted-foreground">{selected.error}</p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 border-b border-line-container px-3 py-2 text-label text-muted-foreground">
                <span className="truncate text-foreground">{selected.path}</span>
                <span>· {formatPreviewBytes(selected.size)}</span>
                {selected.url ? (
                  <a
                    className="ml-auto text-primary underline underline-offset-4"
                    href={selected.url}
                    download={selected.path.split('/').pop() || 'file'}
                  >
                    下载此文件
                  </a>
                ) : null}
              </div>
              {previewable && selected.url ? (
                <div className="h-[460px] overflow-auto">
                  <UniversalFilePreview
                    src={selected.url}
                    name={selected.path}
                    ext={selected.ext}
                    className="h-full"
                  />
                </div>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
                  <AlertCircle className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                  <p className="text-body font-medium">
                    {selected.kind === 'archive'
                      ? '嵌套压缩包不在此处展开'
                      : '该条目格式暂不支持在线预览'}
                  </p>
                  <p className="text-label text-muted-foreground">
                    {selected.kind === 'archive'
                      ? '请先下载压缩包或该条目到本地，再用智汇AI 单独打开。'
                      : '可以点击右上角“下载此文件”保存到本地，或用桌面端程序尝试打开。'}
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
