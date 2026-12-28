// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { FilePreview, type ImagePreviewItem } from './FilePreview'
import { OfficeConvertPreview } from './office-convert-preview'
import { DelimitedFilePreview } from '@/components/file-preview/delimited-file-preview'
import { BitablePreview } from './bitable-preview'
import { ArchivePreview } from './archive-preview'
import { IworkPreview } from './iwork-preview'
import { XpsPreview } from './xps-preview'
import { EmailPreview } from './email-preview'
import { EpubPreview } from './epub-preview'
import { FontPreview } from './font-preview'
import { SqlitePreview } from './sqlite-preview'
import { DatasetPreview } from './dataset-preview'
import { FormatInspectPreview } from './format-inspect-preview'
import { ChmPreview } from './chm-preview'
import { PreviewErrorCard, fileNameOf } from '@/components/file-preview/preview-error-card'
import {
  OFFICE_CONVERT_EXTS,
  OFFICE_RENDER_EXTS,
  containerDocumentKindOf,
  previewExtOf,
  previewKindOf,
} from '@/lib/file-preview-kind'
import type { PreviewAnnotationPin } from '@/lib/document-annotations'
import { isPcmAudioExt, pcmAudioBlobToWavBlob } from '@/lib/pcm-audio-preview'
import { rasterFailureOf, type RasterPreviewFailure } from '@/lib/raster-preview'
import { fetchPreviewBytes } from '@/lib/preview-source'
import { toMediaStreamUrl } from '@/lib/media-proxy'
import { cn } from '@/lib/utils'

/**
 * 全格式文件预览派发器(2026-11-26 立,文档中心 ↔ AI 面板 ↔ 工作区共用)。
 *
 * 判型表只有一张(`@/lib/file-preview-kind`),这里只做"档 → 渲染器"的分流:
 *  - image / video → `FilePreview` 的图片视口(视频复用其持久 <video> 与同源代理)
 *  - audio         → 本地 <audio>(CSP media-src 只认同源,外部源走 /api/media/stream;AIFF/AIFC 内存转 WAV 播放)
 *  - pdf           → `FilePreview` 的 PDFViewer(pdf.js 真渲染)
 *  - office        → docx/xlsx/xls/pptx 交 `OfficePreview` 本地真渲染;
 *                    doc/ppt/odt/odp/ods/rtf 交 `OfficeConvertPreview` 走服务端
 *                    LibreOffice → PDF(不再退化成"不支持 + 下载")
 *  - csv / tsv     → 分隔符表格(与附件富预览同一实现)
 *  - bitable       → 多维表格只读网格(.ibase 统一办公格式)
 *  - 3d            → `FilePreview` 的 ThreeDViewer
 *  - text          → `FilePreview` 的文本预览(含代码/JSON/网页源码,html 不执行)
 *  - font          → 浏览器原生 FontFace 字形预览(ttf/otf/woff/woff2)
 *  - archive       → 压缩包目录浏览(ZIP/TAR/TGZ/GZ,条目按同一判型表内嵌预览)
 *  - epub          → EPUB/FB2/MOBI/AZW/AZW3 电子书阅读器(目录/翻章/净化正文/包内图片)
 *  - email         → EML / Outlook MSG 邮件只读预览(头/正文/附件下载)
 *  - download      → 能力边界卡(保留下载出口,未知档落此)
 */

interface UniversalFilePreviewProps {
  /** 已在手的地址(blob: / 同源 / 签名 URL 均可) */
  readonly src: string
  /** 展示用文件名;缺省从地址推导 */
  readonly name?: string
  /** 归一化扩展名;缺省从展示文件名/地址推导(blob 地址无后缀时靠 name) */
  readonly ext?: string
  readonly className?: string
  /** 文档中心下发的页内批注 pin(PDF 页级 / PPTX 元素级) */
  readonly annotationPins?: readonly PreviewAnnotationPin[]
  /** 当前从页内 pin 或侧栏选中的线程根 id */
  readonly focusedAnnotationId?: string | null
  readonly onAnnotationSelect?: (id: string) => void
  /** 文档中心提供 documentId 后,PDF 查看器才显示 AI 预审入口 */
  readonly documentId?: string
  readonly documentName?: string
  readonly onAnnotationsMutated?: () => void
  /** 图片/视频画廊(聊天工具卡多图结果用);不传则单文件。 */
  readonly gallery?: readonly ImagePreviewItem[]
  /** 受控画廊下标;不传由 FilePreview 内部维护。 */
  readonly galleryIndex?: number
  readonly onGalleryIndexChange?: (index: number) => void
}

