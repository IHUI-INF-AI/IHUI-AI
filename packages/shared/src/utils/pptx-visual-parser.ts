// @font-doc — 文档/导出保真字体,非界面字号;禁止在此加 UI 文本。
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// stroke-exempt-file: PPTX 演示文稿形状原始描边(还原演示文件数据,非宿主 UI 描边)

import type JSZip from 'jszip'
import { arrayBufferToBase64 } from './base64'
import { imageMimeOfFile } from './file-mime'
import { parsePptxChartXml, type PptxChartData } from './pptx-chart'
import { parseOfficeXml } from './office-xml'

const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const DEFAULT_CX = 12192000
const DEFAULT_CY = 6858000
/** 版式坐标系基准宽度:1pt 恰好 1px,字号用 cqw 随容器等比缩放。 */
export const SLIDE_BASE_PX = 960

interface PptxBox {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
  /** 旋转角度(度,顺时针;DrawingML rot 60000 单位已归一化)。 */
  readonly rotation?: number
  /** OOXML `cNvPr/@name`;批注锚点优先用它,缺失时渲染层用稳定序号兜底。 */
  readonly name?: string
  /** 形状外部超链接地址（仅 http/https/mailto）。 */
  readonly hyperlink?: string
  /** OOXML `cNvPr/@id`，动画时间轴按该标识定位形状。 */
  readonly shapeId?: string
}

interface PptxRun {
  readonly text: string
  readonly sizePt: number
  readonly bold: boolean
  readonly italic: boolean
  readonly underline: boolean
  /** 是否带删除线。 */
  readonly strike?: boolean
  /** 字体名称（东亚字体优先，其次拉丁字体）。 */
  readonly fontFamily?: string
  /** 字符间距（磅）；正数为加宽，负数为紧缩。 */
  readonly letterSpacingPt?: number
  readonly color?: string
  /** 文本高亮底色；未设置表示无高亮。 */
  readonly highlight?: string
}

export type PptxBulletStyle = 'none' | 'dot' | 'dash'

interface PptxParagraph {
  readonly align: 'left' | 'center' | 'right' | 'justify'
  readonly bullet: string | null
  readonly bulletStyle: PptxBulletStyle
  /** 行距百分比（100 = 单倍行距）。 */
  readonly lineSpacing: number
  readonly runs: readonly PptxRun[]
}

/** 单个文字 run 的显式格式（只记录 XML 中明确写出的属性，供样式面板回显）。 */
export interface PptxRichRunExplicitStyle {
  readonly fontSizePt?: number
  readonly bold?: boolean
  readonly italic?: boolean
  readonly underline?: boolean
  readonly color?: string
  readonly fontFace?: string
}

export interface PptxRichRun {
  readonly paragraphIndex: number
  readonly runIndex: number
  readonly text: string
  readonly explicit: PptxRichRunExplicitStyle
}

export type PptxTextAutoFit = 'none' | 'shrink' | 'shape'

export interface PptxTextShape extends PptxBox {
  readonly kind: 'text'
  /** 该文本形状在幻灯片 XML 中第几个 `<p:sp>`(0 基),用于编辑写回时精确定位。 */
  readonly sourceIndex?: number
  readonly paragraphs: readonly PptxParagraph[]
  /** 与文本面板 run 下标口径一致的富文本 run（含显式格式属性）。 */
  readonly richRuns?: readonly PptxRichRun[]
  readonly fill?: string
  readonly line?: string
  readonly lineWidth?: number
  readonly radius?: number | string
  readonly alignY: 'top' | 'center' | 'bottom'
  readonly color: string
  /** 文本框自动适配：normAutofit 缩小字号 / spAutoFit 调整形状 / noAutofit 不自动调整；未显式设置时缺省。 */
  readonly autoFit?: PptxTextAutoFit
}

/** 图片裁剪比例(0–1,相对原图四边),对应 OOXML `a:srcRect`。 */
export interface PptxImageCrop {
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
}

interface PptxImageShape extends PptxBox {
  readonly kind: 'image'
  /** 该图片在幻灯片 XML 中第几个 `<p:pic>`(0 基),用于替换、删除与调整图片时精确定位。 */
  readonly sourceIndex?: number
  readonly src: string
  /** 图片媒体文件在 pptx 包内的路径（如 ppt/media/image1.png）。 */
  readonly mediaPath?: string
  readonly crop?: PptxImageCrop
}

export interface PptxTableCellStyle {
  readonly fontSizePt: number
  readonly bold: boolean
  readonly italic: boolean
  readonly underline: boolean
  /** 是否带删除线。 */
  readonly strike?: boolean
  /** 文本高亮底色；未设置表示无高亮。 */
  readonly highlight?: string
  /** 字体名称。 */
  readonly fontFamily?: string
  /** 字符间距（磅）；正数为加宽，负数为紧缩。 */
  readonly letterSpacingPt?: number
  readonly color: string
  readonly align: 'left' | 'center' | 'right' | 'justify'
  readonly fill: string | null
  /** 单元格四边边框宽度（磅）；null 表示沿用表格主题默认边框，0 表示明确无边框。 */
  readonly borderWidthPt: number | null
  readonly borderColor: string | null
}

export const DEFAULT_PPTX_TABLE_CELL_STYLE: PptxTableCellStyle = {
  fontSizePt: 18,
  bold: false,
  italic: false,
  underline: false,
  color: '#111827',
  align: 'left',
  fill: null,
  borderWidthPt: null,
  borderColor: null,
}

export interface PptxTableMerge {
  readonly row: number
  readonly col: number
  readonly rowSpan: number
  readonly colSpan: number
}

export interface PptxTableShape extends PptxBox {
  readonly kind: 'table'
  /** 该表格在幻灯片 XML 中第几个 `<p:graphicFrame>`(0 基),用于编辑写回时精确定位。 */
  readonly sourceIndex?: number
  readonly rows: readonly (readonly string[])[]
  /** 每个单元格按段落保留的文本(段落间以换行连接),供演示文稿编辑器回填与写回。 */
  readonly cellTexts?: readonly (readonly string[])[]
  /** 每个单元格的字体、对齐与填充样式，与 `rows` 的行列一一对应。 */
  readonly cellStyles?: readonly (readonly PptxTableCellStyle[])[]
  /** 各列宽度（EMU），与 `rows[0]` 的列一一对应。 */
  readonly columnWidths?: readonly number[]
  /** 各行高度（EMU），与 `rows` 的行一一对应。 */
  readonly rowHeights?: readonly number[]
  /** 合并单元格区域；起始格带行列跨度，其余物理格由渲染层跳过。 */
  readonly merges?: readonly PptxTableMerge[]
}

export type PptxShapePreset =
  | 'rect'
  | 'roundRect'
  | 'ellipse'
  | 'rightArrow'
  | 'leftArrow'
  | 'downArrow'
  | 'triangle'
  | 'diamond'
  | 'star5'
  | 'line'

export type PptxShapeLineDash = 'solid' | 'dash' | 'dot' | 'dashDot'

export type PptxLineEnd = 'arrow' | 'triangle' | 'dot'

export interface PptxShapeGradient {
  /** 起始颜色（十六进制）。 */
  readonly from: string
  /** 结束颜色（十六进制）。 */
  readonly to: string
  /** DrawingML 线性渐变角度（0 为左→右，90 为上→下）。 */
  readonly angle: number
}

export interface PptxBasicShape extends PptxBox {
  readonly kind: 'shape'
  /** 该形状在幻灯片 XML 中第几个 `<p:sp>`(0 基),用于编辑写回时精确定位。 */
  readonly sourceIndex?: number
  readonly preset: PptxShapePreset
  readonly fill?: string
  readonly fillGradient?: PptxShapeGradient
  readonly line?: string
  readonly lineWidth?: number
  readonly lineDash?: PptxShapeLineDash
  /** 线条起点箭头样式。 */
  readonly lineHead?: PptxLineEnd
  /** 线条终点箭头样式。 */
  readonly lineTail?: PptxLineEnd
  /** 形状整体透明度（百分比，100 为不透明）。 */
  readonly opacity?: number
  /** 是否启用外阴影。 */
  readonly shadow?: boolean
  /** 是否水平翻转。 */
  readonly flipH?: boolean
  /** 是否垂直翻转。 */
  readonly flipV?: boolean
}

export interface PptxChartShape extends PptxBox {
  readonly kind: 'chart'
  /** 该图表在幻灯片 XML 中第几个 graphicFrame(0 基)。 */
  readonly sourceIndex?: number
  readonly name?: string
  readonly rotation?: number
  /** 图表部件在 pptx 包内的 XML 路径。 */
  readonly chartPath: string
  readonly data: PptxChartData
}

export interface PptxDiagramShape extends PptxBox {
  readonly kind: 'diagram'
  /** 该结构图在幻灯片 XML 中第几个 graphicFrame(0 基)。 */
  readonly sourceIndex?: number
  readonly name?: string
  readonly rotation?: number
  /** 结构图数据部件在 pptx 包内的 XML 路径。 */
  readonly diagramPath: string
  /** 从结构图数据部件提取的节点文本，按出现顺序排列。 */
  readonly items: readonly string[]
}

export type PptxVisualShape =
  | PptxTextShape
  | PptxImageShape
  | PptxTableShape
  | PptxBasicShape
  | PptxChartShape
  | PptxDiagramShape

export type PptxSlideTransitionEffect = 'fade' | 'push' | 'wipe' | 'cut'
export type PptxSlideTransitionSpeed = 'slow' | 'med' | 'fast'

export interface PptxSlideTransition {
  readonly effect: PptxSlideTransitionEffect
  readonly speed: PptxSlideTransitionSpeed
  /** 自动换片时间（毫秒）；未设置表示手动换片。 */
  readonly advanceMs?: number
}

export type PptxAnimationEffect =
  | 'appear'
  | 'fade-in'
  | 'fly-in'
  | 'zoom-in'
  | 'wipe-in'
  | 'disappear'
  | 'fade-out'
  | 'fly-out'
  | 'zoom-out'
  | 'wipe-out'
  | 'pulse'

export type PptxAnimationTrigger = 'click' | 'with' | 'after'

export interface PptxAnimationStep {
  readonly trigger: PptxAnimationTrigger
  readonly effect: PptxAnimationEffect
  /** 目标形状在 `slide.shapes` 中的下标（按 OOXML spid 匹配）。 */
  readonly shapeIndexes: readonly number[]
  readonly durationMs: number
  readonly delayMs: number
}

/** 同一组内的动画在放映时随同一次点击一起触发。 */
export interface PptxAnimationGroup {
  readonly steps: readonly PptxAnimationStep[]
}

export type PptxTimelineEffect =
  | 'appear'
  | 'fade'
  | 'flyIn'
  | 'zoom'
  | 'spin'
  | 'floatIn'
  | 'wipe'
  | 'dissolve'
  | 'wheel'
  | 'bounce'
  | 'path'
export type PptxTimelineTrigger = 'onClick' | 'withPrevious' | 'afterPrevious'
export interface PptxTimelineAnimation {
  readonly sourceIndex: number
  readonly effect: PptxTimelineEffect
  readonly trigger: PptxTimelineTrigger
  readonly durationMs: number
  readonly delayMs?: number
  readonly repeatCount?: number
  readonly pathDx?: number
  readonly pathDy?: number
  readonly easing?: 'none' | 'easeIn' | 'easeOut' | 'easeInOut'
}

export interface PptxLayoutPlaceholder {
  readonly type: string
  readonly name: string
  readonly x?: number
  readonly y?: number
  readonly width?: number
  readonly height?: number
}

