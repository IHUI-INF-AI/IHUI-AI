// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { ChevronDown, ChevronUp } from '@/components/icons/lucide-safe'
import {
  FileDiff,
  ChevronRight,
  ImagePlus,
  Redo2,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings2,
  Sparkles,
  Table2,
  Trash2,
  Undo2,
  X,
} from 'lucide-react'
import { TapTarget, Loading, Button, NativeSelect, Textarea, Input } from '@ihui/ui-react'
import { Checkbox } from '@/components/form'
import { Tooltip } from '@/components/feedback'
import { toast } from '@/components/common'
import { fetchApi } from '@/lib/api'
import { RichTextEditor, type RichTextEditorHandle } from '@/components/editor/RichTextEditor'
import { downloadBlob } from '@/lib/download'
import { useOfficeCollabDocument } from '@/hooks/use-office-collab-document'
import { useBeforeUnloadGuard } from '@/hooks/use-before-unload-guard'
import { useAuthStore } from '@/stores/auth'
import { DocxReviewDialog } from './docx-review-dialog'
import { OfficeCollabPresence } from './office-collab-presence'
import {
  buildCommentMentionPayload,
  isCommentMentionForMe,
  type DocCommentMention,
} from './doc-comment-mentions'
import { commentAnchorPreview, plainTextParagraphs } from './doc-comment-anchors'
import { readImageFileAsDataUrl } from '@/lib/office-image'
import {
  patchDocxContentControls,
  readDocxContentControls,
  type DocxContentControl,
  type DocxContentControlKind,
  type DocxNewContentControl,
} from '@/lib/docx-content-controls'
import {
  extractDocxExtras,
  patchDocxExtras,
  type DocxExtras,
  type DocxExtrasPatch,
} from '@/lib/docx-extras'
import {
  defaultDocxImageSize,
  extractDocxEditorSeed,
  countDocxEditorMatches,
  parseEditorHtmlToParagraphs,
  patchDocxRichParagraphs,
  replaceDocxEditorText,
  type DocxEditableTable,
  type DocxHeaderFooterAlignment,
  type DocxHeaderFooterParagraph,
  type DocxHeaderFooterRun,
  type DocxSectionHeaderFooter,
  type DocxSectionHeaderFooterPatch,
  type DocxImageCrop,
  type DocxImagePatch,
  type DocxImageSizeEdit,
  type DocxImageWrap,
  type DocxNewImage,
  type DocxLineNumbering,
  type DocxPageLayout,
  type DocxPageLayoutPatch,
  type DocxPageMargins,
  type DocxPatchReason,
  type DocxTableCellAlign,
  type DocxTableCellBorders,
  type DocxTableCellStyle,
  type DocxTableCellVertical,
  type DocxTableAlign,
  type DocxTableMerge,
  type DocxTableBorders,
  type DocxTablePatch,
} from '@/lib/docx-revision'

const DOC_TABLE_CELL_BORDER_LINE_COLOR = '#000000'

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

type SelectionAiAction = 'polish' | 'shorten' | 'expand' | 'translate' | 'continue' | 'custom'

const SELECTION_AI_ACTIONS: ReadonlyArray<{
  action: Exclude<SelectionAiAction, 'custom'>
  labelKey: string
}> = [
  { action: 'polish', labelKey: 'aiPolish' },
  { action: 'shorten', labelKey: 'aiShorten' },
  { action: 'expand', labelKey: 'aiExpand' },
  { action: 'translate', labelKey: 'aiTranslate' },
  { action: 'continue', labelKey: 'aiContinue' },
]

const DEFAULT_PAGE_LAYOUT: DocxPageLayout = {
  paper: 'A4',
  orientation: 'portrait',
  margin: 'custom',
  margins: { top: 1440, right: 1800, bottom: 1440, left: 1800 },
  backgroundColor: null,
  pageBorders: null,
  header: '',
  footer: '',
  pageNumber: false,
  pageNumberFormat: 'decimal',
  pageNumberStart: null,
  differentFirstPage: false,
  firstHeader: '',
  firstFooter: '',
  differentOddEvenPages: false,
  evenHeader: '',
  evenFooter: '',
  verticalAlignment: 'top',
  mirrorMargins: false,
  gutter: 0,
  headerDistance: 851,
  footerDistance: 992,
  lineNumbering: null,
  watermark: '',
  columns: 1,
  sections: [],
}

const TABLE_SHADE_OPTIONS = [
  { value: '', labelKey: 'shadeNone' },
  { value: 'E8EEF7', labelKey: 'shadeBlue' },
  { value: 'DCFCE7', labelKey: 'shadeGreen' },
  { value: 'FEF3C7', labelKey: 'shadeYellow' },
  { value: 'FEE2E2', labelKey: 'shadeRed' },
  { value: 'F3F4F6', labelKey: 'shadeGray' },
] as const

const TWIPS_PER_CM = 1440 / 2.54

const PAGE_MARGIN_PRESETS: Record<'narrow' | 'normal' | 'wide', DocxPageMargins> = {
  narrow: { top: 720, right: 720, bottom: 720, left: 720 },
  normal: { top: 1440, right: 1800, bottom: 1440, left: 1800 },
  wide: { top: 1800, right: 2880, bottom: 1800, left: 2880 },
}

function samePageBorders(
  left: DocxPageLayout['pageBorders'],
  right: DocxPageLayout['pageBorders'],
): boolean {
  if (left === right) return true
  if (!left || !right) return false
  return (
    left.top === right.top &&
    left.right === right.right &&
    left.bottom === right.bottom &&
    left.left === right.left &&
    left.style === right.style &&
    left.size === right.size &&
    left.color === right.color
  )
}

function samePageMargins(left: DocxPageMargins, right: DocxPageMargins): boolean {
  return (
    left.top === right.top &&
    left.right === right.right &&
    left.bottom === right.bottom &&
    left.left === right.left
  )
}

function cmValueToMarginTwips(value: string): number | null {
  if (!value.trim()) return null
  const cm = Number(value)
  if (!Number.isFinite(cm) || cm < 0) return null
  const twips = Math.round(cm * TWIPS_PER_CM)
  return twips >= 0 && twips <= 100000 ? twips : null
}

function twipsToCmValue(twips: number | null | undefined): string {
  if (twips === null || twips === undefined) return ''
  return String(Number((twips / TWIPS_PER_CM).toFixed(2)))
}

function cmValueToTwips(value: string): number | null {
  if (!value.trim()) return null
  const cm = Number(value)
  if (!Number.isFinite(cm) || cm <= 0) return null
  const twips = Math.round(cm * TWIPS_PER_CM)
  return twips >= 20 && twips <= 100000 ? twips : null
}

/** WPS 式字数统计：中文按字、英文与数字按词计。 */
function countWords(html: string): { words: number; chars: number } {
  if (typeof DOMParser === 'undefined') return { words: 0, chars: 0 }
  const text = new DOMParser().parseFromString(html, 'text/html').body.textContent ?? ''
  const chars = text.replace(/\s/g, '').length
  const cjk = (text.match(/[\u3400-\u9fff\uf900-\ufaff]/g) ?? []).length
  const latin = (text.match(/[A-Za-z0-9]+/g) ?? []).length
  return { words: cjk + latin, chars }
}

interface DocEditPanelProps {
  readonly file: Blob
  readonly name: string
  readonly onClose: () => void
  /** 保存成功后把编辑稿交给查看器刷新预览。 */
  readonly onSaved?: (blob: Blob, name: string) => void
  /** 工作区文件 ID:传入后启用多人实时协同(正文与全部编辑态字段)。 */
  readonly collabFileId?: string
  /**
   * 把「是否有未保存修改 / 保存」两个能力交给查看器:查看器点打印前若编辑面板有未保存的改稿,
   * 会先走一次自动保存再切回预览打印,不能悄悄丢掉用户没保存的修改。
   */
  readonly registerSaveHandle?: (
    handle: {
      isDirty: () => boolean
      save: () => Promise<boolean>
    } | null,
  ) => void
  /** 本地关联文件写回原文件模式：保存时由查看器写回原文件，不再额外下载一份编辑稿副本。 */
  readonly skipDownloadOnSave?: boolean
}

interface UiDocImage {
  readonly id: string
  readonly sourceIndex?: number
  readonly name: string
  readonly src: string
  readonly patchSrc: string
  readonly widthCm: number
  readonly heightCm: number
  readonly rotation: number
  readonly crop: DocxImageCrop
  readonly wrap: DocxImageWrap
  readonly added?: boolean
}

/** 协同上行时省略与 src 重复的 patchSrc，避免图片数据在状态补丁里成倍膨胀。 */
type CollabDocImage = Omit<UiDocImage, 'patchSrc'> & { readonly patchSrc?: string }

interface UiDocImageDraft {
  readonly widthCm: number
  readonly heightCm: number
  readonly rotation: number
  readonly crop: DocxImageCrop
  readonly wrap: DocxImageWrap
}

const EMPTY_IMAGE_CROP: DocxImageCrop = { left: 0, top: 0, right: 0, bottom: 0 }

function normalizeRotation(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.round((((value % 360) + 360) % 360) * 10) / 10
}

function normalizeCrop(crop: DocxImageCrop): DocxImageCrop {
  const clamp = (value: number): number =>
    Number.isFinite(value) ? Math.round(Math.min(0.98, Math.max(0, value)) * 1000) / 1000 : 0
  let left = clamp(crop.left)
  let right = clamp(crop.right)
  let top = clamp(crop.top)
  let bottom = clamp(crop.bottom)
  if (left + right > 0.98) {
    const scale = 0.98 / (left + right)
    left = Math.round(left * scale * 1000) / 1000
    right = Math.round(right * scale * 1000) / 1000
  }
  if (top + bottom > 0.98) {
    const scale = 0.98 / (top + bottom)
    top = Math.round(top * scale * 1000) / 1000
    bottom = Math.round(bottom * scale * 1000) / 1000
  }
  return { left, top, right, bottom }
}

function sameCrop(left: DocxImageCrop, right: DocxImageCrop): boolean {
  return (
    left.left === right.left &&
    left.top === right.top &&
    left.right === right.right &&
    left.bottom === right.bottom
  )
}

function editedFileName(name: string, suffix: string): string {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? `${name.slice(0, dot)}-${suffix}${name.slice(dot)}` : `${name}-${suffix}.docx`
}

function reasonText(reason: DocxPatchReason | undefined, t: (key: string) => string): string {
  switch (reason) {
    case 'textbox-unsupported':
      return t('reasonTextbox')
    case 'layout-mismatch':
      return t('reasonLayout')
    case 'empty-document':
      return t('reasonEmpty')
    case 'image-invalid':
      return t('reasonImageInvalid')
    case 'image-missing':
      return t('reasonImageMissing')
    case 'table-invalid':
      return t('reasonTableInvalid')
    case 'table-missing':
      return t('reasonTableMissing')
    case 'not-docx':
    case 'no-document':
    case 'zip-failed':
    case 'xml-failed':
      return t('reasonReadFailed')
    default:
      return t('reasonSaveFailed')
  }
}

function imageTestKey(image: UiDocImage): string {
  return image.added ? image.id.replace(':', '-') : String(image.sourceIndex)
}

function sameTableRows(
  left: readonly (readonly string[])[],
  right: readonly (readonly string[])[],
): boolean {
  if (left.length !== right.length) return false
  return left.every(
    (row, index) =>
      row.length === right[index]!.length && row.every((cell, col) => cell === right[index]![col]),
  )
}

function cloneTableCellBorders(
  borders: DocxTableCellBorders | null | undefined,
): DocxTableCellBorders | null | undefined {
  if (borders === null || borders === undefined) return borders
  return { top: borders.top, right: borders.right, bottom: borders.bottom, left: borders.left }
}

function cloneTableCellStyle(
  style: DocxTableCellStyle | null | undefined,
): DocxTableCellStyle | null {
  if (!style) return null
  const next: {
    align?: DocxTableCellAlign
    bold?: boolean
    italic?: boolean
    underline?: boolean
    strike?: boolean
    fontSize?: number | null
    color?: string | null
    shade?: string | null
    vertical?: DocxTableCellVertical | null
    borders?: DocxTableCellBorders | null
  } = {}
  if (style.align !== undefined) next.align = style.align
  if (style.bold !== undefined) next.bold = style.bold
  if (style.italic !== undefined) next.italic = style.italic
  if (style.underline !== undefined) next.underline = style.underline
  if (style.strike !== undefined) next.strike = style.strike
  if (style.fontSize !== undefined) next.fontSize = style.fontSize
  if (style.color !== undefined) next.color = style.color
  if (style.shade !== undefined) next.shade = style.shade
  if (style.vertical !== undefined) next.vertical = style.vertical
  if (style.borders !== undefined) next.borders = cloneTableCellBorders(style.borders)
  return Object.keys(next).length > 0 ? next : null
}

function normalizeTableCellStyle(style: {
  align?: DocxTableCellAlign
  bold?: boolean
  italic?: boolean
  underline?: boolean
  strike?: boolean
  fontSize?: number | null
  color?: string | null
  shade?: string | null
  vertical?: DocxTableCellVertical | null
  borders?: DocxTableCellBorders | null
}): DocxTableCellStyle | null {
  const next: {
    align?: DocxTableCellAlign
    bold?: boolean
    italic?: boolean
    underline?: boolean
    strike?: boolean
    fontSize?: number | null
    color?: string | null
    shade?: string | null
    vertical?: DocxTableCellVertical | null
    borders?: DocxTableCellBorders | null
  } = {}
  if (style.align !== undefined) next.align = style.align
  if (style.bold !== undefined) next.bold = style.bold
  if (style.italic !== undefined) next.italic = style.italic
  if (style.underline !== undefined) next.underline = style.underline
  if (style.strike !== undefined) next.strike = style.strike
  if (style.fontSize !== undefined) next.fontSize = style.fontSize
  if (style.color !== undefined) next.color = style.color
  if (style.shade !== undefined) next.shade = style.shade
  if (style.vertical !== undefined) next.vertical = style.vertical
  if (style.borders !== undefined) next.borders = cloneTableCellBorders(style.borders)
  return Object.keys(next).length > 0 ? next : null
}

function sameTableCellBorders(
  left: DocxTableCellBorders | null | undefined,
  right: DocxTableCellBorders | null | undefined,
): boolean {
  if (left === null || left === undefined || right === null || right === undefined) {
    return (left ?? undefined) === (right ?? undefined)
  }
  return (
    left.top === right.top &&
    left.right === right.right &&
    left.bottom === right.bottom &&
    left.left === right.left
  )
}

function tableCellBorderPresetOf(borders: DocxTableCellBorders | null | undefined): string {
  if (!borders) return ''
  if (borders.top && borders.right && borders.bottom && borders.left) return 'all'
  if (!borders.top && !borders.right && !borders.bottom && !borders.left) return 'none'
  if (borders.top && !borders.right && !borders.bottom && !borders.left) return 'top'
  if (!borders.top && !borders.right && borders.bottom && !borders.left) return 'bottom'
  if (!borders.top && !borders.right && !borders.bottom && borders.left) return 'left'
  if (!borders.top && borders.right && !borders.bottom && !borders.left) return 'right'
  return ''
}

function sameTableBorders(
  left: DocxTableBorders | null | undefined,
  right: DocxTableBorders | null | undefined,
): boolean {
  if (left === null || left === undefined || right === null || right === undefined) {
    return (left ?? undefined) === (right ?? undefined)
  }
  return (
    left.top === right.top &&
    left.right === right.right &&
    left.bottom === right.bottom &&
    left.left === right.left &&
    left.insideH === right.insideH &&
    left.insideV === right.insideV
  )
}

function tableBordersPresetOf(borders: DocxTableBorders | null | undefined): string {
  if (!borders) return ''
  const outer = borders.top && borders.right && borders.bottom && borders.left
  const inside = borders.insideH && borders.insideV
  if (outer && inside) return 'all'
  if (!outer && !inside && !borders.insideH && !borders.insideV) return 'none'
  if (outer && !borders.insideH && !borders.insideV) return 'outer'
  return ''
}

function tableBordersOfPreset(preset: string): DocxTableBorders | null {
  if (!preset) return null
  if (preset === 'all') {
    return { top: true, right: true, bottom: true, left: true, insideH: true, insideV: true }
  }
  if (preset === 'none') {
    return { top: false, right: false, bottom: false, left: false, insideH: false, insideV: false }
  }
  if (preset === 'outer') {
    return { top: true, right: true, bottom: true, left: true, insideH: false, insideV: false }
  }
  return null
}

function tableCellBordersOfPreset(preset: string): DocxTableCellBorders | null {
  if (!preset) return null
  const top = preset === 'all' || preset === 'top'
  const right = preset === 'all' || preset === 'right'
  const bottom = preset === 'all' || preset === 'bottom'
  const left = preset === 'all' || preset === 'left'
  return { top, right, bottom, left }
}

function cloneTableCellStyles(
  styles: readonly (readonly (DocxTableCellStyle | null | undefined)[])[],
): (DocxTableCellStyle | null)[][] {
  return styles.map((row) => row.map((style) => cloneTableCellStyle(style)))
}

function sameTableCellStyle(
  left: DocxTableCellStyle | null | undefined,
  right: DocxTableCellStyle | null | undefined,
): boolean {
  return (
    (left?.align ?? undefined) === (right?.align ?? undefined) &&
    (left?.bold ?? undefined) === (right?.bold ?? undefined) &&
    (left?.italic ?? undefined) === (right?.italic ?? undefined) &&
    (left?.underline ?? undefined) === (right?.underline ?? undefined) &&
    (left?.strike ?? undefined) === (right?.strike ?? undefined) &&
    (left?.fontSize ?? undefined) === (right?.fontSize ?? undefined) &&
    (left?.color ?? undefined) === (right?.color ?? undefined) &&
    (left?.shade ?? undefined) === (right?.shade ?? undefined) &&
    (left?.vertical ?? undefined) === (right?.vertical ?? undefined) &&
    sameTableCellBorders(left?.borders, right?.borders)
  )
}

function sameTableCellStyles(
  left: readonly (readonly (DocxTableCellStyle | null | undefined)[])[],
  right: readonly (readonly (DocxTableCellStyle | null | undefined)[])[],
): boolean {
  if (left.length !== right.length) return false
  return left.every(
    (row, index) =>
      row.length === right[index]!.length &&
      row.every((style, col) => sameTableCellStyle(style, right[index]![col])),
  )
}

interface UiTableDraft {
  rows: string[][]
  rowOrigins: (number | null)[]
  colOrigins: (number | null)[]
  cellStyles: (DocxTableCellStyle | null)[][]
  colWidths: (number | null)[]
  rowHeights: (number | null)[]
  tableAlign: DocxTableAlign | null
  repeatHeader: boolean
  cellPadding: number | null
  tableBorders: DocxTableBorders | null
  merges: DocxTableMerge[]
}

/** 一次可撤销的文档编辑快照：覆盖正文、页面、批注脚注、内容控件、表格与图片的全部编辑状态。 */
interface DocEditorSnapshot {
  readonly html: string
  readonly images: UiDocImage[]
  readonly tables: readonly DocxEditableTable[]
  readonly pageLayout: DocxPageLayout
  readonly sectionCount: number
  readonly insertSectionBreak: boolean
  readonly sectionBreakParagraph: number
  readonly extras: DocxExtras
  readonly deletedCommentIds: number[]
  readonly commentEdits: Record<number, string>
  readonly footnoteEdits: Record<number, string>
  readonly deletedFootnoteIds: number[]
  readonly tocEnabled: boolean
  readonly tocUpdateRequested: boolean
  readonly contentControls: DocxContentControl[]
  readonly controlDrafts: Record<number, { checked?: boolean; value?: string }>
  readonly pendingControls: DocxNewContentControl[]
  readonly tableDrafts: Record<number, UiTableDraft>
  readonly imageDrafts: Record<string, string>
  readonly imageSizeDrafts: Record<string, UiDocImageDraft>
}

const DOC_HISTORY_LIMIT = 50

function sameTableMerges(
  left: readonly DocxTableMerge[],
  right: readonly DocxTableMerge[],
): boolean {
  if (left.length !== right.length) return false
  const normalize = (merges: readonly DocxTableMerge[]) =>
    [...merges].map((merge) => `${merge.row}:${merge.col}:${merge.rowSpan}:${merge.colSpan}`).sort()
  const leftKeys = normalize(left)
  const rightKeys = normalize(right)
  return leftKeys.every((key, index) => key === rightKeys[index])
}

function mergeAnchorOf(
  merges: readonly DocxTableMerge[],
  row: number,
  col: number,
): DocxTableMerge | undefined {
  return merges.find((merge) => merge.row === row && merge.col === col)
}

function isMergeCovered(merges: readonly DocxTableMerge[], row: number, col: number): boolean {
  return merges.some(
    (merge) =>
      !(merge.row === row && merge.col === col) &&
      row >= merge.row &&
      row < merge.row + merge.rowSpan &&
      col >= merge.col &&
      col < merge.col + merge.colSpan,
  )
}

function initialTableDraft(table: DocxEditableTable): UiTableDraft {
  return {
    rows: table.rows.map((row) => [...row]),
    rowOrigins: table.rows.map((_, index) => index),
    colOrigins: Array.from({ length: table.colCount }, (_, index) => index),
    cellStyles: Array.from({ length: table.rowCount }, (_, row) =>
      Array.from({ length: table.colCount }, (_, col) =>
        cloneTableCellStyle(table.cellStyles[row]?.[col]),
      ),
    ),
    colWidths: Array.from({ length: table.colCount }, (_, col) => table.colWidths[col] ?? null),
    rowHeights: Array.from({ length: table.rowCount }, (_, row) => table.rowHeights[row] ?? null),
    tableAlign: table.tableAlign,
    repeatHeader: table.repeatHeader,
    cellPadding: table.cellPadding,
    tableBorders: table.tableBorders ? { ...table.tableBorders } : null,
    merges: table.merges.map((merge) => ({ ...merge })),
  }
}

function sameTableOrigins(
  left: readonly (number | null)[],
  right: readonly (number | null)[],
): boolean {
  return left.length === right.length && left.every((origin, index) => origin === right[index])
}

/** 比较两份编辑快照的内容是否一致：只认序列化结果，忽略对象引用被重建造成的假变化。 */
function sameDocEditorSnapshot(left: DocEditorSnapshot, right: DocEditorSnapshot): boolean {
  try {
    return JSON.stringify(left) === JSON.stringify(right)
  } catch {
    return left === right
  }
}

/** 取正文纯文本（折叠空白）：用于识别编辑器挂载后对初稿正文的重新序列化。 */
function normalizedDocPlainText(html: string): string {
  if (typeof DOMParser === 'undefined') return html.replace(/\s+/g, ' ').trim()
  try {
    const doc = new DOMParser().parseFromString(html, 'text/html')
    return (doc.body?.textContent ?? '').replace(/\s+/g, ' ').trim()
  } catch {
    return html.replace(/\s+/g, ' ').trim()
  }
}

/** 编辑器把初稿正文重新序列化（属性写法、空白差异）时，文字与其余状态都没变，不算用户编辑。 */
function isEditorReserializeOnly(left: DocEditorSnapshot, right: DocEditorSnapshot): boolean {
  if (left.html === right.html) return false
  if (normalizedDocPlainText(left.html) !== normalizedDocPlainText(right.html)) return false
  return JSON.stringify({ ...left, html: '' }) === JSON.stringify({ ...right, html: '' })
}

/**
 * 统一办公系统的文档编辑面板：
 * 复用现成富文本工具栏（加粗/标题/列表/对齐/撤销重做等）+ 既有 docx 段落写回引擎，
 * 并支持正文图片插入、替换、删除与尺寸调整；保存后导出 Word 编辑稿。
 */
