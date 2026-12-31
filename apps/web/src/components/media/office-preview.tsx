// @font-doc — 文档/导出保真字体,非界面字号;禁止在此加 UI 文本。
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ExternalLink } from '@/components/icons/lucide-safe'
import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { createPortal } from 'react-dom'
import { useTranslations } from 'next-intl'
import { Sparkles, Circle } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  reviewDocumentBlocks,
  saveAiFindings,
  type AiReviewBlock,
  type AiReviewFinding,
  type PreviewAnnotationPin,
} from '@/lib/document-annotations'
import { toast } from '@/components/common'
import { AnnotationAnchorCapture } from '@/components/chat/annotation-anchor'
import {
  PreviewSourceText,
  PreviewViewSwitch,
  PREVIEW_SOURCE_MAX_CHARS,
  truncationDisclosed,
  type PreviewSourceAvailability,
  type PreviewViewMode,
} from './preview-view-switch'
import { PptxPreview } from './pptx-visual'
import type { WorkBook } from 'xlsx'
import { Loading, TapTarget, Button, buttonVariants } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { HoverPreviewCard } from '@/components/ai/progress-sections/hover-preview-card'
import {
  OFFICE_LAZY_THRESHOLD,
  OFFICE_HARD_MAX,
  XLSX_PREVIEW_MAX_ROWS,
  SUPPORTED_EXTS,
  type OfficePreviewStatus,
  officeSourceAvailability,
  extractOfficeSourceText,
  xlsxColumnRef,
  buildDocxReviewBlocks,
  type XlsxReviewSheet,
  buildXlsxWorkbookReviewBlocks,
  officeReviewLabel,
  xlsxCellCss,
  xlsxColumnWidths,
  xlsxMergeMaps,
  loadXlsx,
} from './office-preview-helpers'

// ---------------------------------------------------------------- docx ----

/** DOCX 动态批注钉与 XLSX 批注钉共用的视觉标记(交互基座分别由 buttonVariants / Button 提供)。 */
const ANNOTATION_PIN_VISUAL_CLASS =
  'inline-flex h-4 w-4 items-center justify-center rounded-md bg-violet-100 text-[length:calc(var(--text-badge)_-_1px)] leading-none text-violet-700'

interface DocxBodyProps {
  readonly data: ArrayBuffer
  readonly annotationPins?: readonly PreviewAnnotationPin[]
  readonly focusedAnnotationId?: string | null
  readonly onAnnotationSelect?: (id: string) => void
  /** 渲染完成后的段落文本;AI 全文预审与 paragraph pin 共用这一份坐标。 */
  readonly onParagraphsChange?: (paragraphs: readonly string[]) => void
  /** 用户在「适应宽度」基础上的整体缩放倍数(1 = 适应宽度，纸张按比例同步放大/缩小)。 */
  readonly zoom?: number
}

function isDocxPage(element: Element): element is HTMLElement {
  return (
    element instanceof HTMLElement &&
    element.localName === 'section' &&
    element.classList.contains('docx')
  )
}

function docxPagesOf(container: HTMLElement): HTMLElement[] {
  const pages: HTMLElement[] = []
  for (const child of Array.from(container.children)) {
    if (!(child instanceof HTMLElement)) continue
    if (child.hasAttribute('data-docx-fit-host')) {
      for (const nested of Array.from(child.children)) {
        if (isDocxPage(nested)) pages.push(nested)
      }
    } else if (isDocxPage(child)) {
      pages.push(child)
    }
  }
  return pages
}

/** 让 Word 预览各页按容器宽度等比适配，多页文档逐页占位；zoom 为用户整体缩放倍数，叠加在适应宽度比例之上，纸张宽高与占位同步同比例缩放。 */
export function fitDocxPreviewToWidth(container: HTMLDivElement, zoom = 1): void {
  const pages = docxPagesOf(container)
  if (pages.length === 0) return
  for (const page of pages) {
    let host = page.parentElement
    if (!host || !host.hasAttribute('data-docx-fit-host')) {
      host = container.ownerDocument.createElement('div')
      host.setAttribute('data-docx-fit-host', '')
      page.before(host)
      host.appendChild(page)
    }
    page.style.removeProperty('zoom')
    page.style.transform = 'none'
    page.style.transformOrigin = 'top left'
  }
  const availableWidth = container.clientWidth - 24
  const maxWidth = Math.max(...pages.map((page) => page.scrollWidth))
  const fitScale =
    availableWidth > 0 && maxWidth > availableWidth + 1
      ? Math.max(0.25, availableWidth / maxWidth)
      : 1
  const safeZoom = Number.isFinite(zoom) && zoom > 0 ? zoom : 1
  const scale = fitScale * safeZoom
  const availableBox = Math.max(0, availableWidth)
  for (const page of pages) {
    const host = page.parentElement
    if (!host) continue
    const naturalWidth = page.scrollWidth || maxWidth
    const naturalHeight = page.scrollHeight
    const renderedWidth = Math.max(1, Math.floor(naturalWidth * scale))
    const renderedHeight = Math.max(1, Math.ceil(naturalHeight * scale))
    // 缩放后占位与纸张同比例；比容器窄时居中，比容器宽时左对齐并把溢出的右半部分交给外层横向滚动。
    const sideMargin = Math.max(0, (availableBox - renderedWidth) / 2)
    page.style.marginLeft = '0'
    page.style.marginRight = '0'
    page.style.transform = Math.abs(scale - 1) < 0.001 ? 'none' : `scale(${scale})`
    host.style.width = `${renderedWidth}px`
    host.style.height = `${renderedHeight}px`
    host.style.marginLeft = sideMargin > 0 ? `${sideMargin}px` : '0px'
    host.style.marginRight = sideMargin > 0 ? `${sideMargin}px` : '0px'
    host.style.overflow = ''
  }
}

