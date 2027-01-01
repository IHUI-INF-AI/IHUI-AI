// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Maximize2 } from '@/components/icons/lucide-safe'
import { ChevronLeft, ChevronRight, FileDown, Printer, RefreshCw } from 'lucide-react'
import {
  Input,
  Loading,
  Button,
  CloseButton,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  NativeSelect,
} from '@ihui/ui-react'
import { toast } from '@/components/common'
import { downloadBlob } from '@/lib/download'
import { buildJpegPdf, type JpegPdfPage } from '@/lib/pptx-export-pdf'
import { Checkbox } from '@/components/form'
import { cn } from '@/lib/utils'
import {
  buildSpreadsheetPrintHtml,
  DEFAULT_SPREADSHEET_PRINT_OPTIONS,
  printHtmlDocument,
  type SpreadsheetPrintInput,
  type SpreadsheetPrintOptions,
} from '@/lib/spreadsheet-print'
import {
  fetchLocalPrinters,
  preferredPrinterName,
  readRememberedPrinter,
  rememberPrinter,
  submitLocalPrintJob,
  type LocalPrinter,
  type PrintDuplex,
} from '@/lib/office-print'
import {
  buildImagePrintHtml,
  detectPdfOrientation,
  parsePrintPageRange,
  renderConvertedOfficeToPageImages,
  renderDocxElementToPageImages,
  renderHtmlToPageImages,
  renderPdfToPageImages,
  renderSlideElementsToPageImages,
  selectPrintPages,
  stampPageNumbers,
  type PrintOrientation,
  type PrintPageImage,
  type PrintPageNumberMode,
  type PrintPagesResult,
  type PrintPaper,
} from '@/lib/print-pages'

export type OfficePrintSource =
  | {
      readonly kind: 'spreadsheet'
      readonly fileName: string
      readonly input: SpreadsheetPrintInput
      readonly initialOptions?: SpreadsheetPrintOptions
    }
  | {
      readonly kind: 'pdf' | 'docx' | 'pptx' | 'converted'
      readonly fileName: string
      readonly blob: Blob
    }

interface OfficePrintDialogProps {
  readonly open: boolean
  readonly onClose: () => void
  readonly source: OfficePrintSource | null
  /** 表格打印选项初值（打印区域、重复标题行等），打开或切换来源时同步一次。 */
  readonly initialSheetOptions?: Partial<SpreadsheetPrintOptions>
  /** 用户修改表格打印选项时回传，供编辑面板写回工作簿。 */
  readonly onSheetOptionsChange?: (options: SpreadsheetPrintOptions) => void
}

const SELECT_CLASS =
  'h-9 rounded-md border border-line-container bg-popover px-2.5 text-body-sm text-foreground shadow-none outline-none focus-visible:ring-2 focus-visible:ring-line-selected'
const PICKER_SELECT_CLASS =
  'h-6 border-0 bg-transparent p-0 pr-5 text-body-sm font-medium text-foreground shadow-none outline-none focus-visible:ring-0'
const FIELD_LABEL_CLASS = 'text-caption text-muted-foreground'
const SECTION_LABEL_CLASS = 'text-size-badge font-semibold tracking-[0.12em] text-muted-foreground'

function kindTitle(kind: OfficePrintSource['kind'], t: (key: string) => string): string {
  switch (kind) {
    case 'spreadsheet':
      return t('titleSheet')
    case 'pptx':
      return t('titlePptx')
    case 'docx':
      return t('titleDocx')
    case 'converted':
      return t('titleConverted')
    default:
      return t('titlePdf')
  }
}

function printerStateText(printer: LocalPrinter, t: (key: string) => string): string {
  if (!printer.isValid) return t('driverUnavailable')
  if (printer.workOffline) return t('offline')
  return t('connected')
}

/**
 * 统一办公打印弹窗：所有可打印格式共用。
 * 本机 API 可达时列出系统打印机并通过驱动直连；否则保留系统打印窗口兜底。
 */