export function DocEditPanel({
  file,
  name,
  onClose,
  onSaved,
  collabFileId,
  registerSaveHandle,
  skipDownloadOnSave = false,
}: DocEditPanelProps) {
  const t = useTranslations('docEdit')
  const editorRef = React.useRef<RichTextEditorHandle | null>(null)
  const [html, setHtml] = React.useState('')
  const [originalBytes, setOriginalBytes] = React.useState<Uint8Array | null>(null)
  const [originalText, setOriginalText] = React.useState('')
  const [images, setImages] = React.useState<UiDocImage[]>([])
  const [tables, setTables] = React.useState<readonly DocxEditableTable[]>([])
  const [originalPageLayout, setOriginalPageLayout] =
    React.useState<DocxPageLayout>(DEFAULT_PAGE_LAYOUT)
  const [pageLayout, setPageLayout] = React.useState<DocxPageLayout>(DEFAULT_PAGE_LAYOUT)
  const [sectionCount, setSectionCount] = React.useState(1)
  const [insertSectionBreak, setInsertSectionBreak] = React.useState(false)
  const [sectionBreakParagraph, setSectionBreakParagraph] = React.useState(1)
  const [activeSectionIndex, setActiveSectionIndex] = React.useState(0)
  const [extras, setExtras] = React.useState<DocxExtras>({
    comments: [],
    footnotes: [],
    hasToc: false,
  })
  const [deletedCommentIds, setDeletedCommentIds] = React.useState<number[]>([])
  const [commentEdits, setCommentEdits] = React.useState<Record<number, string>>({})
  const [footnoteEdits, setFootnoteEdits] = React.useState<Record<number, string>>({})
  const [deletedFootnoteIds, setDeletedFootnoteIds] = React.useState<number[]>([])
  const [commentParagraph, setCommentParagraph] = React.useState(1)
  const [commentText, setCommentText] = React.useState('')
  const currentUser = useAuthStore((state) => state.user)
  const currentUserName = currentUser?.nickname || currentUser?.username || currentUser?.email || ''
  const seenMentionIdsRef = React.useRef(new Set<string>())
  const lastNotifiedCommentRef = React.useRef<string | null>(null)
  const paragraphTexts = React.useMemo(() => plainTextParagraphs(originalText), [originalText])
  const [footnoteParagraph, setFootnoteParagraph] = React.useState(1)
  const [footnoteText, setFootnoteText] = React.useState('')
  const [tocEnabled, setTocEnabled] = React.useState(false)
  const [tocUpdateRequested, setTocUpdateRequested] = React.useState(false)
  const [contentControls, setContentControls] = React.useState<DocxContentControl[]>([])
  const [controlDrafts, setControlDrafts] = React.useState<
    Record<number, { checked?: boolean; value?: string }>
  >({})
  const [newControlKind, setNewControlKind] = React.useState<DocxContentControlKind>('checkbox')
  const [newControlTitle, setNewControlTitle] = React.useState('')
  const [newControlValue, setNewControlValue] = React.useState('')
  const [newControlOptions, setNewControlOptions] = React.useState('')
  const [pendingControls, setPendingControls] = React.useState<DocxNewContentControl[]>([])
  const [tableDrafts, setTableDrafts] = React.useState<Record<number, UiTableDraft>>({})
  const [activeTableCell, setActiveTableCell] = React.useState<{
    tableIndex: number
    rowIndex: number
    colIndex: number
  } | null>(null)
  const [tableRangeSelect, setTableRangeSelect] = React.useState<{
    tableIndex: number
    anchorRow: number
    anchorCol: number
    focusRow: number
    focusCol: number
    dragging: boolean
  } | null>(null)
  const [newTableRows, setNewTableRows] = React.useState('2')
  const [newTableCols, setNewTableCols] = React.useState('3')
  const [appendTableRequest, setAppendTableRequest] = React.useState<{
    rows: number
    cols: number
  } | null>(null)
  const [originalImageSources, setOriginalImageSources] = React.useState<number[]>([])
  const [imageDrafts, setImageDrafts] = React.useState<Record<string, string>>({})
  const [imageSizeDrafts, setImageSizeDrafts] = React.useState<Record<string, UiDocImageDraft>>({})
  const [loading, setLoading] = React.useState(true)
  const [loadError, setLoadError] = React.useState('')
  const [saving, setSaving] = React.useState(false)
  const [findOpen, setFindOpen] = React.useState(false)
  const findInputRef = React.useRef<HTMLInputElement>(null)
  const [reviewOpen, setReviewOpen] = React.useState(false)
  const [trackChanges, setTrackChanges] = React.useState(false)
  const [findText, setFindText] = React.useState('')
  const [replaceText, setReplaceText] = React.useState('')
  const [matchCase, setMatchCase] = React.useState(false)
  const [activeMatch, setActiveMatch] = React.useState(0)
  React.useEffect(() => {
    if (findOpen) findInputRef.current?.focus()
  }, [findOpen])
  const nextImageKey = React.useRef(0)
  const imageInputRef = React.useRef<HTMLInputElement>(null)
  const imageInputTarget = React.useRef<string | null>(null)
  const [aiOpen, setAiOpen] = React.useState(false)
  const [aiInstruction, setAiInstruction] = React.useState('')
  const [aiResult, setAiResult] = React.useState('')
  const [aiBusyAction, setAiBusyAction] = React.useState<SelectionAiAction | null>(null)
  const aiRangeRef = React.useRef<{ from: number; to: number; text: string } | null>(null)
  const historyRef = React.useRef<{
    past: DocEditorSnapshot[]
    future: DocEditorSnapshot[]
    present: DocEditorSnapshot | null
  }>({ past: [], future: [], present: null })
  const restoringHistoryRef = React.useRef(false)
  const resetHistoryRef = React.useRef(true)
  /** 载入完成时刻：富文本编辑器挂载后立刻会重新序列化正文，极短窗口内只改写法不改文字的变化不算编辑。 */
  const loadedAtRef = React.useRef(0)
  const [historyState, setHistoryState] = React.useState({ canUndo: false, canRedo: false })
  useBeforeUnloadGuard(historyState.canUndo)

  const editorSnapshot = React.useMemo<DocEditorSnapshot>(
    () => ({
      html,
      images,
      tables,
      pageLayout,
      sectionCount,
      insertSectionBreak,
      sectionBreakParagraph,
      extras,
      deletedCommentIds,
      commentEdits,
      footnoteEdits,
      deletedFootnoteIds,
      tocEnabled,
      tocUpdateRequested,
      contentControls,
      controlDrafts,
      pendingControls,
      tableDrafts,
      imageDrafts,
      imageSizeDrafts,
    }),
    [
      html,
      images,
      tables,
      pageLayout,
      sectionCount,
      insertSectionBreak,
      sectionBreakParagraph,
      extras,
      deletedCommentIds,
      commentEdits,
      footnoteEdits,
      deletedFootnoteIds,
      tocEnabled,
      tocUpdateRequested,
      contentControls,
      controlDrafts,
      pendingControls,
      tableDrafts,
      imageDrafts,
      imageSizeDrafts,
    ],
  )

  const restoreSnapshot = React.useCallback((snapshot: DocEditorSnapshot) => {
    setHtml(snapshot.html)
    setImages(snapshot.images)
    setTables(snapshot.tables)
    setPageLayout(snapshot.pageLayout)
    setSectionCount(snapshot.sectionCount)
    setInsertSectionBreak(snapshot.insertSectionBreak)
    setSectionBreakParagraph(snapshot.sectionBreakParagraph)
    setExtras(snapshot.extras)
    setDeletedCommentIds(snapshot.deletedCommentIds)
    setCommentEdits(snapshot.commentEdits)
    setFootnoteEdits(snapshot.footnoteEdits)
    setDeletedFootnoteIds(snapshot.deletedFootnoteIds)
    setTocEnabled(snapshot.tocEnabled)
    setTocUpdateRequested(snapshot.tocUpdateRequested)
    setContentControls(snapshot.contentControls)
    setControlDrafts(snapshot.controlDrafts)
    setPendingControls(snapshot.pendingControls)
    setTableDrafts(snapshot.tableDrafts)
    setImageDrafts(snapshot.imageDrafts)
    setImageSizeDrafts(snapshot.imageSizeDrafts)
    setActiveTableCell(null)
    setTableRangeSelect(null)
  }, [])

  const undo = React.useCallback(() => {
    const history = historyRef.current
    const previous = history.past[history.past.length - 1]
    if (!previous) return
    history.past = history.past.slice(0, -1)
    if (history.present) {
      history.future = [history.present, ...history.future].slice(0, DOC_HISTORY_LIMIT)
    }
    history.present = previous
    restoringHistoryRef.current = true
    restoreSnapshot(previous)
    setHistoryState({ canUndo: history.past.length > 0, canRedo: history.future.length > 0 })
  }, [restoreSnapshot])

  const redo = React.useCallback(() => {
    const history = historyRef.current
    const next = history.future[0]
    if (!next) return
    history.future = history.future.slice(1)
    if (history.present) {
      history.past = [...history.past.slice(-(DOC_HISTORY_LIMIT - 1)), history.present]
    }
    history.present = next
    restoringHistoryRef.current = true
    restoreSnapshot(next)
    setHistoryState({ canUndo: history.past.length > 0, canRedo: history.future.length > 0 })
  }, [restoreSnapshot])

  const handleRootKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.nativeEvent.isComposing) return
      const mod = event.metaKey || event.ctrlKey
      if (!mod) return
      const key = event.key.toLowerCase()
      if (key === 'z') {
        event.preventDefault()
        event.stopPropagation()
        if (event.shiftKey) redo()
        else undo()
        return
      }
      if (key === 'y') {
        event.preventDefault()
        event.stopPropagation()
        redo()
      } else if (key === 'f') {
        event.preventDefault()
        event.stopPropagation()
        setFindOpen(true)
        findInputRef.current?.focus()
      }
    },
    [redo, undo],
  )

  // 任意编辑状态发生变化就记入历史；撤销/重做回放与协同远端覆盖不记为新的本地步骤。
  React.useEffect(() => {
    if (loading || loadError) return
    const snapshot = editorSnapshot
    const history = historyRef.current
    if (resetHistoryRef.current) {
      resetHistoryRef.current = false
      restoringHistoryRef.current = false
      history.past = []
      history.future = []
      history.present = snapshot
      loadedAtRef.current = Date.now()
      setHistoryState({ canUndo: false, canRedo: false })
      return
    }
    if (restoringHistoryRef.current) {
      restoringHistoryRef.current = false
      history.present = snapshot
      setHistoryState({ canUndo: history.past.length > 0, canRedo: history.future.length > 0 })
      return
    }
    if (!history.present) {
      history.present = snapshot
      setHistoryState({ canUndo: history.past.length > 0, canRedo: history.future.length > 0 })
      return
    }
    // 还没有任何可撤销/重做步骤且内容完全一致时，只是状态对象被重建（协同回显、远端状态重放等），
    // 不记为新的编辑步骤；否则刚进编辑什么都没改也会点亮撤销、退出还弹「有未保存的修改」。
    if (
      history.past.length === 0 &&
      history.future.length === 0 &&
      sameDocEditorSnapshot(history.present, snapshot)
    ) {
      history.present = snapshot
      return
    }
    // 刚载入时富文本编辑器会把初稿正文重新序列化一遍（属性写法/空白差异，文字不变），
    // 这不是用户编辑：载入短窗口内且其余状态全同时，直接把它当成同一初始态，不记撤销步骤。
    if (
      history.past.length === 0 &&
      history.future.length === 0 &&
      Date.now() - loadedAtRef.current < 1500 &&
      isEditorReserializeOnly(history.present, snapshot)
    ) {
      history.present = snapshot
      return
    }
    history.past = [...history.past.slice(-(DOC_HISTORY_LIMIT - 1)), history.present]
    history.future = []
    history.present = snapshot
    setHistoryState({ canUndo: history.past.length > 0, canRedo: false })
  }, [editorSnapshot, loading, loadError])

  async function runSelectionAi(action: SelectionAiAction) {
    const selection = editorRef.current?.getTextSelection?.()
    if (!selection) {
      toast.error(t('aiSelectionEmpty'))
      return
    }
    const instruction = aiInstruction.trim()
    if (action === 'custom' && !instruction) {
      toast.error(t('aiInstructionRequired'))
      return
    }
    setAiBusyAction(action)
    setAiResult('')
    try {
      const res = await fetchApi<{ content: string; action: string }>('/api/office/transform', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: selection.text,
          action,
          ...(action === 'custom' ? { instruction } : {}),
        }),
        timeoutMs: 120_000,
      })
      if (!res.success) throw new Error(res.error || 'AI_ERROR')
      aiRangeRef.current = selection
      setAiResult(res.data.content)
    } catch {
      toast.error(t('aiFailed'))
    } finally {
      setAiBusyAction(null)
    }
  }

  function applySelectionAiResult() {
    const range = aiRangeRef.current
    if (!range || !aiResult) return
    const replaced = editorRef.current?.replaceTextRange?.(
      range.from,
      range.to,
      range.text,
      aiResult,
    )
    if (!replaced) {
      toast.error(t('aiRangeChanged'))
      return
    }
    aiRangeRef.current = null
    setAiResult('')
    toast.success(t('aiApplied'))
  }

  React.useEffect(() => {
    let cancelled = false
    resetHistoryRef.current = true
    setLoading(true)
    setLoadError('')
    setHtml('')
    setOriginalBytes(null)
    setOriginalText('')
    setImages([])
    setTables([])
    setOriginalPageLayout(DEFAULT_PAGE_LAYOUT)
    setPageLayout(DEFAULT_PAGE_LAYOUT)
    setSectionCount(1)
    setInsertSectionBreak(false)
    setSectionBreakParagraph(1)
    setExtras({ comments: [], footnotes: [], hasToc: false })
    setDeletedCommentIds([])
    setCommentEdits({})
    setFootnoteEdits({})
    setDeletedFootnoteIds([])
    setCommentParagraph(1)
    setCommentText('')
    lastNotifiedCommentRef.current = null
    setFootnoteParagraph(1)
    setFootnoteText('')
    setTocEnabled(false)
    setTocUpdateRequested(false)
    setContentControls([])
    setControlDrafts({})
    setNewControlKind('checkbox')
    setNewControlTitle('')
    setNewControlValue('')
    setNewControlOptions('')
    setPendingControls([])
    setTableDrafts({})
    setActiveTableCell(null)
    setTableRangeSelect(null)
    setOriginalImageSources([])
    setImageDrafts({})
    setImageSizeDrafts({})
    nextImageKey.current = 0
    imageInputTarget.current = null
    void file
      .arrayBuffer()
      .then(async (buffer) => {
        const bytes = new Uint8Array(buffer)
        const seed = await extractDocxEditorSeed(bytes)
        if (cancelled) return
        if (seed.reason || (!seed.html && seed.images.length === 0)) {
          setLoadError(reasonText(seed.reason, t))
          return
        }
        setOriginalBytes(bytes)
        setOriginalText(seed.paragraphs.join('\n'))
        setHtml(seed.html)
        setImages(
          seed.images.map((image) => ({
            id: `image:${image.sourceIndex}`,
            sourceIndex: image.sourceIndex,
            name: image.name,
            src: image.src,
            patchSrc: image.src,
            widthCm: image.widthCm,
            heightCm: image.heightCm,
            rotation: image.rotation,
            crop: image.crop,
            wrap: image.wrap,
          })),
        )
        setOriginalImageSources(seed.images.map((image) => image.sourceIndex))
        setTables(seed.tables)
        setOriginalPageLayout(seed.pageLayout)
        setPageLayout(seed.pageLayout)
        setSectionCount(seed.sectionCount)
        setSectionBreakParagraph(1)
        const loadedExtras = await extractDocxExtras(bytes)
        const loadedControls = await readDocxContentControls(bytes)
        if (cancelled) return
        setExtras(loadedExtras)
        setTocEnabled(loadedExtras.hasToc)
        setTocUpdateRequested(false)
        setContentControls(loadedControls)
      })
      .catch(() => {
        if (!cancelled) setLoadError(t('reasonReadFailed'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [file, t])

  const imageSrcOf = (image: UiDocImage): string => imageDrafts[image.id] ?? image.src
  const imageDraftOf = (image: UiDocImage): UiDocImageDraft =>
    imageSizeDrafts[image.id] ?? {
      widthCm: image.widthCm,
      heightCm: image.heightCm,
      rotation: image.rotation,
      crop: image.crop,
      wrap: image.wrap,
    }

  const resetImage = (image: UiDocImage) => {
    setImageDrafts((prev) => {
      if (!(image.id in prev)) return prev
      const next = { ...prev }
      delete next[image.id]
      return next
    })
    setImageSizeDrafts((prev) => {
      if (!(image.id in prev)) return prev
      const next = { ...prev }
      delete next[image.id]
      return next
    })
  }

  const chooseAddImage = () => {
    imageInputTarget.current = '__add__'
    const input = imageInputRef.current
    if (input) {
      input.value = ''
      input.click()
    }
  }

  const chooseReplaceImage = (image: UiDocImage) => {
    imageInputTarget.current = image.id
    const input = imageInputRef.current
    if (input) {
      input.value = ''
      input.click()
    }
  }

  const deleteImage = (image: UiDocImage) => {
    setImages((prev) => prev.filter((item) => item.id !== image.id))
    setImageDrafts((prev) => {
      if (!(image.id in prev)) return prev
      const next = { ...prev }
      delete next[image.id]
      return next
    })
    setImageSizeDrafts((prev) => {
      if (!(image.id in prev)) return prev
      const next = { ...prev }
      delete next[image.id]
      return next
    })
  }

  const setImageSize = (image: UiDocImage, field: 'widthCm' | 'heightCm', value: number) => {
    if (!Number.isFinite(value)) return
    const clamped = Math.min(100, Math.max(0.2, value))
    setImageSizeDrafts((prev) => {
      const base = prev[image.id] ?? imageDraftOf(image)
      return { ...prev, [image.id]: { ...base, [field]: clamped } }
    })
  }

  const setImageRotation = (image: UiDocImage, value: number) => {
    if (!Number.isFinite(value)) return
    setImageSizeDrafts((prev) => {
      const base = prev[image.id] ?? imageDraftOf(image)
      return { ...prev, [image.id]: { ...base, rotation: normalizeRotation(value) } }
    })
  }

  const setImageCropSide = (image: UiDocImage, side: keyof DocxImageCrop, percent: number) => {
    if (!Number.isFinite(percent)) return
    const ratio = Math.min(0.98, Math.max(0, percent / 100))
    setImageSizeDrafts((prev) => {
      const base = prev[image.id] ?? imageDraftOf(image)
      return {
        ...prev,
        [image.id]: { ...base, crop: normalizeCrop({ ...base.crop, [side]: ratio }) },
      }
    })
  }

  const setImageWrap = (image: UiDocImage, wrap: DocxImageWrap) => {
    setImageSizeDrafts((prev) => {
      const base = prev[image.id] ?? imageDraftOf(image)
      return { ...prev, [image.id]: { ...base, wrap } }
    })
  }

  const handleImageInputChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const fileToRead = input.files?.[0]
    const targetId = imageInputTarget.current
    imageInputTarget.current = null
    input.value = ''
    if (!fileToRead || !targetId) return
    const dataUrl = await readImageFileAsDataUrl(fileToRead)
    if (!dataUrl) {
      toast.error(t('imagePickError'))
      return
    }
    if (targetId === '__add__') {
      const size = defaultDocxImageSize(dataUrl)
      const usedNames = new Set(images.map((image) => image.name))
      let ordinal = 1
      while (usedNames.has(t('imageName', { index: ordinal }))) ordinal += 1
      const id = `new:${nextImageKey.current++}`
      setImages((prev) => [
        ...prev,
        {
          id,
          name: t('imageName', { index: ordinal }),
          src: dataUrl,
          patchSrc: dataUrl,
          widthCm: size.widthCm,
          heightCm: size.heightCm,
          rotation: 0,
          crop: EMPTY_IMAGE_CROP,
          wrap: 'inline' as const,
          added: true,
        },
      ])
      return
    }
    setImageDrafts((prev) => ({ ...prev, [targetId]: dataUrl }))
  }

  const imageChanges = React.useMemo(() => {
    let count = originalImageSources.filter(
      (sourceIndex) => !images.some((image) => !image.added && image.sourceIndex === sourceIndex),
    ).length
    for (const image of images) {
      if (image.added) {
        count += 1
        continue
      }
      if ((imageDrafts[image.id] ?? image.src) !== image.patchSrc) count += 1
      const size = imageSizeDrafts[image.id]
      if (size) {
        if (
          size.widthCm !== image.widthCm ||
          size.heightCm !== image.heightCm ||
          size.rotation !== image.rotation ||
          !sameCrop(size.crop, image.crop) ||
          size.wrap !== image.wrap
        ) {
          count += 1
        }
      }
    }
    return count
  }, [imageDrafts, imageSizeDrafts, images, originalImageSources])

  const tableDraftOf = (table: DocxEditableTable): UiTableDraft => {
    const draft = tableDrafts[table.sourceIndex]
    return draft
      ? {
          rows: draft.rows.map((row) => [...row]),
          rowOrigins: [...draft.rowOrigins],
          colOrigins: [...draft.colOrigins],
          cellStyles: cloneTableCellStyles(draft.cellStyles),
          colWidths: [...draft.colWidths],
          rowHeights: [...draft.rowHeights],
          tableAlign: draft.tableAlign,
          repeatHeader: draft.repeatHeader,
          cellPadding: draft.cellPadding,
          tableBorders: draft.tableBorders ? { ...draft.tableBorders } : null,
          merges: draft.merges.map((merge) => ({ ...merge })),
        }
      : initialTableDraft(table)
  }

  const updateTableDraft = (
    table: DocxEditableTable,
    updater: (draft: UiTableDraft) => UiTableDraft,
  ) => {
    setTableDrafts((prev) => {
      const existing = prev[table.sourceIndex]
      const base: UiTableDraft = existing
        ? {
            rows: existing.rows.map((row) => [...row]),
            rowOrigins: [...existing.rowOrigins],
            colOrigins: [...existing.colOrigins],
            cellStyles: cloneTableCellStyles(existing.cellStyles),
            colWidths: [...existing.colWidths],
            rowHeights: [...existing.rowHeights],
            tableAlign: existing.tableAlign,
            repeatHeader: existing.repeatHeader,
            cellPadding: existing.cellPadding,
            tableBorders: existing.tableBorders ? { ...existing.tableBorders } : null,
            merges: existing.merges.map((merge) => ({ ...merge })),
          }
        : initialTableDraft(table)
      return { ...prev, [table.sourceIndex]: updater(base) }
    })
  }

  const tableMergesOf = (table: DocxEditableTable): DocxTableMerge[] => tableDraftOf(table).merges

  const mergeTableCell = (
    table: DocxEditableTable,
    rowIndex: number,
    colIndex: number,
    direction: 'right' | 'down',
  ) => {
    updateTableDraft(table, (draft) => {
      const rowCount = draft.rows.length
      const colCount = draft.rows[0]?.length ?? 0
      const anchor = mergeAnchorOf(draft.merges, rowIndex, colIndex) ?? {
        row: rowIndex,
        col: colIndex,
        rowSpan: 1,
        colSpan: 1,
      }
      const targetRow = direction === 'right' ? anchor.row : anchor.row + anchor.rowSpan
      const targetCol = direction === 'right' ? anchor.col + anchor.colSpan : anchor.col
      if (targetRow >= rowCount || targetCol >= colCount) return draft
      if (isMergeCovered(draft.merges, targetRow, targetCol)) return draft
      const target = mergeAnchorOf(draft.merges, targetRow, targetCol) ?? {
        row: targetRow,
        col: targetCol,
        rowSpan: 1,
        colSpan: 1,
      }
      if (target.rowSpan !== anchor.rowSpan || target.colSpan !== anchor.colSpan) return draft
      const top = Math.min(anchor.row, target.row)
      const left = Math.min(anchor.col, target.col)
      const bottom = Math.max(anchor.row + anchor.rowSpan, target.row + target.rowSpan)
      const right = Math.max(anchor.col + anchor.colSpan, target.col + target.colSpan)
      const texts: string[] = []
      for (let row = top; row < bottom; row += 1) {
        for (let col = left; col < right; col += 1) {
          const value = draft.rows[row]?.[col] ?? ''
          if (value.trim().length > 0) texts.push(value)
        }
      }
      const rows = draft.rows.map((rowValues, row) =>
        rowValues.map((cell, col) =>
          row >= top && row < bottom && col >= left && col < right ? '' : cell,
        ),
      )
      if (!rows[anchor.row] || anchor.col >= (rows[anchor.row]?.length ?? 0)) return draft
      rows[anchor.row]![anchor.col] = texts.join('\n')
      const remaining = draft.merges.filter(
        (merge) =>
          !(merge.row >= top && merge.row < bottom && merge.col >= left && merge.col < right),
      )
      return {
        ...draft,
        rows,
        merges: [
          ...remaining,
          { row: top, col: left, rowSpan: bottom - top, colSpan: right - left },
        ],
      }
    })
  }

  const mergeTableRange = (
    table: DocxEditableTable,
    startRow: number,
    startCol: number,
    endRow: number,
    endCol: number,
  ) => {
    updateTableDraft(table, (draft) => {
      const rowCount = draft.rows.length
      const colCount = draft.rows[0]?.length ?? 0
      let top = Math.max(0, Math.min(startRow, endRow))
      let left = Math.max(0, Math.min(startCol, endCol))
      let bottom = Math.min(rowCount, Math.max(startRow, endRow) + 1)
      let right = Math.min(colCount, Math.max(startCol, endCol) + 1)
      if (bottom - top < 2 && right - left < 2) return draft
      let expanded = true
      while (expanded) {
        expanded = false
        for (const merge of draft.merges) {
          const mTop = merge.row
          const mLeft = merge.col
          const mBottom = merge.row + merge.rowSpan
          const mRight = merge.col + merge.colSpan
          if (!(mTop < bottom && mBottom > top && mLeft < right && mRight > left)) continue
          if (mTop < top) {
            top = mTop
            expanded = true
          }
          if (mLeft < left) {
            left = mLeft
            expanded = true
          }
          if (mBottom > bottom) {
            bottom = mBottom
            expanded = true
          }
          if (mRight > right) {
            right = mRight
            expanded = true
          }
        }
      }
      const texts: string[] = []
      for (let row = top; row < bottom; row += 1) {
        for (let col = left; col < right; col += 1) {
          const value = draft.rows[row]?.[col] ?? ''
          if (value.trim().length > 0) texts.push(value)
        }
      }
      const rows = draft.rows.map((rowValues, row) =>
        rowValues.map((cell, col) =>
          row >= top && row < bottom && col >= left && col < right ? '' : cell,
        ),
      )
      if (!rows[top] || left >= (rows[top]?.length ?? 0)) return draft
      rows[top]![left] = texts.join('\n')
      const remaining = draft.merges.filter(
        (merge) =>
          !(merge.row >= top && merge.row < bottom && merge.col >= left && merge.col < right),
      )
      return {
        ...draft,
        rows,
        merges: [
          ...remaining,
          { row: top, col: left, rowSpan: bottom - top, colSpan: right - left },
        ],
      }
    })
  }

  const splitTableCell = (table: DocxEditableTable, rowIndex: number, colIndex: number) => {
    updateTableDraft(table, (draft) => {
      const anchor = mergeAnchorOf(draft.merges, rowIndex, colIndex)
      if (!anchor || (anchor.rowSpan === 1 && anchor.colSpan === 1)) return draft
      return {
        ...draft,
        merges: draft.merges.filter((merge) => !(merge.row === rowIndex && merge.col === colIndex)),
      }
    })
  }

  const tableRowsOf = (table: DocxEditableTable): string[][] => tableDraftOf(table).rows

  const tableCellStylesOf = (table: DocxEditableTable): (DocxTableCellStyle | null)[][] =>
    tableDraftOf(table).cellStyles

  const tableColWidthsOf = (table: DocxEditableTable): (number | null)[] =>
    tableDraftOf(table).colWidths

  const tableRowHeightsOf = (table: DocxEditableTable): (number | null)[] =>
    tableDraftOf(table).rowHeights

  const tableAlignOf = (table: DocxEditableTable): DocxTableAlign | null =>
    tableDraftOf(table).tableAlign

  const tableRepeatHeaderOf = (table: DocxEditableTable): boolean =>
    tableDraftOf(table).repeatHeader

  const tableCellPaddingOf = (table: DocxEditableTable): number | null =>
    tableDraftOf(table).cellPadding

  const tableTableBordersOf = (table: DocxEditableTable): DocxTableBorders | null =>
    tableDraftOf(table).tableBorders

  const clearActiveCellOfTable = (table: DocxEditableTable) => {
    setActiveTableCell((prev) => (prev && prev.tableIndex === table.sourceIndex ? null : prev))
  }

  const resetTable = (table: DocxEditableTable) => {
    clearActiveCellOfTable(table)
    setTableDrafts((prev) => {
      if (!(table.sourceIndex in prev)) return prev
      const next = { ...prev }
      delete next[table.sourceIndex]
      return next
    })
  }

  const updateTableCell = (
    table: DocxEditableTable,
    rowIndex: number,
    colIndex: number,
    value: string,
  ) => {
    updateTableDraft(table, (draft) => ({
      ...draft,
      rows: draft.rows.map((row, r) =>
        r === rowIndex ? row.map((cell, c) => (c === colIndex ? value : cell)) : row,
      ),
    }))
  }

  const updateTableCellStyle = (
    table: DocxEditableTable,
    rowIndex: number,
    colIndex: number,
    updater: (style: DocxTableCellStyle | null) => DocxTableCellStyle | null,
  ) => {
    updateTableDraft(table, (draft) => ({
      ...draft,
      cellStyles: draft.cellStyles.map((row, r) =>
        r === rowIndex
          ? row.map((style, c) => (c === colIndex ? updater(cloneTableCellStyle(style)) : style))
          : row,
      ),
    }))
  }

  const setTableCellAlign = (
    table: DocxEditableTable,
    rowIndex: number,
    colIndex: number,
    align: DocxTableCellAlign,
  ) => {
    updateTableCellStyle(table, rowIndex, colIndex, (style) =>
      normalizeTableCellStyle({ ...(style ?? {}), align }),
    )
  }

  const toggleTableCellBold = (table: DocxEditableTable, rowIndex: number, colIndex: number) => {
    updateTableCellStyle(table, rowIndex, colIndex, (style) =>
      normalizeTableCellStyle({ ...(style ?? {}), bold: style?.bold !== true }),
    )
  }

  const toggleTableCellMark = (
    table: DocxEditableTable,
    rowIndex: number,
    colIndex: number,
    key: 'italic' | 'underline' | 'strike',
  ) => {
    updateTableCellStyle(table, rowIndex, colIndex, (style) =>
      normalizeTableCellStyle({ ...(style ?? {}), [key]: style?.[key] !== true }),
    )
  }

  const setTableCellFontSize = (
    table: DocxEditableTable,
    rowIndex: number,
    colIndex: number,
    value: string,
  ) => {
    updateTableCellStyle(table, rowIndex, colIndex, (style) => {
      if (!value) {
        if (style?.fontSize === null || style?.fontSize === undefined) return style
        return normalizeTableCellStyle({ ...style, fontSize: null })
      }
      const size = Number(value)
      if (!Number.isFinite(size) || size < 6 || size > 96) return style
      return normalizeTableCellStyle({ ...(style ?? {}), fontSize: size })
    })
  }

  const setTableCellColor = (
    table: DocxEditableTable,
    rowIndex: number,
    colIndex: number,
    color: string,
  ) => {
    updateTableCellStyle(table, rowIndex, colIndex, (style) => {
      if (!color) {
        if (style?.color === null || style?.color === undefined) return style
        return normalizeTableCellStyle({ ...style, color: null })
      }
      return normalizeTableCellStyle({ ...(style ?? {}), color: color.toUpperCase() })
    })
  }

  const setTableCellShade = (
    table: DocxEditableTable,
    rowIndex: number,
    colIndex: number,
    shade: string,
  ) => {
    updateTableCellStyle(table, rowIndex, colIndex, (style) => {
      if (!shade) {
        if (!style?.shade) return style
        return normalizeTableCellStyle({ ...style, shade: null })
      }
      return normalizeTableCellStyle({ ...(style ?? {}), shade })
    })
  }

  const setTableCellVertical = (
    table: DocxEditableTable,
    rowIndex: number,
    colIndex: number,
    vertical: string,
  ) => {
    updateTableCellStyle(table, rowIndex, colIndex, (style) => {
      if (!vertical) {
        if (!style?.vertical) return style
        return normalizeTableCellStyle({ ...style, vertical: null })
      }
      return normalizeTableCellStyle({
        ...(style ?? {}),
        vertical: vertical as DocxTableCellVertical,
      })
    })
  }

  const setTableCellBorderPreset = (
    table: DocxEditableTable,
    rowIndex: number,
    colIndex: number,
    preset: string,
  ) => {
    updateTableCellStyle(table, rowIndex, colIndex, (style) => {
      if (!preset) {
        if (!style?.borders) return style
        return normalizeTableCellStyle({ ...style, borders: null })
      }
      return normalizeTableCellStyle({
        ...(style ?? {}),
        borders: tableCellBordersOfPreset(preset),
      })
    })
  }

  const setTableColumnWidth = (table: DocxEditableTable, colIndex: number, value: string) => {
    updateTableDraft(table, (draft) => ({
      ...draft,
      colWidths: draft.colWidths.map((width, index) =>
        index === colIndex ? cmValueToTwips(value) : width,
      ),
    }))
  }

  const setTableRowHeight = (table: DocxEditableTable, rowIndex: number, value: string) => {
    updateTableDraft(table, (draft) => ({
      ...draft,
      rowHeights: draft.rowHeights.map((height, index) =>
        index === rowIndex ? cmValueToTwips(value) : height,
      ),
    }))
  }

  const setTableAlign = (table: DocxEditableTable, value: string) => {
    const align: DocxTableAlign | null =
      value === 'left' || value === 'center' || value === 'right' ? value : null
    updateTableDraft(table, (draft) => ({ ...draft, tableAlign: align }))
  }

  const setTableRepeatHeader = (table: DocxEditableTable, repeatHeader: boolean) => {
    updateTableDraft(table, (draft) => ({ ...draft, repeatHeader }))
  }

  const setTableCellPadding = (table: DocxEditableTable, value: string) => {
    let padding: number | null = null
    if (value.trim()) {
      padding = Number(value) === 0 ? 0 : cmValueToTwips(value)
    }
    updateTableDraft(table, (draft) => ({ ...draft, cellPadding: padding }))
  }

  const setTableBordersPreset = (table: DocxEditableTable, preset: string) => {
    updateTableDraft(table, (draft) => ({
      ...draft,
      tableBorders: tableBordersOfPreset(preset),
    }))
  }

  const insertTableRowAt = (table: DocxEditableTable, insertIndex: number) => {
    clearActiveCellOfTable(table)
    updateTableDraft(table, (draft) => {
      if (draft.rows.length >= 200) return draft
      const colCount = draft.rows[0]?.length ?? 0
      const index = Math.max(0, Math.min(insertIndex, draft.rows.length))
      const rows = [...draft.rows]
      rows.splice(
        index,
        0,
        Array.from({ length: colCount }, () => ''),
      )
      const rowOrigins = [...draft.rowOrigins]
      rowOrigins.splice(index, 0, null)
      let templateNewIndex = -1
      for (
        let distance = 1;
        index - distance >= 0 || index + distance < rowOrigins.length;
        distance += 1
      ) {
        const after = index + distance
        if (after < rowOrigins.length && rowOrigins[after] !== null) {
          templateNewIndex = after
          break
        }
        const before = index - distance
        if (before >= 0 && rowOrigins[before] !== null) {
          templateNewIndex = before
          break
        }
      }
      const oldTemplateIndex = templateNewIndex > index ? templateNewIndex - 1 : templateNewIndex
      const templateStyles = oldTemplateIndex >= 0 ? draft.cellStyles[oldTemplateIndex] : undefined
      const newStyles = templateStyles
        ? templateStyles.map((style) => cloneTableCellStyle(style))
        : Array.from({ length: colCount }, () => null)
      const cellStyles = [...draft.cellStyles]
      cellStyles.splice(index, 0, newStyles)
      const rowHeights = [...draft.rowHeights]
      rowHeights.splice(
        index,
        0,
        oldTemplateIndex >= 0 ? (draft.rowHeights[oldTemplateIndex] ?? null) : null,
      )
      return { ...draft, rows, rowOrigins, cellStyles, rowHeights }
    })
  }

  const addTableRow = (table: DocxEditableTable) => {
    clearActiveCellOfTable(table)
    updateTableDraft(table, (draft) => {
      if (draft.rows.length >= 200) return draft
      const colCount = draft.rows[0]?.length ?? 0
      const lastStyles = draft.cellStyles[draft.cellStyles.length - 1]
      const lastHeight = draft.rowHeights[draft.rowHeights.length - 1] ?? null
      return {
        ...draft,
        rows: [...draft.rows, Array.from({ length: colCount }, () => '')],
        rowOrigins: [...draft.rowOrigins, null],
        cellStyles: [
          ...draft.cellStyles,
          lastStyles
            ? lastStyles.map((style) => cloneTableCellStyle(style))
            : Array.from({ length: colCount }, () => null),
        ],
        rowHeights: [...draft.rowHeights, lastHeight],
      }
    })
  }

  const insertTableRow = (
    table: DocxEditableTable,
    rowIndex: number,
    position: 'above' | 'below',
  ) => {
    insertTableRowAt(table, position === 'above' ? rowIndex : rowIndex + 1)
  }

  const removeTableRow = (table: DocxEditableTable) => {
    clearActiveCellOfTable(table)
    updateTableDraft(table, (draft) => {
      if (draft.rows.length <= 1) return draft
      return {
        ...draft,
        rows: draft.rows.slice(0, -1),
        rowOrigins: draft.rowOrigins.slice(0, -1),
        cellStyles: draft.cellStyles.slice(0, -1),
        rowHeights: draft.rowHeights.slice(0, -1),
      }
    })
  }

  const removeTableRowAt = (table: DocxEditableTable, rowIndex: number) => {
    clearActiveCellOfTable(table)
    updateTableDraft(table, (draft) => {
      if (draft.rows.length <= 1) return draft
      return {
        ...draft,
        rows: draft.rows.filter((_, index) => index !== rowIndex),
        rowOrigins: draft.rowOrigins.filter((_, index) => index !== rowIndex),
        cellStyles: draft.cellStyles.filter((_, index) => index !== rowIndex),
        rowHeights: draft.rowHeights.filter((_, index) => index !== rowIndex),
      }
    })
  }

  const insertTableColumnAt = (table: DocxEditableTable, insertIndex: number) => {
    clearActiveCellOfTable(table)
    updateTableDraft(table, (draft) => {
      const colCount = draft.rows[0]?.length ?? 0
      if (colCount >= 100) return draft
      const index = Math.max(0, Math.min(insertIndex, colCount))
      const rows = draft.rows.map((row) => {
        const nextRow = [...row]
        nextRow.splice(index, 0, '')
        return nextRow
      })
      const colOrigins = [...draft.colOrigins]
      colOrigins.splice(index, 0, null)
      let templateNewCol = -1
      for (
        let distance = 1;
        index - distance >= 0 || index + distance < colOrigins.length;
        distance += 1
      ) {
        const before = index - distance
        if (before >= 0 && colOrigins[before] !== null) {
          templateNewCol = before
          break
        }
        const after = index + distance
        if (after < colOrigins.length && colOrigins[after] !== null) {
          templateNewCol = after
          break
        }
      }
      const oldTemplateCol = templateNewCol > index ? templateNewCol - 1 : templateNewCol
      const cellStyles = draft.cellStyles.map((rowStyles) => {
        const nextStyles = [...rowStyles]
        const templateStyle = oldTemplateCol >= 0 ? rowStyles[oldTemplateCol] : null
        nextStyles.splice(index, 0, cloneTableCellStyle(templateStyle))
        return nextStyles
      })
      const colWidths = [...draft.colWidths]
      const templateWidth = oldTemplateCol >= 0 ? (draft.colWidths[oldTemplateCol] ?? 2400) : 2400
      colWidths.splice(index, 0, templateWidth)
      return { ...draft, rows, colOrigins, cellStyles, colWidths }
    })
  }

  const addTableColumn = (table: DocxEditableTable) => {
    clearActiveCellOfTable(table)
    updateTableDraft(table, (draft) => {
      const colCount = draft.rows[0]?.length ?? 0
      if (colCount >= 100) return draft
      return {
        ...draft,
        rows: draft.rows.map((row) => [...row, '']),
        colOrigins: [...draft.colOrigins, null],
        cellStyles: draft.cellStyles.map((rowStyles) => [
          ...rowStyles,
          cloneTableCellStyle(rowStyles[rowStyles.length - 1]),
        ]),
        colWidths: [...draft.colWidths, draft.colWidths[draft.colWidths.length - 1] ?? 2400],
      }
    })
  }

  const insertTableColumn = (
    table: DocxEditableTable,
    colIndex: number,
    position: 'left' | 'right',
  ) => {
    insertTableColumnAt(table, position === 'left' ? colIndex : colIndex + 1)
  }

  const removeTableColumn = (table: DocxEditableTable) => {
    clearActiveCellOfTable(table)
    updateTableDraft(table, (draft) => {
      const colCount = draft.rows[0]?.length ?? 0
      if (colCount <= 1) return draft
      return {
        ...draft,
        rows: draft.rows.map((row) => row.slice(0, -1)),
        colOrigins: draft.colOrigins.slice(0, -1),
        cellStyles: draft.cellStyles.map((rowStyles) => rowStyles.slice(0, -1)),
        colWidths: draft.colWidths.slice(0, -1),
      }
    })
  }

  const removeTableColumnAt = (table: DocxEditableTable, colIndex: number) => {
    clearActiveCellOfTable(table)
    updateTableDraft(table, (draft) => {
      const colCount = draft.rows[0]?.length ?? 0
      if (colCount <= 1) return draft
      return {
        ...draft,
        rows: draft.rows.map((row) => row.filter((_, index) => index !== colIndex)),
        colOrigins: draft.colOrigins.filter((_, index) => index !== colIndex),
        cellStyles: draft.cellStyles.map((rowStyles) =>
          rowStyles.filter((_, index) => index !== colIndex),
        ),
        colWidths: draft.colWidths.filter((_, index) => index !== colIndex),
      }
    })
  }

  const modifiedTables = React.useMemo(
    () =>
      tables.filter((table) => {
        const draft = tableDrafts[table.sourceIndex]
        if (!draft) return false
        const initial = initialTableDraft(table)
        return (
          !sameTableRows(draft.rows, table.rows) ||
          !sameTableOrigins(draft.rowOrigins, initial.rowOrigins) ||
          !sameTableOrigins(draft.colOrigins, initial.colOrigins) ||
          !sameTableOrigins(draft.colWidths, initial.colWidths) ||
          !sameTableOrigins(draft.rowHeights, initial.rowHeights) ||
          draft.tableAlign !== initial.tableAlign ||
          draft.repeatHeader !== initial.repeatHeader ||
          draft.cellPadding !== initial.cellPadding ||
          !sameTableBorders(draft.tableBorders, initial.tableBorders) ||
          !sameTableMerges(draft.merges, initial.merges) ||
          !sameTableCellStyles(draft.cellStyles, initial.cellStyles)
        )
      }),
    [tableDrafts, tables],
  )

  const pageLayoutPatch = React.useMemo<DocxPageLayoutPatch | undefined>(() => {
    const patch: {
      paper?: DocxPageLayout['paper'] & ('A4' | 'A3' | 'Letter')
      orientation?: DocxPageLayout['orientation']
      margin?: DocxPageLayout['margin'] & ('narrow' | 'normal' | 'wide')
      header?: string
      footer?: string
      pageNumber?: boolean
      pageNumberFormat?: DocxPageLayout['pageNumberFormat']
      pageNumberStart?: number | null
      differentFirstPage?: boolean
      firstHeader?: string
      firstFooter?: string
      differentOddEvenPages?: boolean
      evenHeader?: string
      evenFooter?: string
      verticalAlignment?: DocxPageLayout['verticalAlignment']
      mirrorMargins?: boolean
      gutter?: number
      headerDistance?: number
      footerDistance?: number
      lineNumbering?: DocxPageLayout['lineNumbering']
      watermark?: string
      columns?: DocxPageLayout['columns']
      margins?: DocxPageMargins
      backgroundColor?: string | null
      pageBorders?: DocxPageLayout['pageBorders']
      sectionBreakAfterParagraph?: number
      sectionHeadersFooters?: DocxSectionHeaderFooterPatch[]
    } = {}
    if (pageLayout.paper !== originalPageLayout.paper && pageLayout.paper !== 'custom') {
      patch.paper = pageLayout.paper
    }
    if (pageLayout.orientation !== originalPageLayout.orientation) {
      patch.orientation = pageLayout.orientation
    }
    if (pageLayout.margin !== originalPageLayout.margin && pageLayout.margin !== 'custom') {
      patch.margin = pageLayout.margin
    } else if (!samePageMargins(pageLayout.margins, originalPageLayout.margins)) {
      patch.margins = pageLayout.margins
    }
    if (pageLayout.backgroundColor !== originalPageLayout.backgroundColor) {
      patch.backgroundColor = pageLayout.backgroundColor
    }
    if (!samePageBorders(pageLayout.pageBorders, originalPageLayout.pageBorders)) {
      patch.pageBorders = pageLayout.pageBorders
    }
    if (pageLayout.header.trim() !== originalPageLayout.header.trim()) {
      patch.header = pageLayout.header
    }
    if (pageLayout.footer.trim() !== originalPageLayout.footer.trim()) {
      patch.footer = pageLayout.footer
    }
    if (pageLayout.pageNumber !== originalPageLayout.pageNumber) {
      patch.pageNumber = pageLayout.pageNumber
    }
    if (pageLayout.pageNumberFormat !== originalPageLayout.pageNumberFormat) {
      patch.pageNumberFormat = pageLayout.pageNumberFormat
    }
    if (pageLayout.pageNumberStart !== originalPageLayout.pageNumberStart) {
      patch.pageNumberStart = pageLayout.pageNumberStart
    }
    if (pageLayout.differentFirstPage !== originalPageLayout.differentFirstPage) {
      patch.differentFirstPage = pageLayout.differentFirstPage
    }
    if (pageLayout.firstHeader.trim() !== originalPageLayout.firstHeader.trim()) {
      patch.firstHeader = pageLayout.firstHeader
    }
    if (pageLayout.firstFooter.trim() !== originalPageLayout.firstFooter.trim()) {
      patch.firstFooter = pageLayout.firstFooter
    }
    if (pageLayout.differentOddEvenPages !== originalPageLayout.differentOddEvenPages) {
      patch.differentOddEvenPages = pageLayout.differentOddEvenPages
    }
    if (pageLayout.evenHeader.trim() !== originalPageLayout.evenHeader.trim()) {
      patch.evenHeader = pageLayout.evenHeader
    }
    if (pageLayout.evenFooter.trim() !== originalPageLayout.evenFooter.trim()) {
      patch.evenFooter = pageLayout.evenFooter
    }
    if (pageLayout.verticalAlignment !== originalPageLayout.verticalAlignment) {
      patch.verticalAlignment = pageLayout.verticalAlignment
    }
    if (pageLayout.mirrorMargins !== originalPageLayout.mirrorMargins) {
      patch.mirrorMargins = pageLayout.mirrorMargins
    }
    if (pageLayout.gutter !== originalPageLayout.gutter) {
      patch.gutter = pageLayout.gutter
    }
    if (pageLayout.headerDistance !== originalPageLayout.headerDistance) {
      patch.headerDistance = pageLayout.headerDistance
    }
    if (pageLayout.footerDistance !== originalPageLayout.footerDistance) {
      patch.footerDistance = pageLayout.footerDistance
    }
    if (
      JSON.stringify(pageLayout.lineNumbering) !== JSON.stringify(originalPageLayout.lineNumbering)
    ) {
      patch.lineNumbering = pageLayout.lineNumbering
    }
    if (pageLayout.watermark.trim() !== originalPageLayout.watermark.trim()) {
      patch.watermark = pageLayout.watermark
    }
    if (pageLayout.columns !== originalPageLayout.columns) {
      patch.columns = pageLayout.columns
    }
    if (insertSectionBreak) {
      const paragraph = Math.max(1, Math.floor(sectionBreakParagraph) || 1)
      patch.sectionBreakAfterParagraph = paragraph
    }
    const sectionSlotKeys = [
      'header',
      'footer',
      'firstHeader',
      'firstFooter',
      'evenHeader',
      'evenFooter',
    ] as const
    const sectionPatches: DocxSectionHeaderFooterPatch[] = []
    for (let index = 0; index < pageLayout.sections.length; index += 1) {
      const edited = pageLayout.sections[index]
      if (!edited) continue
      const original = originalPageLayout.sections[index]
      const entry: {
        sectionIndex: number
        header?: readonly DocxHeaderFooterParagraph[] | null
        footer?: readonly DocxHeaderFooterParagraph[] | null
        firstHeader?: readonly DocxHeaderFooterParagraph[] | null
        firstFooter?: readonly DocxHeaderFooterParagraph[] | null
        evenHeader?: readonly DocxHeaderFooterParagraph[] | null
        evenFooter?: readonly DocxHeaderFooterParagraph[] | null
      } = { sectionIndex: index }
      for (const field of sectionSlotKeys) {
        const editedLinked = edited.linkedToPrevious[field]
        const originalLinked = original?.linkedToPrevious[field] ?? false
        const changed = JSON.stringify(edited[field]) !== JSON.stringify(original?.[field] ?? [])
        if (editedLinked && !originalLinked && index > 0) {
          entry[field] = null
        } else if (!editedLinked && (originalLinked || changed)) {
          entry[field] = edited[field]
        }
      }
      if (Object.keys(entry).length > 1) sectionPatches.push(entry)
    }
    if (sectionPatches.length > 0) patch.sectionHeadersFooters = sectionPatches
    return Object.keys(patch).length > 0 ? patch : undefined
  }, [insertSectionBreak, originalPageLayout, pageLayout, sectionBreakParagraph])

  const extrasPatch = React.useMemo<DocxExtrasPatch | undefined>(() => {
    const patch: {
      commentsToAdd?: Array<{ paragraphIndex: number; text: string }>
      commentsToUpdate?: Array<{ id: number; text: string }>
      deletedCommentIds?: number[]
      footnotesToAdd?: Array<{ paragraphIndex: number; text: string }>
      footnotesToUpdate?: Array<{ id: number; text: string }>
      deletedFootnoteIds?: number[]
      insertToc?: boolean
      removeToc?: boolean
      updateToc?: boolean
    } = {}
    if (deletedCommentIds.length > 0) patch.deletedCommentIds = [...deletedCommentIds]
    const changedComments = extras.comments
      .filter((comment) => !deletedCommentIds.includes(comment.id))
      .map((comment) => ({
        id: comment.id,
        text: (commentEdits[comment.id] ?? comment.text).trim(),
      }))
      .filter(
        (item) =>
          item.text.length > 0 && item.text !== extras.comments.find((c) => c.id === item.id)?.text,
      )
    if (changedComments.length > 0) patch.commentsToUpdate = changedComments
    const changedFootnotes = extras.footnotes
      .filter((footnote) => !deletedFootnoteIds.includes(footnote.id))
      .map((footnote) => ({
        id: footnote.id,
        text: (footnoteEdits[footnote.id] ?? footnote.text).trim(),
      }))
      .filter(
        (item) =>
          item.text.length > 0 &&
          item.text !== extras.footnotes.find((f) => f.id === item.id)?.text,
      )
    if (changedFootnotes.length > 0) patch.footnotesToUpdate = changedFootnotes
    if (deletedFootnoteIds.length > 0) patch.deletedFootnoteIds = [...deletedFootnoteIds]
    if (commentText.trim()) {
      patch.commentsToAdd = [
        {
          paragraphIndex: Math.max(0, Math.floor(commentParagraph) - 1),
          text: commentText.trim(),
        },
      ]
    }
    if (footnoteText.trim()) {
      patch.footnotesToAdd = [
        {
          paragraphIndex: Math.max(0, Math.floor(footnoteParagraph) - 1),
          text: footnoteText.trim(),
        },
      ]
    }
    if (tocEnabled && !extras.hasToc) patch.insertToc = true
    if (!tocEnabled && extras.hasToc) patch.removeToc = true
    if (tocUpdateRequested && tocEnabled && extras.hasToc) patch.updateToc = true
    return Object.keys(patch).length > 0 ? patch : undefined
  }, [
    commentEdits,
    commentParagraph,
    commentText,
    deletedCommentIds,
    deletedFootnoteIds,
    extras.comments,
    extras.footnotes,
    extras.hasToc,
    footnoteEdits,
    footnoteParagraph,
    footnoteText,
    tocEnabled,
    tocUpdateRequested,
  ])

  const controlCheckedOf = (control: DocxContentControl): boolean =>
    controlDrafts[control.index]?.checked ?? control.checked === true

  const controlValueOf = (control: DocxContentControl): string =>
    controlDrafts[control.index]?.value ?? control.value

  const setControlChecked = (control: DocxContentControl, checked: boolean) => {
    setControlDrafts((prev) => ({
      ...prev,
      [control.index]: { ...prev[control.index], checked },
    }))
  }

  const setControlValue = (control: DocxContentControl, value: string) => {
    setControlDrafts((prev) => ({
      ...prev,
      [control.index]: { ...prev[control.index], value },
    }))
  }

  const addPendingControl = () => {
    const title = newControlTitle.trim()
    if (newControlKind === 'checkbox') {
      setPendingControls((prev) => [
        ...prev,
        { kind: 'checkbox', title, checked: newControlValue === '1' },
      ])
    } else if (newControlKind === 'dropdown') {
      const options = newControlOptions
        .split(/[,，\n]/)
        .map((option) => option.trim())
        .filter(Boolean)
      if (options.length === 0) return
      const requested = newControlValue.trim()
      const value = options.includes(requested) ? requested : options[0]!
      setPendingControls((prev) => [...prev, { kind: 'dropdown', title, options, value }])
    } else {
      setPendingControls((prev) => [
        ...prev,
        { kind: newControlKind, title, value: newControlValue.trim() },
      ])
    }
    setNewControlTitle('')
    setNewControlValue('')
    setNewControlOptions('')
  }

  const controlKindLabel = (kind: DocxContentControlKind): string =>
    kind === 'checkbox'
      ? t('controlCheckbox')
      : kind === 'dropdown'
        ? t('controlDropdown')
        : kind === 'date'
          ? t('controlDate')
          : t('controlText')

  const controlEdits = React.useMemo(() => {
    const edits: Array<{ index: number; value?: string; checked?: boolean }> = []
    for (const control of contentControls) {
      const draft = controlDrafts[control.index]
      if (!draft) continue
      if (control.kind === 'checkbox') {
        const checked = draft.checked ?? control.checked === true
        if (checked !== (control.checked === true)) edits.push({ index: control.index, checked })
      } else if (draft.value !== undefined && draft.value !== control.value) {
        edits.push({ index: control.index, value: draft.value })
      }
    }
    return edits
  }, [contentControls, controlDrafts])

  const controlPatch =
    controlEdits.length + pendingControls.length > 0
      ? { edits: controlEdits, inserts: pendingControls }
      : undefined

  const save = async (): Promise<boolean> => {
    if (!originalBytes || saving) return false
    setSaving(true)
    try {
      const currentHtml = editorRef.current?.getHTML() ?? html
      const paragraphs = parseEditorHtmlToParagraphs(currentHtml)
      if (
        paragraphs.length === 0 &&
        imageChanges === 0 &&
        modifiedTables.length === 0 &&
        !pageLayoutPatch &&
        !extrasPatch &&
        !controlPatch
      ) {
        toast.error(t('emptySaveError'))
        return false
      }
      const imageEdits: Array<{ sourceIndex: number; dataUrl: string }> = []
      const imageSizeEdits: DocxImageSizeEdit[] = []
      const addedImages: DocxNewImage[] = []
      for (const image of images) {
        const currentSrc = imageSrcOf(image)
        const size = imageDraftOf(image)
        if (image.added) {
          addedImages.push({
            name: image.name,
            dataUrl: currentSrc,
            widthCm: size.widthCm,
            heightCm: size.heightCm,
            rotation: size.rotation,
            crop: size.crop,
            wrap: size.wrap,
          })
          continue
        }
        const sourceIndex = image.sourceIndex!
        if (currentSrc !== image.patchSrc) {
          imageEdits.push({ sourceIndex, dataUrl: currentSrc })
        }
        if (
          size.widthCm !== image.widthCm ||
          size.heightCm !== image.heightCm ||
          size.rotation !== image.rotation ||
          !sameCrop(size.crop, image.crop) ||
          size.wrap !== image.wrap
        ) {
          imageSizeEdits.push({
            sourceIndex,
            widthCm: size.widthCm,
            heightCm: size.heightCm,
            rotation: size.rotation,
            crop: size.crop,
            wrap: size.wrap,
          })
        }
      }
      const deletedImageSources = originalImageSources.filter(
        (sourceIndex) => !images.some((image) => !image.added && image.sourceIndex === sourceIndex),
      )
      const imagePatch: DocxImagePatch = {
        ...(imageEdits.length > 0 ? { imageEdits } : {}),
        ...(imageSizeEdits.length > 0 ? { imageSizeEdits } : {}),
        ...(deletedImageSources.length > 0 ? { deletedImageSources } : {}),
        ...(addedImages.length > 0 ? { addedImages } : {}),
      }
      const hasImagePatch =
        imageEdits.length +
          imageSizeEdits.length +
          deletedImageSources.length +
          addedImages.length >
        0
      const editedTableEdits = modifiedTables.map((table) => {
        const draft = tableDraftOf(table)
        return {
          tableIndex: table.sourceIndex,
          rows: draft.rows,
          rowOrigins: draft.rowOrigins,
          colOrigins: draft.colOrigins,
          cellStyles: draft.cellStyles,
          colWidths: draft.colWidths,
          rowHeights: draft.rowHeights,
          tableAlign: draft.tableAlign,
          repeatHeader: draft.repeatHeader,
          cellPadding: draft.cellPadding,
          tableBorders: draft.tableBorders,
          merges: draft.merges,
        }
      })
      const tablePatch: DocxTablePatch | undefined =
        editedTableEdits.length > 0 || appendTableRequest
          ? {
              ...(editedTableEdits.length > 0 ? { tables: editedTableEdits } : {}),
              ...(appendTableRequest ? { appendTable: appendTableRequest } : {}),
            }
          : undefined
      const result = await patchDocxRichParagraphs(
        originalBytes,
        originalText,
        paragraphs,
        hasImagePatch ? imagePatch : undefined,
        tablePatch,
        pageLayoutPatch,
        trackChanges ? { author: 'IHUI 用户' } : undefined,
      )
      if (!result.bytes) {
        toast.error(reasonText(result.reason, t))
        return false
      }
      let finalBytes = result.bytes
      if (extrasPatch) {
        const extrasResult = await patchDocxExtras(finalBytes, extrasPatch)
        if (!extrasResult.bytes) {
          toast.error(t('reasonSaveFailed'))
          return false
        }
        finalBytes = extrasResult.bytes
      }
      if (controlPatch) {
        const controlResult = await patchDocxContentControls(finalBytes, controlPatch)
        if (!controlResult.bytes) {
          toast.error(t('reasonSaveFailed'))
          return false
        }
        finalBytes = controlResult.bytes
      }
      const copy = new Uint8Array(finalBytes.byteLength)
      copy.set(finalBytes)
      const output = new Blob([copy], { type: DOCX_MIME })
      const outputName = editedFileName(name, t('editedSuffix'))
      if (!skipDownloadOnSave) {
        downloadBlob(output, outputName, { revokeDelayMs: 30_000 })
        toast.success(t('generatedCopy', { name: outputName }))
      }
      const mentionPayload = buildCommentMentionPayload(commentText, currentUserName)
      const mentionKey = `${commentParagraph}:${commentText.trim()}`
      if (mentionPayload && lastNotifiedCommentRef.current !== mentionKey) {
        lastNotifiedCommentRef.current = mentionKey
        collab.sendState('docx', { commentMention: mentionPayload })
        void fetchApi('/api/office/comment-mention', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mentionId: mentionPayload.id,
            from: mentionPayload.from,
            text: mentionPayload.text,
            mentions: mentionPayload.mentions,
            documentName: name,
            paragraphIndex: Math.max(0, Math.floor(commentParagraph) - 1),
          }),
        }).catch(() => undefined)
        if (collab.connected) {
          toast.info(
            t('commentMentionSent', {
              names: mentionPayload.mentions.map((mentionName) => `@${mentionName}`).join(' '),
            }),
          )
        }
      }
      onSaved?.(output, outputName)
      return true
    } catch {
      toast.error(t('reasonSaveFailed'))
      return false
    } finally {
      setSaving(false)
    }
  }

  // 把保存句柄交给查看器：点「打印」时若这里有未保存的改稿，查看器先调用 save 再切回预览，
  // 避免用户没点保存就直接打印时改稿被丢掉。每次渲染重新登记，保证闭包里的状态最新。
  React.useEffect(() => {
    if (!registerSaveHandle) return
    registerSaveHandle({
      isDirty: () => historyRef.current.past.length > 0 || appendTableRequest !== null,
      save: () => save(),
    })
    return () => registerSaveHandle(null)
  })

  const replaceAllInDocument = () => {
    if (!findText) {
      toast.error(t('findNeedleEmpty'))
      return
    }
    const result = replaceDocxEditorText(html, findText, replaceText, { matchCase })
    if (result.count === 0) {
      toast.error(t('findNoMatch'))
      return
    }
    setHtml(result.html)
    toast.success(t('replacedCount', { count: result.count }))
  }

  // 查找命中数实时跟随正文与大小写口径刷新；搜索词为空时不展示计数。
  const matchCount = React.useMemo(
    () => (findText.trim() ? countDocxEditorMatches(html, findText, { matchCase }) : 0),
    [html, findText, matchCase],
  )

  // 搜索词、大小写或正文变化后，当前命中序号回到第一处。
  React.useEffect(() => {
    setActiveMatch(0)
  }, [findText, matchCase, html])

  const visibleMatchIndex = matchCount > 0 ? Math.min(activeMatch, matchCount - 1) : 0

  const goToMatch = (direction: 1 | -1) => {
    if (matchCount === 0) return
    const next = (visibleMatchIndex + direction + matchCount) % matchCount
    setActiveMatch(next)
    const matches = editorRef.current?.findMatches?.(findText, matchCase)
    const target = matches?.[next]
    if (target) editorRef.current?.selectRange?.(target.from, target.to)
  }

  const stats = React.useMemo(() => countWords(html), [html])

  const collabImages = React.useMemo<CollabDocImage[]>(
    () =>
      images.map((image) => {
        const { patchSrc, ...rest } = image
        return patchSrc === undefined ? image : rest
      }),
    [images],
  )

  const collabFields = React.useMemo(
    () => ({
      html,
      images: collabImages,
      tables,
      pageLayout,
      sectionCount,
      insertSectionBreak,
      sectionBreakParagraph,
      extras,
      deletedCommentIds,
      commentEdits,
      footnoteEdits,
      deletedFootnoteIds,
      tocEnabled,
      tocUpdateRequested,
      contentControls,
      controlDrafts,
      pendingControls,
      tableDrafts,
      imageDrafts,
      imageSizeDrafts,
    }),
    [
      html,
      collabImages,
      tables,
      pageLayout,
      sectionCount,
      insertSectionBreak,
      sectionBreakParagraph,
      extras,
      deletedCommentIds,
      commentEdits,
      footnoteEdits,
      deletedFootnoteIds,
      tocEnabled,
      tocUpdateRequested,
      contentControls,
      controlDrafts,
      pendingControls,
      tableDrafts,
      imageDrafts,
      imageSizeDrafts,
    ],
  )

  const applyRemoteFields = React.useCallback(
    (patch: Record<string, unknown>) => {
      if (
        patch.commentMention !== undefined &&
        isCommentMentionForMe(patch.commentMention, currentUserName)
      ) {
        const mention = patch.commentMention as DocCommentMention
        if (!seenMentionIdsRef.current.has(mention.id)) {
          seenMentionIdsRef.current.add(mention.id)
          toast.info(
            t('commentMentionToast', {
              from: mention.from,
              text: mention.text.slice(0, 80),
            }),
          )
        }
      }
      resetHistoryRef.current = true
      if (typeof patch.html === 'string') setHtml(patch.html)
      if (Array.isArray(patch.images)) {
        setImages(
          (patch.images as CollabDocImage[]).map((image) => ({
            ...image,
            patchSrc: image.patchSrc ?? image.src,
          })),
        )
      }
      if (Array.isArray(patch.tables)) setTables(patch.tables as DocxEditableTable[])
      if (typeof patch.pageLayout === 'object' && patch.pageLayout !== null) {
        setPageLayout(patch.pageLayout as DocxPageLayout)
      }
      if (typeof patch.sectionCount === 'number') setSectionCount(patch.sectionCount)
      if (typeof patch.insertSectionBreak === 'boolean') {
        setInsertSectionBreak(patch.insertSectionBreak)
      }
      if (typeof patch.sectionBreakParagraph === 'number') {
        setSectionBreakParagraph(patch.sectionBreakParagraph)
      }
      if (typeof patch.extras === 'object' && patch.extras !== null) {
        setExtras(patch.extras as DocxExtras)
      }
      if (Array.isArray(patch.deletedCommentIds)) {
        setDeletedCommentIds(patch.deletedCommentIds as number[])
      }
      if (typeof patch.commentEdits === 'object' && patch.commentEdits !== null) {
        setCommentEdits(patch.commentEdits as Record<number, string>)
      }
      if (typeof patch.footnoteEdits === 'object' && patch.footnoteEdits !== null) {
        setFootnoteEdits(patch.footnoteEdits as Record<number, string>)
      }
      if (Array.isArray(patch.deletedFootnoteIds)) {
        setDeletedFootnoteIds(patch.deletedFootnoteIds as number[])
      }
      if (typeof patch.tocEnabled === 'boolean') setTocEnabled(patch.tocEnabled)
      if (typeof patch.tocUpdateRequested === 'boolean') {
        setTocUpdateRequested(patch.tocUpdateRequested)
      }
      if (Array.isArray(patch.contentControls)) {
        setContentControls(patch.contentControls as DocxContentControl[])
      }
      if (typeof patch.controlDrafts === 'object' && patch.controlDrafts !== null) {
        setControlDrafts(
          patch.controlDrafts as Record<number, { checked?: boolean; value?: string }>,
        )
      }
      if (Array.isArray(patch.pendingControls)) {
        setPendingControls(patch.pendingControls as DocxNewContentControl[])
      }
      if (typeof patch.tableDrafts === 'object' && patch.tableDrafts !== null) {
        setTableDrafts(patch.tableDrafts as Record<number, UiTableDraft>)
      }
      if (typeof patch.imageDrafts === 'object' && patch.imageDrafts !== null) {
        setImageDrafts(patch.imageDrafts as Record<string, string>)
      }
      if (typeof patch.imageSizeDrafts === 'object' && patch.imageSizeDrafts !== null) {
        setImageSizeDrafts(patch.imageSizeDrafts as Record<string, UiDocImageDraft>)
      }
    },
    [currentUserName, t],
  )

  const collab = useOfficeCollabDocument({
    fileId: loading || loadError ? undefined : collabFileId,
    scope: 'docx',
    fields: collabFields,
    onRemoteFields: applyRemoteFields,
    onConflict: () => toast.warning(t('collabConflict')),
  })
  const commentMentionNames = React.useMemo(
    () =>
      Array.from(
        new Set(
          collab.peers
            .filter((peer) => !peer.isSelf && peer.name.trim())
            .map((peer) => peer.name.trim()),
        ),
      ),
    [collab.peers],
  )

  const handleSaveShortcut = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.nativeEvent.isComposing) return
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
      event.preventDefault()
      event.stopPropagation()
      void save()
    }
  }

  type HeaderFooterSlotField =
    'header' | 'footer' | 'firstHeader' | 'firstFooter' | 'evenHeader' | 'evenFooter'

  const plainTextOfHeaderFooter = (paragraphs: readonly DocxHeaderFooterParagraph[]): string =>
    paragraphs
      .map((paragraph) => paragraph.runs.map((run) => run.text).join(''))
      .join('\n')
      .trim()

  function nextParagraphsFromPlain(text: string): DocxHeaderFooterParagraph[] {
    return text.split('\n').map((line) => ({ runs: line ? [{ text: line }] : [] }))
  }

  const setFlatHeaderFooterText = (field: HeaderFooterSlotField, text: string) => {
    setPageLayout((prev) => {
      const nextParagraphs: DocxHeaderFooterParagraph[] = text ? nextParagraphsFromPlain(text) : []
      const lastIndex = prev.sections.length - 1
      const sections =
        lastIndex >= 0
          ? prev.sections.map((section, index) =>
              index === lastIndex
                ? {
                    ...section,
                    [field]: nextParagraphs,
                    linkedToPrevious: { ...section.linkedToPrevious, [field]: false },
                  }
                : section,
            )
          : prev.sections
      return { ...prev, [field]: text, sections }
    })
  }

  const updateSectionSlotParagraphs = (
    sectionIndex: number,
    field: HeaderFooterSlotField,
    updater: (
      paragraphs: readonly DocxHeaderFooterParagraph[],
    ) => readonly DocxHeaderFooterParagraph[],
  ) => {
    setPageLayout((prev) => {
      const target = prev.sections[sectionIndex]
      if (!target) return prev
      const paragraphs = updater(target[field])
      const sections = prev.sections.map((section, index) =>
        index === sectionIndex
          ? {
              ...section,
              [field]: paragraphs,
              linkedToPrevious: { ...section.linkedToPrevious, [field]: false },
            }
          : section,
      )
      if (sectionIndex !== prev.sections.length - 1) return { ...prev, sections }
      const plain = plainTextOfHeaderFooter(paragraphs)
      return {
        ...prev,
        sections,
        header: field === 'header' ? plain : prev.header,
        footer: field === 'footer' ? plain : prev.footer,
        firstHeader: field === 'firstHeader' ? plain : prev.firstHeader,
        firstFooter: field === 'firstFooter' ? plain : prev.firstFooter,
        evenHeader: field === 'evenHeader' ? plain : prev.evenHeader,
        evenFooter: field === 'evenFooter' ? plain : prev.evenFooter,
      }
    })
  }

  const updateSectionSlotRun = (
    sectionIndex: number,
    field: HeaderFooterSlotField,
    paragraphIndex: number,
    runIndex: number,
    updater: (run: DocxHeaderFooterRun) => DocxHeaderFooterRun,
  ) => {
    updateSectionSlotParagraphs(sectionIndex, field, (current) =>
      current.map((paragraph, index) =>
        index === paragraphIndex
          ? {
              ...paragraph,
              runs: paragraph.runs.map((run, idx) => (idx === runIndex ? updater(run) : run)),
            }
          : paragraph,
      ),
    )
  }

  const setSectionSlotLinked = (
    sectionIndex: number,
    field: HeaderFooterSlotField,
    linked: boolean,
  ) => {
    setPageLayout((prev) => ({
      ...prev,
      sections: prev.sections.map((section, index) =>
        index === sectionIndex
          ? {
              ...section,
              linkedToPrevious: { ...section.linkedToPrevious, [field]: linked },
            }
          : section,
      ),
    }))
  }

  const activeSectionIndexSafe =
    pageLayout.sections.length > 0
      ? Math.min(activeSectionIndex, pageLayout.sections.length - 1)
      : 0
  const activeSection = pageLayout.sections[activeSectionIndexSafe]
  const visibleSectionSlots: readonly {
    readonly field: HeaderFooterSlotField
    readonly label: string
  }[] = [
    { field: 'header', label: t('sectionHeaderDefault') },
    { field: 'footer', label: t('sectionFooterDefault') },
    ...(pageLayout.differentFirstPage
      ? [
          { field: 'firstHeader' as const, label: t('firstHeader') },
          { field: 'firstFooter' as const, label: t('firstFooter') },
        ]
      : []),
    ...(pageLayout.differentOddEvenPages
      ? [
          { field: 'evenHeader' as const, label: t('evenHeader') },
          { field: 'evenFooter' as const, label: t('evenFooter') },
        ]
      : []),
  ]

  const renderSectionSlotEditor = (
    slot: { readonly field: HeaderFooterSlotField; readonly label: string },
    section: DocxSectionHeaderFooter,
  ) => {
    const sectionIndex = activeSectionIndexSafe
    const field = slot.field
    const linked = section.linkedToPrevious[field]
    const paragraphs = section[field]
    const slotTestId = `doc-edit-section-${sectionIndex}-${field}`
    const updateParagraphs = (
      updater: (
        current: readonly DocxHeaderFooterParagraph[],
      ) => readonly DocxHeaderFooterParagraph[],
    ) => updateSectionSlotParagraphs(sectionIndex, field, updater)
    const updateRun = (
      paragraphIndex: number,
      runIndex: number,
      updater: (run: DocxHeaderFooterRun) => DocxHeaderFooterRun,
    ) => updateSectionSlotRun(sectionIndex, field, paragraphIndex, runIndex, updater)
    const formatToggle = (
      paragraphIndex: number,
      runIndex: number,
      run: DocxHeaderFooterRun,
      key: 'bold' | 'italic' | 'underline',
      label: string,
    ) => (
      <Button
        type="button"
        variant={run[key] ? 'default' : 'outline'}
        size="sm"
        aria-pressed={run[key] === true}
        onClick={() =>
          updateRun(paragraphIndex, runIndex, (current) => ({
            ...current,
            [key]: current[key] ? undefined : true,
          }))
        }
        data-testid={`${slotTestId}-p${paragraphIndex}-r${runIndex}-${key}`}
      >
        {label}
      </Button>
    )
    return (
      <div key={field} className="rounded-md bg-muted-soft p-2" data-testid={`${slotTestId}-panel`}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-size-badge font-medium text-foreground">{slot.label}</span>
          {sectionIndex > 0 ? (
            <Checkbox
              checked={linked}
              onChange={(checked) => setSectionSlotLinked(sectionIndex, field, checked)}
              data-testid={`${slotTestId}-link`}
              label={t('linkToPrevious')}
              className="h-7"
            />
          ) : null}
          {linked ? (
            <span className="text-size-badge text-muted-foreground">
              {t('linkedToPreviousHint')}
            </span>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => updateParagraphs((current) => [...current, { runs: [{ text: '' }] }])}
              data-testid={`${slotTestId}-add-paragraph`}
            >
              {t('addParagraph')}
            </Button>
          )}
        </div>
        {!linked ? (
          paragraphs.length === 0 ? (
            <p className="mt-2 text-size-badge text-muted-foreground">{t('noSectionParagraphs')}</p>
          ) : (
            <div className="mt-2 flex flex-col gap-2">
              {paragraphs.map((paragraph, paragraphIndex) => (
                <div
                  key={paragraphIndex}
                  className="rounded-md border border-line-container bg-background p-2"
                  data-testid={`${slotTestId}-paragraph-${paragraphIndex}`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-1 text-size-badge text-muted-foreground">
                      {t('paragraphAlignment')}
                      <NativeSelect
                        value={paragraph.alignment ?? 'center'}
                        onChange={(event) =>
                          updateParagraphs((current) =>
                            current.map((item, index) =>
                              index === paragraphIndex
                                ? {
                                    ...item,
                                    alignment: event.target.value as DocxHeaderFooterAlignment,
                                  }
                                : item,
                            ),
                          )
                        }
                        data-testid={`${slotTestId}-p${paragraphIndex}-alignment`}
                        className="h-7 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground"
                      >
                        <option value="left">{t('alignLeft')}</option>
                        <option value="center">{t('alignCenter')}</option>
                        <option value="right">{t('alignRight')}</option>
                      </NativeSelect>
                    </label>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        updateParagraphs((current) =>
                          current.map((item, index) =>
                            index === paragraphIndex
                              ? { ...item, runs: [...item.runs, { text: '' }] }
                              : item,
                          ),
                        )
                      }
                      data-testid={`${slotTestId}-p${paragraphIndex}-add-run`}
                    >
                      {t('addRun')}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        updateParagraphs((current) =>
                          current.filter((_, index) => index !== paragraphIndex),
                        )
                      }
                      data-testid={`${slotTestId}-p${paragraphIndex}-remove`}
                    >
                      {t('removeParagraph')}
                    </Button>
                  </div>
                  <div className="mt-2 flex flex-col gap-1">
                    {paragraph.runs.map((run, runIndex) => (
                      <div
                        key={runIndex}
                        className="flex flex-wrap items-center gap-1"
                        data-testid={`${slotTestId}-p${paragraphIndex}-run-${runIndex}`}
                      >
                        <Input
                          value={run.text}
                          onChange={(event) =>
                            updateRun(paragraphIndex, runIndex, (current) => ({
                              ...current,
                              text: event.target.value,
                            }))
                          }
                          placeholder={t('runTextPlaceholder')}
                          data-testid={`${slotTestId}-p${paragraphIndex}-r${runIndex}-text`}
                          className="h-7 min-w-32 flex-1 rounded-md border border-line-container bg-background px-2 text-size-badge text-foreground placeholder:text-muted-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                        />
                        {formatToggle(paragraphIndex, runIndex, run, 'bold', t('boldFormat'))}
                        {formatToggle(paragraphIndex, runIndex, run, 'italic', t('italicFormat'))}
                        {formatToggle(
                          paragraphIndex,
                          runIndex,
                          run,
                          'underline',
                          t('underlineFormat'),
                        )}
                        <Input
                          type="number"
                          min={0.5}
                          max={72}
                          step={0.5}
                          value={run.fontSize ?? ''}
                          placeholder={t('fontSizeLabel')}
                          aria-label={t('fontSizeLabel')}
                          onChange={(event) => {
                            const raw = event.target.value.trim()
                            if (raw === '') {
                              updateRun(paragraphIndex, runIndex, (current) => ({
                                ...current,
                                fontSize: undefined,
                              }))
                              return
                            }
                            const parsed = Number(raw)
                            if (!Number.isFinite(parsed) || parsed < 0.5 || parsed > 72) return
                            updateRun(paragraphIndex, runIndex, (current) => ({
                              ...current,
                              fontSize: parsed,
                            }))
                          }}
                          data-testid={`${slotTestId}-p${paragraphIndex}-r${runIndex}-size`}
                          className="h-7 w-16 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground placeholder:text-muted-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                        />
                        <Input
                          type="color"
                          value={`#${run.color ?? '666666'}`}
                          onChange={(event) =>
                            updateRun(paragraphIndex, runIndex, (current) => ({
                              ...current,
                              color: event.target.value.slice(1).toUpperCase(),
                            }))
                          }
                          aria-label={t('fontColorLabel')}
                          data-testid={`${slotTestId}-p${paragraphIndex}-r${runIndex}-color`}
                          className="inline-block h-6 w-8 cursor-pointer rounded-md border border-line-container bg-background p-0 shadow-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                        />
                        {paragraph.runs.length > 1 ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              updateParagraphs((current) =>
                                current.map((item, index) =>
                                  index === paragraphIndex
                                    ? {
                                        ...item,
                                        runs: item.runs.filter((_, idx) => idx !== runIndex),
                                      }
                                    : item,
                                ),
                              )
                            }
                            data-testid={`${slotTestId}-p${paragraphIndex}-r${runIndex}-remove`}
                          >
                            {t('removeRun')}
                          </Button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : null}
      </div>
    )
  }

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- 根容器监听编辑器级快捷键(Ctrl+Z/Y/S 等)，具体交互由内部控件处理，容器本身无需交互 role。
    <div
      data-testid="doc-edit-panel"
      className="flex min-h-0 flex-1 flex-col bg-shell-panel"
      aria-busy={loading || saving}
      onKeyDownCapture={handleRootKeyDown}
      onKeyDown={handleSaveShortcut}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 text-label text-muted-foreground">
          <span className="shrink-0 font-medium text-foreground">{t('headerTitle')}</span>
          <span aria-hidden className="shrink-0">
            ·
          </span>
          <span className="min-w-0 flex-1 truncate" data-tooltip={t('supportText')}>
            {t('supportText')}
          </span>
          <span className="shrink-0 tabular-nums text-foreground" data-testid="doc-edit-word-count">
            {t('wordCount', { words: stats.words, chars: stats.chars })}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Tooltip content={`${t('undoAction')} · Ctrl+Z`}>
            <span className="inline-flex">
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={undo}
                disabled={loading || saving || !!loadError || !historyState.canUndo}
                aria-label={t('undoAction')}
                data-testid="doc-edit-undo"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </Button>
            </span>
          </Tooltip>
          <Tooltip content={`${t('redoAction')} · Ctrl+Y`}>
            <span className="inline-flex">
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={redo}
                disabled={loading || saving || !!loadError || !historyState.canRedo}
                aria-label={t('redoAction')}
                data-testid="doc-edit-redo"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </Button>
            </span>
          </Tooltip>
          <OfficeCollabPresence
            active={collab.active}
            connected={collab.connected}
            peers={collab.peers}
            testIdPrefix="doc-collab"
          />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setReviewOpen(true)}
            disabled={loading || !!loadError}
            data-testid="doc-edit-review-toggle"
          >
            <FileDiff className="h-4 w-4" />
            {t('reviewCompare')}
          </Button>
          <span className="inline-flex items-center px-2" data-tooltip={t('trackChangesHint')}>
            <Checkbox
              checked={trackChanges}
              onChange={setTrackChanges}
              data-testid="doc-edit-track-changes"
              label={t('trackChanges')}
            />
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setAiOpen((value) => !value)}
            aria-expanded={aiOpen}
            disabled={loading || !!loadError}
            data-testid="doc-edit-ai-toggle"
          >
            <Sparkles className="h-4 w-4" />
            {t('aiRewrite')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setFindOpen((value) => !value)}
            aria-expanded={findOpen}
            data-testid="doc-edit-find-toggle"
          >
            <Search className="h-4 w-4" />
            {t('findReplace')}
          </Button>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="h-4 w-4" />
            {t('exitEditing')}
          </Button>
          <Tooltip content={`${t('saveAsWord')} · Ctrl+S`}>
            <span className="inline-flex">
              <Button
                variant="default"
                size="sm"
                onClick={() => void save()}
                disabled={loading || saving || !!loadError}

                data-testid="doc-edit-save"
              >
                {saving ? (
                  <Loading iconOnly size="md" className="h-4 w-4" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {saving ? t('generating') : t('saveAsWord')}
              </Button>
            </span>
          </Tooltip>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {loading ? (
          <div className="empty-state-center" role="status" aria-live="polite">
            <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
            {t('preparing')}
          </div>
        ) : loadError ? (
          <div
            role="alert"
            className="rounded-md bg-destructive-soft px-3 py-3 text-body text-destructive"
          >
            {loadError}
          </div>
        ) : (
          <div className="mx-auto w-full max-w-4xl">
            <details
              className="group mb-4 rounded-lg bg-muted-soft p-3"
              data-testid="doc-edit-page-layout"
            >
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 text-label [&::-webkit-details-marker]:hidden">
                <ChevronRight
                  className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
                  aria-hidden
                />
                <Settings2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="font-medium text-foreground">{t('pageSection')}</span>
                {pageLayoutPatch ? (
                  <span className="rounded-md bg-muted-soft px-1.5 py-0.5 text-size-badge text-foreground">
                    {t('modified')}
                  </span>
                ) : null}
              </summary>
              <div className="mb-3 mt-3 flex flex-wrap items-center gap-3 rounded-md bg-muted-soft px-2 py-2 text-label text-foreground">
                <Checkbox
                  checked={insertSectionBreak}
                  onChange={setInsertSectionBreak}
                  data-testid="doc-edit-section-break"
                  label={t('sectionBreakNextPage')}
                />
                {insertSectionBreak ? (
                  <label className="flex items-center gap-1">
                    {t('sectionBreakAfterParagraph')}
                    <Input
                      type="number"
                      min={1}
                      value={sectionBreakParagraph}
                      onChange={(event) => {
                        const value = Math.floor(Number(event.target.value))
                        if (!Number.isFinite(value) || value < 1) return
                        setSectionBreakParagraph(value)
                      }}
                      data-testid="doc-edit-section-break-paragraph"
                      className="h-8 w-16 rounded-md border border-line-container bg-background px-1 text-label text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                    />
                  </label>
                ) : null}
                <span className="text-size-badge text-muted-foreground">
                  {t('sectionCount', { count: sectionCount + (insertSectionBreak ? 1 : 0) })}
                </span>
                {insertSectionBreak ? (
                  <span className="text-size-badge text-muted-foreground">
                    {t('sectionBreakHint')}
                  </span>
                ) : null}
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="flex flex-col gap-1 text-size-badge text-muted-foreground">
                  {t('paper')}
                  <NativeSelect
                    value={pageLayout.paper}
                    onChange={(event) =>
                      setPageLayout((prev) => ({
                        ...prev,
                        paper: event.target.value as DocxPageLayout['paper'],
                      }))
                    }
                    data-testid="doc-edit-page-paper"
                    className="h-8 rounded-md border border-line-container bg-background px-2 text-label text-foreground"
                  >
                    {originalPageLayout.paper === 'custom' ? (
                      <option value="custom">{t('paperOriginal')}</option>
                    ) : null}
                    <option value="A4">{t('paperA4')}</option>
                    <option value="A3">{t('paperA3')}</option>
                    <option value="Letter">{t('paperLetter')}</option>
                  </NativeSelect>
                </label>
                <label className="flex flex-col gap-1 text-size-badge text-muted-foreground">
                  {t('paperOrientation')}
                  <NativeSelect
                    value={pageLayout.orientation}
                    onChange={(event) =>
                      setPageLayout((prev) => ({
                        ...prev,
                        orientation: event.target.value as DocxPageLayout['orientation'],
                      }))
                    }
                    data-testid="doc-edit-page-orientation"
                    className="h-8 rounded-md border border-line-container bg-background px-2 text-label text-foreground"
                  >
                    <option value="portrait">{t('portrait')}</option>
                    <option value="landscape">{t('landscape')}</option>
                  </NativeSelect>
                </label>
                <label className="flex flex-col gap-1 text-size-badge text-muted-foreground">
                  {t('margin')}
                  <NativeSelect
                    value={pageLayout.margin}
                    onChange={(event) => {
                      const value = event.target.value as DocxPageLayout['margin']
                      setPageLayout((prev) => ({
                        ...prev,
                        margin: value,
                        margins:
                          value === 'narrow' || value === 'normal' || value === 'wide'
                            ? { ...PAGE_MARGIN_PRESETS[value] }
                            : prev.margins,
                      }))
                    }}
                    data-testid="doc-edit-page-margin"
                    className="h-8 rounded-md border border-line-container bg-background px-2 text-label text-foreground"
                  >
                    {originalPageLayout.margin === 'custom' ? (
                      <option value="custom">{t('marginOriginal')}</option>
                    ) : null}
                    <option value="narrow">{t('narrow')}</option>
                    <option value="normal">{t('normal')}</option>
                    <option value="wide">{t('wide')}</option>
                  </NativeSelect>
                </label>
                <label className="flex flex-col gap-1 text-size-badge text-muted-foreground">
                  {t('columns')}
                  <NativeSelect
                    value={pageLayout.columns}
                    onChange={(event) =>
                      setPageLayout((prev) => ({
                        ...prev,
                        columns: Number(event.target.value) as DocxPageLayout['columns'],
                      }))
                    }
                    data-testid="doc-edit-page-columns"
                    className="h-8 rounded-md border border-line-container bg-background px-2 text-label text-foreground"
                  >
                    <option value="1">{t('columnsOne')}</option>
                    <option value="2">{t('columnsTwo')}</option>
                    <option value="3">{t('columnsThree')}</option>
                  </NativeSelect>
                </label>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-4">
                {(
                  [
                    ['top', 'marginTop', 'doc-edit-page-margin-top'],
                    ['bottom', 'marginBottom', 'doc-edit-page-margin-bottom'],
                    ['left', 'marginLeft', 'doc-edit-page-margin-left'],
                    ['right', 'marginRight', 'doc-edit-page-margin-right'],
                  ] as const
                ).map(([side, labelKey, testId]) => (
                  <label
                    key={side}
                    className="flex flex-col gap-1 text-size-badge text-muted-foreground"
                  >
                    {t(labelKey)}
                    <div className="flex items-center gap-1">
                      <Input
                        type="number"
                        min={0}
                        max={20}
                        step={0.1}
                        value={twipsToCmValue(pageLayout.margins[side])}
                        onChange={(event) => {
                          const twips = cmValueToMarginTwips(event.target.value)
                          if (twips === null) return
                          setPageLayout((prev) => ({
                            ...prev,
                            margin: 'custom',
                            margins: { ...prev.margins, [side]: twips },
                          }))
                        }}
                        data-testid={testId}
                        className="h-8 w-full rounded-md border border-line-container bg-background px-2 text-label text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                      />
                      <span>{t('cm')}</span>
                    </div>
                  </label>
                ))}
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {(
                  [
                    ['gutter', 'gutter', 'doc-edit-page-gutter'],
                    ['headerDistance', 'headerDistance', 'doc-edit-page-header-distance'],
                    ['footerDistance', 'footerDistance', 'doc-edit-page-footer-distance'],
                  ] as const
                ).map(([field, labelKey, testId]) => (
                  <label
                    key={field}
                    className="flex flex-col gap-1 text-size-badge text-muted-foreground"
                  >
                    {t(labelKey)}
                    <div className="flex items-center gap-1">
                      <Input
                        type="number"
                        min={0}
                        max={20}
                        step={0.1}
                        value={twipsToCmValue(pageLayout[field])}
                        onChange={(event) => {
                          const twips = cmValueToMarginTwips(event.target.value)
                          if (twips === null) return
                          setPageLayout((prev) => ({ ...prev, [field]: twips }))
                        }}
                        data-testid={testId}
                        className="h-8 w-full rounded-md border border-line-container bg-background px-2 text-label text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                      />
                      <span>{t('cm')}</span>
                    </div>
                  </label>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-size-badge text-muted-foreground">
                <label className="flex items-center gap-1">
                  {t('pageBackground')}
                  <Input
                    type="color"
                    value={`#${pageLayout.backgroundColor ?? 'FFFFFF'}`}
                    onChange={(event) =>
                      setPageLayout((prev) => ({
                        ...prev,
                        backgroundColor: event.target.value.slice(1).toUpperCase(),
                      }))
                    }
                    data-testid="doc-edit-page-background-color"
                    className="inline-block h-6 w-8 cursor-pointer rounded-md border border-line-container bg-background p-0 shadow-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                  />
                </label>
                {pageLayout.backgroundColor ? (
                  <Button
                    size="xs"
                    type="button"
                    variant="outline"
                    onClick={() =>
                      setPageLayout((prev) => ({
                        ...prev,
                        backgroundColor: null,
                      }))
                    }
                    data-testid="doc-edit-page-background-clear"
                    className="text-size-badge text-muted-foreground"
                  >
                    {t('colorDefault')}
                  </Button>
                ) : null}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-size-badge text-muted-foreground">
                <Checkbox
                  checked={pageLayout.pageBorders !== null}
                  onChange={(checked) =>
                    setPageLayout((prev) => ({
                      ...prev,
                      pageBorders: checked
                        ? {
                            top: true,
                            right: true,
                            bottom: true,
                            left: true,
                            style: 'single',
                            size: 8,
                            color: '000000',
                          }
                        : null,
                    }))
                  }
                  data-testid="doc-edit-page-border-toggle"
                  label={t('pageBorder')}
                />
                {pageLayout.pageBorders ? (
                  <>
                    <NativeSelect
                      value={pageLayout.pageBorders.style}
                      onChange={(event) =>
                        setPageLayout((prev) => ({
                          ...prev,
                          pageBorders: prev.pageBorders
                            ? {
                                ...prev.pageBorders,
                                style: event.target.value as NonNullable<
                                  DocxPageLayout['pageBorders']
                                >['style'],
                              }
                            : prev.pageBorders,
                        }))
                      }
                      data-testid="doc-edit-page-border-style"
                      className="h-6 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground"
                    >
                      <option value="single">{t('borderStyleSingle')}</option>
                      <option value="double">{t('borderStyleDouble')}</option>
                      <option value="dashed">{t('borderStyleDashed')}</option>
                      <option value="dotted">{t('borderStyleDotted')}</option>
                    </NativeSelect>
                    <label className="flex items-center gap-1">
                      {t('borderSize')}
                      <Input
                        type="number"
                        min={0.25}
                        max={12}
                        step={0.25}
                        value={pageLayout.pageBorders.size / 8}
                        onChange={(event) => {
                          const size = Math.round(Number(event.target.value) * 8)
                          if (!Number.isInteger(size) || size < 2 || size > 96) return
                          setPageLayout((prev) => ({
                            ...prev,
                            pageBorders: prev.pageBorders
                              ? { ...prev.pageBorders, size }
                              : prev.pageBorders,
                          }))
                        }}
                        data-testid="doc-edit-page-border-size"
                        className="h-6 w-16 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                      />
                      pt
                    </label>
                    <Input
                      type="color"
                      value={`#${pageLayout.pageBorders.color}`}
                      onChange={(event) =>
                        setPageLayout((prev) => ({
                          ...prev,
                          pageBorders: prev.pageBorders
                            ? {
                                ...prev.pageBorders,
                                color: event.target.value.slice(1).toUpperCase(),
                              }
                            : prev.pageBorders,
                        }))
                      }
                      data-testid="doc-edit-page-border-color"
                      className="inline-block h-6 w-8 cursor-pointer rounded-md border border-line-container bg-background p-0 shadow-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                    />
                  </>
                ) : null}
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-size-badge text-muted-foreground">
                  {t('headerContent')}
                  <Input
                    type="text"
                    value={pageLayout.header}
                    onChange={(event) => setFlatHeaderFooterText('header', event.target.value)}
                    placeholder={t('headerPlaceholder')}
                    data-testid="doc-edit-header-text"
                    className="h-8 rounded-md border border-line-container bg-background px-2 text-label text-foreground placeholder:text-muted-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                  />
                </label>
                <label className="flex flex-col gap-1 text-size-badge text-muted-foreground">
                  {t('footerContent')}
                  <Input
                    type="text"
                    value={pageLayout.footer}
                    onChange={(event) => setFlatHeaderFooterText('footer', event.target.value)}
                    placeholder={t('footerPlaceholder')}
                    data-testid="doc-edit-footer-text"
                    className="h-8 rounded-md border border-line-container bg-background px-2 text-label text-foreground placeholder:text-muted-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                  />
                </label>
              </div>
              <div className="mt-3 grid items-end gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-size-badge text-muted-foreground">
                  {t('watermarkContent')}
                  <Input
                    type="text"
                    value={pageLayout.watermark}
                    onChange={(event) =>
                      setPageLayout((prev) => ({ ...prev, watermark: event.target.value }))
                    }
                    placeholder={t('watermarkPlaceholder')}
                    data-testid="doc-edit-watermark-text"
                    className="h-8 rounded-md border border-line-container bg-background px-2 text-label text-foreground placeholder:text-muted-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                  />
                </label>
                <Checkbox
                  checked={pageLayout.pageNumber}
                  onChange={(checked) =>
                    setPageLayout((prev) => ({ ...prev, pageNumber: checked }))
                  }
                  data-testid="doc-edit-page-number"
                  label={t('footerPageNumber')}
                  className="h-8"
                />
                {pageLayout.pageNumber ? (
                  <>
                    <label className="flex items-center gap-1 text-label text-foreground">
                      {t('pageNumberFormat')}
                      <NativeSelect
                        value={pageLayout.pageNumberFormat}
                        onChange={(event) =>
                          setPageLayout((prev) => ({
                            ...prev,
                            pageNumberFormat: event.target
                              .value as DocxPageLayout['pageNumberFormat'],
                          }))
                        }
                        data-testid="doc-edit-page-number-format"
                        className="h-8 rounded-md border border-line-container bg-background px-1 text-label text-foreground"
                      >
                        <option value="decimal">{t('pageNumDecimal')}</option>
                        <option value="upperRoman">{t('pageNumUpperRoman')}</option>
                        <option value="lowerRoman">{t('pageNumLowerRoman')}</option>
                        <option value="upperLetter">{t('pageNumUpperLetter')}</option>
                        <option value="lowerLetter">{t('pageNumLowerLetter')}</option>
                      </NativeSelect>
                    </label>
                    <label className="flex items-center gap-1 text-label text-foreground">
                      {t('pageNumberStart')}
                      <Input
                        type="number"
                        min={1}
                        max={9999}
                        value={pageLayout.pageNumberStart ?? ''}
                        placeholder={t('pageNumberStartDefault')}
                        onChange={(event) => {
                          const raw = event.target.value.trim()
                          if (raw === '') {
                            setPageLayout((prev) => ({ ...prev, pageNumberStart: null }))
                            return
                          }
                          const value = Number(raw)
                          if (!Number.isInteger(value) || value < 1 || value > 9999) return
                          setPageLayout((prev) => ({ ...prev, pageNumberStart: value }))
                        }}
                        data-testid="doc-edit-page-number-start"
                        className="h-8 w-20 rounded-md border border-line-container bg-background px-2 text-label text-foreground placeholder:text-muted-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                      />
                    </label>
                  </>
                ) : null}
                <Checkbox
                  checked={pageLayout.differentFirstPage}
                  onChange={(checked) =>
                    setPageLayout((prev) => ({
                      ...prev,
                      differentFirstPage: checked,
                    }))
                  }
                  data-testid="doc-edit-different-first-page"
                  label={t('differentFirstPage')}
                  className="h-8"
                />
              </div>
              {pageLayout.differentFirstPage ? (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1 text-size-badge text-muted-foreground">
                    {t('firstHeader')}
                    <Input
                      value={pageLayout.firstHeader}
                      onChange={(event) =>
                        setFlatHeaderFooterText('firstHeader', event.target.value)
                      }
                      data-testid="doc-edit-first-header"
                      className="h-8 rounded-md border border-line-container bg-background px-2 text-label text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-size-badge text-muted-foreground">
                    {t('firstFooter')}
                    <Input
                      value={pageLayout.firstFooter}
                      onChange={(event) =>
                        setFlatHeaderFooterText('firstFooter', event.target.value)
                      }
                      data-testid="doc-edit-first-footer"
                      className="h-8 rounded-md border border-line-container bg-background px-2 text-label text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                    />
                  </label>
                </div>
              ) : null}
              <div className="mt-3 flex flex-wrap items-center gap-3 text-label text-foreground">
                <Checkbox
                  checked={pageLayout.differentOddEvenPages}
                  onChange={(checked) =>
                    setPageLayout((prev) => ({
                      ...prev,
                      differentOddEvenPages: checked,
                    }))
                  }
                  data-testid="doc-edit-different-odd-even-page"
                  label={t('differentOddEvenPages')}
                  className="h-8"
                />
              </div>
              {pageLayout.differentOddEvenPages ? (
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1 text-size-badge text-muted-foreground">
                    {t('evenHeader')}
                    <Input
                      value={pageLayout.evenHeader}
                      onChange={(event) =>
                        setFlatHeaderFooterText('evenHeader', event.target.value)
                      }
                      data-testid="doc-edit-even-header"
                      className="h-8 rounded-md border border-line-container bg-background px-2 text-label text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-size-badge text-muted-foreground">
                    {t('evenFooter')}
                    <Input
                      value={pageLayout.evenFooter}
                      onChange={(event) =>
                        setFlatHeaderFooterText('evenFooter', event.target.value)
                      }
                      data-testid="doc-edit-even-footer"
                      className="h-8 rounded-md border border-line-container bg-background px-2 text-label text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                    />
                  </label>
                </div>
              ) : null}
              <div className="mt-3 flex flex-wrap items-center gap-3 text-label text-foreground">
                <label className="flex items-center gap-1">
                  {t('verticalAlignment')}
                  <NativeSelect
                    value={pageLayout.verticalAlignment}
                    onChange={(event) =>
                      setPageLayout((prev) => ({
                        ...prev,
                        verticalAlignment: event.target
                          .value as DocxPageLayout['verticalAlignment'],
                      }))
                    }
                    data-testid="doc-edit-vertical-alignment"
                    className="h-8 rounded-md border border-line-container bg-background px-1 text-label text-foreground"
                  >
                    <option value="top">{t('verticalAlignTop')}</option>
                    <option value="center">{t('verticalAlignCenter')}</option>
                    <option value="bottom">{t('verticalAlignBottom')}</option>
                    <option value="both">{t('verticalAlignBoth')}</option>
                  </NativeSelect>
                </label>
                <Checkbox
                  checked={pageLayout.mirrorMargins}
                  onChange={(checked) =>
                    setPageLayout((prev) => ({
                      ...prev,
                      mirrorMargins: checked,
                    }))
                  }
                  data-testid="doc-edit-mirror-margins"
                  label={t('mirrorMargins')}
                  className="h-8"
                />
                <Checkbox
                  checked={pageLayout.lineNumbering !== null}
                  onChange={(checked) =>
                    setPageLayout((prev) => ({
                      ...prev,
                      lineNumbering: checked ? { restart: 'newPage', countBy: 1, start: 1 } : null,
                    }))
                  }
                  data-testid="doc-edit-line-numbering"
                  label={t('lineNumbering')}
                  className="h-8"
                />
                {pageLayout.lineNumbering ? (
                  <>
                    <label className="flex items-center gap-1">
                      {t('lineNumberingRestart')}
                      <NativeSelect
                        value={pageLayout.lineNumbering.restart}
                        onChange={(event) => {
                          const restart = event.target.value as DocxLineNumbering['restart']
                          setPageLayout((prev) =>
                            prev.lineNumbering
                              ? { ...prev, lineNumbering: { ...prev.lineNumbering, restart } }
                              : prev,
                          )
                        }}
                        data-testid="doc-edit-line-numbering-restart"
                        className="h-8 rounded-md border border-line-container bg-background px-1 text-label text-foreground"
                      >
                        <option value="continuous">{t('lineNumContinuous')}</option>
                        <option value="newPage">{t('lineNumNewPage')}</option>
                        <option value="newSection">{t('lineNumNewSection')}</option>
                      </NativeSelect>
                    </label>
                    <label className="flex items-center gap-1">
                      {t('lineNumberingCountBy')}
                      <Input
                        type="number"
                        min={1}
                        max={9999}
                        value={pageLayout.lineNumbering.countBy}
                        onChange={(event) => {
                          const value = Number(event.target.value)
                          if (!Number.isInteger(value) || value < 1 || value > 9999) return
                          setPageLayout((prev) =>
                            prev.lineNumbering
                              ? {
                                  ...prev,
                                  lineNumbering: { ...prev.lineNumbering, countBy: value },
                                }
                              : prev,
                          )
                        }}
                        data-testid="doc-edit-line-numbering-count-by"
                        className="h-8 w-16 rounded-md border border-line-container bg-background px-1 text-label text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                      />
                    </label>
                    <label className="flex items-center gap-1">
                      {t('lineNumberingStart')}
                      <Input
                        type="number"
                        min={1}
                        max={9999}
                        value={pageLayout.lineNumbering.start}
                        onChange={(event) => {
                          const value = Number(event.target.value)
                          if (!Number.isInteger(value) || value < 1 || value > 9999) return
                          setPageLayout((prev) =>
                            prev.lineNumbering
                              ? { ...prev, lineNumbering: { ...prev.lineNumbering, start: value } }
                              : prev,
                          )
                        }}
                        data-testid="doc-edit-line-numbering-start"
                        className="h-8 w-16 rounded-md border border-line-container bg-background px-1 text-label text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                      />
                    </label>
                  </>
                ) : null}
              </div>
              <div className="mt-4 pt-1" data-testid="doc-edit-section-header-footer">
                <div className="flex flex-wrap items-center gap-2 text-label text-foreground">
                  <span className="font-medium">{t('sectionHeaderFooter')}</span>
                  {pageLayout.sections.length > 0 ? (
                    <label className="flex items-center gap-1 text-size-badge text-muted-foreground">
                      {t('sectionSelectLabel')}
                      <NativeSelect
                        value={activeSectionIndexSafe}
                        onChange={(event) => setActiveSectionIndex(Number(event.target.value))}
                        data-testid="doc-edit-section-select"
                        className="h-8 rounded-md border border-line-container bg-background px-1 text-label text-foreground"
                      >
                        {pageLayout.sections.map((section) => (
                          <option key={section.index} value={section.index}>
                            {t('sectionNumberLabel', { index: section.index + 1 })}
                          </option>
                        ))}
                      </NativeSelect>
                    </label>
                  ) : null}
                </div>
                <p className="mt-1 text-size-badge text-muted-foreground">
                  {t('sectionHeaderFooterHint')}
                </p>
                {activeSection ? (
                  <div className="mt-2 flex flex-col gap-3">
                    {visibleSectionSlots.map((slot) => (
                      <React.Fragment key={slot.field}>
                        {renderSectionSlotEditor(slot, activeSection)}
                      </React.Fragment>
                    ))}
                  </div>
                ) : null}
              </div>
              <p className="mt-2 text-size-badge text-muted-foreground">{t('pageHint')}</p>
            </details>
            <details
              className="group mb-4 rounded-lg bg-muted-soft p-3"
              data-testid="doc-edit-new-table"
            >
              <summary className="flex cursor-pointer list-none items-center gap-2 text-label [&::-webkit-details-marker]:hidden">
                <ChevronRight
                  className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
                  aria-hidden
                />
                <Table2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="font-medium">{t('newTableTitle')}</span>
              </summary>
              <div className="mt-2 flex flex-wrap items-end gap-2 text-size-badge">
                <label className="flex items-center gap-1 text-muted-foreground">
                  {t('newTableRows')}
                  <Input
                    type="number"
                    min={1}
                    max={200}
                    value={newTableRows}
                    onChange={(event) => setNewTableRows(event.target.value)}
                    data-testid="doc-edit-new-table-rows"
                    className="h-7 w-16 rounded-md border border-line-container bg-background px-1 text-label text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                  />
                </label>
                <label className="flex items-center gap-1 text-muted-foreground">
                  {t('newTableCols')}
                  <Input
                    type="number"
                    min={1}
                    max={100}
                    value={newTableCols}
                    onChange={(event) => setNewTableCols(event.target.value)}
                    data-testid="doc-edit-new-table-cols"
                    className="h-7 w-16 rounded-md border border-line-container bg-background px-1 text-label text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                  />
                </label>
                <Button
                  size="xs"
                  type="button"
                  onClick={() => {
                    const rows = Math.min(200, Math.max(1, Math.round(Number(newTableRows) || 0)))
                    const cols = Math.min(100, Math.max(1, Math.round(Number(newTableCols) || 0)))
                    setNewTableRows(String(rows))
                    setNewTableCols(String(cols))
                    setAppendTableRequest({ rows, cols })
                    toast.success(t('newTableQueued'))
                  }}
                  data-testid="doc-edit-new-table-insert"
                >
                  {t('newTableInsert')}
                </Button>
                {appendTableRequest ? (
                  <span className="text-muted-foreground" data-testid="doc-edit-new-table-pending">
                    {t('newTablePending', {
                      rows: appendTableRequest.rows,
                      cols: appendTableRequest.cols,
                    })}
                  </span>
                ) : null}
              </div>
              <p className="mt-2 text-size-badge text-muted-foreground">{t('newTableHint')}</p>
            </details>
            {tables.length > 0 ? (
              <details
                className="group mb-4 rounded-lg bg-muted-soft p-3"
                data-testid="doc-edit-tables"
              >
                <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 text-label [&::-webkit-details-marker]:hidden">
                  <div className="flex items-center gap-2">
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
                      aria-hidden
                    />
                    <Table2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="font-medium text-foreground">{t('tablesSection')}</span>
                    <span className="text-size-badge text-muted-foreground">
                      {t('itemCount', { count: tables.length })}
                    </span>
                    {modifiedTables.length > 0 ? (
                      <span
                        className="shrink-0 rounded-md bg-muted-soft px-1.5 py-0.5 text-size-badge text-foreground"
                        data-testid="doc-edit-table-changes"
                      >
                        {t('modifiedTables', { count: modifiedTables.length })}
                      </span>
                    ) : null}
                  </div>
                  <span className="text-size-badge text-muted-foreground">
                    {t('tableEditHint')}
                  </span>
                </summary>
                <div className="mt-2 space-y-3">
                  {tables.map((table, tableIndex) => {
                    const rows = tableRowsOf(table)
                    const cellStyles = tableCellStylesOf(table)
                    const colWidths = tableColWidthsOf(table)
                    const rowHeights = tableRowHeightsOf(table)
                    const tableAlign = tableAlignOf(table)
                    const repeatHeader = tableRepeatHeaderOf(table)
                    const cellPadding = tableCellPaddingOf(table)
                    const tableBorders = tableTableBordersOf(table)
                    const merges = tableMergesOf(table)
                    const rowCount = rows.length
                    const colCount = rows[0]?.length ?? 0
                    const modified = modifiedTables.includes(table)
                    const activeHere = activeTableCell?.tableIndex === table.sourceIndex
                    const rangeActive = tableRangeSelect?.tableIndex === table.sourceIndex
                    const rangeTop = rangeActive
                      ? Math.min(tableRangeSelect.anchorRow, tableRangeSelect.focusRow)
                      : -1
                    const rangeBottom = rangeActive
                      ? Math.max(tableRangeSelect.anchorRow, tableRangeSelect.focusRow) + 1
                      : -1
                    const rangeLeft = rangeActive
                      ? Math.min(tableRangeSelect.anchorCol, tableRangeSelect.focusCol)
                      : -1
                    const rangeRight = rangeActive
                      ? Math.max(tableRangeSelect.anchorCol, tableRangeSelect.focusCol) + 1
                      : -1
                    const rangeHasMultiple =
                      rangeActive && (rangeBottom - rangeTop > 1 || rangeRight - rangeLeft > 1)
                    const activeStyle = activeHere
                      ? (cellStyles[activeTableCell.rowIndex]?.[activeTableCell.colIndex] ?? null)
                      : null
                    const activeShade = activeStyle?.shade ?? ''
                    const shadeOptions: readonly { value: string; label: string }[] = [
                      ...TABLE_SHADE_OPTIONS.map((option) => ({
                        value: option.value,
                        label: t(option.labelKey),
                      })),
                      ...(activeShade &&
                      !TABLE_SHADE_OPTIONS.some((option) => option.value === activeShade)
                        ? [{ value: activeShade, label: t('customShade', { value: activeShade }) }]
                        : []),
                    ]
                    return (
                      <div
                        key={table.sourceIndex}
                        data-testid={`doc-edit-table-${table.sourceIndex}`}
                        className="rounded-lg bg-muted-soft p-3"
                      >
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2 text-label">
                            <span className="font-medium text-foreground">
                              {t('tableLabel', { index: tableIndex + 1 })}
                            </span>
                            <span className="text-size-badge text-muted-foreground">
                              {t('rowsCols', { rows: rowCount, cols: colCount })}
                            </span>
                            {modified ? (
                              <span className="shrink-0 rounded-md bg-muted-soft px-1.5 py-0.5 text-size-badge text-foreground">
                                {t('modified')}
                              </span>
                            ) : null}
                          </div>
                          <div className="flex shrink-0 flex-wrap items-center gap-1">
                            {modified ? (
                              <Button
                                variant="ghost"
                                size="xs"
                                onClick={() => resetTable(table)}
                                data-testid={`doc-edit-table-reset-${table.sourceIndex}`}
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                {t('restoreTable')}
                              </Button>
                            ) : null}
                            <Button
                              variant="ghost"
                              size="xs"
                              onClick={() => addTableRow(table)}
                              disabled={rowCount >= 200}
                              data-testid={`doc-edit-table-add-row-${table.sourceIndex}`}
                            >
                              {t('addLastRow')}
                            </Button>
                            <Button
                              variant="ghost"
                              size="xs"
                              onClick={() => addTableColumn(table)}
                              disabled={colCount >= 100}
                              data-testid={`doc-edit-table-add-col-${table.sourceIndex}`}
                            >
                              {t('addLastCol')}
                            </Button>
                            <Button
                              variant="ghost"
                              size="xs"
                              onClick={() => removeTableRow(table)}
                              disabled={rowCount <= 1 || merges.length > 0}
                              data-testid={`doc-edit-table-delete-row-${table.sourceIndex}`}
                            >
                              {t('deleteLastRow')}
                            </Button>
                            <Button
                              variant="ghost"
                              size="xs"
                              onClick={() => removeTableColumn(table)}
                              disabled={colCount <= 1 || merges.length > 0}
                              data-testid={`doc-edit-table-delete-col-${table.sourceIndex}`}
                            >
                              {t('deleteLastCol')}
                            </Button>
                          </div>
                        </div>
                        <div className="mb-2 flex flex-wrap items-center gap-2 text-size-badge">
                          <label className="flex items-center gap-1 text-muted-foreground">
                            {t('tableAlign')}
                            <NativeSelect
                              value={tableAlign ?? ''}
                              onChange={(event) => setTableAlign(table, event.target.value)}
                              data-testid={`doc-edit-table-align-${table.sourceIndex}`}
                              className="h-6 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground"
                            >
                              <option value="">{t('tableAlignDefault')}</option>
                              <option value="left">{t('alignLeft')}</option>
                              <option value="center">{t('alignCenter')}</option>
                              <option value="right">{t('alignRight')}</option>
                            </NativeSelect>
                          </label>
                          <Checkbox
                            checked={repeatHeader}
                            onChange={(checked) => setTableRepeatHeader(table, checked)}
                            data-testid={`doc-edit-table-repeat-header-${table.sourceIndex}`}
                            label={t('repeatHeaderRow')}
                          />
                          <label className="flex items-center gap-1 text-muted-foreground">
                            {t('cellPadding')}
                            <Input
                              type="number"
                              min={0}
                              max={10}
                              step={0.1}
                              value={
                                cellPadding === null
                                  ? ''
                                  : cellPadding === 0
                                    ? '0'
                                    : twipsToCmValue(cellPadding)
                              }
                              onChange={(event) => setTableCellPadding(table, event.target.value)}
                              data-testid={`doc-edit-table-cell-padding-${table.sourceIndex}`}
                              className="h-6 w-16 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                            />
                            <span>{t('cm')}</span>
                          </label>
                          <label className="flex items-center gap-1 text-muted-foreground">
                            {t('tableBorders')}
                            <NativeSelect
                              value={tableBordersPresetOf(tableBorders)}
                              onChange={(event) => setTableBordersPreset(table, event.target.value)}
                              data-testid={`doc-edit-table-borders-${table.sourceIndex}`}
                              className="h-6 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground"
                            >
                              <option value="">{t('tableAlignDefault')}</option>
                              <option value="all">{t('borderAll')}</option>
                              <option value="outer">{t('borderOuter')}</option>
                              <option value="none">{t('borderNone')}</option>
                            </NativeSelect>
                          </label>
                        </div>
                        <div className="mb-2 flex flex-wrap items-center gap-2 text-size-badge">
                          <span className="text-muted-foreground">{t('mergeCells')}</span>
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() =>
                              activeHere &&
                              activeTableCell &&
                              mergeTableCell(
                                table,
                                activeTableCell.rowIndex,
                                activeTableCell.colIndex,
                                'right',
                              )
                            }
                            disabled={!activeHere || !activeTableCell}
                            data-testid={`doc-edit-table-merge-right-${table.sourceIndex}`}
                            className=""
                          >
                            {t('mergeRight')}
                          </Button>
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() =>
                              activeHere &&
                              activeTableCell &&
                              mergeTableCell(
                                table,
                                activeTableCell.rowIndex,
                                activeTableCell.colIndex,
                                'down',
                              )
                            }
                            disabled={!activeHere || !activeTableCell}
                            data-testid={`doc-edit-table-merge-down-${table.sourceIndex}`}
                            className=""
                          >
                            {t('mergeDown')}
                          </Button>
                          <Button
                            variant={rangeActive ? 'secondary' : 'ghost'}
                            size="xs"
                            onClick={() => {
                              if (rangeActive) {
                                setTableRangeSelect(null)
                                return
                              }
                              setActiveTableCell(null)
                              setTableRangeSelect({
                                tableIndex: table.sourceIndex,
                                anchorRow: 0,
                                anchorCol: 0,
                                focusRow: 0,
                                focusCol: 0,
                                dragging: false,
                              })
                            }}
                            data-testid={`doc-edit-table-range-mode-${table.sourceIndex}`}
                            className=""
                          >
                            {rangeActive ? t('rangeMergeCancel') : t('rangeMergeStart')}
                          </Button>
                          {rangeActive ? (
                            <Button
                              variant="default"
                              size="xs"
                              onClick={() => {
                                if (!rangeHasMultiple) return
                                mergeTableRange(
                                  table,
                                  rangeTop,
                                  rangeLeft,
                                  rangeBottom - 1,
                                  rangeRight - 1,
                                )
                                setTableRangeSelect(null)
                              }}
                              disabled={!rangeHasMultiple}
                              data-testid={`doc-edit-table-range-merge-${table.sourceIndex}`}
                              className=""
                            >
                              {t('rangeMergeApply')}
                            </Button>
                          ) : null}
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() =>
                              activeHere &&
                              activeTableCell &&
                              splitTableCell(
                                table,
                                activeTableCell.rowIndex,
                                activeTableCell.colIndex,
                              )
                            }
                            disabled={
                              !activeHere ||
                              !activeTableCell ||
                              !mergeAnchorOf(
                                merges,
                                activeTableCell.rowIndex,
                                activeTableCell.colIndex,
                              )
                            }
                            data-testid={`doc-edit-table-split-${table.sourceIndex}`}
                            className=""
                          >
                            {t('splitCell')}
                          </Button>
                        </div>
                        <div
                          className="mb-2 flex flex-wrap items-center gap-2 rounded-md bg-muted-soft px-2 py-1.5 text-size-badge"
                          data-testid={`doc-edit-table-style-bar-${table.sourceIndex}`}
                        >
                          {activeHere && activeTableCell ? (
                            <>
                              <span className="shrink-0 text-muted-foreground">
                                {t('selectedCell', {
                                  row: activeTableCell.rowIndex + 1,
                                  col: activeTableCell.colIndex + 1,
                                })}
                              </span>
                              <label className="flex items-center gap-1 text-muted-foreground">
                                {t('colWidth')}
                                <Input
                                  type="number"
                                  min={0.1}
                                  max={50}
                                  step={0.1}
                                  value={twipsToCmValue(colWidths[activeTableCell.colIndex])}
                                  onChange={(event) =>
                                    setTableColumnWidth(
                                      table,
                                      activeTableCell.colIndex,
                                      event.target.value,
                                    )
                                  }
                                  data-testid={`doc-edit-table-col-width-${table.sourceIndex}`}
                                  className="h-6 w-16 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                                />
                                <span>{t('cm')}</span>
                              </label>
                              <label className="flex items-center gap-1 text-muted-foreground">
                                {t('rowHeight')}
                                <Input
                                  type="number"
                                  min={0.1}
                                  max={50}
                                  step={0.1}
                                  value={twipsToCmValue(rowHeights[activeTableCell.rowIndex])}
                                  onChange={(event) =>
                                    setTableRowHeight(
                                      table,
                                      activeTableCell.rowIndex,
                                      event.target.value,
                                    )
                                  }
                                  data-testid={`doc-edit-table-row-height-${table.sourceIndex}`}
                                  className="h-6 w-16 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                                />
                                <span>{t('cm')}</span>
                              </label>
                              <span className="flex items-center gap-0.5">
                                {(['left', 'center', 'right'] as const).map((align) => {
                                  const active = activeStyle?.align === align
                                  return (
                                    <Button
                                      size="xs"
                                      key={align}
                                      type="button"
                                      variant={active ? 'secondary' : 'ghost'}
                                      onClick={() =>
                                        setTableCellAlign(
                                          table,
                                          activeTableCell.rowIndex,
                                          activeTableCell.colIndex,
                                          align,
                                        )
                                      }
                                      aria-pressed={active}
                                      data-testid={`doc-edit-table-cell-align-${align}-${table.sourceIndex}`}
                                    >
                                      {align === 'left'
                                        ? t('alignLeft')
                                        : align === 'center'
                                          ? t('alignCenter')
                                          : t('alignRight')}
                                    </Button>
                                  )
                                })}
                              </span>
                              <Button
                                size="xs"
                                type="button"
                                variant={activeStyle?.bold === true ? 'secondary' : 'ghost'}
                                onClick={() =>
                                  toggleTableCellBold(
                                    table,
                                    activeTableCell.rowIndex,
                                    activeTableCell.colIndex,
                                  )
                                }
                                aria-pressed={activeStyle?.bold === true}
                                data-testid={`doc-edit-table-cell-bold-${table.sourceIndex}`}
                              >
                                {t('bold')}
                              </Button>
                              {(
                                [
                                  ['italic', 'italic', 'doc-edit-table-cell-italic'],
                                  ['underline', 'underline', 'doc-edit-table-cell-underline'],
                                  ['strike', 'strike', 'doc-edit-table-cell-strike'],
                                ] as const
                              ).map(([key, labelKey, testId]) => (
                                <Button
                                  size="xs"
                                  key={key}
                                  type="button"
                                  variant={activeStyle?.[key] === true ? 'secondary' : 'ghost'}
                                  onClick={() =>
                                    toggleTableCellMark(
                                      table,
                                      activeTableCell.rowIndex,
                                      activeTableCell.colIndex,
                                      key,
                                    )
                                  }
                                  aria-pressed={activeStyle?.[key] === true}
                                  data-testid={`${testId}-${table.sourceIndex}`}
                                >
                                  {t(labelKey)}
                                </Button>
                              ))}
                              <label className="flex items-center gap-1 text-muted-foreground">
                                {t('fontSize')}
                                <NativeSelect
                                  value={activeStyle?.fontSize ? String(activeStyle.fontSize) : ''}
                                  onChange={(event) =>
                                    setTableCellFontSize(
                                      table,
                                      activeTableCell.rowIndex,
                                      activeTableCell.colIndex,
                                      event.target.value,
                                    )
                                  }
                                  data-testid={`doc-edit-table-cell-font-size-${table.sourceIndex}`}
                                  className="h-6 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground"
                                >
                                  <option value="">{t('colorDefault')}</option>
                                  {[8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36].map(
                                    (size) => (
                                      <option key={size} value={String(size)}>
                                        {size}
                                      </option>
                                    ),
                                  )}
                                </NativeSelect>
                              </label>
                              <label className="flex items-center gap-1 text-muted-foreground">
                                {t('textColor')}
                                <Input
                                  type="color"
                                  value={`#${activeStyle?.color ?? '000000'}`}
                                  onChange={(event) =>
                                    setTableCellColor(
                                      table,
                                      activeTableCell.rowIndex,
                                      activeTableCell.colIndex,
                                      event.target.value.slice(1),
                                    )
                                  }
                                  data-testid={`doc-edit-table-cell-color-${table.sourceIndex}`}
                                  className="inline-block h-5 w-6 cursor-pointer rounded-md border border-line-container bg-background p-0 shadow-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                                />
                                {activeStyle?.color ? (
                                  <Button
                                    type="button"
                                    variant="icon-muted"
                                    size="icon-xs"
                                    onClick={() =>
                                      setTableCellColor(
                                        table,
                                        activeTableCell.rowIndex,
                                        activeTableCell.colIndex,
                                        '',
                                      )
                                    }
                                    data-tooltip={t('colorDefault')}
                                    aria-label={t('colorDefault')}
                                    data-testid={`doc-edit-table-cell-color-clear-${table.sourceIndex}`}
                                  >
                                    <X className="h-4 w-4" aria-hidden="true" />
                                  </Button>
                                ) : null}
                              </label>
                              <label className="flex items-center gap-1 text-muted-foreground">
                                {t('shade')}
                                <NativeSelect
                                  value={activeShade}
                                  onChange={(event) =>
                                    setTableCellShade(
                                      table,
                                      activeTableCell.rowIndex,
                                      activeTableCell.colIndex,
                                      event.target.value,
                                    )
                                  }
                                  data-testid={`doc-edit-table-cell-shade-${table.sourceIndex}`}
                                  className="h-6 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground"
                                >
                                  {shadeOptions.map((option) => (
                                    <option key={option.value} value={option.value}>
                                      {option.label}
                                    </option>
                                  ))}
                                </NativeSelect>
                              </label>
                              <label className="flex items-center gap-1 text-muted-foreground">
                                {t('verticalAlign')}
                                <NativeSelect
                                  value={activeStyle?.vertical ?? ''}
                                  onChange={(event) =>
                                    setTableCellVertical(
                                      table,
                                      activeTableCell.rowIndex,
                                      activeTableCell.colIndex,
                                      event.target.value,
                                    )
                                  }
                                  data-testid={`doc-edit-table-cell-vertical-${table.sourceIndex}`}
                                  className="h-6 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground"
                                >
                                  <option value="">{t('verticalDefault')}</option>
                                  <option value="top">{t('verticalTop')}</option>
                                  <option value="center">{t('verticalCenter')}</option>
                                  <option value="bottom">{t('verticalBottom')}</option>
                                </NativeSelect>
                              </label>
                              <label className="flex items-center gap-1 text-muted-foreground">
                                {t('cellBorder')}
                                <NativeSelect
                                  value={tableCellBorderPresetOf(activeStyle?.borders)}
                                  onChange={(event) =>
                                    setTableCellBorderPreset(
                                      table,
                                      activeTableCell.rowIndex,
                                      activeTableCell.colIndex,
                                      event.target.value,
                                    )
                                  }
                                  data-testid={`doc-edit-table-cell-border-${table.sourceIndex}`}
                                  className="h-6 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground"
                                >
                                  <option value="">{t('borderDefault')}</option>
                                  <option value="all">{t('borderAll')}</option>
                                  <option value="none">{t('borderNone')}</option>
                                  <option value="top">{t('borderTop')}</option>
                                  <option value="bottom">{t('borderBottom')}</option>
                                  <option value="left">{t('borderLeft')}</option>
                                  <option value="right">{t('borderRight')}</option>
                                </NativeSelect>
                              </label>
                            </>
                          ) : (
                            <span className="text-muted-foreground">{t('cellHint')}</span>
                          )}
                        </div>
                        <div className="overflow-x-auto">
                          <table
                            className={`${tableAlign ? 'w-auto' : 'w-full'} border-collapse text-label`}
                            style={
                              tableAlign === 'center'
                                ? { marginLeft: 'auto', marginRight: 'auto' }
                                : tableAlign === 'right'
                                  ? { marginLeft: 'auto' }
                                  : undefined
                            }
                          >
                            <colgroup>
                              {colWidths.map((width, colIndex) => (
                                <col
                                  key={colIndex}
                                  style={
                                    width ? { width: `${twipsToCmValue(width)}cm` } : undefined
                                  }
                                />
                              ))}
                            </colgroup>
                            <thead>
                              <tr>
                                {Array.from({ length: colCount }, (_, colIndex) => (
                                  <th
                                    key={colIndex}
                                    className="border border-line-container bg-muted-soft p-1 align-middle"
                                  >
                                    <div className="flex items-center justify-center gap-1 whitespace-nowrap">
                                      <Button
                                        size="xs"
                                        type="button"
                                        variant="ghost"
                                        onClick={() => insertTableColumn(table, colIndex, 'left')}
                                        disabled={colCount >= 100 || merges.length > 0}
                                        aria-label={t('insertColLeftAria', { index: colIndex + 1 })}
                                        data-tooltip={t('insertColLeftAria', {
                                          index: colIndex + 1,
                                        })}
                                        data-testid={`doc-edit-table-col-left-${table.sourceIndex}-${colIndex}`}
                                        className="text-size-badge"
                                      >
                                        {t('insertLeft')}
                                      </Button>
                                      <Button
                                        size="xs"
                                        type="button"
                                        variant="ghost"
                                        onClick={() => insertTableColumn(table, colIndex, 'right')}
                                        disabled={colCount >= 100 || merges.length > 0}
                                        aria-label={t('insertColRightAria', {
                                          index: colIndex + 1,
                                        })}
                                        data-tooltip={t('insertColRightAria', {
                                          index: colIndex + 1,
                                        })}
                                        data-testid={`doc-edit-table-col-right-${table.sourceIndex}-${colIndex}`}
                                        className="text-size-badge"
                                      >
                                        {t('insertRight')}
                                      </Button>
                                      <Button
                                        size="xs"
                                        type="button"
                                        variant="ghost"
                                        onClick={() => removeTableColumnAt(table, colIndex)}
                                        disabled={colCount <= 1 || merges.length > 0}
                                        aria-label={t('deleteColAria', { index: colIndex + 1 })}
                                        data-tooltip={t('deleteColAria', { index: colIndex + 1 })}
                                        data-testid={`doc-edit-table-col-delete-${table.sourceIndex}-${colIndex}`}
                                        className="text-size-badge"
                                      >
                                        {t('deleteCol')}
                                      </Button>
                                    </div>
                                  </th>
                                ))}
                                <th className="w-px border border-line-container bg-muted-soft p-1 text-size-badge font-normal text-muted-foreground">
                                  {t('rowHeader')}
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {rows.map((row, rowIndex) => (
                                <tr
                                  key={rowIndex}
                                  style={
                                    rowHeights[rowIndex]
                                      ? { height: `${twipsToCmValue(rowHeights[rowIndex])}cm` }
                                      : undefined
                                  }
                                >
                                  {row.map((cell, colIndex) => {
                                    if (isMergeCovered(merges, rowIndex, colIndex)) return null
                                    const merge = mergeAnchorOf(merges, rowIndex, colIndex)
                                    const cellStyle = cellStyles[rowIndex]?.[colIndex] ?? null
                                    const rangeIn =
                                      rangeActive &&
                                      rowIndex >= rangeTop &&
                                      rowIndex < rangeBottom &&
                                      colIndex >= rangeLeft &&
                                      colIndex < rangeRight
                                    return (
                                      <TapTarget asChild key={colIndex}>
                                        <td
                                          key={colIndex}
                                          rowSpan={merge?.rowSpan}
                                          colSpan={merge?.colSpan}
                                          onMouseDown={(event) => {
                                            if (!rangeActive) return
                                            event.preventDefault()
                                            setTableRangeSelect({
                                              tableIndex: table.sourceIndex,
                                              anchorRow: rowIndex,
                                              anchorCol: colIndex,
                                              focusRow: rowIndex,
                                              focusCol: colIndex,
                                              dragging: true,
                                            })
                                          }}
                                          onMouseEnter={() => {
                                            if (!rangeActive) return
                                            setTableRangeSelect((prev) =>
                                              prev &&
                                              prev.tableIndex === table.sourceIndex &&
                                              prev.dragging
                                                ? {
                                                    ...prev,
                                                    focusRow: rowIndex,
                                                    focusCol: colIndex,
                                                  }
                                                : prev,
                                            )
                                          }}
                                          onMouseUp={() => {
                                            if (!rangeActive) return
                                            setTableRangeSelect((prev) =>
                                              prev && prev.tableIndex === table.sourceIndex
                                                ? { ...prev, dragging: false }
                                                : prev,
                                            )
                                          }}
                                          className={`border border-line-container p-0 align-top${rangeIn ? ' bg-muted-soft' : ''}`}
                                          style={
                                            cellStyle?.shade ||
                                            cellStyle?.vertical ||
                                            cellStyle?.borders
                                              ? {
                                                  ...(cellStyle?.shade
                                                    ? { backgroundColor: `#${cellStyle.shade}` }
                                                    : {}),
                                                  ...(cellStyle?.vertical
                                                    ? { verticalAlign: cellStyle.vertical }
                                                    : {}),
                                                  ...(cellStyle?.borders
                                                    ? {
                                                        borderTopStyle: cellStyle.borders.top
                                                          ? 'solid'
                                                          : 'none',
                                                        borderRightStyle: cellStyle.borders.right
                                                          ? 'solid'
                                                          : 'none',
                                                        borderBottomStyle: cellStyle.borders.bottom
                                                          ? 'solid'
                                                          : 'none',
                                                        borderLeftStyle: cellStyle.borders.left
                                                          ? 'solid'
                                                          : 'none',
                                                        borderTopColor: cellStyle.borders.top
                                                          ? DOC_TABLE_CELL_BORDER_LINE_COLOR
                                                          : undefined,
                                                        borderRightColor: cellStyle.borders.right
                                                          ? DOC_TABLE_CELL_BORDER_LINE_COLOR
                                                          : undefined,
                                                        borderBottomColor: cellStyle.borders.bottom
                                                          ? DOC_TABLE_CELL_BORDER_LINE_COLOR
                                                          : undefined,
                                                        borderLeftColor: cellStyle.borders.left
                                                          ? DOC_TABLE_CELL_BORDER_LINE_COLOR
                                                          : undefined,
                                                      }
                                                    : {}),
                                                }
                                              : undefined
                                          }
                                        >
                                          <Textarea
                                            value={cell}
                                            rows={1}
                                            readOnly={rangeActive}
                                            onFocus={() =>
                                              setActiveTableCell({
                                                tableIndex: table.sourceIndex,
                                                rowIndex,
                                                colIndex,
                                              })
                                            }
                                            onClick={() =>
                                              setActiveTableCell({
                                                tableIndex: table.sourceIndex,
                                                rowIndex,
                                                colIndex,
                                              })
                                            }
                                            onChange={(event) =>
                                              updateTableCell(
                                                table,
                                                rowIndex,
                                                colIndex,
                                                event.target.value,
                                              )
                                            }
                                            aria-label={t('cellAria', {
                                              table: tableIndex + 1,
                                              row: rowIndex + 1,
                                              col: colIndex + 1,
                                            })}
                                            data-testid={`doc-edit-table-cell-${table.sourceIndex}-${rowIndex}-${colIndex}`}
                                            style={{
                                              textAlign: cellStyle?.align ?? undefined,
                                              fontWeight: cellStyle?.bold ? 700 : undefined,
                                              fontStyle: cellStyle?.italic ? 'italic' : undefined,
                                              textDecorationLine:
                                                [
                                                  cellStyle?.underline ? 'underline' : '',
                                                  cellStyle?.strike ? 'line-through' : '',
                                                ]
                                                  .filter(Boolean)
                                                  .join(' ') || undefined,
                                              fontSize: cellStyle?.fontSize
                                                ? `${cellStyle.fontSize}pt`
                                                : undefined,
                                              color: cellStyle?.color
                                                ? `#${cellStyle.color}`
                                                : undefined,
                                            }}
                                            className="block min-h-8 w-full min-w-[96px] resize-y border-0 bg-transparent px-2 py-1 text-label text-foreground shadow-none outline-none focus:bg-muted/40"
                                          />
                                        </td>
                                      </TapTarget>
                                    )
                                  })}
                                  <td className="border border-line-container bg-muted-soft p-1 align-middle">
                                    <div className="flex items-center gap-1 whitespace-nowrap">
                                      <Button
                                        size="xs"
                                        type="button"
                                        variant="ghost"
                                        onClick={() => insertTableRow(table, rowIndex, 'above')}
                                        disabled={rowCount >= 200 || merges.length > 0}
                                        aria-label={t('insertRowAboveAria', {
                                          index: rowIndex + 1,
                                        })}
                                        data-tooltip={t('insertRowAboveAria', {
                                          index: rowIndex + 1,
                                        })}
                                        data-testid={`doc-edit-table-row-above-${table.sourceIndex}-${rowIndex}`}
                                        className="text-size-badge"
                                      >
                                        {t('insertAbove')}
                                      </Button>
                                      <Button
                                        size="xs"
                                        type="button"
                                        variant="ghost"
                                        onClick={() => insertTableRow(table, rowIndex, 'below')}
                                        disabled={rowCount >= 200 || merges.length > 0}
                                        aria-label={t('insertRowBelowAria', {
                                          index: rowIndex + 1,
                                        })}
                                        data-tooltip={t('insertRowBelowAria', {
                                          index: rowIndex + 1,
                                        })}
                                        data-testid={`doc-edit-table-row-below-${table.sourceIndex}-${rowIndex}`}
                                        className="text-size-badge"
                                      >
                                        {t('insertBelow')}
                                      </Button>
                                      <Button
                                        size="xs"
                                        type="button"
                                        variant="ghost"
                                        onClick={() => removeTableRowAt(table, rowIndex)}
                                        disabled={rowCount <= 1 || merges.length > 0}
                                        aria-label={t('deleteRowAria', { index: rowIndex + 1 })}
                                        data-tooltip={t('deleteRowAria', { index: rowIndex + 1 })}
                                        data-testid={`doc-edit-table-row-delete-${table.sourceIndex}-${rowIndex}`}
                                        className="text-size-badge"
                                      >
                                        {t('deleteRow')}
                                      </Button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </details>
            ) : null}

            <details
              className="group mb-4 rounded-lg bg-muted-soft p-3"
              data-testid="doc-edit-extras"
            >
              <summary className="flex cursor-pointer list-none items-center gap-2 text-label [&::-webkit-details-marker]:hidden">
                <ChevronRight
                  className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
                  aria-hidden
                />
                <span className="font-medium text-foreground">{t('extrasSection')}</span>
              </summary>
              <div className="mt-3 space-y-3 text-size-badge">
                <div>
                  <div className="mb-1 text-muted-foreground">
                    {t('commentsSection')}（{extras.comments.length}）
                  </div>
                  {extras.comments.filter((comment) => !deletedCommentIds.includes(comment.id))
                    .length === 0 ? (
                    <div className="text-muted-foreground">{t('noComments')}</div>
                  ) : (
                    <ul className="space-y-1">
                      {extras.comments
                        .filter((comment) => !deletedCommentIds.includes(comment.id))
                        .map((comment) => (
                          <li
                            key={comment.id}
                            className="flex items-center justify-between gap-2 rounded border border-line-container px-2 py-1"
                          >
                            <span className="min-w-0 flex-1 break-words">
                              <span className="mr-1 font-medium text-foreground">
                                {comment.author}
                              </span>
                              <Input
                                value={commentEdits[comment.id] ?? comment.text}
                                onChange={(event) =>
                                  setCommentEdits((prev) => ({
                                    ...prev,
                                    [comment.id]: event.target.value,
                                  }))
                                }
                                data-testid={`doc-edit-comment-edit-${comment.id}`}
                                className="ml-1 h-6 w-[calc(100%-4rem)] rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                              />
                              {commentAnchorPreview(comment.paragraphIndex, paragraphTexts) ? (
                                <span
                                  className="ml-1 mt-0.5 block truncate text-muted-foreground"
                                  data-testid={`doc-edit-comment-anchor-${comment.id}`}
                                >
                                  {t('commentAnchorLabel')}{' '}
                                  {comment.paragraphIndex !== null
                                    ? comment.paragraphIndex + 1
                                    : '-'}
                                  ：{commentAnchorPreview(comment.paragraphIndex, paragraphTexts)}
                                </span>
                              ) : null}
                            </span>
                            {comment.paragraphIndex !== null ? (
                              <Button
                                size="xs"
                                type="button"
                                variant="outline"
                                onClick={() =>
                                  setCommentParagraph((comment.paragraphIndex ?? 0) + 1)
                                }
                                data-testid={`doc-edit-comment-jump-${comment.id}`}
                                className="shrink-0 text-muted-foreground"
                              >
                                {t('commentAnchorJump')}
                              </Button>
                            ) : null}
                            <Button
                              size="xs"
                              type="button"
                              variant="outline"
                              onClick={() =>
                                setDeletedCommentIds((prev) =>
                                  prev.includes(comment.id) ? prev : [...prev, comment.id],
                                )
                              }
                              data-testid={`doc-edit-comment-delete-${comment.id}`}
                              className="shrink-0 text-muted-foreground hover:text-destructive"
                            >
                              {t('deleteComment')}
                            </Button>
                          </li>
                        ))}
                    </ul>
                  )}
                  <div className="mt-2 flex flex-wrap items-end gap-2">
                    <label className="flex flex-col gap-1 text-muted-foreground">
                      {t('paragraphNumber')}
                      <Input
                        type="number"
                        min={1}
                        max={Math.max(
                          1,
                          originalText.split('\n').filter((line) => line.trim()).length,
                        )}
                        value={commentParagraph}
                        onChange={(event) => setCommentParagraph(Number(event.target.value) || 1)}
                        data-testid="doc-edit-comment-paragraph"
                        className="h-7 w-20 rounded-md border border-line-container bg-background px-2 text-size-badge text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                      />
                    </label>
                    <label className="flex min-w-[200px] flex-1 flex-col gap-1 text-muted-foreground">
                      {t('commentContent')}
                      <Input
                        value={commentText}
                        onChange={(event) => setCommentText(event.target.value)}
                        data-testid="doc-edit-comment-text"
                        className="h-7 w-full rounded-md border border-line-container bg-background px-2 text-size-badge text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                      />
                    </label>
                  </div>
                  {commentAnchorPreview(commentParagraph - 1, paragraphTexts) ? (
                    <div
                      className="mt-1 truncate text-size-badge text-muted-foreground"
                      data-testid="doc-edit-comment-anchor-preview"
                    >
                      {t('commentAnchorPreview', {
                        text: commentAnchorPreview(commentParagraph - 1, paragraphTexts),
                      })}
                    </div>
                  ) : null}
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-size-badge text-muted-foreground">
                    <span data-testid="doc-edit-comment-mention-hint">
                      {t('commentMentionHint')}
                    </span>
                    {commentMentionNames.map((peerName, index) => (
                      <Button
                        size="xs"
                        variant="outline"
                        key={peerName}
                        type="button"
                        data-testid={`doc-edit-comment-mention-${index}`}
                        aria-label={t('commentMentionAria', { name: peerName })}
                        onClick={() =>
                          setCommentText((prev) => {
                            const prefix = prev && !/\s$/.test(prev) ? `${prev} ` : prev
                            return `${prefix}@${peerName} `
                          })
                        }
                      >
                        @{peerName}
                      </Button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mb-1 text-muted-foreground">
                    {t('footnotesSection')}（{extras.footnotes.length}）
                  </div>
                  {extras.footnotes.filter((footnote) => !deletedFootnoteIds.includes(footnote.id))
                    .length === 0 ? (
                    <div className="text-muted-foreground">{t('noFootnotes')}</div>
                  ) : (
                    <ul className="space-y-1">
                      {extras.footnotes
                        .filter((footnote) => !deletedFootnoteIds.includes(footnote.id))
                        .map((footnote) => (
                          <li
                            key={footnote.id}
                            className="flex items-center gap-2 rounded border border-line-container px-2 py-1"
                          >
                            <Input
                              value={footnoteEdits[footnote.id] ?? footnote.text}
                              onChange={(event) =>
                                setFootnoteEdits((prev) => ({
                                  ...prev,
                                  [footnote.id]: event.target.value,
                                }))
                              }
                              data-testid={`doc-edit-footnote-edit-${footnote.id}`}
                              className="h-6 min-w-0 flex-1 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                            />
                            <Button
                              size="xs"
                              type="button"
                              variant="outline"
                              onClick={() =>
                                setDeletedFootnoteIds((prev) =>
                                  prev.includes(footnote.id) ? prev : [...prev, footnote.id],
                                )
                              }
                              data-testid={`doc-edit-footnote-delete-${footnote.id}`}
                              className="shrink-0 text-muted-foreground hover:text-destructive"
                            >
                              {t('deleteComment')}
                            </Button>
                          </li>
                        ))}
                    </ul>
                  )}
                  <div className="mt-2 flex flex-wrap items-end gap-2">
                    <label className="flex flex-col gap-1 text-muted-foreground">
                      {t('paragraphNumber')}
                      <Input
                        type="number"
                        min={1}
                        max={Math.max(
                          1,
                          originalText.split('\n').filter((line) => line.trim()).length,
                        )}
                        value={footnoteParagraph}
                        onChange={(event) => setFootnoteParagraph(Number(event.target.value) || 1)}
                        data-testid="doc-edit-footnote-paragraph"
                        className="h-7 w-20 rounded-md border border-line-container bg-background px-2 text-size-badge text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                      />
                    </label>
                    <label className="flex min-w-[200px] flex-1 flex-col gap-1 text-muted-foreground">
                      {t('footnoteContent')}
                      <Input
                        value={footnoteText}
                        onChange={(event) => setFootnoteText(event.target.value)}
                        data-testid="doc-edit-footnote-text"
                        className="h-7 w-full rounded-md border border-line-container bg-background px-2 text-size-badge text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                      />
                    </label>
                  </div>
                </div>
                <Checkbox
                  checked={tocEnabled}
                  onChange={(checked) => {
                    setTocEnabled(checked)
                    if (!checked) setTocUpdateRequested(false)
                  }}
                  data-testid="doc-edit-toc-toggle"
                  label={t('tocToggle')}
                />
                {tocEnabled && extras.hasToc ? (
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => setTocUpdateRequested(true)}
                      disabled={tocUpdateRequested}
                      data-testid="doc-edit-toc-update"
                      className="text-size-badge"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      {tocUpdateRequested ? t('tocUpdateQueued') : t('tocUpdate')}
                    </Button>
                    <span className="text-size-badge text-muted-foreground">
                      {t('tocUpdateHint')}
                    </span>
                  </div>
                ) : null}
              </div>
            </details>

            <details
              className="group mb-4 rounded-lg bg-muted-soft p-3"
              data-testid="doc-edit-controls"
            >
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 text-label [&::-webkit-details-marker]:hidden">
                <ChevronRight
                  className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
                  aria-hidden
                />
                <span className="font-medium text-foreground">{t('contentControlsSection')}</span>
                <span className="text-size-badge text-muted-foreground">
                  {t('controlCount', { count: contentControls.length + pendingControls.length })}
                </span>
              </summary>
              <div className="mt-3">
                {contentControls.length === 0 ? (
                  <p className="text-size-badge text-muted-foreground">{t('noContentControls')}</p>
                ) : (
                  <ul className="space-y-2 text-size-badge">
                    {contentControls.map((control) => {
                      const label = control.title || controlKindLabel(control.kind)
                      return (
                        <li
                          key={control.index}
                          data-testid={`doc-edit-control-${control.index}`}
                          className="flex flex-wrap items-center gap-2 rounded border border-line-container px-2 py-1.5"
                        >
                          <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-muted-foreground">
                            {controlKindLabel(control.kind)}
                          </span>
                          <span className="min-w-0 flex-1 truncate font-medium text-foreground">
                            {label}
                          </span>
                          {control.kind === 'checkbox' ? (
                            <Checkbox
                              checked={controlCheckedOf(control)}
                              onChange={(checked) => setControlChecked(control, checked)}
                              data-testid={`doc-edit-control-check-${control.index}`}
                              aria-label={label}
                            />
                          ) : control.kind === 'dropdown' ? (
                            <NativeSelect
                              value={controlValueOf(control)}
                              onChange={(event) => setControlValue(control, event.target.value)}
                              data-testid={`doc-edit-control-select-${control.index}`}
                              className="h-7 min-w-28 rounded-md border border-line-container bg-background px-2 text-size-badge text-foreground"
                            >
                              {(control.options ?? []).map((option) => (
                                <option key={option} value={option}>
                                  {option}
                                </option>
                              ))}
                            </NativeSelect>
                          ) : (
                            <Input
                              type={control.kind === 'date' ? 'date' : 'text'}
                              value={controlValueOf(control)}
                              onChange={(event) => setControlValue(control, event.target.value)}
                              data-testid={`doc-edit-control-input-${control.index}`}
                              className="h-7 min-w-36 rounded-md border border-line-container bg-background px-2 text-size-badge text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                            />
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
                <div className="mt-3 flex flex-wrap items-end gap-2 pt-2 text-size-badge">
                  <label className="flex flex-col gap-1 text-muted-foreground">
                    {t('controlType')}
                    <NativeSelect
                      value={newControlKind}
                      onChange={(event) => {
                        setNewControlKind(event.target.value as DocxContentControlKind)
                        setNewControlValue('')
                      }}
                      data-testid="doc-edit-control-kind"
                      className="h-7 rounded-md border border-line-container bg-background px-2 text-size-badge text-foreground"
                    >
                      <option value="checkbox">{t('controlCheckbox')}</option>
                      <option value="dropdown">{t('controlDropdown')}</option>
                      <option value="text">{t('controlText')}</option>
                      <option value="date">{t('controlDate')}</option>
                    </NativeSelect>
                  </label>
                  <label className="flex min-w-32 flex-1 flex-col gap-1 text-muted-foreground">
                    {t('controlTitle')}
                    <Input
                      value={newControlTitle}
                      onChange={(event) => setNewControlTitle(event.target.value)}
                      data-testid="doc-edit-control-title"
                      className="h-7 w-full rounded-md border border-line-container bg-background px-2 text-size-badge text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                    />
                  </label>
                  {newControlKind === 'checkbox' ? (
                    <Checkbox
                      checked={newControlValue === '1'}
                      onChange={(checked) => setNewControlValue(checked ? '1' : '0')}
                      data-testid="doc-edit-control-checked-new"
                      label={t('controlDefaultChecked')}
                      className="h-7"
                    />
                  ) : null}
                  {newControlKind === 'dropdown' ? (
                    <label className="flex min-w-32 flex-1 flex-col gap-1 text-muted-foreground">
                      {t('controlOptions')}
                      <Input
                        value={newControlOptions}
                        onChange={(event) => setNewControlOptions(event.target.value)}
                        placeholder={t('controlOptionsPlaceholder')}
                        data-testid="doc-edit-control-options"
                        className="h-7 w-full rounded-md border border-line-container bg-background px-2 text-size-badge text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                      />
                    </label>
                  ) : null}
                  {newControlKind !== 'checkbox' ? (
                    <label className="flex min-w-28 flex-col gap-1 text-muted-foreground">
                      {t('controlValue')}
                      <Input
                        type={newControlKind === 'date' ? 'date' : 'text'}
                        value={newControlValue}
                        onChange={(event) => setNewControlValue(event.target.value)}
                        data-testid="doc-edit-control-value"
                        className="h-7 w-full rounded-md border border-line-container bg-background px-2 text-size-badge text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                      />
                    </label>
                  ) : null}
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={addPendingControl}
                    disabled={newControlKind === 'dropdown' && !newControlOptions.trim()}
                    data-testid="doc-edit-control-add"
                  >
                    {t('insertControl')}
                  </Button>
                </div>
                {pendingControls.length > 0 ? (
                  <ul className="mt-2 space-y-1 text-size-badge">
                    {pendingControls.map((control, index) => (
                      <li
                        key={`${control.kind}-${index}`}
                        data-testid={`doc-edit-control-pending-${index}`}
                        className="flex items-center justify-between gap-2 rounded border border-dashed border-line-container px-2 py-1"
                      >
                        <span className="min-w-0 flex-1 truncate">
                          {controlKindLabel(control.kind)} · {control.title || t('untitled')}
                          {control.kind === 'checkbox'
                            ? control.checked
                              ? ` · ${t('controlChecked')}`
                              : ''
                            : control.value
                              ? ` · ${control.value}`
                              : ''}
                        </span>
                        <Button
                          size="xs"
                          type="button"
                          variant="outline"
                          onClick={() =>
                            setPendingControls((prev) => prev.filter((_, i) => i !== index))
                          }
                          data-testid={`doc-edit-control-remove-${index}`}
                          className="shrink-0 text-muted-foreground hover:text-destructive"
                        >
                          {t('removeControl')}
                        </Button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </details>

            <details
              className="group mb-4 rounded-lg bg-muted-soft p-3"
              data-testid="doc-edit-images"
            >
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 text-label [&::-webkit-details-marker]:hidden">
                <ChevronRight
                  className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
                  aria-hidden
                />
                <span className="font-medium text-foreground">{t('imagesSection')}</span>
                <span className="text-size-badge text-muted-foreground">
                  {t('itemCount', { count: images.length })}
                </span>
                {imageChanges > 0 ? (
                  <span
                    className="shrink-0 rounded-md bg-muted-soft px-1.5 py-0.5 text-size-badge text-foreground"
                    data-testid="doc-edit-image-changes"
                  >
                    {t('modifiedImages', { count: imageChanges })}
                  </span>
                ) : null}
              </summary>
              <div className="mb-2 mt-3 flex justify-end">
                <Button
                  variant="outline"
                  size="xs"
                  onClick={chooseAddImage}
                  data-testid="doc-edit-add-image"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  {t('insertImage')}
                </Button>
              </div>
              <Input
                ref={imageInputRef}
                type="file"
                accept="image/png,image/jpeg,image/gif"
                onChange={(event) => void handleImageInputChange(event)}
                data-testid="doc-edit-image-input"
                className="hidden"
              />
              {images.length === 0 ? (
                <p className="text-size-badge text-muted-foreground">{t('noImages')}</p>
              ) : (
                <div className="max-h-72 space-y-2 overflow-y-auto">
                  {images.map((image) => {
                    const key = imageTestKey(image)
                    const currentSrc = imageSrcOf(image)
                    const size = imageDraftOf(image)
                    const srcModified = !image.added && currentSrc !== image.patchSrc
                    const sizeModified =
                      !image.added &&
                      (size.widthCm !== image.widthCm ||
                        size.heightCm !== image.heightCm ||
                        size.rotation !== image.rotation ||
                        !sameCrop(size.crop, image.crop) ||
                        size.wrap !== image.wrap)
                    const modified = srcModified || sizeModified
                    return (
                      <div
                        key={image.id}
                        data-testid={`doc-edit-image-${key}`}
                        className="rounded-lg bg-muted-soft p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2 text-label">
                            <img
                              src={currentSrc}
                              alt={image.name}
                              data-testid={`doc-edit-image-preview-${key}`}
                              className="h-12 w-20 shrink-0 rounded bg-muted object-contain"
                            />
                            <span className="truncate font-medium text-foreground">
                              {image.name}
                            </span>
                            {image.added ? (
                              <span className="shrink-0 rounded-md bg-muted-soft px-1.5 py-0.5 text-size-badge text-foreground">
                                {t('added')}
                              </span>
                            ) : modified ? (
                              <span className="shrink-0 rounded-md bg-muted-soft px-1.5 py-0.5 text-size-badge text-foreground">
                                {t('modified')}
                              </span>
                            ) : null}
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            {modified && !image.added ? (
                              <Button
                                variant="ghost"
                                size="xs"
                                onClick={() => resetImage(image)}
                                aria-label={t('resetImageAria', { name: image.name })}
                                data-testid={`doc-edit-image-reset-${key}`}
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                {t('restoreOriginal')}
                              </Button>
                            ) : null}
                            <Button
                              variant="ghost"
                              size="xs"
                              onClick={() => chooseReplaceImage(image)}
                              aria-label={t('replaceImageAria', { name: image.name })}
                              data-testid={`doc-edit-image-replace-${key}`}
                            >
                              {t('replaceImage')}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              onClick={() => deleteImage(image)}
                              aria-label={t('deleteImageAria', { name: image.name })}
                              data-testid={`doc-edit-image-delete-${key}`}
                              className="text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-size-badge text-muted-foreground">
                          <span className="shrink-0 font-medium text-foreground">
                            {t('imageSize')}
                          </span>
                          {(
                            [
                              { field: 'widthCm', label: t('width'), aria: t('widthAria') },
                              { field: 'heightCm', label: t('height'), aria: t('heightAria') },
                            ] as const
                          ).map((item) => (
                            <label
                              key={item.field}
                              data-tooltip={t('sizeTitle', { label: item.aria })}
                              className="inline-flex h-7 cursor-text items-center gap-1 rounded-md border border-line-container bg-background px-1.5 hover:bg-muted"
                            >
                              <span>{item.label}</span>
                              <Input
                                type="number"
                                min={0.2}
                                max={100}
                                step={0.1}
                                value={Math.round(size[item.field] * 10) / 10}
                                onChange={(event) => {
                                  const next = Number(event.target.value)
                                  if (Number.isFinite(next)) {
                                    setImageSize(image, item.field, next)
                                  }
                                }}
                                aria-label={t('imageFieldAria', {
                                  name: image.name,
                                  label: item.aria,
                                })}
                                data-testid={`doc-edit-image-${item.field === 'widthCm' ? 'width' : 'height'}-${key}`}
                                className="h-5 w-12 bg-transparent text-right tabular-nums text-label text-foreground outline-none"
                              />
                              <span>{t('cm')}</span>
                            </label>
                          ))}
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-size-badge text-muted-foreground">
                          <label
                            data-tooltip={t('imageFieldAria', {
                              name: image.name,
                              label: t('rotation'),
                            })}
                            className="inline-flex h-7 cursor-text items-center gap-1 rounded-md border border-line-container bg-background px-1.5 hover:bg-muted"
                          >
                            <span>{t('rotation')}</span>
                            <Input
                              type="number"
                              min={-360}
                              max={360}
                              step={1}
                              value={Math.round(size.rotation * 10) / 10}
                              onChange={(event) => {
                                const next = Number(event.target.value)
                                if (Number.isFinite(next)) setImageRotation(image, next)
                              }}
                              aria-label={t('imageFieldAria', {
                                name: image.name,
                                label: t('rotation'),
                              })}
                              data-testid={`doc-edit-image-rotation-${key}`}
                              className="h-5 w-12 bg-transparent text-right tabular-nums text-label text-foreground outline-none"
                            />
                            <span>°</span>
                          </label>
                          <span className="shrink-0 font-medium text-foreground">{t('crop')}</span>
                          {(
                            [
                              { side: 'left', label: t('cropLeft') },
                              { side: 'top', label: t('cropTop') },
                              { side: 'right', label: t('cropRight') },
                              { side: 'bottom', label: t('cropBottom') },
                            ] as const
                          ).map((item) => (
                            <label
                              key={item.side}
                              data-tooltip={t('imageFieldAria', {
                                name: image.name,
                                label: item.label,
                              })}
                              className="inline-flex h-7 cursor-text items-center gap-1 rounded-md border border-line-container bg-background px-1.5 hover:bg-muted"
                            >
                              <span>{item.label}</span>
                              <Input
                                type="number"
                                min={0}
                                max={98}
                                step={1}
                                value={Math.round(size.crop[item.side] * 100)}
                                onChange={(event) => {
                                  const next = Number(event.target.value)
                                  if (Number.isFinite(next))
                                    setImageCropSide(image, item.side, next)
                                }}
                                aria-label={t('imageFieldAria', {
                                  name: image.name,
                                  label: item.label,
                                })}
                                data-testid={`doc-edit-image-crop-${item.side}-${key}`}
                                className="h-5 w-10 bg-transparent text-right tabular-nums text-label text-foreground outline-none"
                              />
                              <span>%</span>
                            </label>
                          ))}
                          <label
                            data-tooltip={t('imageFieldAria', {
                              name: image.name,
                              label: t('wrap'),
                            })}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-line-container bg-background px-1.5 text-size-badge text-muted-foreground hover:bg-muted"
                          >
                            <span className="font-medium text-foreground">{t('wrap')}</span>
                            <NativeSelect
                              value={size.wrap}
                              onChange={(event) =>
                                setImageWrap(image, event.target.value as DocxImageWrap)
                              }
                              aria-label={t('imageFieldAria', {
                                name: image.name,
                                label: t('wrap'),
                              })}
                              data-testid={`doc-edit-image-wrap-${key}`}
                              className="h-5 bg-transparent text-label text-foreground outline-none"
                            >
                              {(
                                [
                                  ['inline', 'wrapInline'],
                                  ['square', 'wrapSquare'],
                                  ['tight', 'wrapTight'],
                                  ['topBottom', 'wrapTopBottom'],
                                  ['behind', 'wrapBehind'],
                                  ['inFront', 'wrapInFront'],
                                ] as const
                              ).map(([value, labelKey]) => (
                                <option key={value} value={value}>
                                  {t(labelKey)}
                                </option>
                              ))}
                            </NativeSelect>
                          </label>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </details>

            {aiOpen ? (
              <div className="mb-2 rounded-xl bg-muted-soft p-2.5" data-testid="doc-edit-ai-panel">
                <div className="flex flex-wrap items-center gap-1.5">
                  {SELECTION_AI_ACTIONS.map((item) => (
                    <Button
                      key={item.action}
                      variant="outline"
                      size="sm"
                      disabled={aiBusyAction !== null}
                      onClick={() => void runSelectionAi(item.action)}
                      data-testid={`doc-edit-ai-${item.action}`}
                    >
                      {aiBusyAction === item.action ? (
                        <Loading iconOnly size="md" className="h-3.5 w-3.5" />
                      ) : null}
                      {t(item.labelKey)}
                    </Button>
                  ))}
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => setAiOpen(false)}
                    aria-label={t('aiClose')}
                    data-testid="doc-edit-ai-close"
                    className="ml-auto"
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Input
                    type="text"
                    value={aiInstruction}
                    onChange={(event) => setAiInstruction(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && aiBusyAction === null) {
                        event.preventDefault()
                        void runSelectionAi('custom')
                      }
                    }}
                    placeholder={t('aiInstructionPlaceholder')}
                    aria-label={t('aiInstructionPlaceholder')}
                    data-testid="doc-edit-ai-instruction"
                    className="h-8 min-w-48 flex-1 rounded-md border border-line-container bg-background px-2 text-label text-foreground placeholder:text-muted-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                  />
                  <Button
                    size="sm"
                    disabled={aiBusyAction !== null || !aiInstruction.trim()}
                    onClick={() => void runSelectionAi('custom')}
                    data-testid="doc-edit-ai-custom"
                  >
                    {aiBusyAction === 'custom' ? (
                      <Loading iconOnly size="md" className="h-3.5 w-3.5" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    {t('aiRun')}
                  </Button>
                </div>
                <p className="mt-1.5 text-size-badge text-muted-foreground">{t('aiHint')}</p>
                {aiResult ? (
                  <div
                    className="mt-2 rounded-md bg-muted-soft p-2.5"
                    data-testid="doc-edit-ai-result"
                  >
                    <div className="text-size-badge font-medium text-muted-foreground">
                      {t('aiPreviewTitle')}
                    </div>
                    <div className="mt-1 whitespace-pre-wrap text-label leading-6 text-foreground">
                      {aiResult}
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <Button
                        size="sm"
                        onClick={applySelectionAiResult}
                        data-testid="doc-edit-ai-apply"
                      >
                        {t('aiApply')}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setAiResult('')
                          aiRangeRef.current = null
                        }}
                        data-testid="doc-edit-ai-discard"
                      >
                        {t('aiDiscard')}
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
            {findOpen ? (
              <div
                className="mb-2 flex flex-wrap items-center gap-2 rounded-lg bg-muted-soft p-2.5"
                data-testid="doc-edit-find-panel"
              >
                <Input
                  ref={findInputRef}
                  type="text"
                  value={findText}
                  onChange={(event) => setFindText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      event.preventDefault()
                      setFindOpen(false)
                    }
                  }}
                  placeholder={t('findPlaceholder')}
                  aria-label={t('findPlaceholder')}
                  data-testid="doc-edit-find-input"
                  className="h-8 w-40 rounded-md border border-line-container bg-background px-2 text-label text-foreground placeholder:text-muted-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                />
                <Input
                  type="text"
                  value={replaceText}
                  onChange={(event) => setReplaceText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      event.preventDefault()
                      setFindOpen(false)
                    }
                  }}
                  placeholder={t('replacePlaceholder')}
                  aria-label={t('replacePlaceholder')}
                  data-testid="doc-edit-replace-input"
                  className="h-8 w-40 rounded-md border border-line-container bg-background px-2 text-label text-foreground placeholder:text-muted-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                />
                <Checkbox
                  checked={matchCase}
                  onChange={setMatchCase}
                  data-testid="doc-edit-match-case"
                  label={t('matchCase')}
                />
                {findText.trim() ? (
                  <React.Fragment>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => goToMatch(-1)}
                      disabled={matchCount === 0}
                      aria-label={t('findPrev')}
                      data-testid="doc-edit-find-prev"
                    >
                      <ChevronUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => goToMatch(1)}
                      disabled={matchCount === 0}
                      aria-label={t('findNext')}
                      data-testid="doc-edit-find-next"
                    >
                      <ChevronDown className="h-3.5 w-3.5" />
                    </Button>
                    <span
                      data-testid="doc-edit-find-index"
                      className="text-size-badge whitespace-nowrap text-muted-foreground"
                    >
                      {matchCount > 0
                        ? t('findMatchIndex', { current: visibleMatchIndex + 1, total: matchCount })
                        : t('findMatchCount', { count: 0 })}
                    </span>
                    <span
                      data-testid="doc-edit-find-count"
                      className="text-size-badge whitespace-nowrap text-muted-foreground"
                    >
                      {t('findMatchCount', { count: matchCount })}
                    </span>
                  </React.Fragment>
                ) : null}
                <Button size="sm" onClick={replaceAllInDocument} data-testid="doc-edit-replace-all">
                  {t('replaceAll')}
                </Button>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => setFindOpen(false)}
                  aria-label={t('closeFind')}
                  data-testid="doc-edit-find-close"
                  className="ml-auto"
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            ) : null}
            <RichTextEditor
              ref={editorRef}
              value={html}
              onChange={setHtml}
              placeholder={t('bodyPlaceholder')}
              ariaLabel={t('bodyAria')}
              variant="document"
              docxMode
            />
          </div>
        )}
      </div>
      <DocxReviewDialog
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        file={file}
        name={name}
        onSaveProcessed={
          onSaved
            ? (blob, fileName) => {
                onSaved(blob, fileName)
              }
            : undefined
        }
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