function DocxBody({
  data,
  annotationPins = [],
  focusedAnnotationId = null,
  onAnnotationSelect,
  onParagraphsChange,
  zoom = 1,
}: DocxBodyProps) {
  const t = useTranslations('chat')
  const tRef = React.useRef(t)
  tRef.current = t
  const ref = React.useRef<HTMLDivElement | null>(null)
  const zoomRef = React.useRef(zoom)
  zoomRef.current = zoom
  const [failed, setFailed] = React.useState(false)
  const [rendered, setRendered] = React.useState(0)
  // D91(2026-09-24 立):渲染 DOM 文本选区 → 段落序号锚,经 AnnotationAnchorCapture
  // 走 D22 事件族派发(docx-preview 无页码概念,按任务规格锚段落序号/文本摘要)。
  const [selection, setSelection] = React.useState<{
    readonly paragraph: number
    readonly excerpt: string
  } | null>(null)
  // DOCX 批注钉由文档 DOM 动态创建,不能直接包 Radix Trigger;悬停/聚焦时复用全站
  // HoverPreviewCard(同 TOOLTIP_SURFACE_CLASS / TOOLTIP_MOTION_CLASS)定位到钉旁。
  const [pinTip, setPinTip] = React.useState<{
    readonly id: string
    readonly text: string
    readonly x: number
    readonly y: number
  } | null>(null)

  React.useEffect(() => {
    if (!pinTip) return
    const hide = (): void => setPinTip(null)
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') hide()
    }
    window.addEventListener('scroll', hide, true)
    window.addEventListener('resize', hide)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('scroll', hide, true)
      window.removeEventListener('resize', hide)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [pinTip])

  React.useEffect(() => {
    let cancelled = false
    let observer: ResizeObserver | null = null
    const container = ref.current
    if (!container) return
    import('docx-preview')
      .then(({ renderAsync }) =>
        renderAsync(data, container, undefined, { inWrapper: false }).then(() => {
          if (cancelled) return
          fitDocxPreviewToWidth(container, zoomRef.current)
          if (typeof ResizeObserver !== 'undefined') {
            observer?.disconnect()
            observer = new ResizeObserver(() => {
              // 打印截图期间(print-pages 设置 data-docx-printing)禁止重新套用缩放，
              // 让打印页按 A4 原始尺寸生成，不受用户当前预览缩放影响。
              if (container.hasAttribute('data-docx-printing')) return
              fitDocxPreviewToWidth(container, zoomRef.current)
            })
            observer.observe(container)
          }
          setRendered((value) => value + 1)
          const paragraphs = Array.from(container.querySelectorAll('p')).map(
            (p) => p.textContent?.trim() ?? '',
          )
          onParagraphsChange?.(paragraphs)
        }),
      )
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
      observer?.disconnect()
    }
  }, [data, onParagraphsChange])

  // 用户拖动缩放条/按钮时只重新计算页面整体比例与占位，不重新渲染文档内容。
  React.useEffect(() => {
    const container = ref.current
    if (!container || rendered === 0) return
    fitDocxPreviewToWidth(container, zoom)
  }, [zoom, rendered])

  // D91 选区采集:mouseup 时取 window 选区,锚定所在段落(1 起)与文本摘要。
  // 监听器挂在容器上(addEventListener)而不是 JSX 的 onMouseUp:这一处不是"可点交互",
  // 而是选区读取,写在 JSX 上会被 jsx-a11y 判成非交互元素带鼠标事件(要么静态元素要么
  // 非交互元素,两条规则互相把这条路堵死),而给它加 role 是替 D91 的功能改语义。
  React.useEffect(() => {
    const container = ref.current
    if (!container) return
    const handleDocxMouseUp = (): void => {
      const sel = document.getSelection()
      const text = sel?.toString().trim() ?? ''
      if (!sel || sel.isCollapsed || !text) {
        setSelection(null)
        return
      }
      const node = sel.anchorNode
      if (!node || !container.contains(node)) {
        setSelection(null)
        return
      }
      const el = node.nodeType === Node.TEXT_NODE ? node.parentElement : (node as Element)
      const p = el?.closest('p') ?? null
      const paragraphs = container.querySelectorAll('p')
      const index = p ? Array.prototype.indexOf.call(paragraphs, p) : -1
      if (index < 0) {
        setSelection(null)
        return
      }
      setSelection({ paragraph: index + 1, excerpt: text.slice(0, 200) })
    }
    container.addEventListener('mouseup', handleDocxMouseUp)
    return () => {
      container.removeEventListener('mouseup', handleDocxMouseUp)
    }
  }, [])

  // 段落 pin:docx-preview 输出第三方 DOM,React 不能直接插入子节点;
  // 用受控 DOM marker + cleanup 把批注落到具体段落,点击仍走 onAnnotationSelect。
  React.useEffect(() => {
    const container = ref.current
    if (!container || rendered === 0) return
    setPinTip((current) => (current === null ? current : null))
    const cleanups: Array<() => void> = []
    const markers: { marker: HTMLElement; paragraph: HTMLElement; position: string }[] = []
    const paragraphPinCounts = new Map<HTMLElement, number>()
    const paragraphs = Array.from(container.querySelectorAll('p'))
    for (const pin of annotationPins) {
      if (pin.kind !== 'docx' || !pin.paragraph) continue
      const paragraph = paragraphs[pin.paragraph - 1]
      if (!paragraph) continue
      const pinSlot = paragraphPinCounts.get(paragraph) ?? 0
      paragraphPinCounts.set(paragraph, pinSlot + 1)
      const position = paragraph.style.position
      if (getComputedStyle(paragraph).position === 'static') paragraph.style.position = 'relative'
      const marker = document.createElement('button')
      marker.type = 'button'
      marker.dataset.testid = 'docx-annotation-pin'
      marker.dataset.annotationId = pin.id
      marker.setAttribute('aria-label', tRef.current('viewAnnotation', { label: pin.label }))
      // 该动态批注钉已有自己的 HoverPreviewCard(同 TOOLTIP_SURFACE/MOTION 源),告知全局自动提示层不要重复弹文字气泡
      marker.setAttribute('data-unified-tooltip', 'true')
      marker.textContent = '●'
      // 动态 DOM 按钮同样走共享 Button 基座(buttonVariants),视觉标记与 XLSX 批注钉共用同一常量;
      // 这里仅保留第三方 docx-preview DOM 内定位所需的几何内联样式。
      marker.className = cn(
        buttonVariants({ variant: 'bare', size: 'auto' }),
        ANNOTATION_PIN_VISUAL_CLASS,
        pin.id === focusedAnnotationId && 'ring-2 ring-line-selected',
      )
      marker.style.position = 'absolute'
      marker.style.right = '2px'
      marker.style.top = `${2 + pinSlot * 18}px`
      marker.style.zIndex = '2'
      marker.addEventListener('click', (event) => {
        event.stopPropagation()
        onAnnotationSelect?.(pin.id)
      })
      const showPinTip = (): void => {
        const rect = marker.getBoundingClientRect()
        const tipWidth = 240
        // 批注钉属于工作区内容:悬停卡 portal 在 body(视口坐标),但边界必须收敛到工作区卡片,
        // 否则靠近卡片左/右/底缘的钉会把提示卡推到 AI 面板或卡片外。
        const cardRect = marker.closest('[data-workspace-card]')?.getBoundingClientRect()
        const leftBound = cardRect ? cardRect.left + 8 : 8
        const rightBound = cardRect ? cardRect.right - 8 : window.innerWidth - 8
        const x = Math.max(
          leftBound,
          Math.min(rect.left + rect.width / 2 - tipWidth / 2, rightBound - tipWidth),
        )
        const canShowAbove = cardRect ? rect.top - 52 >= cardRect.top + 8 : rect.top >= 64
        const rawY = canShowAbove ? rect.top - 52 : rect.bottom + 8
        const maxY = cardRect
          ? Math.max(cardRect.top + 8, cardRect.bottom - 56)
          : window.innerHeight - 56
        const y = Math.min(rawY, maxY)
        setPinTip({ id: pin.id, text: `${pin.label} · ${pin.body}`, x, y })
      }
      const hidePinTip = (): void => {
        setPinTip((current) => (current?.id === pin.id ? null : current))
      }
      marker.addEventListener('mouseenter', showPinTip)
      marker.addEventListener('mouseleave', hidePinTip)
      marker.addEventListener('focus', showPinTip)
      marker.addEventListener('blur', hidePinTip)
      cleanups.push(() => {
        marker.removeEventListener('mouseenter', showPinTip)
        marker.removeEventListener('mouseleave', hidePinTip)
        marker.removeEventListener('focus', showPinTip)
        marker.removeEventListener('blur', hidePinTip)
      })
      paragraph.appendChild(marker)
      if (pin.id === focusedAnnotationId) {
        paragraph.scrollIntoView({ block: 'center', behavior: 'smooth' })
      }
      markers.push({ marker, paragraph, position })
    }
    return () => {
      for (const cleanup of cleanups) cleanup()
      for (const item of markers) {
        item.marker.remove()
        item.paragraph.style.position = item.position
      }
      setPinTip(null)
    }
  }, [annotationPins, focusedAnnotationId, onAnnotationSelect, rendered])

  if (failed) {
    return <p className="p-3 text-label text-muted-foreground">{t('officeFailed')}</p>
  }

  return (
    <>
      {selection && (
        <AnnotationAnchorCapture
          anchor={{ kind: 'docx' }}
          docxParagraph={selection.paragraph}
          initialNote={selection.excerpt}
          source="docx-selection"
          onDispose={() => setSelection(null)}
          data-testid="docx-anchor-capture"
        />
      )}
      <div
        ref={ref}
        data-testid="docx-body"
        className="max-h-[420px] overflow-auto bg-white p-3 text-body"
      />
      {pinTip && typeof document !== 'undefined'
        ? createPortal(
            <HoverPreviewCard
              visible
              position={{ x: pinTip.x, y: pinTip.y }}
              content={pinTip.text}
              className="w-auto max-w-[280px] break-words"
              data-testid="docx-annotation-tip"
            />,
            document.body,
          )
        : null}
    </>
  )
}