export function UniversalFilePreview({
  src,
  name,
  ext,
  className,
  annotationPins,
  focusedAnnotationId,
  onAnnotationSelect,
  documentId,
  documentName,
  onAnnotationsMutated,
  gallery,
  galleryIndex,
  onGalleryIndexChange,
}: UniversalFilePreviewProps) {
  // FileViewerDialog / 文档集市把带鉴权的原始地址先取成 blob:,地址本身没有后缀;
  // 此时必须以调用方给的展示文件名作为第二判据,否则所有 blob 预览都会误判 download。
  const explicitExt = ext?.replace(/^\./, '').toLowerCase() ?? ''
  const extFromName = name ? previewExtOf(name) : ''
  const resolvedExt = explicitExt || extFromName || previewExtOf(src)
  const kind = previewKindOf(resolvedExt)
  const displayName = name ?? fileNameOf(src)

  switch (kind) {
    case 'image':
    case 'video':
      return (
        <FilePreview
          url={src}
          type="image"
          name={displayName}
          ext={resolvedExt}
          className={className}
          gallery={gallery}
          galleryIndex={galleryIndex}
          onGalleryIndexChange={onGalleryIndexChange}
        />
      )
    case 'audio':
      return <AudioPreview src={src} name={displayName} ext={resolvedExt} className={className} />
    case 'pdf':
      return (
        <FilePreview
          url={src}
          type="pdf"
          name={displayName}
          className={className}
          annotationPins={annotationPins}
          focusedAnnotationId={focusedAnnotationId}
          onAnnotationSelect={onAnnotationSelect}
          documentId={documentId}
          documentName={documentName || displayName}
          onAnnotationsMutated={onAnnotationsMutated}
        />
      )
    case 'office':
      // 能力表唯一真相源是 lib/file-preview-kind:docx/xlsx/xls/pptx 在浏览器内
      // 真渲染,旧版 doc/ppt/odt/rtf 走服务端 LibreOffice → PDF。
      if (!OFFICE_RENDER_EXTS.has(resolvedExt)) {
        if (OFFICE_CONVERT_EXTS.has(resolvedExt)) {
          return (
            <OfficeConvertPreview
              src={src}
              name={displayName}
              ext={resolvedExt}
              className={className}
            />
          )
        }
        return (
          <PreviewErrorCard
            failure="unsupported"
            ext={resolvedExt}
            href={src}
            className={className}
          />
        )
      }
      return (
        <FilePreview
          url={src}
          type="office"
          name={displayName}
          ext={resolvedExt}
          className={className}
          annotationPins={annotationPins}
          focusedAnnotationId={focusedAnnotationId}
          onAnnotationSelect={onAnnotationSelect}
          documentId={documentId}
          documentName={documentName || displayName}
          onAnnotationsMutated={onAnnotationsMutated}
        />
      )
    case 'delimited':
      return (
        <DelimitedFilePreview
          src={src}
          format={resolvedExt === 'tsv' ? 'tsv' : 'csv'}
          delimiter={resolvedExt === 'tsv' ? '\t' : ','}
          className={className}
        />
      )
    case 'bitable':
      return <BitablePreview src={src} className={className} />
    case 'three':
      return (
        <FilePreview
          url={src}
          type="3d"
          name={displayName}
          ext={resolvedExt}
          className={className}
        />
      )
    case 'text':
      return <FilePreview url={src} type="text" name={displayName} className={className} />
    case 'font':
      return <FontPreview src={src} name={displayName} ext={resolvedExt} className={className} />
    case 'archive': {
      const containerKind = containerDocumentKindOf(resolvedExt)
      if (containerKind === 'xps') {
        return <XpsPreview src={src} name={displayName} ext={resolvedExt} className={className} />
      }
      if (containerKind === 'iwork') {
        return <IworkPreview src={src} name={displayName} ext={resolvedExt} className={className} />
      }
      return <ArchivePreview src={src} name={displayName} ext={resolvedExt} className={className} />
    }
    case 'epub':
      return <EpubPreview src={src} name={displayName} className={className} />
    case 'email':
      return <EmailPreview src={src} name={displayName} className={className} />
    case 'database':
      return <SqlitePreview src={src} name={displayName} ext={resolvedExt} className={className} />
    case 'dataset':
      return <DatasetPreview src={src} name={displayName} ext={resolvedExt} className={className} />
    case 'inspect':
      if (resolvedExt === 'chm') {
        return <ChmPreview src={src} name={displayName} className={className} />
      }
      return (
        <FormatInspectPreview
          src={src}
          name={displayName}
          ext={resolvedExt}
          className={className}
        />
      )
    case 'download':
      return (
        <PreviewErrorCard
          failure="unsupported"
          ext={resolvedExt}
          href={src}
          className={className}
        />
      )
  }
}

