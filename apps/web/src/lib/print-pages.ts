// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import {
  IHUI_STATIC_FONT_STACK,
  loadIhuiProjectFonts,
} from '@ihui/shared/design/static-html-fonts'
import { fetchRaw } from './api'
import { loadPdfjs, pdfjsDocumentOptions } from './pdfjs'


/**
 * 打印画布写页码/演讲备注前显式加载项目字重；加载不到项目字面直接抛错中止打印，
 * 不静默回退系统字体。
 */
async function awaitPrintFonts(sampleText = ''): Promise<void> {
  await loadIhuiProjectFonts(sampleText, ['400', '500', '600', '700'])
}

export type PrintPaper = 'A4' | 'A3' | 'Letter'
export type PrintOrientation = 'portrait' | 'landscape'
export type PrintPageNumberMode = 'none' | 'page' | 'page-total' | 'slash-total'

export interface PrintPageImage {
  /** data:image/jpeg;base64,...，可直接交给本机打印桥或系统打印窗口。 */
  readonly dataUrl: string
  readonly width: number
  readonly height: number
}

export interface PrintPagesResult {
  readonly pages: readonly PrintPageImage[]
  readonly suggestedOrientation: PrintOrientation
}

export interface PrintPageRenderOptions {
  readonly paper: PrintPaper
  readonly orientation: PrintOrientation
  readonly maxPages?: number
}

export interface SlidePageRenderOptions extends PrintPageRenderOptions {
  /** 是否在幻灯片下方打印该页演讲备注。 */
  readonly includeNotes?: boolean
  /** 讲义模式：每页纸张排布的幻灯片数量，2/4/6。 */
  readonly handoutSlots?: 2 | 4 | 6
  /** 备注区标题，默认“备注”。 */
  readonly notesLabel?: string
}

export function slideHandoutGrid(slots: 2 | 4 | 6): { columns: number; rows: number } {
  if (slots === 2) return { columns: 1, rows: 2 }
  if (slots === 4) return { columns: 2, rows: 2 }
  return { columns: 2, rows: 3 }
}

export function slideNotesPageLayout(
  paper: PrintPaper,
  orientation: PrintOrientation,
): { width: number; height: number; margin: number } {
  const { widthMm, heightMm } = paperSizeMm(paper, orientation)
  const width = 1400
  const height = Math.max(1, Math.round((width * heightMm) / widthMm))
  return { width, height, margin: Math.round(width * 0.04) }
}

const PAPER_MM: Readonly<Record<PrintPaper, readonly [number, number]>> = {
  A4: [210, 297],
  A3: [297, 420],
  Letter: [215.9, 279.4],
}

/** 单次打印的页数上限（与 API /api/office/print 的 MAX_PRINT_PAGES 同值，超过会被 400 拒收）。
 *  60 页会挡掉合同/论文/长报告这类常见文档；放到 200 页，配合 96MiB 的打印请求体上限。 */
const MAX_PRINT_PAGES = 200
const MAX_IMAGE_WIDTH = 1400
const JPEG_QUALITY = 0.84

export function paperSizeMm(
  paper: PrintPaper,
  orientation: PrintOrientation,
): { widthMm: number; heightMm: number } {
  const [shortSide, longSide] = PAPER_MM[paper]
  return orientation === 'landscape'
    ? { widthMm: longSide, heightMm: shortSide }
    : { widthMm: shortSide, heightMm: longSide }
}

function mmToCssPx(mm: number): number {
  return (mm / 25.4) * 96
}

/** 打印页码文案；不显示时返回空字符串。 */
export function formatPageNumberLabel(
  mode: PrintPageNumberMode,
  pageNumber: number,
  totalPages: number,
): string {
  if (mode === 'none') return ''
  const current = Math.max(1, Math.trunc(pageNumber))
  const total = Math.max(current, Math.trunc(totalPages))
  if (mode === 'page') return `第 ${current} 页`
  if (mode === 'slash-total') return `${current} / ${total}`
  return `第 ${current} 页 / 共 ${total} 页`
}

/**
 * 解析页码范围，例如“1-3,5”。返回升序去重后的 1 基页码；
 * 空字符串或格式不合法时抛出中文错误，方便直接提示给用户。
 */
