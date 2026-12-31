// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌​‌‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { AlertCircle } from '@/components/icons/lucide-safe'
import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { EDITABLE_COPY_TARGET_EXTS } from '@ihui/shared/utils/document-capabilities'
import * as React from 'react'
import { useTranslations } from 'next-intl'

import { Button, Loading } from '@ihui/ui-react'
import { PDFViewer } from './PDFViewer'
import { fetchRaw } from '@/lib/api'
import { cn } from '@/lib/utils'

/** 服务端 LibreOffice 转换上限;客户端先拦一次,避免把 100MB 传上去再被 413。 */
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024

interface OfficeConvertPreviewProps {
  readonly src: string
  readonly name: string
  readonly ext: string
  readonly className?: string
}

async function readSource(src: string, signal: AbortSignal): Promise<Blob> {
  try {
    const response = await fetch(src, { signal })
    if (response.ok) return await response.blob()
  } catch (error) {
    if (signal.aborted) throw error
  }
  // blob: 之外的签名 URL / 需要鉴权的同源地址走统一 fetchRaw(带 token/设备头)。
  return fetchRaw(src, { signal })
}

/**
 * 旧版 Office(doc/ppt/odt/rtf 等)的转换预览。
 *
 * 前端不解析 OLE 复合文档,把已取到的字节交给 `POST /api/office/preview`,
 * 服务端用 LibreOffice 转 PDF,再用与 PDF 文件完全相同的 pdf.js 查看器渲染。
 * 这样 `.doc` / `.ppt` 也复用文档中心的翻页、缩放、文本选择,而不是退化成下载卡。
 * 另提供「转为可编辑副本」:同一批源字节再交 `/api/office/convert-editable`,
 * 下载一份新的可编辑 OOXML 副本,不改动、不覆盖原文件。
 */
export function OfficeConvertPreview({ src, name, ext, className }: OfficeConvertPreviewProps) {
  const t = useTranslations('chat')
  const [pdfUrl, setPdfUrl] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [converting, setConverting] = React.useState(false)
  const [convertError, setConvertError] = React.useState<string | null>(null)
  const [convertDone, setConvertDone] = React.useState(false)
  const sourceRef = React.useRef<Blob | null>(null)

  const normalizedExt = React.useMemo(() => ext.replace(/^\./, '').toLowerCase(), [ext])
  const uploadName = React.useMemo(() => {
    return name.toLowerCase().endsWith(`.${normalizedExt}`) ? name : `${name}.${normalizedExt}`
  }, [normalizedExt, name])
  const targetExt = EDITABLE_COPY_TARGET_EXTS.get(normalizedExt)
  const copyName = React.useMemo(() => {
    if (!targetExt) return ''
    const stem = name.toLowerCase().endsWith(`.${normalizedExt}`)
      ? name.slice(0, name.length - normalizedExt.length - 1)
      : name
    return `${stem}-可编辑副本.${targetExt}`
  }, [name, normalizedExt, targetExt])
  const tooLargeMessage = t('officeTooLarge')
  const failedMessage = t('officeConvertFailed')

  React.useEffect(() => {
    const controller = new AbortController()
    let objectUrl: string | null = null
    setPdfUrl(null)
    setLoading(true)
    setError(null)

    void (async () => {
      try {
        const source = await readSource(src, controller.signal)
        if (source.size > MAX_UPLOAD_BYTES) {
          throw new Error(tooLargeMessage)
        }
        sourceRef.current = source
        const form = new FormData()
        form.append('file', source, uploadName)
        const pdf = await fetchRaw('/api/office/preview', {
          method: 'POST',
          body: form,
          signal: controller.signal,
        })
        if (controller.signal.aborted) return
        objectUrl = URL.createObjectURL(pdf)
        setPdfUrl(objectUrl)
      } catch (err) {
        if (controller.signal.aborted) return
        setError(toFriendlyOr(err, failedMessage))
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    })()

    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [src, uploadName, tooLargeMessage, failedMessage])

  const handleConvertEditable = React.useCallback(async () => {
    if (converting || !targetExt) return
    setConverting(true)
    setConvertError(null)
    setConvertDone(false)
    try {
      // 复用预览阶段已读到的源字节;缺失时再走同一套读取逻辑,不另写拉取/上传实现。
      const source =
        sourceRef.current ?? (await readSource(src, new AbortController().signal))
      sourceRef.current = source
      const form = new FormData()
      form.append('file', source, uploadName)
      const result = await fetchRaw('/api/office/convert-editable', {
        method: 'POST',
        body: form,
      })
      const objectUrl = URL.createObjectURL(result)
      const anchor = document.createElement('a')
      anchor.href = objectUrl
      anchor.download = copyName
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      // 推迟回收:同步 revoke 在部分浏览器会让刚触发的下载被取消。
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
      setConvertDone(true)
    } catch (err) {
      setConvertError(toFriendlyOr(err, t('officeEditableCopyFailed')))
    } finally {
      setConverting(false)
    }
  }, [converting, targetExt, src, uploadName, copyName, t])

  if (loading) {
    return (
      <div
        className={cn(
          'flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-md bg-muted-soft p-6 text-center',
          className,
        )}
      >
        <Loading iconOnly size="md" className="h-6 w-6 text-primary" />
        <p className="text-body text-muted-foreground">{t('officeLoading')}</p>
        <p className="text-label text-muted-foreground">{t('officeConvertingPdf')}</p>
      </div>
    )
  }

  if (error || !pdfUrl) {
    return (
      <div
        role="alert"
        className={cn(
          'flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-md bg-muted-soft p-6 text-center',
          className,
        )}
      >
        <AlertCircle className="h-6 w-6 text-destructive" aria-hidden="true" />
        <p className="text-body font-medium">{t('officeFailed')}</p>
        <p className="max-w-md text-label text-muted-foreground">{error ?? t('officeConvertFailed')}</p>
        <a
          className="text-label text-primary underline underline-offset-4"
          href={src}
          download={uploadName}
        >
          {t('officeDownload')}
        </a>
      </div>
    )
  }

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className="flex flex-wrap items-center gap-2 text-label text-muted-foreground">
        <span className="rounded bg-muted-soft px-1.5 py-0.5 font-medium text-primary">
          {ext.toUpperCase()}
        </span>
        <span>{t('officeConvertedToPdf')}</span>
        <span className="ml-auto">{t('officePreviewLabel')}</span>
      </div>
      {targetExt && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={converting}
            onClick={handleConvertEditable}
          >
            {converting ? t('officeEditableCopyConverting') : t('officeEditableCopyButton')}
          </Button>
          <span className="text-label text-muted-foreground">{t('officeEditableCopyHint')}</span>
          {convertDone && !convertError && (
            <span className="text-label text-success-text">{t('officeEditableCopySuccess')}</span>
          )}
          {convertError && (
            <span role="alert" className="text-label text-destructive">
              {convertError}
            </span>
          )}
        </div>
      )}
      <div className="h-[520px] overflow-hidden rounded-md bg-background">
        <PDFViewer url={pdfUrl} className="h-full" />
      </div>
    </div>
  )
}
