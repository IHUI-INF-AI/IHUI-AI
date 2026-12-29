// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import * as React from 'react'
import { Archive, File as FileIcon, Folder } from 'lucide-react'
import { AlertCircle } from '@/components/icons/lucide-safe'
import { Loading, Button, Input } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { UniversalFilePreview } from './universal-file-preview'
import {
  looksLikeUtf8Text,
  openArchive,
  type ArchiveKind,
  type ArchiveListing,
  type ArchiveEntry,
} from '@/lib/archive-reader'
import {
  archiveEntrySaveName,
  buildExtractPlan,
  bytesToBase64,
  extractArchive,
  joinLocalPath,
  readArchiveEntry,
  type ArchiveSource,
} from '@/lib/archive-extract'
import { copyTextToClipboard } from '@/lib/clipboard'
import { downloadBlob } from '@/lib/download'
import { previewExtOf, previewKindOf } from '@/lib/file-preview-kind'
import { blobForBytes, fetchPreviewBytes, formatPreviewBytes } from '@/lib/preview-source'
import { isTauri, pickDirectory, pickSavePath, saveLocalBase64File } from '@/lib/tauri-bridge'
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
  readonly bytes: Uint8Array | null
  readonly loading: boolean
  readonly error: string | null
}

interface ExtractNotice {
  readonly tone: 'success' | 'error' | 'info'
  readonly text: string
  readonly path?: string
}

interface BrowserFileWritable {
  write(data: Uint8Array): Promise<void>
  close(): Promise<void>
}

interface BrowserFileHandle {
  createWritable(): Promise<BrowserFileWritable>
}

interface BrowserDirectoryHandle {
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<BrowserDirectoryHandle>
  getFileHandle(name: string, options?: { create?: boolean }): Promise<BrowserFileHandle>
}

interface WindowWithDirectoryPicker extends Window {
  showDirectoryPicker?: (options?: {
    mode?: 'read' | 'readwrite'
  }) => Promise<BrowserDirectoryHandle>
}

function archiveKindOf(ext: string): ArchiveKind {
  if (ext === 'tar' || ext === 'tgz' || ext === 'gz' || ext === 'rar' || ext === 'cbr') {
    return ext === 'cbr' ? 'rar' : ext
  }
  if (ext === 'iso' || ext === 'cab' || ext === 'cpio' || ext === 'dmg') return ext
  if (ext === 'ar' || ext === 'deb') return 'ar'
  if (ext === '7z' || ext === 'rpm') return ext
  if (ext === 'xz' || ext === 'txz') return 'xz'
  if (ext === 'bz2' || ext === 'tbz' || ext === 'tbz2') return 'bz2'
  if (ext === 'zst' || ext === 'tzst') return 'zst'
  return 'zip'
}

function extensionOfFilename(filename: string): string {
  const dot = filename.lastIndexOf('.')
  return dot > 0 ? filename.slice(dot + 1).toLowerCase() : ''
}

function getBrowserDirectoryPicker():
  ((options?: { mode?: 'read' | 'readwrite' }) => Promise<BrowserDirectoryHandle>) | null {
  if (typeof window === 'undefined') return null
  const picker = (window as WindowWithDirectoryPicker).showDirectoryPicker
  return typeof picker === 'function' ? picker.bind(window) : null
}