export function parsePrintPageRange(spec: string, totalPages: number): number[] {
  const trimmed = spec.trim()
  if (!trimmed) throw new Error('请输入要打印的页码范围，例如 1-3,5')
  const total = Math.max(0, Math.trunc(totalPages))
  if (total <= 0) throw new Error('没有可打印的页面')
  const pages = new Set<number>()
  for (const part of trimmed.split(/[，,]/)) {
    const token = part.trim()
    if (!token) continue
    const match = /^(\d+)(?:\s*[-–—]\s*(\d+))?$/.exec(token)
    if (!match) throw new Error(`页码格式不正确：${token}，请使用 1-3,5 这样的写法`)
    const start = Number.parseInt(match[1] ?? '', 10)
    const end = match[2] ? Number.parseInt(match[2], 10) : start
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 1 || end < 1) {
      throw new Error(`页码需要从 1 开始：${token}`)
    }
    if (start > end) throw new Error(`页码范围起始页不能大于结束页：${token}`)
    if (end > total) throw new Error(`页码 ${end} 超出总页数（共 ${total} 页）`)
    for (let page = start; page <= end; page += 1) pages.add(page)
  }
  if (pages.size === 0) throw new Error('请至少填写一个要打印的页码')
  return Array.from(pages).sort((a, b) => a - b)
}

/** 按 1 基页码选择要打印的页面；页码顺序以用户填写顺序的升序结果为准。 */
export function selectPrintPages(
  pages: readonly PrintPageImage[],
  pageNumbers: readonly number[],
): PrintPageImage[] {
  const seen = new Set<number>()
  const selected: PrintPageImage[] = []
  for (const pageNumber of [...pageNumbers].sort((a, b) => a - b)) {
    if (seen.has(pageNumber)) continue
    seen.add(pageNumber)
    const page = pages[pageNumber - 1]
    if (page) selected.push(page)
  }
  return selected
}

function loadPrintPageImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('加载打印页面失败'))
    image.src = dataUrl
  })
}

/**
 * 在每页底部居中叠加页码。页码画进页面图里，本机直连打印和系统打印窗口
 * 都会得到同一份带页码的输出，不依赖打印机驱动是否支持页脚。
 */
