// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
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

function kindTitle(kind: OfficePrintSource['kind']): string {
  switch (kind) {
    case 'spreadsheet':
      return '打印表格'
    case 'pptx':
      return '打印演示文稿'
    case 'docx':
      return '打印 Word 文档'
    case 'converted':
      return '打印办公文档'
    default:
      return '打印 PDF'
  }
}

function printerStateText(printer: LocalPrinter): string {
  if (!printer.isValid) return '驱动不可用'
  if (printer.workOffline) return '已离线'
  return '已连接'
}

/**
 * 统一办公打印弹窗：所有可打印格式共用。
 * 本机 API 可达时列出系统打印机并通过驱动直连；否则保留系统打印窗口兜底。
 */
export function OfficePrintDialog({ open, onClose, source }: OfficePrintDialogProps) {
  const [paper, setPaper] = React.useState<PrintPaper>('A4')
  const [orientation, setOrientation] = React.useState<PrintOrientation>('portrait')
  const [copies, setCopies] = React.useState(1)
  const [duplex, setDuplex] = React.useState<PrintDuplex>('simplex')
  const [pageNumberMode, setPageNumberMode] = React.useState<PrintPageNumberMode>('none')
  const [pageRangeMode, setPageRangeMode] = React.useState<'all' | 'custom'>('all')
  const [pageRangeText, setPageRangeText] = React.useState('')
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
      setPrinterError(error instanceof Error ? error.message : '读取本机打印机失败')
    } finally {
      setPrintersLoading(false)
    }
  }, [])

  React.useEffect(() => {
    if (!open || !source) return
    orientationTouchedRef.current = false
    setCopies(1)
    setDuplex('simplex')
    setPageNumberMode('none')
    setPageRangeMode('all')
    setPageRangeText('')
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
  const title = source ? kindTitle(source.kind) : '打印'
  const fileName = source?.fileName ?? ''

  const updateSheet = <K extends keyof SpreadsheetPrintOptions>(
    key: K,
    value: SpreadsheetPrintOptions[K],
  ): void => {
    setSheetOptions((prev) => ({ ...prev, [key]: value }))
  }

  const preparePages = React.useCallback(async (): Promise<PrintPagesResult> => {
    if (!source) throw new Error('没有可打印的文件')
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
      if (!body) throw new Error('文档内容还没有加载完成，请稍后再打印')
      return renderDocxElementToPageImages(body, { paper, orientation })
    }
    const slides = Array.from(
      document.querySelectorAll<HTMLElement>('[data-testid="pptx-visual-slide"]'),
    )
    if (slides.length === 0) throw new Error('幻灯片还没有加载完成，请稍后再打印')
    return renderSlideElementsToPageImages(slides, { paper, orientation })
  }, [orientation, paper, sheetOptions, source])

  const prepareFinalPages = React.useCallback(async (): Promise<{
    pages: PrintPageImage[]
    result: PrintPagesResult
  }> => {
    const result = await preparePages()
    if (result.pages.length === 0) throw new Error('没有可打印的页面')
    let pages = result.pages
    if (source?.kind !== 'spreadsheet' && pageNumberMode !== 'none') {
      pages = await stampPageNumbers(pages, pageNumberMode)
    }
    if (pageRangeMode === 'custom') {
      pages = selectPrintPages(pages, parsePrintPageRange(pageRangeText, result.pages.length))
    }
    if (pages.length === 0) throw new Error('没有可打印的页面')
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
      toast.error('请选择一台已连接的本机打印机')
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
      toast.success(`已发送到 ${currentPrinter.name}，共 ${pages.length} 页`)
      onClose()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '提交打印任务失败')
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
      if (!started) throw new Error('当前环境无法打开系统打印窗口，请下载文件后打印')
      onClose()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '生成打印页面失败')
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
              <span className="font-medium">打印机</span>
              <Button
                variant="ghost"
                size="xs"
                type="button"
                disabled={printersLoading || busyAny}
                onClick={() => void loadPrinters()}
                className="gap-1"
              >
                <RefreshCw className={cn('h-3.5 w-3.5', printersLoading && 'animate-spin')} />
                刷新
              </Button>
            </div>
            {printersLoading && printers.length === 0 ? (
              <p className="flex items-center gap-1.5 text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                正在读取本机打印机…
              </p>
            ) : printersSupported && printers.length > 0 ? (
              <>
                <label className="flex flex-col gap-1">
                  <span className="sr-only">选择打印机</span>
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
                        {printer.isDefault ? '（默认）' : ''}
                        {printer.isVirtual ? '（虚拟打印机）' : ''}
                        {!printer.isValid || printer.workOffline ? '（不可用）' : ''}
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
                        {printerStateText(currentPrinter)}
                      </span>
                      {localReady && currentPrinter.statusLabel ? (
                        <span>· {currentPrinter.statusLabel}</span>
                      ) : null}
                    </span>
                    {currentPrinter.isDefault ? (
                      <span className="rounded bg-primary/10 px-1.5 py-0.5 text-primary">
                        默认打印机
                      </span>
                    ) : null}
                    {currentPrinter.isVirtual ? (
                      <span className="rounded bg-muted px-1.5 py-0.5">虚拟打印机</span>
                    ) : null}
                  </div>
                ) : null}
              </>
            ) : (
              <div className="space-y-1 text-muted-foreground">
                <p>
                  {printerError
                    ? '未连接到本机打印服务，仍可使用系统打印窗口选择打印机。'
                    : printersSupported
                      ? '没有发现本机打印机，可使用系统打印窗口选择打印机。'
                      : '当前系统不支持本机直连打印，可使用系统打印窗口选择打印机。'}
                </p>
                {printerError ? <p className="text-size-badge">{printerError}</p> : null}
              </div>
            )}
          </section>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1">
              <span className="text-muted-foreground">纸张</span>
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
              <span className="text-muted-foreground">方向</span>
              <NativeSelect
                className={SELECT_CLASS}
                value={orientation}
                disabled={busyAny}
                onChange={(event) => {
                  orientationTouchedRef.current = true
                  setOrientation(event.target.value as PrintOrientation)
                }}
              >
                <option value="portrait">纵向</option>
                <option value="landscape">横向</option>
              </NativeSelect>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-muted-foreground">份数（本机直连）</span>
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
              <span className="text-muted-foreground">双面打印</span>
              <NativeSelect
                className={SELECT_CLASS}
                value={duplexSupported ? duplex : 'simplex'}
                disabled={busyAny || !duplexSupported}
                title={duplexSupported ? '选择单面或双面打印' : '当前打印机不支持自动双面打印'}
                onChange={(event) => setDuplex(event.target.value as PrintDuplex)}
                data-testid="office-print-duplex"
              >
                <option value="simplex">单面</option>
                <option value="vertical">双面·长边翻转</option>
                <option value="horizontal">双面·短边翻转</option>
              </NativeSelect>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1">
              <span className="text-muted-foreground">页码范围</span>
              <NativeSelect
                className={SELECT_CLASS}
                value={pageRangeMode}
                disabled={busyAny}
                onChange={(event) => setPageRangeMode(event.target.value as 'all' | 'custom')}
                data-testid="office-print-page-range-mode"
              >
                <option value="all">全部页面</option>
                <option value="custom">指定页码</option>
              </NativeSelect>
            </label>
            {source?.kind !== 'spreadsheet' ? (
              <label className="flex flex-col gap-1">
                <span className="text-muted-foreground">页码</span>
                <NativeSelect
                  className={SELECT_CLASS}
                  value={pageNumberMode}
                  disabled={busyAny}
                  onChange={(event) => setPageNumberMode(event.target.value as PrintPageNumberMode)}
                  data-testid="office-print-page-number"
                >
                  <option value="none">不显示</option>
                  <option value="page">第 X 页</option>
                  <option value="page-total">第 X 页 / 共 N 页</option>
                  <option value="slash-total">X / N</option>
                </NativeSelect>
              </label>
            ) : null}
            {pageRangeMode === 'custom' ? (
              <label className="flex flex-col gap-1">
                <span className="text-muted-foreground">要打印的页码</span>
                <input
                  className={SELECT_CLASS}
                  value={pageRangeText}
                  disabled={busyAny}
                  onChange={(event) => setPageRangeText(event.target.value)}
                  placeholder="例如 1-3,5"
                  data-testid="office-print-page-range"
                />
              </label>
            ) : null}
          </div>
          <p className="text-size-badge text-muted-foreground">
            {pageRangeMode === 'custom'
              ? '页码范围支持 1-3,5 这样的写法；页码会按原始页面顺序计算。'
              : source?.kind === 'spreadsheet'
                ? '表格可在下方页脚里用占位符显示工作表与页码。'
                : '可选择在每页底部居中显示页码，本机打印与系统打印窗口都会生效。'}
          </p>

          {source?.kind === 'spreadsheet' ? (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <label className="flex flex-col gap-1">
                  <span className="text-muted-foreground">页边距</span>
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
                    <option value="narrow">窄</option>
                    <option value="normal">常规</option>
                    <option value="wide">宽</option>
                  </NativeSelect>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-muted-foreground">打印范围</span>
                  <NativeSelect
                    className={SELECT_CLASS}
                    value={sheetOptions.scope}
                    disabled={busyAny}
                    onChange={(event) =>
                      updateSheet('scope', event.target.value as SpreadsheetPrintOptions['scope'])
                    }
                  >
                    <option value="active">当前工作表</option>
                    <option value="all">全部工作表（{source.input.sheets.length} 张）</option>
                  </NativeSelect>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-muted-foreground">重复标题行</span>
                  <NativeSelect
                    className={SELECT_CLASS}
                    value={String(sheetOptions.repeatHeaderRows ?? 0)}
                    disabled={busyAny}
                    onChange={(event) =>
                      updateSheet('repeatHeaderRows', Number(event.target.value) || 0)
                    }
                    data-testid="office-print-repeat-header"
                  >
                    <option value="0">不重复</option>
                    <option value="1">每页重复第 1 行</option>
                    <option value="2">每页重复前 2 行</option>
                    <option value="3">每页重复前 3 行</option>
                  </NativeSelect>
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={sheetOptions.fitToWidth}
                    disabled={busyAny}
                    onChange={(event) => updateSheet('fitToWidth', event.target.checked)}
                  />
                  适应页宽
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={sheetOptions.gridlines}
                    disabled={busyAny}
                    onChange={(event) => updateSheet('gridlines', event.target.checked)}
                  />
                  打印网格线
                </label>
              </div>
              <div className="grid gap-2">
                <label className="flex flex-col gap-1">
                  <span className="text-muted-foreground">页眉</span>
                  <input
                    className={SELECT_CLASS}
                    value={sheetOptions.header}
                    disabled={busyAny}
                    onChange={(event) => updateSheet('header', event.target.value)}
                    placeholder="例如：{title}"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-muted-foreground">页脚</span>
                  <input
                    className={SELECT_CLASS}
                    value={sheetOptions.footer}
                    disabled={busyAny}
                    onChange={(event) => updateSheet('footer', event.target.value)}
                    placeholder="例如：{sheet} · 第 {page} 页"
                  />
                </label>
                <p className="text-size-badge text-muted-foreground">
                  可用占位符：{'{title}'} 文件标题、{'{sheet}'} 工作表名、{'{page}'} 第几张表、
                  {'{date}'}
                  日期；留空则不显示。
                </p>
              </div>
            </>
          ) : (
            <p className="text-size-badge text-muted-foreground">
              {source?.kind === 'pdf' || source?.kind === 'converted'
                ? '已按 PDF 原页面生成打印页，方向会自动跟随首页；也可手动调整。'
                : source?.kind === 'pptx'
                  ? '每张幻灯片打印为一页，建议使用横向纸张。'
                  : '按当前预览排版生成打印页，可选择本机打印机或系统打印窗口。'}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
            <Button variant="ghost" size="sm" disabled={busyAny} onClick={onClose}>
              取消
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
              系统打印窗口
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
                {busy === 'local' ? '正在准备打印…' : '本机打印'}
              </Button>
            ) : null}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
