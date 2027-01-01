// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import {
  FileArchive,
  FileAudio,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileVideo,
  Upload,
} from 'lucide-react'
import { ExternalLink } from '@/components/icons/lucide-safe'
import {
  TapTarget, Loading, Button, Input } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { resolveFileUrl, uploadFileMultipart } from '@ihui/api-client'
import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import {
  CANVAS_FILE_NODE_TYPE,
  canvasFileNodeInfoOf,
  formatCanvasFileSize,
  normalizeCanvasFileUrl,
  type CanvasNode,
} from '@ihui/shared/canvas'
import { toast } from '@/components/common/Toaster'
import { previewExtOf, previewKindOf } from '@/lib/file-preview-kind'
import type { FileViewerTarget } from '@/components/media/file-viewer-dialog'
import { useCanvasWorkbench } from './canvas-context'
import { CanvasContentRunRow } from './canvas-content-run-row'

const FileViewerDialog = dynamic(
  () => import('@/components/media/file-viewer-dialog').then((m) => m.FileViewerDialog),
  { ssr: false },
)

const MAX_FILE_UPLOAD_BYTES = 100 * 1024 * 1024

const PREVIEW_KIND_LABEL: Record<string, string> = {
  image: '图片',
  video: '视频',
  audio: '音频',
  pdf: 'PDF 文档',
  office: 'Office 文档',
  delimited: '表格数据',
  bitable: '多维表格',
  text: '文本 / 代码',
  three: '3D 模型',
  font: '字体',
  archive: '压缩包',
  epub: '电子书',
  email: '邮件',
  download: '文件（可下载）',
}

function fileKindLabelOf(filename: string): string {
  return PREVIEW_KIND_LABEL[previewKindOf(previewExtOf(filename))] ?? '文件'
}

function FileKindIcon({ filename }: { filename: string }) {
  const kind = previewKindOf(previewExtOf(filename))
  const className = 'h-4 w-4 shrink-0'
  if (kind === 'image') return <FileImage className={className} aria-hidden />
  if (kind === 'video') return <FileVideo className={className} aria-hidden />
  if (kind === 'audio') return <FileAudio className={className} aria-hidden />
  if (kind === 'delimited' || kind === 'bitable') {
    return <FileSpreadsheet className={className} aria-hidden />
  }
  if (kind === 'archive') return <FileArchive className={className} aria-hidden />
  if (kind === 'text') return <FileCode2 className={className} aria-hidden />
  return <FileText className={className} aria-hidden />
}

/**
 * 通用文件节点正文(file:asset)。
 *
 * 字节仍走既有上传/文件链;查看与 AI 操作不另造第二套弹窗,统一打开
 * FileViewerDialog → UniversalFilePreview → FilePreview,因此自动继承:
 * PDF / Office / 表格 / 压缩包 / 3D / 字体 / EPUB / 邮件 / 图片音视频预览,
 * 以及 AI 解读、AI 修订、在线编辑、打印、版本历史与下载。
 */