export async function stampPageNumbers(
  pages: readonly PrintPageImage[],
  mode: PrintPageNumberMode,
): Promise<PrintPageImage[]> {
  if (mode === 'none' || pages.length === 0) return [...pages]
  if (typeof document === 'undefined') throw new Error('当前环境无法生成打印页码')
  await awaitPrintFonts('第 1 页 / 共 1 页 0123456789')
  const total = pages.length
  const stamped: PrintPageImage[] = []
  for (let index = 0; index < pages.length; index += 1) {
    const page = pages[index]
    const label = formatPageNumberLabel(mode, index + 1, total)
    if (!page || !label) continue
    const image = await loadPrintPageImage(page.dataUrl)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, page.width || image.naturalWidth || image.width)
    canvas.height = Math.max(1, page.height || image.naturalHeight || image.height)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('浏览器无法创建打印页码画布')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    const fontSize = Math.max(12, Math.round(canvas.width * 0.0115))
    ctx.font = `${fontSize}px ${IHUI_STATIC_FONT_STACK}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const textWidth = ctx.measureText(label).width
    const bottomMargin = Math.max(fontSize * 1.3, canvas.height * 0.024)
    const centerX = canvas.width / 2
    const centerY = canvas.height - bottomMargin
    const paddingX = Math.max(8, Math.round(fontSize * 0.55))
    const boxHeight = Math.round(fontSize * 1.45)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(
      Math.round(centerX - textWidth / 2 - paddingX),
      Math.round(centerY - boxHeight / 2),
      Math.round(textWidth + paddingX * 2),
      boxHeight,
    )
    ctx.fillStyle = '#4b5563'
    ctx.fillText(label, centerX, centerY)
    stamped.push(canvasToPageImage(canvas))
    canvas.width = 0
    canvas.height = 0
  }
  return stamped
}

function canvasToPageImage(canvas: HTMLCanvasElement): PrintPageImage {
  return {
    dataUrl: canvas.toDataURL('image/jpeg', JPEG_QUALITY),
    width: canvas.width,
    height: canvas.height,
  }
}

/** 把长画布按目标纸张比例切片；每页保持纸张宽高比，打印机再按可打印区等比缩放。 */
export function sliceCanvasToPaperPages(
  source: HTMLCanvasElement,
  options: {
    paper: PrintPaper
    orientation: PrintOrientation
    maxPages?: number
    sections?: Array<{ top: number; bottom: number }>
  },
): PrintPageImage[] {
  const maxPages = options.maxPages ?? MAX_PRINT_PAGES
  const { widthMm, heightMm } = paperSizeMm(options.paper, options.orientation)
  const pageHeightPx = Math.max(1, Math.round((source.width * heightMm) / widthMm))
  const ranges =
    options.sections && options.sections.length > 0
      ? options.sections
      : [{ top: 0, bottom: source.height }]
  const pages: PrintPageImage[] = []
  const outputWidth = Math.min(source.width, MAX_IMAGE_WIDTH)
  const scale = outputWidth / source.width
  const outputHeight = Math.max(1, Math.round(pageHeightPx * scale))

  for (const range of ranges) {
    const top = Math.max(0, Math.floor(range.top))
    const bottom = Math.min(source.height, Math.ceil(range.bottom))
    for (let offset = top; offset < bottom; offset += pageHeightPx) {
      const remaining = bottom - offset
      if (remaining < pageHeightPx * 0.04) break
      if (pages.length >= maxPages) {
        throw new Error(`文档超过 ${maxPages} 页，请缩小打印范围或先拆分文件`)
      }
      const page = document.createElement('canvas')
      page.width = outputWidth
      page.height = outputHeight
      const ctx = page.getContext('2d')
      if (!ctx) throw new Error('浏览器无法创建打印画布')
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, outputWidth, outputHeight)
      const sliceHeight = Math.min(pageHeightPx, remaining)
      ctx.drawImage(
        source,
        0,
        offset,
        source.width,
        sliceHeight,
        0,
        0,
        outputWidth,
        Math.round(sliceHeight * scale),
      )
      pages.push(canvasToPageImage(page))
    }
  }
  return pages
}

function waitForFrame(): Promise<void> {
  return Promise.race([
    new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    }),
    new Promise<void>((resolve) => {
      setTimeout(resolve, 80)
    }),
  ])
}

async function waitForDocumentReady(doc: Document, timeoutMs = 5000): Promise<void> {
  const fontSet = (doc as Document & { fonts?: FontFaceSet }).fonts
  if (fontSet?.load) {
    const sample =
      (doc.body?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 16000) ||
      'IHUI AI 智汇AI 第 1 页'
    const loaded = await Promise.all(
      ['400', '500', '600', '700'].map((weight) =>
        fontSet.load(`${weight} 16px ${IHUI_STATIC_FONT_STACK}`, sample),
      ),
    )
    if (loaded.some((faces) => !faces || faces.length === 0)) {
      throw new Error('项目字体未就绪，已中止打印以避免回退系统字体')
    }
  }
  if (fontSet?.ready)
    await Promise.race([
      fontSet.ready.catch((error: unknown) => {
        throw error instanceof Error ? error : new Error('项目字体未就绪，已中止打印')
      }),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('项目字体加载超时，已中止打印')), timeoutMs),
      ),
    ])
  const images = Array.from(doc.images ?? [])
  await Promise.all(
    images.map((img) => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve()
      return new Promise<void>((resolve) => {
        const done = () => resolve()
        img.addEventListener('load', done, { once: true })
        img.addEventListener('error', done, { once: true })
        setTimeout(done, timeoutMs)
      })
    }),
  )
  await waitForFrame()
}

/**
 * 把独立打印 HTML（如表格打印稿）放进离屏 iframe 渲染，再按纸张切片成页面图。
 * 使用 iframe 隔离样式，避免打印稿里的全局 CSS 污染主页面。
 */
export async function renderHtmlToPageImages(
  html: string,
  options: PrintPageRenderOptions,
): Promise<PrintPagesResult> {
  if (typeof document === 'undefined') throw new Error('当前环境无法生成打印页面')
  await awaitPrintFonts(html.replace(/<[^>]+>/g, ' '))
  const maxPages = options.maxPages ?? MAX_PRINT_PAGES
  const { widthMm } = paperSizeMm(options.paper, options.orientation)
  const contentWidth = Math.max(320, Math.round(mmToCssPx(widthMm) - 72))
  const iframe = document.createElement('iframe')
  iframe.setAttribute('aria-hidden', 'true')
  iframe.tabIndex = -1
  iframe.style.cssText = `position:fixed;left:-12000px;top:0;width:${contentWidth}px;height:900px;border:0;background:#ffffff;pointer-events:none;opacity:1;`
  document.body.appendChild(iframe)
  try {
    await new Promise<void>((resolve) => {
      const timer = window.setTimeout(resolve, 6000)
      iframe.onload = () => {
        window.clearTimeout(timer)
        resolve()
      }
      iframe.srcdoc = html
    })
    const doc = iframe.contentDocument
    if (!doc) throw new Error('无法加载打印页面')
    await waitForDocumentReady(doc)
    const height = Math.max(
      doc.documentElement.scrollHeight,
      doc.body?.scrollHeight ?? 0,
      doc.body?.getBoundingClientRect().height ?? 0,
      doc.documentElement.getBoundingClientRect().height ?? 0,
    )
    if (!Number.isFinite(height) || height < 2) throw new Error('打印内容为空')
    iframe.style.height = `${Math.ceil(height)}px`
    await waitForFrame()

    const sections = Array.from(doc.querySelectorAll('section.sheet')).map((section) => {
      const el = section as HTMLElement
      const rect = el.getBoundingClientRect()
      return {
        top: rect.top + (doc.documentElement.scrollTop || 0),
        bottom: rect.bottom + (doc.documentElement.scrollTop || 0),
      }
    })
    const { default: html2canvas } = await import('html2canvas')
    const scale = 1.5
    const canvas = await html2canvas(doc.documentElement, {
      backgroundColor: '#ffffff',
      scale,
      useCORS: true,
      logging: false,
      width: contentWidth,
      height: Math.ceil(height),
      windowWidth: contentWidth,
      windowHeight: Math.ceil(height),
    })
    const scanner =
      sections.length > 1
        ? sections.map((s) => ({ top: s.top * scale, bottom: s.bottom * scale }))
        : undefined
    return {
      pages: sliceCanvasToPaperPages(canvas, {
        paper: options.paper,
        orientation: options.orientation,
        maxPages,
        sections: scanner,
      }),
      suggestedOrientation: options.orientation,
    }
  } finally {
    iframe.remove()
  }
}