export function OfficePrintDialog({
  open,
  onClose,
  source,
  initialSheetOptions,
  onSheetOptionsChange,
}: OfficePrintDialogProps) {
  const t = useTranslations('officePrint')
  const [paper, setPaper] = React.useState<PrintPaper>('A4')
  const [orientation, setOrientation] = React.useState<PrintOrientation>('portrait')
  const [copies, setCopies] = React.useState(1)
  const [duplex, setDuplex] = React.useState<PrintDuplex>('simplex')
  const [pageNumberMode, setPageNumberMode] = React.useState<PrintPageNumberMode>('none')
  const [pageRangeMode, setPageRangeMode] = React.useState<'all' | 'custom'>('all')
  const [pageRangeText, setPageRangeText] = React.useState('')
  const [slideLayout, setSlideLayout] = React.useState<
    'standard' | 'notes' | 'handout2' | 'handout4' | 'handout6'
  >('standard')
  const [sheetOptions, setSheetOptions] = React.useState<SpreadsheetPrintOptions>(() => ({
    ...DEFAULT_SPREADSHEET_PRINT_OPTIONS,
    ...(initialSheetOptions ?? {}),
  }))
  const [printers, setPrinters] = React.useState<readonly LocalPrinter[]>([])
  const [printersSupported, setPrintersSupported] = React.useState(false)
  const [printersLoading, setPrintersLoading] = React.useState(false)
  const [printerError, setPrinterError] = React.useState<string | null>(null)
  const [selectedPrinter, setSelectedPrinter] = React.useState('')
  const [busy, setBusy] = React.useState<'local' | 'system' | 'pdf' | null>(null)
  const orientationTouchedRef = React.useRef(false)

  const loadPrinters = React.useCallback(async () => {
    setPrintersLoading(true)
    setPrinterError(null)
    try {
      const result = await fetchLocalPrinters()
      setPrintersSupported(result.supported)
      setPrinters(result.printers)
      setSelectedPrinter((previous) =>
        preferredPrinterName(result.printers, previous || readRememberedPrinter()),
      )
    } catch (error) {
      setPrintersSupported(false)
      setPrinters([])
      setPrinterError(error instanceof Error ? error.message : t('readPrintersFailed'))
    } finally {
      setPrintersLoading(false)
    }
  }, [t])

  React.useEffect(() => {
    if (!open || !source) return
    orientationTouchedRef.current = false
    setCopies(1)
    setDuplex('simplex')
    setPageNumberMode('none')
    setPageRangeMode('all')
    setPageRangeText('')
    setSlideLayout('standard')
    setBusy(null)
    setPrinterError(null)
    if (source.kind === 'spreadsheet') {
      const initial = source.initialOptions ?? DEFAULT_SPREADSHEET_PRINT_OPTIONS
      setSheetOptions(initial)
      setPaper(initial.paper)
      setOrientation(initial.orientation)
    } else {
      setSheetOptions(DEFAULT_SPREADSHEET_PRINT_OPTIONS)
      setPaper('A4')
      setOrientation(source.kind === 'pptx' ? 'landscape' : 'portrait')
    }
    void loadPrinters()
  }, [open, source, loadPrinters])

  React.useEffect(() => {
    if (!open || source?.kind !== 'pdf') return
    let cancelled = false
    void detectPdfOrientation(source.blob)
      .then((detected) => {
        if (!cancelled && !orientationTouchedRef.current) setOrientation(detected)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [open, source])

  const currentPrinter = printers.find((item) => item.name === selectedPrinter) ?? null
  const localReady =
    printersSupported && !!currentPrinter && currentPrinter.isValid && !currentPrinter.workOffline
  const duplexSupported = Boolean(currentPrinter?.canDuplex)
  React.useEffect(() => {
    if (!duplexSupported) setDuplex('simplex')
  }, [duplexSupported])
  const [preview, setPreview] = React.useState<{ dataUrl: string; total: number } | null>(null)
  const [previewPages, setPreviewPages] = React.useState<readonly string[]>([])
  const [previewOpen, setPreviewOpen] = React.useState(false)
  const [previewIndex, setPreviewIndex] = React.useState(0)
  const zoomTriggerRef = React.useRef<HTMLButtonElement | null>(null)
  // 关闭全屏预览前把焦点还给「放大查看」按钮，避免焦点落回 body 触发 Radix 弹窗 focus-outside 连弹窗一起关掉
  const closePreview = React.useCallback(() => {
    setPreviewOpen(false)
    zoomTriggerRef.current?.focus()
  }, [])
  const [previewLoading, setPreviewLoading] = React.useState(false)
  const [previewFailed, setPreviewFailed] = React.useState(false)
  const title = source ? kindTitle(source.kind, t) : t('titlePrint')
  const fileName = source?.fileName ?? ''

  React.useEffect(() => {
    if (!open || source?.kind !== 'spreadsheet' || !initialSheetOptions) return
    setSheetOptions((prev) => ({ ...prev, ...initialSheetOptions }))
  }, [open, source, initialSheetOptions])

  const updateSheet = <K extends keyof SpreadsheetPrintOptions>(
    key: K,
    value: SpreadsheetPrintOptions[K],
  ): void => {
    const next = { ...sheetOptions, [key]: value }
    setSheetOptions(next)
    if (source?.kind === 'spreadsheet') onSheetOptionsChange?.(next)
  }

  const preparePages = React.useCallback(async (): Promise<PrintPagesResult> => {
    if (!source) throw new Error(t('noFile'))
    if (source.kind === 'spreadsheet') {
      const html = buildSpreadsheetPrintHtml(source.input, {
        ...sheetOptions,
        paper,
        orientation,
      })
      return renderHtmlToPageImages(html, { paper, orientation })
    }
    if (source.kind === 'pdf') {
      return renderPdfToPageImages(source.blob)
    }
    if (source.kind === 'converted') {
      return renderConvertedOfficeToPageImages(source.blob, source.fileName)
    }
    if (source.kind === 'docx') {
      const body = document.querySelector<HTMLElement>('[data-testid="docx-body"]')
      if (!body) throw new Error(t('docNotReady'))
      return renderDocxElementToPageImages(body, { paper, orientation })
    }
    const slides = Array.from(
      document.querySelectorAll<HTMLElement>('[data-testid="pptx-visual-slide"]'),
    )
    if (slides.length === 0) throw new Error(t('slidesNotReady'))
    return renderSlideElementsToPageImages(slides, {
      paper,
      orientation,
      includeNotes: slideLayout === 'notes',
      handoutSlots:
        slideLayout === 'handout2'
          ? 2
          : slideLayout === 'handout4'
            ? 4
            : slideLayout === 'handout6'
              ? 6
              : undefined,
      notesLabel: t('slideNotesLabel'),
    })
  }, [orientation, paper, sheetOptions, slideLayout, source, t])
  const preparePagesRef = React.useRef(preparePages)
  preparePagesRef.current = preparePages
  React.useEffect(() => {
    if (!open || !source) {
      setPreview(null)
      setPreviewPages([])
      setPreviewOpen(false)
      setPreviewLoading(false)
      setPreviewFailed(false)
      return
    }
    let cancelled = false
    setPreviewLoading(true)
    setPreviewFailed(false)
    const timer = window.setTimeout(() => {
      void preparePagesRef
        .current()
        .then((result) => {
          if (cancelled) return
          const first = result.pages[0]
          if (!first) {
            setPreviewFailed(true)
            return
          }
          setPreview({ dataUrl: first.dataUrl, total: result.pages.length })
          setPreviewPages(result.pages.map((page) => page.dataUrl))
        })
        .catch(() => {
          if (!cancelled) setPreviewFailed(true)
        })
        .finally(() => {
          if (!cancelled) setPreviewLoading(false)
        })
    }, 160)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [open, source, paper, orientation, slideLayout, sheetOptions])

  React.useEffect(() => {
    if (!previewOpen) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        closePreview()
        return
      }
      if (event.key === 'ArrowLeft') {
        setPreviewIndex((index) => Math.max(0, index - 1))
      } else if (event.key === 'ArrowRight') {
        setPreviewIndex((index) => Math.min(previewPages.length - 1, index + 1))
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [closePreview, previewOpen, previewPages.length])

  const prepareFinalPages = React.useCallback(async (): Promise<{
    pages: PrintPageImage[]
    result: PrintPagesResult
  }> => {
    const result = await preparePages()
    if (result.pages.length === 0) throw new Error(t('noPages'))
    let pages: PrintPageImage[] = [...result.pages]
    if (source?.kind !== 'spreadsheet' && pageNumberMode !== 'none') {
      pages = await stampPageNumbers(pages, pageNumberMode)
    }
    if (pageRangeMode === 'custom') {
      pages = selectPrintPages(pages, parsePrintPageRange(pageRangeText, result.pages.length))
    }
    if (pages.length === 0) throw new Error(t('noPages'))
    return { pages, result }
  }, [pageNumberMode, pageRangeMode, pageRangeText, preparePages, source?.kind])

  const finalizeOrientation = (result: PrintPagesResult): PrintOrientation => {
    if (
      !orientationTouchedRef.current &&
      source &&
      (source.kind === 'pdf' || source.kind === 'converted') &&
      result.suggestedOrientation !== orientation
    ) {
      setOrientation(result.suggestedOrientation)
      return result.suggestedOrientation
    }
    return orientation
  }

  const printLocal = async (): Promise<void> => {
    if (!source) return
    if (!currentPrinter || !localReady) {
      toast.error(t('selectPrinterFirst'))
      return
    }
    setBusy('local')
    try {
      const { pages, result } = await prepareFinalPages()
      const effectiveOrientation = finalizeOrientation(result)
      const safeCopies = Math.max(1, Math.min(99, Math.trunc(copies || 1)))
      await submitLocalPrintJob({
        printer: currentPrinter.name,
        documentName: fileName,
        paper,
        orientation: effectiveOrientation,
        copies: safeCopies,
        duplex: duplexSupported ? duplex : 'simplex',
        pages: pages.map((page) => page.dataUrl),
      })
      rememberPrinter(currentPrinter.name)
      toast.success(t('sentTo', { name: currentPrinter.name, pages: pages.length }))
      onClose()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('submitFailed'))
    } finally {
      setBusy(null)
    }
  }

  const printSystem = async (): Promise<void> => {
    if (!source) return
    setBusy('system')
    try {
      const { pages, result } = await prepareFinalPages()
      const effectiveOrientation = finalizeOrientation(result)
      const html = buildImagePrintHtml(pages, paper, effectiveOrientation, fileName)
      const started = await printHtmlDocument(html, `${title} · ${fileName}`)
      if (!started) throw new Error(t('noSystemPrint'))
      onClose()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('buildPagesFailed'))
    } finally {
      setBusy(null)
    }
  }

  const exportPdf = async (): Promise<void> => {
    if (!source) return
    setBusy('pdf')
    try {
      const { pages } = await prepareFinalPages()
      const jpegPages: JpegPdfPage[] = pages.map((page) => {
        const encoded = page.dataUrl.split(',')[1] ?? ''
        const binary = atob(encoded)
        const jpegBytes = new Uint8Array(binary.length)
        for (let i = 0; i < binary.length; i += 1) jpegBytes[i] = binary.charCodeAt(i)
        return {
          jpegBytes,
          pixelWidth: Math.max(1, Math.round(page.width)),
          pixelHeight: Math.max(1, Math.round(page.height)),
        }
      })
      const pdfBytes = buildJpegPdf(jpegPages)
      if (!pdfBytes) throw new Error(t('exportPdfFailed'))
      const baseName = fileName.replace(/\.[^.]+$/, '').trim() || title
      const outputName = `${baseName}.pdf`
      downloadBlob(new Blob([pdfBytes], { type: 'application/pdf' }), outputName, {
        revokeDelayMs: 30_000,
      })
      toast.success(t('exportPdfSuccess', { name: outputName }))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('exportPdfFailed'))
    } finally {
      setBusy(null)
    }
  }

  const busyAny = busy !== null

  return (
    <>
      <Dialog
        open={open && !!source}
        onOpenChange={(next) => {
          if (next) return
          // 全屏预览打开时，点预览层的遮罩/关闭按钮属于 Radix 弹窗「外部点击」：吞掉这次关闭请求，只让预览层自己收
          if (previewOpen) return
          onClose()
        }}
      >
        <DialogContent
          className="flex max-h-[calc(100dvh-88px)] max-w-5xl min-h-0 flex-col gap-0 overflow-hidden p-0"
          data-ihui-print-dialog=""
          data-testid={
            source?.kind === 'spreadsheet' ? 'spreadsheet-print-dialog' : 'office-print-dialog'
          }
        >
          <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
            {/* 左侧：纸面预览 + 文档信息 */}
            <aside className="flex min-h-0 flex-col items-center overflow-y-auto border-b border-line-divider bg-card px-5 pb-5 pt-6 text-center sm:w-[420px] sm:shrink-0 sm:border-b-0 sm:border-r">
              <div className="flex w-full flex-1 items-center justify-center">
                <Button
                  variant="secondary"
                  size="auto"
                  type="button"
                  aria-label={preview ? t('zoomPreview') : undefined}
                  disabled={!preview}
                  className={cn(
                    'relative rounded-md bg-white shadow-elevation-lg hover:bg-white',
                    preview && 'cursor-zoom-in',
                  )}
                  onClick={() => {
                    if (!preview) return
                    setPreviewIndex(0)
                    setPreviewOpen(true)
                  }}
                  style={{
                    height: 440,
                    maxWidth: '100%',
                    aspectRatio: orientation === 'landscape' ? '297 / 210' : '210 / 297',
                  }}
                >
                  {preview ? (
                    <>
                      {/* 打印页 dataURL 缩略图，非远程图片，不走 next/image 优化 */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-md">
                        <img
                          src={preview.dataUrl}
                          alt=""
                          className="h-full w-full object-contain"
                          draggable={false}
                        />
                      </span>
                      <span className="absolute bottom-1.5 right-1.5 rounded-md bg-neutral-900 px-1.5 py-0.5 text-size-badge font-medium text-white">
                        1 / {preview.total}
                      </span>
                    </>
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      {previewLoading && !previewFailed ? (
                        <Loading iconOnly size="md" className="h-5 w-5 text-black/30" />
                      ) : (
                        <Printer className="h-9 w-9 text-black/20" />
                      )}
                    </div>
                  )}
                </Button>
              </div>
              {preview ? (
                <Button
                  ref={zoomTriggerRef}
                  variant="outline"
                  size="xs"
                  type="button"
                  onClick={() => {
                    setPreviewIndex(0)
                    setPreviewOpen(true)
                  }}
                  className="mt-3 gap-1.5 text-caption text-foreground"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  {t('zoomPreview')}
                </Button>
              ) : null}
              <p className="mt-4 w-full break-all text-body-sm font-semibold leading-snug text-foreground">
                {fileName}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
                <span className="rounded-md border border-line-container px-1.5 py-0.5 text-size-badge text-muted-foreground">
                  {t(orientation === 'landscape' ? 'landscape' : 'portrait')}
                </span>
                <span className="rounded-md border border-line-container px-1.5 py-0.5 text-size-badge text-muted-foreground">
                  {paper}
                </span>
              </div>
            </aside>

            {/* 右侧：设置区 */}
            <div className="relative flex min-h-0 min-w-0 flex-1 flex-col px-5 pb-4 pt-5 sm:px-6">
              <DialogHeader className="space-y-0 text-left">
                <DialogTitle className="text-title font-semibold leading-snug">{title}</DialogTitle>
              </DialogHeader>

              <div className="mt-1 min-h-0 flex-1 overflow-y-auto pr-1 text-label">
                <div className="mt-4 flex items-center justify-between gap-2">
                  <span className={SECTION_LABEL_CLASS}>{t('printer')}</span>
                  <Button
                    variant="ghost"
                    size="xs"
                    type="button"
                    disabled={printersLoading || busyAny}
                    onClick={() => void loadPrinters()}
                    className="-mr-1.5 gap-1 text-size-badge"
                  >
                    <RefreshCw className={cn('h-3 w-3', printersLoading && 'animate-spin')} />
                    {t('refresh')}
                  </Button>
                </div>
                {printersLoading && printers.length === 0 ? (
                  <p className="mt-2 flex items-center gap-1.5 rounded-lg border border-line-container bg-card px-3 py-3 text-muted-foreground">
                    <Loading iconOnly size="md" className="h-3.5 w-3.5" />
                    {t('loadingPrinters')}
                  </p>
                ) : printersSupported && printers.length > 0 ? (
                  <label className="mt-2 flex items-center gap-2.5 rounded-lg border border-line-container bg-card px-3 py-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line-container bg-secondary text-foreground">
                      <Printer className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="sr-only">{t('selectPrinter')}</span>
                      <NativeSelect
                        className={PICKER_SELECT_CLASS}
                        value={selectedPrinter}
                        disabled={busyAny}
                        onChange={(event) => setSelectedPrinter(event.target.value)}
                        data-testid="office-print-printer"
                      >
                        {printers.map((printer) => (
                          <option key={printer.name} value={printer.name}>
                            {printer.name}
                            {printer.isDefault ? t('isDefault') : ''}
                            {printer.isVirtual ? t('isVirtual') : ''}
                            {!printer.isValid || printer.workOffline ? t('unavailable') : ''}
                          </option>
                        ))}
                      </NativeSelect>
                      {currentPrinter ? (
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-size-badge text-muted-foreground">
                          <span
                            className={cn(
                              'inline-block h-1.5 w-1.5 rounded-xs',
                              localReady ? 'bg-success' : 'bg-destructive',
                            )}
                          />
                          <span className={localReady ? 'text-foreground' : 'text-destructive'}>
                            {printerStateText(currentPrinter, t)}
                          </span>
                          {localReady && currentPrinter.statusLabel ? (
                            <span>· {currentPrinter.statusLabel}</span>
                          ) : null}
                          {currentPrinter.isDefault ? (
                            <span className="rounded-md border border-line-container px-1.5 py-0.5">
                              {t('defaultPrinter')}
                            </span>
                          ) : null}
                          {currentPrinter.isVirtual ? (
                            <span className="rounded-md border border-line-container px-1.5 py-0.5">
                              {t('virtualPrinter')}
                            </span>
                          ) : null}
                        </span>
                      ) : null}
                    </span>
                  </label>
                ) : (
                  <div className="mt-2 space-y-1 rounded-lg border border-line-container bg-card px-3 py-3 text-muted-foreground">
                    <p>
                      {printerError
                        ? t('notConnectedHint')
                        : printersSupported
                          ? t('noPrintersHint')
                          : t('unsupportedHint')}
                    </p>
                    {printerError ? <p className="text-size-badge">{printerError}</p> : null}
                  </div>
                )}

                <p className={cn(SECTION_LABEL_CLASS, 'mt-4')}>{t('layoutSection')}</p>
                <div className="grid grid-cols-2 gap-x-3.5 gap-y-3">
                  <label className="flex flex-col gap-1.5">
                    <span className={FIELD_LABEL_CLASS}>{t('paper')}</span>
                    <NativeSelect
                      className={SELECT_CLASS}
                      value={paper}
                      disabled={busyAny}
                      onChange={(event) => setPaper(event.target.value as PrintPaper)}
                    >
                      <option value="A4">A4</option>
                      <option value="A3">A3</option>
                      <option value="Letter">Letter</option>
                    </NativeSelect>
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className={FIELD_LABEL_CLASS}>{t('orientation')}</span>
                    <NativeSelect
                      className={SELECT_CLASS}
                      value={orientation}
                      disabled={busyAny}
                      onChange={(event) => {
                        orientationTouchedRef.current = true
                        setOrientation(event.target.value as PrintOrientation)
                      }}
                    >
                      <option value="portrait">{t('portrait')}</option>
                      <option value="landscape">{t('landscape')}</option>
                    </NativeSelect>
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className={FIELD_LABEL_CLASS}>{t('duplex')}</span>
                    <NativeSelect
                      className={SELECT_CLASS}
                      value={duplexSupported ? duplex : 'simplex'}
                      disabled={busyAny || !duplexSupported}
                      data-tooltip={duplexSupported ? t('duplexHint') : t('duplexUnsupported')}
                      onChange={(event) => setDuplex(event.target.value as PrintDuplex)}
                      data-testid="office-print-duplex"
                    >
                      <option value="simplex">{t('simplex')}</option>
                      <option value="vertical">{t('duplexLong')}</option>
                      <option value="horizontal">{t('duplexShort')}</option>
                    </NativeSelect>
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className={FIELD_LABEL_CLASS}>{t('copiesLocal')}</span>
                    <Input
                      type="number"
                      min={1}
                      max={99}
                      className={SELECT_CLASS}
                      value={copies}
                      disabled={busyAny}
                      onChange={(event) => {
                        const next = Number.parseInt(event.target.value, 10)
                        setCopies(Number.isFinite(next) ? Math.max(1, Math.min(99, next)) : 1)
                      }}
                      data-testid="office-print-copies"
                    />
                  </label>
                </div>

                <p className={cn(SECTION_LABEL_CLASS, 'mt-4')}>{t('rangeSection')}</p>
                <div className="grid grid-cols-2 gap-x-3.5 gap-y-3">
                  <label className="flex flex-col gap-1.5">
                    <span className={FIELD_LABEL_CLASS}>{t('pageRange')}</span>
                    <NativeSelect
                      className={SELECT_CLASS}
                      value={pageRangeMode}
                      disabled={busyAny}
                      onChange={(event) => setPageRangeMode(event.target.value as 'all' | 'custom')}
                      data-testid="office-print-page-range-mode"
                    >
                      <option value="all">{t('allPages')}</option>
                      <option value="custom">{t('customPages')}</option>
                    </NativeSelect>
                  </label>
                  {source?.kind !== 'spreadsheet' ? (
                    <label className="flex flex-col gap-1.5">
                      <span className={FIELD_LABEL_CLASS}>{t('pageNumber')}</span>
                      <NativeSelect
                        className={SELECT_CLASS}
                        value={pageNumberMode}
                        disabled={busyAny}
                        onChange={(event) =>
                          setPageNumberMode(event.target.value as PrintPageNumberMode)
                        }
                        data-testid="office-print-page-number"
                      >
                        <option value="none">{t('pageNumberNone')}</option>
                        <option value="page">{t('pageNumberPage')}</option>
                        <option value="page-total">{t('pageNumberTotal')}</option>
                        <option value="slash-total">X / N</option>
                      </NativeSelect>
                    </label>
                  ) : null}
                  {pageRangeMode === 'custom' ? (
                    <label className="flex flex-col gap-1.5">
                      <span className={FIELD_LABEL_CLASS}>{t('pagesToPrint')}</span>
                      <Input
                        className={SELECT_CLASS}
                        value={pageRangeText}
                        disabled={busyAny}
                        onChange={(event) => setPageRangeText(event.target.value)}
                        placeholder={t('rangePlaceholder')}
                        data-testid="office-print-page-range"
                      />
                    </label>
                  ) : null}
                </div>
                <p className="mt-3 text-size-badge leading-relaxed text-muted-foreground">
                  {pageRangeMode === 'custom'
                    ? t('rangeHint')
                    : source?.kind === 'spreadsheet'
                      ? t('sheetFooterHint')
                      : t('pageNumberHint')}
                </p>

                {source?.kind === 'spreadsheet' ? (
                  <div className="mt-3 space-y-3">
                    <div className="grid grid-cols-2 gap-x-3.5 gap-y-3">
                      <label className="flex flex-col gap-1.5">
                        <span className={FIELD_LABEL_CLASS}>{t('margins')}</span>
                        <NativeSelect
                          className={SELECT_CLASS}
                          value={sheetOptions.margins}
                          disabled={busyAny}
                          onChange={(event) =>
                            updateSheet(
                              'margins',
                              event.target.value as SpreadsheetPrintOptions['margins'],
                            )
                          }
                        >
                          <option value="narrow">{t('narrow')}</option>
                          <option value="normal">{t('normal')}</option>
                          <option value="wide">{t('wide')}</option>
                        </NativeSelect>
                      </label>
                      <label className="flex flex-col gap-1.5">
                        <span className={FIELD_LABEL_CLASS}>{t('printScope')}</span>
                        <NativeSelect
                          className={SELECT_CLASS}
                          value={sheetOptions.scope}
                          disabled={busyAny}
                          onChange={(event) =>
                            updateSheet(
                              'scope',
                              event.target.value as SpreadsheetPrintOptions['scope'],
                            )
                          }
                        >
                          <option value="active">{t('activeSheet')}</option>
                          <option value="all">
                            {t('allSheets', { count: source.input.sheets.length })}
                          </option>
                        </NativeSelect>
                      </label>
                      <label className="flex flex-col gap-1.5">
                        <span className={FIELD_LABEL_CLASS}>{t('repeatHeader')}</span>
                        <NativeSelect
                          className={SELECT_CLASS}
                          value={String(sheetOptions.repeatHeaderRows ?? 0)}
                          disabled={busyAny}
                          onChange={(event) =>
                            updateSheet('repeatHeaderRows', Number(event.target.value) || 0)
                          }
                          data-testid="office-print-repeat-header"
                        >
                          <option value="0">{t('repeatNone')}</option>
                          <option value="1">{t('repeat1')}</option>
                          <option value="2">{t('repeat2')}</option>
                          <option value="3">{t('repeat3')}</option>
                        </NativeSelect>
                      </label>
                      <label className="flex flex-col gap-1.5">
                        <span className={FIELD_LABEL_CLASS}>{t('colorMode')}</span>
                        <NativeSelect
                          className={SELECT_CLASS}
                          value={sheetOptions.colorMode ?? 'color'}
                          disabled={busyAny}
                          onChange={(event) =>
                            updateSheet(
                              'colorMode',
                              event.target.value as NonNullable<
                                SpreadsheetPrintOptions['colorMode']
                              >,
                            )
                          }
                          data-testid="office-print-color-mode"
                        >
                          <option value="color">{t('colorPrint')}</option>
                          <option value="mono">{t('monoPrint')}</option>
                        </NativeSelect>
                      </label>
                    </div>
                    <div>
                      <label className="flex flex-col gap-1.5">
                        <span className={FIELD_LABEL_CLASS}>{t('printRange')}</span>
                        <Input
                          className={SELECT_CLASS}
                          value={sheetOptions.printRange ?? ''}
                          disabled={busyAny}
                          onChange={(event) => updateSheet('printRange', event.target.value)}
                          placeholder={t.raw('printRangePlaceholder')}
                          data-testid="office-print-range"
                        />
                      </label>
                      <p className="mt-1.5 text-size-badge text-muted-foreground">
                        {t.raw('printRangeHint')}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      <Checkbox
                        checked={sheetOptions.fitToWidth}
                        disabled={busyAny}
                        onChange={(checked) => updateSheet('fitToWidth', checked)}
                        label={t('fitWidth')}
                      />
                      <Checkbox
                        checked={sheetOptions.gridlines}
                        disabled={busyAny}
                        onChange={(checked) => updateSheet('gridlines', checked)}
                        label={t('gridlines')}
                      />
                      <Checkbox
                        checked={sheetOptions.showSheetTitle !== false}
                        disabled={busyAny}
                        onChange={(checked) => updateSheet('showSheetTitle', checked)}
                        data-testid="office-print-sheet-title"
                        label={t('showSheetTitle')}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-x-3.5 gap-y-3">
                      <label className="flex flex-col gap-1.5">
                        <span className={FIELD_LABEL_CLASS}>{t('header')}</span>
                        <Input
                          className={SELECT_CLASS}
                          value={sheetOptions.header}
                          disabled={busyAny}
                          onChange={(event) => updateSheet('header', event.target.value)}
                          placeholder={t.raw('headerPlaceholder')}
                        />
                      </label>
                      <label className="flex flex-col gap-1.5">
                        <span className={FIELD_LABEL_CLASS}>{t('footer')}</span>
                        <Input
                          className={SELECT_CLASS}
                          value={sheetOptions.footer}
                          disabled={busyAny}
                          onChange={(event) => updateSheet('footer', event.target.value)}
                          placeholder={t.raw('footerPlaceholder')}
                        />
                      </label>
                    </div>
                    <p className="text-size-badge text-muted-foreground">
                      {t.raw('placeholdersHint')}
                    </p>
                  </div>
                ) : (
                  <p className="mt-1 text-size-badge leading-relaxed text-muted-foreground">
                    {source?.kind === 'pdf' || source?.kind === 'converted'
                      ? t('sourcePdfHint')
                      : source?.kind === 'pptx'
                        ? t('sourcePptxHint')
                        : t('sourceDefaultHint')}
                  </p>
                )}

                {source?.kind === 'pptx' ? (
                  <label className="mt-3 flex max-w-[280px] flex-col gap-1.5">
                    <span className={FIELD_LABEL_CLASS}>{t('slideLayoutLabel')}</span>
                    <NativeSelect
                      className={SELECT_CLASS}
                      value={slideLayout}
                      disabled={busyAny}
                      onChange={(event) =>
                        setSlideLayout(
                          event.target.value as
                            'standard' | 'notes' | 'handout2' | 'handout4' | 'handout6',
                        )
                      }
                      data-testid="office-print-slide-layout"
                    >
                      <option value="standard">{t('slideLayoutStandard')}</option>
                      <option value="notes">{t('slideLayoutNotes')}</option>
                      <option value="handout2">{t('slideLayoutHandout2')}</option>
                      <option value="handout4">{t('slideLayoutHandout4')}</option>
                      <option value="handout6">{t('slideLayoutHandout6')}</option>
                    </NativeSelect>
                  </label>
                ) : null}
              </div>

              <div className="mt-auto shrink-0 pt-4">
                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line-container pt-3.5">
                  <Button variant="ghost" size="sm" disabled={busyAny} onClick={onClose}>
                    {t('cancel')}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busyAny || !source}
                    onClick={() => void exportPdf()}
                    data-testid="office-print-export-pdf"
                  >
                    {busy === 'pdf' ? (
                      <Loading iconOnly size="md" className="h-4 w-4" />
                    ) : (
                      <FileDown className="h-4 w-4" />
                    )}
                    {t('exportPdf')}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busyAny || !source}
                    onClick={() => void printSystem()}
                    data-testid="office-print-system"
                  >
                    {busy === 'system' ? (
                      <Loading iconOnly size="md" className="h-4 w-4" />
                    ) : (
                      <Printer className="h-4 w-4" />
                    )}
                    {t('systemPrint')}
                  </Button>
                  {printersSupported && printers.length > 0 ? (
                    <Button
                      variant="default"
                      size="sm"
                      disabled={busyAny || !localReady}
                      onClick={() => void printLocal()}
                      data-testid="office-print-local"
                    >
                      {busy === 'local' ? (
                        <Loading iconOnly size="md" className="h-4 w-4" />
                      ) : (
                        <Printer className="h-4 w-4" />
                      )}
                      {busy === 'local' ? t('preparing') : t('localPrint')}
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog
        open={previewOpen && previewPages.length > 0}
        onOpenChange={(next) => {
          if (next) return
          closePreview()
        }}
      >
        <DialogContent
          hideCloseButton
          portalContainer={typeof document !== 'undefined' ? document.body : null}
          overlayClassName="z-popover bg-black"
          aria-label={fileName}
          data-ihui-print-dialog=""
          data-testid="office-print-preview-dialog"
          className="fixed inset-0 left-0 top-0 z-popover flex h-screen w-screen max-w-none translate-x-0 translate-y-0 items-center justify-center gap-0 rounded-none border-0 bg-black/90 p-0 shadow-none min-[640px]:gap-0 min-[640px]:rounded-none"
        >
          <DialogTitle className="sr-only">{fileName}</DialogTitle>
          <div className="absolute left-4 top-4 z-10 flex min-w-0 items-center gap-1.5">
            <CloseButton onDark aria-label={t('closePreview')} onClick={closePreview} />
            <span className="pointer-events-none max-w-[44vw] truncate text-body font-medium text-white/90">
              {fileName}
            </span>
            <span className="pointer-events-none shrink-0 rounded-xs bg-neutral-800 px-1.5 py-0.5 text-caption tabular-nums text-white/65">
              {previewIndex + 1} / {previewPages.length}
            </span>
          </div>
          {previewPages[previewIndex] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewPages[previewIndex]}
              alt=""
              className="relative z-10 max-h-[94vh] max-w-[94vw] object-contain shadow-elevation-lg"
              draggable={false}
            />
          ) : null}
          {previewPages.length > 1 ? (
            <>
              <Button
                variant="immersive"
                size="icon"
                type="button"
                aria-label={t('prevPage')}
                disabled={previewIndex <= 0}
                onClick={() => setPreviewIndex((index) => Math.max(0, index - 1))}
                className="absolute left-3 top-1/2 z-10 -translate-y-1/2"
              >
                <ChevronLeft className="h-5 w-5" />
              </Button>
              <Button
                variant="immersive"
                size="icon"
                type="button"
                aria-label={t('nextPage')}
                disabled={previewIndex >= previewPages.length - 1}
                onClick={() =>
                  setPreviewIndex((index) => Math.min(previewPages.length - 1, index + 1))
                }
                className="absolute right-3 top-1/2 z-10 -translate-y-1/2"
              >
                <ChevronRight className="h-5 w-5" />
              </Button>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