export interface PptxLayoutInfo {
  readonly layoutPath: string
  readonly name: string
  readonly placeholderCount: number
  readonly placeholders: readonly PptxLayoutPlaceholder[]
  readonly masterPath?: string
  readonly background?: string
  readonly backgroundGradient?: readonly string[]
  readonly backgroundImageDataUrl?: string
  readonly themeMajorFont?: string
  readonly themeMinorFont?: string
  readonly themeColors?: Readonly<Record<string, string>>
  readonly themeEffectStyles?: readonly string[]
}

export interface PptxShapeGroupSummary {
  readonly name: string
  readonly childCount: number
}

export interface PptxVisualSlide {
  readonly index: number
  /** 幻灯片在 pptx 包内的 XML 路径(编辑写回定位用)。 */
  readonly slidePath?: string
  /** 当前关联的版式路径（ppt/slideLayouts/slideLayoutN.xml）。 */
  readonly layoutPath?: string
  /** 第一层形状组合摘要（p:grpSp）。 */
  readonly shapeGroups?: readonly PptxShapeGroupSummary[]
  /** 与动画面板时间轴口径一致的对象动画列表。 */
  readonly timeline?: readonly PptxTimelineAnimation[]
  readonly background: string
  /** 幻灯片自身设置的背景色；未设置时为 null，表示沿用版式或母版背景。 */
  readonly backgroundOverride?: string | null
  readonly backgroundImage?: string
  /** 幻灯片切换效果；未设置时为 null。 */
  readonly transition?: PptxSlideTransition | null
  /** 幻灯片是否在放映时隐藏。 */
  readonly hidden?: boolean
  /** 单击或自动触发的对象动画分组；未设置表示无对象动画。 */
  readonly animations?: readonly PptxAnimationGroup[]
  readonly shapes: readonly PptxVisualShape[]
  readonly notes: string | null
  /** 备注页在 pptx 包内的 XML 路径；无备注页时为 null。 */
  readonly notesPath?: string | null
  /** 按段落保留换行的备注正文（优先取正文占位符）。 */
  readonly notesText?: string
}

export interface PptxVisualDeck {
  readonly cx: number
  readonly cy: number
  /** 演示文稿缺少可用的 sldSz 尺寸声明。 */
  readonly slideSizeMissing?: boolean
  /** sldSz 上的预设页面类型（如 screen4x3）。 */
  readonly slideSizeType?: string
  /** 压缩包内缺少 ppt/presentation.xml。 */
  readonly presentationMissing?: boolean
  /** 演示文稿内全部版式及其母版主题信息。 */
  readonly layouts?: readonly PptxLayoutInfo[]
  readonly slides: readonly PptxVisualSlide[]
}

interface RelTarget {
  readonly target: string
  readonly type: string
  readonly external?: boolean
}

interface ThemeFontFaces {
  readonly latin?: string
  readonly ea?: string
}

interface ThemeFonts {
  readonly major?: ThemeFontFaces
  readonly minor?: ThemeFontFaces
}

interface ColorContext {
  readonly theme: ReadonlyMap<string, string> | null
  readonly clrMap: ReadonlyMap<string, string>
  readonly fonts?: ThemeFonts
}

const DEFAULT_CLR_MAP: ReadonlyMap<string, string> = new Map([
  ['bg1', 'lt1'],
  ['tx1', 'dk1'],
  ['bg2', 'lt2'],
  ['tx2', 'dk2'],
  ['accent1', 'accent1'],
  ['accent2', 'accent2'],
  ['accent3', 'accent3'],
  ['accent4', 'accent4'],
  ['accent5', 'accent5'],
  ['accent6', 'accent6'],
  ['hlink', 'hlink'],
  ['folHlink', 'folHlink'],
])

const DEFAULT_COLOR_CONTEXT: ColorContext = {
  theme: null,
  clrMap: DEFAULT_CLR_MAP,
}

interface RawBox {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
}

function parseXml(xml: string): Document | null {
  return parseOfficeXml(xml)
}

function descendants(root: Element | Document, localName: string): Element[] {
  const all = root.getElementsByTagName('*')
  return Array.from(all).filter((el) => el.localName === localName)
}

function kids(root: Element, localName: string): Element[] {
  return Array.from(root.children).filter((el) => el.localName === localName)
}

function firstKid(root: Element | undefined, localName: string): Element | undefined {
  return root ? kids(root, localName)[0] : undefined
}

function firstDesc(root: Element | undefined, localName: string): Element | undefined {
  return root ? descendants(root, localName)[0] : undefined
}

function numAttr(el: Element | undefined, name: string): number | null {
  const raw = el?.getAttribute(name)
  if (raw === null || raw === undefined || raw === '') return null
  const n = Number(raw)
  return Number.isFinite(n) ? n : null
}

function boolAttr(el: Element | undefined, name: string): boolean {
  const raw = el?.getAttribute(name)
  return raw === '1' || raw === 'true'
}

function relAttr(el: Element | undefined, localName: 'id' | 'embed'): string | null {
  if (!el) return null
  const byNs = Array.from(el.attributes).find(
    (attr) => attr.localName === localName && attr.namespaceURI === R_NS,
  )
  const byPrefixed = Array.from(el.attributes).find((attr) => attr.name === `r:${localName}`)
  return byNs?.value ?? byPrefixed?.value ?? null
}

function shapeHyperlinkOf(
  element: Element,
  rels: ReadonlyMap<string, RelTarget>,
): string | undefined {
  const cNvPr = descendants(element, 'cNvPr')[0]
  if (!cNvPr) return undefined
  const hlink = descendants(cNvPr, 'hlinkClick')[0]
  const rid = relAttr(hlink, 'id')
  if (!rid) return undefined
  const rel = rels.get(rid)
  if (!rel?.external) return undefined
  const target = rel.target.trim()
  return /^(https?:\/\/|mailto:)/i.test(target) ? target : undefined
}

function resolvePart(baseDir: string, target: string): string {
  const out = baseDir.split('/').filter(Boolean)
  for (const part of target.replace(/\\/g, '/').split('/')) {
    if (!part || part === '.') continue
    if (part === '..') {
      out.pop()
      continue
    }
    out.push(part)
  }
  return out.join('/')
}

async function readRels(
  zip: JSZip,
  relPath: string,
  baseDir: string,
): Promise<Map<string, RelTarget>> {
  const map = new Map<string, RelTarget>()
  const file = zip.file(relPath)
  if (!file) return map
  const doc = parseXml(await file.async('string'))
  if (!doc) return map
  for (const rel of descendants(doc.documentElement, 'Relationship')) {
    const id = rel.getAttribute('Id')
    const target = rel.getAttribute('Target')
    const type = rel.getAttribute('Type') ?? ''
    const external = rel.getAttribute('TargetMode') === 'External'
    if (!id || !target) continue
    if (external) {
      map.set(id, { target, type, external: true })
      continue
    }
    map.set(id, { target: resolvePart(baseDir, target), type })
  }
  return map
}

let zipPromise: ReturnType<typeof importZip> | null = null
async function importZip() {
  const mod = await import('jszip')
  return mod.default
}
function loadZip() {
  zipPromise ??= importZip()
  return zipPromise
}

