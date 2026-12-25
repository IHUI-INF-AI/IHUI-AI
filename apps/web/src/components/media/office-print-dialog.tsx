// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Loader2, Printer, RefreshCw } from 'lucide-react'
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  NativeSelect,
} from '@ihui/ui-react'
import { toast } from '@/components/common'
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
}

const SELECT_CLASS =
  'h-8 rounded-md border border-border bg-background px-2 text-label text-foreground outline-none focus-visible:ring-2 focus-visible:ring-line-selected'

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
export function OfficePrintDialog({ open, onClose, source }: OfficePrintDialogProps) {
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
  const [sheetOptions, setSheetOptions] = React.useState<SpreadsheetPrintOptions>(
    DEFAULT_SPREADSHEET_PRINT_OPTIONS,
  )
  const [printers, setPrinters] = React.useState<readonly LocalPrinter[]>([])
  const [printersSupported, setPrintersSupported] = React.useState(false)
  const [printersLoading, setPrintersLoading] = React.useState(false)
  const [printerError, setPrinterError] = React.useState<string | null>(null)
  const [selectedPrinter, setSelectedPrinter] = React.useState('')
  const [busy, setBusy] = React.useState<'local' | 'system' | null>(null)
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
  const title = source ? kindTitle(source.kind, t) : t('titlePrint')
  const fileName = source?.fileName ?? ''

  const updateSheet = <K extends keyof SpreadsheetPrintOptions>(
    key: K,
    value: SpreadsheetPrintOptions[K],
  ): void => {
    setSheetOptions((prev) => ({ ...prev, [key]: value }))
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

  const busyAny = busy !== null

  return (
    <Dialog open={open && !!source} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogContent
        className="max-w-xl"
        data-testid={
          source?.kind === 'spreadsheet' ? 'spreadsheet-print-dialog' : 'office-print-dialog'
        }
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-title">
            <Printer className="h-4 w-4" />
            {title}
          </DialogTitle>
        </DialogHeader>
        <div className="mt-3 space-y-3 text-label">
          <section className="space-y-2 rounded-md border border-border bg-muted/30 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">{t('printer')}</span>
              <Button
                variant="ghost"
                size="xs"
                type="button"
                disabled={printersLoading || busyAny}
                onClick={() => void loadPrinters()}
                className="gap-1"
              >
                <RefreshCw className={cn('h-3.5 w-3.5', printersLoading && 'animate-spin')} />
                {t('refresh')}
              </Button>
            </div>
            {printersLoading && printers.length === 0 ? (
              <p className="flex items-center gap-1.5 text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {t('loadingPrinters')}
              </p>
            ) : printersSupported && printers.length > 0 ? (
              <>
                <label className="flex flex-col gap-1">
                  <span className="sr-only">{t('selectPrinter')}</span>
                  <NativeSelect
                    className={SELECT_CLASS}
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
                </label>
                {currentPrinter ? (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-size-badge text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className={cn(
                          'inline-block h-2 w-2 rounded-full',
                          localReady ? 'bg-emerald-500' : 'bg-destructive',
                        )}
                      />
                      <span className={localReady ? 'text-foreground' : 'text-destructive'}>
                        {printerStateText(currentPrinter, t)}
                      </span>
                      {localReady && currentPrinter.statusLabel ? (
                        <span>· {currentPrinter.statusLabel}</span>
                      ) : null}
                    </span>
                    {currentPrinter.isDefault ? (
                      <span className="rounded bg-primary/10 px-1.5 py-0.5 text-primary">
                        {t('defaultPrinter')}
                      </span>
                    ) : null}
                    {currentPrinter.isVirtual ? (
                      <span className="rounded bg-muted px-1.5 py-0.5">{t('virtualPrinter')}</span>
                    ) : null}
                  </div>
                ) : null}
              </>
            ) : (
              <div className="space-y-1 text-muted-foreground">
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
          </section>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1">
              <span className="text-muted-foreground">{t('paper')}</span>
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
            <label className="flex flex-col gap-1">
              <span className="text-muted-foreground">{t('orientation')}</span>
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
            <label className="flex flex-col gap-1">
              <span className="text-muted-foreground">{t('copiesLocal')}</span>
              <input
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
            <label className="flex flex-col gap-1">
              <span className="text-muted-foreground">{t('duplex')}</span>
              <NativeSelect
                className={SELECT_CLASS}
                value={duplexSupported ? duplex : 'simplex'}
                disabled={busyAny || !duplexSupported}
                title={duplexSupported ? t('duplexHint') : t('duplexUnsupported')}
                onChange={(event) => setDuplex(event.target.value as PrintDuplex)}
                data-testid="office-print-duplex"
              >
                <option value="simplex">{t('simplex')}</option>
                <option value="vertical">{t('duplexLong')}</option>
                <option value="horizontal">{t('duplexShort')}</option>
              </NativeSelect>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1">
              <span className="text-muted-foreground">{t('pageRange')}</span>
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
              <label className="flex flex-col gap-1">
                <span className="text-muted-foreground">{t('pageNumber')}</span>
                <NativeSelect
                  className={SELECT_CLASS}
                  value={pageNumberMode}
                  disabled={busyAny}
                  onChange={(event) => setPageNumberMode(event.target.value as PrintPageNumberMode)}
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
              <label className="flex flex-col gap-1">
                <span className="text-muted-foreground">{t('pagesToPrint')}</span>
                <input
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
          <p className="text-size-badge text-muted-foreground">
            {pageRangeMode === 'custom'
              ? t('rangeHint')
              : source?.kind === 'spreadsheet'
                ? t('sheetFooterHint')
                : t('pageNumberHint')}
          </p>

          {source?.kind === 'spreadsheet' ? (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <label className="flex flex-col gap-1">
                  <span className="text-muted-foreground">{t('margins')}</span>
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
                <label className="flex flex-col gap-1">
                  <span className="text-muted-foreground">{t('printScope')}</span>
                  <NativeSelect
                    className={SELECT_CLASS}
                    value={sheetOptions.scope}
                    disabled={busyAny}
                    onChange={(event) =>
                      updateSheet('scope', event.target.value as SpreadsheetPrintOptions['scope'])
                    }
                  >
                    <option value="active">{t('activeSheet')}</option>
                    <option value="all">
                      {t('allSheets', { count: source.input.sheets.length })}
                    </option>
                  </NativeSelect>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-muted-foreground">{t('repeatHeader')}</span>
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
              </div>
              <div className="grid gap-2">
                <label className="flex flex-col gap-1">
                  <span className="text-muted-foreground">{t('printRange')}</span>
                  <input
                    className={SELECT_CLASS}
                    value={sheetOptions.printRange ?? ''}
                    disabled={busyAny}
                    onChange={(event) => updateSheet('printRange', event.target.value)}
                    placeholder={t.raw('printRangePlaceholder')}
                    data-testid="office-print-range"
                  />
                </label>
                <p className="text-size-badge text-muted-foreground">{t.raw('printRangeHint')}</p>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={sheetOptions.fitToWidth}
                    disabled={busyAny}
                    onChange={(event) => updateSheet('fitToWidth', event.target.checked)}
                  />
                  {t('fitWidth')}
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={sheetOptions.gridlines}
                    disabled={busyAny}
                    onChange={(event) => updateSheet('gridlines', event.target.checked)}
                  />
                  {t('gridlines')}
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={sheetOptions.showSheetTitle !== false}
                    disabled={busyAny}
                    onChange={(event) => updateSheet('showSheetTitle', event.target.checked)}
                    data-testid="office-print-sheet-title"
                  />
                  {t('showSheetTitle')}
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <span className="text-muted-foreground">{t('colorMode')}</span>
                  <NativeSelect
                    className={SELECT_CLASS}
                    value={sheetOptions.colorMode ?? 'color'}
                    disabled={busyAny}
                    onChange={(event) =>
                      updateSheet(
                        'colorMode',
                        event.target.value as NonNullable<SpreadsheetPrintOptions['colorMode']>,
                      )
                    }
                    data-testid="office-print-color-mode"
                  >
                    <option value="color">{t('colorPrint')}</option>
                    <option value="mono">{t('monoPrint')}</option>
                  </NativeSelect>
                </label>
              </div>
              <div className="grid gap-2">
                <label className="flex flex-col gap-1">
                  <span className="text-muted-foreground">{t('header')}</span>
                  <input
                    className={SELECT_CLASS}
                    value={sheetOptions.header}
                    disabled={busyAny}
                    onChange={(event) => updateSheet('header', event.target.value)}
                    placeholder={t.raw('headerPlaceholder')}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-muted-foreground">{t('footer')}</span>
                  <input
                    className={SELECT_CLASS}
                    value={sheetOptions.footer}
                    disabled={busyAny}
                    onChange={(event) => updateSheet('footer', event.target.value)}
                    placeholder={t.raw('footerPlaceholder')}
                  />
                </label>
                <p className="text-size-badge text-muted-foreground">{t.raw('placeholdersHint')}</p>
              </div>
            </>
          ) : (
            <p className="text-size-badge text-muted-foreground">
              {source?.kind === 'pdf' || source?.kind === 'converted'
                ? t('sourcePdfHint')
                : source?.kind === 'pptx'
                  ? t('sourcePptxHint')
                  : t('sourceDefaultHint')}
            </p>
          )}

          {source?.kind === 'pptx' ? (
            <label className="flex max-w-[280px] flex-col gap-1">
              <span className="text-muted-foreground">{t('slideLayoutLabel')}</span>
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

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
            <Button variant="ghost" size="sm" disabled={busyAny} onClick={onClose}>
              {t('cancel')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={busyAny || !source}
              onClick={() => void printSystem()}
              data-testid="office-print-system"
              className="gap-1.5"
            >
              {busy === 'system' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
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
                className="gap-1.5"
              >
                {busy === 'local' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Printer className="h-4 w-4" />
                )}
                {busy === 'local' ? t('preparing') : t('localPrint')}
              </Button>
            ) : null}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
