/**
 * RN 办公只读预览模型（从已下载的 Office 字节离线提取，纯只读、不接编辑态与保存链）。
 *
 * 与编辑页共用 `@ihui/shared` 的无 DOM 解析器，但只保留阅读需要的字段：
 * - DOCX：正文段落（含 run 级加粗/斜体/下划线/字号/字色）、表格、论文式页面设置（纸张/页边距）
 * - PPTX：每页的文本框、形状底色/描边与版式背景（按相对坐标准备绘制）
 * - XLSX：工作表单元格文本、样式摘要、行列宽高（供只读网格渲染）
 */
import {
  extractDocxEditorSeed,
  extractDocxRichTextSeed,
  type DocxPageLayout,
  type DocxRichTextRunInfo,
  type DocxTableMerge,
} from '@ihui/shared/utils/docx-revision'
import { extractPptxEditorSeed, type PptxEditableSlide } from '@ihui/shared/utils/pptx-revision'
import { extractXlsxEditorSeed, type XlsxEditorSeedSheet } from '@ihui/shared/utils/xlsx-revision'

export type OfficeReadOnlyKind = 'docx' | 'pptx' | 'xlsx'

export interface OfficePreviewRect {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
}

const HEX_COLOR = /^#?([0-9a-fA-F]{6})$/

/** 把种子里的字色统一成 `#RRGGBB`；非法值返回 undefined。 */
export function normalizePreviewColor(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined
  const match = HEX_COLOR.exec(raw.trim())
  return match ? `#${match[1]!.toUpperCase()}` : undefined
}

function clampFontSize(size: number | undefined, fallback: number): number {
  if (!size || !Number.isFinite(size)) return fallback
  return Math.min(72, Math.max(6, Math.round(size * 2) / 2))
}

export interface DocxPreviewRun {
  readonly text: string
  readonly bold: boolean
  readonly italic: boolean
  readonly underline: boolean
  readonly strike: boolean
  readonly fontSizePt: number
  readonly color?: string
  readonly highlight?: string
  readonly fontFamily?: string
}

export interface DocxPreviewParagraph {
  readonly paragraphIndex: number
  readonly text: string
  readonly align: 'left' | 'center' | 'right' | 'justify'
  readonly runs: readonly DocxPreviewRun[]
  readonly fontSizePt: number
  readonly bold: boolean
  readonly italic: boolean
  readonly underline: boolean
  readonly color?: string
  readonly fontFamily?: string
}

export interface DocxPreviewTable {
  readonly sourceIndex: number
  readonly rows: readonly (readonly string[])[]
  readonly colWidths: readonly (number | null)[]
  readonly merges: readonly DocxTableMerge[]
}

export interface DocxPreviewModel {
  readonly kind: 'docx'
  readonly paragraphs: readonly DocxPreviewParagraph[]
  readonly bodyParagraphIndexes: readonly number[]
  readonly paragraphByIndex: ReadonlyMap<number, DocxPreviewParagraph>
  readonly tables: readonly DocxPreviewTable[]
  readonly pageLayout: DocxPageLayout
}

export interface PptxPreviewBlock {
  readonly key: string
  readonly sourceIndex: number
  readonly text: string
  readonly box: OfficePreviewRect
  readonly fontSizePt: number
  readonly bold: boolean
  readonly italic: boolean
  readonly underline: boolean
  readonly color?: string
  readonly align: 'left' | 'center' | 'right' | 'justify'
  readonly fill?: string
  readonly line?: string
}

export interface PptxPreviewShape {
  readonly sourceIndex: number
  readonly name: string
  readonly box: OfficePreviewRect
  readonly fill?: string
  readonly line?: string
  readonly rotation: number
}

export interface PptxPreviewSlide {
  readonly slideIndex: number
  readonly title: string
  readonly hidden: boolean
  readonly background?: string
  readonly blocks: readonly PptxPreviewBlock[]
  readonly shapes: readonly PptxPreviewShape[]
  /** 页面尺寸（EMU），缺省 16:9 12192000×6858000。 */
  readonly cx: number
  readonly cy: number
}

export interface PptxPreviewModel {
  readonly kind: 'pptx'
  readonly slides: readonly PptxPreviewSlide[]
}

export type XlsxPreviewSheet = XlsxEditorSeedSheet

export interface XlsxPreviewModel {
  readonly kind: 'xlsx'
  readonly sheets: readonly XlsxPreviewSheet[]
}

export type OfficePreviewModel = DocxPreviewModel | PptxPreviewModel | XlsxPreviewModel

function runsOfParagraph(
  paragraphIndex: number,
  text: string,
  runSeed: ReadonlyMap<number, readonly DocxRichTextRunInfo[]>,
  fallback: {
    bold: boolean
    italic: boolean
    underline: boolean
    fontSizePt: number
    color?: string
    fontFamily?: string
  },
): DocxPreviewRun[] {
  const seedRuns = runSeed.get(paragraphIndex) ?? []
  if (seedRuns.length === 0) {
    if (!text) return []
    return [
      {
        text,
        bold: fallback.bold,
        italic: fallback.italic,
        underline: fallback.underline,
        strike: false,
        fontSizePt: fallback.fontSizePt,
        ...(fallback.color ? { color: fallback.color } : {}),
        ...(fallback.fontFamily ? { fontFamily: fallback.fontFamily } : {}),
      },
    ]
  }
  return seedRuns
    .filter((run) => run.text.length > 0)
    .map((run) => ({
      text: run.text,
      bold: run.bold ?? fallback.bold,
      italic: run.italic ?? fallback.italic,
      underline: run.underline ?? fallback.underline,
      strike: run.strike ?? false,
      fontSizePt: clampFontSize(run.fontSize, fallback.fontSizePt),
      ...(normalizePreviewColor(run.color)
        ? { color: normalizePreviewColor(run.color) }
        : fallback.color
          ? { color: fallback.color }
          : {}),
      ...(normalizePreviewColor(run.highlight) ? { highlight: normalizePreviewColor(run.highlight) } : {}),
      ...(run.fontFamily ?? fallback.fontFamily ? { fontFamily: run.fontFamily ?? fallback.fontFamily } : {}),
    }))
}