function normalizeHex(value: string | null | undefined): string | undefined {
  if (!value) return undefined
  const hex = value.replace(/^#/, '').trim()
  return /^[0-9a-fA-F]{6}$/.test(hex) ? `#${hex.toUpperCase()}` : undefined
}

function parseThemeColors(doc: Document | null): Map<string, string> {
  const colors = new Map<string, string>()
  if (!doc) return colors
  const scheme = firstDesc(doc.documentElement, 'clrScheme')
  if (!scheme) return colors
  for (const slot of Array.from(scheme.children)) {
    const srgb = normalizeHex(firstKid(slot, 'srgbClr')?.getAttribute('val'))
    const sys = normalizeHex(firstKid(slot, 'sysClr')?.getAttribute('lastClr'))
    const value = srgb ?? sys
    if (value) colors.set(slot.localName, value)
  }
  return colors
}

function parseThemeFonts(doc: Document | null): ThemeFonts {
  if (!doc) return {}
  const scheme = firstDesc(doc.documentElement, 'fontScheme')
  if (!scheme) return {}
  const readFaces = (tag: 'majorFont' | 'minorFont'): ThemeFontFaces | undefined => {
    const node = firstKid(scheme, tag)
    if (!node) return undefined
    const latin = firstKid(node, 'latin')?.getAttribute('typeface')?.trim() || undefined
    const eaAttr = firstKid(node, 'ea')?.getAttribute('typeface')?.trim() || undefined
    const cjkScript = Array.from(node.children)
      .filter((child) => child.localName === 'font')
      .find((child) => ['Hans', 'Hant'].includes(child.getAttribute('script') ?? ''))
      ?.getAttribute('typeface')
      ?.trim()
    const ea = eaAttr ?? (cjkScript || undefined)
    if (!latin && !ea) return undefined
    return { ...(latin ? { latin } : {}), ...(ea ? { ea } : {}) }
  }
  const major = readFaces('majorFont')
  const minor = readFaces('minorFont')
  return { ...(major ? { major } : {}), ...(minor ? { minor } : {}) }
}

/** 解析 `+mj-lt` / `+mn-ea` 一类主题字体引用；未显式指定字体时采用对应主题字体。 */
function resolveThemeTypeface(
  raw: string | null | undefined,
  fonts: ThemeFonts | undefined,
  fallbackKind: 'major' | 'minor',
): string | undefined {
  const value = (raw ?? '').trim()
  if (value.startsWith('+mj-') || value.startsWith('+mn-')) {
    const set = value.startsWith('+mj-') ? fonts?.major : fonts?.minor
    if (!set) return undefined
    return value.endsWith('-ea') ? (set.ea ?? set.latin) : (set.latin ?? set.ea)
  }
  if (value) return value
  const fallback = fallbackKind === 'major' ? fonts?.major : fonts?.minor
  return fallback?.ea ?? fallback?.latin
}

function runTypefaceOf(rPr: Element | undefined): string | undefined {
  if (!rPr) return undefined
  const ea = firstKid(rPr, 'ea')?.getAttribute('typeface')?.trim()
  const latin = firstKid(rPr, 'latin')?.getAttribute('typeface')?.trim()
  return ea || latin || undefined
}

function parseClrMap(doc: Document | null): ReadonlyMap<string, string> {
  const clrMap = doc ? firstDesc(doc.documentElement, 'clrMap') : undefined
  if (!clrMap) return DEFAULT_CLR_MAP
  const map = new Map(DEFAULT_CLR_MAP)
  for (const attr of Array.from(clrMap.attributes)) map.set(attr.name, attr.value)
  return map
}

async function readThemeDoc(zip: JSZip): Promise<Document | null> {
  const candidates = ['ppt/theme/theme1.xml']
  const themeFile = candidates.map((path) => zip.file(path)).find(Boolean)
  if (!themeFile) return null
  return parseXml(await themeFile.async('string'))
}

function schemeColor(
  val: string | null,
  context: ColorContext = DEFAULT_COLOR_CONTEXT,
): string | undefined {
  if (!val) return undefined
  const mapped = context.clrMap.get(val) ?? val
  const themeColor = context.theme?.get(mapped) ?? context.theme?.get(val)
  if (themeColor) return themeColor
  // 主题部件缺失/损坏时的稳定兜底:预览仍要成形,不能因为配色表不见就白屏。
  const palette: Record<string, string> = {
    tx1: '#111827',
    dk1: '#111827',
    tx2: '#374151',
    dk2: '#374151',
    bg1: '#FFFFFF',
    lt1: '#FFFFFF',
    bg2: '#F3F4F6',
    lt2: '#F3F4F6',
    accent1: '#2563EB',
    accent2: '#DC2626',
    accent3: '#16A34A',
    accent4: '#F59E0B',
    accent5: '#7C3AED',
    accent6: '#0891B2',
    hlink: '#2563EB',
    folHlink: '#7C3AED',
  }
  return palette[val]
}

function colorOfFill(
  fill: Element | undefined,
  context: ColorContext = DEFAULT_COLOR_CONTEXT,
): string | undefined {
  if (!fill) return undefined
  const srgb = normalizeHex(firstKid(fill, 'srgbClr')?.getAttribute('val'))
  if (srgb) return srgb
  const sys = normalizeHex(firstKid(fill, 'sysClr')?.getAttribute('lastClr'))
  if (sys) return sys
  const scheme = schemeColor(firstKid(fill, 'schemeClr')?.getAttribute('val') ?? null, context)
  if (scheme) return scheme
  const preset = firstKid(fill, 'prstClr')?.getAttribute('val')
  switch (preset) {
    case 'black':
      return '#000000'
    case 'white':
      return '#FFFFFF'
    case 'red':
      return '#FF0000'
    case 'green':
      return '#008000'
    case 'blue':
      return '#0000FF'
    default:
      return undefined
  }
}

function solidFillOf(
  root: Element | undefined,
  context: ColorContext = DEFAULT_COLOR_CONTEXT,
): string | undefined {
  return colorOfFill(firstKid(root, 'solidFill'), context)
}

function gradientFillCss(
  fill: Element,
  context: ColorContext = DEFAULT_COLOR_CONTEXT,
): string | undefined {
  const stops = kids(fill, 'gsLst').flatMap((list) =>
    kids(list, 'gs').map((stop) => {
      const color = colorOfFill(stop, context)
      const pos = Math.max(0, Math.min(100, (numAttr(stop, 'pos') ?? 0) / 1000))
      return color ? { color, pos } : null
    }),
  )
  const valid = stops.filter((stop): stop is { color: string; pos: number } => stop !== null)
  if (valid.length === 0) return undefined
  valid.sort((a, b) => a.pos - b.pos)
  const colorStops = valid.map((stop) => `${stop.color} ${stop.pos.toFixed(1)}%`).join(', ')
  const lin = firstKid(fill, 'lin')
  if (lin) {
    // DrawingML 的 0° 是左→右,而 CSS 的 0° 是下→上;+90° 做一次坐标系对齐。
    const deg = (numAttr(lin, 'ang') ?? 0) / 60000 + 90
    return `linear-gradient(${Math.round(deg)}deg, ${colorStops})`
  }
  return `radial-gradient(circle, ${colorStops})`
}

async function pictureFillCss(
  blipFill: Element,
  zip: JSZip | undefined,
  rels: Map<string, RelTarget> | undefined,
): Promise<string | undefined> {
  if (!zip || !rels) return undefined
  const embed = relAttr(firstDesc(blipFill, 'blip'), 'embed')
  if (!embed) return undefined
  const rel = rels.get(embed)
  if (!rel) return undefined
  const file = zip.file(rel.target)
  if (!file) return undefined
  const base64 = await file.async('base64')
  return `url("data:${mimeOfPath(rel.target)};base64,${base64}") center / cover no-repeat`
}

/** 形状填充 → 可直接放进 CSS `background` 的值(solid / gradient / picture / transparent)。 */
async function fillOf(
  root: Element | undefined,
  context: ColorContext = DEFAULT_COLOR_CONTEXT,
  zip?: JSZip,
  rels?: Map<string, RelTarget>,
): Promise<string | undefined> {
  if (!root) return undefined
  const solid = solidFillOf(root, context)
  if (solid) return solid
  const gradient = firstKid(root, 'gradFill')
  if (gradient) {
    const css = gradientFillCss(gradient, context)
    if (css) return css
  }
  const picture = firstKid(root, 'blipFill')
  if (picture) {
    const css = await pictureFillCss(picture, zip, rels)
    if (css) return css
  }
  return firstKid(root, 'noFill') ? 'transparent' : undefined
}

function isDark(hex: string | undefined): boolean {
  if (!hex) return false
  const value = hex.replace('#', '')
  if (value.length !== 6) return false
  const r = parseInt(value.slice(0, 2), 16)
  const g = parseInt(value.slice(2, 4), 16)
  const b = parseInt(value.slice(4, 6), 16)
  return (r * 299 + g * 587 + b * 114) / 1000 < 132
}

function readBackground(
  doc: Document | null,
  context: ColorContext = DEFAULT_COLOR_CONTEXT,
): string | undefined {
  if (!doc) return undefined
  const cSld = descendants(doc.documentElement, 'cSld')[0]
  const bg = firstKid(cSld, 'bg')
  const bgPr = firstKid(bg, 'bgPr')
  return solidFillOf(bgPr, context)
}

async function readBackgroundImage(
  doc: Document | null,
  zip: JSZip,
  rels: Map<string, RelTarget>,
): Promise<string | undefined> {
  if (!doc) return undefined
  const cSld = descendants(doc.documentElement, 'cSld')[0]
  const bg = firstKid(cSld, 'bg')
  const bgPr = firstKid(bg, 'bgPr')
  const blip = firstDesc(bgPr, 'blip')
  const embed = relAttr(blip, 'embed')
  if (!embed) return undefined
  const rel = rels.get(embed)
  if (!rel) return undefined
  const file = zip.file(rel.target)
  if (!file) return undefined
  const base64 = await file.async('base64')
  return `url("data:${mimeOfPath(rel.target)};base64,${base64}")`
}

function readBox(el: Element | undefined): RawBox | null {
  const xfrm = firstDesc(el, 'xfrm')
  const off = firstKid(xfrm, 'off')
  const ext = firstKid(xfrm, 'ext')
  const x = numAttr(off, 'x')
  const y = numAttr(off, 'y')
  const w = numAttr(ext, 'cx')
  const h = numAttr(ext, 'cy')
  if (x === null || y === null || w === null || h === null || w <= 0 || h <= 0) return null
  return { x, y, w, h }
}

function rotationOf(el: Element | undefined): number | undefined {
  const rot = numAttr(firstDesc(el, 'xfrm'), 'rot')
  return rot === null ? undefined : rot / 60000
}

function flipOf(el: Element | undefined): { flipH?: boolean; flipV?: boolean } {
  const xfrm = firstDesc(el, 'xfrm')
  const enabled = (name: string) => {
    const value = xfrm?.getAttribute(name)
    return value === '1' || value === 'true'
  }
  return {
    ...(enabled('flipH') ? { flipH: true } : {}),
    ...(enabled('flipV') ? { flipV: true } : {}),
  }
}

function toBox(raw: RawBox, cx: number, cy: number): PptxBox | null {
  if (cx <= 0 || cy <= 0) return null
  const w = raw.w / cx
  const h = raw.h / cy
  if (w <= 0 || h <= 0) return null
  return {
    x: raw.x / cx,
    y: raw.y / cy,
    w,
    h,
  }
}

function placeholderKey(sp: Element): string | null {
  const ph = firstDesc(sp, 'ph')
  if (!ph) return null
  return `${ph.getAttribute('type') ?? 'body'}:${ph.getAttribute('idx') ?? '0'}`
}

function defaultPtFor(phType: string | null): number {
  switch (phType) {
    case 'title':
    case 'ctrTitle':
      return 40
    case 'subTitle':
      return 24
    case 'ftr':
    case 'sldNum':
    case 'dt':
      return 12
    default:
      return 18
  }
}

function heuristicBox(phType: string | null, idx: string): PptxBox | null {
  switch (phType) {
    case 'title':
    case 'ctrTitle':
      return { x: 0.07, y: 0.06, w: 0.86, h: 0.18 }
    case 'subTitle':
      return { x: 0.12, y: 0.62, w: 0.76, h: 0.18 }
    case 'body':
    case 'obj':
      return { x: 0.08, y: 0.27 + Math.max(0, Number(idx) || 0) * 0.03, w: 0.84, h: 0.58 }
    default:
      return null
  }
}

function firstRunSize(root: Element): number | null {
  const rPr = descendants(root, 'rPr')[0]
  const sz = numAttr(rPr, 'sz')
  return sz && sz > 0 ? sz / 100 : null
}

function parseParagraphs(
  root: Element,
  defaultPt: number,
  context: ColorContext = DEFAULT_COLOR_CONTEXT,
  fallbackFontKind: 'major' | 'minor' = 'minor',
): PptxParagraph[] {
  const txBody = firstDesc(root, 'txBody')
  if (!txBody) return []
  const paragraphs: PptxParagraph[] = []
  for (const p of kids(txBody, 'p')) {
    const pPr = firstKid(p, 'pPr')
    const alignRaw = pPr?.getAttribute('algn')
    const align: PptxParagraph['align'] =
      alignRaw === 'ctr'
        ? 'center'
        : alignRaw === 'r'
          ? 'right'
          : alignRaw === 'just'
            ? 'justify'
            : 'left'
    const buChar = firstDesc(p, 'buChar')?.getAttribute('char')
    const bulletStyle: PptxBulletStyle = buChar
      ? ['•', '●', '·', '▪'].includes(buChar)
        ? 'dot'
        : 'dash'
      : firstDesc(p, 'buAutoNum')
        ? 'dot'
        : 'none'
    const bullet = bulletStyle === 'none' ? null : `${buChar ?? '•'} `
    const lnSpc = pPr ? firstKid(pPr, 'lnSpc') : undefined
    const lnPctRaw = lnSpc ? numAttr(firstDesc(lnSpc, 'spcPct'), 'val') : null
    const lineSpacing =
      lnPctRaw !== null && lnPctRaw > 0
        ? Math.max(50, Math.min(400, Math.round(lnPctRaw / 1000)))
        : 100
    const runs: PptxRun[] = []
    for (const child of Array.from(p.children)) {
      if (child.localName === 'br') {
        runs.push({
          text: '\n',
          sizePt: defaultPt,
          bold: false,
          italic: false,
          underline: false,
        })
        continue
      }
      if (child.localName !== 'r' && child.localName !== 'fld') continue
      const text = descendants(child, 't')
        .map((t) => t.textContent ?? '')
        .join('')
      if (!text) continue
      const rPr = firstKid(child, 'rPr')
      const size = numAttr(rPr, 'sz')
      const highlightEl = firstDesc(rPr, 'highlight')
      const highlight = highlightEl ? colorOfFill(highlightEl, context) : undefined
      const fontFamily =
        resolveThemeTypeface(runTypefaceOf(rPr), context.fonts, fallbackFontKind) ?? ''
      const spacingRaw = numAttr(rPr, 'spc')
      const letterSpacingPt =
        spacingRaw !== null && Number.isFinite(spacingRaw) ? spacingRaw / 100 : 0
      runs.push({
        text,
        sizePt: size && size > 0 ? size / 100 : defaultPt,
        bold: boolAttr(rPr, 'b'),
        italic: boolAttr(rPr, 'i'),
        underline: (() => {
          const u = rPr?.getAttribute('u')
          return !!u && u !== 'none'
        })(),
        strike: (() => {
          const strike = rPr?.getAttribute('strike')
          return !!strike && strike !== 'noStrike'
        })(),
        ...(fontFamily ? { fontFamily } : {}),
        ...(letterSpacingPt !== 0 ? { letterSpacingPt } : {}),
        color: solidFillOf(rPr, context),
        ...(highlight ? { highlight } : {}),
      })
    }
    if (runs.length > 0) paragraphs.push({ align, bullet, bulletStyle, lineSpacing, runs })
  }
  return paragraphs
}

function lineStyle(
  spPr: Element | undefined,
  context: ColorContext = DEFAULT_COLOR_CONTEXT,
): Pick<PptxTextShape, 'line' | 'lineWidth'> {
  const ln = firstKid(spPr, 'ln')
  const color = solidFillOf(ln, context)
  if (!color) return {}
  const w = numAttr(ln, 'w') ?? 12700
  return { line: color, lineWidth: Math.max(1, Math.round(w / 12700)) }
}

function lineDashOf(spPr: Element | undefined): PptxShapeLineDash | undefined {
  const value = firstDesc(firstKid(spPr, 'ln'), 'prstDash')?.getAttribute('val')
  switch (value) {
    case 'dash':
    case 'lgDash':
    case 'sysDash':
      return 'dash'
    case 'dot':
    case 'sysDot':
      return 'dot'
    case 'dashDot':
    case 'lgDashDot':
    case 'sysDashDot':
    case 'sysDashDotDot':
      return 'dashDot'
    default:
      return undefined
  }
}

function lineEndOf(spPr: Element | undefined, tag: 'headEnd' | 'tailEnd'): PptxLineEnd | undefined {
  const value = firstKid(firstKid(spPr, 'ln'), tag)?.getAttribute('type')
  if (value === 'arrow') return 'arrow'
  if (value === 'triangle' || value === 'stealth') return 'triangle'
  if (value === 'oval' || value === 'diamond') return 'dot'
  return undefined
}

function shapeGradientOf(
  spPr: Element | undefined,
  context: ColorContext = DEFAULT_COLOR_CONTEXT,
): PptxShapeGradient | undefined {
  const grad = firstKid(spPr, 'gradFill')
  if (!grad) return undefined
  const stops = kids(grad, 'gsLst')
    .flatMap((list) =>
      kids(list, 'gs').map((stop) => {
        const color = colorOfFill(stop, context)
        const pos = Math.max(0, Math.min(100000, numAttr(stop, 'pos') ?? 0))
        return color ? { color, pos } : null
      }),
    )
    .filter((stop): stop is { color: string; pos: number } => stop !== null)
    .sort((a, b) => a.pos - b.pos)
  const first = stops[0]
  if (!first) return undefined
  const last = stops[stops.length - 1] ?? first
  const lin = firstKid(grad, 'lin')
  const rawAngle = lin ? (numAttr(lin, 'ang') ?? 0) / 60000 : 90
  const angle = ((Math.round(rawAngle) % 360) + 360) % 360
  return { from: first.color, to: last.color, angle }
}

function shapeOpacity(spPr: Element | undefined): number | undefined {
  if (!spPr) return undefined
  const solid = firstKid(spPr, 'solidFill') ?? firstKid(firstKid(spPr, 'ln'), 'solidFill')
  const alpha = numAttr(firstDesc(solid, 'alpha'), 'val')
  if (alpha === null || alpha >= 100000) return undefined
  return Math.max(0, Math.min(100, Math.round(alpha / 1000)))
}

function shapeShadow(spPr: Element | undefined): boolean | undefined {
  if (!firstKid(firstKid(spPr, 'effectLst'), 'outerShdw')) return undefined
  return true
}

function shapeRadius(spPr: Element | undefined): number | string | undefined {
  const preset = firstDesc(spPr, 'prstGeom')?.getAttribute('prst')
  if (preset === 'ellipse') return '50%'
  if (preset === 'roundRect') return 10
  return undefined
}

/** PPTX 自带的形状名(通常为“标题 1”“文本框 2”等),用于稳定批注锚点。 */
function shapeName(el: Element): string | undefined {
  const name = firstDesc(el, 'cNvPr')?.getAttribute('name')?.trim()
  return name || undefined
}

function shapeIdOf(el: Element): string | undefined {
  const id = firstDesc(el, 'cNvPr')?.getAttribute('id')?.trim()
  return id || undefined
}

function parseRichRuns(sp: Element): PptxRichRun[] {
  const txBody = firstDesc(sp, 'txBody')
  if (!txBody) return []
  const out: PptxRichRun[] = []
  const paragraphs = descendants(txBody, 'p')
  for (let paragraphIndex = 0; paragraphIndex < paragraphs.length; paragraphIndex += 1) {
    const paragraph = paragraphs[paragraphIndex]!
    let runIndex = -1
    for (const run of descendants(paragraph, 'r')) {
      const t = firstDesc(run, 't')
      if (!t) continue
      runIndex += 1
      const rPr = firstDesc(run, 'rPr')
      const explicit: {
        fontSizePt?: number
        bold?: boolean
        italic?: boolean
        underline?: boolean
        color?: string
        fontFace?: string
      } = {}
      if (rPr) {
        const szRaw = rPr.getAttribute('sz')
        if (szRaw && /^[0-9]+$/.test(szRaw)) {
          const fontSizePt = Number(szRaw) / 100
          if (fontSizePt && Number.isFinite(fontSizePt)) explicit.fontSizePt = fontSizePt
        }
        const boolAttrOf = (name: string): boolean | undefined => {
          const raw = rPr.getAttribute(name)
          if (raw === null) return undefined
          return raw === '1' || raw === 'true'
        }
        const bold = boolAttrOf('b')
        if (bold !== undefined) explicit.bold = bold
        const italic = boolAttrOf('i')
        if (italic !== undefined) explicit.italic = italic
        const uRaw = rPr.getAttribute('u')
        if (uRaw !== null) explicit.underline = uRaw !== 'none'
        const color = firstDesc(rPr, 'srgbClr')?.getAttribute('val')
        if (color && /^[0-9A-Fa-f]{6}$/.test(color)) explicit.color = color.toUpperCase()
        const faceEl = Array.from(rPr.getElementsByTagName('*')).find(
          (el) => el.localName === 'latin' || el.localName === 'ea',
        )
        const face = faceEl?.getAttribute('typeface')
        if (face) explicit.fontFace = face
      }
      out.push({
        paragraphIndex,
        runIndex,
        text: t.textContent ?? '',
        explicit,
      })
    }
  }
  return out
}

async function parseTextShape(
  sp: Element,
  layoutPlaceholders: Map<string, { box: RawBox; fontSize: number | null }>,
  cx: number,
  cy: number,
  context: ColorContext = DEFAULT_COLOR_CONTEXT,
  zip?: JSZip,
  rels?: Map<string, RelTarget>,
): Promise<PptxTextShape | null> {
  const spPr = firstKid(sp, 'spPr')
  const ph = firstDesc(sp, 'ph')
  // `<p:ph idx="N"/>` 省略 type 时按 OOXML 默认语义就是 body,不能当无类型丢掉。
  const phType = ph ? (ph.getAttribute('type') ?? 'body') : null
  const phKey = placeholderKey(sp)
  const inherited = phKey ? layoutPlaceholders.get(phKey) : undefined
  const raw = readBox(spPr) ?? inherited?.box ?? null
  const box = raw ? toBox(raw, cx, cy) : heuristicBox(phType, ph?.getAttribute('idx') ?? '0')
  if (!box) return null
  const defaultPt = firstRunSize(sp) ?? inherited?.fontSize ?? defaultPtFor(phType)
  const fallbackFontKind = phType === 'title' || phType === 'ctrTitle' ? 'major' : 'minor'
  const paragraphs = parseParagraphs(sp, defaultPt, context, fallbackFontKind)
  if (paragraphs.length === 0) return null
  const richRuns = parseRichRuns(sp)
  const fill = await fillOf(spPr, context, zip, rels)
  const bodyPr = firstDesc(sp, 'bodyPr')
  const anchor = bodyPr?.getAttribute('anchor')
  const autoFitChild = bodyPr
    ? Array.from(bodyPr.children).find((child) =>
        ['normAutofit', 'spAutoFit', 'noAutofit'].includes(child.localName),
      )
    : undefined
  const autoFit: PptxTextAutoFit | undefined =
    autoFitChild?.localName === 'normAutofit'
      ? 'shrink'
      : autoFitChild?.localName === 'spAutoFit'
        ? 'shape'
        : autoFitChild?.localName === 'noAutofit'
          ? 'none'
          : undefined
  return {
    kind: 'text',
    ...box,
    name: shapeName(sp),
    rotation: rotationOf(spPr),
    paragraphs,
    ...(richRuns.length > 0 ? { richRuns } : {}),
    fill,
    ...lineStyle(spPr, context),
    radius: shapeRadius(spPr),
    alignY: anchor === 'ctr' ? 'center' : anchor === 'b' ? 'bottom' : 'top',
    color: isDark(fill) ? '#f8fafc' : '#111827',
    ...(autoFit ? { autoFit } : {}),
  }
}

function normalizeShapePreset(value: string | null | undefined): PptxShapePreset {
  switch (value) {
    case 'roundRect':
      return 'roundRect'
    case 'ellipse':
      return 'ellipse'
    case 'rightArrow':
      return 'rightArrow'
    case 'leftArrow':
      return 'leftArrow'
    case 'downArrow':
      return 'downArrow'
    case 'triangle':
      return 'triangle'
    case 'diamond':
      return 'diamond'
    case 'star5':
      return 'star5'
    case 'line':
    case 'straightConnector1':
      return 'line'
    default:
      return 'rect'
  }
}

async function parseBasicShape(
  sp: Element,
  cx: number,
  cy: number,
  context: ColorContext = DEFAULT_COLOR_CONTEXT,
  zip?: JSZip,
  rels?: Map<string, RelTarget>,
): Promise<PptxBasicShape | null> {
  // 带文本体的空文本框仍属于文本框，不能因为暂无文字就回落成基础形状。
  if (firstKid(sp, 'txBody')) return null
  const spPr = firstKid(sp, 'spPr')
  const raw = readBox(spPr)
  const box = raw ? toBox(raw, cx, cy) : null
  if (!box) return null
  const preset = normalizeShapePreset(firstDesc(spPr, 'prstGeom')?.getAttribute('prst'))
  const fill = await fillOf(spPr, context, zip, rels)
  const fillGradient = shapeGradientOf(spPr, context)
  return {
    kind: 'shape',
    ...box,
    name: shapeName(sp),
    rotation: rotationOf(spPr),
    ...flipOf(spPr),
    preset,
    fill,
    ...(fillGradient ? { fillGradient } : {}),
    ...lineStyle(spPr, context),
    ...(lineDashOf(spPr) ? { lineDash: lineDashOf(spPr) } : {}),
    ...(lineEndOf(spPr, 'headEnd') ? { lineHead: lineEndOf(spPr, 'headEnd') } : {}),
    ...(lineEndOf(spPr, 'tailEnd') ? { lineTail: lineEndOf(spPr, 'tailEnd') } : {}),
    ...(shapeOpacity(spPr) !== undefined ? { opacity: shapeOpacity(spPr) } : {}),
    ...(shapeShadow(spPr) ? { shadow: true } : {}),
  }
}

function mimeOfPath(path: string): string {
  return imageMimeOfFile(path, 'image/png')
}

function imageCropOf(pic: Element): PptxImageCrop | undefined {
  const rect = firstDesc(pic, 'srcRect')
  if (!rect) return undefined
  const read = (name: string): number => {
    const raw = Number.parseFloat(rect.getAttribute(name) ?? '0')
    return Number.isFinite(raw) ? Math.min(0.99, Math.max(0, raw / 100000)) : 0
  }
  const crop = {
    left: Math.round(read('l') * 10000) / 10000,
    top: Math.round(read('t') * 10000) / 10000,
    right: Math.round(read('r') * 10000) / 10000,
    bottom: Math.round(read('b') * 10000) / 10000,
  }
  if (crop.left + crop.right >= 0.99) crop.left = 0
  if (crop.top + crop.bottom >= 0.99) crop.top = 0
  return crop.left || crop.top || crop.right || crop.bottom ? crop : undefined
}

async function parsePictureShape(
  zip: JSZip,
  pic: Element,
  rels: Map<string, RelTarget>,
  cx: number,
  cy: number,
): Promise<PptxImageShape | null> {
  const raw = readBox(pic)
  const box = raw ? toBox(raw, cx, cy) : null
  if (!box) return null
  const blip = firstDesc(pic, 'blip')
  const embed = relAttr(blip, 'embed')
  if (!embed) return null
  const rel = rels.get(embed)
  if (!rel) return null
  const file = zip.file(rel.target)
  if (!file) return null
  const base64 = await file.async('base64')
  const crop = imageCropOf(pic)
  return {
    kind: 'image',
    ...box,
    name: shapeName(pic),
    rotation: rotationOf(pic),
    ...(crop ? { crop } : {}),
    src: `data:${mimeOfPath(rel.target)};base64,${base64}`,
    mediaPath: rel.target,
  }
}

function normalizeTableCellText(tc: Element): string {
  const txBody = firstDesc(tc, 'txBody') ?? tc
  const paragraphs = kids(txBody, 'p')
  if (paragraphs.length === 0) {
    return descendants(tc, 't')
      .map((t) => t.textContent ?? '')
      .join('')
  }
  return paragraphs
    .map((paragraph) => {
      let text = ''
      for (const child of Array.from(paragraph.children)) {
        if (child.localName === 'r' || child.localName === 'fld') {
          text += descendants(child, 't')
            .map((t) => t.textContent ?? '')
            .join('')
        } else if (child.localName === 'br') {
          text += '\n'
        }
      }
      return text
    })
    .join('\n')
}

function parseTableCellStyle(
  tc: Element,
  context: ColorContext = DEFAULT_COLOR_CONTEXT,
): PptxTableCellStyle {
  const txBody = firstDesc(tc, 'txBody')
  const paragraph = txBody ? firstKid(txBody, 'p') : undefined
  const pPr = paragraph ? firstKid(paragraph, 'pPr') : undefined
  const alignRaw = pPr?.getAttribute('algn')
  const align: PptxTableCellStyle['align'] =
    alignRaw === 'ctr'
      ? 'center'
      : alignRaw === 'r'
        ? 'right'
        : alignRaw === 'just'
          ? 'justify'
          : 'left'
  const run = paragraph ? (firstKid(paragraph, 'r') ?? firstKid(paragraph, 'fld')) : undefined
  const rPr = run ? firstKid(run, 'rPr') : paragraph ? firstKid(paragraph, 'endParaRPr') : undefined
  const sz = numAttr(rPr, 'sz')
  const u = rPr?.getAttribute('u')
  const tcPr = firstKid(tc, 'tcPr')
  const fill = colorOfFill(firstKid(tcPr, 'solidFill'), context) ?? null
  const borderLine = ['lnL', 'lnR', 'lnT', 'lnB']
    .map((name) => firstKid(tcPr, name))
    .find((node): node is Element => !!node)
  let borderWidthPt: number | null = null
  let borderColor: string | null = null
  if (borderLine) {
    const color = colorOfFill(firstKid(borderLine, 'solidFill'), context)
    if (color) {
      const w = numAttr(borderLine, 'w')
      borderWidthPt = w && w > 0 ? Math.round((w / 12700) * 100) / 100 : 1
      borderColor = color
    } else {
      borderWidthPt = 0
    }
  }
  const strikeRaw = rPr?.getAttribute('strike')
  const highlightEl = firstDesc(rPr, 'highlight')
  const highlight = highlightEl ? colorOfFill(highlightEl, context) : undefined
  const fontFamily = resolveThemeTypeface(runTypefaceOf(rPr), context.fonts, 'minor') ?? ''
  const spacingRaw = numAttr(rPr, 'spc')
  const letterSpacingPt = spacingRaw !== null && Number.isFinite(spacingRaw) ? spacingRaw / 100 : 0
  return {
    fontSizePt: sz && sz > 0 ? sz / 100 : DEFAULT_PPTX_TABLE_CELL_STYLE.fontSizePt,
    bold: boolAttr(rPr, 'b'),
    italic: boolAttr(rPr, 'i'),
    underline: !!u && u !== 'none',
    ...(strikeRaw && strikeRaw !== 'noStrike' ? { strike: true } : {}),
    ...(highlight ? { highlight } : {}),
    ...(fontFamily ? { fontFamily } : {}),
    ...(letterSpacingPt !== 0 ? { letterSpacingPt } : {}),
    color: solidFillOf(rPr, context) ?? DEFAULT_PPTX_TABLE_CELL_STYLE.color,
    align,
    fill,
    borderWidthPt,
    borderColor,
  }
}

function parseTableShape(
  frame: Element,
  cx: number,
  cy: number,
  context: ColorContext = DEFAULT_COLOR_CONTEXT,
): PptxTableShape | null {
  const raw = readBox(frame)
  const box = raw ? toBox(raw, cx, cy) : null
  if (!box) return null
  const table = firstDesc(frame, 'tbl')
  if (!table) return null
  const tableRows = kids(table, 'tr')
  const rows = tableRows.map((tr) =>
    kids(tr, 'tc').map((tc) =>
      descendants(tc, 't')
        .map((t) => t.textContent ?? '')
        .join(' '),
    ),
  )
  const cellTexts = tableRows.map((tr) => kids(tr, 'tc').map(normalizeTableCellText))
  const cellStyles = tableRows.map((tr) =>
    kids(tr, 'tc').map((tc) => parseTableCellStyle(tc, context)),
  )
  const merges: PptxTableMerge[] = []
  tableRows.forEach((tr, row) => {
    kids(tr, 'tc').forEach((tc, col) => {
      const rowSpan = Math.max(1, Math.round(numAttr(tc, 'rowSpan') ?? 1))
      const colSpan = Math.max(1, Math.round(numAttr(tc, 'gridSpan') ?? 1))
      if (rowSpan > 1 || colSpan > 1) merges.push({ row, col, rowSpan, colSpan })
    })
  })
  const grid = firstKid(table, 'tblGrid')
  const rawColumnWidths = grid ? kids(grid, 'gridCol').map((col) => numAttr(col, 'w') ?? 0) : []
  const columnWidths =
    rawColumnWidths.length > 0 && rawColumnWidths.every((width) => width > 0)
      ? rawColumnWidths
      : undefined
  const rawRowHeights = tableRows.map((tr) => numAttr(tr, 'h') ?? 0)
  const rowHeights =
    rawRowHeights.length > 0 && rawRowHeights.every((height) => height > 0)
      ? rawRowHeights
      : undefined
  if (rows.length === 0) return null
  return {
    kind: 'table',
    ...box,
    name: shapeName(frame),
    rotation: rotationOf(frame),
    rows,
    cellTexts,
    cellStyles,
    ...(columnWidths ? { columnWidths } : {}),
    ...(rowHeights ? { rowHeights } : {}),
    ...(merges.length > 0 ? { merges } : {}),
  }
}

async function parseChartShape(
  frame: Element,
  cx: number,
  cy: number,
  zip: JSZip,
  rels: ReadonlyMap<string, RelTarget>,
): Promise<PptxChartShape | null> {
  const raw = readBox(frame)
  const box = raw ? toBox(raw, cx, cy) : null
  if (!box) return null
  const chartRef = firstDesc(frame, 'chart')
  if (!chartRef) return null
  const rid = relAttr(chartRef, 'id')
  if (!rid) return null
  const rel = rels.get(rid)
  if (!rel || rel.external) return null
  const chartPath = rel.target.replace(/^\//, '')
  if (!/^ppt\/charts\/[^/]+\.xml$/i.test(chartPath)) return null
  const file = zip.file(chartPath)
  if (!file) return null
  let xml = ''
  try {
    xml = await file.async('string')
  } catch {
    return null
  }
  const data = parsePptxChartXml(xml)
  if (!data) return null
  return {
    kind: 'chart',
    ...box,
    name: shapeName(frame),
    rotation: rotationOf(frame),
    chartPath,
    data,
  }
}

async function parseDiagramShape(
  frame: Element,
  cx: number,
  cy: number,
  zip: JSZip,
  rels: ReadonlyMap<string, RelTarget>,
): Promise<PptxDiagramShape | null> {
  const raw = readBox(frame)
  const box = raw ? toBox(raw, cx, cy) : null
  if (!box) return null
  const relIds = firstDesc(frame, 'relIds')
  if (!relIds) return null
  const dmRid =
    Array.from(relIds.attributes).find(
      (attr) => attr.localName === 'dm' || attr.name === 'r:dm' || attr.name === 'dm',
    )?.value ??
    relIds.getAttributeNS(R_NS, 'dm') ??
    relIds.getAttribute('r:dm') ??
    null
  if (!dmRid) return null
  const rel = rels.get(dmRid)
  if (!rel || rel.external) return null
  const diagramPath = rel.target.replace(/^\//, '')
  const file = zip.file(diagramPath)
  if (!file) return null
  let doc: Document | null = null
  try {
    doc = parseXml(await file.async('string'))
  } catch {
    return null
  }
  if (!doc) return null
  const leafTexts = (root: Element): string[] =>
    descendants(root, 't')
      .filter((node) => node.children.length === 0)
      .map((node) => (node.textContent ?? '').trim())
      .filter(Boolean)
  const items: string[] = []
  for (const point of descendants(doc.documentElement, 'pt')) {
    const type = point.getAttribute('type') ?? ''
    if (type && type !== 'node') continue
    const text = leafTexts(point).join(' ')
    if (text) items.push(text)
  }
  if (items.length === 0) items.push(...leafTexts(doc.documentElement))
  if (items.length === 0) return null
  return {
    kind: 'diagram',
    ...box,
    name: shapeName(frame),
    rotation: rotationOf(frame),
    diagramPath,
    items,
  }
}

function allowsMasterShapes(doc: Document | null): boolean {
  if (!doc) return true
  const value = doc.documentElement.getAttribute('showMasterSp')
  return value !== '0' && value !== 'false'
}

/** 把母版/版式中的装饰形状与图片放到幻灯片自身形状之前，占位符只提供版式不参与展示。 */
async function appendInheritedShapes(
  shapes: PptxVisualShape[],
  doc: Document | null,
  rels: Map<string, RelTarget>,
  colorContext: ColorContext,
  zip: JSZip,
  cx: number,
  cy: number,
): Promise<void> {
  if (!doc) return
  const noPlaceholders = new Map<string, { box: RawBox; fontSize: number | null }>()
  for (const sp of descendants(doc.documentElement, 'sp')) {
    if (placeholderKey(sp)) continue
    const textShape = await parseTextShape(sp, noPlaceholders, cx, cy, colorContext, zip, rels)
    const shape = textShape ?? (await parseBasicShape(sp, cx, cy, colorContext, zip, rels))
    if (shape) shapes.push(shape)
  }
  for (const pic of descendants(doc.documentElement, 'pic')) {
    const shape = await parsePictureShape(zip, pic, rels, cx, cy)
    if (shape) shapes.push(shape)
  }
}

function parseSlideTransition(slideDoc: Document): PptxSlideTransition | null {
  const transition = kids(slideDoc.documentElement, 'transition')[0]
  if (!transition) return null
  const effects: readonly PptxSlideTransitionEffect[] = ['fade', 'push', 'wipe', 'cut']
  const effect = effects.find((name) => kids(transition, name).length > 0)
  const rawSpeed = transition.getAttribute('spd')
  const speed: PptxSlideTransitionSpeed =
    rawSpeed === 'slow' || rawSpeed === 'fast' ? rawSpeed : 'med'
  const rawAdvance = Number(transition.getAttribute('advTm'))
  const advanceMs =
    Number.isFinite(rawAdvance) && rawAdvance > 0 ? Math.round(rawAdvance) : undefined
  if (!effect) {
    return advanceMs ? { effect: 'cut', speed, advanceMs } : null
  }
  return advanceMs ? { effect, speed, advanceMs } : { effect, speed }
}

function animationEffectOf(cTn: Element): PptxAnimationEffect {
  const presetClass = cTn.getAttribute('presetClass') ?? ''
  const presetId = Number(cTn.getAttribute('presetID') ?? '')
  const animEffect = descendants(cTn, 'animEffect')[0]
  const filter = (animEffect?.getAttribute('filter') ?? '').toLowerCase()
  if (presetClass === 'emph') return 'pulse'
  if (presetClass === 'exit') {
    if (filter.includes('zoom')) return 'zoom-out'
    if (filter.includes('wipe')) return 'wipe-out'
    if (filter.includes('slide') || filter.includes('fly')) return 'fly-out'
    if (filter.includes('fade') || presetId === 10) return 'fade-out'
    if (presetId === 1 || !animEffect) return 'disappear'
    return 'fade-out'
  }
  if (filter.includes('zoom') || presetId === 23) return 'zoom-in'
  if (filter.includes('wipe') || presetId === 22) return 'wipe-in'
  if (filter.includes('slide') || filter.includes('fly') || presetId === 2) return 'fly-in'
  if (filter.includes('fade') || presetId === 10) return 'fade-in'
  if (presetId === 1 && !animEffect) return 'appear'
  return 'fade-in'
}

function animationDurationOf(cTn: Element): number {
  for (const node of [cTn, ...descendants(cTn, 'cTn')]) {
    const raw = numAttr(node, 'dur')
    if (raw !== null && raw > 0) return Math.min(10000, Math.round(raw))
  }
  return 500
}

function animationDelayOf(cTn: Element): number {
  for (const cond of descendants(cTn, 'cond')) {
    const raw = cond.getAttribute('delay')
    if (!raw || raw === 'indefinite') continue
    const value = Number(raw)
    if (Number.isFinite(value) && value >= 0) return Math.min(60000, Math.round(value))
  }
  return 0
}

function animationTriggerOf(cTn: Element): PptxAnimationTrigger {
  const nodeType = cTn.getAttribute('nodeType') ?? ''
  if (nodeType === 'clickEffect') return 'click'
  if (nodeType === 'withEffect' || nodeType === 'withGroup') return 'with'
  if (nodeType === 'afterEffect' || nodeType === 'afterGroup') return 'after'
  let cursor: Element | null = cTn
  while (cursor) {
    const ownList = firstKid(cursor, 'stCondLst')
    const delay = ownList ? kids(ownList, 'cond')[0]?.getAttribute('delay') : undefined
    if (delay === 'indefinite') return 'click'
    cursor = cursor.parentElement
  }
  return 'with'
}

function parseSlideAnimations(
  slideDoc: Document,
  shapes: readonly PptxVisualShape[],
): PptxAnimationGroup[] {
  const timing = firstDesc(slideDoc.documentElement, 'timing')
  if (!timing) return []
  const indexByShapeId = new Map<string, number>()
  shapes.forEach((shape, index) => {
    if (shape.shapeId) indexByShapeId.set(shape.shapeId, index)
  })
  if (indexByShapeId.size === 0) return []
  const groups: Array<{ steps: PptxAnimationStep[] }> = []
  for (const cTn of descendants(timing, 'cTn')) {
    const presetClass = cTn.getAttribute('presetClass') ?? ''
    if (presetClass !== 'entr' && presetClass !== 'exit' && presetClass !== 'emph') continue
    const spids = Array.from(
      new Set(
        descendants(cTn, 'spTgt')
          .map((target) => target.getAttribute('spid')?.trim() ?? '')
          .filter(Boolean),
      ),
    )
    const shapeIndexes = spids
      .map((spid) => indexByShapeId.get(spid))
      .filter((index): index is number => index !== undefined)
    if (shapeIndexes.length === 0) continue
    const trigger = animationTriggerOf(cTn)
    const step: PptxAnimationStep = {
      trigger,
      effect: animationEffectOf(cTn),
      shapeIndexes: Array.from(new Set(shapeIndexes)),
      durationMs: animationDurationOf(cTn),
      delayMs: animationDelayOf(cTn),
    }
    if (trigger === 'click' || groups.length === 0) groups.push({ steps: [step] })
    else groups[groups.length - 1]?.steps.push(step)
  }
  return groups.filter((group) => group.steps.length > 0).map((group) => ({ steps: group.steps }))
}

const XP = '(?:[A-Za-z0-9_]+:)?'
export const PPTX_TIMELINE_PRESET: Record<PptxTimelineEffect, { id: number; cls: string }> = {
  appear: { id: 1, cls: 'entr' },
  flyIn: { id: 2, cls: 'entr' },
  spin: { id: 8, cls: 'emph' },
  fade: { id: 10, cls: 'entr' },
  wipe: { id: 22, cls: 'entr' },
  zoom: { id: 23, cls: 'entr' },
  floatIn: { id: 42, cls: 'entr' },
  dissolve: { id: 9, cls: 'entr' },
  wheel: { id: 21, cls: 'entr' },
  bounce: { id: 26, cls: 'entr' },
  path: { id: 1, cls: 'path' },
}

function timelineEffectOfPreset(id: number, cls?: string): PptxTimelineEffect | null {
  const entries = Object.entries(PPTX_TIMELINE_PRESET) as [
    PptxTimelineEffect,
    { id: number; cls: string },
  ][]
  for (const [effect, preset] of entries) {
    if (preset.id === id && (!cls || preset.cls === cls)) return effect
  }
  if (cls) return null
  for (const [effect, preset] of entries) {
    if (preset.id === id) return effect
  }
  return null
}

function timelineTriggerOf(nodeType: string): PptxTimelineTrigger {
  if (nodeType === 'withEffect') return 'withPrevious'
  if (nodeType === 'afterEffect') return 'afterPrevious'
  return 'onClick'
}

function attrOfTag(tag: string, name: string): string | undefined {
  return new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1]
}

function readTimelineAnimations(xml: string, slideDoc: Document): PptxTimelineAnimation[] {
  const timing = new RegExp(`<${XP}timing\\b[^>]*>[\\s\\S]*?<\\/${XP}timing>`).exec(xml)?.[0] ?? ''
  if (!timing) return []
  const sourceByShapeId = new Map<number, number>()
  const spElements = descendants(slideDoc.documentElement, 'sp')
  for (let sourceIndex = 0; sourceIndex < spElements.length; sourceIndex += 1) {
    const cNvPr = firstDesc(spElements[sourceIndex]!, 'cNvPr')
    const idRaw = cNvPr?.getAttribute('id')
    if (idRaw && Number.isFinite(Number(idRaw))) sourceByShapeId.set(Number(idRaw), sourceIndex)
  }
  const openRe = new RegExp(`<${XP}cTn\\b[^>]*\\bpresetID="(\\d+)"[^>]*>`, 'g')
  const matches: { index: number; effectId: number; tag: string }[] = []
  for (const match of timing.matchAll(openRe)) {
    if (match.index === undefined) continue
    matches.push({ index: match.index, effectId: Number(match[1]), tag: match[0] })
  }
  const animations: PptxTimelineAnimation[] = []
  for (let i = 0; i < matches.length; i += 1) {
    const current = matches[i]!
    const end = i + 1 < matches.length ? matches[i + 1]!.index : timing.length
    const segment = timing.slice(current.index, end)
    const spidRaw = /\bspid="(\d+)"/.exec(segment)?.[1]
    const presetClass = attrOfTag(current.tag, 'presetClass')
    const effect = timelineEffectOfPreset(current.effectId, presetClass)
    if (!spidRaw || !effect) continue
    const sourceIndex = sourceByShapeId.get(Number(spidRaw))
    if (sourceIndex === undefined) continue
    const nodeType = attrOfTag(current.tag, 'nodeType') ?? 'clickEffect'
    const durationRaw = attrOfTag(current.tag, 'dur')
    const durationMs =
      durationRaw && Number.isFinite(Number(durationRaw)) ? Math.max(100, Number(durationRaw)) : 500
    const trigger = timelineTriggerOf(nodeType)
    const repeatRaw = attrOfTag(current.tag, 'repeatCount')
    const repeatCount =
      repeatRaw && Number.isFinite(Number(repeatRaw))
        ? Math.max(1, Math.min(10, Math.round(Number(repeatRaw) / 1000)))
        : 1
    const prefix = timing.slice(Math.max(0, current.index - 400), current.index)
    const delayMatches = [
      ...prefix.matchAll(new RegExp(`<${XP}cond\\b[^>]*\\bdelay="(\\d+)"[^>]*\\/>`, 'g')),
    ]
    const outerDelayRaw =
      delayMatches.length > 0 ? delayMatches[delayMatches.length - 1]![1] : undefined
    const baseDelay = trigger === 'afterPrevious' ? 0 : 200000
    const delayMs =
      outerDelayRaw && Number.isFinite(Number(outerDelayRaw))
        ? Math.max(0, Math.min(60000, Number(outerDelayRaw) - baseDelay))
        : 0
    const pathRaw =
      effect === 'path'
        ? /\bpath="M\s+0\s+0\s+L\s+(-?[\d.]+)\s+(-?[\d.]+)\s+E"/i.exec(segment)
        : null
    const pathDx = pathRaw ? Math.max(-2, Math.min(2, Number(pathRaw[1]))) : undefined
    const pathDy = pathRaw ? Math.max(-2, Math.min(2, Number(pathRaw[2]))) : undefined
    const accelRaw = attrOfTag(current.tag, 'accel')
    const decelRaw = attrOfTag(current.tag, 'decel')
    const hasAccel = Boolean(accelRaw && Number(accelRaw) > 0)
    const hasDecel = Boolean(decelRaw && Number(decelRaw) > 0)
    const easing =
      hasAccel && hasDecel ? 'easeInOut' : hasAccel ? 'easeIn' : hasDecel ? 'easeOut' : undefined
    animations.push({
      sourceIndex,
      effect,
      trigger,
      durationMs,
      ...(delayMs > 0 ? { delayMs } : {}),
      ...(repeatCount > 1 ? { repeatCount } : {}),
      ...(easing ? { easing } : {}),
      ...(effect === 'path' && pathDx !== undefined && Number.isFinite(pathDx)
        ? { pathDx }
        : effect === 'path'
          ? { pathDx: 0.25 }
          : {}),
      ...(effect === 'path' && pathDy !== undefined && Number.isFinite(pathDy)
        ? { pathDy }
        : effect === 'path'
          ? { pathDy: 0 }
          : {}),
    })
  }
  return animations
}

interface LayoutMasterInfo {
  majorFont?: string
  minorFont?: string
  colors?: Record<string, string>
  effectStyles?: string[]
  background?: string
  gradient?: string[]
  backgroundImagePath?: string
}

function parseShapeGroupSummaries(doc: Document): PptxShapeGroupSummary[] {
  const spTree = firstDesc(doc.documentElement, 'spTree')
  if (!spTree) return []
  const drawable = new Set(['sp', 'pic', 'graphicFrame', 'cxnSp', 'grpSp', 'contentPart'])
  const groups: PptxShapeGroupSummary[] = []
  for (const child of kids(spTree, 'grpSp')) {
    const rawName = firstDesc(child, 'cNvPr')?.getAttribute('name') ?? ''
    const childCount = kids(child, 'sp').length + 0
    let count = 0
    for (const grandchild of child.children) {
      if (drawable.has(grandchild.localName)) count += 1
    }
    groups.push({
      name: rawName || `组合 ${groups.length + 1}`,
      childCount: Math.max(count, childCount),
    })
  }
  return groups
}

function layoutHex(raw: string | null | undefined): string | undefined {
  const value = (raw ?? '').trim().replace(/^#/, '').toUpperCase()
  return /^[0-9A-F]{6}$/.test(value) ? value : undefined
}

function layoutSolidBackground(
  doc: Document | null,
  colors: Readonly<Record<string, string>> | undefined,
): string | undefined {
  if (!doc) return undefined
  const bg = firstDesc(doc.documentElement, 'bg')
  if (!bg) return undefined
  const rgb = layoutHex(firstDesc(bg, 'srgbClr')?.getAttribute('val'))
  if (rgb) return rgb
  const scheme = firstDesc(bg, 'schemeClr')?.getAttribute('val')
  if (!scheme || !colors) return undefined
  const key =
    scheme === 'bg1'
      ? 'lt1'
      : scheme === 'tx1'
        ? 'dk1'
        : scheme === 'bg2'
          ? 'lt2'
          : scheme === 'tx2'
            ? 'dk2'
            : scheme
  return layoutHex(colors[key])
}

function layoutGradientBackground(
  doc: Document | null,
  colors: Readonly<Record<string, string>> | undefined,
): string[] | undefined {
  if (!doc) return undefined
  const bg = firstDesc(doc.documentElement, 'bg')
  if (!bg || !firstDesc(bg, 'gradFill')) return undefined
  const stops: string[] = []
  for (const stop of descendants(bg, 'gs')) {
    const rgb = layoutHex(firstDesc(stop, 'srgbClr')?.getAttribute('val'))
    if (rgb) {
      stops.push(rgb)
      continue
    }
    const scheme = firstDesc(stop, 'schemeClr')?.getAttribute('val')
    const mapped = layoutHex(scheme ? colors?.[scheme] : undefined)
    if (mapped) stops.push(mapped)
  }
  return stops.length >= 2 ? stops : undefined
}

function layoutBackgroundImageRelId(doc: Document | null): string | undefined {
  if (!doc) return undefined
  const bg = firstDesc(doc.documentElement, 'bg')
  return relAttr(firstDesc(bg, 'blip'), 'embed') ?? undefined
}

async function parseLayoutInfoList(zip: JSZip): Promise<PptxLayoutInfo[]> {
  const layoutPaths = Object.keys(zip.files)
    .filter((name) => /^ppt\/slideLayouts\/slideLayout\d+\.xml$/.test(name))
    .sort(
      (a, b) => Number(/(\d+)\.xml$/.exec(a)?.[1] ?? 0) - Number(/(\d+)\.xml$/.exec(b)?.[1] ?? 0),
    )
  const masterCache = new Map<string, LayoutMasterInfo>()
  const imageCache = new Map<string, string | undefined>()
  const imageMimes: Record<string, string> = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    webp: 'image/webp',
    bmp: 'image/bmp',
  }
  const imageDataUrlOf = async (mediaPath: string | undefined): Promise<string | undefined> => {
    if (!mediaPath) return undefined
    if (imageCache.has(mediaPath)) return imageCache.get(mediaPath)
    const ext = mediaPath.includes('.') ? (mediaPath.split('.').pop() ?? '').toLowerCase() : ''
    const mime = imageMimes[ext]
    let dataUrl: string | undefined
    if (mime) {
      const file = zip.file(mediaPath)
      if (file) {
        const buffer = await file.async('arraybuffer')
        if (buffer.byteLength <= 1.5 * 1024 * 1024) {
          dataUrl = `data:${mime};base64,${arrayBufferToBase64(buffer)}`
        }
      }
    }
    imageCache.set(mediaPath, dataUrl)
    return dataUrl
  }
  const masterInfoOf = async (masterPath: string): Promise<LayoutMasterInfo> => {
    const cached = masterCache.get(masterPath)
    if (cached) return cached
    const info: LayoutMasterInfo = {}
    const masterXml = (await zip.file(masterPath)?.async('string')) ?? ''
    const masterDoc = masterXml ? parseXml(masterXml) : null
    const masterBase = masterPath.slice(masterPath.lastIndexOf('/') + 1)
    const masterRels = await readRels(
      zip,
      `ppt/slideMasters/_rels/${masterBase}.rels`,
      'ppt/slideMasters',
    )
    let themeDoc: Document | null = null
    for (const rel of masterRels.values()) {
      if (!/\/theme$/.test(rel.type)) continue
      const file = zip.file(rel.target)
      if (file) themeDoc = parseXml(await file.async('string'))
      break
    }
    if (themeDoc) {
      const majorFont = firstKid(
        firstDesc(themeDoc.documentElement, 'majorFont'),
        'latin',
      )?.getAttribute('typeface')
      const minorFont = firstKid(
        firstDesc(themeDoc.documentElement, 'minorFont'),
        'latin',
      )?.getAttribute('typeface')
      if (majorFont) info.majorFont = majorFont
      if (minorFont) info.minorFont = minorFont
      const scheme = firstDesc(themeDoc.documentElement, 'clrScheme')
      const colors: Record<string, string> = {}
      if (scheme) {
        for (const slot of scheme.children) {
          const tag = slot.localName
          if (!tag || tag === 'extLst') continue
          const hex =
            firstKid(slot, 'srgbClr')?.getAttribute('val') ??
            firstKid(slot, 'sysClr')?.getAttribute('lastClr')
          const normalized = layoutHex(hex)
          if (normalized) colors[tag] = normalized
        }
      }
      if (Object.keys(colors).length > 0) info.colors = colors
      const effectLst = firstDesc(themeDoc.documentElement, 'effectStyleLst')
      if (effectLst) {
        const effects: string[] = []
        const tags: [string, string][] = [
          ['outerShdw', '外阴影'],
          ['innerShdw', '内阴影'],
          ['glow', '发光'],
          ['softEdge', '柔化边缘'],
          ['reflection', '倒影'],
          ['blur', '模糊'],
        ]
        for (const [tag, label] of tags) {
          if (descendants(effectLst, tag).length > 0) effects.push(label)
        }
        if (effects.length > 0) info.effectStyles = effects
      }
    }
    info.background = layoutSolidBackground(masterDoc, info.colors)
    info.gradient = layoutGradientBackground(masterDoc, info.colors)
    const masterBgRid = layoutBackgroundImageRelId(masterDoc)
    if (masterBgRid) info.backgroundImagePath = masterRels.get(masterBgRid)?.target
    masterCache.set(masterPath, info)
    return info
  }
  const layouts: PptxLayoutInfo[] = []
  for (let index = 0; index < layoutPaths.length; index += 1) {
    const layoutPath = layoutPaths[index]!
    const xml = (await zip.file(layoutPath)?.async('string')) ?? ''
    const doc = xml ? parseXml(xml) : null
    const cSld = doc ? firstDesc(doc.documentElement, 'cSld') : undefined
    const name = cSld?.getAttribute('name') ?? ''
    const layoutBase = layoutPath.slice(layoutPath.lastIndexOf('/') + 1)
    const layoutRels = await readRels(
      zip,
      `ppt/slideLayouts/_rels/${layoutBase}.rels`,
      'ppt/slideLayouts',
    )
    let masterPath: string | undefined
    for (const rel of layoutRels.values()) {
      if (/\/slideMaster$/.test(rel.type)) {
        masterPath = rel.target
        break
      }
    }
    const masterInfo = masterPath ? await masterInfoOf(masterPath) : {}
    const placeholders: PptxLayoutPlaceholder[] = []
    if (doc) {
      for (const sp of descendants(doc.documentElement, 'sp')) {
        const ph = firstDesc(sp, 'ph')
        if (!ph) continue
        const cNvPr = firstDesc(sp, 'cNvPr')
        const rawName = cNvPr?.getAttribute('name') ?? ''
        const box = readBox(firstKid(sp, 'spPr'))
        placeholders.push({
          type: ph.getAttribute('type') ?? 'body',
          name: rawName || `占位符 ${placeholders.length + 1}`,
          ...(box ? { x: box.x, y: box.y, width: box.w, height: box.h } : {}),
        })
      }
    }
    const layoutBackground = layoutSolidBackground(doc, masterInfo.colors) ?? masterInfo.background
    const layoutGradient = layoutGradientBackground(doc, masterInfo.colors) ?? masterInfo.gradient
    const layoutBgRid = layoutBackgroundImageRelId(doc)
    const layoutBgPath = layoutBgRid
      ? layoutRels.get(layoutBgRid)?.target
      : masterInfo.backgroundImagePath
    const backgroundImageDataUrl = await imageDataUrlOf(layoutBgPath)
    layouts.push({
      layoutPath,
      name: name || `版式 ${index + 1}`,
      placeholderCount: placeholders.length,
      placeholders,
      ...(masterPath ? { masterPath } : {}),
      ...(layoutBackground ? { background: layoutBackground } : {}),
      ...(layoutGradient ? { backgroundGradient: layoutGradient } : {}),
      ...(backgroundImageDataUrl ? { backgroundImageDataUrl } : {}),
      ...(masterInfo.majorFont ? { themeMajorFont: masterInfo.majorFont } : {}),
      ...(masterInfo.minorFont ? { themeMinorFont: masterInfo.minorFont } : {}),
      ...(masterInfo.colors ? { themeColors: masterInfo.colors } : {}),
      ...(masterInfo.effectStyles ? { themeEffectStyles: masterInfo.effectStyles } : {}),
    })
  }
  return layouts
}

export async function parsePptxVisual(buffer: ArrayBuffer): Promise<PptxVisualDeck> {
  const JSZip = await loadZip()
  const zip = await JSZip.loadAsync(buffer)

  const presFile = zip.file('ppt/presentation.xml')
  const presXml = presFile ? await presFile.async('string') : ''
  const presDoc = presXml ? parseXml(presXml) : null
  const presRels = await readRels(zip, 'ppt/_rels/presentation.xml.rels', 'ppt')
  const themeDoc = await readThemeDoc(zip)
  const theme = parseThemeColors(themeDoc)

  let cx = DEFAULT_CX
  let cy = DEFAULT_CY
  const sldSz = presDoc ? firstDesc(presDoc.documentElement, 'sldSz') : undefined
  const rawCx = numAttr(sldSz, 'cx')
  const rawCy = numAttr(sldSz, 'cy')
  let slideSizeMissing = true
  if (rawCx && rawCy && rawCx > 0 && rawCy > 0) {
    cx = rawCx
    cy = rawCy
    slideSizeMissing = false
  }
  const slideSizeType = sldSz?.getAttribute('type') ?? undefined
  const presentationMissing = !presFile

  const ordered: string[] = []
  const sldIds = presDoc ? descendants(presDoc.documentElement, 'sldId') : []
  for (const sldId of sldIds) {
    const rid = relAttr(sldId, 'id')
    const target = rid ? presRels.get(rid)?.target : undefined
    if (target) ordered.push(target)
  }
  // 某些 XML 解析器(含测试环境的 happy-dom)会丢弃带命名空间前缀的属性,
  // 这里按原始 XML 再抽一次 r:id;真实浏览器通常走上面的 DOM 分支。
  if (ordered.length === 0 && presXml) {
    for (const match of presXml.matchAll(/<p:sldId[^>]*\br:id="([^"]+)"/g)) {
      const target = presRels.get(match[1] ?? '')?.target
      if (target) ordered.push(target)
    }
  }
  if (ordered.length === 0) {
    zip.forEach((path, file) => {
      if (!file.dir && /^ppt\/slides\/slide\d+\.xml$/.test(path)) ordered.push(path)
    })
    ordered.sort((a, b) => {
      const an = Number(/slide(\d+)\.xml/.exec(a)?.[1] ?? 0)
      const bn = Number(/slide(\d+)\.xml/.exec(b)?.[1] ?? 0)
      return an - bn
    })
  }

  const slides: PptxVisualSlide[] = []
  for (let i = 0; i < ordered.length; i += 1) {
    const slidePath = ordered[i]
    if (!slidePath) continue
    const slideFile = zip.file(slidePath)
    if (!slideFile) continue
    const slideXml = await slideFile.async('string')
    const slideDoc = parseXml(slideXml)
    if (!slideDoc) continue
    const baseName = slidePath.slice(slidePath.lastIndexOf('/') + 1)
    const relPath = `ppt/slides/_rels/${baseName}.rels`
    const rels = await readRels(zip, relPath, 'ppt/slides')

    let layoutDoc: Document | null = null
    let layoutPath: string | undefined
    let layoutRels: Map<string, RelTarget> = new Map()
    let masterDoc: Document | null = null
    let masterRels: Map<string, RelTarget> = new Map()
    let masterThemeDoc: Document | null = null
    let notesPath: string | undefined
    for (const rel of rels.values()) {
      if (/\/slideLayout$/.test(rel.type)) {
        layoutPath = rel.target
        const file = zip.file(rel.target)
        if (file) layoutDoc = parseXml(await file.async('string'))
      } else if (/\/notesSlide$/.test(rel.type)) {
        notesPath = rel.target
      }
    }
    if (layoutPath) {
      const layoutBase = layoutPath.slice(layoutPath.lastIndexOf('/') + 1)
      layoutRels = await readRels(
        zip,
        `ppt/slideLayouts/_rels/${layoutBase}.rels`,
        'ppt/slideLayouts',
      )
      for (const rel of layoutRels.values()) {
        if (/\/slideMaster$/.test(rel.type)) {
          const file = zip.file(rel.target)
          if (file) masterDoc = parseXml(await file.async('string'))
          const masterBase = rel.target.slice(rel.target.lastIndexOf('/') + 1)
          masterRels = await readRels(
            zip,
            `ppt/slideMasters/_rels/${masterBase}.rels`,
            'ppt/slideMasters',
          )
          for (const themeRel of masterRels.values()) {
            if (/\/theme$/.test(themeRel.type)) {
              const themeFile = zip.file(themeRel.target)
              if (themeFile) masterThemeDoc = parseXml(await themeFile.async('string'))
              break
            }
          }
          break
        }
      }
    }

    const placeholderMap = new Map<string, { box: RawBox; fontSize: number | null }>()
    if (layoutDoc) {
      for (const sp of descendants(layoutDoc.documentElement, 'sp')) {
        const key = placeholderKey(sp)
        const box = readBox(firstKid(sp, 'spPr'))
        if (key && box) placeholderMap.set(key, { box, fontSize: firstRunSize(sp) })
      }
    }

    const colorContext: ColorContext = {
      theme: masterThemeDoc ? parseThemeColors(masterThemeDoc) : theme,
      clrMap: parseClrMap(masterDoc),
      fonts: parseThemeFonts(masterThemeDoc ?? themeDoc),
    }
    const backgroundOverride = readBackground(slideDoc, colorContext) ?? null
    const background =
      backgroundOverride ??
      readBackground(layoutDoc, colorContext) ??
      readBackground(masterDoc, colorContext) ??
      '#ffffff'
    const backgroundImage =
      (await readBackgroundImage(slideDoc, zip, rels)) ??
      (await readBackgroundImage(layoutDoc, zip, layoutRels)) ??
      (await readBackgroundImage(masterDoc, zip, masterRels))
    const shapes: PptxVisualShape[] = []
    if (allowsMasterShapes(slideDoc)) {
      if (allowsMasterShapes(layoutDoc)) {
        await appendInheritedShapes(shapes, masterDoc, masterRels, colorContext, zip, cx, cy)
      }
      await appendInheritedShapes(shapes, layoutDoc, layoutRels, colorContext, zip, cx, cy)
    }
    const spElements = descendants(slideDoc.documentElement, 'sp')
    for (let spIndex = 0; spIndex < spElements.length; spIndex += 1) {
      const sp = spElements[spIndex]
      if (!sp) continue
      const textShape = await parseTextShape(sp, placeholderMap, cx, cy, colorContext, zip, rels)
      const shape = textShape ?? (await parseBasicShape(sp, cx, cy, colorContext, zip, rels))
      const hyperlink = shapeHyperlinkOf(sp, rels)
      const shapeId = shapeIdOf(sp)
      if (shape) {
        shapes.push({
          ...shape,
          sourceIndex: spIndex,
          ...(shapeId ? { shapeId } : {}),
          ...(hyperlink ? { hyperlink } : {}),
        })
      }
    }
    const picElements = descendants(slideDoc.documentElement, 'pic')
    for (let picIndex = 0; picIndex < picElements.length; picIndex += 1) {
      const pic = picElements[picIndex]
      if (!pic) continue
      const shape = await parsePictureShape(zip, pic, rels, cx, cy)
      const hyperlink = shapeHyperlinkOf(pic, rels)
      const shapeId = shapeIdOf(pic)
      if (shape) {
        shapes.push({
          ...shape,
          sourceIndex: picIndex,
          ...(shapeId ? { shapeId } : {}),
          ...(hyperlink ? { hyperlink } : {}),
        })
      }
    }
    const frameElements = descendants(slideDoc.documentElement, 'graphicFrame')
    for (let frameIndex = 0; frameIndex < frameElements.length; frameIndex += 1) {
      const frame = frameElements[frameIndex]
      if (!frame) continue
      const shape =
        parseTableShape(frame, cx, cy, colorContext) ??
        (await parseChartShape(frame, cx, cy, zip, rels)) ??
        (await parseDiagramShape(frame, cx, cy, zip, rels))
      const hyperlink = shapeHyperlinkOf(frame, rels)
      const shapeId = shapeIdOf(frame)
      if (shape) {
        shapes.push({
          ...shape,
          sourceIndex: frameIndex,
          ...(shapeId ? { shapeId } : {}),
          ...(shape.kind !== 'chart' && shape.kind !== 'diagram' && hyperlink ? { hyperlink } : {}),
        })
      }
    }

    let notes: string | null = null
    let notesText = ''
    if (notesPath) {
      const notesFile = zip.file(notesPath)
      if (notesFile) {
        const notesFileXml = await notesFile.async('string')
        const notesDoc = parseXml(notesFileXml)
        const texts: string[] = []
        if (notesDoc) {
          // 备注页里还有页码/页眉页脚等占位符，只取正文备注，避免把幻灯片编号拼进备注。
          for (const sp of descendants(notesDoc.documentElement, 'sp')) {
            const phType = descendants(sp, 'ph')[0]?.getAttribute('type') ?? ''
            if (['sldNum', 'hdr', 'ftr', 'dt', 'sldImg'].includes(phType)) continue
            for (const t of descendants(sp, 't')) {
              const text = (t.textContent ?? '').trim()
              if (text) texts.push(text)
            }
          }
          let bodyShape: Element | null = null
          let fallbackShape: Element | null = null
          for (const sp of descendants(notesDoc.documentElement, 'sp')) {
            if (!firstKid(sp, 'txBody')) continue
            const phType = descendants(sp, 'ph')[0]?.getAttribute('type') ?? ''
            if (['sldNum', 'hdr', 'ftr', 'dt', 'sldImg'].includes(phType)) continue
            if (phType === 'body') {
              bodyShape = sp
              break
            }
            if (!fallbackShape) fallbackShape = sp
          }
          const targetShape = bodyShape ?? fallbackShape
          const targetBody = targetShape ? firstKid(targetShape, 'txBody') : undefined
          if (targetBody) {
            notesText = kids(targetBody, 'p')
              .map((paragraph) =>
                descendants(paragraph, 't')
                  .map((node) => node.textContent ?? '')
                  .join(''),
              )
              .join('\n')
          }
        }
        if (texts.length > 0) notes = texts.join(' ')
      }
    }

    const animations = parseSlideAnimations(slideDoc, shapes)
    const timeline = readTimelineAnimations(slideXml, slideDoc)
    const shapeGroups = parseShapeGroupSummaries(slideDoc)
    slides.push({
      index: i + 1,
      slidePath,
      ...(layoutPath ? { layoutPath } : {}),
      ...(shapeGroups.length > 0 ? { shapeGroups } : {}),
      background,
      backgroundOverride,
      transition: parseSlideTransition(slideDoc),
      hidden:
        slideDoc.documentElement.getAttribute('show') === '0' ||
        slideDoc.documentElement.getAttribute('show') === 'false',
      ...(animations.length > 0 ? { animations } : {}),
      ...(timeline.length > 0 ? { timeline } : {}),
      backgroundImage,
      shapes,
      notes,
      notesPath: notesPath ?? null,
      notesText,
    })
  }

  const layouts = slides.length > 0 ? await parseLayoutInfoList(zip) : []
  return {
    cx,
    cy,
    ...(slideSizeMissing ? { slideSizeMissing: true } : {}),
    ...(slideSizeType ? { slideSizeType } : {}),
    ...(presentationMissing ? { presentationMissing: true } : {}),
    ...(layouts.length > 0 ? { layouts } : {}),
    slides,
  }
}

// ---------------------------------------------------------------- outline ----

export interface PptxOutlineSlide {
  readonly text: string
  readonly notes: string | null
}

/** 逐 slide 提取 <a:t> 文本与 notesSlide 备注(按编号对齐,OOXML 实际以关系映射,
 *  但主流生成器编号一致,降级大纲可接受)。 */
export async function parsePptx(buffer: ArrayBuffer): Promise<PptxOutlineSlide[]> {
  const JSZip = await loadZip()
  const zip = await JSZip.loadAsync(buffer)

  const slidePaths: { n: number; path: string }[] = []
  const notePaths = new Map<number, string>()
  zip.forEach((relPath, file) => {
    if (file.dir) return
    const sm = /^ppt\/slides\/slide(\d+)\.xml$/.exec(relPath)
    if (sm) slidePaths.push({ n: Number(sm[1]), path: relPath })
    const nm = /^ppt\/notesSlides\/notesSlide(\d+)\.xml$/.exec(relPath)
    if (nm) notePaths.set(Number(nm[1]), relPath)
  })
  slidePaths.sort((a, b) => a.n - b.n)

  const slides: PptxOutlineSlide[] = []
  for (const s of slidePaths) {
    const file = zip.file(s.path)
    if (!file) continue
    const xml = await file.async('string')
    const texts = [...xml.matchAll(/<a:t(?:\s[^>]*)?>([^<]*)<\/a:t>/g)].map((m) => m[1])
    let notes: string | null = null
    const notePath = notePaths.get(s.n)
    if (notePath) {
      const noteFile = zip.file(notePath)
      if (noteFile) {
        const nxml = await noteFile.async('string')
        const ntexts = [...nxml.matchAll(/<a:t(?:\s[^>]*)?>([^<]*)<\/a:t>/g)].map((m) => m[1])
        if (ntexts.length > 0) notes = ntexts.join(' ')
      }
    }
    slides.push({ text: texts.join(' '), notes })
  }
  return slides
}