async function pdfBytesOf(source: Blob | ArrayBuffer): Promise<Uint8Array> {
  return source instanceof Blob
    ? new Uint8Array(await source.arrayBuffer())
    : new Uint8Array(source)
}

/** 只读首页判断 PDF 方向，用于打开打印设置时自动选对纵向/横向。 */
export async function detectPdfOrientation(source: Blob | ArrayBuffer): Promise<PrintOrientation> {
  const pdfjs = await loadPdfjs()
  const doc = await pdfjs.getDocument(pdfjsDocumentOptions({ data: await pdfBytesOf(source) }))
    .promise
  try {
    const page = await doc.getPage(1)
    const viewport = page.getViewport({ scale: 1 })
    return viewport.width > viewport.height ? 'landscape' : 'portrait'
  } finally {
    await Promise.resolve(doc.destroy?.()).catch(() => undefined)
  }
}

/** PDF 每一页按固定比例渲染成清晰页面图；方向按首页自动建议。 */
export async function renderPdfToPageImages(
  source: Blob | ArrayBuffer,
  options?: { maxPages?: number },
): Promise<PrintPagesResult> {
  if (typeof document === 'undefined') throw new Error('当前环境无法生成打印页面')
  const maxPages = options?.maxPages ?? MAX_PRINT_PAGES
  const pdfjs = await loadPdfjs()
  const doc = await pdfjs.getDocument(pdfjsDocumentOptions({ data: await pdfBytesOf(source) }))
    .promise
  try {
    const total: number = doc.numPages
    if (total > maxPages) throw new Error(`文档超过 ${maxPages} 页，请先拆分文件再打印`)
    const pages: PrintPageImage[] = []
    let suggestedOrientation: PrintOrientation = 'portrait'
    for (let pageNumber = 1; pageNumber <= total; pageNumber += 1) {
      const page = await doc.getPage(pageNumber)
      const base = page.getViewport({ scale: 1 })
      if (pageNumber === 1)
        suggestedOrientation = base.width > base.height ? 'landscape' : 'portrait'
      const scale = Math.min(2.2, Math.max(1.4, 1500 / base.width))
      const viewport = page.getViewport({ scale })
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(viewport.width))
      canvas.height = Math.max(1, Math.round(viewport.height))
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('浏览器无法创建打印画布')
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      await page.render({ canvasContext: ctx, viewport, intent: 'print' }).promise
      pages.push(canvasToPageImage(canvas))
      canvas.width = 0
      canvas.height = 0
    }
    if (pages.length === 0) throw new Error('PDF 没有可打印的页面')
    return { pages, suggestedOrientation }
  } finally {
    await Promise.resolve(doc.destroy?.()).catch(() => undefined)
  }
}