async function writeBrowserFile(
  root: BrowserDirectoryHandle,
  relPath: string,
  data: Uint8Array,
): Promise<void> {
  const segments = relPath.split('/').filter(Boolean)
  const filename = segments.pop()
  if (!filename) throw new Error('无效的目标文件名')
  let directory = root
  for (const segment of segments) {
    directory = await directory.getDirectoryHandle(segment, { create: true })
  }
  const fileHandle = await directory.getFileHandle(filename, { create: true })
  const writable = await fileHandle.createWritable()
  await writable.write(data)
  await writable.close()
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function triggerBrowserDownload(data: Uint8Array, targetRelPath: string): void {
  const filename = archiveEntrySaveName(targetRelPath)
  downloadBlob(blobForBytes(data, extensionOfFilename(filename)), filename)
}

/**
 * 压缩包目录浏览与解压(zip / kmz / APK/JAR/WHL 等 ZIP 壳 / ofd / tar / tgz / gz / rar / cbz / cbr / 7z / xz / bz2 / zst / rpm / iso / cab / cpio / deb):
 * 左侧列出条目,选中后按唯一判型表交给 UniversalFilePreview 预览条目内容(文本/图片/PDF/Office/音视频/字体/EPUB/3D/EML 等);
 * 右上角「解压全部」可选本地文件夹一次导出全部文件(桌面端原生目录选择+落盘,网页端目录授权或逐个下载),
 * 选中条目可用「保存此文件」单独另存;7z/RAR/CAB 压缩内容按需加载随站 WASM 解码,嵌套压缩包不无限递归。
 */
export function ArchivePreview({ src, name, ext, className }: ArchivePreviewProps) {
  const [source, setSource] = React.useState<ArchiveSource | null>(null)
  const [listing, setListing] = React.useState<ArchiveListing | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [selected, setSelected] = React.useState<SelectedView | null>(null)
  const [extracting, setExtracting] = React.useState(false)
  const [extractProgress, setExtractProgress] = React.useState<{
    done: number
    total: number
  } | null>(null)
  const [notice, setNotice] = React.useState<ExtractNotice | null>(null)
  const [password, setPassword] = React.useState('')
  const [passwordInput, setPasswordInput] = React.useState('')
  const [unlocking, setUnlocking] = React.useState(false)
  const [savingPath, setSavingPath] = React.useState<string | null>(null)
  const [copiedPath, setCopiedPath] = React.useState<string | null>(null)
  const urlRef = React.useRef<string | null>(null)
  const requestRef = React.useRef(0)
  const aliveRef = React.useRef(true)

  React.useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
    }
  }, [])

  React.useEffect(() => {
    const controller = new AbortController()
    let disposed = false
    setSource(null)
    setListing(null)
    setSelected(null)
    setError(null)
    setNotice(null)
    setPassword('')
    setPasswordInput('')
    setUnlocking(false)
    setExtractProgress(null)
    setCopiedPath(null)
    setExtracting(false)
    setLoading(true)
    void (async () => {
      try {
        const bytes = await fetchPreviewBytes(src, controller.signal)
        const kind = archiveKindOf(ext)
        const opened = await openArchive(kind, bytes, name)
        if (disposed || controller.signal.aborted) return
        setSource({ bytes, name, kind, listing: opened })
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

  const selectEntry = React.useCallback(
    async (entry: ArchiveEntry, passwordOverride?: string) => {
      if (!source || entry.dir) return
      const activePassword = passwordOverride ?? password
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
        bytes: null,
        loading: true,
        error: null,
      })
      try {
        const bytes = await readArchiveEntry(
          source,
          entry.path,
          undefined,
          activePassword || undefined,
        )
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
          bytes,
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
          bytes: null,
          loading: false,
          error: err instanceof Error ? err.message : '条目读取失败',
        })
      }
    },
    [source, password],
  )

  // 加密压缩包：输入密码后在内存中解锁；加密目录头(7z/RAR)先重新读取目录，
  // 已选中的条目立即重试，否则自动尝试第一个文件。
  const unlockWithPassword = React.useCallback(async () => {
    if (!listing || !source) return
    const candidate = passwordInput.trim()
    if (!candidate) {
      setNotice({ tone: 'error', text: '请输入压缩包密码后再解锁。' })
      return
    }
    setUnlocking(true)
    setNotice(null)
    try {
      let activeListing = listing
      if (listing.needsPassword) {
        activeListing = await openArchive(source.kind, source.bytes, source.name, candidate)
        if (!aliveRef.current) return
        setSource((prev) => (prev ? { ...prev, listing: activeListing } : prev))
        setListing(activeListing)
      }
      setPassword(candidate)
      const selectedEntry =
        selected && !selected.loading
          ? activeListing.entries.find((entry) => entry.path === selected.path && !entry.dir)
          : undefined
      const target =
        selectedEntry ??
        activeListing.entries.find((entry) => !entry.dir && entry.encrypted) ??
        activeListing.entries.find((entry) => !entry.dir)
      if (target) await selectEntry(target, candidate)
    } catch (err) {
      if (aliveRef.current) {
        setNotice({
          tone: 'error',
          text: err instanceof Error ? err.message : '解锁失败，请检查密码后重试。',
        })
      }
    } finally {
      if (aliveRef.current) setUnlocking(false)
    }
  }, [listing, source, passwordInput, selected, selectEntry])

  // 单文件压缩包(.gz 或只含一个文件的压缩包)自动打开该条目,少点一步。
  React.useEffect(() => {
    if (!source || !listing || selected) return
    const files = listing.entries.filter((e) => !e.dir)
    const onlyFile = files[0]
    if (files.length === 1 && onlyFile) void selectEntry(onlyFile)
  }, [source, listing, selected, selectEntry])

  const copyNoticePath = React.useCallback(async (path: string) => {
    const ok = await copyTextToClipboard(path)
    if (!ok) {
      setNotice({ tone: 'error', text: '复制路径失败，请手动选中路径复制。' })
      return
    }
    setCopiedPath(path)
    setTimeout(() => {
      if (aliveRef.current) setCopiedPath((current) => (current === path ? null : current))
    }, 1800)
  }, [])

  const saveSelectedFile = React.useCallback(async () => {
    if (!selected?.bytes) return
    const bytes = selected.bytes
    const filename = archiveEntrySaveName(selected.path)
    setSavingPath(selected.path)
    setNotice(null)
    try {
      if (isTauri()) {
        const target = await pickSavePath(filename)
        if (!target) return
        const writeError = await saveLocalBase64File(target, bytesToBase64(bytes))
        if (writeError) throw new Error(writeError)
        if (aliveRef.current) {
          setNotice({
            tone: 'success',
            text: `已保存到：${target}`,
            path: target,
          })
        }
      } else {
        downloadBlob(blobForBytes(bytes, extensionOfFilename(filename)), filename)
        if (aliveRef.current) {
          setNotice({
            tone: 'success',
            text: `已开始下载「${filename}」，请到浏览器下载目录查看。`,
          })
        }
      }
    } catch (err) {
      if (aliveRef.current) {
        setNotice({
          tone: 'error',
          text: err instanceof Error ? err.message : '保存文件失败',
        })
      }
    } finally {
      if (aliveRef.current) setSavingPath(null)
    }
  }, [selected])

  const extractAll = React.useCallback(async () => {
    if (!source || !listing || extracting) return
    if (listing.hasEncryptedEntries && !password) {
      setNotice({
        tone: 'error',
        text: '该压缩包已加密，请先在上方输入密码并点击「解锁」，再解压。',
      })
      return
    }
    let plan: ReturnType<typeof buildExtractPlan>
    try {
      plan = buildExtractPlan(listing, name)
    } catch (err) {
      setNotice({
        tone: 'error',
        text: err instanceof Error ? err.message : '无法读取压缩包目录，请重新打开后再试。',
      })
      return
    }
    if (plan.items.length === 0) {
      setNotice({
        tone: 'error',
        text:
          plan.skipped > 0
            ? '压缩包内没有可安全解压的文件（部分条目路径非法，已跳过）。'
            : '压缩包里没有可解压的文件。',
      })
      return
    }
    setExtracting(true)
    setNotice(null)
    setExtractProgress({ done: 0, total: plan.items.length })
    try {
      if (isTauri()) {
        const directory = await pickDirectory()
        if (!directory) {
          setNotice({ tone: 'info', text: '已取消解压，没有写入任何文件。' })
          return
        }
        const rootDisplay =
          plan.folderName || plan.items.length !== 1
            ? joinLocalPath(directory, plan.folderName ?? '')
            : joinLocalPath(directory, plan.items[0]?.targetRelPath ?? '')
        const result = await extractArchive(source, {
          plan,
          password: password || undefined,
          onProgress: (done, total) => {
            if (aliveRef.current) setExtractProgress({ done, total })
          },
          writeFile: async (targetRelPath, data) => {
            const target = joinLocalPath(directory, targetRelPath)
            const writeError = await saveLocalBase64File(target, bytesToBase64(data))
            if (writeError) throw new Error(writeError)
          },
        })
        if (aliveRef.current) {
          const skippedText =
            result.skipped > 0 ? `（另有 ${result.skipped} 个非法路径条目已跳过）` : ''
          setNotice({
            tone: 'success',
            text: `已解压 ${result.written} 个文件到：${rootDisplay}${skippedText}`,
            path: rootDisplay,
          })
        }
        return
      }
      const picker = getBrowserDirectoryPicker()
      let directoryHandle: BrowserDirectoryHandle | null = null
      if (picker) {
        try {
          directoryHandle = await picker({ mode: 'readwrite' })
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            setNotice({ tone: 'info', text: '已取消解压，没有写入任何文件。' })
            return
          }
        }
      }
      if (directoryHandle) {
        const root = directoryHandle
        const result = await extractArchive(source, {
          plan,
          password: password || undefined,
          onProgress: (done, total) => {
            if (aliveRef.current) setExtractProgress({ done, total })
          },
          writeFile: async (targetRelPath, data) => {
            await writeBrowserFile(root, targetRelPath, data)
          },
        })
        if (aliveRef.current) {
          const location = result.folderName
            ? `所选文件夹的「${result.folderName}」子文件夹`
            : '所选文件夹'
          const skippedText =
            result.skipped > 0 ? `（另有 ${result.skipped} 个非法路径条目已跳过）` : ''
          setNotice({
            tone: 'success',
            text: `已解压 ${result.written} 个文件到${location}${skippedText}`,
          })
        }
        return
      }
      const result = await extractArchive(source, {
        plan,
        password: password || undefined,
        onProgress: (done, total) => {
          if (aliveRef.current) setExtractProgress({ done, total })
        },
        writeFile: async (targetRelPath, data) => {
          triggerBrowserDownload(data, targetRelPath)
          await delay(260)
        },
      })
      if (aliveRef.current) {
        const skippedText =
          result.skipped > 0 ? `（另有 ${result.skipped} 个非法路径条目已跳过）` : ''
        setNotice({
          tone: 'success',
          text: `已逐个下载 ${result.written} 个文件到浏览器下载目录${skippedText}；若浏览器拦截批量下载，请允许“下载多个文件”。`,
        })
      }
    } catch (err) {
      if (aliveRef.current) {
        setNotice({
          tone: 'error',
          text: err instanceof Error ? err.message : '解压失败',
        })
      }
    } finally {
      if (aliveRef.current) {
        setExtracting(false)
        setExtractProgress(null)
      }
    }
  }, [source, listing, name, extracting, password])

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
  const extractLabel =
    extracting && extractProgress
      ? `解压中 ${extractProgress.done}/${extractProgress.total}`
      : '解压全部'
  return (
    <div className={cn('flex flex-col gap-3 rounded-md bg-muted/20 p-3', className)}>
      <div className="flex flex-wrap items-center gap-2 text-label text-muted-foreground">
        <Archive className="h-4 w-4 text-primary" aria-hidden="true" />
        <span className="font-medium text-foreground">{name}</span>
        <span>
          {listing.needsPassword
            ? ' · 目录已加密，输入密码解锁后读取文件列表'
            : ` · ${fileCount} 个文件 · 解压后约 ${formatPreviewBytes(listing.totalBytes)}`}
        </span>
        <span className="ml-auto rounded bg-background px-2 py-0.5 text-label text-muted-foreground">
          {ext.toUpperCase()} 归档
        </span>
        <Button
          type="button"
          size="sm"
          disabled={extracting || fileCount === 0}
          onClick={() => void extractAll()}
        >
          {extractLabel}
        </Button>
      </div>
      <p className="text-label text-muted-foreground">
        点左侧文件直接预览；点右上角「解压全部」可选择文件夹一次导出全部文件，选中条目后可点「保存此文件」单独另存。
      </p>
      {listing.note ? (
        <p className="rounded-md border border-line-container bg-background px-2.5 py-1.5 text-label text-muted-foreground">
          {listing.note}
        </p>
      ) : null}
      {listing.hasEncryptedEntries ? (
        <form
          className="flex flex-wrap items-center gap-2 rounded-md border border-line-container bg-background px-2.5 py-1.5"
          onSubmit={(event) => {
            event.preventDefault()
            void unlockWithPassword()
          }}
        >
          <span className="rounded bg-muted px-2 py-0.5 text-label font-medium text-foreground">
            加密压缩包
          </span>
          <Input
            type="password"
            value={passwordInput}
            onChange={(event) => setPasswordInput(event.target.value)}
            placeholder="输入密码后解锁预览与解压"
            aria-label="压缩包密码"
            autoComplete="off"
            className="h-8 w-56 text-label"
          />
          <Button type="submit" size="sm" disabled={unlocking || !passwordInput.trim()}>
            {unlocking ? '解锁中…' : password ? '重新解锁' : '解锁'}
          </Button>
          <span className="text-label text-muted-foreground">
            支持 ZIP（ZipCrypto 与 WinZip AES-128/192/256）、7z、RAR
            加密压缩包；密码只在本次内存中使用，不保存、不上传。
          </span>
        </form>
      ) : null}
      {notice ? (
        <div
          role={notice.tone === 'error' ? 'alert' : 'status'}
          className={cn(
            'flex flex-wrap items-center gap-2 rounded-md border px-2.5 py-1.5 text-label',
            notice.tone === 'error'
              ? 'border-destructive/40 bg-destructive/5 text-destructive'
              : 'border-line-container bg-background text-muted-foreground',
          )}
        >
          <span className="min-w-0 flex-1 break-all">{notice.text}</span>
          {notice.path ? (
            <Button
              type="button"
              variant="bare"
              size="sm"
              onClick={() => void copyNoticePath(notice.path ?? '')}
            >
              {copiedPath === notice.path ? '已复制' : '复制路径'}
            </Button>
          ) : null}
        </div>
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
                    onClick={() => void selectEntry(entry)}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <FileIcon
                        className="h-4 w-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <span className="truncate">{entry.path}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5 text-label text-muted-foreground">
                      {entry.encrypted ? (
                        <span className="rounded bg-muted px-1 text-label text-foreground">
                          加密
                        </span>
                      ) : null}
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
                从左侧选择压缩包里的文件，即可在这里直接预览；要一次拿出全部文件，点右上角「解压全部」。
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
                <Button
                  type="button"
                  variant="bare"
                  size="sm"
                  className="ml-auto"
                  disabled={!selected.bytes || savingPath === selected.path}
                  onClick={() => void saveSelectedFile()}
                >
                  {savingPath === selected.path ? '保存中…' : '保存此文件'}
                </Button>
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
                      ? '点右上角「保存此文件」把它单独存到本地，再用智汇AI 打开。'
                      : '点右上角「保存此文件」保存到本地，再用对应程序打开。'}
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