export function CanvasFileNodeBody({ node }: { node: CanvasNode }) {
  const { store, beginEdit, endEdit } = useCanvasWorkbench()
  const inputRef = React.useRef<HTMLInputElement>(null)
  const [busy, setBusy] = React.useState(false)
  const [dragOver, setDragOver] = React.useState(false)
  const [viewerOpen, setViewerOpen] = React.useState(false)
  const [urlDraft, setUrlDraft] = React.useState('')
  const [bindingError, setBindingError] = React.useState('')

  const info = canvasFileNodeInfoOf(node)
  const fileName = info.filename || '未命名文件'
  const kindLabel = fileKindLabelOf(fileName || info.url)
  const sizeText = formatCanvasFileSize(info.size)

  const applyUploadedFile = React.useCallback(
    (name: string, url: string, mimeType: string, size: number, fileId: string) => {
      beginEdit()
      store.updateNode(
        node.id,
        { title: node.title.trim() && node.title !== '文件' ? node.title : name },
        { history: false },
      )
      store.setNodeData(
        node.id,
        {
          url,
          filename: name,
          mimeType,
          size,
          source: 'upload',
          workspaceFileId: fileId,
          uploadId: fileId,
        },
        { history: false },
      )
      endEdit()
    },
    [beginEdit, endEdit, node.id, node.title, store],
  )

  const uploadFile = React.useCallback(
    async (file: File) => {
      if (busy) return
      if (file.size > MAX_FILE_UPLOAD_BYTES) {
        toast.error('文件超过 100MB 上限，暂不能上传到画布')
        return
      }
      setBusy(true)
      setBindingError('')
      try {
        const res = await uploadFileMultipart(file, { maxSize: MAX_FILE_UPLOAD_BYTES })
        if (!res.success) throw new Error(res.error ?? '文件上传失败')
        const normalized = normalizeCanvasFileUrl(resolveFileUrl(res.data.path))
        if (!normalized) throw new Error('上传成功但未返回可用文件地址')
        applyUploadedFile(
          res.data.name || file.name,
          normalized,
          res.data.mimeType || file.type || '',
          Number(res.data.size) || file.size,
          String(res.data.id ?? ''),
        )
        toast.success(`已上传：${res.data.name || file.name}`)
      } catch (error) {
        const message = toFriendlyOr(error, '文件上传失败')
        setBindingError(message)
        toast.error(message)
      } finally {
        setBusy(false)
      }
    },
    [applyUploadedFile, busy],
  )

  const handlePick = () => {
    if (busy) return
    inputRef.current?.click()
  }

  const handleFileInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) void uploadFile(file)
  }

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setDragOver(false)
    const file = event.dataTransfer.files?.[0]
    if (file) void uploadFile(file)
  }

  const handleBindUrl = () => {
    const raw = urlDraft.trim()
    if (!raw) return
    const normalized = normalizeCanvasFileUrl(raw)
    if (!normalized) {
      setBindingError('请输入 /uploads/...、/api/... 或 http(s):// 开头的有效文件地址')
      return
    }
    setBindingError('')
    const fallbackName = normalized.split(/[?#]/, 1)[0]?.split('/').filter(Boolean).pop() ?? '文件'
    let decodedName = fallbackName
    try {
      decodedName = decodeURIComponent(fallbackName)
    } catch {
      /* 保留原样 */
    }
    beginEdit()
    store.updateNode(
      node.id,
      { title: node.title.trim() && node.title !== '文件' ? node.title : decodedName },
      { history: false },
    )
    store.setNodeData(
      node.id,
      {
        url: normalized,
        filename: decodedName,
        mimeType: '',
        size: 0,
        source: 'url',
        workspaceFileId: '',
        uploadId: '',
      },
      { history: false },
    )
    endEdit()
    setUrlDraft('')
  }

  const handleReplace = () => {
    if (busy) return
    setBindingError('')
    inputRef.current?.click()
  }

  const viewerTarget = React.useMemo<FileViewerTarget | null>(
    () =>
      info.url
        ? {
            name: fileName,
            src: info.url,
            subtitle: sizeText ? `${kindLabel} · ${sizeText}` : kindLabel,
            ...(info.workspaceFileId ? { fileId: info.workspaceFileId } : {}),
          }
        : null,
    [fileName, info.url, info.workspaceFileId, kindLabel, sizeText],
  )

  return (
    <div
      className="nodrag nopan nowheel flex h-full min-h-0 flex-col"
      data-testid={`canvas-file-node-${node.id}`}
      data-node-type={CANVAS_FILE_NODE_TYPE}
    >
      <Input
        ref={inputRef}
        type="file"
        className="hidden"
        data-testid="canvas-file-input"
        onChange={handleFileInput}
      />

      {!info.url ? (
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <TapTarget asChild><div
            role="button"
            tabIndex={0}
            aria-label="上传或拖入文件"
            data-testid="canvas-file-dropzone"
            onClick={handlePick}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                handlePick()
              }
            }}
            onDragOver={(event) => {
              event.preventDefault()
              event.stopPropagation()
              setDragOver(true)
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            className={`flex min-h-0 flex-1 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed px-3 py-2 text-center transition-colors ${
              dragOver
                ? 'border-line-selected bg-muted-soft'
                : 'border-line-container bg-muted-soft hover:bg-muted/70'
            }`}
          >
            {busy ? (
              <Loading iconOnly size="md" className="h-5 w-5 text-muted-foreground" />
            ) : (
              <Upload className="h-5 w-5 text-muted-foreground" aria-hidden />
            )}
            <span className="text-label font-medium text-foreground">
              {busy ? '正在上传…' : '拖入文件，或点击上传'}
            </span>
            <span className="text-size-caption text-muted-foreground">
              支持文档 / PDF / Office / 图片音视频 / 压缩包 / 3D / 字体等，单文件 ≤
              100MB；其他格式可粘贴地址打开或下载
            </span>
          </div></TapTarget>
          <div className="flex shrink-0 items-center gap-1.5">
            <Input
              value={urlDraft}
              onChange={(event) => setUrlDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') handleBindUrl()
              }}
              placeholder="或粘贴文件地址 /uploads/..."
              className="h-7 min-w-0 flex-1 text-size-caption"
              data-testid="canvas-file-url-input"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleBindUrl}
              disabled={!urlDraft.trim()}
              data-testid="canvas-file-bind-url"
            >
              绑定
            </Button>
          </div>
          {bindingError ? (
            <p className="shrink-0 text-size-caption text-destructive" role="alert">
              {bindingError}
            </p>
          ) : null}
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col justify-between gap-2">
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 rounded-lg bg-muted-soft px-3 py-3 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-line-container bg-card text-muted-foreground">
              <FileKindIcon filename={fileName} />
            </div>
            <div className="min-w-0 max-w-full">
              <Tooltip content={fileName}>
                <p
                  className="truncate text-label font-medium text-foreground"
                  data-testid="canvas-file-name"
                >
                  {fileName}
                </p>
              </Tooltip>
              <p className="mt-0.5 text-size-caption text-muted-foreground">
                {[kindLabel, sizeText].filter(Boolean).join(' · ')}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={() => setViewerOpen(true)}
                disabled={busy}
                data-testid="canvas-file-open"
              >
                <ExternalLink className="mr-1 h-3.5 w-3.5" aria-hidden />
                打开查看与操作
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleReplace}
                disabled={busy}
                data-testid="canvas-file-replace"
              >
                {busy ? <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" /> : null}
                更换文件
              </Button>
            </div>
            <p className="text-size-caption text-muted-foreground">
              统一文件查看器：预览 · AI 解读 · AI 修订 · 编辑 · 打印 · 下载
            </p>
            {bindingError ? (
              <p className="text-size-caption text-destructive" role="alert">
                {bindingError}
              </p>
            ) : null}
          </div>
          <Tooltip content={info.url}>
            <p
              className="truncate text-size-caption text-muted-foreground"
              data-testid="canvas-file-url"
            >
              {info.url}
            </p>
          </Tooltip>
          <CanvasContentRunRow node={node} />
        </div>
      )}

      {viewerOpen && viewerTarget ? (
        <FileViewerDialog target={viewerTarget} onClose={() => setViewerOpen(false)} />
      ) : null}
    </div>
  )
}