/** 读取 docx-preview 渲染出的独立页面区域（相对元素内容顶部的 CSS 像素），少于两页时返回空数组沿用连续切片。 */
export function docxPrintSections(element: HTMLElement): Array<{ top: number; bottom: number }> {
  const pages = Array.from(element.querySelectorAll<HTMLElement>('section.docx'))
  if (pages.length <= 1) return []
  const elementRect = element.getBoundingClientRect()
  const scrollTop = element.scrollTop || 0
  const sections = pages
    .map((page) => {
      const rect = page.getBoundingClientRect()
      const top = Math.max(0, rect.top - elementRect.top + scrollTop)
      return { top, bottom: top + Math.max(0, rect.height) }
    })
    .filter((section) => section.bottom - section.top > 1)
  return sections.length > 1 ? sections : []
}

/** 把 CSS 像素的分页区域映射到截图 canvas 坐标。 */
export function mapPrintSectionsToCanvas(
  sections: readonly { top: number; bottom: number }[],
  cssHeight: number,
  canvasHeight: number,
): Array<{ top: number; bottom: number }> {
  const ratio = canvasHeight / Math.max(1, cssHeight)
  return sections
    .map((section) => ({
      top: Math.max(0, Math.floor(section.top * ratio)),
      bottom: Math.max(0, Math.ceil(section.bottom * ratio)),
    }))
    .filter((section) => section.bottom - section.top > 1)
}