// ---------------------------------------------------------------- xlsx ----

interface XlsxGridState {
  readonly book: WorkBook | null
  readonly active: string
  readonly sheets: readonly XlsxReviewSheet[]
  readonly rows: readonly string[][]
  readonly total: number
  readonly selected: { readonly row: number; readonly col: number } | null
}

const INITIAL_XLSX_STATE: XlsxGridState = {
  book: null,
  active: '',
  sheets: [],
  rows: [],
  total: 0,
  selected: null,
}

interface XlsxGridProps {
  readonly data: ArrayBuffer
  readonly maxRows: number
  readonly annotationPins?: readonly PreviewAnnotationPin[]
  readonly focusedAnnotationId?: string | null
  readonly onAnnotationSelect?: (id: string) => void
  /** 当前 sheet 与已渲染行;AI 全文预审按 sheet+range 回指位置。 */
  readonly onRowsChange?: (value: {
    readonly activeSheet: string
    readonly sheets: readonly XlsxReviewSheet[]
  }) => void
}

/** XLSX range(如 A2:C9)→ 起点单元格;解析失败返回 null,绝不猜位置。 */
export function xlsxRangeStart(
  range: string | undefined,
): { readonly row: number; readonly col: number } | null {
  const match = /^([A-Za-z]+)([1-9]\d*)/.exec(range?.trim() ?? '')
  if (!match) return null
  let col = 0
  for (const char of (match[1] ?? '').toUpperCase()) col = col * 26 + (char.charCodeAt(0) - 64)
  return { row: Number(match[2]), col: col - 1 }
}

