// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { ArrowLeft, Upload, Download } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Alert } from '@/components/feedback'
import { pdfServiceResultUrl, uploadFileBase64 } from '@ihui/api-client'
import {
  PROGRESS_TICKER_CEILING,
  PROGRESS_TICKER_STEP,
  startProgressTicker,
  stopProgressTicker,
} from '@ihui/shared/utils/progress-ticker'

export function ToolHeader({ title, description }: { title: string; description: string }) {
  return (
    <header className="space-y-2">
      <Link
        href="/tools/pdf"
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        PDF 工具
      </Link>
      <h1 className="page-title">{title}</h1>
      <p className="text-label text-muted-foreground">{description}</p>
    </header>
  )
}

interface UploadAreaProps {
  multiple?: boolean
  accept?: string
  onFiles: (files: File[]) => void
  label?: string
}

export function UploadArea({
  multiple = false,
  accept,
  onFiles,
  label = '点击或拖拽文件到此处上传',
}: UploadAreaProps) {
  const [dragging, setDragging] = React.useState(false)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const handle = (list: FileList | null) => {
    if (!list || list.length === 0) return
    onFiles(Array.from(list))
  }
  return (
    <div
      role="button"
      tabIndex={0}
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        handle(e.dataTransfer.files)
      }}
      onClick={() => inputRef.current?.click()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          inputRef.current?.click()
        }
      }}
      className={cn(
        'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-line-container border-dashed py-10 text-center text-body text-muted-foreground transition-colors hover:bg-accent/50',
        dragging && 'border-line-selected bg-primary/5 text-primary',
      )}
    >
      <Upload className="h-8 w-8" />
      <span>{label}</span>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => handle(e.target.files)}
      />
    </div>
  )
}

export function ProgressBar({ value }: { value: number }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-xs bg-muted">
      <div className="h-full bg-primary transition-all" style={{ width: `${value}%` }} />
    </div>
  )
}

export function DownloadLink({ url, filename }: { url: string; filename?: string }) {
  return (
    <a
      href={url}
      download={filename}
      className="inline-flex items-center gap-2 text-body font-medium text-primary hover:underline"
    >
      <Download className="h-4 w-4" />
      下载{filename ? `：${filename}` : '结果'}
    </a>
  )
}

export function ProcessingFailedAlert({ description }: { description?: string }) {
  return (
    <Alert
      variant="warning"
      title="处理失败"
      description={description ?? '服务暂时不可用，或文件格式不符合要求，请稍后重试。'}
    />
  )
}

interface ProcessResult {
  url: string
  filename: string
}

interface PdfTaskResponse {
  success: boolean
  data?: { taskId?: string } | null
  error?: string
}

const PROCESS_FAILED_HINT = '处理失败，请检查文件与填写内容后重试。'

/** 只透出纯中文的业务提示，避免把接口字段名或英文技术报错直接暴露给用户。 */
function toUserFacingError(raw: string | undefined): string {
  const text = raw?.trim()
  if (!text) return PROCESS_FAILED_HINT
  if (!/[\u4e00-\u9fff]/.test(text) || /[A-Za-z_]{3,}/.test(text)) return PROCESS_FAILED_HINT
  return text
}

/** 与后端 /files/upload/base64 的单文件上限一致。 */
const MAX_PDF_SIZE = 10 * 1024 * 1024

/**
 * 上传 PDF 到站内文件中转（返回 PDF 服务可读取的 fileId）。
 * 后端 PDF 服务按 fileId 从公开上传目录读取裸文件，必须走 base64 上传通道；
 * multipart 落盘带扩展名，PDF 服务找不到，不能混用。
 */
function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(reader.error ?? new Error('文件读取失败'))
    reader.readAsDataURL(file)
  })
}

export async function uploadPdfFile(file: File): Promise<string> {
  if (file.size > MAX_PDF_SIZE) throw new Error('PDF 文件不能超过 10MB，请压缩后重试')
  const dataUrl = await readFileAsDataUrl(file)
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
  if (!base64) throw new Error('文件读取失败，请重新选择文件')
  const res = await uploadFileBase64({ base64, filename: file.name, mime: 'application/pdf' })
  if (!res.success) throw new Error('文件上传失败，请稍后重试')
  const fileId = res.data.file?.id
  if (!fileId) throw new Error('文件上传失败，请稍后重试')
  return fileId
}

/**
 * PDF 工具统一处理状态机：上传文件拿到 fileId → 调对应处理端点拿 taskId → 生成结果下载地址。
 */
export function usePdfProcess(filename: string) {
  const [loading, setLoading] = React.useState(false)
  const [progress, setProgress] = React.useState(0)
  const [result, setResult] = React.useState<ProcessResult | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const stopTimerRef = React.useRef<(() => void) | null>(null)

  React.useEffect(() => () => { stopProgressTicker(stopTimerRef) }, [])

  const fail = React.useCallback((message: string) => {
    stopProgressTicker(stopTimerRef)
    setProgress(0)
    setResult(null)
    setError(message)
  }, [])

  const run = React.useCallback(
    async (task: () => Promise<PdfTaskResponse>) => {
      setLoading(true)
      setError(null)
      setResult(null)
      setProgress(5)
      stopProgressTicker(stopTimerRef)
      stopTimerRef.current = startProgressTicker(() => {
        setProgress((p) => (p < PROGRESS_TICKER_CEILING ? p + PROGRESS_TICKER_STEP : p))
      })
      try {
        const res = await task()
        stopProgressTicker(stopTimerRef)
        if (res.success && res.data?.taskId) {
          setProgress(100)
          setResult({
            url: pdfServiceResultUrl(res.data.taskId),
            filename,
          })
        } else {
          setProgress(0)
          setError(toUserFacingError(res.error))
        }
      } catch (e) {
        stopProgressTicker(stopTimerRef)
        setProgress(0)
        const message = e instanceof Error ? e.message : ''
        setError(
          message.includes('10MB') || message.includes('读取失败') || message.includes('上传失败')
            ? message
            : PROCESS_FAILED_HINT,
        )
      } finally {
        setLoading(false)
      }
    },
    [filename],
  )

  return { loading, progress, result, error, run, fail }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