/** Word 渲染区按纸张宽度展开后截成整页图；打印完成后恢复原样式。 */
export async function renderDocxElementToPageImages(
  element: HTMLElement,
  options: PrintPageRenderOptions,
): Promise<PrintPagesResult> {
  const previousStyle = element.getAttribute('style')
  // 工作区预览会把每页包进定宽定高的适配容器并用 transform 缩放；截图前必须临时还原成自然尺寸，
  // 否则 html2canvas 拿到的边界既不是 A4 原尺寸，缩放后的子页还会直接导致打印页渲染失败。
  const savedPreviewStyles = new Map<HTMLElement, string | null>()
  const savePreviewStyle = (el: HTMLElement): void => {
    if (!savedPreviewStyles.has(el)) savedPreviewStyles.set(el, el.getAttribute('style'))
  }
  const restorePreviewStyles = (): void => {
    const entries = Array.from(savedPreviewStyles.entries()).reverse()
    savedPreviewStyles.clear()
    for (const [el, style] of entries) {
      if (style === null) el.removeAttribute('style')
      else el.setAttribute('style', style)
    }
  }
  element.style.setProperty('max-height', 'none', 'important')
  element.style.setProperty('overflow', 'visible', 'important')
  element.style.setProperty('height', 'auto', 'important')
  // 工作区预览把 docx-body 当作居中画布(display:flex + 最小可视高度 + 画布留白 + 用户缩放)，
  // 截图前必须还原成普通白纸文档流：否则 ResizeObserver 会按用户当前缩放重新 scale 纸张，
  // 60% 缩放下打印出来的字只占 A4 的 60%，或画布底色/内边距被拍进打印页。
  element.style.setProperty('min-height', '0', 'important')
  element.style.setProperty('display', 'block', 'important')
  element.style.setProperty('padding', '0', 'important')
  element.style.setProperty('background', '#ffffff', 'important')
  element.setAttribute('data-docx-printing', '')
  for (const host of Array.from(element.querySelectorAll<HTMLElement>('[data-docx-fit-host]'))) {
    savePreviewStyle(host)
    host.style.width = 'auto'
    host.style.height = 'auto'
    host.style.marginLeft = '0'
    host.style.marginRight = '0'
    host.style.overflow = 'visible'
  }
  for (const page of Array.from(element.querySelectorAll<HTMLElement>('section.docx'))) {
    savePreviewStyle(page)
    page.style.removeProperty('zoom')
    page.style.transform = 'none'
    page.style.transformOrigin = 'top left'
    page.style.marginLeft = '0'
    page.style.marginRight = '0'
  }
  // 工作区纸张的悬浮阴影/描边用了 oklab 颜色，旧版 html2canvas 无法解析会在截图时直接抛错；
  // 打印稿不需要页面装饰阴影，截图期间统一压掉盒阴影与文字阴影，结束后按原 style 原样恢复。
  for (const node of [element, ...Array.from(element.querySelectorAll<HTMLElement>('*'))]) {
    savePreviewStyle(node)
    node.style.setProperty('box-shadow', 'none', 'important')
    node.style.setProperty('text-shadow', 'none', 'important')
  }
  try {
    await waitForDocumentReady(element.ownerDocument)
    const cssSections = docxPrintSections(element)
    const cssHeight = Math.max(
      element.scrollHeight,
      element.clientHeight,
      element.getBoundingClientRect().height,
    )
    const { default: html2canvas } = await import('html2canvas')
    const canvas = await html2canvas(element, {
      backgroundColor: '#ffffff',
      scale: 1.6,
      useCORS: true,
      logging: false,
      windowWidth: Math.max(element.scrollWidth, element.clientWidth),
      windowHeight: Math.max(element.scrollHeight, element.clientHeight),
    })
    if (canvas.height < 2) throw new Error('Word 内容为空，无法打印')
    const sections =
      cssSections.length > 0
        ? mapPrintSectionsToCanvas(cssSections, cssHeight, canvas.height)
        : undefined
    return {
      pages: sliceCanvasToPaperPages(canvas, {
        paper: options.paper,
        orientation: options.orientation,
        maxPages: options.maxPages,
        ...(sections && sections.length > 0 ? { sections } : {}),
      }),
      suggestedOrientation: options.orientation,
    }
  } finally {
    restorePreviewStyles()
    if (previousStyle === null) element.removeAttribute('style')
    else element.setAttribute('style', previousStyle)
    element.removeAttribute('data-docx-printing')
  }
}

function wrapCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = []
  for (const paragraph of text.replace(/\r/g, '').split('\n')) {
    const tokens =
      paragraph.match(/[\u2e80-\u9fff\u3000-\u303f\uff00-\uffef]|[^\s\u2e80-\u9fff]+|\s+/g) ?? []
    if (tokens.length === 0) {
      lines.push('')
      continue
    }
    let line = ''
    for (const token of tokens) {
      if (ctx.measureText(token).width > maxWidth) {
        if (line) {
          lines.push(line.trimEnd())
          line = ''
        }
        for (const ch of Array.from(token)) {
          if (line && ctx.measureText(line + ch).width > maxWidth) {
            lines.push(line)
            line = ch
          } else {
            line += ch
          }
        }
        continue
      }
      const candidate = line + token
      if (line && ctx.measureText(candidate).width > maxWidth) {
        lines.push(line.trimEnd())
        line = token.trimStart()
      } else {
        line = candidate
      }
    }
    if (line.trim()) lines.push(line.trimEnd())
  }
  return lines
}