/** 音频预览:同源代理 + 浏览器原生控件(不新起播放器,避免与 VideoPlayer 两套状态机);AIFF/AIFC 转 WAV 后复用同一 <audio>。 */
function AudioPreview({
  src,
  name,
  ext,
  className,
}: {
  src: string
  name: string
  ext?: string
  className?: string
}) {
  const t = useTranslations('a11y')
  const pcm = isPcmAudioExt(ext ?? '')
  const [state, setState] = useState<{
    sourceKey: string
    status: 'loading' | 'ready' | 'error'
    url?: string
    failure?: RasterPreviewFailure
  }>({ sourceKey: '', status: 'loading' })
  const urlRef = useRef<string | null>(null)
  const sourceKey = `${src}|${ext ?? ''}`

  useEffect(() => {
    if (!pcm) return
    let cancelled = false
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current)
      urlRef.current = null
    }
    setState({ sourceKey, status: 'loading' })
    void (async () => {
      try {
        const bytes = await fetchPreviewBytes(src)
        const copy = new Uint8Array(bytes.byteLength)
        copy.set(bytes)
        const wav = await pcmAudioBlobToWavBlob(new Blob([copy.buffer]), ext ?? '')
        const objectUrl = URL.createObjectURL(wav)
        if (cancelled) {
          URL.revokeObjectURL(objectUrl)
          return
        }
        urlRef.current = objectUrl
        setState({ sourceKey, status: 'ready', url: objectUrl })
      } catch (error) {
        if (!cancelled) setState({ sourceKey, status: 'error', failure: rasterFailureOf(error) })
      }
    })()
    return () => {
      cancelled = true
      if (urlRef.current) {
        URL.revokeObjectURL(urlRef.current)
        urlRef.current = null
      }
    }
  }, [pcm, ext, src, sourceKey])

  const stateForCurrent = state.sourceKey === sourceKey ? state : null
  if (pcm && stateForCurrent?.status === 'error') {
    return (
      <div className={cn('flex flex-col gap-2 rounded-md bg-muted p-3', className)}>
        <p className="truncate text-body">{name}</p>
        <PreviewErrorCard
          failure={stateForCurrent.failure ?? 'failed'}
          ext={ext || 'au'}
          href={src}
        />
      </div>
    )
  }
  if (pcm && stateForCurrent?.status !== 'ready') {
    return (
      <div className={cn('flex flex-col gap-2 rounded-md bg-muted p-3', className)}>
        <p className="truncate text-body">{name}</p>
        <p role="status" className="text-body text-muted-foreground">
          正在解码音频…
        </p>
      </div>
    )
  }
  const audioSrc = pcm && stateForCurrent?.url ? stateForCurrent.url : toMediaStreamUrl(src)
  return (
    <div className={cn('flex flex-col gap-2 rounded-md bg-muted p-3', className)}>
      <p className="truncate text-body">{name}</p>
      {/* 纯音频无字幕轨可挂(jsx-a11y 规则按 <audio> 一刀切);浏览器原生控件承担播放状态。 */}
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <audio controls preload="metadata" src={audioSrc} className="w-full">
        {t('videoLoadFailed')}
      </audio>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