function XlsxGrid({
  data,
  maxRows,
  annotationPins = [],
  focusedAnnotationId = null,
  onAnnotationSelect,
  onRowsChange,
}: XlsxGridProps) {
  const t = useTranslations('chat')
  const [state, setState] = React.useState<XlsxGridState>(INITIAL_XLSX_STATE)
  const [failed, setFailed] = React.useState(false)
  const gridRef = React.useRef<HTMLDivElement>(null)
  // D91(2026-09-24 立):单元格选区 → {sheet, range} 批注锚(AnnotationAnchorCapture
  // 走 D22 事件族派发;左上角 officeSelectedCell 只读展示保持不变)
  const [anchorCell, setAnchorCell] = React.useState<{
    readonly sheet: string
    readonly range: string
  } | null>(null)

  React.useEffect(() => {
    let cancelled = false
    setFailed(false)
    setState(INITIAL_XLSX_STATE)
    loadXlsx()
      .then((mod) => {
        const book = mod.read(data, { type: 'array', cellStyles: true })
        const active = book.SheetNames[0] ?? ''
        if (cancelled) return
        setState((prev) => ({ ...prev, book, active }))
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [data])

  // 切 tab 时重算当前 sheet 的行(从已解析的 book 取,不重新拉文件)
  // 解构提到 effect 外:本 effect 自己会 setState 产出新 `state` 对象,
  // 依赖数组若直接写 `state` 即自触发死循环(setState→新对象→effect 重跑→再 setState)。
  // book 是解析结果引用、active 是字符串,二者仅在真正换文档/换 tab 时变化,
  // 与原先的 `state.book`/`state.active` 成员依赖逐次等值,重跑时机不变。
  const { book, active } = state
  React.useEffect(() => {
    if (!book || !active) return
    let cancelled = false
    loadXlsx().then((mod) => {
      const sheets: XlsxReviewSheet[] = []
      for (const name of book.SheetNames) {
        const ws = book.Sheets[name]
        if (!ws) continue
        const all = mod.utils.sheet_to_json<string[]>(ws, {
          header: 1,
          blankrows: false,
          defval: '',
          raw: false,
          dateNF: 'yyyy-mm-dd',
        }) as unknown as string[][]
        sheets.push({ sheet: name, rows: all.slice(0, maxRows), total: all.length })
      }
      if (cancelled) return
      const activeSheet = sheets.find((item) => item.sheet === active) ?? sheets[0]
      setState((prev) => ({
        ...prev,
        sheets,
        rows: activeSheet?.rows ?? [],
        total: activeSheet?.total ?? 0,
        selected: null,
      }))
    })
    return () => {
      cancelled = true
    }
  }, [book, active, maxRows])

  React.useEffect(() => {
    if (!state.book || !state.active || state.sheets.length === 0) return
    onRowsChange?.({ activeSheet: state.active, sheets: state.sheets })
  }, [state.book, state.active, state.sheets, onRowsChange])

  // 右侧线程面板选中 pin ⇒ 把对应单元格滚进视野;表格横向滚动时也成立。
  React.useEffect(() => {
    if (!focusedAnnotationId) return
    const container = gridRef.current
    if (!container) return
    const target = Array.from(container.querySelectorAll<HTMLElement>('[data-annotation-id]')).find(
      (element) => element.dataset.annotationId === focusedAnnotationId,
    )
    target?.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' })
  }, [focusedAnnotationId, annotationPins, state.active])

  if (failed) {
    return <p className="p-3 text-label text-muted-foreground">{t('officeFailed')}</p>
  }
  if (!state.book) {
    return (
      <p className="flex items-center gap-1.5 p-3 text-label text-muted-foreground">
        <Loading iconOnly size="md" className="h-3 w-3" />
        {t('officeLoading')}
      </p>
    )
  }

  const header = state.rows[0] ?? []
  const bodyRows = state.rows.slice(1)
  const sheet = state.book.Sheets[state.active]
  const mergeMaps = xlsxMergeMaps(sheet?.['!merges'])
  const columnWidths = xlsxColumnWidths(sheet)
  const selectedRef = state.selected
    ? `${xlsxColumnRef(state.selected.col)}${state.selected.row + 1}`
    : null
  const selectedCell = selectedRef ? sheet?.[selectedRef] : undefined
  const formulaText = selectedCell?.f ? `=${selectedCell.f}` : null
  const valueText =
    selectedCell?.w ??
    (selectedCell?.v === undefined || selectedCell?.v === null ? '' : String(selectedCell.v))

  const pinsAt = (row: number, col: number): readonly PreviewAnnotationPin[] =>
    annotationPins.filter((pin) => {
      if (pin.kind !== 'xlsx' || pin.sheet !== state.active) return false
      const start = xlsxRangeStart(pin.range)
      return start?.row === row && start.col === col
    })
  const pinButton = (pin: PreviewAnnotationPin): React.ReactNode => (
    <Tooltip key={pin.id} content={`${pin.label} · ${pin.body}`}>
      <Button
        size="auto"
        variant="bare"
        type="button"
        data-testid="xlsx-annotation-pin"
        data-annotation-id={pin.id}
        aria-label={t('viewAnnotation', { label: pin.label })}
        onClick={(event) => {
          event.stopPropagation()
          onAnnotationSelect?.(pin.id)
        }}
        className={cn(
          'ml-1',
          ANNOTATION_PIN_VISUAL_CLASS,
          pin.id === focusedAnnotationId && 'ring-2 ring-line-selected',
        )}
      >
        {/* 2026-11-28:字符 ● → lucide 矢量圆点(fill 继承字色) */}
        <Circle className="h-1.5 w-1.5 fill-current" aria-hidden />
      </Button>
    </Tooltip>
  )

  return (
    <div ref={gridRef} className="max-h-[420px] overflow-auto" data-testid="xlsx-grid">
      <div className="flex flex-wrap items-center gap-1 bg-muted/30 px-2 py-1">
        {state.book.SheetNames.map((name) => (
          <TapTarget
            key={name}
            type="button"
            data-testid="xlsx-sheet-tab"
            data-active={name === state.active}
            onClick={() => {
              setAnchorCell(null)
              setState((prev) => ({ ...prev, active: name }))
            }}
            className={cn(
              'rounded-md px-1.5 py-0.5 text-size-badge transition-colors',
              name === state.active
                ? 'bg-primary/10 font-medium text-foreground'
                : 'text-muted-foreground hover:bg-muted',
            )}
          >
            {name}
          </TapTarget>
        ))}
        <span className="ml-auto flex items-center gap-2 text-size-badge text-muted-foreground">
          {selectedRef && (
            <span data-testid="xlsx-selection">
              {t('officeSelectedCell', { cell: selectedRef })}
            </span>
          )}
          {/* G-647:行截断披露只认 shown<total(与源码档共用 truncationDisclosed 这一份判据),
              不认布尔标志 —— shown === total 时,行数一个不少就不许喊"仅展示"。 */}
          {truncationDisclosed(state.rows.length, state.total) && (
            <span data-testid="xlsx-truncated">
              {t('officeRowsTruncated', { rows: state.rows.length })}
            </span>
          )}
        </span>
      </div>
      {selectedRef ? (
        <div
          className="flex items-center gap-2 bg-background px-2 py-1 text-size-badge"
          data-testid="xlsx-formula"
        >
          <span className="w-14 shrink-0 rounded bg-muted px-1 py-0.5 text-center tabular-nums">
            {selectedRef}
          </span>
          <span className="min-w-0 truncate" data-testid="xlsx-formula-value">
            {formulaText ?? valueText}
          </span>
        </div>
      ) : null}
      <table className="w-full border-collapse text-label" data-testid="xlsx-table">
        <thead>
          <tr>
            {header.map((h, i) => {
              if (mergeMaps.covered.has(`1:${i}`)) return null
              const span = mergeMaps.starts.get(`1:${i}`)
              const cell = sheet?.[`${xlsxColumnRef(i)}1`]
              const cellPins = pinsAt(1, i)
              return (
                <th
                  key={`h-${i}`}
                  colSpan={span?.colSpan}
                  rowSpan={span?.rowSpan}
                  style={{ ...xlsxCellCss(cell), width: columnWidths[i] }}
                  className={cn(
                    'border border-line-container bg-muted/50 px-2 py-1 text-left font-medium',
                    cellPins.some((pin) => pin.id === focusedAnnotationId) &&
                      'ring-2 ring-inset ring-line-selected',
                  )}
                >
                  {h}
                  {cellPins.map(pinButton)}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {bodyRows.map((r, ri) => (
            <tr key={`r-${ri}`}>
              {r.map((c, ci) => {
                const rowNo = ri + 2
                if (mergeMaps.covered.has(`${rowNo}:${ci}`)) return null
                const span = mergeMaps.starts.get(`${rowNo}:${ci}`)
                const cell = sheet?.[`${xlsxColumnRef(ci)}${rowNo}`]
                const cellPins = pinsAt(rowNo, ci)
                return (
                  <td
                    key={`c-${ci}`}
                    data-testid="xlsx-cell"
                    colSpan={span?.colSpan}
                    rowSpan={span?.rowSpan}
                    style={{ ...xlsxCellCss(cell), width: columnWidths[ci] }}
                    onClick={() => {
                      setAnchorCell({
                        sheet: state.active,
                        range: `${xlsxColumnRef(ci)}${ri + 1}`,
                      })
                      setState((prev) => ({ ...prev, selected: { row: ri + 1, col: ci } }))
                    }}
                    className={cn(
                      'cursor-pointer border border-line-container px-2 py-1 hover:bg-muted/50',
                      cellPins.some((pin) => pin.id === focusedAnnotationId) &&
                        'bg-violet-50 ring-2 ring-inset ring-line-selected dark:bg-violet-950/20',
                    )}
                  >
                    {c}
                    {cellPins.map(pinButton)}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {anchorCell && (
        <AnnotationAnchorCapture
          anchor={{ kind: 'xlsx', sheet: anchorCell.sheet, range: anchorCell.range }}
          source="xlsx-selection"
          onDispose={() => setAnchorCell(null)}
          data-testid="xlsx-anchor-capture"
        />
      )}
    </div>
  )
}

// ------------------------------------------------------------- dispatcher ----

interface OfficePreviewProps {
  readonly src: string
  /** 扩展名(小写、不带点),由分发层从 URL 推出。 */
  readonly ext: string
  readonly className?: string
  readonly lazyThreshold?: number
  readonly hardMax?: number
  readonly maxRows?: number
  /** 源码视图字符上限(默认 PREVIEW_SOURCE_MAX_CHARS);超出即截断并如实说明。 */
  readonly sourceMaxChars?: number
  /** 文档中心下发的批注 pin(PDF/PPTX/DOCX 段落/XLSX 单元格均可定位)。 */
  readonly annotationPins?: readonly PreviewAnnotationPin[]
  readonly focusedAnnotationId?: string | null
  readonly onAnnotationSelect?: (id: string) => void
  readonly documentId?: string
  readonly documentName?: string
  readonly onAnnotationsMutated?: () => void
  /**
   * 'bar' = 自带顶部工具条(默认，产物预览等场景保留)；
   * 'none' = 不渲染工具条行(统一文件查看器由标题栏统一承载操作，2026-12-31 李总：下面不允许再占一行)。
   */
  readonly chrome?: 'bar' | 'none'
  /** 受控视图(查看器场景由标题栏的「源码/预览」开关驱动)；缺省组件内部状态。 */
  readonly view?: PreviewViewMode
  readonly onViewChange?: (mode: PreviewViewMode) => void
  /** chrome='none' 时 AI 全文审阅入口的挂载点(文件查看器标题栏动作区)；不传则不渲染该入口。 */
  readonly chromeHost?: HTMLElement | null
  /** DOCX 整体缩放倍数(1 = 适应宽度)；纸张按 A4 等原始比例同步放大/缩小。 */
  readonly docxZoom?: number
}

/** 源码文本的解析进度形态:idle = 还没开始(只有切到源码档才解析)。
 *  G-647:渲染态只携带 shown/total 两个真维度,布尔 truncated 不进渲染面。 */
type OfficeSourceState = Readonly<{
  status: 'idle' | 'extracting' | 'ready' | 'failed'
  text: string
  totalChars: number
}>

const IDLE_OFFICE_SOURCE: OfficeSourceState = { status: 'idle', text: '', totalChars: 0 }

export function OfficePreview({
  src,
  ext,
  className,
  lazyThreshold = OFFICE_LAZY_THRESHOLD,
  hardMax = OFFICE_HARD_MAX,
  maxRows = XLSX_PREVIEW_MAX_ROWS,
  sourceMaxChars = PREVIEW_SOURCE_MAX_CHARS,
  annotationPins,
  focusedAnnotationId = null,
  onAnnotationSelect,
  documentId,
  documentName,
  onAnnotationsMutated,
  chrome = 'bar',
  view: controlledView,
  onViewChange,
  chromeHost,
  docxZoom = 1,
}: OfficePreviewProps) {
  const t = useTranslations('chat')
  const tv = useTranslations('documentViewer')
  const kind = ext.toLowerCase().replace(/^\./, '')
  const isSheetKind = kind === 'xlsx' || kind === 'xls' || kind === 'xlsb'
  const [status, setStatus] = React.useState<OfficePreviewStatus>(() =>
    SUPPORTED_EXTS.has(kind) ? 'probing' : 'unsupported',
  )
  const [data, setData] = React.useState<ArrayBuffer | null>(null)
  const [innerView, setInnerView] = React.useState<PreviewViewMode>('preview')
  const view = controlledView ?? innerView
  /** 受控时转交宿主(需为稳定引用，避免 data 复位 effect 反复触发)，否则用内部状态。 */
  const setView = React.useCallback(
    (mode: PreviewViewMode) => {
      if (onViewChange) onViewChange(mode)
      else setInnerView(mode)
    },
    [onViewChange],
  )
  const [source, setSource] = React.useState<OfficeSourceState>(IDLE_OFFICE_SOURCE)
  const [docxParagraphs, setDocxParagraphs] = React.useState<readonly string[]>([])
  const [xlsxSheets, setXlsxSheets] = React.useState<readonly XlsxReviewSheet[]>([])
  const [aiReviewBusy, setAiReviewBusy] = React.useState(false)

  const load = React.useCallback(async () => {
    setStatus('loading')
    try {
      const res = await fetch(src)
      if (!res.ok) {
        setStatus('expired')
        return
      }
      const len = res.headers.get('content-length')
      if (len && Number(len) > hardMax) {
        setStatus('too-large')
        return
      }
      const buf = await res.arrayBuffer()
      if (buf.byteLength > hardMax) {
        setStatus('too-large')
        return
      }
      setData(buf)
      setStatus('ready')
    } catch {
      setStatus('expired')
    }
  }, [src, hardMax])

  // 探针:HEAD 先行,拿到 content-length 再决定直接加载 / 懒加载 / 过大
  React.useEffect(() => {
    if (status !== 'probing') return
    // 预览器(文档中心 / 项目文件 / IDE)交来的是 blob: 地址,已持有字节:
    // blob URL 上的 HEAD 在部分浏览器不可用(会直接抛 TypeError),探测等于必然 expired。
    // 直接 GET;体积阈值改在 arrayBuffer 之后按实际 byteLength 判(见 load)。
    if (src.startsWith('blob:')) {
      void load()
      return
    }
    let cancelled = false
    void (async () => {
      try {
        const res = await fetch(src, { method: 'HEAD' })
        if (!res.ok) {
          if (!cancelled) setStatus('expired')
          return
        }
        const len = res.headers.get('content-length')
        const size = len ? Number(len) : null
        if (size !== null && size > hardMax) {
          if (!cancelled) setStatus('too-large')
          return
        }
        if (size !== null && size > lazyThreshold) {
          if (!cancelled) setStatus('lazy')
          return
        }
        if (!cancelled) void load()
      } catch {
        if (!cancelled) setStatus('expired')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [status, src, hardMax, lazyThreshold, load])

  // 换产物(含 src 变更导致 data 复位)⇒ 视图与源码文本一起退回「渲染视图 + 未解析」,
  // 否则旧产物的源码会留在屏幕上,读起来像新产物的内容(内容身份错位)
  const extractedFor = React.useRef<ArrayBuffer | null>(null)
  React.useEffect(() => {
    setView('preview')
    setSource(IDLE_OFFICE_SOURCE)
    setDocxParagraphs([])
    setXlsxSheets([])
    extractedFor.current = null
  }, [data, setView])

  // 源码档的文本只在①已切到源码 ②状态 ready ③手里有字节 ④这份字节还没解析过 时派生一次。
  // 依赖刻意不含 source.status,也不带 cleanup 的 cancelled 旗:含它会让本 effect 在置 extracting
  // 后立刻重跑,而上一轮的 cleanup 把 cancelled 置真 ⇒ 在途解析的 then 被吞,视图永久停在「正在解析」。
  // 依赖里没有 fetch/load ⇒ "切视图不触发新取数"是结构保证,不是记得没写 fetch。
  React.useEffect(() => {
    if (view !== 'source' || status !== 'ready' || !data) return
    if (extractedFor.current === data) return
    extractedFor.current = data
    setSource((prev) => (prev.status === 'idle' ? { ...prev, status: 'extracting' } : prev))
    extractOfficeSourceText(data, sourceMaxChars)
      .then((r) => {
        setSource({ status: 'ready', text: r.text, totalChars: r.totalChars })
      })
      .catch(() => {
        // 落 failed(不是退回 idle):退回 idle 会让一次解析失败变成反复重试
        setSource({ status: 'failed', text: '', totalChars: 0 })
      })
  }, [view, status, data, sourceMaxChars])

  const sourceAvailability: PreviewSourceAvailability =
    kind === 'xls' || kind === 'xlsb'
      ? { available: false, reason: 'previewSourceUnavailableUnsupported' }
      : officeSourceAvailability(status)

  const reviewPayload = React.useMemo(() => {
    if (kind === 'docx') return buildDocxReviewBlocks(docxParagraphs)
    if (isSheetKind) {
      return xlsxSheets.length > 0
        ? buildXlsxWorkbookReviewBlocks(xlsxSheets)
        : { blocks: [] as AiReviewBlock[], truncated: false }
    }
    return { blocks: [] as AiReviewBlock[], truncated: false }
  }, [docxParagraphs, isSheetKind, kind, xlsxSheets])

  const runOfficeFullReview = React.useCallback(async () => {
    if (!documentId || aiReviewBusy || reviewPayload.blocks.length === 0) return
    if (kind !== 'docx' && !isSheetKind) return
    const reviewKind = kind === 'docx' ? 'docx' : 'xlsx'
    setAiReviewBusy(true)
    try {
      const findings = await reviewDocumentBlocks({
        title: documentName || tv(reviewKind === 'docx' ? 'wordDocument' : 'excelWorkbook'),
        blocks: reviewPayload.blocks,
      })
      if (findings.length === 0) {
        toast.success(
          `${tv('aiReviewFullNoIssuesPositions', { count: reviewPayload.blocks.length })}${
            reviewPayload.truncated ? tv('officeTruncatedNote') : ''
          }`,
        )
        return
      }
      const groups = new Map<number, AiReviewFinding[]>()
      for (const finding of findings) {
        const blockNumber = finding.block
        if (!blockNumber || blockNumber < 1 || blockNumber > reviewPayload.blocks.length) continue
        const group = groups.get(blockNumber) ?? []
        group.push(finding)
        groups.set(blockNumber, group)
      }
      let created = 0
      for (const [blockNumber, group] of groups) {
        const block = reviewPayload.blocks[blockNumber - 1]
        if (!block) continue
        const saved = await saveAiFindings({
          documentId,
          label: officeReviewLabel(reviewKind, block, tv),
          anchorKind: reviewKind,
          anchor: block.anchor,
          findings: group.slice(0, 5),
        })
        created += saved.created.length
      }
      onAnnotationsMutated?.()
      toast.success(
        created > 0
          ? `${tv('aiReviewFullFoundNewPositions', { count: reviewPayload.blocks.length, found: created })}${
              reviewPayload.truncated ? tv('officeTruncatedNote') : ''
            }`
          : tv('officeReviewFullDedup'),
      )
    } catch (error) {
      toast.error(toFriendlyOr(error, tv('aiReviewFullFailed')))
    } finally {
      setAiReviewBusy(false)
    }
  }, [
    aiReviewBusy,
    documentId,
    documentName,
    isSheetKind,
    kind,
    onAnnotationsMutated,
    reviewPayload,
    tv,
  ])

  /**
   * AI 全文审阅入口：默认挂在自带工具条左侧动作区；查看器场景(chrome='none')时经 portal
   * 挂进文件查看器标题栏动作区，功能不丢、也不再单独占一行。
   */
  const aiFullReviewButton =
    documentId && (kind === 'docx' || isSheetKind) ? (
      <Tooltip
        content={
          reviewPayload.truncated ? tv('officeFullTooltipTruncated') : tv('officeFullTooltip')
        }
      >
        <span className="inline-flex">
          <Button
            size="auto"
            variant="bare"
            type="button"
            data-testid="office-ai-full-review"
            onClick={() => void runOfficeFullReview()}
            disabled={aiReviewBusy || reviewPayload.blocks.length === 0}
            aria-label={tv('aiReviewFullBtn')}
            className="flex gap-1 px-2 py-1 text-[11px] font-medium text-violet-700 hover:bg-violet-50 disabled:opacity-60 dark:text-violet-300 dark:hover:bg-violet-950/40"
          >
            {aiReviewBusy ? (
              <Loading iconOnly size="md" className="h-3.5 w-3.5" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            <span>{tv('aiReviewFullBtn')}</span>
          </Button>
        </span>
      </Tooltip>
    ) : null

  return (
    <div
      className={cn('my-0 overflow-hidden rounded-md', className)}
      data-testid="office-preview"
      data-office-state={status}
      data-preview-view={view}
      data-artifact-preview-kind={kind}
    >
      {chrome === 'bar' ? (
        <div className="flex items-center justify-between gap-2 bg-muted/40 px-2 py-1">
          <span className="truncate text-size-badge font-medium text-muted-foreground">
            {kind.toUpperCase()}
          </span>
          <span className="flex shrink-0 items-center gap-2">
            {aiFullReviewButton}
            <PreviewViewSwitch mode={view} onModeChange={setView} source={sourceAvailability} />
            <a
              href={src}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="office-download"
              className="inline-flex shrink-0 items-center gap-1 text-size-badge text-muted-foreground transition-colors hover:text-foreground"
            >
              <ExternalLink className="h-3 w-3" />
              <span>{t('officeDownload')}</span>
            </a>
          </span>
        </div>
      ) : chromeHost && aiFullReviewButton ? (
        createPortal(aiFullReviewButton, chromeHost)
      ) : null}
      {view === 'source' && status === 'ready' ? (
        <PreviewSourceText
          status={source.status === 'idle' ? 'extracting' : source.status}
          text={source.text}
          totalChars={source.totalChars}
          maxChars={sourceMaxChars}
        />
      ) : (
        <>
          {status === 'unsupported' && (
            <p className="p-3 text-label text-muted-foreground" data-testid="office-unsupported">
              {t('officeUnsupported')}
            </p>
          )}
          {status === 'too-large' && (
            <p className="p-3 text-label text-muted-foreground" data-testid="office-too-large">
              {t('officeTooLarge')}
            </p>
          )}
          {status === 'expired' && (
            <p className="p-3 text-label text-muted-foreground" data-testid="office-expired">
              {t('officeExpired')}
            </p>
          )}
          {status === 'lazy' && (
            <div className="flex items-center justify-center p-6">
              <Button
                size="xs"
                variant="outline"
                type="button"
                data-testid="office-lazy-btn"
                onClick={() => void load()}
                className="text-label text-muted-foreground"
              >
                <span>{t('officeLazyLoad')}</span>
              </Button>
            </div>
          )}
          {status === 'loading' && (
            <p className="flex items-center gap-1.5 p-3 text-label text-muted-foreground">
              <Loading iconOnly size="md" className="h-3 w-3" />
              <span>{t('officeLoading')}</span>
            </p>
          )}
          {status === 'ready' && data && kind === 'docx' && (
            <DocxBody
              data={data}
              annotationPins={annotationPins}
              focusedAnnotationId={focusedAnnotationId}
              onAnnotationSelect={onAnnotationSelect}
              onParagraphsChange={setDocxParagraphs}
              zoom={docxZoom}
            />
          )}
          {status === 'ready' && data && isSheetKind && (
            <XlsxGrid
              data={data}
              maxRows={maxRows}
              annotationPins={annotationPins}
              focusedAnnotationId={focusedAnnotationId}
              onAnnotationSelect={onAnnotationSelect}
              onRowsChange={(value) => setXlsxSheets(value.sheets)}
            />
          )}
          {status === 'ready' && data && kind === 'pptx' && (
            <PptxPreview
              data={data}
              annotationPins={annotationPins}
              focusedAnnotationId={focusedAnnotationId}
              onAnnotationSelect={onAnnotationSelect}
              documentId={documentId}
              documentName={documentName}
              onAnnotationsMutated={onAnnotationsMutated}
            />
          )}
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