export async function buildDocxPreviewModel(bytes: Uint8Array): Promise<DocxPreviewModel> {
  const seed = await extractDocxEditorSeed(bytes)
  if (seed.reason) throw new Error('暂不支持解析该文档')
  const richSeed = await extractDocxRichTextSeed(bytes)
  const runSeed = new Map<number, readonly DocxRichTextRunInfo[]>()
  for (const paragraph of richSeed.paragraphs) runSeed.set(paragraph.paragraphIndex, paragraph.runs)

  const paragraphs: DocxPreviewParagraph[] = []
  const paragraphByIndex = new Map<number, DocxPreviewParagraph>()
  for (let index = 0; index < seed.paragraphs.length; index += 1) {
    const text = seed.paragraphs[index] ?? ''
    const marks = seed.paragraphMarks[index]
    const style = seed.paragraphTextStyles[index]
    const seedRuns = runSeed.get(index) ?? []
    const firstRunSize = seedRuns.find((run) => run.fontSize)?.fontSize
    const fontSizePt = clampFontSize(style?.fontSize ?? firstRunSize, 11)
    const color = normalizePreviewColor(style?.color ?? seedRuns.find((run) => run.color)?.color)
    const paragraph: DocxPreviewParagraph = {
      paragraphIndex: index,
      text,
      align: seed.paragraphAligns[index] ?? 'left',
      fontSizePt,
      bold: marks?.bold ?? false,
      italic: marks?.italic ?? false,
      underline: marks?.underline ?? false,
      ...(color ? { color } : {}),
      ...(style?.fontFamily ? { fontFamily: style.fontFamily } : {}),
      runs: runsOfParagraph(index, text, runSeed, {
        bold: marks?.bold ?? false,
        italic: marks?.italic ?? false,
        underline: marks?.underline ?? false,
        fontSizePt,
        ...(color ? { color } : {}),
        ...(style?.fontFamily ? { fontFamily: style.fontFamily } : {}),
      }),
    }
    paragraphs.push(paragraph)
    paragraphByIndex.set(index, paragraph)
  }

  const tables: DocxPreviewTable[] = seed.tables.map((table) => ({
    sourceIndex: table.sourceIndex,
    rows: table.rows.map((row) => [...row]),
    colWidths: [...table.colWidths],
    merges: [...table.merges],
  }))

  return {
    kind: 'docx',
    paragraphs,
    bodyParagraphIndexes: [...seed.bodyParagraphIndexes],
    paragraphByIndex,
    tables,
    pageLayout: seed.pageLayout,
  }
}

function normalizeAlign(align: string | undefined): 'left' | 'center' | 'right' | 'justify' {
  if (align === 'center' || align === 'right' || align === 'justify') return align
  return 'left'
}

function blockModelOf(slide: PptxEditableSlide, slideIndex: number): PptxPreviewBlock[] {
  return slide.blocks.map((block) => ({
    key: `pptx:${slideIndex}:block:${block.sourceIndex}`,
    sourceIndex: block.sourceIndex,
    text: block.text,
    box: block.box,
    fontSizePt: clampFontSize(block.style.fontSizePt, 18),
    bold: block.style.bold,
    italic: block.style.italic,
    underline: block.style.underline,
    color: normalizePreviewColor(block.style.color),
    align: normalizeAlign(block.style.align),
    fill: normalizePreviewColor(block.fill ?? null),
    line: normalizePreviewColor(block.line ?? null),
  }))
}

export async function buildPptxPreviewModel(bytes: Uint8Array): Promise<PptxPreviewModel> {
  const buffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer
  const seed = await extractPptxEditorSeed(buffer)
  if (seed.reason) throw new Error('暂不支持解析该演示文稿')
  const cx = seed.cx ?? 12192000
  const cy = seed.cy ?? 6858000
  const slides: PptxPreviewSlide[] = seed.slides.map((slide, slideIndex) => ({
    slideIndex,
    title: slide.title,
    hidden: slide.hidden,
    background: normalizePreviewColor(slide.effectiveBackground ?? slide.background),
    blocks: blockModelOf(slide, slideIndex),
    shapes: slide.shapes.map((shape) => ({
      sourceIndex: shape.sourceIndex,
      name: shape.name,
      box: shape.box,
      fill: normalizePreviewColor(shape.fill),
      line: normalizePreviewColor(shape.line),
      rotation: shape.rotation,
    })),
    cx,
    cy,
  }))
  return { kind: 'pptx', slides }
}

export async function buildXlsxPreviewModel(bytes: Uint8Array): Promise<XlsxPreviewModel> {
  const seed = await extractXlsxEditorSeed(bytes)
  if (seed.reason) throw new Error('暂不支持解析该表格')
  return { kind: 'xlsx', sheets: seed.sheets }
}

export async function buildOfficePreviewModel(
  kind: OfficeReadOnlyKind,
  bytes: Uint8Array,
): Promise<OfficePreviewModel> {
  if (kind === 'docx') return buildDocxPreviewModel(bytes)
  if (kind === 'pptx') return buildPptxPreviewModel(bytes)
  return buildXlsxPreviewModel(bytes)
}