function composeSlideNotesCanvas(
  slide: HTMLCanvasElement,
  note: string,
  paper: PrintPaper,
  orientation: PrintOrientation,
  notesLabel: string,
): HTMLCanvasElement {
  const { width, height, margin } = slideNotesPageLayout(paper, orientation)
  const page = document.createElement('canvas')
  page.width = width
  page.height = height
  const ctx = page.getContext('2d')
  if (!ctx) throw new Error('浏览器无法创建打印画布')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)
  const trimmedNote = note.trim()
  const hasNotes = trimmedNote.length > 0
  const contentWidth = width - margin * 2
  const maxSlideHeight = hasNotes ? Math.round(height * 0.62) : height - margin * 2
  const scale = Math.min(contentWidth / slide.width, maxSlideHeight / slide.height)
  const drawWidth = Math.max(1, Math.round(slide.width * scale))
  const drawHeight = Math.max(1, Math.round(slide.height * scale))
  const dx = Math.round((width - drawWidth) / 2)
  const dy = hasNotes ? margin : Math.max(margin, Math.round((height - drawHeight) / 2))
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(slide, dx, dy, drawWidth, drawHeight)
  if (!hasNotes) return page
  const separatorY = dy + drawHeight + Math.round(margin * 0.5)
  ctx.strokeStyle = '#e5e7eb'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(margin, separatorY)
  ctx.lineTo(width - margin, separatorY)
  ctx.stroke()
  const titleSize = Math.max(18, Math.round(width * 0.017))
  const fontSize = Math.max(16, Math.round(width * 0.015))
  const lineHeight = Math.round(fontSize * 1.55)
  const fontFamily = IHUI_STATIC_FONT_STACK
  let y = separatorY + Math.round(margin * 0.65)
  ctx.textBaseline = 'top'
  ctx.textAlign = 'left'
  ctx.fillStyle = '#111827'
  ctx.font = `700 ${titleSize}px ${fontFamily}`
  ctx.fillText(notesLabel, margin, y)
  y += Math.round(titleSize * 1.55)
  ctx.fillStyle = '#374151'
  ctx.font = `${fontSize}px ${fontFamily}`
  const lines = wrapCanvasText(ctx, trimmedNote, contentWidth)
  const maxLines = Math.max(1, Math.floor((height - margin - y) / lineHeight))
  const visible = lines.slice(0, maxLines)
  if (lines.length > maxLines) {
    const last = visible[maxLines - 1] ?? ''
    let truncated = `${last}…`
    while (truncated.length > 1 && ctx.measureText(truncated).width > contentWidth) {
      truncated = `${Array.from(truncated).slice(0, -2).join('')}…`
    }
    visible[maxLines - 1] = truncated
  }
  visible.forEach((line, index) => ctx.fillText(line, margin, y + index * lineHeight))
  return page
}

function composeSlideHandoutCanvas(
  slides: readonly HTMLCanvasElement[],
  slots: 2 | 4 | 6,
  paper: PrintPaper,
  orientation: PrintOrientation,
): HTMLCanvasElement {
  const { width, height, margin } = slideNotesPageLayout(paper, orientation)
  const page = document.createElement('canvas')
  page.width = width
  page.height = height
  const ctx = page.getContext('2d')
  if (!ctx) throw new Error('浏览器无法创建打印画布')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)
  const { columns, rows } = slideHandoutGrid(slots)
  const gap = Math.round(width * 0.025)
  const cellWidth = (width - margin * 2 - gap * (columns - 1)) / columns
  const cellHeight = (height - margin * 2 - gap * (rows - 1)) / rows
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  slides.forEach((slide, index) => {
    const column = index % columns
    const row = Math.floor(index / columns)
    const cellX = margin + column * (cellWidth + gap)
    const cellY = margin + row * (cellHeight + gap)
    const scale = Math.min(cellWidth / slide.width, cellHeight / slide.height)
    const drawWidth = Math.max(1, Math.round(slide.width * scale))
    const drawHeight = Math.max(1, Math.round(slide.height * scale))
    const dx = Math.round(cellX + (cellWidth - drawWidth) / 2)
    const dy = Math.round(cellY + (cellHeight - drawHeight) / 2)
    ctx.drawImage(slide, dx, dy, drawWidth, drawHeight)
    ctx.strokeStyle = '#d1d5db'
    ctx.lineWidth = 1
    ctx.strokeRect(dx + 0.5, dy + 0.5, drawWidth - 1, drawHeight - 1)
  })
  return page
}

/** 幻灯片每页截成一张图；开启备注时按纸张比例把幻灯片与演讲备注合成同一页。 */
export async function renderSlideElementsToPageImages(
  elements: readonly HTMLElement[],
  options: SlidePageRenderOptions,
): Promise<PrintPagesResult> {
  if (elements.length === 0) throw new Error('没有可打印的幻灯片')
  const sampleText = elements
    .slice(0, 20)
    .map((element) => element.textContent ?? '')
    .join(' ')
    .slice(0, 16000)
  await awaitPrintFonts(`${options.includeNotes ? '备注 第 1 页' : ''} ${sampleText}`)
  const maxPages = options.maxPages ?? MAX_PRINT_PAGES
  if (elements.length > maxPages) throw new Error(`幻灯片超过 ${maxPages} 页，请先拆分文件`)
  const { default: html2canvas } = await import('html2canvas')
  const pages: PrintPageImage[] = []
  const handoutSlots =
    !options.includeNotes &&
    (options.handoutSlots === 2 || options.handoutSlots === 4 || options.handoutSlots === 6)
      ? options.handoutSlots
      : null
  const handoutBatch: HTMLCanvasElement[] = []
  const flushHandout = () => {
    if (handoutBatch.length === 0 || !handoutSlots) return
    const page = composeSlideHandoutCanvas(
      handoutBatch,
      handoutSlots,
      options.paper,
      options.orientation,
    )
    pages.push(canvasToPageImage(page))
    page.width = 0
    page.height = 0
    for (const slide of handoutBatch) {
      slide.width = 0
      slide.height = 0
    }
    handoutBatch.length = 0
  }
  await waitForDocumentReady(elements[0]!.ownerDocument)
  for (const element of elements) {
    const canvas = await html2canvas(element, {
      backgroundColor: '#ffffff',
      scale: 2,
      useCORS: true,
      logging: false,
      ignoreElements: (node) =>
        node instanceof HTMLElement &&
        (node.getAttribute('data-testid') === 'pptx-shape-hit' ||
          node.getAttribute('data-testid') === 'pptx-annotation-pin' ||
          node.getAttribute('data-testid') === 'pptx-annotation-shape'),
    })
    if (handoutSlots) {
      handoutBatch.push(canvas)
      if (handoutBatch.length === handoutSlots) flushHandout()
      continue
    }
    if (!options.includeNotes) {
      pages.push(canvasToPageImage(canvas))
      continue
    }
    const page = composeSlideNotesCanvas(
      canvas,
      element.dataset.pptxNotes ?? '',
      options.paper,
      options.orientation,
      options.notesLabel?.trim() || '备注',
    )
    pages.push(canvasToPageImage(page))
    page.width = 0
    page.height = 0
  }
  flushHandout()
  return { pages, suggestedOrientation: options.orientation }
}

/** 旧版 Office/OpenDocument 走现有 `/api/office/preview` 转成 PDF 后，再按 PDF 页面出图。 */
export async function renderConvertedOfficeToPageImages(
  blob: Blob,
  name: string,
  options?: { maxPages?: number },
): Promise<PrintPagesResult> {
  if (blob.size > 50 * 1024 * 1024) throw new Error('文件超过 50MB，无法在线转换后打印')
  const form = new FormData()
  form.append('file', blob, name)
  const pdf = await fetchRaw('/api/office/preview', { method: 'POST', body: form })
  return renderPdfToPageImages(pdf, options)
}

/** 系统打印窗口兜底稿：每页一张整页图，沿用所选纸张与方向。 */
export function buildImagePrintHtml(
  pages: readonly PrintPageImage[],
  paper: PrintPaper,
  orientation: PrintOrientation,
  title = '打印',
): string {
  const safeTitle = title.replace(
    /[&<>"]/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch] ?? ch,
  )
  const body = pages
    .map(
      (page, index) =>
        `<section class="print-page"${index < pages.length - 1 ? ' style="page-break-after:always;"' : ''}><img src="${page.dataUrl}" alt=""/></section>`,
    )
    .join('')
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"/><title>${safeTitle}</title><style>
@page{size:${paper} ${orientation};margin:10mm;}
*{box-sizing:border-box;}
html,body{margin:0;padding:0;background:#fff;}
section.print-page{display:flex;align-items:center;justify-content:center;width:100%;height:100vh;page-break-after:always;overflow:hidden;}
section.print-page:last-child{page-break-after:auto;}
section.print-page img{display:block;max-width:100%;max-height:100%;object-fit:contain;}
</style></head><body>${body}</body></html>`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
