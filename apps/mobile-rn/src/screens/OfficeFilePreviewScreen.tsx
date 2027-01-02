// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Diamond,
  Dot,
  Square,
  X,
} from 'lucide-react-native'
import { OfficeReadOnlyPreview } from '../components/office-preview/OfficeReadOnlyPreview'
import {
  OFFICE_PREVIEW_EDIT_IMAGE_SIZE,
  OFFICE_PREVIEW_EMPTY_CROP,
  OFFICE_PREVIEW_FULL_INSET,
  OFFICE_PREVIEW_LAYOUT_PREVIEW_HEIGHT,
  OFFICE_PREVIEW_PENDING_IMAGE_SIZE,
  OFFICE_PREVIEW_THEME_SHADOW,
} from '../components/office-preview/office-preview-geometry'
import { PanResponder, ScrollView, Text, View } from 'react-native'
import * as FileSystem from 'expo-file-system/legacy'
import * as ImagePicker from '@/platform/image-picker'
import { useRoute, type RouteProp } from '@react-navigation/native'
import { getBaseUrl, getToken, reviseOfficeDocument } from '@ihui/api-client'
import { useRnOfficeCollabDocument } from '../hooks/use-office-collab-document'
import { AppImage, Button, Input, Loading } from '@ihui/ui-native'
import { ICON_SIZES, rnRadiusFor, rnSpacing, rnSpacingFor } from '@ihui/design-tokens'
import { useShare } from '../share/share-service'
import { EmptyState, getTokens, SearchInput } from '@ihui/rn-app'
import { useTheme } from '../context/ThemeContext'
import {
  addMindNoteChild,
  addMindNoteSibling,
  flattenMindNoteOutline,
  indentMindNoteNode,
  mindNoteToMarkdown,
  outdentMindNoteNode,
  parseMindNote,
  removeMindNoteNode,
  renameMindNoteDoc,
  serializeMindNote,
  toggleMindNoteCollapsed,
  updateMindNoteText,
  type MindNoteDoc,
} from '@ihui/shared/utils/mindnote-model'
import {
  canRedo as historyCanRedo,
  canUndo as historyCanUndo,
  emptyHistoryStack,
  pushHistory,
  redoHistory,
  undoHistory,
  type HistoryStack,
} from '@ihui/shared/utils/history-stack'
import {
  addBoardConnector,
  addBoardElement,
  boardConnectorEndpoints,
  boardToSvg,
  bringBoardElementToFront,
  createBoardElement,
  duplicateBoardElement,
  parseBoard,
  removeBoardConnector,
  removeBoardElement,
  renameBoardDoc,
  sendBoardElementToBack,
  serializeBoard,
  updateBoardConnectorLabel,
  updateBoardElement,
  BOARD_NOTE_COLORS,
  type BoardDoc,
} from '@ihui/shared/utils/board-model'
import {
  addBitableField,
  addBitableRecord,
  addBitableTable,
  addBitableView,
  bitableTableToCsv,
  buildBitableCalendar,
  buildBitableDashboard,
  buildBitableGantt,
  duplicateBitableRecords,
  duplicateBitableView,
  groupBitableRecords,
  isBitableComputedField,
  isBitableSystemField,
  parseBitable,
  queryBitableRecords,
  removeBitableField,
  renameBitableDoc,
  renameBitableTable,
  removeBitableRecord,
  removeBitableRecords,
  removeBitableTable,
  removeBitableView,
  serializeBitable,
  updateBitableCell,
  updateBitableField,
  updateBitableView,
  type BitableDoc,
  type BitableFieldType,
} from '@ihui/shared/utils/bitable-model'
import {
  classifyCellInput,
  createXlsxPivotTable,
  extractXlsxChartSeed,
  extractXlsxEditorSeed,
  patchXlsxCells,
  patchXlsxChartObjects,
  patchXlsxCellStyles,
  patchXlsxMerges,
  patchXlsxSheetFeatures,
  patchXlsxSheetSizes,
  patchXlsxSheetStructure,
  recalculateXlsxFormulas,
  xlsxCellRef,
  type XlsxCellEdit,
  type XlsxCellStyleEdit,
  type XlsxChartInfo,
  type XlsxChartObjectOp,
  type XlsxConditionalKind,
  type XlsxConditionalRule,
  type XlsxDataValidationRule,
  type XlsxEditorSeed,
  type XlsxEditorSeedCellStyle,
  type XlsxMergeEdit,
  type XlsxSheetFeatureEdit,
  type XlsxSheetSizeEdit,
  type XlsxSparklineRule,
  type XlsxSparklineType,
  type XlsxStylePatch,
} from '@ihui/shared/utils/xlsx-revision'
import {
  extractDocxEditorSeed,
  extractDocxRichTextSeed,
  patchDocxParagraphAlignments,
  patchDocxParagraphMarks,
  patchDocxParagraphTextStyles,
  patchDocxParagraphTexts,
  patchDocxRichTextRuns,
  patchDocxTables,
  type DocxEditableTable,
  type DocxParagraphAlign,
  type DocxParagraphAlignEdit,
  type DocxParagraphMarkEdit,
  type DocxParagraphMarks,
  type DocxParagraphTextStyle,
  type DocxParagraphTextStyleEdit,
  type DocxRichTextRunEdit,
  type DocxRichTextRunInfo,
  type DocxRichTextSeed,
  type DocxTableCellStyle,
  type DocxTableAlign,
  type DocxTableBorders,
  type DocxTableEdit,
  type DocxTableMerge,
} from '@ihui/shared/utils/docx-revision'
import { arrayBufferToBase64 } from '@ihui/shared/utils/base64'
import { buildPartialContent, computeHunkDiff, type HunkDiff } from '@ihui/shared/utils/hunk-diff'
import { type PptxChartData, type PptxChartEdit } from '@ihui/shared/utils/pptx-chart'
import {
  extractPptxEditorSeed,
  patchPptxEdits,
  type PptxDeckSlide,
  type PptxEditorSeed,
  type PptxNewImage,
  type PptxSlideImageBoxEdit,
  type PptxSlideRichTextEdit,
  type PptxSlideShapeEdit,
  type PptxSlideTableCellStyleEdit,
  type PptxSlideTableMergesEdit,
  type PptxSlideTableStructureEdit,
  type PptxSlideTextStyleEdit,
  type PptxTableCellStyle as PptxRevisionTableCellStyle,
} from '@ihui/shared/utils/pptx-revision'
import {
  type PptxTableCellEdit,
  type PptxTextBlockEdit,
  type PptxChartInfo,
  type PptxChartObjectOp,
  type PptxAnimationEditItem,
  type PptxAnimationEffect,
  type PptxAnimationInfo,
  type PptxLayoutInfo,
  type PptxLayoutSeed,
  type PptxRichTextRunEdit,
  type PptxRichTextRunInfo,
  type PptxImageInfo,
  type PptxImageCrop,
  type PptxImageLifecycleOp,
  type PptxShapeColorInfo,
  type PptxShapeGeometry,
  type PptxShapeGroupInfo,
  type PptxShapeGroupOp,
  type PptxSlideSize,
  type PptxSlideTransition,
  type PptxSlideTransitionEffect,
  type PptxSlideTransitionSpeed,
  type PptxTableMergeInfo,
  type PptxTableMergeOp,
  type PptxTableCellAlign,
  type PptxTableCellStyleInfo,
  type PptxTableStructureOp,
  type PptxTextSeed,
  type PptxTextStyleInfo,
} from '@ihui/shared/utils/pptx-text-model'

const RN_BITABLE_FIELD_TYPE_OPTIONS: ReadonlyArray<{
  readonly type: BitableFieldType
  readonly label: string
}> = [
  { type: 'text', label: '文本' },
  { type: 'number', label: '数字' },
  { type: 'single_select', label: '单选' },
  { type: 'multi_select', label: '多选' },
  { type: 'person', label: '人员' },
  { type: 'date', label: '日期' },
  { type: 'checkbox', label: '复选框' },
  { type: 'attachment', label: '附件' },
]

function formatBitableCell(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => formatBitableCell(item))
      .filter(Boolean)
      .join('、')
  }
  return ''
}

const DEFAULT_XLSX_COL_WIDTH = 64
const DEFAULT_XLSX_ROW_HEIGHT = 20

function docxAlignLabel(align: DocxParagraphAlign): string {
  if (align === 'center') return '居中'
  if (align === 'right') return '右对齐'
  if (align === 'justify') return '两端对齐'
  return '左对齐'
}

function docxColorLabel(color: string | undefined): string {
  if (color === 'FF0000') return '红字'
  if (color === '2563EB') return '蓝字'
  if (color === '16A34A') return '绿字'
  if (color === 'F97316') return '橙字'
  if (color === '7C3AED') return '紫字'
  return '默认字色'
}

function pptxColorLabel(color: string | null | undefined): string {
  if (color === 'FF0000') return '红字'
  if (color === '2563EB') return '蓝字'
  if (color === '16A34A') return '绿字'
  return '默认字色'
}

function pptxShapeColorLabel(color: string | null | undefined): string {
  if (color === 'FF0000') return '红'
  if (color === '2563EB') return '蓝'
  if (color === '16A34A') return '绿'
  if (color === 'F97316') return '橙'
  return '默认'
}

function pptxChartTypeLabel(type: PptxChartData['chartType']): string {
  if (type === 'bar') return '柱形图'
  if (type === 'line') return '折线图'
  if (type === 'pie') return '饼图'
  if (type === 'doughnut') return '环形图'
  if (type === 'area') return '面积图'
  if (type === 'scatter') return '散点图'
  if (type === 'radar') return '雷达图'
  if (type === 'bubble') return '气泡图'
  return '图表'
}

function pptxTableCellAlignLabel(align: PptxTableCellAlign | null | undefined): string {
  if (align === 'center') return '居中'
  if (align === 'right') return '右对齐'
  return '左对齐'
}

const PPTX_EMPTY_CROP: PptxImageCrop = OFFICE_PREVIEW_EMPTY_CROP

function pptxCropSideLabel(side: keyof PptxImageCrop): string {
  if (side === 'left') return '左边'
  if (side === 'top') return '上边'
  if (side === 'right') return '右边'
  return '下边'
}

function docxRunEffective(
  run: DocxRichTextRunInfo,
  edit: DocxRichTextRunEdit | undefined,
): {
  bold: boolean
  italic: boolean
  underline: boolean
  fontSize?: number
  color?: string
} {
  const pickBool = (key: 'bold' | 'italic' | 'underline'): boolean =>
    edit && edit[key] !== undefined ? edit[key] === true : run[key] === true
  return {
    bold: pickBool('bold'),
    italic: pickBool('italic'),
    underline: pickBool('underline'),
    ...(edit && edit.fontSize !== undefined
      ? edit.fontSize !== null
        ? { fontSize: edit.fontSize }
        : {}
      : run.fontSize !== undefined
        ? { fontSize: run.fontSize }
        : {}),
    ...(edit && edit.color !== undefined
      ? edit.color !== null && edit.color
        ? { color: edit.color }
        : {}
      : run.color
        ? { color: run.color }
        : {}),
  }
}

function docxRunMapOf(seed: DocxRichTextSeed): Map<number, DocxRichTextRunInfo[]> {
  const map = new Map<number, DocxRichTextRunInfo[]>()
  for (const paragraph of seed.paragraphs) map.set(paragraph.paragraphIndex, [...paragraph.runs])
  return map
}

function docxRunSnippet(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (!clean) return '（空白）'
  return clean.length > 4 ? `${clean.slice(0, 4)}…` : clean
}

function pptxRichRunEffective(
  run: PptxRichTextRunInfo,
  edit: PptxRichTextRunEdit | undefined,
): {
  bold: boolean
  italic: boolean
  underline: boolean
  fontSizePt?: number
  color?: string
} {
  const pickBool = (key: 'bold' | 'italic' | 'underline'): boolean =>
    edit && edit[key] !== undefined ? edit[key] === true : run[key] === true
  return {
    bold: pickBool('bold'),
    italic: pickBool('italic'),
    underline: pickBool('underline'),
    ...(edit && edit.fontSizePt !== undefined
      ? edit.fontSizePt !== null
        ? { fontSizePt: edit.fontSizePt }
        : {}
      : run.fontSizePt !== undefined
        ? { fontSizePt: run.fontSizePt }
        : {}),
    ...(edit && edit.color !== undefined
      ? edit.color !== null && edit.color
        ? { color: edit.color }
        : {}
      : run.color
        ? { color: run.color }
        : {}),
  }
}

function pptxTransitionLabel(effect: PptxSlideTransitionEffect | null): string {
  if (effect === 'fade') return '淡出'
  if (effect === 'push') return '推进'
  if (effect === 'wipe') return '擦除'
  if (effect === 'cut') return '直切'
  return '无'
}

function pptxTransitionSpeedLabel(speed: PptxSlideTransitionSpeed | undefined): string {
  if (speed === 'slow') return '慢'
  if (speed === 'fast') return '快'
  return '中'
}

function pptxAnimationEffectLabel(effect: PptxAnimationEffect): string {
  if (effect === 'appear') return '出现'
  if (effect === 'fade') return '淡出'
  if (effect === 'flyIn') return '飞入'
  if (effect === 'zoom') return '缩放'
  if (effect === 'spin') return '旋转'
  if (effect === 'floatIn') return '浮入'
  if (effect === 'dissolve') return '溶解'
  if (effect === 'wheel') return '轮辐'
  if (effect === 'bounce') return '弹跳'
  if (effect === 'path') return '路径'
  return '擦除'
}

function computePptxTableMerges(
  initial: readonly PptxTableMergeInfo[],
  rowCount: number,
  colCount: number,
  ops: readonly PptxTableMergeOp[],
): PptxTableMergeInfo[] | null {
  let merges = initial.map((merge) => ({ ...merge }))
  for (const op of ops) {
    if (op.kind === 'merge') {
      if (
        !Number.isInteger(op.row) ||
        !Number.isInteger(op.col) ||
        !Number.isInteger(op.rowSpan) ||
        !Number.isInteger(op.colSpan) ||
        op.row < 0 ||
        op.col < 0 ||
        op.rowSpan < 1 ||
        op.colSpan < 1 ||
        (op.rowSpan === 1 && op.colSpan === 1) ||
        op.row + op.rowSpan > rowCount ||
        op.col + op.colSpan > colCount
      ) {
        return null
      }
      const startRow = op.row
      const endRow = op.row + op.rowSpan
      const startCol = op.col
      const endCol = op.col + op.colSpan
      merges = merges.filter(
        (merge) =>
          merge.row + merge.rowSpan <= startRow ||
          merge.row >= endRow ||
          merge.col + merge.colSpan <= startCol ||
          merge.col >= endCol,
      )
      merges.push({ row: op.row, col: op.col, rowSpan: op.rowSpan, colSpan: op.colSpan })
    } else {
      if (!Number.isInteger(op.row) || !Number.isInteger(op.col)) return null
      const index = merges.findIndex(
        (merge) =>
          op.row >= merge.row &&
          op.row < merge.row + merge.rowSpan &&
          op.col >= merge.col &&
          op.col < merge.col + merge.colSpan,
      )
      if (index < 0) return null
      merges.splice(index, 1)
    }
  }
  return merges
}

function mapPptxTableCellAfterStructureOps(
  row: number,
  col: number,
  ops: readonly PptxTableStructureOp[],
): { row: number; col: number } | null {
  let mappedRow = row
  let mappedCol = col
  for (const op of ops) {
    if (op.kind === 'insertRow') {
      if (mappedRow >= op.index) mappedRow += 1
    } else if (op.kind === 'deleteRow') {
      if (mappedRow === op.index) return null
      if (mappedRow > op.index) mappedRow -= 1
    } else if (op.kind === 'insertCol') {
      if (mappedCol >= op.index) mappedCol += 1
    } else if (op.kind === 'deleteCol') {
      if (mappedCol === op.index) return null
      if (mappedCol > op.index) mappedCol -= 1
    }
  }
  return { row: mappedRow, col: mappedCol }
}

interface PptxSeedViews {
  readonly pptxSeed: PptxTextSeed | null
  readonly pptxStyleSeed: Map<string, PptxTextStyleInfo>
  readonly pptxGeometrySeed: Map<string, PptxShapeGeometry>
  readonly pptxShapeColorSeed: Map<string, PptxShapeColorInfo>
  readonly pptxImageSeed: Map<string, PptxImageInfo>
  readonly pptxChartSeed: Map<string, PptxChartInfo>
  readonly pptxNotesSeed: Map<number, string>
  readonly pptxTableCellStyleSeed: Map<string, PptxTableCellStyleInfo>
  readonly pptxShapeGroupSeed: Map<number, PptxShapeGroupInfo[]>
  readonly pptxTransitionSeed: Map<number, PptxSlideTransition | null>
  readonly pptxTableMergeSeed: Map<string, PptxTableMergeInfo[]>
  readonly pptxSlideHiddenSeed: Map<number, boolean>
  readonly pptxSlideSizeSeed: PptxSlideSize | null
  readonly pptxLayoutSeed: PptxLayoutSeed | null
  readonly pptxAnimationSeed: Map<number, PptxAnimationInfo[]>
  readonly pptxRichSeed: Map<string, PptxRichTextRunInfo[]>
}

function buildPptxSeedViews(seed: PptxEditorSeed | null): PptxSeedViews {
  const pptxStyleSeed = new Map<string, PptxTextStyleInfo>()
  const pptxGeometrySeed = new Map<string, PptxShapeGeometry>()
  const pptxShapeColorSeed = new Map<string, PptxShapeColorInfo>()
  const pptxImageSeed = new Map<string, PptxImageInfo>()
  const pptxChartSeed = new Map<string, PptxChartInfo>()
  const pptxNotesSeed = new Map<number, string>()
  const pptxTableCellStyleSeed = new Map<string, PptxTableCellStyleInfo>()
  const pptxShapeGroupSeed = new Map<number, PptxShapeGroupInfo[]>()
  const pptxTransitionSeed = new Map<number, PptxSlideTransition | null>()
  const pptxTableMergeSeed = new Map<string, PptxTableMergeInfo[]>()
  const pptxSlideHiddenSeed = new Map<number, boolean>()
  const pptxAnimationSeed = new Map<number, PptxAnimationInfo[]>()
  const pptxRichSeed = new Map<string, PptxRichTextRunInfo[]>()
  if (!seed) {
    return {
      pptxSeed: null,
      pptxStyleSeed,
      pptxGeometrySeed,
      pptxShapeColorSeed,
      pptxImageSeed,
      pptxChartSeed,
      pptxNotesSeed,
      pptxTableCellStyleSeed,
      pptxShapeGroupSeed,
      pptxTransitionSeed,
      pptxTableMergeSeed,
      pptxSlideHiddenSeed,
      pptxSlideSizeSeed: null,
      pptxLayoutSeed: null,
      pptxAnimationSeed,
      pptxRichSeed,
    }
  }
  const cx = seed.cx ?? 12192000
  const cy = seed.cy ?? 6858000
  const previewMimeByFormat: Record<string, string> = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    webp: 'image/webp',
    bmp: 'image/bmp',
  }
  const previewCache = new Map<string, string | undefined>()
  let previewBudget = 8 * 1024 * 1024
  const textSlides: PptxTextSeed['slides'][number][] = []
  for (let slideIndex = 0; slideIndex < seed.slides.length; slideIndex += 1) {
    const slide = seed.slides[slideIndex]!
    textSlides.push({
      slideIndex,
      blocks: slide.blocks.map((block) => ({ sourceIndex: block.sourceIndex, text: block.text })),
      tables: slide.tables.map((table) => ({
        sourceIndex: table.sourceIndex,
        cells: table.cells.map((cell) => ({
          row: cell.row,
          col: cell.col,
          text: cell.text,
        })),
      })),
    })
    const geometryEntries: {
      sourceIndex: number
      box: { x: number; y: number; w: number; h: number }
      fill: string | null
      line: string | null
    }[] = []
    for (const block of slide.blocks) {
      const explicit = block.richRuns?.[0]?.explicit
      pptxStyleSeed.set(`${slideIndex}:${block.sourceIndex}`, {
        sourceIndex: block.sourceIndex,
        ...(explicit?.fontSizePt !== undefined ? { fontSizePt: explicit.fontSizePt } : {}),
        ...(explicit?.bold !== undefined ? { bold: explicit.bold } : {}),
        ...(explicit?.color !== undefined ? { color: explicit.color } : {}),
      })
      geometryEntries.push({
        sourceIndex: block.sourceIndex,
        box: block.box,
        fill: block.fill ?? null,
        line: block.line ?? null,
      })
      for (const run of block.richRuns ?? []) {
        const runExplicit = run.explicit
        const key = `${slideIndex}:${block.sourceIndex}`
        const info: PptxRichTextRunInfo = {
          sourceIndex: block.sourceIndex,
          paragraphIndex: run.paragraphIndex,
          runIndex: run.runIndex,
          text: run.text,
          ...(runExplicit.bold !== undefined ? { bold: runExplicit.bold } : {}),
          ...(runExplicit.italic !== undefined ? { italic: runExplicit.italic } : {}),
          ...(runExplicit.underline !== undefined ? { underline: runExplicit.underline } : {}),
          ...(runExplicit.fontSizePt !== undefined ? { fontSizePt: runExplicit.fontSizePt } : {}),
          ...(runExplicit.color !== undefined ? { color: runExplicit.color } : {}),
          ...(runExplicit.fontFace !== undefined ? { fontFace: runExplicit.fontFace } : {}),
        }
        const list = pptxRichSeed.get(key)
        if (list) list.push(info)
        else pptxRichSeed.set(key, [info])
      }
    }
    for (const shape of slide.shapes) {
      geometryEntries.push({
        sourceIndex: shape.sourceIndex,
        box: shape.box,
        fill: shape.fillGradient ? null : shape.fill,
        line: shape.line,
      })
    }
    geometryEntries.sort((a, b) => a.sourceIndex - b.sourceIndex)
    for (const entry of geometryEntries) {
      const key = `${slideIndex}:${entry.sourceIndex}`
      pptxGeometrySeed.set(key, {
        sourceIndex: entry.sourceIndex,
        x: Math.round(entry.box.x * cx),
        y: Math.round(entry.box.y * cy),
        width: Math.round(entry.box.w * cx),
        height: Math.round(entry.box.h * cy),
      })
      const fill =
        entry.fill && /^#[0-9A-Fa-f]{6}$/.test(entry.fill)
          ? entry.fill.slice(1).toUpperCase()
          : undefined
      const line =
        entry.line && /^#[0-9A-Fa-f]{6}$/.test(entry.line)
          ? entry.line.slice(1).toUpperCase()
          : undefined
      if (fill !== undefined || line !== undefined) {
        pptxShapeColorSeed.set(key, {
          sourceIndex: entry.sourceIndex,
          ...(fill ? { fill } : {}),
          ...(line ? { line } : {}),
        })
      }
    }
    for (const image of slide.images) {
      const mediaPath = image.mediaPath ?? ''
      const format = mediaPath.includes('.')
        ? (mediaPath.split('.').pop() ?? '').toLowerCase()
        : 'unknown'
      let previewDataUrl = mediaPath ? previewCache.get(mediaPath) : undefined
      if (mediaPath && !previewCache.has(mediaPath)) {
        const mime = previewMimeByFormat[format]
        if (mime && image.src.startsWith(`data:${mime};base64,`)) {
          const base64 = image.src.slice(image.src.indexOf(',') + 1)
          const byteLength = Math.floor((base64.length * 3) / 4)
          if (byteLength <= 1.5 * 1024 * 1024 && byteLength <= previewBudget) {
            previewBudget -= byteLength
            previewDataUrl = image.src
          }
        }
        previewCache.set(mediaPath, previewDataUrl)
      }
      const rotation = image.rotation !== 0 ? image.rotation : undefined
      const crop = image.crop
      const hasCrop = Boolean(
        crop && (crop.left !== 0 || crop.top !== 0 || crop.right !== 0 || crop.bottom !== 0),
      )
      pptxImageSeed.set(`${slideIndex}:${image.sourceIndex}`, {
        imageIndex: image.sourceIndex,
        name: image.name,
        mediaPath,
        format,
        x: Math.round(image.box.x * cx),
        y: Math.round(image.box.y * cy),
        width: Math.round(image.box.w * cx),
        height: Math.round(image.box.h * cy),
        ...(rotation !== undefined ? { rotation } : {}),
        ...(hasCrop && crop
          ? { crop: { left: crop.left, top: crop.top, right: crop.right, bottom: crop.bottom } }
          : {}),
        ...(previewDataUrl ? { previewDataUrl } : {}),
      })
    }
    slide.charts.forEach((chart, chartIndex) => {
      pptxChartSeed.set(`${slideIndex}:${chartIndex}`, {
        chartIndex,
        chartPath: chart.chartPath,
        data: {
          chartType: chart.data.chartType,
          title: chart.data.title,
          categories: [...chart.data.categories],
          series: chart.data.series.map((series) => ({
            name: series.name,
            values: [...series.values],
          })),
        },
      })
    })
    pptxNotesSeed.set(slideIndex, slide.notesText ?? slide.notes ?? '')
    for (const table of slide.tables) {
      for (const cell of table.cells) {
        const fill = cell.style.fill ? cell.style.fill.replace(/^#/, '').toUpperCase() : undefined
        const align =
          cell.style.align === 'center' || cell.style.align === 'right'
            ? cell.style.align
            : undefined
        if (fill === undefined && align === undefined) continue
        pptxTableCellStyleSeed.set(`${slideIndex}:${table.sourceIndex}:${cell.row}:${cell.col}`, {
          row: cell.row,
          col: cell.col,
          ...(fill ? { fill } : {}),
          ...(align ? { align } : {}),
        })
      }
      if (table.merges.length > 0) {
        pptxTableMergeSeed.set(
          `${slideIndex}:${table.sourceIndex}`,
          table.merges.map((merge) => ({ ...merge })),
        )
      }
    }
    pptxShapeGroupSeed.set(
      slideIndex,
      (slide.groups ?? []).map((group) => ({
        groupIndex: group.groupIndex,
        name: group.name,
        childCount: group.childCount,
      })),
    )
    const transition = slide.transition
    pptxTransitionSeed.set(
      slideIndex,
      transition
        ? {
            effect: transition.effect,
            speed: transition.speed,
            ...(transition.advanceMs !== undefined ? { advanceMs: transition.advanceMs } : {}),
          }
        : null,
    )
    pptxSlideHiddenSeed.set(slideIndex, slide.hidden)
    pptxAnimationSeed.set(
      slideIndex,
      (slide.animations ?? []).map((item) => ({
        sourceIndex: item.sourceIndex,
        effect: item.effect,
        trigger: item.trigger,
        durationMs: item.durationMs,
        ...(item.delayMs !== undefined ? { delayMs: item.delayMs } : {}),
        ...(item.repeatCount !== undefined ? { repeatCount: item.repeatCount } : {}),
        ...(item.pathDx !== undefined ? { pathDx: item.pathDx } : {}),
        ...(item.pathDy !== undefined ? { pathDy: item.pathDy } : {}),
        ...(item.easing !== undefined ? { easing: item.easing } : {}),
      })) as PptxAnimationInfo[],
    )
  }
  const layouts: PptxLayoutInfo[] = (seed.layouts ?? []).map((layout) => ({
    layoutPath: layout.layoutPath,
    name: layout.name,
    placeholderCount: layout.placeholderCount,
    placeholders: layout.placeholders.map((placeholder) => ({
      type: placeholder.type,
      name: placeholder.name,
      ...(placeholder.x !== undefined ? { x: placeholder.x } : {}),
      ...(placeholder.y !== undefined ? { y: placeholder.y } : {}),
      ...(placeholder.width !== undefined ? { width: placeholder.width } : {}),
      ...(placeholder.height !== undefined ? { height: placeholder.height } : {}),
    })),
    ...(layout.masterPath ? { masterPath: layout.masterPath } : {}),
    ...(layout.background ? { background: layout.background } : {}),
    ...(layout.backgroundGradient ? { backgroundGradient: [...layout.backgroundGradient] } : {}),
    ...(layout.backgroundImageDataUrl
      ? { backgroundImageDataUrl: layout.backgroundImageDataUrl }
      : {}),
    ...(layout.themeMajorFont ? { themeMajorFont: layout.themeMajorFont } : {}),
    ...(layout.themeMinorFont ? { themeMinorFont: layout.themeMinorFont } : {}),
    ...(layout.themeColors ? { themeColors: { ...layout.themeColors } } : {}),
    ...(layout.themeEffectStyles ? { themeEffectStyles: [...layout.themeEffectStyles] } : {}),
  }))
  return {
    pptxSeed: { slides: textSlides },
    pptxStyleSeed,
    pptxGeometrySeed,
    pptxShapeColorSeed,
    pptxImageSeed,
    pptxChartSeed,
    pptxNotesSeed,
    pptxTableCellStyleSeed,
    pptxShapeGroupSeed,
    pptxTransitionSeed,
    pptxTableMergeSeed,
    pptxSlideHiddenSeed,
    pptxSlideSizeSeed:
      !seed.presentationMissing &&
      !seed.slideSizeMissing &&
      seed.cx !== undefined &&
      seed.cy !== undefined
        ? {
            cx: seed.cx,
            cy: seed.cy,
            ...(seed.slideSizeType ? { type: seed.slideSizeType } : {}),
          }
        : null,
    pptxLayoutSeed: {
      layouts,
      slides: seed.slides.map((slide, slideIndex) => ({
        slideIndex,
        ...(slide.layoutPath ? { currentLayoutPath: slide.layoutPath } : {}),
      })),
    },
    pptxAnimationSeed,
    pptxRichSeed,
  }
}

function pptxTransitionAdvanceLabel(advanceMs: number | undefined): string {
  if (advanceMs === undefined) return '手动'
  const seconds = advanceMs / 1000
  return `${Number.isInteger(seconds) ? seconds : seconds.toFixed(1)} 秒`
}

async function pickPptxImageDataUrl(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    allowsMultipleSelection: false,
    quality: 1,
  })
  if (result.canceled) return null
  const asset = result.assets?.[0]
  if (!asset?.uri) return null
  const base64 = await FileSystem.readAsStringAsync(asset.uri, {
    encoding: FileSystem.EncodingType.Base64,
  })
  if (!base64) return null
  let mime = (asset.mimeType ?? '').toLowerCase()
  if (mime === 'image/jpg') mime = 'image/jpeg'
  if (mime !== 'image/png' && mime !== 'image/jpeg' && mime !== 'image/gif') {
    const source = (asset.fileName ?? asset.uri).toLowerCase()
    if (source.endsWith('.png')) mime = 'image/png'
    else if (source.endsWith('.gif')) mime = 'image/gif'
    else mime = 'image/jpeg'
  }
  return `data:${mime};base64,${base64}`
}

function xlsxSparklineColorLabel(color: string): string {
  if (color === 'EF4444') return '红'
  if (color === '16A34A') return '绿'
  if (color === 'F97316') return '橙'
  return '蓝'
}

function docxFontLabel(fontFamily: string | undefined): string {
  return fontFamily ? `字体 ${fontFamily}` : '字体 默认'
}

function xlsxDataValidationSummary(rule: XlsxDataValidationRule): string {
  if (rule.type === 'list') return `下拉：${rule.formula1.replace(/^"|"$/g, '')}`
  const range = `${rule.formula1}${rule.formula2 ? ` ~ ${rule.formula2}` : ''}`
  if (rule.type === 'textLength') return `文本长度 ${range}`
  if (rule.type === 'whole') return `整数 ${range}`
  return `数值 ${range}`
}

function xlsxConditionalSummary(rule: XlsxConditionalRule): string {
  if (rule.kind === 'duplicate') return '重复值'
  if (rule.kind === 'contains') return `包含“${rule.value ?? ''}”`
  if (rule.kind === 'greaterThan') return `大于 ${rule.value ?? ''}`
  if (rule.kind === 'lessThan') return `小于 ${rule.value ?? ''}`
  if (rule.kind === 'between') return `${rule.value ?? ''}~${rule.value2 ?? ''}`
  return `等于 ${rule.value ?? ''}`
}

function xlsxSparklineSummary(rule: XlsxSparklineRule): string {
  const typeLabel = rule.type === 'column' ? '柱形' : rule.type === 'winLoss' ? '盈亏' : '折线'
  return `${typeLabel} ${rule.range}`
}

function xlsxTabColorLabel(color: string | undefined): string {
  if (!color) return '标签色 无'
  if (color === 'EF4444') return '标签色 红'
  if (color === '22C55E') return '标签色 绿'
  if (color === '3B82F6') return '标签色 蓝'
  return `标签色 #${color}`
}

function parseXlsxMergeRange(
  ref: string,
): { top: number; bottom: number; left: number; right: number } | null {
  const match = /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(ref.trim().toUpperCase())
  if (!match) return null
  const colNum = (letters: string): number => {
    let value = 0
    for (const ch of letters) value = value * 26 + (ch.charCodeAt(0) - 64)
    return value - 1
  }
  const c1 = colNum(match[1]!)
  const r1 = Number(match[2]) - 1
  const c2 = colNum(match[3]!)
  const r2 = Number(match[4]) - 1
  return {
    top: Math.min(r1, r2),
    bottom: Math.max(r1, r2),
    left: Math.min(c1, c2),
    right: Math.max(c1, c2),
  }
}
import NavBar from '../components/NavBar'
import { appAlert } from '../components/BottomPops'
import { OfficeFileMembersPanel } from '../components/OfficeFileMembersPanel'
import { OfficeFileVersionsPanel } from '../components/OfficeFileVersionsPanel'
import { OfficeTextAiRevision } from '../components/OfficeTextAiRevision'
import { NavChrome } from '../components/NavChrome'

type OfficeFilePreviewParams = {
  OfficeFilePreview: { fileId: string; name: string }
}

/**
 * 办公文件预览/编辑屏（RN 文件查看器基础设施，2026-12-29 新增；.imind/.iboard/.ibase 均支持编辑写回新版本）。
 *
 * 取数：GET /api/workspace/files/:id（Bearer 令牌）→ 按扩展名判型 → 复用
 * @ihui/shared 的解析器只读渲染 `.imind`（大纲）与 `.iboard`（画板）。
 */
export function OfficeFilePreviewScreen() {
  const route = useRoute<RouteProp<OfficeFilePreviewParams, 'OfficeFilePreview'>>()
  const { fileId, name } = route.params
  const lowerFileName = name.toLowerCase()
  const officeReadOnlyKind: 'docx' | 'pptx' | 'xlsx' | null = lowerFileName.endsWith('.docx')
    ? 'docx'
    : lowerFileName.endsWith('.pptx')
      ? 'pptx'
      : lowerFileName.endsWith('.xlsx')
        ? 'xlsx'
        : null
  const share = useShare()
  const dragStartRef = useRef<{ id: string; x: number; y: number } | null>(null)
  const boardDragStartDocRef = useRef<BoardDoc | null>(null)
  const pinchRef = useRef<number | null>(null)
  const pptxBoxKeyRef = useRef(1)
  const pptxDupKeyRef = useRef(1)
  const pptxImageDragBaseRef = useRef<{ key: string; x: number; y: number } | null>(null)
  const { resolvedTheme } = useTheme()
  const tk = getTokens(resolvedTheme)
  const [status, setStatus] = useState<'loading' | 'error' | 'done'>('loading')
  const [error, setError] = useState('')
  const [boardScale, setBoardScale] = useState(1)
  const [showMembers, setShowMembers] = useState(false)
  const [showVersions, setShowVersions] = useState(false)
  const [mindnote, setMindnote] = useState<MindNoteDoc | null>(null)
  const mindnoteRef = useRef<MindNoteDoc | null>(null)
  const mindnoteHistoryRef = useRef<HistoryStack<MindNoteDoc>>(emptyHistoryStack<MindNoteDoc>())
  const [mindnoteHistoryState, setMindnoteHistoryState] = useState({
    canUndo: false,
    canRedo: false,
  })
  mindnoteRef.current = mindnote
  const [board, setBoard] = useState<BoardDoc | null>(null)
  const boardRef = useRef<BoardDoc | null>(null)
  const boardHistoryRef = useRef<HistoryStack<BoardDoc>>(emptyHistoryStack<BoardDoc>())
  const [boardHistoryState, setBoardHistoryState] = useState({ canUndo: false, canRedo: false })
  boardRef.current = board
  const [bitable, setBitable] = useState<BitableDoc | null>(null)
  const bitableRef = useRef<BitableDoc | null>(null)
  bitableRef.current = bitable
  const [officeBytes, setOfficeBytes] = useState<Uint8Array | null>(null)
  const [docxSeed, setDocxSeed] = useState<{
    original: string
    paragraphs: string[]
    bodyParagraphIndexes: number[]
    paragraphAligns: DocxParagraphAlign[]
    paragraphMarks: DocxParagraphMarks[]
    paragraphTextStyles: DocxParagraphTextStyle[]
    tables: DocxEditableTable[]
  } | null>(null)
  const [docxTableEdits, setDocxTableEdits] = useState<Map<number, DocxTableEdit>>(new Map())
  const [docxAlignEdits, setDocxAlignEdits] = useState<Map<number, DocxParagraphAlign>>(new Map())
  const [docxMarkEdits, setDocxMarkEdits] = useState<
    Map<number, { bold?: boolean; italic?: boolean; underline?: boolean }>
  >(new Map())
  const [docxTextStyleEdits, setDocxTextStyleEdits] = useState<
    Map<number, { fontSize?: number | null; color?: string | null; fontFamily?: string | null }>
  >(new Map())
  const [docxRunSeed, setDocxRunSeed] = useState<Map<number, DocxRichTextRunInfo[]>>(new Map())
  const [docxRunEdits, setDocxRunEdits] = useState<Map<string, DocxRichTextRunEdit>>(new Map())
  const [docxCustomColorDraft, setDocxCustomColorDraft] = useState('')
  const [docxActiveCell, setDocxActiveCell] = useState<{
    tableIndex: number
    row: number
    col: number
  } | null>(null)
  const [docxTableCellStyleEdits, setDocxTableCellStyleEdits] = useState<
    Map<string, DocxTableCellStyle>
  >(new Map())
  const [xlsxSeed, setXlsxSeed] = useState<XlsxEditorSeed | null>(null)
  const [xlsxChartSeed, setXlsxChartSeed] = useState<Map<string, XlsxChartInfo[]>>(new Map())
  const [xlsxChartObjectOps, setXlsxChartObjectOps] = useState<XlsxChartObjectOp[]>([])
  const [xlsxPivotRowField, setXlsxPivotRowField] = useState(0)
  const [xlsxPivotValueField, setXlsxPivotValueField] = useState(1)
  const [xlsxPivotSecondValueField, setXlsxPivotSecondValueField] = useState<number | null>(null)
  const [xlsxPivotSecondRowField, setXlsxPivotSecondRowField] = useState<number | null>(null)
  const [xlsxPivotAggregate, setXlsxPivotAggregate] = useState<'sum' | 'average' | 'count'>('sum')
  const [xlsxPivotStyle, setXlsxPivotStyle] = useState<'compact' | 'medium' | 'bold'>('medium')
  const [xlsxPivotRowFilter, setXlsxPivotRowFilter] = useState('全部')
  const [xlsxPivotRowStripes, setXlsxPivotRowStripes] = useState(true)
  const [xlsxPivotColStripes, setXlsxPivotColStripes] = useState(false)
  const [xlsxPivotLastColumn, setXlsxPivotLastColumn] = useState(true)
  const [xlsxPivotDragField, setXlsxPivotDragField] = useState<number | null>(null)
  const xlsxPivotRowZoneRef = useRef<View>(null)
  const xlsxPivotValueZoneRef = useRef<View>(null)
  const xlsxPivotRowZoneRectRef = useRef<{
    top: number
    bottom: number
    left: number
    right: number
  } | null>(null)
  const xlsxPivotValueZoneRectRef = useRef<{
    top: number
    bottom: number
    left: number
    right: number
  } | null>(null)
  const measureXlsxPivotZones = (): void => {
    xlsxPivotRowZoneRef.current?.measureInWindow((x, y, width, height) => {
      xlsxPivotRowZoneRectRef.current = { top: y, bottom: y + height, left: x, right: x + width }
    })
    xlsxPivotValueZoneRef.current?.measureInWindow((x, y, width, height) => {
      xlsxPivotValueZoneRectRef.current = { top: y, bottom: y + height, left: x, right: x + width }
    })
  }
  const [xlsxSheetIndex, setXlsxSheetIndex] = useState(0)
  const [xlsxEdits, setXlsxEdits] = useState<Map<string, XlsxCellEdit>>(new Map())
  const [xlsxAddedSheets, setXlsxAddedSheets] = useState<string[]>([])
  const [xlsxDeletedSheets, setXlsxDeletedSheets] = useState<string[]>([])
  const [xlsxRenames, setXlsxRenames] = useState<Map<string, string>>(new Map())
  const [xlsxRenameDraft, setXlsxRenameDraft] = useState<string | null>(null)
  const [xlsxOrder, setXlsxOrder] = useState<string[] | null>(null)
  const [xlsxHiddenEdits, setXlsxHiddenEdits] = useState<Map<string, boolean>>(new Map())
  const [xlsxActiveCell, setXlsxActiveCell] = useState<{ row: number; col: number } | null>(null)
  const [xlsxStyleEdits, setXlsxStyleEdits] = useState<Map<string, XlsxCellStyleEdit>>(new Map())
  const [xlsxMergeEdits, setXlsxMergeEdits] = useState<Map<string, XlsxMergeEdit>>(new Map())
  const [xlsxMergeAnchor, setXlsxMergeAnchor] = useState<{ row: number; col: number } | null>(null)
  const [xlsxSizeEdits, setXlsxSizeEdits] = useState<Map<string, XlsxSheetSizeEdit>>(new Map())
  const [xlsxFeatureEdits, setXlsxFeatureEdits] = useState<Map<string, XlsxSheetFeatureEdit>>(
    new Map(),
  )
  const [xlsxValidationDraft, setXlsxValidationDraft] = useState('')
  const [xlsxNumberRangeDraft, setXlsxNumberRangeDraft] = useState('')
  const [xlsxTextLengthDraft, setXlsxTextLengthDraft] = useState('')
  const [xlsxConditionDraft, setXlsxConditionDraft] = useState('')
  const [xlsxHyperlinkDraft, setXlsxHyperlinkDraft] = useState('')
  const [xlsxSparklineDraft, setXlsxSparklineDraft] = useState('')
  const [xlsxSparklineColor, setXlsxSparklineColor] = useState('2563EB')
  const [pptxEditorSeed, setPptxEditorSeed] = useState<PptxEditorSeed | null>(null)
  const {
    pptxSeed,
    pptxStyleSeed,
    pptxGeometrySeed,
    pptxShapeColorSeed,
    pptxImageSeed,
    pptxChartSeed,
    pptxNotesSeed,
    pptxTableCellStyleSeed,
    pptxShapeGroupSeed,
    pptxTransitionSeed,
    pptxTableMergeSeed,
    pptxSlideHiddenSeed,
    pptxSlideSizeSeed,
    pptxLayoutSeed,
    pptxAnimationSeed,
    pptxRichSeed,
  } = useMemo(() => buildPptxSeedViews(pptxEditorSeed), [pptxEditorSeed])
  const [pptxStyleEdits, setPptxStyleEdits] = useState<
    Map<string, { fontSizePt?: number | null; bold?: boolean | null; color?: string | null }>
  >(new Map())
  const [pptxGeometryEdits, setPptxGeometryEdits] = useState<
    Map<string, { x?: number; y?: number; width?: number; height?: number }>
  >(new Map())
  const [pptxShapeColorEdits, setPptxShapeColorEdits] = useState<
    Map<string, { fill?: string | null; line?: string | null }>
  >(new Map())
  const [pptxImageEdits, setPptxImageEdits] = useState<Map<string, string>>(new Map())
  const [pptxImageTransformEdits, setPptxImageTransformEdits] = useState<
    Map<string, { rotation: number; crop: PptxImageCrop }>
  >(new Map())
  const [pptxImageGeometryEdits, setPptxImageGeometryEdits] = useState<
    Map<string, { x?: number; y?: number; width?: number; height?: number }>
  >(new Map())
  const [pptxActiveImageKey, setPptxActiveImageKey] = useState<string | null>(null)
  const [pptxImageBusyKey, setPptxImageBusyKey] = useState<string | null>(null)
  const [pptxImageLifecycleOps, setPptxImageLifecycleOps] = useState<PptxImageLifecycleOp[]>([])
  const [pptxLayerEdits, setPptxLayerEdits] = useState<Map<string, number>>(new Map())
  const [pptxGroupSelection, setPptxGroupSelection] = useState<Map<number, number[]>>(new Map())
  const [pptxGroupOps, setPptxGroupOps] = useState<Map<number, PptxShapeGroupOp[]>>(new Map())
  const [pptxTransitionEdits, setPptxTransitionEdits] = useState<
    Map<number, PptxSlideTransition | null>
  >(new Map())
  const [pptxTableMergeOps, setPptxTableMergeOps] = useState<Map<string, PptxTableMergeOp[]>>(
    new Map(),
  )
  const [pptxSlideHiddenEdits, setPptxSlideHiddenEdits] = useState<Map<number, boolean>>(new Map())
  const [pptxLayoutEdits, setPptxLayoutEdits] = useState<Map<number, string>>(new Map())
  const [pptxAnimationEdits, setPptxAnimationEdits] = useState<
    Map<number, PptxAnimationEditItem[]>
  >(new Map())
  const [pptxRichRunEdits, setPptxRichRunEdits] = useState<Map<string, PptxRichTextRunEdit>>(
    new Map(),
  )
  const [pptxSlideSizeEdit, setPptxSlideSizeEdit] = useState<{ cx: number; cy: number } | null>(
    null,
  )
  const [pptxChartEdits, setPptxChartEdits] = useState<Map<string, PptxChartData>>(new Map())
  const [pptxChartObjectOps, setPptxChartObjectOps] = useState<PptxChartObjectOp[]>([])
  const [pptxNotesEdits, setPptxNotesEdits] = useState<Map<number, string>>(new Map())
  const [pptxCellStyleEdits, setPptxCellStyleEdits] = useState<
    Map<string, { fill?: string | null; align?: PptxTableCellAlign | null }>
  >(new Map())
  const [pptxTableStructureEdits, setPptxTableStructureEdits] = useState<
    Map<string, PptxTableStructureOp[]>
  >(new Map())
  const [pptxChartDraft, setPptxChartDraft] = useState<{
    chartKey: string
    kind: 'title' | 'series' | 'value'
    seriesIndex?: number
    valueIndex?: number
    text: string
  } | null>(null)
  const [pptxActiveShapeKey, setPptxActiveShapeKey] = useState<string | null>(null)
  const [pptxEdits, setPptxEdits] = useState<Map<string, PptxTextBlockEdit>>(new Map())
  const [pptxCellEdits, setPptxCellEdits] = useState<Map<string, PptxTableCellEdit>>(new Map())
  const [pptxNewBoxes, setPptxNewBoxes] = useState<
    { key: number; slideIndex: number; text: string }[]
  >([])
  const [pptxDeletedBlocks, setPptxDeletedBlocks] = useState<
    Map<string, { slideIndex: number; sourceIndex: number }>
  >(new Map())
  const [pptxSlideOrder, setPptxSlideOrder] = useState<number[] | null>(null)
  const [pptxDuplicates, setPptxDuplicates] = useState<{ key: number; slideIndex: number }[]>([])
  const [pptxRemovedSlides, setPptxRemovedSlides] = useState<number[]>([])
  const [pptxAddedBlankSlides, setPptxAddedBlankSlides] = useState(0)
  const [tableIndex, setTableIndex] = useState(0)
  /** 办公文件默认进入独立只读预览（与 Web 查看器一致）；点「编辑」再切回编辑态。 */
  const [officeEditMode, setOfficeEditMode] = useState(false)
  const [linkFromId, setLinkFromId] = useState<string | null>(null)
  const [viewIndex, setViewIndex] = useState(0)
  const [selectedRecordIds, setSelectedRecordIds] = useState<string[]>([])
  const [bitableQuery, setBitableQuery] = useState('')
  const [multiPicker, setMultiPicker] = useState<{ recordId: string; fieldId: string } | null>(null)
  const [bitableFieldConfigId, setBitableFieldConfigId] = useState<string | null>(null)
  const [bitableOptionDrafts, setBitableOptionDrafts] = useState<string[] | null>(null)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [docxAiOpen, setDocxAiOpen] = useState(false)
  const [docxAiScope, setDocxAiScope] = useState<number | null>(null)
  const [docxAiInstruction, setDocxAiInstruction] = useState('')
  const [docxAiLoading, setDocxAiLoading] = useState(false)
  const [docxAiError, setDocxAiError] = useState('')
  const [docxAiResult, setDocxAiResult] = useState<{
    scope: number | null
    originalText: string
    diff: HunkDiff
    accepted: Set<number>
  } | null>(null)
  const [officeTextAiOpen, setOfficeTextAiOpen] = useState(false)
  const [saveHint, setSaveHint] = useState('')
  const [saveError, setSaveError] = useState('')

  // 办公文档实时协同（2027-01-02）：思维笔记/画板/多维表格三族文本 JSON 文档接入统一协同房间。
  const collabScope: 'imind' | 'iboard' | 'ibase' | null = lowerFileName.endsWith('.imind')
    ? 'imind'
    : lowerFileName.endsWith('.iboard')
      ? 'iboard'
      : lowerFileName.endsWith('.ibase')
        ? 'ibase'
        : null
  const collabDocument =
    collabScope === 'imind'
      ? mindnote
      : collabScope === 'iboard'
        ? board
        : collabScope === 'ibase'
          ? bitable
          : null
  const collabFields = useMemo(() => ({ document: collabDocument }), [collabDocument])
  const handleCollabRemoteFields = useCallback(
    (fields: Record<string, unknown>): void => {
      const remote = fields.document
      if (!remote || typeof remote !== 'object') return
      if (collabScope === 'imind') {
        const candidate = remote as MindNoteDoc
        if (
          !candidate.root ||
          typeof candidate.root !== 'object' ||
          !Array.isArray(candidate.root.children)
        ) {
          return
        }
        mindnoteRef.current = candidate
        setMindnote(candidate)
      } else if (collabScope === 'iboard') {
        const candidate = remote as BoardDoc
        if (
          !Array.isArray(candidate.elements) ||
          (candidate.connectors !== undefined && !Array.isArray(candidate.connectors))
        ) {
          return
        }
        boardRef.current = candidate
        setBoard(candidate)
      } else if (collabScope === 'ibase') {
        const candidate = remote as BitableDoc
        if (!Array.isArray(candidate.tables) || candidate.tables.length === 0) return
        bitableRef.current = candidate
        setBitable(candidate)
      } else {
        return
      }
      setDirty(true)
      setSaveHint('')
      setSaveError('')
    },
    [collabScope],
  )
  const collab = useRnOfficeCollabDocument({
    fileId: collabScope && collabDocument ? fileId : undefined,
    scope: collabScope ?? 'imind',
    fields: collabFields,
    onRemoteFields: handleCollabRemoteFields,
    onConflict: () => setSaveHint('协作者同时修改，已保留本机内容'),
  })

  // 思维笔记本地撤销/重做：复用共享 history-stack 纯函数，仅本端做状态接线。
  const applyMindnote = useCallback((updater: (current: MindNoteDoc) => MindNoteDoc): void => {
    const current = mindnoteRef.current
    if (!current) return
    const next = updater(current)
    if (next === current) return
    mindnoteRef.current = next
    mindnoteHistoryRef.current = pushHistory(mindnoteHistoryRef.current, current)
    setMindnote(next)
    setMindnoteHistoryState({ canUndo: true, canRedo: false })
  }, [])

  const undoMindnote = useCallback((): void => {
    const current = mindnoteRef.current
    if (!current) return
    const step = undoHistory(mindnoteHistoryRef.current, current)
    if (!step) return
    mindnoteRef.current = step.state
    mindnoteHistoryRef.current = step.stack
    setMindnote(step.state)
    setMindnoteHistoryState({
      canUndo: historyCanUndo(step.stack),
      canRedo: historyCanRedo(step.stack),
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }, [])

  const redoMindnote = useCallback((): void => {
    const current = mindnoteRef.current
    if (!current) return
    const step = redoHistory(mindnoteHistoryRef.current, current)
    if (!step) return
    mindnoteRef.current = step.state
    mindnoteHistoryRef.current = step.stack
    setMindnote(step.state)
    setMindnoteHistoryState({
      canUndo: historyCanUndo(step.stack),
      canRedo: historyCanRedo(step.stack),
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }, [])

  // 画板本地撤销/重做：与思维笔记共用同一份共享历史栈；拖拽手势在松手时合并为一步。
  const applyBoard = useCallback((updater: (current: BoardDoc) => BoardDoc): void => {
    const current = boardRef.current
    if (!current) return
    const next = updater(current)
    if (next === current) return
    boardRef.current = next
    boardHistoryRef.current = pushHistory(boardHistoryRef.current, current)
    setBoard(next)
    setBoardHistoryState({ canUndo: true, canRedo: false })
  }, [])

  const undoBoard = useCallback((): void => {
    const current = boardRef.current
    if (!current) return
    const step = undoHistory(boardHistoryRef.current, current)
    if (!step) return
    boardRef.current = step.state
    boardHistoryRef.current = step.stack
    setBoard(step.state)
    setBoardHistoryState({
      canUndo: historyCanUndo(step.stack),
      canRedo: historyCanRedo(step.stack),
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }, [])

  const redoBoard = useCallback((): void => {
    const current = boardRef.current
    if (!current) return
    const step = redoHistory(boardHistoryRef.current, current)
    if (!step) return
    boardRef.current = step.state
    boardHistoryRef.current = step.stack
    setBoard(step.state)
    setBoardHistoryState({
      canUndo: historyCanUndo(step.stack),
      canRedo: historyCanRedo(step.stack),
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }, [])

  const load = useCallback(async () => {
    setStatus('loading')
    setError('')
    setOfficeEditMode(false)
    setMindnote(null)
    mindnoteRef.current = null
    mindnoteHistoryRef.current = emptyHistoryStack<MindNoteDoc>()
    setMindnoteHistoryState({ canUndo: false, canRedo: false })
    setBoard(null)
    boardRef.current = null
    boardHistoryRef.current = emptyHistoryStack<BoardDoc>()
    setBoardHistoryState({ canUndo: false, canRedo: false })
    setBitable(null)
    setOfficeBytes(null)
    setDocxSeed(null)
    setDocxTableEdits(new Map())
    setDocxAlignEdits(new Map())
    setDocxMarkEdits(new Map())
    setDocxTextStyleEdits(new Map())
    setDocxRunSeed(new Map())
    setDocxRunEdits(new Map())
    setDocxCustomColorDraft('')
    setDocxActiveCell(null)
    setDocxTableCellStyleEdits(new Map())
    setXlsxSeed(null)
    setXlsxChartSeed(new Map())
    setXlsxChartObjectOps([])
    setXlsxPivotRowField(0)
    setXlsxPivotValueField(1)
    setXlsxPivotSecondValueField(null)
    setXlsxPivotSecondRowField(null)
    setXlsxPivotAggregate('sum')
    setXlsxPivotStyle('medium')
    setXlsxPivotRowFilter('全部')
    setXlsxPivotRowStripes(true)
    setXlsxPivotColStripes(false)
    setXlsxPivotLastColumn(true)
    setXlsxSheetIndex(0)
    setXlsxEdits(new Map())
    setXlsxAddedSheets([])
    setXlsxDeletedSheets([])
    setXlsxRenames(new Map())
    setXlsxRenameDraft(null)
    setXlsxOrder(null)
    setXlsxHiddenEdits(new Map())
    setXlsxActiveCell(null)
    setXlsxStyleEdits(new Map())
    setXlsxMergeEdits(new Map())
    setXlsxMergeAnchor(null)
    setXlsxSizeEdits(new Map())
    setXlsxFeatureEdits(new Map())
    setXlsxValidationDraft('')
    setXlsxNumberRangeDraft('')
    setXlsxTextLengthDraft('')
    setXlsxConditionDraft('')
    setXlsxHyperlinkDraft('')
    setXlsxSparklineDraft('')
    setPptxEditorSeed(null)
    setPptxStyleEdits(new Map())
    setPptxRichRunEdits(new Map())
    setPptxGeometryEdits(new Map())
    setPptxShapeColorEdits(new Map())
    setPptxImageEdits(new Map())
    setPptxImageLifecycleOps([])
    setPptxImageTransformEdits(new Map())
    setPptxImageGeometryEdits(new Map())
    setPptxActiveImageKey(null)
    setPptxLayerEdits(new Map())
    setPptxGroupSelection(new Map())
    setPptxGroupOps(new Map())
    setPptxTransitionEdits(new Map())
    setPptxTableMergeOps(new Map())
    setPptxSlideHiddenEdits(new Map())
    setPptxSlideSizeEdit(null)
    setPptxLayoutEdits(new Map())
    setPptxAnimationEdits(new Map())
    setPptxChartEdits(new Map())
    setPptxChartObjectOps([])
    setPptxChartDraft(null)
    setPptxNotesEdits(new Map())
    setPptxCellStyleEdits(new Map())
    setPptxTableStructureEdits(new Map())
    setPptxActiveShapeKey(null)
    setPptxEdits(new Map())
    setPptxCellEdits(new Map())
    setPptxNewBoxes([])
    setPptxDeletedBlocks(new Map())
    setPptxDeletedBlocks(new Map())
    setPptxSlideOrder(null)
    setPptxDuplicates([])
    setPptxRemovedSlides([])
    setPptxAddedBlankSlides(0)
    setTableIndex(0)
    setLinkFromId(null)
    setViewIndex(0)
    setSelectedRecordIds([])
    setBitableQuery('')
    setMultiPicker(null)
    setDirty(false)
    setSaveHint('')
    setSaveError('')
    try {
      const token = getToken()
      const response = await fetch(
        `${getBaseUrl()}/api/workspace/files/${encodeURIComponent(fileId)}`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          credentials: 'include',
        },
      )
      if (!response.ok) throw new Error(`加载失败（${response.status}）`)
      const lower = name.toLowerCase()
      if (lower.endsWith('.docx')) {
        const bytes = new Uint8Array(await response.arrayBuffer())
        const seed = await extractDocxEditorSeed(bytes)
        if (seed.reason) throw new Error('暂不支持解析该文档')
        setOfficeBytes(bytes)
        setDocxSeed({
          original: seed.paragraphs.join('\n'),
          paragraphs: [...seed.paragraphs],
          bodyParagraphIndexes: [...seed.bodyParagraphIndexes],
          paragraphAligns: [...seed.paragraphAligns],
          paragraphMarks: seed.paragraphMarks.map((marks) => ({ ...marks })),
          paragraphTextStyles: seed.paragraphTextStyles.map((style) => ({ ...style })),
          tables: seed.tables.map((table) => ({
            ...table,
            rows: table.rows.map((row) => [...row]),
          })),
        })
        const runSeed = await extractDocxRichTextSeed(bytes)
        setDocxRunSeed(docxRunMapOf(runSeed))
        setDocxRunEdits(new Map())
      } else if (lower.endsWith('.xlsx')) {
        const bytes = new Uint8Array(await response.arrayBuffer())
        const seed = await extractXlsxEditorSeed(bytes)
        if (seed.reason) throw new Error('暂不支持解析该表格')
        setOfficeBytes(bytes)
        setXlsxSeed(seed)
        const chartSeed = await extractXlsxChartSeed(bytes)
        const chartMap = new Map<string, XlsxChartInfo[]>()
        for (const sheet of chartSeed.sheets) chartMap.set(sheet.name, [...sheet.charts])
        setXlsxChartSeed(chartMap)
        setXlsxChartObjectOps([])
      } else if (lower.endsWith('.pptx')) {
        const bytes = new Uint8Array(await response.arrayBuffer())
        const buffer = bytes.buffer.slice(
          bytes.byteOffset,
          bytes.byteOffset + bytes.byteLength,
        ) as ArrayBuffer
        const editorSeed = await extractPptxEditorSeed(buffer)
        if (editorSeed.reason) throw new Error('暂不支持解析该演示文稿')
        setOfficeBytes(bytes)
        setPptxEditorSeed(editorSeed)
        setPptxStyleEdits(new Map())
        setPptxRichRunEdits(new Map())
        setPptxGeometryEdits(new Map())
        setPptxShapeColorEdits(new Map())
        setPptxImageEdits(new Map())
        setPptxImageLifecycleOps([])
        setPptxImageTransformEdits(new Map())
        setPptxImageGeometryEdits(new Map())
        setPptxActiveImageKey(null)
        setPptxLayerEdits(new Map())
        setPptxGroupSelection(new Map())
        setPptxGroupOps(new Map())
        setPptxTransitionEdits(new Map())
        setPptxTableMergeOps(new Map())
        setPptxSlideHiddenEdits(new Map())
        setPptxSlideSizeEdit(null)
        setPptxLayoutEdits(new Map())
        setPptxAnimationEdits(new Map())
        setPptxChartEdits(new Map())
        setPptxChartObjectOps([])
        setPptxChartDraft(null)
        setPptxNotesEdits(new Map())
        setPptxCellStyleEdits(new Map())
        setPptxTableStructureEdits(new Map())
        setPptxActiveShapeKey(null)
      } else {
        const text = await response.text()
        if (lower.endsWith('.imind')) {
          setMindnote(parseMindNote(text))
        } else if (lower.endsWith('.iboard')) {
          setBoard(parseBoard(text))
        } else if (lower.endsWith('.ibase')) {
          setBitable(parseBitable(text))
        } else {
          throw new Error('暂不支持预览该文件类型')
        }
      }
      setStatus('done')
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
      setStatus('error')
    }
  }, [fileId, name])

  const uploadVersion = useCallback(
    async (uri: string, ext: string, mime: string): Promise<void> => {
      const form = new FormData()
      form.append('changeLog', 'RN 编辑保存')
      const uploadName = name.toLowerCase().endsWith(ext) ? name : `${name}${ext}`
      form.append('file', { uri, name: uploadName, type: mime } as unknown as Blob)
      const token = getToken()
      const response = await fetch(
        `${getBaseUrl()}/api/workspace/files/${encodeURIComponent(fileId)}/versions`,
        {
          method: 'POST',
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          credentials: 'include',
          body: form,
        },
      )
      if (!response.ok) throw new Error(`保存失败（${response.status}）`)
    },
    [fileId, name],
  )

  const saveSerialized = useCallback(
    async (serialized: string, ext: string) => {
      if (saving) return
      setSaving(true)
      setSaveError('')
      const dir = FileSystem.cacheDirectory
      const uri = dir ? `${dir}office-${Date.now()}${ext}` : ''
      try {
        if (!uri) throw new Error('无法访问临时目录')
        await FileSystem.writeAsStringAsync(uri, serialized, {
          encoding: FileSystem.EncodingType.UTF8,
        })
        await uploadVersion(uri, ext, 'application/json')
        setDirty(false)
        setSaveHint('已保存为新版本')
      } catch (e) {
        setSaveError(e instanceof Error ? e.message : '保存失败')
      } finally {
        if (uri) {
          try {
            await FileSystem.deleteAsync(uri, { idempotent: true })
          } catch {
            // 临时文件清理失败不影响保存结果
          }
        }
        setSaving(false)
      }
    },
    [saving, uploadVersion],
  )

  const saveBytes = useCallback(
    async (bytes: Uint8Array, ext: string, mime: string): Promise<boolean> => {
      if (saving) return false
      setSaving(true)
      setSaveError('')
      const dir = FileSystem.cacheDirectory
      const uri = dir ? `${dir}office-${Date.now()}${ext}` : ''
      try {
        if (!uri) throw new Error('无法访问临时目录')
        const buffer = bytes.buffer.slice(
          bytes.byteOffset,
          bytes.byteOffset + bytes.byteLength,
        ) as ArrayBuffer
        await FileSystem.writeAsStringAsync(uri, arrayBufferToBase64(buffer), {
          encoding: FileSystem.EncodingType.Base64,
        })
        await uploadVersion(uri, ext, mime)
        setDirty(false)
        setSaveHint('已保存为新版本')
        return true
      } catch (e) {
        setSaveError(e instanceof Error ? e.message : '保存失败')
        return false
      } finally {
        if (uri) {
          try {
            await FileSystem.deleteAsync(uri, { idempotent: true })
          } catch {
            // 临时文件清理失败不影响保存结果
          }
        }
        setSaving(false)
      }
    },
    [saving, uploadVersion],
  )

  const saveMindnote = useCallback(() => {
    if (mindnote) void saveSerialized(serializeMindNote(mindnote), '.imind')
  }, [mindnote, saveSerialized])

  const exportMindnoteMarkdown = useCallback(async () => {
    if (!mindnote) return
    try {
      const markdown = mindNoteToMarkdown(mindnote)
      const fileName = `${(mindnote.title || '思维笔记').replace(/[\\/:*?"<>|]/g, '_')}.md`
      const outcome = await share({ title: fileName, text: markdown }, { channel: 'system' })
      if (outcome === 'failed') setSaveError('导出失败')
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : '导出失败')
    }
  }, [mindnote, share])

  const saveBoard = useCallback(() => {
    if (board) void saveSerialized(serializeBoard(board), '.iboard')
  }, [board, saveSerialized])

  const exportBoardSvg = useCallback(async () => {
    if (!board) return
    try {
      const svg = boardToSvg(board)
      const fileName = `${(board.name || '画板').replace(/[\\/:*?"<>|]/g, '_')}.svg`
      const outcome = await share({ title: fileName, text: svg }, { channel: 'system' })
      if (outcome === 'failed') setSaveError('导出失败')
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : '导出失败')
    }
  }, [board, share])

  const saveBitable = useCallback(() => {
    if (bitable) void saveSerialized(serializeBitable(bitable), '.ibase')
  }, [bitable, saveSerialized])

  const addDocxParagraph = (): void => {
    if (!docxSeed) return
    const bodyIndexes = docxSeed.bodyParagraphIndexes
    const lastBody = bodyIndexes.length > 0 ? (bodyIndexes[bodyIndexes.length - 1] ?? -1) : -1
    if (lastBody < 0) {
      setSaveError('当前文档没有可在末尾插入的正文段落')
      return
    }
    const insertAt = lastBody + 1
    const paragraphs = [...docxSeed.paragraphs]
    paragraphs.splice(insertAt, 0, '新段落')
    const paragraphAligns = [...docxSeed.paragraphAligns]
    paragraphAligns.splice(insertAt, 0, 'left')
    const paragraphMarks = [...docxSeed.paragraphMarks]
    paragraphMarks.splice(insertAt, 0, { bold: false, italic: false, underline: false })
    const paragraphTextStyles = [...docxSeed.paragraphTextStyles]
    paragraphTextStyles.splice(insertAt, 0, {})
    const bodyParagraphIndexes = bodyIndexes
      .map((index) => (index >= insertAt ? index + 1 : index))
      .concat(insertAt)
      .sort((a, b) => a - b)
    setDocxSeed({
      ...docxSeed,
      paragraphs,
      bodyParagraphIndexes,
      paragraphAligns,
      paragraphMarks,
      paragraphTextStyles,
    })
    setDocxAlignEdits((current) => {
      if (current.size === 0) return current
      const next = new Map<number, DocxParagraphAlign>()
      for (const [index, align] of current) next.set(index >= insertAt ? index + 1 : index, align)
      return next
    })
    setDocxMarkEdits((current) => {
      if (current.size === 0) return current
      const next = new Map<number, { bold?: boolean; italic?: boolean; underline?: boolean }>()
      for (const [index, marks] of current) next.set(index >= insertAt ? index + 1 : index, marks)
      return next
    })
    setDocxTextStyleEdits((current) => {
      if (current.size === 0) return current
      const next = new Map<number, { fontSize?: number | null; color?: string | null }>()
      for (const [index, style] of current) next.set(index >= insertAt ? index + 1 : index, style)
      return next
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const deleteDocxParagraph = (paragraphIndex: number): void => {
    if (!docxSeed) return
    const remainingCount = docxSeed.paragraphs.filter(
      (text, index) => index !== paragraphIndex && text.trim().length > 0,
    ).length
    if (remainingCount === 0) {
      setSaveError('至少保留一个段落')
      return
    }
    const paragraphs = docxSeed.paragraphs.filter((_, index) => index !== paragraphIndex)
    const paragraphAligns = docxSeed.paragraphAligns.filter((_, index) => index !== paragraphIndex)
    const paragraphMarks = docxSeed.paragraphMarks.filter((_, index) => index !== paragraphIndex)
    const paragraphTextStyles = docxSeed.paragraphTextStyles.filter(
      (_, index) => index !== paragraphIndex,
    )
    const bodyParagraphIndexes = docxSeed.bodyParagraphIndexes
      .filter((index) => index !== paragraphIndex)
      .map((index) => (index > paragraphIndex ? index - 1 : index))
    setDocxSeed({
      ...docxSeed,
      paragraphs,
      bodyParagraphIndexes,
      paragraphAligns,
      paragraphMarks,
      paragraphTextStyles,
    })
    setDocxAlignEdits((current) => {
      if (current.size === 0) return current
      const next = new Map<number, DocxParagraphAlign>()
      for (const [index, align] of current) {
        if (index === paragraphIndex) continue
        next.set(index > paragraphIndex ? index - 1 : index, align)
      }
      return next
    })
    setDocxMarkEdits((current) => {
      if (current.size === 0) return current
      const next = new Map<number, { bold?: boolean; italic?: boolean; underline?: boolean }>()
      for (const [index, marks] of current) {
        if (index === paragraphIndex) continue
        next.set(index > paragraphIndex ? index - 1 : index, marks)
      }
      return next
    })
    setDocxTextStyleEdits((current) => {
      if (current.size === 0) return current
      const next = new Map<number, { fontSize?: number | null; color?: string | null }>()
      for (const [index, style] of current) {
        if (index === paragraphIndex) continue
        next.set(index > paragraphIndex ? index - 1 : index, style)
      }
      return next
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const cycleDocxParagraphAlign = (paragraphIndex: number): void => {
    if (!docxSeed) return
    const current = docxSeed.paragraphAligns[paragraphIndex] ?? 'left'
    const next: DocxParagraphAlign =
      current === 'left'
        ? 'center'
        : current === 'center'
          ? 'right'
          : current === 'right'
            ? 'justify'
            : 'left'
    const paragraphAligns = [...docxSeed.paragraphAligns]
    paragraphAligns[paragraphIndex] = next
    setDocxSeed({ ...docxSeed, paragraphAligns })
    setDocxAlignEdits((edits) => {
      const map = new Map(edits)
      map.set(paragraphIndex, next)
      return map
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const toggleDocxParagraphMark = (
    paragraphIndex: number,
    key: 'bold' | 'italic' | 'underline',
  ): void => {
    if (!docxSeed) return
    const current = docxSeed.paragraphMarks[paragraphIndex] ?? {
      bold: false,
      italic: false,
      underline: false,
    }
    const nextValue = !current[key]
    const paragraphMarks = [...docxSeed.paragraphMarks]
    paragraphMarks[paragraphIndex] = { ...current, [key]: nextValue }
    setDocxSeed({ ...docxSeed, paragraphMarks })
    setDocxMarkEdits((edits) => {
      const map = new Map(edits)
      map.set(paragraphIndex, { ...(map.get(paragraphIndex) ?? {}), [key]: nextValue })
      return map
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const updateDocxParagraphTextStyle = (
    paragraphIndex: number,
    patch: { fontSize?: number | null; color?: string | null; fontFamily?: string | null },
  ): void => {
    if (!docxSeed) return
    const current = docxSeed.paragraphTextStyles[paragraphIndex] ?? {}
    const nextStyle: { fontSize?: number; color?: string; fontFamily?: string } = { ...current }
    if (patch.fontSize !== undefined) {
      if (patch.fontSize === null) delete nextStyle.fontSize
      else nextStyle.fontSize = patch.fontSize
    }
    if (patch.color !== undefined) {
      if (patch.color === null) delete nextStyle.color
      else nextStyle.color = patch.color
    }
    if (patch.fontFamily !== undefined) {
      if (patch.fontFamily === null) delete nextStyle.fontFamily
      else nextStyle.fontFamily = patch.fontFamily
    }
    const paragraphTextStyles = [...docxSeed.paragraphTextStyles]
    paragraphTextStyles[paragraphIndex] = nextStyle
    setDocxSeed({ ...docxSeed, paragraphTextStyles })
    setDocxTextStyleEdits((edits) => {
      const map = new Map(edits)
      map.set(paragraphIndex, { ...(map.get(paragraphIndex) ?? {}), ...patch })
      return map
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const adjustDocxParagraphFontSize = (paragraphIndex: number, delta: number): void => {
    if (!docxSeed) return
    const base = docxSeed.paragraphTextStyles[paragraphIndex]?.fontSize ?? 12
    const next = Math.min(72, Math.max(6, base + delta))
    updateDocxParagraphTextStyle(paragraphIndex, { fontSize: next })
  }

  const cycleDocxParagraphColor = (paragraphIndex: number): void => {
    if (!docxSeed) return
    const currentColor = docxSeed.paragraphTextStyles[paragraphIndex]?.color ?? null
    const order: (string | null)[] = [null, 'FF0000', '2563EB', '16A34A', 'F97316', '7C3AED']
    const index = order.indexOf(currentColor)
    const next = order[(index + 1) % order.length] ?? null
    updateDocxParagraphTextStyle(paragraphIndex, { color: next })
  }

  const applyDocxCustomColor = (paragraphIndex: number): void => {
    const raw = docxCustomColorDraft.trim().replace(/^#/, '')
    if (!/^[0-9A-Fa-f]{6}$/.test(raw)) {
      setSaveError('请输入六位十六进制字色（如 FF8800）')
      return
    }
    updateDocxParagraphTextStyle(paragraphIndex, { color: raw.toUpperCase() })
  }

  const cycleDocxParagraphFont = (paragraphIndex: number): void => {
    if (!docxSeed) return
    const currentFont = docxSeed.paragraphTextStyles[paragraphIndex]?.fontFamily ?? null
    const order: (string | null)[] = [null, '宋体', '微软雅黑', '黑体', 'Arial']
    const index = order.indexOf(currentFont)
    const next = order[(index + 1) % order.length] ?? null
    updateDocxParagraphTextStyle(paragraphIndex, { fontFamily: next })
  }

  const docxRunEffectiveOf = (run: DocxRichTextRunInfo): ReturnType<typeof docxRunEffective> =>
    docxRunEffective(run, docxRunEdits.get(`${run.paragraphIndex}:${run.runIndex}`))

  const applyDocxRunEdit = (
    paragraphIndex: number,
    runIndex: number,
    patch: Partial<Omit<DocxRichTextRunEdit, 'paragraphIndex' | 'runIndex'>>,
  ): void => {
    setDocxRunEdits((current) => {
      const next = new Map(current)
      const key = `${paragraphIndex}:${runIndex}`
      const base = current.get(key) ?? { paragraphIndex, runIndex }
      next.set(key, { ...base, ...patch })
      return next
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const toggleDocxRunMark = (
    run: DocxRichTextRunInfo,
    field: 'bold' | 'italic' | 'underline',
  ): void => {
    const effective = docxRunEffectiveOf(run)
    applyDocxRunEdit(run.paragraphIndex, run.runIndex, { [field]: !effective[field] })
  }

  const cycleDocxRunColor = (run: DocxRichTextRunInfo): void => {
    const palette = ['FF0000', '2563EB', '16A34A', 'EA580C', '7C3AED', '111827']
    const current = docxRunEffectiveOf(run).color?.toUpperCase()
    const index = current ? palette.indexOf(current) : -1
    const next = index < 0 ? palette[0]! : index === palette.length - 1 ? null : palette[index + 1]!
    applyDocxRunEdit(run.paragraphIndex, run.runIndex, { color: next })
  }

  const adjustDocxRunFontSize = (run: DocxRichTextRunInfo, delta: number): void => {
    const current = docxRunEffectiveOf(run).fontSize ?? 12
    const next = Math.max(6, Math.min(96, Math.round(current + delta)))
    applyDocxRunEdit(run.paragraphIndex, run.runIndex, { fontSize: next })
  }

  const runDocxAiRevision = async (scope: number | null): Promise<void> => {
    if (!officeBytes || !docxSeed || docxAiLoading) return
    const instruction =
      docxAiInstruction.trim() || '请在保持原意的前提下润色文字，修正错别字与标点。'
    setDocxAiError('')
    setDocxAiLoading(true)
    try {
      let payloadBytes: Uint8Array = officeBytes
      if (scope !== null) {
        const paragraphText = docxSeed.paragraphs[scope] ?? ''
        if (!paragraphText.trim()) {
          setDocxAiError('当前段落没有可修订的文字')
          return
        }
        // 只把选中的这一段做成临时文档发给修订服务，结果只回写该段，不动其他段落。
        const isolated = await patchDocxParagraphTexts(officeBytes, docxSeed.original, paragraphText)
        if (!isolated.bytes) {
          setDocxAiError('无法准备选中段落的修订内容')
          return
        }
        payloadBytes = isolated.bytes
      }
      const dir = FileSystem.cacheDirectory
      const uri = dir ? `${dir}ai-revise-${Date.now()}.docx` : ''
      if (!uri) throw new Error('无法访问临时目录')
      const buffer = payloadBytes.buffer.slice(
        payloadBytes.byteOffset,
        payloadBytes.byteOffset + payloadBytes.byteLength,
      ) as ArrayBuffer
      await FileSystem.writeAsStringAsync(uri, arrayBufferToBase64(buffer), {
        encoding: FileSystem.EncodingType.Base64,
      })
      try {
        const form = new FormData()
        form.append('instruction', instruction)
        form.append('file', {
          uri,
          name: 'revision.docx',
          type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        } as unknown as Blob)
        const res = await reviseOfficeDocument(form, new AbortController().signal)
        const payload = (await res.json().catch(() => null)) as {
          code?: number
          data?: { originalText?: string; revisedText?: string }
          message?: string
          error?: string
        } | null
        if (
          !res.ok ||
          !payload ||
          payload.code !== 0 ||
          typeof payload.data?.originalText !== 'string' ||
          typeof payload.data?.revisedText !== 'string'
        ) {
          throw new Error(payload?.message || payload?.error || `修订服务返回异常（${res.status}）`)
        }
        const diff = computeHunkDiff(payload.data.originalText, payload.data.revisedText)
        setDocxAiResult({
          scope,
          originalText: payload.data.originalText,
          diff,
          accepted: new Set(diff.hunks.map((hunk) => hunk.id)),
        })
      } finally {
        try {
          await FileSystem.deleteAsync(uri, { idempotent: true })
        } catch {
          // 临时文件清理失败不影响修订结果
        }
      }
    } catch (e) {
      setDocxAiError(e instanceof Error ? e.message : 'AI 修订失败，请稍后重试')
    } finally {
      setDocxAiLoading(false)
    }
  }

  const toggleDocxAiHunk = (hunkId: number): void => {
    setDocxAiResult((current) => {
      if (!current) return current
      const next = new Set(current.accepted)
      if (next.has(hunkId)) next.delete(hunkId)
      else next.add(hunkId)
      return { ...current, accepted: next }
    })
  }

  const applyDocxAiResult = (): void => {
    if (!docxAiResult || !docxSeed) return
    const merged = buildPartialContent(
      docxAiResult.originalText,
      docxAiResult.diff.hunks,
      docxAiResult.accepted,
    )
    if (docxAiResult.scope === null) {
      const lines = merged.split('\n')
      if (lines.length !== docxSeed.paragraphs.length) {
        setDocxAiError('修订结果与当前文档段落数量不一致，请改用逐段修订')
        return
      }
      setDocxRunEdits(new Map())
      setDocxSeed((current) => (current ? { ...current, paragraphs: lines } : current))
    } else {
      const index = docxAiResult.scope
      const revised = merged.trim()
      setDocxRunEdits((current) => {
        let removed = false
        const next = new Map(current)
        for (const key of next.keys()) {
          if (key.startsWith(`${index}:`)) {
            next.delete(key)
            removed = true
          }
        }
        return removed ? next : current
      })
      setDocxSeed((current) =>
        current
          ? {
              ...current,
              paragraphs: current.paragraphs.map((item, i) => (i === index ? revised : item)),
            }
          : current,
      )
    }
    setDirty(true)
    setSaveHint('')
    setSaveError('')
    setDocxAiOpen(false)
    setDocxAiResult(null)
  }

  const buildNonDocxAiTargets = (): {
    lines: string[]
    apply: (nextLines: string[]) => string | null
  } | null => {
    if (mindnote) {
      const ids: string[] = []
      const lines: string[] = []
      const walk = (node: MindNoteDoc['root']): void => {
        ids.push(node.id)
        lines.push(node.text)
        node.children.forEach(walk)
      }
      walk(mindnote.root)
      return {
        lines,
        apply: (nextLines) => {
          if (nextLines.length !== ids.length) {
            return '修订结果条目数量与当前思维笔记节点不一致，请保持每个节点一行'
          }
          const textById = new Map<string, string>()
          ids.forEach((id, index) => textById.set(id, nextLines[index] ?? ''))
          const mapNode = (node: MindNoteDoc['root']): MindNoteDoc['root'] => ({
            ...node,
            text: textById.get(node.id) ?? node.text,
            children: node.children.map(mapNode),
          })
          setMindnote({ ...mindnote, root: mapNode(mindnote.root) })
          setDirty(true)
          setSaveHint('')
          setSaveError('')
          return null
        },
      }
    }
    if (board) {
      const elements = board.elements.filter((item) => item.text.trim())
      const connectors = (board.connectors ?? []).filter((item) => (item.label ?? '').trim())
      const lines = [
        ...elements.map((item) => item.text),
        ...connectors.map((item) => item.label ?? ''),
      ]
      return {
        lines,
        apply: (nextLines) => {
          if (nextLines.length !== lines.length) {
            return '修订结果条目数量与当前画板文字块不一致，请保持每个文字块一行'
          }
          const values = new Map<string, string>()
          elements.forEach((item, index) => values.set(`e:${item.id}`, nextLines[index] ?? ''))
          connectors.forEach((item, index) =>
            values.set(`c:${item.id}`, nextLines[elements.length + index] ?? ''),
          )
          const nextBoard = {
            ...board,
            elements: board.elements.map((item) => {
              const nextText = values.get(`e:${item.id}`)
              return nextText !== undefined ? { ...item, text: nextText } : item
            }),
            ...(board.connectors
              ? {
                  connectors: board.connectors.map((item) => {
                    const nextLabel = values.get(`c:${item.id}`)
                    return nextLabel !== undefined ? { ...item, label: nextLabel } : item
                  }),
                }
              : {}),
          }
          setBoard(nextBoard)
          setDirty(true)
          setSaveHint('')
          setSaveError('')
          return null
        },
      }
    }
    if (bitable) {
      const targets: Array<{ tableId: string; recordId: string; fieldId: string; text: string }> =
        []
      for (const table of bitable.tables) {
        const textFields = table.fields.filter((field) => field.type === 'text')
        for (const record of table.records) {
          for (const field of textFields) {
            const value = record.cells[field.id]
            if (typeof value === 'string' && value.trim()) {
              targets.push({
                tableId: table.id,
                recordId: record.id,
                fieldId: field.id,
                text: value,
              })
            }
          }
        }
      }
      const lines = targets.map((item) => item.text)
      return {
        lines,
        apply: (nextLines) => {
          if (nextLines.length !== targets.length) {
            return '修订结果条目数量与当前多维表格单元格不一致，请保持每个单元格一行'
          }
          const updates = new Map<string, string>()
          targets.forEach((item, index) =>
            updates.set(
              `${item.tableId}\u0000${item.recordId}\u0000${item.fieldId}`,
              nextLines[index] ?? '',
            ),
          )
          const nextBitable = {
            ...bitable,
            tables: bitable.tables.map((table) => ({
              ...table,
              records: table.records.map((record) => {
                let changed = false
                const cells = { ...record.cells }
                for (const field of table.fields) {
                  const key = `${table.id}\u0000${record.id}\u0000${field.id}`
                  if (!updates.has(key)) continue
                  const nextValue = updates.get(key)!
                  if (cells[field.id] !== nextValue) {
                    cells[field.id] = nextValue
                    changed = true
                  }
                }
                return changed ? { ...record, cells } : record
              }),
            })),
          }
          setBitable(nextBitable)
          setDirty(true)
          setSaveHint('')
          setSaveError('')
          return null
        },
      }
    }
    if (xlsxSeed) {
      const targets: Array<{
        sheetName: string
        sheetIndex: number
        row: number
        col: number
        text: string
      }> = []
      xlsxSeed.sheets.forEach((sheet, sheetIndex) => {
        sheet.rows.forEach((row, rowIndex) => {
          row.forEach((cell, colIndex) => {
            const trimmed = cell.trim()
            if (!trimmed || trimmed.startsWith('=') || /^-?\d+(?:\.\d+)?$/.test(trimmed)) return
            targets.push({
              sheetName: sheet.name,
              sheetIndex,
              row: rowIndex,
              col: colIndex,
              text: cell,
            })
          })
        })
      })
      const lines = targets.map((item) => item.text)
      return {
        lines,
        apply: (nextLines) => {
          if (nextLines.length !== targets.length) {
            return '修订结果条目数量与当前表格文本单元格不一致，请保持每个单元格一行'
          }
          const updates = new Map<string, string>()
          targets.forEach((item, index) => {
            const nextText = nextLines[index] ?? ''
            if (nextText !== item.text) {
              updates.set(`${item.sheetIndex}:${item.row}:${item.col}`, nextText)
            }
          })
          if (updates.size === 0) return null
          setXlsxSeed({
            ...xlsxSeed,
            sheets: xlsxSeed.sheets.map((sheet, sheetIndex) => {
              let sheetChanged = false
              const rows = sheet.rows.map((row, rowIndex) => {
                let rowChanged = false
                const nextRow = row.map((cell, colIndex) => {
                  const key = `${sheetIndex}:${rowIndex}:${colIndex}`
                  if (!updates.has(key)) return cell
                  rowChanged = true
                  return updates.get(key)!
                })
                if (rowChanged) sheetChanged = true
                return rowChanged ? nextRow : row
              })
              return sheetChanged ? { ...sheet, rows } : sheet
            }),
          })
          setXlsxEdits((current) => {
            const next = new Map(current)
            for (const item of targets) {
              const key = `${item.sheetIndex}:${item.row}:${item.col}`
              if (!updates.has(key)) continue
              const ref = xlsxCellRef(item.row, item.col)
              next.set(`${item.sheetName}!${ref}`, {
                sheet: item.sheetName,
                ref,
                kind: 'string',
                value: updates.get(key)!,
              })
            }
            return next
          })
          setDirty(true)
          setSaveHint('')
          setSaveError('')
          return null
        },
      }
    }
    if (pptxSeed && pptxEditorSeed) {
      const targets: Array<{
        kind: 'block' | 'cell'
        slideIndex: number
        sourceIndex: number
        row?: number
        col?: number
        text: string
      }> = []
      for (const slide of pptxSeed.slides) {
        for (const block of slide.blocks) {
          if (block.text.trim()) {
            targets.push({
              kind: 'block',
              slideIndex: slide.slideIndex,
              sourceIndex: block.sourceIndex,
              text: block.text,
            })
          }
        }
        for (const table of slide.tables) {
          for (const cell of table.cells) {
            if (cell.text.trim()) {
              targets.push({
                kind: 'cell',
                slideIndex: slide.slideIndex,
                sourceIndex: table.sourceIndex,
                row: cell.row,
                col: cell.col,
                text: cell.text,
              })
            }
          }
        }
      }
      const lines = targets.map((item) => item.text)
      return {
        lines,
        apply: (nextLines) => {
          if (nextLines.length !== targets.length) {
            return '修订结果条目数量与当前演示文稿文本块不一致，请保持每个文本块一行'
          }
          const blockUpdates = new Map<string, string>()
          const cellUpdates = new Map<string, string>()
          targets.forEach((item, index) => {
            const nextText = nextLines[index] ?? ''
            if (nextText === item.text) return
            if (item.kind === 'block') {
              blockUpdates.set(`${item.slideIndex}:${item.sourceIndex}`, nextText)
            } else {
              cellUpdates.set(
                `${item.slideIndex}:${item.sourceIndex}:${item.row ?? 0}:${item.col ?? 0}`,
                nextText,
              )
            }
          })
          if (blockUpdates.size === 0 && cellUpdates.size === 0) return null
          setPptxEditorSeed((current) =>
            current
              ? {
                  ...current,
                  slides: current.slides.map((slide, slideIndex) => ({
                    ...slide,
                    blocks: slide.blocks.map((block) => {
                      const nextText = blockUpdates.get(`${slideIndex}:${block.sourceIndex}`)
                      return nextText !== undefined ? { ...block, text: nextText } : block
                    }),
                    tables: slide.tables.map((table) => ({
                      ...table,
                      cells: table.cells.map((cell) => {
                        const nextText = cellUpdates.get(
                          `${slideIndex}:${table.sourceIndex}:${cell.row}:${cell.col}`,
                        )
                        return nextText !== undefined ? { ...cell, text: nextText } : cell
                      }),
                    })),
                  })),
                }
              : current,
          )
          setPptxEdits((current) => {
            const next = new Map(current)
            for (const [key, text] of blockUpdates) {
              const [slideRaw, sourceRaw] = key.split(':')
              const slideIndex = Number(slideRaw)
              const sourceIndex = Number(sourceRaw)
              next.set(key, { slideIndex, sourceIndex, text })
            }
            return next
          })
          setPptxCellEdits((current) => {
            const next = new Map(current)
            for (const [key, text] of cellUpdates) {
              const [slideRaw, sourceRaw, rowRaw, colRaw] = key.split(':')
              const slideIndex = Number(slideRaw)
              const sourceIndex = Number(sourceRaw)
              const row = Number(rowRaw)
              const col = Number(colRaw)
              next.set(key, { slideIndex, sourceIndex, row, col, text })
            }
            return next
          })
          setDirty(true)
          setSaveHint('')
          setSaveError('')
          return null
        },
      }
    }
    return null
  }

  const saveDocx = useCallback(async () => {
    if (!docxSeed || !officeBytes) return
    const merged = docxSeed.paragraphs.join('\n')
    if (
      merged === docxSeed.original &&
      docxTableEdits.size === 0 &&
      docxAlignEdits.size === 0 &&
      docxMarkEdits.size === 0 &&
      docxTextStyleEdits.size === 0 &&
      docxRunEdits.size === 0 &&
      docxTableCellStyleEdits.size === 0
    ) {
      setDirty(false)
      return
    }
    let nextBytes: Uint8Array = officeBytes
    if (docxRunEdits.size > 0) {
      const patched = await patchDocxRichTextRuns(nextBytes, Array.from(docxRunEdits.values()))
      if (!patched.bytes) {
        setSaveError(
          patched.reason === 'invalid-style' ? '片段格式参数无效' : '文档片段格式写回失败',
        )
        return
      }
      nextBytes = patched.bytes
    }
    if (merged !== docxSeed.original) {
      const patched = await patchDocxParagraphTexts(nextBytes, docxSeed.original, merged)
      if (!patched.bytes) {
        setSaveError('文档写回失败')
        return
      }
      nextBytes = patched.bytes
    }
    if (docxTableEdits.size > 0 || docxTableCellStyleEdits.size > 0) {
      const tableIndexes = new Set<number>()
      for (const tableIndex of docxTableEdits.keys()) tableIndexes.add(tableIndex)
      for (const key of docxTableCellStyleEdits.keys()) {
        tableIndexes.add(Number(key.split(':')[0]))
      }
      const tables: DocxTableEdit[] = []
      for (const tableIndex of tableIndexes) {
        const baseTable = docxSeed.tables.find((item) => item.sourceIndex === tableIndex)
        if (!baseTable) continue
        const textEdit = docxTableEdits.get(tableIndex)
        const rows = textEdit?.rows ?? baseTable.rows
        const colCount = rows[0]?.length ?? 0
        let hasStyle = false
        const cellStyles: (DocxTableCellStyle | null | undefined)[][] = rows.map(() =>
          new Array<DocxTableCellStyle | null | undefined>(colCount).fill(undefined),
        )
        for (let r = 0; r < rows.length; r += 1) {
          for (let c = 0; c < colCount; c += 1) {
            const style = docxTableCellStyleEdits.get(`${tableIndex}:${r}:${c}`)
            if (style) {
              cellStyles[r]![c] = style
              hasStyle = true
            }
          }
        }
        tables.push({
          tableIndex,
          rows,
          ...(textEdit?.rowOrigins ? { rowOrigins: textEdit.rowOrigins } : {}),
          ...(textEdit?.colOrigins ? { colOrigins: textEdit.colOrigins } : {}),
          ...(textEdit?.tableAlign !== undefined ? { tableAlign: textEdit.tableAlign } : {}),
          ...(textEdit?.repeatHeader !== undefined ? { repeatHeader: textEdit.repeatHeader } : {}),
          ...(textEdit?.tableBorders !== undefined ? { tableBorders: textEdit.tableBorders } : {}),
          ...(textEdit?.cellPadding !== undefined ? { cellPadding: textEdit.cellPadding } : {}),
          ...(textEdit?.merges !== undefined ? { merges: textEdit.merges } : {}),
          ...(hasStyle ? { cellStyles } : {}),
        })
      }
      const patched = await patchDocxTables(nextBytes, { tables })
      if (!patched.bytes) {
        setSaveError('文档表格写回失败')
        return
      }
      nextBytes = patched.bytes
    }
    if (docxAlignEdits.size > 0) {
      const alignEdits: DocxParagraphAlignEdit[] = []
      let ordinal = -1
      for (let index = 0; index < docxSeed.paragraphs.length; index += 1) {
        if ((docxSeed.paragraphs[index] ?? '').trim().length === 0) continue
        ordinal += 1
        const align = docxAlignEdits.get(index)
        if (align === undefined) continue
        alignEdits.push({ paragraphIndex: ordinal, align: align === 'left' ? null : align })
      }
      if (alignEdits.length > 0) {
        const patched = await patchDocxParagraphAlignments(nextBytes, alignEdits)
        if (!patched.bytes) {
          setSaveError('文档段落对齐写回失败')
          return
        }
        nextBytes = patched.bytes
      }
    }
    if (docxMarkEdits.size > 0) {
      const markEdits: DocxParagraphMarkEdit[] = []
      let ordinal = -1
      for (let index = 0; index < docxSeed.paragraphs.length; index += 1) {
        if ((docxSeed.paragraphs[index] ?? '').trim().length === 0) continue
        ordinal += 1
        const marks = docxMarkEdits.get(index)
        if (!marks) continue
        markEdits.push({ paragraphIndex: ordinal, ...marks })
      }
      if (markEdits.length > 0) {
        const patched = await patchDocxParagraphMarks(nextBytes, markEdits)
        if (!patched.bytes) {
          setSaveError('文档文字格式写回失败')
          return
        }
        nextBytes = patched.bytes
      }
    }
    if (docxTextStyleEdits.size > 0) {
      const styleEdits: DocxParagraphTextStyleEdit[] = []
      let ordinal = -1
      for (let index = 0; index < docxSeed.paragraphs.length; index += 1) {
        if ((docxSeed.paragraphs[index] ?? '').trim().length === 0) continue
        ordinal += 1
        const style = docxTextStyleEdits.get(index)
        if (!style) continue
        styleEdits.push({ paragraphIndex: ordinal, ...style })
      }
      if (styleEdits.length > 0) {
        const patched = await patchDocxParagraphTextStyles(nextBytes, styleEdits)
        if (!patched.bytes) {
          setSaveError('文档字号字体写回失败')
          return
        }
        nextBytes = patched.bytes
      }
    }
    if (
      await saveBytes(
        nextBytes,
        '.docx',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      )
    ) {
      setOfficeBytes(nextBytes)
      setDocxSeed({
        original: merged,
        paragraphs: [...docxSeed.paragraphs],
        bodyParagraphIndexes: [...docxSeed.bodyParagraphIndexes],
        paragraphAligns: [...docxSeed.paragraphAligns],
        paragraphMarks: docxSeed.paragraphMarks.map((marks) => ({ ...marks })),
        paragraphTextStyles: docxSeed.paragraphTextStyles.map((style) => ({ ...style })),
        tables: docxSeed.tables,
      })
      setDocxTableEdits(new Map())
      setDocxAlignEdits(new Map())
      setDocxMarkEdits(new Map())
      setDocxTextStyleEdits(new Map())
      setDocxRunEdits(new Map())
      setDocxCustomColorDraft('')
      setDocxActiveCell(null)
      setDocxTableCellStyleEdits(new Map())
      const refreshedRunSeed = await extractDocxRichTextSeed(nextBytes)
      setDocxRunSeed(docxRunMapOf(refreshedRunSeed))
    }
  }, [
    docxSeed,
    officeBytes,
    docxTableEdits,
    docxAlignEdits,
    docxMarkEdits,
    docxTextStyleEdits,
    docxRunEdits,
    docxTableCellStyleEdits,
    saveBytes,
  ])

  const patchDocxTableCellStyle = (
    tableIndex: number,
    row: number,
    col: number,
    patch: Partial<DocxTableCellStyle>,
  ): void => {
    const table = docxSeed?.tables.find((item) => item.sourceIndex === tableIndex)
    if (!table) return
    const key = `${tableIndex}:${row}:${col}`
    const current = docxTableCellStyleEdits.get(key) ?? table.cellStyles[row]?.[col] ?? null
    const next: DocxTableCellStyle = { ...(current ?? {}), ...patch }
    setDocxTableCellStyleEdits((edits) => {
      const map = new Map(edits)
      map.set(key, next)
      return map
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const updateDocxTableCell = (
    sourceIndex: number,
    rowIndex: number,
    colIndex: number,
    text: string,
  ): void => {
    const table = docxSeed?.tables.find((item) => item.sourceIndex === sourceIndex)
    if (!table) return
    const rows = table.rows.map((row, r) =>
      r === rowIndex ? row.map((cell, c) => (c === colIndex ? text : cell)) : row,
    )
    setDirty(true)
    setSaveHint('')
    setSaveError('')
    setDocxSeed((current) =>
      current
        ? {
            ...current,
            tables: current.tables.map((item) =>
              item.sourceIndex === sourceIndex ? { ...item, rows } : item,
            ),
          }
        : current,
    )
    setDocxTableEdits((current) => {
      const next = new Map(current)
      const prev = next.get(sourceIndex)
      const nextEdit: DocxTableEdit = {
        ...(prev ?? { tableIndex: sourceIndex }),
        tableIndex: sourceIndex,
        rows,
      }
      next.set(sourceIndex, nextEdit)
      return next
    })
  }

  const docxTableRowsForEdit = (tableIndex: number): string[][] => {
    const edit = docxTableEdits.get(tableIndex)
    if (edit) return edit.rows.map((row) => [...row])
    const base = docxSeed?.tables.find((item) => item.sourceIndex === tableIndex)
    return base ? base.rows.map((row) => [...row]) : []
  }

  const docxTableOriginsForEdit = (
    tableIndex: number,
  ): { rowOrigins: (number | null)[]; colOrigins: (number | null)[] } => {
    const edit = docxTableEdits.get(tableIndex)
    const rows = docxTableRowsForEdit(tableIndex)
    const colCount = rows[0]?.length ?? 0
    return {
      rowOrigins: edit?.rowOrigins ? [...edit.rowOrigins] : rows.map((_, index) => index),
      colOrigins: edit?.colOrigins
        ? [...edit.colOrigins]
        : Array.from({ length: colCount }, (_, index) => index),
    }
  }

  const commitDocxTableStructure = (
    tableIndex: number,
    rows: string[][],
    rowOrigins: (number | null)[],
    colOrigins: (number | null)[],
  ): void => {
    setDocxTableEdits((current) => {
      const next = new Map(current)
      const prev = next.get(tableIndex) ?? { tableIndex }
      next.set(tableIndex, { ...prev, tableIndex, rows, rowOrigins, colOrigins })
      return next
    })
    setDocxActiveCell(null)
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const patchDocxTableLevel = (
    tableIndex: number,
    patch: {
      tableAlign?: DocxTableAlign | null
      repeatHeader?: boolean
      tableBorders?: DocxTableBorders | null
      cellPadding?: number | null
    },
  ): void => {
    const base = docxSeed?.tables.find((item) => item.sourceIndex === tableIndex)
    if (!base) return
    setDocxTableEdits((current) => {
      const next = new Map(current)
      const prev = next.get(tableIndex) ?? { tableIndex, rows: base.rows }
      next.set(tableIndex, { ...prev, ...patch })
      return next
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const docxTableEffectiveBorders = (tableIndex: number): DocxTableBorders | null => {
    const table = docxSeed?.tables.find((item) => item.sourceIndex === tableIndex)
    if (!table) return null
    const edit = docxTableEdits.get(tableIndex)
    return edit?.tableBorders !== undefined ? edit.tableBorders : table.tableBorders
  }

  const docxTableEffectivePadding = (tableIndex: number): number => {
    const table = docxSeed?.tables.find((item) => item.sourceIndex === tableIndex)
    if (!table) return 108
    const edit = docxTableEdits.get(tableIndex)
    return (edit?.cellPadding !== undefined ? edit.cellPadding : table.cellPadding) ?? 108
  }

  const toggleDocxTableBorders = (tableIndex: number): void => {
    const borders = docxTableEffectiveBorders(tableIndex)
    const allOn =
      borders !== null &&
      borders.top &&
      borders.right &&
      borders.bottom &&
      borders.left &&
      borders.insideH &&
      borders.insideV
    patchDocxTableLevel(tableIndex, {
      tableBorders: allOn
        ? null
        : { top: true, right: true, bottom: true, left: true, insideH: true, insideV: true },
    })
  }

  const adjustDocxTableCellPadding = (tableIndex: number, delta: number): void => {
    const base = docxTableEffectivePadding(tableIndex)
    const next = Math.max(0, Math.min(720, base + delta))
    patchDocxTableLevel(tableIndex, { cellPadding: next })
  }

  const migrateDocxCellStylesForRowDelete = (tableIndex: number, rowIndex: number): void => {
    setDocxTableCellStyleEdits((current) => {
      if (current.size === 0) return current
      const next = new Map<string, DocxTableCellStyle>()
      for (const [key, style] of current) {
        const [t, r, c] = key.split(':').map(Number)
        if (t !== tableIndex) {
          next.set(key, style)
          continue
        }
        if (r === rowIndex) continue
        next.set(`${t}:${r! > rowIndex ? r! - 1 : r}:${c}`, style)
      }
      return next
    })
  }

  const migrateDocxCellStylesForColDelete = (tableIndex: number, colIndex: number): void => {
    setDocxTableCellStyleEdits((current) => {
      if (current.size === 0) return current
      const next = new Map<string, DocxTableCellStyle>()
      for (const [key, style] of current) {
        const [t, r, c] = key.split(':').map(Number)
        if (t !== tableIndex) {
          next.set(key, style)
          continue
        }
        if (c === colIndex) continue
        next.set(`${t}:${r}:${c! > colIndex ? c! - 1 : c}`, style)
      }
      return next
    })
  }

  const docxTableEffectiveMerges = (tableIndex: number): readonly DocxTableMerge[] => {
    const table = docxSeed?.tables.find((item) => item.sourceIndex === tableIndex)
    if (!table) return []
    const edit = docxTableEdits.get(tableIndex)
    return edit?.merges !== undefined ? edit.merges : table.merges
  }

  const commitDocxTableMerges = (
    tableIndex: number,
    rows: string[][],
    merges: DocxTableMerge[],
  ): void => {
    const base = docxSeed?.tables.find((item) => item.sourceIndex === tableIndex)
    if (!base) return
    setDocxTableEdits((current) => {
      const next = new Map(current)
      const prev = next.get(tableIndex) ?? { tableIndex, rows: base.rows }
      next.set(tableIndex, { ...prev, tableIndex, rows, merges })
      return next
    })
    setDocxSeed((current) =>
      current
        ? {
            ...current,
            tables: current.tables.map((item) =>
              item.sourceIndex === tableIndex
                ? { ...item, rows: rows.map((row) => [...row]), merges }
                : item,
            ),
          }
        : current,
    )
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const mergeDocxTableCellRight = (tableIndex: number, row: number, col: number): void => {
    const table = docxSeed?.tables.find((item) => item.sourceIndex === tableIndex)
    if (!table) return
    const rows = docxTableRowsForEdit(tableIndex)
    const merges = [...docxTableEffectiveMerges(tableIndex)]
    const covering = merges.findIndex(
      (m) => row >= m.row && row < m.row + m.rowSpan && col >= m.col && col < m.col + m.colSpan,
    )
    let base: DocxTableMerge
    if (covering >= 0) {
      const found = merges[covering]!
      if (found.row !== row || found.col !== col) {
        setSaveError('请选中合并区域左上角单元格再合并')
        return
      }
      base = found
    } else {
      base = { row, col, rowSpan: 1, colSpan: 1 }
    }
    const targetCol = base.col + base.colSpan
    const colCount = rows[0]?.length ?? 0
    if (targetCol >= colCount) {
      setSaveError('右侧没有可合并的单元格')
      return
    }
    for (let r = base.row; r < base.row + base.rowSpan; r += 1) {
      const covered = merges.some(
        (m, i) =>
          i !== covering &&
          r >= m.row &&
          r < m.row + m.rowSpan &&
          targetCol >= m.col &&
          targetCol < m.col + m.colSpan,
      )
      if (covered) {
        setSaveError('相邻单元格已在其他合并区域中')
        return
      }
    }
    for (let r = base.row; r < base.row + base.rowSpan; r += 1) rows[r]![targetCol] = ''
    const nextMerge: DocxTableMerge = { ...base, colSpan: base.colSpan + 1 }
    if (covering >= 0) merges[covering] = nextMerge
    else merges.push(nextMerge)
    commitDocxTableMerges(tableIndex, rows, merges)
  }

  const mergeDocxTableCellDown = (tableIndex: number, row: number, col: number): void => {
    const table = docxSeed?.tables.find((item) => item.sourceIndex === tableIndex)
    if (!table) return
    const rows = docxTableRowsForEdit(tableIndex)
    const merges = [...docxTableEffectiveMerges(tableIndex)]
    const covering = merges.findIndex(
      (m) => row >= m.row && row < m.row + m.rowSpan && col >= m.col && col < m.col + m.colSpan,
    )
    let base: DocxTableMerge
    if (covering >= 0) {
      const found = merges[covering]!
      if (found.row !== row || found.col !== col) {
        setSaveError('请选中合并区域左上角单元格再合并')
        return
      }
      base = found
    } else {
      base = { row, col, rowSpan: 1, colSpan: 1 }
    }
    const targetRow = base.row + base.rowSpan
    if (targetRow >= rows.length) {
      setSaveError('下方没有可合并的单元格')
      return
    }
    for (let c = base.col; c < base.col + base.colSpan; c += 1) {
      const covered = merges.some(
        (m, i) =>
          i !== covering &&
          targetRow >= m.row &&
          targetRow < m.row + m.rowSpan &&
          c >= m.col &&
          c < m.col + m.colSpan,
      )
      if (covered) {
        setSaveError('相邻单元格已在其他合并区域中')
        return
      }
    }
    for (let c = base.col; c < base.col + base.colSpan; c += 1) rows[targetRow]![c] = ''
    const nextMerge: DocxTableMerge = { ...base, rowSpan: base.rowSpan + 1 }
    if (covering >= 0) merges[covering] = nextMerge
    else merges.push(nextMerge)
    commitDocxTableMerges(tableIndex, rows, merges)
  }

  const unmergeDocxTableCell = (tableIndex: number, row: number, col: number): void => {
    const merges = [...docxTableEffectiveMerges(tableIndex)]
    const idx = merges.findIndex(
      (m) => row >= m.row && row < m.row + m.rowSpan && col >= m.col && col < m.col + m.colSpan,
    )
    if (idx < 0) {
      setSaveError('当前单元格不在合并区域内')
      return
    }
    const rows = docxTableRowsForEdit(tableIndex)
    merges.splice(idx, 1)
    commitDocxTableMerges(tableIndex, rows, merges)
  }

  const addDocxTableRow = (tableIndex: number): void => {
    const table = docxSeed?.tables.find((item) => item.sourceIndex === tableIndex)
    if (!table) return
    const rows = docxTableRowsForEdit(tableIndex)
    const cols = rows[0]?.length ?? 0
    if (cols === 0) return
    const { rowOrigins, colOrigins } = docxTableOriginsForEdit(tableIndex)
    rows.push(new Array<string>(cols).fill(''))
    rowOrigins.push(null)
    commitDocxTableStructure(tableIndex, rows, rowOrigins, colOrigins)
  }

  const addDocxTableColumn = (tableIndex: number): void => {
    const table = docxSeed?.tables.find((item) => item.sourceIndex === tableIndex)
    if (!table) return
    const rows = docxTableRowsForEdit(tableIndex)
    if (rows.length === 0) return
    const { rowOrigins, colOrigins } = docxTableOriginsForEdit(tableIndex)
    for (const row of rows) row.push('')
    colOrigins.push(null)
    commitDocxTableStructure(tableIndex, rows, rowOrigins, colOrigins)
  }

  const deleteDocxTableRow = (tableIndex: number, rowIndex: number): void => {
    const rows = docxTableRowsForEdit(tableIndex)
    if (rows.length <= 1) {
      setSaveError('表格至少保留一行')
      return
    }
    const { rowOrigins, colOrigins } = docxTableOriginsForEdit(tableIndex)
    rows.splice(rowIndex, 1)
    rowOrigins.splice(rowIndex, 1)
    migrateDocxCellStylesForRowDelete(tableIndex, rowIndex)
    commitDocxTableStructure(tableIndex, rows, rowOrigins, colOrigins)
  }

  const deleteDocxTableColumn = (tableIndex: number, colIndex: number): void => {
    const rows = docxTableRowsForEdit(tableIndex)
    const cols = rows[0]?.length ?? 0
    if (cols <= 1) {
      setSaveError('表格至少保留一列')
      return
    }
    const { rowOrigins, colOrigins } = docxTableOriginsForEdit(tableIndex)
    for (const row of rows) row.splice(colIndex, 1)
    colOrigins.splice(colIndex, 1)
    migrateDocxCellStylesForColDelete(tableIndex, colIndex)
    commitDocxTableStructure(tableIndex, rows, rowOrigins, colOrigins)
  }

  const saveXlsx = useCallback(async () => {
    if (!xlsxSeed || !officeBytes) return
    const hasStructureChange =
      xlsxAddedSheets.length > 0 ||
      xlsxDeletedSheets.length > 0 ||
      xlsxRenames.size > 0 ||
      xlsxOrder !== null ||
      xlsxHiddenEdits.size > 0
    if (
      xlsxEdits.size === 0 &&
      xlsxStyleEdits.size === 0 &&
      xlsxMergeEdits.size === 0 &&
      xlsxSizeEdits.size === 0 &&
      xlsxFeatureEdits.size === 0 &&
      xlsxChartObjectOps.length === 0 &&
      !hasStructureChange
    ) {
      return
    }
    let nextBytes: Uint8Array = officeBytes
    if (hasStructureChange) {
      const patched = await patchXlsxSheetStructure(nextBytes, {
        ...(xlsxAddedSheets.length > 0 ? { add: xlsxAddedSheets } : {}),
        ...(xlsxDeletedSheets.length > 0 ? { delete: xlsxDeletedSheets } : {}),
        ...(xlsxRenames.size > 0
          ? {
              rename: Array.from(xlsxRenames.entries()).map(([to, from]) => ({ from, to })),
            }
          : {}),
        ...(xlsxOrder !== null ? { order: xlsxOrder } : {}),
        ...(xlsxHiddenEdits.size > 0 ? { hidden: Object.fromEntries(xlsxHiddenEdits) } : {}),
      })
      if (!patched.bytes) {
        setSaveError(
          patched.reason === 'invalid-sheet-name'
            ? '工作表名称不合法或重复'
            : patched.reason === 'last-sheet'
              ? '至少保留一张可见工作表'
              : '工作表结构写回失败',
        )
        return
      }
      nextBytes = patched.bytes
    }
    if (xlsxSizeEdits.size > 0) {
      const patched = await patchXlsxSheetSizes(nextBytes, Array.from(xlsxSizeEdits.values()))
      if (!patched.bytes) {
        setSaveError('冻结窗格写回失败')
        return
      }
      nextBytes = patched.bytes
    }
    if (xlsxFeatureEdits.size > 0) {
      const patched = await patchXlsxSheetFeatures(nextBytes, Array.from(xlsxFeatureEdits.values()))
      if (!patched.bytes) {
        setSaveError('隐藏行列写回失败')
        return
      }
      nextBytes = patched.bytes
    }
    if (xlsxEdits.size > 0) {
      const patched = await patchXlsxCells(nextBytes, Array.from(xlsxEdits.values()))
      if (!patched.bytes) {
        setSaveError('表格写回失败')
        return
      }
      nextBytes = patched.bytes
    }
    if (xlsxStyleEdits.size > 0) {
      const patched = await patchXlsxCellStyles(nextBytes, Array.from(xlsxStyleEdits.values()))
      if (!patched.bytes) {
        setSaveError('单元格样式写回失败')
        return
      }
      nextBytes = patched.bytes
    }
    if (xlsxMergeEdits.size > 0) {
      const patched = await patchXlsxMerges(nextBytes, Array.from(xlsxMergeEdits.values()))
      if (!patched.bytes) {
        setSaveError('合并单元格写回失败')
        return
      }
      nextBytes = patched.bytes
    }
    if (xlsxChartObjectOps.length > 0) {
      const patched = await patchXlsxChartObjects(nextBytes, xlsxChartObjectOps)
      if (!patched.bytes) {
        setSaveError(
          patched.reason === 'invalid-chart' ? '图表数据或类型无效' : '工作表图表对象写回失败',
        )
        return
      }
      nextBytes = patched.bytes
    }
    const recalculated = await recalculateXlsxFormulas(nextBytes)
    if (recalculated.bytes) nextBytes = recalculated.bytes
    if (
      await saveBytes(
        nextBytes,
        '.xlsx',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      )
    ) {
      setOfficeBytes(nextBytes)
      const refreshedSeed = await extractXlsxEditorSeed(nextBytes)
      if (refreshedSeed.sheets.length > 0) setXlsxSeed(refreshedSeed)
      const refreshedChartSeed = await extractXlsxChartSeed(nextBytes)
      const nextChartMap = new Map<string, XlsxChartInfo[]>()
      for (const sheet of refreshedChartSeed.sheets) {
        nextChartMap.set(sheet.name, [...sheet.charts])
      }
      setXlsxChartSeed(nextChartMap)
      setXlsxChartObjectOps([])
      setXlsxEdits(new Map())
      setXlsxAddedSheets([])
      setXlsxDeletedSheets([])
      setXlsxRenames(new Map())
      setXlsxOrder(null)
      setXlsxHiddenEdits(new Map())
      setXlsxStyleEdits(new Map())
      setXlsxMergeEdits(new Map())
      setXlsxMergeAnchor(null)
      setXlsxSizeEdits(new Map())
      setXlsxFeatureEdits(new Map())
      setXlsxValidationDraft('')
      setXlsxNumberRangeDraft('')
      setXlsxTextLengthDraft('')
      setXlsxConditionDraft('')
      setXlsxHyperlinkDraft('')
      setXlsxSparklineDraft('')
    }
  }, [
    xlsxSeed,
    officeBytes,
    xlsxEdits,
    xlsxAddedSheets,
    xlsxDeletedSheets,
    xlsxRenames,
    xlsxOrder,
    xlsxHiddenEdits,
    xlsxStyleEdits,
    xlsxMergeEdits,
    xlsxSizeEdits,
    xlsxFeatureEdits,
    xlsxChartObjectOps,
    saveBytes,
  ])

  const recalcXlsxFormulasNow = async (): Promise<void> => {
    if (!xlsxSeed || !officeBytes || saving) return
    if (dirty) {
      setSaveError('请先保存当前修改，再重算公式')
      return
    }
    setSaving(true)
    setSaveError('')
    try {
      const result = await recalculateXlsxFormulas(officeBytes)
      if (!result.bytes) {
        setSaveError('公式重算失败')
        return
      }
      const saved = await saveBytes(
        result.bytes,
        '.xlsx',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      )
      if (!saved) return
      setOfficeBytes(result.bytes)
      const refreshed = await extractXlsxEditorSeed(result.bytes)
      if (refreshed.sheets.length > 0) setXlsxSeed(refreshed)
      setSaveHint(
        `公式重算完成：共 ${result.formulaCells ?? 0} 个公式，更新 ${result.updatedCells ?? 0} 个单元格${
          (result.errors?.length ?? 0) > 0 ? `，${result.errors!.length} 个错误` : ''
        }`,
      )
    } finally {
      setSaving(false)
    }
  }

  const createXlsxPivotNow = async (): Promise<void> => {
    const sheet = xlsxSeed?.sheets[xlsxSheetIndex]
    if (!sheet || !officeBytes || saving) return
    if (dirty) {
      setSaveError('请先保存当前修改，再生成透视汇总')
      return
    }
    setSaving(true)
    setSaveError('')
    try {
      if (xlsxPivotRowField === xlsxPivotValueField) {
        setSaveError('分组列和数值列不能相同')
        return
      }
      const result = await createXlsxPivotTable(officeBytes, {
        sourceSheet: sheet.name,
        rowField: xlsxPivotRowField,
        ...(xlsxPivotSecondRowField !== null
          ? { rowFields: [xlsxPivotRowField, xlsxPivotSecondRowField] }
          : {}),
        valueField: xlsxPivotValueField,
        aggregate: xlsxPivotAggregate,
        ...(xlsxPivotSecondValueField !== null
          ? {
              valueFields: [
                { field: xlsxPivotValueField, aggregate: xlsxPivotAggregate },
                { field: xlsxPivotSecondValueField, aggregate: 'average' as const },
              ],
            }
          : {}),
        style: xlsxPivotStyle,
        ...(xlsxPivotRowFilter !== '全部' ? { rowFilter: xlsxPivotRowFilter } : {}),
        styleOptions: {
          rowStripes: xlsxPivotRowStripes,
          colStripes: xlsxPivotColStripes,
          lastColumn: xlsxPivotLastColumn,
        },
        targetSheet: '透视分析',
        name: `${sheet.name}透视表`,
      })
      if (!result.bytes) {
        setSaveError(
          result.reason === 'invalid-sheet' ? '当前工作表不存在' : '当前工作表没有可汇总的数据',
        )
        return
      }
      const saved = await saveBytes(
        result.bytes,
        '.xlsx',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      )
      if (!saved) return
      setOfficeBytes(result.bytes)
      const refreshed = await extractXlsxEditorSeed(result.bytes)
      if (refreshed.sheets.length > 0) {
        setXlsxSeed(refreshed)
        const index = refreshed.sheets.findIndex((item) => item.name === result.targetSheet)
        if (index >= 0) setXlsxSheetIndex(index)
      }
      setSaveHint(
        `已生成「${result.targetSheet ?? '透视分析'}」真实数据透视表（${result.groups ?? 0} 个分组）`,
      )
    } finally {
      setSaving(false)
    }
  }

  const addXlsxChart = (): void => {
    const sheet = xlsxSeed?.sheets[xlsxSheetIndex]
    if (!sheet) return
    const rows = sheet.rows.filter((row) => row.some((cell) => cell.trim() !== ''))
    const bodyRows = rows.length > 1 ? rows.slice(1) : rows
    const categories: string[] = []
    const values: number[] = []
    for (let index = 0; index < Math.min(bodyRows.length, 6); index += 1) {
      const row = bodyRows[index]!
      const first = row[0]?.trim() ?? ''
      categories.push(first || `第 ${index + 1} 项`)
      let numeric = 0
      for (const cell of row.slice(1)) {
        const trimmed = cell.trim()
        if (trimmed !== '' && Number.isFinite(Number(trimmed))) {
          numeric = Number(trimmed)
          break
        }
      }
      values.push(numeric)
    }
    const data: PptxChartData =
      categories.length > 0
        ? {
            chartType: 'bar',
            title: `${sheet.name}图表`,
            categories,
            series: [{ name: '数值', values }],
          }
        : {
            chartType: 'bar',
            title: `${sheet.name}图表`,
            categories: ['一', '二', '三'],
            series: [{ name: '数值', values: [10, 20, 30] }],
          }
    setXlsxChartObjectOps((current) => [...current, { kind: 'add', sheet: sheet.name, data }])
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const cycleXlsxChartType = (
    sheetName: string,
    chartIndex: number,
    currentType: PptxChartData['chartType'],
  ): void => {
    const types: PptxChartData['chartType'][] = ['bar', 'line', 'pie', 'area', 'doughnut', 'radar']
    const index = types.indexOf(currentType)
    const next = types[(index + 1) % types.length]!
    setXlsxChartObjectOps((current) => [
      ...current,
      { kind: 'update', sheet: sheetName, chartIndex, chartType: next },
    ])
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const removeXlsxChart = (sheetName: string, chartIndex: number): void => {
    setXlsxChartObjectOps((current) => [
      ...current,
      { kind: 'remove', sheet: sheetName, chartIndex },
    ])
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const updateXlsxCell = (
    sheetIndex: number,
    rowIndex: number,
    colIndex: number,
    value: string,
  ): void => {
    const sheet = xlsxSeed?.sheets[sheetIndex]
    if (!sheet) return
    setDirty(true)
    setSaveHint('')
    setSaveError('')
    setXlsxSeed((current) => {
      if (!current) return current
      const target = current.sheets[sheetIndex]
      if (!target) return current
      const rows = target.rows.map((row, r) =>
        r === rowIndex ? row.map((cell, c) => (c === colIndex ? value : cell)) : row,
      )
      return {
        ...current,
        sheets: current.sheets.map((item, i) => (i === sheetIndex ? { ...item, rows } : item)),
      }
    })
    const ref = xlsxCellRef(rowIndex, colIndex)
    setXlsxEdits((current) => {
      const next = new Map(current)
      next.set(`${sheet.name}!${ref}`, { sheet: sheet.name, ref, ...classifyCellInput(value) })
      return next
    })
  }

  const addXlsxSheet = (): void => {
    if (!xlsxSeed) return
    const taken = new Set([...xlsxSeed.sheets.map((item) => item.name), ...xlsxDeletedSheets])
    let seq = xlsxSeed.sheets.length + 1
    while (taken.has(`工作表${seq}`)) seq += 1
    const name = `工作表${seq}`
    setXlsxSeed({
      ...xlsxSeed,
      sheets: [
        ...xlsxSeed.sheets,
        {
          name,
          rows: Array.from({ length: 8 }, () => Array.from({ length: 4 }, () => '')),
        },
      ],
    })
    setXlsxSheetIndex(xlsxSeed.sheets.length)
    setXlsxAddedSheets((current) => [...current, name])
    setXlsxOrder((current) => (current ? [...current, name] : current))
    setXlsxRenameDraft(null)
    setXlsxActiveCell(null)
    setXlsxMergeAnchor(null)
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const deleteXlsxSheet = (name: string): void => {
    if (!xlsxSeed || xlsxSeed.sheets.length <= 1) return
    const index = xlsxSeed.sheets.findIndex((item) => item.name === name)
    if (index < 0) return
    const confirmDelete = (): void => {
      const remaining = xlsxSeed.sheets.filter((item) => item.name !== name)
      setXlsxSeed({ ...xlsxSeed, sheets: remaining })
      setXlsxSheetIndex((current) => {
        if (current > index) return current - 1
        if (current === index) return Math.min(index, remaining.length - 1)
        return current
      })
      setXlsxEdits((current) => {
        const next = new Map<string, XlsxCellEdit>()
        for (const [key, value] of current) {
          if (value.sheet !== name) next.set(key, value)
        }
        return next
      })
      setXlsxRenameDraft(null)
      setXlsxActiveCell(null)
      setXlsxMergeAnchor(null)
      setXlsxStyleEdits((current) => {
        let changed = false
        const next = new Map<string, XlsxCellStyleEdit>()
        for (const [key, value] of current) {
          if (value.sheet === name) changed = true
          else next.set(key, value)
        }
        return changed ? next : current
      })
      setXlsxMergeEdits((current) => {
        if (!current.has(name)) return current
        const next = new Map(current)
        next.delete(name)
        return next
      })
      setXlsxSizeEdits((current) => {
        if (!current.has(name)) return current
        const next = new Map(current)
        next.delete(name)
        return next
      })
      setXlsxFeatureEdits((current) => {
        if (!current.has(name)) return current
        const next = new Map(current)
        next.delete(name)
        return next
      })
      if (xlsxAddedSheets.includes(name)) {
        setXlsxAddedSheets((current) => current.filter((item) => item !== name))
      } else {
        const originName = xlsxRenames.get(name) ?? name
        setXlsxRenames((current) => {
          const next = new Map(current)
          next.delete(name)
          return next
        })
        setXlsxDeletedSheets((current) => [...current, originName])
      }
      setXlsxOrder((current) => (current ? current.filter((item) => item !== name) : current))
      setXlsxHiddenEdits((current) => {
        if (!current.has(name)) return current
        const next = new Map(current)
        next.delete(name)
        return next
      })
      setDirty(true)
      setSaveHint('')
      setSaveError('')
    }
    appAlert('删除工作表', `确定删除「${name}」吗？保存后生效。`, [
      { text: '取消', style: 'cancel' },
      { text: '删除', style: 'destructive', onPress: confirmDelete },
    ])
  }

  const renameXlsxSheet = (oldName: string, rawNewName: string): boolean => {
    if (!xlsxSeed) return false
    const newName = rawNewName.trim()
    if (!newName) {
      setSaveError('工作表名称不能为空')
      return false
    }
    if (/[\\/:*?[\]]/.test(newName)) {
      setSaveError('工作表名称不能包含 \\ / : * ? [ ]')
      return false
    }
    if (newName.length > 31) {
      setSaveError('工作表名称不能超过 31 个字符')
      return false
    }
    if (newName === oldName) return true
    if (
      xlsxSeed.sheets.some(
        (item) => item.name !== oldName && item.name.toLowerCase() === newName.toLowerCase(),
      )
    ) {
      setSaveError('已存在同名工作表')
      return false
    }
    if (!xlsxSeed.sheets.some((item) => item.name === oldName)) return false
    setXlsxSeed({
      ...xlsxSeed,
      sheets: xlsxSeed.sheets.map((item) =>
        item.name === oldName ? { ...item, name: newName } : item,
      ),
    })
    setXlsxEdits((current) => {
      const next = new Map<string, XlsxCellEdit>()
      for (const [key, value] of current) {
        if (value.sheet === oldName) {
          const ref = key.slice(oldName.length + 1)
          next.set(`${newName}!${ref}`, { ...value, sheet: newName })
        } else {
          next.set(key, value)
        }
      }
      return next
    })
    setXlsxStyleEdits((current) => {
      let changed = false
      const next = new Map<string, XlsxCellStyleEdit>()
      for (const [key, value] of current) {
        if (value.sheet === oldName) {
          changed = true
          const ref = key.slice(oldName.length + 1)
          next.set(`${newName}!${ref}`, { ...value, sheet: newName })
        } else {
          next.set(key, value)
        }
      }
      return changed ? next : current
    })
    setXlsxMergeEdits((current) => {
      if (!current.has(oldName)) return current
      const existing = current.get(oldName)!
      const next = new Map(current)
      next.delete(oldName)
      next.set(newName, { ...existing, sheet: newName })
      return next
    })
    setXlsxSizeEdits((current) => {
      if (!current.has(oldName)) return current
      const existing = current.get(oldName)!
      const next = new Map(current)
      next.delete(oldName)
      next.set(newName, { ...existing, sheet: newName })
      return next
    })
    setXlsxFeatureEdits((current) => {
      if (!current.has(oldName)) return current
      const existing = current.get(oldName)!
      const next = new Map(current)
      next.delete(oldName)
      next.set(newName, { ...existing, sheet: newName })
      return next
    })
    if (xlsxAddedSheets.includes(oldName)) {
      setXlsxAddedSheets((current) => current.map((item) => (item === oldName ? newName : item)))
    } else {
      setXlsxRenames((current) => {
        const next = new Map(current)
        let origin = oldName
        for (const [to, from] of current) {
          if (to === oldName) {
            origin = from
            next.delete(to)
            break
          }
        }
        next.set(newName, origin)
        return next
      })
    }
    setXlsxOrder((current) =>
      current ? current.map((item) => (item === oldName ? newName : item)) : current,
    )
    setXlsxHiddenEdits((current) => {
      if (!current.has(oldName)) return current
      const next = new Map(current)
      const flag = next.get(oldName) ?? false
      next.delete(oldName)
      next.set(newName, flag)
      return next
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
    return true
  }

  const moveXlsxSheet = (from: number, to: number): void => {
    if (!xlsxSeed) return
    if (from < 0 || from >= xlsxSeed.sheets.length || to < 0 || to >= xlsxSeed.sheets.length) {
      return
    }
    const next = [...xlsxSeed.sheets]
    const moved = next.splice(from, 1)[0]
    if (!moved) return
    next.splice(to, 0, moved)
    setXlsxSeed({ ...xlsxSeed, sheets: next })
    setXlsxOrder(next.map((item) => item.name))
    setXlsxSheetIndex(to)
    setXlsxRenameDraft(null)
    setXlsxActiveCell(null)
    setXlsxMergeAnchor(null)
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const toggleXlsxSheetHidden = (name: string): void => {
    if (!xlsxSeed) return
    const target = xlsxSeed.sheets.find((item) => item.name === name)
    if (!target) return
    const nextHidden = !target.hidden
    if (nextHidden) {
      const visibleCount = xlsxSeed.sheets.filter((item) => !item.hidden).length
      if (visibleCount <= 1) {
        setSaveError('至少保留一张可见工作表')
        return
      }
    }
    setXlsxSeed({
      ...xlsxSeed,
      sheets: xlsxSeed.sheets.map((item) =>
        item.name === name ? { ...item, hidden: nextHidden } : item,
      ),
    })
    setXlsxHiddenEdits((current) => {
      const next = new Map(current)
      next.set(name, nextHidden)
      return next
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const mergeXlsxSelection = (): void => {
    const sheet = xlsxSeed?.sheets[xlsxSheetIndex]
    if (!sheet || !xlsxMergeAnchor || !xlsxActiveCell) return
    const top = Math.min(xlsxMergeAnchor.row, xlsxActiveCell.row)
    const bottom = Math.max(xlsxMergeAnchor.row, xlsxActiveCell.row)
    const left = Math.min(xlsxMergeAnchor.col, xlsxActiveCell.col)
    const right = Math.max(xlsxMergeAnchor.col, xlsxActiveCell.col)
    if (top === bottom && left === right) {
      setSaveError('合并区域至少需要两个单元格')
      return
    }
    const range = `${xlsxCellRef(top, left)}:${xlsxCellRef(bottom, right)}`
    const existing = sheet.merges ?? []
    const overlaps = existing.some((item) => {
      const rect = parseXlsxMergeRange(item)
      if (!rect) return false
      return !(bottom < rect.top || top > rect.bottom || right < rect.left || left > rect.right)
    })
    if (overlaps) {
      setSaveError('所选区域与已有合并区域重叠')
      return
    }
    const merges = [...existing, range]
    setXlsxSeed({
      ...xlsxSeed,
      sheets: xlsxSeed.sheets.map((item, i) => (i === xlsxSheetIndex ? { ...item, merges } : item)),
    })
    setXlsxMergeEdits((current) => {
      const next = new Map(current)
      next.set(sheet.name, { sheet: sheet.name, merges })
      return next
    })
    setXlsxMergeAnchor(null)
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const removeXlsxMerge = (range: string): void => {
    const sheet = xlsxSeed?.sheets[xlsxSheetIndex]
    if (!sheet) return
    const merges = (sheet.merges ?? []).filter((item) => item !== range)
    setXlsxSeed({
      ...xlsxSeed,
      sheets: xlsxSeed.sheets.map((item, i) => (i === xlsxSheetIndex ? { ...item, merges } : item)),
    })
    setXlsxMergeEdits((current) => {
      const next = new Map(current)
      next.set(sheet.name, { sheet: sheet.name, merges })
      return next
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const applyXlsxSheetSize = (next: {
    colWidths: Record<number, number>
    rowHeights: Record<number, number>
    frozenRows: number
    frozenCols: number
    autoFilter: string | null
  }): void => {
    const sheet = xlsxSeed?.sheets[xlsxSheetIndex]
    if (!sheet) return
    const edit: XlsxSheetSizeEdit = {
      sheet: sheet.name,
      colWidths: { ...next.colWidths },
      rowHeights: { ...next.rowHeights },
      frozenRows: next.frozenRows,
      frozenCols: next.frozenCols,
      autoFilter: next.autoFilter,
    }
    setXlsxSeed({
      ...xlsxSeed,
      sheets: xlsxSeed.sheets.map((item, i) =>
        i === xlsxSheetIndex
          ? {
              ...item,
              colWidths: next.colWidths,
              rowHeights: next.rowHeights,
              frozenRows: next.frozenRows,
              frozenCols: next.frozenCols,
              autoFilter: next.autoFilter ?? undefined,
            }
          : item,
      ),
    })
    setXlsxSizeEdits((current) => {
      const nextEdits = new Map(current)
      nextEdits.set(sheet.name, edit)
      return nextEdits
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const toggleXlsxFrozen = (axis: 'row' | 'col'): void => {
    const sheet = xlsxSeed?.sheets[xlsxSheetIndex]
    if (!sheet) return
    applyXlsxSheetSize({
      colWidths: { ...(sheet.colWidths ?? {}) },
      rowHeights: { ...(sheet.rowHeights ?? {}) },
      frozenRows: axis === 'row' ? ((sheet.frozenRows ?? 0) > 0 ? 0 : 1) : (sheet.frozenRows ?? 0),
      frozenCols: axis === 'col' ? ((sheet.frozenCols ?? 0) > 0 ? 0 : 1) : (sheet.frozenCols ?? 0),
      autoFilter: sheet.autoFilter ?? null,
    })
  }

  const toggleXlsxAutoFilter = (): void => {
    const sheet = xlsxSeed?.sheets[xlsxSheetIndex]
    if (!sheet) return
    let nextAutoFilter: string | null = null
    if (!sheet.autoFilter) {
      const width = sheet.rows[0]?.length ?? 0
      if (sheet.rows.length === 0 || width === 0) {
        setSaveError('当前工作表没有数据，无法开启筛选')
        return
      }
      nextAutoFilter = `A1:${xlsxCellRef(sheet.rows.length - 1, width - 1)}`
    }
    applyXlsxSheetSize({
      colWidths: { ...(sheet.colWidths ?? {}) },
      rowHeights: { ...(sheet.rowHeights ?? {}) },
      frozenRows: sheet.frozenRows ?? 0,
      frozenCols: sheet.frozenCols ?? 0,
      autoFilter: nextAutoFilter,
    })
  }

  const adjustXlsxColumnWidth = (col: number, delta: number): void => {
    const sheet = xlsxSeed?.sheets[xlsxSheetIndex]
    if (!sheet) return
    const colWidths = { ...(sheet.colWidths ?? {}) }
    const current = colWidths[col] ?? DEFAULT_XLSX_COL_WIDTH
    colWidths[col] = Math.max(24, Math.min(600, current + delta))
    applyXlsxSheetSize({
      colWidths,
      rowHeights: { ...(sheet.rowHeights ?? {}) },
      frozenRows: sheet.frozenRows ?? 0,
      frozenCols: sheet.frozenCols ?? 0,
      autoFilter: sheet.autoFilter ?? null,
    })
  }

  const adjustXlsxRowHeight = (row: number, delta: number): void => {
    const sheet = xlsxSeed?.sheets[xlsxSheetIndex]
    if (!sheet) return
    const rowNumber = row + 1
    const rowHeights = { ...(sheet.rowHeights ?? {}) }
    const current = rowHeights[rowNumber] ?? DEFAULT_XLSX_ROW_HEIGHT
    rowHeights[rowNumber] = Math.max(12, Math.min(400, current + delta))
    applyXlsxSheetSize({
      colWidths: { ...(sheet.colWidths ?? {}) },
      rowHeights,
      frozenRows: sheet.frozenRows ?? 0,
      frozenCols: sheet.frozenCols ?? 0,
      autoFilter: sheet.autoFilter ?? null,
    })
  }

  const applyXlsxSheetFeature = (next: {
    hiddenRows?: number[]
    hiddenCols?: number[]
    protected?: boolean
    tabColor?: string | null
    dataValidations?: XlsxDataValidationRule[]
    conditionalFormats?: XlsxConditionalRule[]
    hyperlinks?: Readonly<Record<string, string>>
    sparklines?: XlsxSparklineRule[]
  }): void => {
    const sheet = xlsxSeed?.sheets[xlsxSheetIndex]
    if (!sheet) return
    const merged = {
      hiddenRows: next.hiddenRows ?? [...(sheet.hiddenRows ?? [])],
      hiddenCols: next.hiddenCols ?? [...(sheet.hiddenCols ?? [])],
      protected: next.protected ?? sheet.protected === true,
      tabColor: next.tabColor === undefined ? (sheet.tabColor ?? null) : next.tabColor,
      dataValidations: next.dataValidations ?? [...(sheet.dataValidations ?? [])],
      conditionalFormats: next.conditionalFormats ?? [...(sheet.conditionalFormats ?? [])],
      hyperlinks: next.hyperlinks ?? { ...(sheet.hyperlinks ?? {}) },
      sparklines: next.sparklines ?? [...(sheet.sparklines ?? [])],
    }
    const edit: XlsxSheetFeatureEdit = {
      sheet: sheet.name,
      hiddenRows: [...merged.hiddenRows],
      hiddenCols: [...merged.hiddenCols],
      protected: merged.protected,
      tabColor: merged.tabColor,
      dataValidations: merged.dataValidations,
      conditionalFormats: merged.conditionalFormats,
      hyperlinks: merged.hyperlinks,
      sparklines: merged.sparklines,
    }
    setXlsxSeed({
      ...xlsxSeed,
      sheets: xlsxSeed.sheets.map((item, i) =>
        i === xlsxSheetIndex
          ? {
              ...item,
              hiddenRows: merged.hiddenRows,
              hiddenCols: merged.hiddenCols,
              protected: merged.protected,
              tabColor: merged.tabColor ?? undefined,
              dataValidations: merged.dataValidations,
              conditionalFormats: merged.conditionalFormats,
              hyperlinks: merged.hyperlinks,
              sparklines: merged.sparklines,
            }
          : item,
      ),
    })
    setXlsxFeatureEdits((current) => {
      const nextEdits = new Map(current)
      nextEdits.set(sheet.name, edit)
      return nextEdits
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const setXlsxCellValidation = (rule: Omit<XlsxDataValidationRule, 'range'>): boolean => {
    const sheet = xlsxSeed?.sheets[xlsxSheetIndex]
    if (!sheet || !xlsxActiveCell) {
      setSaveError('请先选中一个单元格')
      return false
    }
    const ref = xlsxCellRef(xlsxActiveCell.row, xlsxActiveCell.col)
    const existing = (sheet.dataValidations ?? []).filter((item) => item.range !== ref)
    applyXlsxSheetFeature({ dataValidations: [...existing, { range: ref, ...rule }] })
    return true
  }

  const addXlsxDataValidation = (): void => {
    const options = xlsxValidationDraft
      .split(/[,，\n]/)
      .map((item) => item.trim())
      .filter((item) => item.length > 0)
    if (options.length === 0) {
      setSaveError('请填写下拉选项，用逗号分隔')
      return
    }
    const joined = options.join(',')
    if (joined.length > 255) {
      setSaveError('下拉选项总长度不能超过 255 个字符')
      return
    }
    if (!setXlsxCellValidation({ type: 'list', formula1: joined, allowBlank: true })) return
    setXlsxValidationDraft('')
  }

  const addXlsxRangeValidation = (whole: boolean): void => {
    const parts = xlsxNumberRangeDraft
      .split(/[,，]/)
      .map((item) => item.trim())
      .filter((item) => item.length > 0)
    if (parts.length !== 2) {
      setSaveError('请输入最小值,最大值（用逗号分隔）')
      return
    }
    const min = Number(parts[0])
    const max = Number(parts[1])
    if (!Number.isFinite(min) || !Number.isFinite(max)) {
      setSaveError(whole ? '整数范围请输入整数' : '数值范围请输入数字')
      return
    }
    if (whole && (!Number.isInteger(min) || !Number.isInteger(max))) {
      setSaveError('整数范围请输入整数')
      return
    }
    if (min > max) {
      setSaveError('最小值不能大于最大值')
      return
    }
    if (
      !setXlsxCellValidation({
        type: whole ? 'whole' : 'decimal',
        operator: 'between',
        formula1: String(min),
        formula2: String(max),
        allowBlank: true,
      })
    ) {
      return
    }
    setXlsxNumberRangeDraft('')
  }

  const addXlsxTextLengthValidation = (): void => {
    const raw = xlsxTextLengthDraft.trim()
    const max = Number(raw)
    if (!Number.isInteger(max) || max < 1 || max > 255) {
      setSaveError('文本长度请输入 1~255 的整数')
      return
    }
    if (
      !setXlsxCellValidation({
        type: 'textLength',
        operator: 'lessThanOrEqual',
        formula1: String(max),
        allowBlank: true,
      })
    ) {
      return
    }
    setXlsxTextLengthDraft('')
  }

  const removeXlsxDataValidation = (range: string): void => {
    const sheet = xlsxSeed?.sheets[xlsxSheetIndex]
    if (!sheet) return
    applyXlsxSheetFeature({
      dataValidations: (sheet.dataValidations ?? []).filter((rule) => rule.range !== range),
    })
  }

  const addXlsxConditionalFormat = (kind: XlsxConditionalKind): void => {
    const sheet = xlsxSeed?.sheets[xlsxSheetIndex]
    if (!sheet || !xlsxActiveCell) {
      setSaveError('请先选中一个单元格')
      return
    }
    const range = xlsxCellRef(xlsxActiveCell.row, xlsxActiveCell.col)
    const raw = xlsxConditionDraft.trim()
    const palette =
      kind === 'contains'
        ? { fill: 'FFF2CC', color: '9C6500' }
        : { fill: 'FFCDD2', color: '9C0006' }
    let rule: XlsxConditionalRule
    if (kind === 'duplicate') {
      rule = { range, kind, ...palette }
    } else {
      if (!raw) {
        setSaveError('请填写条件值或文字')
        return
      }
      if ((kind === 'greaterThan' || kind === 'lessThan') && !Number.isFinite(Number(raw))) {
        setSaveError('大于/小于条件请输入数字')
        return
      }
      rule = { range, kind, value: raw, ...palette }
    }
    const existing = (sheet.conditionalFormats ?? []).filter(
      (item) => !(item.range === range && item.kind === kind),
    )
    applyXlsxSheetFeature({ conditionalFormats: [...existing, rule] })
    setXlsxConditionDraft('')
  }

  const removeXlsxConditionalFormat = (range: string, kind: XlsxConditionalKind): void => {
    const sheet = xlsxSeed?.sheets[xlsxSheetIndex]
    if (!sheet) return
    applyXlsxSheetFeature({
      conditionalFormats: (sheet.conditionalFormats ?? []).filter(
        (item) => !(item.range === range && item.kind === kind),
      ),
    })
  }

  const addXlsxHyperlink = (): void => {
    const sheet = xlsxSeed?.sheets[xlsxSheetIndex]
    if (!sheet || !xlsxActiveCell) {
      setSaveError('请先选中一个单元格')
      return
    }
    const raw = xlsxHyperlinkDraft.trim()
    const target = raw.startsWith('#') ? `#${raw.slice(1).trim()}` : raw
    if (target.length === 0 || target === '#') {
      setSaveError('请填写链接地址')
      return
    }
    if (!target.startsWith('#') && !/^https?:\/\//i.test(target) && !/^mailto:/i.test(target)) {
      setSaveError('链接地址需以 http://、https://、mailto: 或 # 开头')
      return
    }
    const ref = xlsxCellRef(xlsxActiveCell.row, xlsxActiveCell.col)
    applyXlsxSheetFeature({ hyperlinks: { ...(sheet.hyperlinks ?? {}), [ref]: target } })
    setXlsxHyperlinkDraft('')
  }

  const removeXlsxHyperlink = (ref: string): void => {
    const sheet = xlsxSeed?.sheets[xlsxSheetIndex]
    if (!sheet) return
    const next = { ...(sheet.hyperlinks ?? {}) }
    delete next[ref]
    applyXlsxSheetFeature({ hyperlinks: next })
  }

  const addXlsxSparkline = (type: XlsxSparklineType): void => {
    const sheet = xlsxSeed?.sheets[xlsxSheetIndex]
    if (!sheet || !xlsxActiveCell) {
      setSaveError('请先选中一个单元格作为迷你图位置')
      return
    }
    const range = xlsxSparklineDraft.trim().toUpperCase()
    if (!/^[A-Z]{1,3}\d+(?::[A-Z]{1,3}\d+)?$/.test(range)) {
      setSaveError('请填写数据区域（如 B2:F2）')
      return
    }
    const target = xlsxCellRef(xlsxActiveCell.row, xlsxActiveCell.col)
    const existing = (sheet.sparklines ?? []).filter((rule) => rule.target !== target)
    applyXlsxSheetFeature({
      sparklines: [...existing, { range, target, type, color: xlsxSparklineColor }],
    })
    setXlsxSparklineDraft('')
  }

  const cycleXlsxSparklineColor = (): void => {
    const order = ['2563EB', 'EF4444', '16A34A', 'F97316']
    const index = order.indexOf(xlsxSparklineColor)
    setXlsxSparklineColor(order[(index + 1) % order.length] ?? '2563EB')
  }

  const removeXlsxSparkline = (target: string): void => {
    const sheet = xlsxSeed?.sheets[xlsxSheetIndex]
    if (!sheet) return
    applyXlsxSheetFeature({
      sparklines: (sheet.sparklines ?? []).filter((rule) => rule.target !== target),
    })
  }

  const toggleXlsxProtected = (): void => {
    const sheet = xlsxSeed?.sheets[xlsxSheetIndex]
    if (!sheet) return
    applyXlsxSheetFeature({
      hiddenRows: [...(sheet.hiddenRows ?? [])],
      hiddenCols: [...(sheet.hiddenCols ?? [])],
      protected: !(sheet.protected === true),
      tabColor: sheet.tabColor ?? null,
    })
  }

  const setXlsxTabColor = (color: string | null): void => {
    const sheet = xlsxSeed?.sheets[xlsxSheetIndex]
    if (!sheet) return
    applyXlsxSheetFeature({
      hiddenRows: [...(sheet.hiddenRows ?? [])],
      hiddenCols: [...(sheet.hiddenCols ?? [])],
      protected: sheet.protected === true,
      tabColor: color,
    })
  }

  const cycleXlsxTabColor = (): void => {
    const sheet = xlsxSeed?.sheets[xlsxSheetIndex]
    if (!sheet) return
    const order: (string | null)[] = [null, 'EF4444', '22C55E', '3B82F6']
    const current = sheet.tabColor ?? null
    const index = order.indexOf(current)
    const next = order[(index + 1) % order.length] ?? null
    setXlsxTabColor(next)
  }

  const toggleXlsxActiveRowHidden = (): void => {
    const sheet = xlsxSeed?.sheets[xlsxSheetIndex]
    if (!sheet || !xlsxActiveCell) return
    const rowNumber = xlsxActiveCell.row + 1
    const modal = new Set(sheet.hiddenRows ?? [])
    if (modal.has(rowNumber)) modal.delete(rowNumber)
    else modal.add(rowNumber)
    applyXlsxSheetFeature({
      hiddenRows: Array.from(modal).sort((a, b) => a - b),
      hiddenCols: [...(sheet.hiddenCols ?? [])],
      protected: sheet.protected === true,
      tabColor: sheet.tabColor ?? null,
    })
  }

  const toggleXlsxActiveColHidden = (): void => {
    const sheet = xlsxSeed?.sheets[xlsxSheetIndex]
    if (!sheet || !xlsxActiveCell) return
    const col = xlsxActiveCell.col
    const modal = new Set(sheet.hiddenCols ?? [])
    if (modal.has(col)) modal.delete(col)
    else modal.add(col)
    applyXlsxSheetFeature({
      hiddenRows: [...(sheet.hiddenRows ?? [])],
      hiddenCols: Array.from(modal).sort((a, b) => a - b),
      protected: sheet.protected === true,
      tabColor: sheet.tabColor ?? null,
    })
  }

  const unhideXlsxRow = (rowNumber: number): void => {
    const sheet = xlsxSeed?.sheets[xlsxSheetIndex]
    if (!sheet) return
    applyXlsxSheetFeature({
      hiddenRows: (sheet.hiddenRows ?? []).filter((item) => item !== rowNumber),
      hiddenCols: [...(sheet.hiddenCols ?? [])],
      protected: sheet.protected === true,
      tabColor: sheet.tabColor ?? null,
    })
  }

  const unhideXlsxCol = (col: number): void => {
    const sheet = xlsxSeed?.sheets[xlsxSheetIndex]
    if (!sheet) return
    applyXlsxSheetFeature({
      hiddenRows: [...(sheet.hiddenRows ?? [])],
      hiddenCols: (sheet.hiddenCols ?? []).filter((item) => item !== col),
      protected: sheet.protected === true,
      tabColor: sheet.tabColor ?? null,
    })
  }

  const patchXlsxActiveCellStyle = (patch: XlsxStylePatch): void => {
    const sheet = xlsxSeed?.sheets[xlsxSheetIndex]
    if (!sheet || !xlsxActiveCell) return
    const { row, col } = xlsxActiveCell
    const ref = xlsxCellRef(row, col)
    const base = sheet.styles?.[row]?.[col] ?? null
    const nextStyle: {
      bold?: boolean
      italic?: boolean
      underline?: boolean
      fontSize?: number
      color?: string
      align?: 'left' | 'center' | 'right' | 'justify'
      fill?: string
      wrap?: boolean
    } = { ...(base ?? {}) }
    if (patch.bold !== undefined) {
      if (patch.bold) nextStyle.bold = true
      else delete nextStyle.bold
    }
    if (patch.italic !== undefined) {
      if (patch.italic) nextStyle.italic = true
      else delete nextStyle.italic
    }
    if (patch.underline !== undefined) {
      if (patch.underline) nextStyle.underline = true
      else delete nextStyle.underline
    }
    if (patch.fontSize !== undefined) {
      if (patch.fontSize) nextStyle.fontSize = patch.fontSize
      else delete nextStyle.fontSize
    }
    if (patch.color !== undefined) {
      if (patch.color) nextStyle.color = patch.color.toUpperCase()
      else delete nextStyle.color
    }
    if (patch.align !== undefined) {
      if (patch.align) nextStyle.align = patch.align
      else delete nextStyle.align
    }
    if (patch.fill !== undefined) {
      if (patch.fill) nextStyle.fill = patch.fill
      else delete nextStyle.fill
    }
    if (patch.wrap !== undefined) {
      if (patch.wrap) nextStyle.wrap = true
      else delete nextStyle.wrap
    }
    const normalized: XlsxEditorSeedCellStyle | null =
      Object.keys(nextStyle).length > 0 ? nextStyle : null
    setXlsxSeed((current) => {
      if (!current) return current
      const target = current.sheets[xlsxSheetIndex]
      if (!target) return current
      const styles: (XlsxEditorSeedCellStyle | null)[][] = target.styles
        ? target.styles.map((line) => [...line])
        : target.rows.map((line) => line.map(() => null))
      while (styles.length <= row) styles.push([])
      const line = styles[row] ?? []
      while (line.length <= col) line.push(null)
      line[col] = normalized
      styles[row] = line
      return {
        ...current,
        sheets: current.sheets.map((item, i) =>
          i === xlsxSheetIndex ? { ...item, styles } : item,
        ),
      }
    })
    setXlsxStyleEdits((current) => {
      const key = `${sheet.name}!${ref}`
      const existing = current.get(key)
      const next = new Map(current)
      next.set(key, {
        sheet: sheet.name,
        ref,
        patch: { ...(existing?.patch ?? {}), ...patch },
      })
      return next
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const savePptx = useCallback(async () => {
    if (!pptxEditorSeed || !officeBytes) return
    if (
      pptxEdits.size === 0 &&
      pptxStyleEdits.size === 0 &&
      pptxRichRunEdits.size === 0 &&
      pptxGeometryEdits.size === 0 &&
      pptxCellEdits.size === 0 &&
      pptxShapeColorEdits.size === 0 &&
      pptxImageEdits.size === 0 &&
      pptxImageLifecycleOps.length === 0 &&
      pptxImageTransformEdits.size === 0 &&
      pptxImageGeometryEdits.size === 0 &&
      pptxLayerEdits.size === 0 &&
      pptxGroupOps.size === 0 &&
      pptxTransitionEdits.size === 0 &&
      pptxTableMergeOps.size === 0 &&
      pptxSlideHiddenEdits.size === 0 &&
      pptxSlideSizeEdit === null &&
      pptxLayoutEdits.size === 0 &&
      pptxAnimationEdits.size === 0 &&
      pptxChartEdits.size === 0 &&
      pptxChartObjectOps.length === 0 &&
      pptxNotesEdits.size === 0 &&
      pptxCellStyleEdits.size === 0 &&
      pptxTableStructureEdits.size === 0 &&
      pptxNewBoxes.length === 0 &&
      pptxDeletedBlocks.size === 0 &&
      pptxSlideOrder === null &&
      pptxDuplicates.length === 0 &&
      pptxRemovedSlides.length === 0 &&
      pptxAddedBlankSlides === 0
    ) {
      return
    }
    const editorSeed = pptxEditorSeed
    const cx = editorSeed.cx ?? 12192000
    const cy = editorSeed.cy ?? 6858000
    const removedSlides = new Set(pptxRemovedSlides)
    const deletedBlockKeys = new Set(pptxDeletedBlocks.keys())
    const deck: PptxDeckSlide[] = []
    for (let slideIndex = 0; slideIndex < editorSeed.slides.length; slideIndex += 1) {
      if (removedSlides.has(slideIndex)) continue
      const slide = editorSeed.slides[slideIndex]!
      const textEdits: { sourceIndex: number; text: string }[] = []
      for (const edit of pptxEdits.values()) {
        if (edit.slideIndex !== slideIndex) continue
        if (deletedBlockKeys.has(`${slideIndex}:${edit.sourceIndex}`)) continue
        textEdits.push({ sourceIndex: edit.sourceIndex, text: edit.text })
      }
      const cellEdits: { sourceIndex: number; row: number; col: number; text: string }[] = []
      for (const edit of pptxCellEdits.values()) {
        if (edit.slideIndex !== slideIndex) continue
        const mappedCell = mapPptxTableCellAfterStructureOps(
          edit.row,
          edit.col,
          pptxTableStructureEdits.get(`${slideIndex}:${edit.sourceIndex}`) ?? [],
        )
        if (!mappedCell) continue
        cellEdits.push({
          sourceIndex: edit.sourceIndex,
          row: mappedCell.row,
          col: mappedCell.col,
          text: edit.text,
        })
      }
      const cellStyleEdits: PptxSlideTableCellStyleEdit[] = []
      for (const [key, style] of pptxCellStyleEdits) {
        const [editSlide, sourceIndex, row, col] = key.split(':').map(Number)
        if (
          editSlide !== slideIndex ||
          sourceIndex === undefined ||
          row === undefined ||
          col === undefined
        ) {
          continue
        }
        const table = slide.tables.find((item) => item.sourceIndex === sourceIndex)
        const cell = table?.cells.find((item) => item.row === row && item.col === col)
        if (!table || !cell) continue
        const mappedCell = mapPptxTableCellAfterStructureOps(
          row,
          col,
          pptxTableStructureEdits.get(`${slideIndex}:${sourceIndex}`) ?? [],
        )
        if (!mappedCell) continue
        const baseStyle = cell.style as PptxRevisionTableCellStyle
        const nextStyle: PptxRevisionTableCellStyle = {
          ...baseStyle,
          ...(style.fill !== undefined
            ? { fill: style.fill === null ? null : `#${style.fill.toUpperCase()}` }
            : {}),
          ...(style.align !== undefined ? { align: style.align ?? 'left' } : {}),
        }
        cellStyleEdits.push({
          sourceIndex,
          row: mappedCell.row,
          col: mappedCell.col,
          style: nextStyle,
        })
      }
      const tableStructures: PptxSlideTableStructureEdit[] = []
      for (const [key, ops] of pptxTableStructureEdits) {
        if (ops.length === 0) continue
        const [editSlide, sourceIndex] = key.split(':').map(Number)
        if (editSlide !== slideIndex || sourceIndex === undefined) continue
        tableStructures.push({
          sourceIndex,
          ops: ops.map((op) => ({ kind: op.kind, index: op.index })),
        })
      }
      const tableMerges: PptxSlideTableMergesEdit[] = []
      for (const [key, ops] of pptxTableMergeOps) {
        if (ops.length === 0) continue
        const [editSlide, sourceIndex] = key.split(':').map(Number)
        if (editSlide !== slideIndex || sourceIndex === undefined) continue
        const table = slide.tables.find((item) => item.sourceIndex === sourceIndex)
        if (!table) continue
        const merges = computePptxTableMerges(table.merges, table.rowCount, table.colCount, ops)
        if (!merges) {
          setSaveError('表格合并区域无效或超出当前行列范围')
          return
        }
        tableMerges.push({ sourceIndex, merges })
      }
      const textStyleEdits: PptxSlideTextStyleEdit[] = []
      for (const [key, style] of pptxStyleEdits) {
        if (deletedBlockKeys.has(key)) continue
        const [editSlide, sourceIndex] = key.split(':').map(Number)
        if (editSlide !== slideIndex || sourceIndex === undefined) continue
        textStyleEdits.push({
          sourceIndex,
          ...(style.fontSizePt !== undefined ? { fontSizePt: style.fontSizePt } : {}),
          ...(style.bold !== undefined ? { bold: style.bold } : {}),
          ...(style.color !== undefined ? { color: style.color } : {}),
        })
      }
      const richTextEdits: PptxSlideRichTextEdit[] = []
      for (const [key, edit] of pptxRichRunEdits) {
        const [editSlide, sourceIndex] = key.split(':').map(Number)
        if (editSlide !== slideIndex || sourceIndex === undefined) continue
        if (deletedBlockKeys.has(`${slideIndex}:${sourceIndex}`)) continue
        richTextEdits.push({
          sourceIndex: edit.sourceIndex,
          paragraphIndex: edit.paragraphIndex,
          runIndex: edit.runIndex,
          ...(edit.bold !== undefined ? { bold: edit.bold } : {}),
          ...(edit.italic !== undefined ? { italic: edit.italic } : {}),
          ...(edit.underline !== undefined ? { underline: edit.underline } : {}),
          ...(edit.fontSizePt !== undefined ? { fontSizePt: edit.fontSizePt } : {}),
          ...(edit.color !== undefined ? { color: edit.color } : {}),
          ...(edit.fontFace !== undefined ? { fontFace: edit.fontFace } : {}),
        })
      }
      const shapeEditsMap = new Map<number, PptxSlideShapeEdit>()
      for (const [key, geometry] of pptxGeometryEdits) {
        if (deletedBlockKeys.has(key)) continue
        const [editSlide, sourceIndex] = key.split(':').map(Number)
        if (editSlide !== slideIndex || sourceIndex === undefined) continue
        const block = slide.blocks.find((item) => item.sourceIndex === sourceIndex)
        const shape = block
          ? undefined
          : slide.shapes.find((item) => item.sourceIndex === sourceIndex)
        const box = block?.box ?? shape?.box
        if (!box) continue
        const initial = {
          x: Math.round(box.x * cx),
          y: Math.round(box.y * cy),
          width: Math.round(box.w * cx),
          height: Math.round(box.h * cy),
        }
        const next = {
          x: geometry.x ?? initial.x,
          y: geometry.y ?? initial.y,
          width: geometry.width ?? initial.width,
          height: geometry.height ?? initial.height,
        }
        shapeEditsMap.set(sourceIndex, {
          ...(shapeEditsMap.get(sourceIndex) ?? { sourceIndex }),
          box: { x: next.x / cx, y: next.y / cy, w: next.width / cx, h: next.height / cy },
        })
      }
      for (const [key, colors] of pptxShapeColorEdits) {
        if (deletedBlockKeys.has(key)) continue
        const [editSlide, sourceIndex] = key.split(':').map(Number)
        if (editSlide !== slideIndex || sourceIndex === undefined) continue
        shapeEditsMap.set(sourceIndex, {
          ...(shapeEditsMap.get(sourceIndex) ?? { sourceIndex }),
          ...(colors.fill !== undefined
            ? { fill: colors.fill === null ? null : `#${colors.fill.toUpperCase()}` }
            : {}),
          ...(colors.line !== undefined
            ? { line: colors.line === null ? null : `#${colors.line.toUpperCase()}` }
            : {}),
        })
      }
      const imageEdits: { sourceIndex: number; dataUrl: string }[] = []
      for (const [key, dataUrl] of pptxImageEdits) {
        const [editSlide, imageIndex] = key.split(':').map(Number)
        if (editSlide !== slideIndex || imageIndex === undefined) continue
        imageEdits.push({ sourceIndex: imageIndex, dataUrl })
      }
      const imageBoxEditsMap = new Map<number, PptxSlideImageBoxEdit>()
      for (const [key, transform] of pptxImageTransformEdits) {
        const [editSlide, imageIndex] = key.split(':').map(Number)
        if (editSlide !== slideIndex || imageIndex === undefined) continue
        imageBoxEditsMap.set(imageIndex, {
          ...(imageBoxEditsMap.get(imageIndex) ?? { sourceIndex: imageIndex }),
          rotation: transform.rotation,
          crop: { ...transform.crop },
        })
      }
      for (const [key, geometry] of pptxImageGeometryEdits) {
        const [editSlide, imageIndex] = key.split(':').map(Number)
        if (editSlide !== slideIndex || imageIndex === undefined) continue
        const image = slide.images.find((item) => item.sourceIndex === imageIndex)
        const initial = {
          x: image ? Math.round(image.box.x * cx) : 914400,
          y: image ? Math.round(image.box.y * cy) : 914400,
          width: image ? Math.round(image.box.w * cx) : 1828800,
          height: image ? Math.round(image.box.h * cy) : 1828800,
        }
        const next = {
          x: geometry.x ?? initial.x,
          y: geometry.y ?? initial.y,
          width: geometry.width ?? initial.width,
          height: geometry.height ?? initial.height,
        }
        imageBoxEditsMap.set(imageIndex, {
          ...(imageBoxEditsMap.get(imageIndex) ?? { sourceIndex: imageIndex }),
          box: { x: next.x / cx, y: next.y / cy, w: next.width / cx, h: next.height / cy },
        })
      }
      const deletedImageSources: number[] = []
      const addedImages: PptxNewImage[] = []
      for (const op of pptxImageLifecycleOps) {
        if (op.slideIndex !== slideIndex) continue
        if (op.kind === 'remove') {
          deletedImageSources.push(op.imageIndex)
          continue
        }
        const x = op.x ?? 914400
        const y = op.y ?? 914400
        const width = op.width ?? 1828800
        const height = op.height ?? 1371600
        addedImages.push({
          dataUrl: op.dataUrl,
          ...(op.name?.trim() ? { name: op.name.trim() } : {}),
          box: { x: x / cx, y: y / cy, w: width / cx, h: height / cy },
        })
      }
      const addedTextBoxes: { text: string }[] = []
      for (const box of pptxNewBoxes) {
        if (box.slideIndex === slideIndex) addedTextBoxes.push({ text: box.text })
      }
      const deletedTextSources: number[] = []
      const deletedShapeSources: number[] = []
      for (const item of pptxDeletedBlocks.values()) {
        if (item.slideIndex !== slideIndex) continue
        if (slide.blocks.some((block) => block.sourceIndex === item.sourceIndex)) {
          deletedTextSources.push(item.sourceIndex)
        } else if (slide.shapes.some((shape) => shape.sourceIndex === item.sourceIndex)) {
          deletedShapeSources.push(item.sourceIndex)
        } else {
          deletedTextSources.push(item.sourceIndex)
        }
      }
      const shapeLayerMoves: { sourceIndex: number; delta: number }[] = []
      for (const [key, delta] of pptxLayerEdits) {
        if (delta === 0) continue
        const [editSlide, sourceIndex] = key.split(':').map(Number)
        if (editSlide !== slideIndex || sourceIndex === undefined) continue
        shapeLayerMoves.push({ sourceIndex, delta })
      }
      const groupOps = pptxGroupOps.get(slideIndex)
      const shapeGroupOps = groupOps?.length
        ? groupOps.map((op) =>
            op.kind === 'group'
              ? { kind: 'group' as const, sourceIndexes: [...op.sourceIndexes] }
              : { kind: 'ungroup' as const, groupIndex: op.groupIndex },
          )
        : undefined
      const notes = pptxNotesEdits.has(slideIndex) ? pptxNotesEdits.get(slideIndex) : undefined
      const hasTransition = pptxTransitionEdits.has(slideIndex)
      const transitionValue = pptxTransitionEdits.get(slideIndex) ?? null
      const transition = hasTransition
        ? transitionValue === null
          ? null
          : {
              effect: transitionValue.effect,
              speed: transitionValue.speed ?? ('med' as const),
              ...(transitionValue.advanceMs !== undefined
                ? { advanceMs: transitionValue.advanceMs }
                : {}),
            }
        : undefined
      const layoutPath = pptxLayoutEdits.get(slideIndex)
      const animationValue = pptxAnimationEdits.get(slideIndex)
      const animations = animationValue?.map((item) => ({
        sourceIndex: item.sourceIndex,
        effect: item.effect,
        trigger: item.trigger,
        durationMs: item.durationMs,
        ...(item.delayMs !== undefined ? { delayMs: item.delayMs } : {}),
        ...(item.repeatCount !== undefined ? { repeatCount: item.repeatCount } : {}),
        ...(item.pathDx !== undefined ? { pathDx: item.pathDx } : {}),
        ...(item.pathDy !== undefined ? { pathDy: item.pathDy } : {}),
        ...(item.easing !== undefined ? { easing: item.easing } : {}),
      }))
      const hidden = pptxSlideHiddenEdits.has(slideIndex)
        ? pptxSlideHiddenEdits.get(slideIndex)
        : undefined
      deck.push({
        kind: 'keep',
        sourceIndex: slide.index,
        ...(textEdits.length > 0 ? { textEdits } : {}),
        ...(cellEdits.length > 0 ? { cellEdits } : {}),
        ...(cellStyleEdits.length > 0 ? { cellStyleEdits } : {}),
        ...(tableStructures.length > 0 ? { tableStructures } : {}),
        ...(tableMerges.length > 0 ? { tableMerges } : {}),
        ...(textStyleEdits.length > 0 ? { textStyleEdits } : {}),
        ...(richTextEdits.length > 0 ? { richTextEdits } : {}),
        ...(shapeEditsMap.size > 0 ? { shapeEdits: Array.from(shapeEditsMap.values()) } : {}),
        ...(imageEdits.length > 0 ? { imageEdits } : {}),
        ...(imageBoxEditsMap.size > 0
          ? { imageBoxEdits: Array.from(imageBoxEditsMap.values()) }
          : {}),
        ...(deletedImageSources.length > 0 ? { deletedImageSources } : {}),
        ...(addedImages.length > 0 ? { addedImages } : {}),
        ...(addedTextBoxes.length > 0 ? { addedTextBoxes } : {}),
        ...(deletedTextSources.length > 0 ? { deletedTextSources } : {}),
        ...(deletedShapeSources.length > 0 ? { deletedShapeSources } : {}),
        ...(shapeLayerMoves.length > 0 ? { shapeLayerMoves } : {}),
        ...(shapeGroupOps ? { shapeGroupOps } : {}),
        ...(notes !== undefined ? { notes } : {}),
        ...(transition !== undefined ? { transition } : {}),
        ...(layoutPath !== undefined ? { layoutPath } : {}),
        ...(animations !== undefined ? { animations } : {}),
        ...(hidden !== undefined ? { hidden } : {}),
      })
    }
    for (const item of pptxDuplicates) {
      const source = editorSeed.slides[item.slideIndex]
      if (!source) {
        setSaveError('演示文稿复制幻灯片失败')
        return
      }
      deck.push({ kind: 'copy', sourceIndex: source.index })
    }
    for (let index = 0; index < pptxAddedBlankSlides; index += 1) {
      deck.push({ kind: 'blank', title: '', body: '' })
    }
    if (deck.length === 0) {
      setSaveError('至少保留一页幻灯片')
      return
    }
    const liveChartEdits: PptxChartEdit[] = []
    for (const [key, data] of pptxChartEdits) {
      const info = pptxChartSeed.get(key)
      if (!info) continue
      const [slideIndex] = key.split(':').map(Number)
      if (slideIndex !== undefined && removedSlides.has(slideIndex)) continue
      liveChartEdits.push({ chartPath: info.chartPath, data })
    }
    const liveChartObjectOps: PptxChartObjectOp[] = []
    for (const op of pptxChartObjectOps) {
      if (removedSlides.has(op.slideIndex)) continue
      const source = editorSeed.slides[op.slideIndex]
      const mapped = source ? source.index - 1 : op.slideIndex
      if (op.kind === 'add') liveChartObjectOps.push({ ...op, slideIndex: mapped })
      else liveChartObjectOps.push({ ...op, slideIndex: mapped })
    }
    const buffer = officeBytes.buffer.slice(
      officeBytes.byteOffset,
      officeBytes.byteOffset + officeBytes.byteLength,
    ) as ArrayBuffer
    const result = await patchPptxEdits(buffer, {
      deck,
      ...(liveChartEdits.length > 0 ? { chartEdits: liveChartEdits } : {}),
      ...(liveChartObjectOps.length > 0 ? { chartObjectOps: liveChartObjectOps } : {}),
      ...(pptxSlideSizeEdit
        ? {
            slideSize: {
              cx: Math.round(pptxSlideSizeEdit.cx),
              cy: Math.round(pptxSlideSizeEdit.cy),
            },
          }
        : {}),
    })
    if (!result.bytes) {
      let message = '演示文稿写回失败'
      if (result.reason === 'invalid-style' || result.reason === 'run-missing') {
        message = '文字片段格式无效'
      } else if (result.reason === 'invalid-animation') {
        message = '对象动画参数无效（时长需在 0.1 至 60 秒之间）'
      } else if (result.reason === 'shape-not-movable') {
        message = '该形状无法在当前位置调整层级'
      } else if (result.reason === 'invalid-group') {
        message = '只能组合同一页的第一层普通形状（至少选择两个），或取消组合已存在的组合'
      } else if (result.reason === 'layout-missing') {
        message = '所选版式不存在'
      } else if (result.reason === 'table-last-cell' || result.reason === 'cell-missing') {
        message = '表格至少保留一行一列，且不能超出当前行列数量'
      } else if (result.reason === 'invalid-geometry') {
        message = '位置或尺寸参数无效'
      } else if (result.reason === 'image-invalid' || result.reason === 'image-missing') {
        message = '图片格式或位置无效'
      } else if (result.reason === 'invalid-data' || result.reason === 'chart-invalid') {
        message = '图表数据或位置无效'
      } else if (result.reason === 'no-slides') {
        message = '至少保留一页幻灯片'
      }
      setSaveError(message)
      return
    }
    if (
      await saveBytes(
        result.bytes,
        '.pptx',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      )
    ) {
      setOfficeBytes(result.bytes)
      setPptxEdits(new Map())
      setPptxCellEdits(new Map())
      setPptxStyleEdits(new Map())
      setPptxRichRunEdits(new Map())
      setPptxGeometryEdits(new Map())
      setPptxShapeColorEdits(new Map())
      setPptxImageEdits(new Map())
      setPptxImageLifecycleOps([])
      setPptxImageTransformEdits(new Map())
      setPptxImageGeometryEdits(new Map())
      setPptxActiveImageKey(null)
      setPptxLayerEdits(new Map())
      setPptxGroupSelection(new Map())
      setPptxGroupOps(new Map())
      setPptxTransitionEdits(new Map())
      setPptxTableMergeOps(new Map())
      setPptxSlideHiddenEdits(new Map())
      setPptxSlideSizeEdit(null)
      setPptxLayoutEdits(new Map())
      setPptxAnimationEdits(new Map())
      setPptxChartEdits(new Map())
      setPptxChartObjectOps([])
      setPptxChartDraft(null)
      setPptxNotesEdits(new Map())
      setPptxCellStyleEdits(new Map())
      setPptxTableStructureEdits(new Map())
      setPptxActiveShapeKey(null)
      setPptxNewBoxes([])
      setPptxDeletedBlocks(new Map())
      setPptxSlideOrder(null)
      setPptxDuplicates([])
      setPptxRemovedSlides([])
      setPptxAddedBlankSlides(0)
      try {
        const refreshedBuffer = result.bytes.buffer.slice(
          result.bytes.byteOffset,
          result.bytes.byteOffset + result.bytes.byteLength,
        ) as ArrayBuffer
        const refreshed = await extractPptxEditorSeed(refreshedBuffer)
        if (!refreshed.reason) setPptxEditorSeed(refreshed)
      } catch {
        // 刷新失败时保留当前种子，不覆盖已保存结果
      }
    }
  }, [
    pptxEditorSeed,
    officeBytes,
    pptxEdits,
    pptxStyleEdits,
    pptxRichRunEdits,
    pptxGeometryEdits,
    pptxShapeColorEdits,
    pptxImageEdits,
    pptxImageLifecycleOps,
    pptxImageGeometryEdits,
    pptxImageTransformEdits,
    pptxLayerEdits,
    pptxGroupOps,
    pptxSlideSizeEdit,
    pptxChartSeed,
    pptxChartEdits,
    pptxChartObjectOps,
    pptxNotesEdits,
    pptxTransitionEdits,
    pptxLayoutEdits,
    pptxAnimationEdits,
    pptxTableMergeOps,
    pptxSlideHiddenEdits,
    pptxCellStyleEdits,
    pptxTableStructureEdits,
    pptxCellEdits,
    pptxNewBoxes,
    pptxDeletedBlocks,
    pptxSlideOrder,
    pptxDuplicates,
    pptxRemovedSlides,
    pptxAddedBlankSlides,
    saveBytes,
  ])

  const applyPptxRichRunEdit = (
    slideIndex: number,
    run: PptxRichTextRunInfo,
    patch: Partial<
      Omit<PptxRichTextRunEdit, 'slideIndex' | 'sourceIndex' | 'paragraphIndex' | 'runIndex'>
    >,
  ): void => {
    const key = `${slideIndex}:${run.sourceIndex}:${run.paragraphIndex}:${run.runIndex}`
    setPptxRichRunEdits((current) => {
      const next = new Map(current)
      const base = current.get(key) ?? {
        slideIndex,
        sourceIndex: run.sourceIndex,
        paragraphIndex: run.paragraphIndex,
        runIndex: run.runIndex,
      }
      next.set(key, { ...base, ...patch })
      return next
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const togglePptxRichRunMark = (
    slideIndex: number,
    run: PptxRichTextRunInfo,
    field: 'bold' | 'italic' | 'underline',
  ): void => {
    const key = `${slideIndex}:${run.sourceIndex}:${run.paragraphIndex}:${run.runIndex}`
    const effective = pptxRichRunEffective(run, pptxRichRunEdits.get(key))
    applyPptxRichRunEdit(slideIndex, run, { [field]: !effective[field] })
  }

  const cyclePptxRichRunColor = (slideIndex: number, run: PptxRichTextRunInfo): void => {
    const palette = ['FF0000', '2563EB', '16A34A', 'EA580C', '7C3AED', '111827']
    const key = `${slideIndex}:${run.sourceIndex}:${run.paragraphIndex}:${run.runIndex}`
    const current = pptxRichRunEffective(run, pptxRichRunEdits.get(key)).color?.toUpperCase()
    const index = current ? palette.indexOf(current) : -1
    const next = index < 0 ? palette[0]! : index === palette.length - 1 ? null : palette[index + 1]!
    applyPptxRichRunEdit(slideIndex, run, { color: next })
  }

  const adjustPptxRichRunFontSize = (
    slideIndex: number,
    run: PptxRichTextRunInfo,
    delta: number,
  ): void => {
    const key = `${slideIndex}:${run.sourceIndex}:${run.paragraphIndex}:${run.runIndex}`
    const current = pptxRichRunEffective(run, pptxRichRunEdits.get(key)).fontSizePt ?? 18
    applyPptxRichRunEdit(slideIndex, run, {
      fontSizePt: Math.min(96, Math.max(6, Math.round(current + delta))),
    })
  }

  const addPptxChartToSlide = (slideIndex: number): void => {
    setPptxChartObjectOps((current) => [
      ...current,
      {
        kind: 'add',
        slideIndex,
        data: {
          chartType: 'bar',
          title: '新图表',
          categories: ['一', '二', '三'],
          series: [{ name: '系列 1', values: [10, 20, 30] }],
        },
      },
    ])
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const removePptxChartFromSlide = (slideIndex: number, chartIndex: number): void => {
    setPptxChartObjectOps((current) => [...current, { kind: 'remove', slideIndex, chartIndex }])
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const cyclePptxChartObjectType = (
    slideIndex: number,
    chartIndex: number,
    currentType: PptxChartData['chartType'],
  ): void => {
    const types: PptxChartData['chartType'][] = ['bar', 'line', 'pie', 'area', 'doughnut', 'radar']
    const index = types.indexOf(currentType)
    const next = types[(index + 1) % types.length]!
    setPptxChartObjectOps((current) => [
      ...current,
      { kind: 'type', slideIndex, chartIndex, chartType: next },
    ])
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const updatePptxBlock = (slideIndex: number, sourceIndex: number, text: string): void => {
    setDirty(true)
    setSaveHint('')
    setSaveError('')
    setPptxRichRunEdits((current) => {
      let removed = false
      const next = new Map(current)
      for (const key of next.keys()) {
        if (key.startsWith(`${slideIndex}:${sourceIndex}:`)) {
          next.delete(key)
          removed = true
        }
      }
      return removed ? next : current
    })
    setPptxEditorSeed((current) => {
      if (!current) return current
      return {
        ...current,
        slides: current.slides.map((slide, index) =>
          index !== slideIndex
            ? slide
            : {
                ...slide,
                blocks: slide.blocks.map((block) =>
                  block.sourceIndex === sourceIndex ? { ...block, text } : block,
                ),
              },
        ),
      }
    })
    setPptxEdits((current) => {
      const next = new Map(current)
      next.set(`${slideIndex}:${sourceIndex}`, { slideIndex, sourceIndex, text })
      return next
    })
  }

  const updatePptxShapeGeometry = (
    slideIndex: number,
    sourceIndex: number,
    patch: { x?: number; y?: number; width?: number; height?: number },
  ): void => {
    const key = `${slideIndex}:${sourceIndex}`
    setPptxGeometryEdits((current) => {
      const next = new Map(current)
      next.set(key, { ...(current.get(key) ?? {}), ...patch })
      return next
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const pptxShapeGeometryOf = (key: string): PptxShapeGeometry | null => {
    const base = pptxGeometrySeed.get(key)
    if (!base) return null
    return { ...base, ...(pptxGeometryEdits.get(key) ?? {}) }
  }

  const updatePptxShapeColor = (
    slideIndex: number,
    sourceIndex: number,
    patch: { fill?: string | null; line?: string | null },
  ): void => {
    const key = `${slideIndex}:${sourceIndex}`
    setPptxShapeColorEdits((current) => {
      const next = new Map(current)
      next.set(key, { ...(current.get(key) ?? {}), ...patch })
      return next
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const pptxShapeColorsOf = (key: string): { fill?: string | null; line?: string | null } => ({
    ...(pptxShapeColorSeed.get(key) ?? {}),
    ...(pptxShapeColorEdits.get(key) ?? {}),
  })

  const cyclePptxShapeColor = (
    slideIndex: number,
    sourceIndex: number,
    field: 'fill' | 'line',
    currentColor?: string | null,
  ): void => {
    const order: (string | null)[] = [null, 'FF0000', '2563EB', '16A34A', 'F97316']
    const index = order.indexOf(currentColor ?? null)
    const next = order[(index + 1) % order.length] ?? null
    updatePptxShapeColor(slideIndex, sourceIndex, { [field]: next })
  }

  const addPptxImageToSlide = async (slideIndex: number): Promise<void> => {
    if (pptxImageBusyKey) return
    setPptxImageBusyKey(`add:${slideIndex}`)
    setSaveError('')
    try {
      const dataUrl = await pickPptxImageDataUrl()
      if (!dataUrl) return
      const defaultWidth = 1828800
      const defaultHeight = 1371600
      const cx = pptxSlideSizeSeed?.cx ?? 12192000
      const cy = pptxSlideSizeSeed?.cy ?? 6858000
      setPptxImageLifecycleOps((current) => [
        ...current,
        {
          kind: 'add',
          slideIndex,
          dataUrl,
          width: defaultWidth,
          height: defaultHeight,
          x: Math.max(0, Math.round((cx - defaultWidth) / 2)),
          y: Math.max(0, Math.round((cy - defaultHeight) / 2)),
        },
      ])
      setDirty(true)
      setSaveHint('')
    } catch {
      setSaveError('读取图片失败，请重试')
    } finally {
      setPptxImageBusyKey(null)
    }
  }

  const removePptxImageFromSlide = (slideIndex: number, imageIndex: number): void => {
    const key = `${slideIndex}:${imageIndex}`
    if (
      pptxImageLifecycleOps.some(
        (op) =>
          op.kind === 'remove' && op.slideIndex === slideIndex && op.imageIndex === imageIndex,
      )
    ) {
      return
    }
    setPptxImageEdits((current) => {
      if (!current.has(key)) return current
      const next = new Map(current)
      next.delete(key)
      return next
    })
    setPptxImageTransformEdits((current) => {
      if (!current.has(key)) return current
      const next = new Map(current)
      next.delete(key)
      return next
    })
    setPptxImageLifecycleOps((current) => [...current, { kind: 'remove', slideIndex, imageIndex }])
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const replacePptxImage = async (slideIndex: number, imageIndex: number): Promise<void> => {
    if (pptxImageBusyKey) return
    const key = `${slideIndex}:${imageIndex}`
    setPptxImageBusyKey(key)
    setSaveError('')
    try {
      const dataUrl = await pickPptxImageDataUrl()
      if (!dataUrl) return
      setPptxImageEdits((current) => {
        const next = new Map(current)
        next.set(key, dataUrl)
        return next
      })
      setDirty(true)
      setSaveHint('')
    } catch {
      setSaveError('读取图片失败，请重试')
    } finally {
      setPptxImageBusyKey(null)
    }
  }

  const pptxImageGeometryOf = (
    key: string,
  ): { x: number; y: number; width: number; height: number } => {
    const info = pptxImageSeed.get(key)
    const edit = pptxImageGeometryEdits.get(key)
    return {
      x: edit?.x ?? info?.x ?? 914400,
      y: edit?.y ?? info?.y ?? 914400,
      width: edit?.width ?? info?.width ?? 1828800,
      height: edit?.height ?? info?.height ?? 1828800,
    }
  }

  const adjustPptxImageGeometry = (
    slideIndex: number,
    imageIndex: number,
    patch: { x?: number; y?: number; width?: number; height?: number },
  ): void => {
    const key = `${slideIndex}:${imageIndex}`
    const base = pptxImageGeometryOf(key)
    const next = {
      x: patch.x ?? base.x,
      y: patch.y ?? base.y,
      width: Math.max(91440, patch.width ?? base.width),
      height: Math.max(91440, patch.height ?? base.height),
    }
    setPptxImageGeometryEdits((current) => {
      const map = new Map(current)
      map.set(key, next)
      return map
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const pptxImageTransformOf = (key: string): { rotation: number; crop: PptxImageCrop } => {
    const info = pptxImageSeed.get(key)
    const edit = pptxImageTransformEdits.get(key)
    return {
      rotation: edit?.rotation ?? info?.rotation ?? 0,
      crop: edit?.crop ?? info?.crop ?? PPTX_EMPTY_CROP,
    }
  }

  const setPptxImageTransform = (
    slideIndex: number,
    imageIndex: number,
    next: { rotation: number; crop: PptxImageCrop },
  ): void => {
    const key = `${slideIndex}:${imageIndex}`
    setPptxImageTransformEdits((current) => {
      const map = new Map(current)
      map.set(key, next)
      return map
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const rotatePptxImage = (slideIndex: number, imageIndex: number, delta: number): void => {
    const key = `${slideIndex}:${imageIndex}`
    const current = pptxImageTransformOf(key)
    let rotation = current.rotation + delta
    while (rotation > 360) rotation -= 360
    while (rotation < -360) rotation += 360
    rotation = Math.round(rotation * 100) / 100
    setPptxImageTransform(slideIndex, imageIndex, { rotation, crop: current.crop })
  }

  const adjustPptxImageCrop = (
    slideIndex: number,
    imageIndex: number,
    side: keyof PptxImageCrop,
    delta: number,
  ): void => {
    const key = `${slideIndex}:${imageIndex}`
    const current = pptxImageTransformOf(key)
    const opposite: keyof PptxImageCrop =
      side === 'left' ? 'right' : side === 'right' ? 'left' : side === 'top' ? 'bottom' : 'top'
    const maxSide = Math.max(0, Math.min(0.9, 0.98 - current.crop[opposite]))
    const value =
      Math.round(Math.min(maxSide, Math.max(0, current.crop[side] + delta)) * 10000) / 10000
    setPptxImageTransform(slideIndex, imageIndex, {
      rotation: current.rotation,
      crop: { ...current.crop, [side]: value },
    })
  }

  const clearPptxImageCrop = (slideIndex: number, imageIndex: number): void => {
    const key = `${slideIndex}:${imageIndex}`
    const current = pptxImageTransformOf(key)
    setPptxImageTransform(slideIndex, imageIndex, {
      rotation: current.rotation,
      crop: PPTX_EMPTY_CROP,
    })
  }

  const togglePptxGroupSelect = (slideIndex: number, sourceIndex: number): void => {
    setPptxGroupSelection((current) => {
      const next = new Map(current)
      const list = [...(next.get(slideIndex) ?? [])]
      const at = list.indexOf(sourceIndex)
      if (at >= 0) list.splice(at, 1)
      else list.push(sourceIndex)
      if (list.length > 0) next.set(slideIndex, list)
      else next.delete(slideIndex)
      return next
    })
  }

  const clearPptxGroupSelection = (slideIndex: number): void => {
    setPptxGroupSelection((current) => {
      if (!current.has(slideIndex)) return current
      const next = new Map(current)
      next.delete(slideIndex)
      return next
    })
  }

  const addPptxGroupOp = (slideIndex: number, op: PptxShapeGroupOp): void => {
    setPptxGroupOps((current) => {
      const next = new Map(current)
      next.set(slideIndex, [...(current.get(slideIndex) ?? []), op])
      return next
    })
    clearPptxGroupSelection(slideIndex)
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const undoPptxGroupOp = (slideIndex: number): void => {
    setPptxGroupOps((current) => {
      const list = current.get(slideIndex)
      if (!list || list.length === 0) return current
      const next = new Map(current)
      if (list.length <= 1) next.delete(slideIndex)
      else next.set(slideIndex, list.slice(0, -1))
      return next
    })
  }

  const shiftPptxShapeLayer = (slideIndex: number, sourceIndex: number, delta: number): void => {
    const key = `${slideIndex}:${sourceIndex}`
    setPptxLayerEdits((current) => {
      const next = new Map(current)
      const value = (next.get(key) ?? 0) + delta
      if (value === 0) next.delete(key)
      else next.set(key, value)
      return next
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const pptxTransitionOf = (slideIndex: number): PptxSlideTransition | null =>
    pptxTransitionEdits.has(slideIndex)
      ? (pptxTransitionEdits.get(slideIndex) ?? null)
      : (pptxTransitionSeed.get(slideIndex) ?? null)

  const setPptxTransition = (slideIndex: number, transition: PptxSlideTransition | null): void => {
    setPptxTransitionEdits((current) => {
      const next = new Map(current)
      next.set(slideIndex, transition)
      return next
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const cyclePptxTransitionEffect = (slideIndex: number): void => {
    const current = pptxTransitionOf(slideIndex)
    const order: (PptxSlideTransitionEffect | null)[] = [null, 'fade', 'push', 'wipe', 'cut']
    const index = order.indexOf(current?.effect ?? null)
    const next = order[(index + 1) % order.length] ?? null
    if (next === null) {
      setPptxTransition(slideIndex, null)
      return
    }
    setPptxTransition(slideIndex, {
      effect: next,
      speed: current?.speed ?? 'med',
      ...(current?.advanceMs !== undefined ? { advanceMs: current.advanceMs } : {}),
    })
  }

  const cyclePptxTransitionSpeed = (slideIndex: number): void => {
    const current = pptxTransitionOf(slideIndex)
    if (!current) return
    const order: PptxSlideTransitionSpeed[] = ['slow', 'med', 'fast']
    const index = order.indexOf(current.speed ?? 'med')
    const next = order[(index + 1) % order.length] ?? 'med'
    setPptxTransition(slideIndex, { ...current, speed: next })
  }

  const cyclePptxTransitionAdvance = (slideIndex: number): void => {
    const current = pptxTransitionOf(slideIndex)
    if (!current) return
    const order: (number | undefined)[] = [undefined, 3000, 5000, 10000]
    const index = order.indexOf(current.advanceMs)
    const next = order[(index + 1) % order.length]
    const updated: PptxSlideTransition =
      next === undefined
        ? { effect: current.effect, speed: current.speed }
        : { effect: current.effect, speed: current.speed, advanceMs: next }
    setPptxTransition(slideIndex, updated)
  }

  const addPptxTableMergeOp = (
    slideIndex: number,
    sourceIndex: number,
    op: PptxTableMergeOp,
  ): void => {
    const key = `${slideIndex}:${sourceIndex}`
    setPptxTableMergeOps((current) => {
      const next = new Map(current)
      next.set(key, [...(current.get(key) ?? []), op])
      return next
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const undoPptxTableMergeOp = (slideIndex: number, sourceIndex: number): void => {
    const key = `${slideIndex}:${sourceIndex}`
    setPptxTableMergeOps((current) => {
      const list = current.get(key)
      if (!list || list.length === 0) return current
      const next = new Map(current)
      if (list.length <= 1) next.delete(key)
      else next.set(key, list.slice(0, -1))
      return next
    })
  }

  const pptxSlideHiddenOf = (slideIndex: number): boolean =>
    pptxSlideHiddenEdits.has(slideIndex)
      ? Boolean(pptxSlideHiddenEdits.get(slideIndex))
      : Boolean(pptxSlideHiddenSeed.get(slideIndex))

  const togglePptxSlideHidden = (slideIndex: number): void => {
    const nextHidden = !pptxSlideHiddenOf(slideIndex)
    setPptxSlideHiddenEdits((current) => {
      const next = new Map(current)
      next.set(slideIndex, nextHidden)
      return next
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const cyclePptxSlideLayout = (slideIndex: number): void => {
    if (!pptxLayoutSeed || pptxLayoutSeed.layouts.length === 0) return
    const current =
      pptxLayoutEdits.get(slideIndex) ??
      pptxLayoutSeed.slides.find((item) => item.slideIndex === slideIndex)?.currentLayoutPath
    const index = pptxLayoutSeed.layouts.findIndex((item) => item.layoutPath === current)
    const next = pptxLayoutSeed.layouts[(index + 1) % pptxLayoutSeed.layouts.length]
    if (!next) return
    setPptxLayoutEdits((map) => {
      const copy = new Map(map)
      copy.set(slideIndex, next.layoutPath)
      return copy
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const animationsOfSlide = (slideIndex: number): PptxAnimationEditItem[] =>
    pptxAnimationEdits.get(slideIndex) ??
    (pptxAnimationSeed.get(slideIndex) ?? []).map((item) => ({
      sourceIndex: item.sourceIndex,
      effect: item.effect,
      trigger: item.trigger,
      durationMs: item.durationMs,
      ...(item.delayMs !== undefined ? { delayMs: item.delayMs } : {}),
      ...(item.repeatCount !== undefined ? { repeatCount: item.repeatCount } : {}),
      ...(item.pathDx !== undefined ? { pathDx: item.pathDx } : {}),
      ...(item.pathDy !== undefined ? { pathDy: item.pathDy } : {}),
      ...(item.easing !== undefined ? { easing: item.easing } : {}),
    }))

  const addPptxSlideAnimation = (
    slideIndex: number,
    sourceIndex: number,
    effect: PptxAnimationEffect,
  ): void => {
    const current = animationsOfSlide(slideIndex)
    if (current.some((item) => item.sourceIndex === sourceIndex && item.effect === effect)) return
    setPptxAnimationEdits((map) => {
      const copy = new Map(map)
      copy.set(slideIndex, [
        ...current,
        {
          sourceIndex,
          effect,
          trigger: 'afterPrevious',
          durationMs: 500,
          delayMs: 0,
          repeatCount: 1,
        },
      ])
      return copy
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const removePptxSlideAnimation = (
    slideIndex: number,
    sourceIndex: number,
    effect: PptxAnimationEffect,
  ): void => {
    const current = animationsOfSlide(slideIndex).filter(
      (item) => !(item.sourceIndex === sourceIndex && item.effect === effect),
    )
    setPptxAnimationEdits((map) => {
      const copy = new Map(map)
      copy.set(slideIndex, current)
      return copy
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const clearPptxSlideAnimations = (slideIndex: number): void => {
    setPptxAnimationEdits((map) => {
      const copy = new Map(map)
      copy.set(slideIndex, [])
      return copy
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const movePptxAnimationAt = (slideIndex: number, index: number, delta: number): void => {
    const current = animationsOfSlide(slideIndex)
    const target = index + delta
    if (!current[index] || target < 0 || target >= current.length) return
    const next = [...current]
    const [moved] = next.splice(index, 1)
    if (!moved) return
    next.splice(target, 0, moved)
    setPptxAnimationEdits((map) => {
      const copy = new Map(map)
      copy.set(slideIndex, next)
      return copy
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const updatePptxAnimationAt = (
    slideIndex: number,
    index: number,
    patch: Partial<PptxAnimationEditItem>,
  ): void => {
    const current = animationsOfSlide(slideIndex)
    if (!current[index]) return
    const next = current.map((item, i) => (i === index ? { ...item, ...patch } : item))
    setPptxAnimationEdits((map) => {
      const copy = new Map(map)
      copy.set(slideIndex, next)
      return copy
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const pptxAnimationTriggerLabel = (trigger: PptxAnimationInfo['trigger']): string =>
    trigger === 'onClick'
      ? '点击时'
      : trigger === 'withPrevious'
        ? '与上一动画同时'
        : '上一动画之后'

  const cyclePptxAnimationTrigger = (slideIndex: number, index: number): void => {
    const item = animationsOfSlide(slideIndex)[index]
    if (!item) return
    const order = ['onClick', 'withPrevious', 'afterPrevious'] as const
    const next = order[(order.indexOf(item.trigger) + 1) % order.length]!
    updatePptxAnimationAt(slideIndex, index, { trigger: next })
  }

  const cyclePptxAnimationDuration = (slideIndex: number, index: number): void => {
    const item = animationsOfSlide(slideIndex)[index]
    if (!item) return
    const order = [300, 500, 800, 1000, 2000, 3000]
    const currentIndex = order.indexOf(item.durationMs)
    const next = order[(currentIndex + 1) % order.length]!
    updatePptxAnimationAt(slideIndex, index, { durationMs: next })
  }

  const cyclePptxAnimationDelay = (slideIndex: number, index: number): void => {
    const item = animationsOfSlide(slideIndex)[index]
    if (!item) return
    const order = [0, 300, 500, 1000, 2000, 3000]
    const currentIndex = order.indexOf(item.delayMs ?? 0)
    const next = order[(currentIndex + 1) % order.length]!
    updatePptxAnimationAt(slideIndex, index, { delayMs: next })
  }

  const cyclePptxAnimationRepeat = (slideIndex: number, index: number): void => {
    const item = animationsOfSlide(slideIndex)[index]
    if (!item) return
    const order = [1, 2, 3, 5]
    const currentIndex = order.indexOf(item.repeatCount ?? 1)
    const next = order[(currentIndex + 1) % order.length]!
    updatePptxAnimationAt(slideIndex, index, { repeatCount: next })
  }

  const cyclePptxAnimationPath = (slideIndex: number, index: number): void => {
    const item = animationsOfSlide(slideIndex)[index]
    if (!item) return
    const order = [
      { pathDx: 0.25, pathDy: 0 },
      { pathDx: 0, pathDy: -0.25 },
      { pathDx: -0.25, pathDy: 0 },
      { pathDx: 0, pathDy: 0.25 },
      { pathDx: 0.25, pathDy: 0.25 },
    ]
    const currentIndex = order.findIndex(
      (entry) => entry.pathDx === (item.pathDx ?? 0.25) && entry.pathDy === (item.pathDy ?? 0),
    )
    const next = order[(currentIndex + 1) % order.length] ?? order[0]!
    updatePptxAnimationAt(slideIndex, index, next)
  }

  const cyclePptxAnimationEasing = (slideIndex: number, index: number): void => {
    const item = animationsOfSlide(slideIndex)[index]
    if (!item) return
    const order = ['none', 'easeIn', 'easeOut', 'easeInOut'] as const
    const currentIndex = order.indexOf((item.easing ?? 'none') as (typeof order)[number])
    updatePptxAnimationAt(slideIndex, index, { easing: order[(currentIndex + 1) % order.length]! })
  }

  const updatePptxSlideSize = (patch: { cx?: number; cy?: number }): void => {
    const base =
      pptxSlideSizeEdit ??
      (pptxSlideSizeSeed ? { cx: pptxSlideSizeSeed.cx, cy: pptxSlideSizeSeed.cy } : null)
    if (!base) return
    const clamp = (value: number): number => Math.max(914400, Math.min(51206400, Math.round(value)))
    const next = {
      cx: patch.cx !== undefined ? clamp(patch.cx) : base.cx,
      cy: patch.cy !== undefined ? clamp(patch.cy) : base.cy,
    }
    if (next.cx === base.cx && next.cy === base.cy) return
    setPptxSlideSizeEdit(next)
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const pptxChartDataOf = (key: string): PptxChartData | null =>
    pptxChartEdits.get(key) ?? pptxChartSeed.get(key)?.data ?? null

  const setPptxChartData = (key: string, next: PptxChartData): void => {
    setPptxChartEdits((current) => {
      const map = new Map(current)
      map.set(key, next)
      return map
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const confirmPptxChartDraft = (): void => {
    const draft = pptxChartDraft
    if (!draft) return
    const data = pptxChartDataOf(draft.chartKey)
    if (!data) {
      setPptxChartDraft(null)
      return
    }
    const text = draft.text.trim()
    if (draft.kind === 'value') {
      const numeric = Number(text)
      if (!text || !Number.isFinite(numeric)) {
        setSaveError('请输入有效数字')
        return
      }
      const seriesIndex = draft.seriesIndex
      const valueIndex = draft.valueIndex
      if (seriesIndex === undefined || valueIndex === undefined) return
      const series = data.series.map((item, index) =>
        index === seriesIndex
          ? {
              ...item,
              values: item.values.map((value, valueAt) =>
                valueAt === valueIndex ? numeric : value,
              ),
            }
          : item,
      )
      setPptxChartData(draft.chartKey, { ...data, series })
    } else if (draft.kind === 'title') {
      if (!text) {
        setSaveError('图表标题不能为空')
        return
      }
      setPptxChartData(draft.chartKey, { ...data, title: text })
    } else {
      if (!text) {
        setSaveError('系列名称不能为空')
        return
      }
      const seriesIndex = draft.seriesIndex
      if (seriesIndex === undefined) return
      const series = data.series.map((item, index) =>
        index === seriesIndex ? { ...item, name: text } : item,
      )
      setPptxChartData(draft.chartKey, { ...data, series })
    }
    setPptxChartDraft(null)
    setSaveError('')
  }

  const pptxNotesOf = (slideIndex: number): string =>
    pptxNotesEdits.has(slideIndex)
      ? (pptxNotesEdits.get(slideIndex) ?? '')
      : (pptxNotesSeed.get(slideIndex) ?? '')

  const updatePptxSpeakerNotes = (slideIndex: number, text: string): void => {
    setPptxNotesEdits((current) => {
      const next = new Map(current)
      next.set(slideIndex, text)
      return next
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const updatePptxBlockStyle = (
    slideIndex: number,
    sourceIndex: number,
    patch: { fontSizePt?: number | null; bold?: boolean | null; color?: string | null },
  ): void => {
    const key = `${slideIndex}:${sourceIndex}`
    setPptxStyleEdits((current) => {
      const next = new Map(current)
      next.set(key, { ...(current.get(key) ?? {}), ...patch })
      return next
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const cyclePptxBlockColor = (
    slideIndex: number,
    sourceIndex: number,
    currentColor?: string | null,
  ): void => {
    const order: (string | null)[] = [null, 'FF0000', '2563EB', '16A34A']
    const index = order.indexOf(currentColor ?? null)
    const next = order[(index + 1) % order.length] ?? null
    updatePptxBlockStyle(slideIndex, sourceIndex, { color: next })
  }

  const pptxTableCellStyleOf = (
    key: string,
  ): { fill?: string | null; align?: PptxTableCellAlign | null } => ({
    ...(pptxTableCellStyleSeed.get(key) ?? {}),
    ...(pptxCellStyleEdits.get(key) ?? {}),
  })

  const updatePptxTableCellStyle = (
    slideIndex: number,
    sourceIndex: number,
    row: number,
    col: number,
    patch: { fill?: string | null; align?: PptxTableCellAlign | null },
  ): void => {
    const key = `${slideIndex}:${sourceIndex}:${row}:${col}`
    setPptxCellStyleEdits((current) => {
      const next = new Map(current)
      next.set(key, { ...(current.get(key) ?? {}), ...patch })
      return next
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const cyclePptxTableCellFill = (
    slideIndex: number,
    sourceIndex: number,
    row: number,
    col: number,
    currentColor?: string | null,
  ): void => {
    const order: (string | null)[] = [null, 'FF0000', '2563EB', '16A34A', 'F97316']
    const index = order.indexOf(currentColor ?? null)
    const next = order[(index + 1) % order.length] ?? null
    updatePptxTableCellStyle(slideIndex, sourceIndex, row, col, { fill: next })
  }

  const cyclePptxTableCellAlign = (
    slideIndex: number,
    sourceIndex: number,
    row: number,
    col: number,
    currentAlign?: PptxTableCellAlign | null,
  ): void => {
    const order: (PptxTableCellAlign | null)[] = [null, 'center', 'right']
    const index = order.indexOf(currentAlign ?? null)
    const next = order[(index + 1) % order.length] ?? null
    updatePptxTableCellStyle(slideIndex, sourceIndex, row, col, { align: next })
  }

  const addPptxTableStructureOp = (
    slideIndex: number,
    sourceIndex: number,
    op: PptxTableStructureOp,
  ): void => {
    const key = `${slideIndex}:${sourceIndex}`
    setPptxTableStructureEdits((current) => {
      const next = new Map(current)
      next.set(key, [...(current.get(key) ?? []), op])
      return next
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const updatePptxCell = (
    slideIndex: number,
    sourceIndex: number,
    row: number,
    col: number,
    text: string,
  ): void => {
    setDirty(true)
    setSaveHint('')
    setSaveError('')
    setPptxEditorSeed((current) => {
      if (!current) return current
      return {
        ...current,
        slides: current.slides.map((slide, index) =>
          index !== slideIndex
            ? slide
            : {
                ...slide,
                tables: slide.tables.map((table) =>
                  table.sourceIndex !== sourceIndex
                    ? table
                    : {
                        ...table,
                        cells: table.cells.map((cell) =>
                          cell.row === row && cell.col === col ? { ...cell, text } : cell,
                        ),
                      },
                ),
              },
        ),
      }
    })
    setPptxCellEdits((current) => {
      const next = new Map(current)
      next.set(`${slideIndex}:${sourceIndex}:${row}:${col}`, {
        slideIndex,
        sourceIndex,
        row,
        col,
        text,
      })
      return next
    })
  }

  const addPptxTextBox = (slideIndex: number): void => {
    const key = pptxBoxKeyRef.current
    pptxBoxKeyRef.current += 1
    setPptxNewBoxes((current) => [...current, { key, slideIndex, text: '' }])
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const updatePptxNewBoxText = (key: number, text: string): void => {
    setPptxNewBoxes((current) => current.map((box) => (box.key === key ? { ...box, text } : box)))
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const removePptxNewBox = (key: number): void => {
    setPptxNewBoxes((current) => current.filter((box) => box.key !== key))
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const addPptxDuplicate = (slideIndex: number): void => {
    const key = pptxDupKeyRef.current
    pptxDupKeyRef.current += 1
    setPptxDuplicates((current) => [...current, { key, slideIndex }])
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const removePptxDuplicate = (key: number): void => {
    setPptxDuplicates((current) => current.filter((item) => item.key !== key))
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const markPptxSlideRemoved = (slideIndex: number): void => {
    if (!pptxSeed) return
    if (pptxRemovedSlides.includes(slideIndex)) {
      setPptxRemovedSlides((current) => current.filter((index) => index !== slideIndex))
    } else {
      if (pptxRemovedSlides.length + 1 >= pptxSeed.slides.length) {
        setSaveError('至少保留一页幻灯片')
        return
      }
      setPptxRemovedSlides((current) => [...current, slideIndex])
    }
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const markPptxBlankSlideAdded = (): void => {
    setPptxAddedBlankSlides((current) => current + 1)
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const undoPptxBlankSlideAdded = (): void => {
    setPptxAddedBlankSlides((current) => Math.max(0, current - 1))
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const togglePptxBlockDelete = (slideIndex: number, sourceIndex: number): void => {
    const key = `${slideIndex}:${sourceIndex}`
    setPptxDeletedBlocks((current) => {
      const next = new Map(current)
      if (next.has(key)) next.delete(key)
      else next.set(key, { slideIndex, sourceIndex })
      return next
    })
    setPptxEdits((current) => {
      if (!current.has(key)) return current
      const next = new Map(current)
      next.delete(key)
      return next
    })
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  const movePptxSlide = (from: number, to: number): void => {
    const seed = pptxEditorSeed
    if (!seed) return
    const count = seed.slides.length
    if (from < 0 || from >= count || to < 0 || to >= count) return
    if (from === to) return
    const movedOrder = seed.slides.map((_, index) => index)
    const movedPosition = movedOrder.splice(from, 1)[0]
    if (movedPosition === undefined) return
    movedOrder.splice(to, 0, movedPosition)
    const oldToNew = new Map<number, number>()
    movedOrder.forEach((oldIndex, newIndex) => oldToNew.set(oldIndex, newIndex))
    setPptxEditorSeed((current) => {
      if (!current) return current
      const nextSlides = [...current.slides]
      const moved = nextSlides.splice(from, 1)[0]
      if (!moved) return current
      nextSlides.splice(to, 0, moved)
      return { ...current, slides: nextSlides }
    })
    setPptxSlideOrder((current) => {
      const base = current ?? seed.slides.map((_, index) => index)
      const next = [...base]
      const item = next.splice(from, 1)[0]
      if (item === undefined) return current
      next.splice(to, 0, item)
      return next
    })
    setPptxEdits((current) => {
      if (current.size === 0) return current
      const next = new Map<string, PptxTextBlockEdit>()
      for (const edit of current.values()) {
        const slideIndex = oldToNew.get(edit.slideIndex)
        if (slideIndex === undefined) continue
        next.set(`${slideIndex}:${edit.sourceIndex}`, { ...edit, slideIndex })
      }
      return next
    })
    setPptxCellEdits((current) => {
      if (current.size === 0) return current
      const next = new Map<string, PptxTableCellEdit>()
      for (const edit of current.values()) {
        const slideIndex = oldToNew.get(edit.slideIndex)
        if (slideIndex === undefined) continue
        next.set(`${slideIndex}:${edit.sourceIndex}:${edit.row}:${edit.col}`, {
          ...edit,
          slideIndex,
        })
      }
      return next
    })
    setPptxNewBoxes((current) =>
      current.map((box) => ({
        ...box,
        slideIndex: oldToNew.get(box.slideIndex) ?? box.slideIndex,
      })),
    )
    setPptxDeletedBlocks((current) => {
      if (current.size === 0) return current
      const next = new Map<string, { slideIndex: number; sourceIndex: number }>()
      for (const block of current.values()) {
        const slideIndex = oldToNew.get(block.slideIndex)
        if (slideIndex === undefined) continue
        next.set(`${slideIndex}:${block.sourceIndex}`, {
          slideIndex,
          sourceIndex: block.sourceIndex,
        })
      }
      return next
    })
    setPptxDuplicates((current) =>
      current.map((item) => ({
        ...item,
        slideIndex: oldToNew.get(item.slideIndex) ?? item.slideIndex,
      })),
    )
    setPptxRemovedSlides((current) => current.map((index) => oldToNew.get(index) ?? index))
    setPptxStyleEdits((current) => {
      if (current.size === 0) return current
      const next = new Map<
        string,
        { fontSizePt?: number | null; bold?: boolean | null; color?: string | null }
      >()
      for (const [key, style] of current) {
        const [slideIndex, sourceIndex] = key.split(':').map(Number)
        if (slideIndex === undefined) continue
        const mapped = oldToNew.get(slideIndex)
        if (mapped === undefined) continue
        next.set(`${mapped}:${sourceIndex}`, style)
      }
      return next
    })
    setPptxGeometryEdits((current) => {
      if (current.size === 0) return current
      const next = new Map<string, { x?: number; y?: number; width?: number; height?: number }>()
      for (const [key, geometry] of current) {
        const [slideIndex, sourceIndex] = key.split(':').map(Number)
        if (slideIndex === undefined) continue
        const mapped = oldToNew.get(slideIndex)
        if (mapped === undefined) continue
        next.set(`${mapped}:${sourceIndex}`, geometry)
      }
      return next
    })
    setPptxRichRunEdits((current) => {
      if (current.size === 0) return current
      const next = new Map<string, PptxRichTextRunEdit>()
      for (const [key, edit] of current) {
        const [slideIndex] = key.split(':').map(Number)
        if (slideIndex === undefined) continue
        const mapped = oldToNew.get(slideIndex)
        if (mapped === undefined) continue
        const suffix = key.slice(key.indexOf(':') + 1)
        next.set(`${mapped}:${suffix}`, { ...edit, slideIndex: mapped })
      }
      return next
    })
    setPptxShapeColorEdits((current) => {
      if (current.size === 0) return current
      const next = new Map<string, { fill?: string | null; line?: string | null }>()
      for (const [key, colors] of current) {
        const [slideIndex, sourceIndex] = key.split(':').map(Number)
        if (slideIndex === undefined) continue
        const mapped = oldToNew.get(slideIndex)
        if (mapped === undefined) continue
        next.set(`${mapped}:${sourceIndex}`, colors)
      }
      return next
    })
    setPptxImageEdits((current) => {
      if (current.size === 0) return current
      const next = new Map<string, string>()
      for (const [key, dataUrl] of current) {
        const [slideIndex, imageIndex] = key.split(':').map(Number)
        if (slideIndex === undefined || imageIndex === undefined) continue
        const mapped = oldToNew.get(slideIndex)
        if (mapped === undefined) continue
        next.set(`${mapped}:${imageIndex}`, dataUrl)
      }
      return next
    })
    setPptxImageTransformEdits((current) => {
      if (current.size === 0) return current
      const next = new Map<string, { rotation: number; crop: PptxImageCrop }>()
      for (const [key, transform] of current) {
        const [slideIndex, imageIndex] = key.split(':').map(Number)
        if (slideIndex === undefined || imageIndex === undefined) continue
        const mapped = oldToNew.get(slideIndex)
        if (mapped === undefined) continue
        next.set(`${mapped}:${imageIndex}`, transform)
      }
      return next
    })
    setPptxImageGeometryEdits((current) => {
      if (current.size === 0) return current
      const next = new Map<string, { x?: number; y?: number; width?: number; height?: number }>()
      for (const [key, geometry] of current) {
        const [slideIndex, imageIndex] = key.split(':').map(Number)
        if (slideIndex === undefined || imageIndex === undefined) continue
        const mapped = oldToNew.get(slideIndex)
        if (mapped === undefined) continue
        next.set(`${mapped}:${imageIndex}`, geometry)
      }
      return next
    })
    setPptxImageLifecycleOps((current) =>
      current.length === 0
        ? current
        : current.map((op) => ({
            ...op,
            slideIndex: oldToNew.get(op.slideIndex) ?? op.slideIndex,
          })),
    )
    setPptxActiveImageKey(null)
    setPptxActiveShapeKey(null)
    setPptxLayerEdits((current) => {
      if (current.size === 0) return current
      const next = new Map<string, number>()
      for (const [key, delta] of current) {
        const [slideIndex, sourceIndex] = key.split(':').map(Number)
        if (slideIndex === undefined || sourceIndex === undefined) continue
        const mapped = oldToNew.get(slideIndex)
        if (mapped === undefined) continue
        next.set(`${mapped}:${sourceIndex}`, delta)
      }
      return next
    })
    setPptxGroupSelection((current) => {
      if (current.size === 0) return current
      const next = new Map<number, number[]>()
      for (const [slideIndex, list] of current) {
        const mapped = oldToNew.get(slideIndex)
        if (mapped === undefined) continue
        next.set(mapped, list)
      }
      return next
    })
    setPptxGroupOps((current) => {
      if (current.size === 0) return current
      const next = new Map<number, PptxShapeGroupOp[]>()
      for (const [slideIndex, ops] of current) {
        const mapped = oldToNew.get(slideIndex)
        if (mapped === undefined) continue
        next.set(mapped, ops)
      }
      return next
    })
    setPptxTransitionEdits((current) => {
      if (current.size === 0) return current
      const next = new Map<number, PptxSlideTransition | null>()
      for (const [slideIndex, transition] of current) {
        const mapped = oldToNew.get(slideIndex)
        if (mapped === undefined) continue
        next.set(mapped, transition)
      }
      return next
    })
    setPptxTableMergeOps((current) => {
      if (current.size === 0) return current
      const next = new Map<string, PptxTableMergeOp[]>()
      for (const [key, ops] of current) {
        const [slideIndex, sourceIndex] = key.split(':').map(Number)
        if (slideIndex === undefined || sourceIndex === undefined) continue
        const mapped = oldToNew.get(slideIndex)
        if (mapped === undefined) continue
        next.set(`${mapped}:${sourceIndex}`, ops)
      }
      return next
    })
    setPptxSlideHiddenEdits((current) => {
      if (current.size === 0) return current
      const next = new Map<number, boolean>()
      for (const [slideIndex, hidden] of current) {
        const mapped = oldToNew.get(slideIndex)
        if (mapped === undefined) continue
        next.set(mapped, hidden)
      }
      return next
    })
    setPptxLayoutEdits((current) => {
      if (current.size === 0) return current
      const next = new Map<number, string>()
      for (const [slideIndex, layoutPath] of current) {
        const mapped = oldToNew.get(slideIndex)
        if (mapped === undefined) continue
        next.set(mapped, layoutPath)
      }
      return next
    })
    setPptxAnimationEdits((current) => {
      if (current.size === 0) return current
      const next = new Map<number, PptxAnimationEditItem[]>()
      for (const [slideIndex, items] of current) {
        const mapped = oldToNew.get(slideIndex)
        if (mapped === undefined) continue
        next.set(mapped, items)
      }
      return next
    })
    setPptxChartEdits((current) => {
      if (current.size === 0) return current
      const next = new Map<string, PptxChartData>()
      for (const [key, data] of current) {
        const [slideIndex, chartIndex] = key.split(':').map(Number)
        if (slideIndex === undefined || chartIndex === undefined) continue
        const mapped = oldToNew.get(slideIndex)
        if (mapped === undefined) continue
        next.set(`${mapped}:${chartIndex}`, data)
      }
      return next
    })
    setPptxChartObjectOps((current) =>
      current.length === 0
        ? current
        : current.map((op) => ({
            ...op,
            slideIndex: oldToNew.get(op.slideIndex) ?? op.slideIndex,
          })),
    )
    setPptxNotesEdits((current) => {
      if (current.size === 0) return current
      const next = new Map<number, string>()
      for (const [slideIndex, text] of current) {
        const mapped = oldToNew.get(slideIndex)
        if (mapped === undefined) continue
        next.set(mapped, text)
      }
      return next
    })
    setPptxCellStyleEdits((current) => {
      if (current.size === 0) return current
      const next = new Map<string, { fill?: string | null; align?: PptxTableCellAlign | null }>()
      for (const [key, style] of current) {
        const [slideIndex, sourceIndex, row, col] = key.split(':').map(Number)
        if (slideIndex === undefined || sourceIndex === undefined) continue
        const mapped = oldToNew.get(slideIndex)
        if (mapped === undefined) continue
        next.set(`${mapped}:${sourceIndex}:${row}:${col}`, style)
      }
      return next
    })
    setPptxTableStructureEdits((current) => {
      if (current.size === 0) return current
      const next = new Map<string, PptxTableStructureOp[]>()
      for (const [key, ops] of current) {
        const [slideIndex, sourceIndex] = key.split(':').map(Number)
        if (slideIndex === undefined || sourceIndex === undefined) continue
        const mapped = oldToNew.get(slideIndex)
        if (mapped === undefined) continue
        next.set(`${mapped}:${sourceIndex}`, ops)
      }
      return next
    })
    setPptxChartDraft(null)
    setDirty(true)
    setSaveHint('')
    setSaveError('')
  }

  useEffect(() => {
    void load()
  }, [load])

  const activeTable = bitable ? (bitable.tables[tableIndex] ?? bitable.tables[0]) : undefined
  const activeView = activeTable
    ? (activeTable.views[viewIndex] ?? activeTable.views[0] ?? null)
    : null
  const visibleBitableRecords = activeTable
    ? queryBitableRecords(activeTable, activeView, bitableQuery, bitable ?? undefined).slice(0, 100)
    : []
  const multiPickerField =
    activeTable && multiPicker
      ? (activeTable.fields.find((field) => field.id === multiPicker.fieldId) ?? null)
      : null
  const multiPickerRecord =
    activeTable && multiPicker
      ? (activeTable.records.find((record) => record.id === multiPicker.recordId) ?? null)
      : null
  const multiPickerValues =
    multiPickerField &&
    multiPickerRecord &&
    Array.isArray(multiPickerRecord.cells[multiPickerField.id])
      ? (multiPickerRecord.cells[multiPickerField.id] as string[])
      : []
  const bitableConfigField =
    activeTable && bitableFieldConfigId
      ? (activeTable.fields.find((field) => field.id === bitableFieldConfigId) ?? null)
      : null
  const bitableConfigOptions = bitableOptionDrafts ?? bitableConfigField?.options ?? []

  const xlsxCanSave =
    xlsxEdits.size > 0 ||
    xlsxStyleEdits.size > 0 ||
    xlsxMergeEdits.size > 0 ||
    xlsxSizeEdits.size > 0 ||
    xlsxFeatureEdits.size > 0 ||
    xlsxAddedSheets.length > 0 ||
    xlsxDeletedSheets.length > 0 ||
    xlsxRenames.size > 0 ||
    xlsxOrder !== null ||
    xlsxHiddenEdits.size > 0 ||
    xlsxChartObjectOps.length > 0

  const xlsxActiveCellStyle =
    xlsxActiveCell && xlsxSeed?.sheets[xlsxSheetIndex]
      ? (xlsxSeed.sheets[xlsxSheetIndex]!.styles?.[xlsxActiveCell.row]?.[xlsxActiveCell.col] ??
        null)
      : null

  const xlsxMergeRangeText =
    xlsxMergeAnchor && xlsxActiveCell
      ? `${xlsxCellRef(
          Math.min(xlsxMergeAnchor.row, xlsxActiveCell.row),
          Math.min(xlsxMergeAnchor.col, xlsxActiveCell.col),
        )}:${xlsxCellRef(
          Math.max(xlsxMergeAnchor.row, xlsxActiveCell.row),
          Math.max(xlsxMergeAnchor.col, xlsxActiveCell.col),
        )}`
      : null

  const xlsxActiveRowHidden = xlsxActiveCell
    ? (xlsxSeed?.sheets[xlsxSheetIndex]?.hiddenRows ?? []).includes(xlsxActiveCell.row + 1)
    : false
  const xlsxActiveColHidden = xlsxActiveCell
    ? (xlsxSeed?.sheets[xlsxSheetIndex]?.hiddenCols ?? []).includes(xlsxActiveCell.col)
    : false

  const activeDocxTable = docxActiveCell
    ? (docxSeed?.tables.find((table) => table.sourceIndex === docxActiveCell.tableIndex) ?? null)
    : null
  const activeDocxCellStyle: DocxTableCellStyle =
    activeDocxTable && docxActiveCell
      ? (docxTableCellStyleEdits.get(
          `${docxActiveCell.tableIndex}:${docxActiveCell.row}:${docxActiveCell.col}`,
        ) ??
        activeDocxTable.cellStyles[docxActiveCell.row]?.[docxActiveCell.col] ??
        {})
      : {}

  const pptxCanSave =
    pptxEdits.size > 0 ||
    pptxStyleEdits.size > 0 ||
    pptxRichRunEdits.size > 0 ||
    pptxGeometryEdits.size > 0 ||
    pptxCellEdits.size > 0 ||
    pptxShapeColorEdits.size > 0 ||
    pptxImageEdits.size > 0 ||
    pptxImageLifecycleOps.length > 0 ||
    pptxImageTransformEdits.size > 0 ||
    pptxImageGeometryEdits.size > 0 ||
    pptxLayerEdits.size > 0 ||
    pptxGroupOps.size > 0 ||
    pptxTransitionEdits.size > 0 ||
    pptxTableMergeOps.size > 0 ||
    pptxSlideHiddenEdits.size > 0 ||
    pptxSlideSizeEdit !== null ||
    pptxLayoutEdits.size > 0 ||
    pptxAnimationEdits.size > 0 ||
    pptxChartEdits.size > 0 ||
    pptxChartObjectOps.length > 0 ||
    pptxNotesEdits.size > 0 ||
    pptxCellStyleEdits.size > 0 ||
    pptxTableStructureEdits.size > 0 ||
    pptxNewBoxes.length > 0 ||
    pptxDeletedBlocks.size > 0 ||
    pptxSlideOrder !== null ||
    pptxDuplicates.length > 0 ||
    pptxRemovedSlides.length > 0 ||
    pptxAddedBlankSlides > 0

  const bitableViewType = activeView?.type ?? 'grid'
  const kanbanGroups =
    activeTable && bitableViewType === 'kanban'
      ? groupBitableRecords(
          activeTable,
          visibleBitableRecords,
          activeView?.groupBy,
          bitable ?? undefined,
        )
      : []
  const calendarResult =
    activeTable && bitableViewType === 'calendar'
      ? buildBitableCalendar(activeTable, visibleBitableRecords, activeView, bitable ?? undefined)
      : null
  const ganttResult =
    activeTable && bitableViewType === 'gantt'
      ? buildBitableGantt(activeTable, visibleBitableRecords, activeView, bitable ?? undefined)
      : null
  const dashboardWidgets =
    activeTable && bitableViewType === 'dashboard'
      ? buildBitableDashboard(activeTable, visibleBitableRecords, activeView, bitable ?? undefined)
      : []

  // 拖拽手势合并为一步撤销：按下时记基线快照，松手/被中断时若确实移动过才压栈。
  const commitBoardDrag = (): void => {
    const base = boardDragStartDocRef.current
    boardDragStartDocRef.current = null
    const current = boardRef.current
    if (!base || !current || base === current) return
    boardHistoryRef.current = pushHistory(boardHistoryRef.current, base)
    setBoardHistoryState({ canUndo: true, canRedo: false })
  }

  const boardPanResponder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderGrant: (evt) => {
      const touches = evt.nativeEvent.touches
      if (touches.length === 2) {
        const first = touches[0]
        const second = touches[1]
        if (first && second) {
          pinchRef.current = Math.hypot(first.pageX - second.pageX, first.pageY - second.pageY)
        }
        dragStartRef.current = null
        return
      }
      const lx = evt.nativeEvent.locationX
      const ly = evt.nativeEvent.locationY
      const hit = [...(board?.elements ?? [])]
        .reverse()
        .find((el) => lx >= el.x && lx <= el.x + el.w && ly >= el.y && ly <= el.y + el.h)
      dragStartRef.current = hit ? { id: hit.id, x: hit.x, y: hit.y } : null
      boardDragStartDocRef.current = hit ? boardRef.current : null
    },
    onPanResponderMove: (evt, gesture) => {
      const touches = evt.nativeEvent.touches
      if (touches.length === 2) {
        const first = touches[0]
        const second = touches[1]
        if (!first || !second) return
        const distance = Math.hypot(first.pageX - second.pageX, first.pageY - second.pageY)
        const previous = pinchRef.current
        if (previous && previous > 0) {
          setBoardScale((prev) => Math.min(2, Math.max(0.5, prev * (distance / previous))))
        }
        pinchRef.current = distance
        return
      }
      const start = dragStartRef.current
      if (!start) return
      const current = boardRef.current
      if (!current) return
      const next = updateBoardElement(current, start.id, {
        x: start.x + Math.round(gesture.dx),
        y: start.y + Math.round(gesture.dy),
      })
      if (next === current) return
      setDirty(true)
      setSaveHint('')
      setSaveError('')
      boardRef.current = next
      setBoard(next)
    },
    onPanResponderRelease: () => {
      commitBoardDrag()
      dragStartRef.current = null
      pinchRef.current = null
    },
    onPanResponderTerminate: () => {
      commitBoardDrag()
      dragStartRef.current = null
      pinchRef.current = null
    },
  })

  const exportBitableCsv = async (): Promise<void> => {
    if (!activeTable) return
    try {
      const exportRows = queryBitableRecords(activeTable, activeView, '', bitable ?? undefined)
      const csv = bitableTableToCsv(activeTable, exportRows, bitable ?? undefined)
      const fileName = `${(activeTable.name || 'table').replace(/[\\/:*?"<>|]/g, '_')}.csv`
      const dir = FileSystem.cacheDirectory
      const uri = dir ? `${dir}${fileName}` : ''
      if (uri) {
        await FileSystem.writeAsStringAsync(uri, csv, { encoding: FileSystem.EncodingType.UTF8 })
      }
      const outcome = await share(
        { title: fileName, text: csv, ...(uri ? { fileUri: uri } : {}) },
        { channel: 'system' },
      )
      if (outcome === 'failed') setSaveError('导出失败')
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : '导出失败')
    }
  }

  const nonDocxAiTarget = buildNonDocxAiTargets()
  const nonDocxAiText =
    nonDocxAiTarget && nonDocxAiTarget.lines.length > 0 ? nonDocxAiTarget.lines.join('\n') : null
  const applyNonDocxAiText = (merged: string): string | null =>
    buildNonDocxAiTargets()?.apply(merged.split('\n')) ?? '当前文档没有可修订的文字'

  return (
    <View className="flex-1 bg-background">
      <NavChrome>
        <NavBar title={name} />
      </NavChrome>

      <View
        className="flex-row justify-end gap-4 px-2"
        style={{ paddingTop: rnSpacingFor.pagePadTop }}
      >
        {collabScope && collab.connected ? (
          <Text
            testID="office-collab-status"
            className="mr-auto text-xs text-muted-foreground"
          >
            {collab.peers.length > 1 ? `${collab.peers.length} 人在线协同` : '协同已连接'}
          </Text>
        ) : null}
        {officeReadOnlyKind && officeBytes && officeEditMode ? (
          <Button
            variant="ghost"
            size="auto"
            testID="office-preview-back"
            onPress={() => setOfficeEditMode(false)}
          >
            <Text className="text-xs text-primary">阅读预览</Text>
          </Button>
        ) : null}
        {nonDocxAiText !== null ? (
          <Button
            variant="ghost"
            size="auto"
            testID="office-text-ai-toggle"
            onPress={() => setOfficeTextAiOpen((open) => !open)}
          >
            <Text className="text-xs text-primary">{officeTextAiOpen ? '收起 AI 修订' : 'AI 修订'}</Text>
          </Button>
        ) : null}
        <Button variant="ghost" size="auto" onPress={() => setShowVersions((v) => !v)}>
          <Text className="text-xs text-primary">{showVersions ? '收起版本历史' : '版本历史'}</Text>
        </Button>
        <Button variant="ghost" size="auto" onPress={() => setShowMembers((v) => !v)}>
          <Text className="text-xs text-primary">{showMembers ? '收起协作成员' : '协作成员'}</Text>
        </Button>
      </View>
      {showMembers ? <OfficeFileMembersPanel fileId={fileId} /> : null}
      {officeTextAiOpen && nonDocxAiText !== null ? (
        <OfficeTextAiRevision
          sourceText={nonDocxAiText}
          onApply={applyNonDocxAiText}
          onClose={() => setOfficeTextAiOpen(false)}
        />
      ) : null}
      {showVersions ? (
        <OfficeFileVersionsPanel
          fileId={fileId}
          fileName={name}
          onRolledBack={() => {
            void load()
          }}
        />
      ) : null}

      {status === 'loading' ? (
        <View className="flex-1 items-center justify-center" testID="office-file-loading">
          <Loading size={ICON_SIZES.xl} />
        </View>
      ) : status === 'error' ? (
        <View className="flex-1 items-center justify-center gap-2 p-6">
          <Text className="text-center text-sm text-destructive">{error}</Text>
          <Button variant="ghost" size="auto" onPress={() => void load()}>
            <Text className="text-center text-sm text-primary">点击重试</Text>
          </Button>
        </View>
      ) : status === 'done' && officeReadOnlyKind && officeBytes && !officeEditMode ? (
        <OfficeReadOnlyPreview
          fileId={fileId}
          fileName={name}
          kind={officeReadOnlyKind}
          bytes={officeBytes}
          onRequestEdit={() => setOfficeEditMode(true)}
        />
      ) : mindnote ? (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            paddingTop: rnSpacingFor.pagePadTop,
            paddingHorizontal: rnSpacingFor.pagePadX,
            paddingBottom: rnSpacingFor.pageBottom,
            gap: rnSpacing.sm,
          }}
        >
          <View className="flex-row items-center justify-between">
            <Text className="flex-1 text-xs text-muted-foreground">
              {saveError || saveHint || (dirty ? '有未保存修改' : '思维笔记')}
            </Text>
            <Button variant="ghost" size="auto" onPress={() => void exportMindnoteMarkdown()}>
              <Text className="text-sm text-primary">导出 MD</Text>
            </Button>
            <Button variant="ghost" size="auto" onPress={undoMindnote}>
              <Text
                className={
                  mindnoteHistoryState.canUndo
                    ? 'text-sm text-primary'
                    : 'text-sm text-muted-foreground'
                }
              >
                撤销
              </Text>
            </Button>
            <Button variant="ghost" size="auto" onPress={redoMindnote}>
              <Text
                className={
                  mindnoteHistoryState.canRedo
                    ? 'text-sm text-primary'
                    : 'text-sm text-muted-foreground'
                }
              >
                重做
              </Text>
            </Button>
            <Button
              variant="ghost"
              size="auto"
              onPress={() => {
                if (dirty && !saving) void saveMindnote()
              }}
            >
              <Text
                className={
                  dirty && !saving
                    ? 'text-sm font-medium text-primary'
                    : 'text-sm text-muted-foreground'
                }
              >
                {saving ? '保存中…' : '保存'}
              </Text>
            </Button>
          </View>
          <Input
            plain
            className="rounded-md border border-line-container px-2 py-1 text-sm text-foreground"
            value={mindnote.title}
            placeholder="思维笔记标题"
            onChangeText={(text) => {
              setDirty(true)
              setSaveHint('')
              setSaveError('')
              applyMindnote((current) => (current ? renameMindNoteDoc(current, text) : current))
            }}
          />
          {flattenMindNoteOutline(mindnote).map(({ node, depth, hasChildren }) => (
            <View
              key={node.id}
              className="flex-row items-center gap-1"
              style={{ paddingLeft: depth * 16 }}
            >
              <Button
                variant="ghost"
                size="auto"
                onPress={() =>
                  applyMindnote((current) =>
                    current ? toggleMindNoteCollapsed(current, node.id) : current,
                  )
                }
              >
                {depth === 0 ? (
                  <Diamond size={ICON_SIZES.md} color={tk.text.secondary} />
                ) : hasChildren ? (
                  node.collapsed ? (
                    <ChevronRight size={ICON_SIZES.md} color={tk.text.secondary} />
                  ) : (
                    <ChevronDown size={ICON_SIZES.md} color={tk.text.secondary} />
                  )
                ) : (
                  <Dot size={ICON_SIZES.md} color={tk.text.secondary} />
                )}
              </Button>
              <Input
                plain
                className="flex-1 rounded-md border border-line-container px-1 py-0.5 text-sm text-foreground"
                value={node.text}
                placeholder="输入节点内容"
                onChangeText={(text) => {
                  setDirty(true)
                  setSaveHint('')
                  setSaveError('')
                  applyMindnote((current) =>
                    current ? updateMindNoteText(current, node.id, text) : current,
                  )
                }}
              />
              <Button
                variant="ghost"
                size="auto"
                onPress={() => {
                  setDirty(true)
                  setSaveHint('')
                  applyMindnote((current) =>
                    current ? addMindNoteChild(current, node.id, '新节点') : current,
                  )
                }}
              >
                <Text className="text-xs text-primary">＋</Text>
              </Button>
              <Button
                variant="ghost"
                size="auto"
                onPress={() => {
                  setDirty(true)
                  setSaveHint('')
                  applyMindnote((current) =>
                    current ? addMindNoteSibling(current, node.id, '新节点') : current,
                  )
                }}
              >
                <Text className="text-xs text-primary">同级</Text>
              </Button>
              <Button
                variant="ghost"
                size="auto"
                onPress={() => {
                  setDirty(true)
                  setSaveHint('')
                  setSaveError('')
                  applyMindnote((current) =>
                    current ? indentMindNoteNode(current, node.id) : current,
                  )
                }}
              >
                <Text className="text-xs text-primary">⇥</Text>
              </Button>
              <Button
                variant="ghost"
                size="auto"
                onPress={() => {
                  setDirty(true)
                  setSaveHint('')
                  setSaveError('')
                  applyMindnote((current) =>
                    current ? outdentMindNoteNode(current, node.id) : current,
                  )
                }}
              >
                <Text className="text-xs text-primary">⇤</Text>
              </Button>
              {depth > 0 ? (
                <Button
                  variant="ghost"
                  size="auto"
                  onPress={() => {
                    setDirty(true)
                    setSaveHint('')
                    applyMindnote((current) =>
                      current ? removeMindNoteNode(current, node.id) : current,
                    )
                  }}
                >
                  <Text className="text-xs text-destructive">删</Text>
                </Button>
              ) : null}
            </View>
          ))}
        </ScrollView>
      ) : board ? (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            paddingTop: rnSpacingFor.pagePadTop,
            paddingHorizontal: rnSpacingFor.pagePadX,
            paddingBottom: rnSpacingFor.pageBottom,
          }}
        >
          <View className="mb-2 flex-row items-center justify-between">
            <Text className="flex-1 text-xs text-muted-foreground">
              {saveError || saveHint || (dirty ? '有未保存修改' : '画板')}
            </Text>
            <Button variant="ghost" size="auto" onPress={() => void exportBoardSvg()}>
              <Text className="text-sm text-primary">导出 SVG</Text>
            </Button>
            <Button variant="ghost" size="auto" onPress={undoBoard}>
              <Text
                className={
                  boardHistoryState.canUndo
                    ? 'text-sm text-primary'
                    : 'text-sm text-muted-foreground'
                }
              >
                撤销
              </Text>
            </Button>
            <Button variant="ghost" size="auto" onPress={redoBoard}>
              <Text
                className={
                  boardHistoryState.canRedo
                    ? 'text-sm text-primary'
                    : 'text-sm text-muted-foreground'
                }
              >
                重做
              </Text>
            </Button>
            <Button
              variant="ghost"
              size="auto"
              onPress={() => {
                if (dirty && !saving) saveBoard()
              }}
            >
              <Text
                className={
                  dirty && !saving
                    ? 'text-sm font-medium text-primary'
                    : 'text-sm text-muted-foreground'
                }
              >
                {saving ? '保存中…' : '保存'}
              </Text>
            </Button>
          </View>
          <Input
            plain
            className="mb-2 rounded-md border border-line-container px-2 py-1 text-sm text-foreground"
            value={board.name}
            placeholder="画板名称"
            onChangeText={(text) => {
              setDirty(true)
              setSaveHint('')
              setSaveError('')
              applyBoard((current) => (current ? renameBoardDoc(current, text) : current))
            }}
          />
          {board.elements.length === 0 ? (
            <EmptyState
              dense
              title="画板还是空的"
              aiPrompt="我在办公文件的画板里看到还没有任何元素，请告诉我怎样添加便签、文本或矩形。"
              colorScheme={resolvedTheme}
            />
          ) : (
            <ScrollView horizontal>
              <View
                {...boardPanResponder.panHandlers}
                style={{
                  width: Math.max(960, ...board.elements.map((el) => el.x + el.w + 40), 0),
                  height: Math.max(600, ...board.elements.map((el) => el.y + el.h + 40), 0),
                  transform: [{ scale: boardScale }],
                }}
              >
                {(board.connectors ?? []).map((connector) => {
                  const points = boardConnectorEndpoints(board, connector)
                  if (!points) return null
                  const dx = points.x2 - points.x1
                  const dy = points.y2 - points.y1
                  const length = Math.sqrt(dx * dx + dy * dy)
                  const angle = (Math.atan2(dy, dx) * 180) / Math.PI
                  return (
                    <View
                      key={connector.id}
                      className="bg-muted-foreground"
                      style={{
                        position: 'absolute',
                        left: (points.x1 + points.x2) / 2 - length / 2,
                        top: (points.y1 + points.y2) / 2,
                        width: length,
                        height: rnSpacing['2xs'],
                        transform: [{ rotate: `${angle}deg` }],
                      }}
                    />
                  )
                })}
                {board.elements.map((el) => (
                  <View
                    key={el.id}
                    style={{
                      position: 'absolute',
                      left: el.x,
                      top: el.y,
                      width: el.w,
                      height: el.h,
                      ...(el.color ? { backgroundColor: el.color } : {}),
                    }}
                    className="items-center justify-center overflow-hidden rounded-md border border-line-container p-1"
                  >
                    <Text className="text-center text-sm text-foreground" numberOfLines={3}>
                      {el.text || (el.type === 'rect' ? '' : el.type === 'note' ? '便签' : '文本')}
                    </Text>
                  </View>
                ))}
              </View>
            </ScrollView>
          )}
          <View className="mt-4 gap-2">
            <Text className="text-xs font-medium text-muted-foreground">编辑元素</Text>
            {board.elements.map((el) => (
              <View key={el.id} className="gap-1 rounded border border-line-container p-2">
                {el.type === 'rect' ? (
                  <Text className="text-xs text-muted-foreground">
                    矩形（{el.w}×{el.h}）
                  </Text>
                ) : (
                  <Input
                    plain
                    className="rounded-md border border-line-container px-1 py-0.5 text-sm text-foreground"
                    value={el.text}
                    placeholder={el.type === 'note' ? '便签内容' : '文本内容'}
                    onChangeText={(text) => {
                      setDirty(true)
                      setSaveHint('')
                      setSaveError('')
                      applyBoard((current) =>
                        current ? updateBoardElement(current, el.id, { text }) : current,
                      )
                    }}
                  />
                )}
                <View className="flex-row flex-wrap gap-3">
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() => {
                      setDirty(true)
                      setSaveHint('')
                      setSaveError('')
                      applyBoard((current) =>
                        current ? updateBoardElement(current, el.id, { x: el.x - 20 }) : current,
                      )
                    }}
                  >
                    <ChevronLeft size={ICON_SIZES.md} color={tk.text.primary} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() => {
                      setDirty(true)
                      setSaveHint('')
                      setSaveError('')
                      applyBoard((current) =>
                        current ? updateBoardElement(current, el.id, { x: el.x + 20 }) : current,
                      )
                    }}
                  >
                    <ChevronRight size={ICON_SIZES.md} color={tk.text.primary} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() => {
                      setDirty(true)
                      setSaveHint('')
                      setSaveError('')
                      applyBoard((current) =>
                        current ? updateBoardElement(current, el.id, { y: el.y - 20 }) : current,
                      )
                    }}
                  >
                    <Text className="text-xs text-primary">↑</Text>
                  </Button>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() => {
                      setDirty(true)
                      setSaveHint('')
                      setSaveError('')
                      applyBoard((current) =>
                        current ? updateBoardElement(current, el.id, { y: el.y + 20 }) : current,
                      )
                    }}
                  >
                    <Text className="text-xs text-primary">↓</Text>
                  </Button>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() => {
                      setDirty(true)
                      setSaveHint('')
                      setSaveError('')
                      applyBoard((current) =>
                        current
                          ? updateBoardElement(current, el.id, { w: Math.max(8, el.w - 20) })
                          : current,
                      )
                    }}
                  >
                    <Text className="text-xs text-primary">宽−</Text>
                  </Button>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() => {
                      setDirty(true)
                      setSaveHint('')
                      setSaveError('')
                      applyBoard((current) =>
                        current ? updateBoardElement(current, el.id, { w: el.w + 20 }) : current,
                      )
                    }}
                  >
                    <Text className="text-xs text-primary">宽＋</Text>
                  </Button>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() => {
                      setDirty(true)
                      setSaveHint('')
                      setSaveError('')
                      applyBoard((current) =>
                        current
                          ? updateBoardElement(current, el.id, { h: Math.max(8, el.h - 20) })
                          : current,
                      )
                    }}
                  >
                    <Text className="text-xs text-primary">高−</Text>
                  </Button>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() => {
                      setDirty(true)
                      setSaveHint('')
                      setSaveError('')
                      applyBoard((current) =>
                        current ? updateBoardElement(current, el.id, { h: el.h + 20 }) : current,
                      )
                    }}
                  >
                    <Text className="text-xs text-primary">高＋</Text>
                  </Button>
                </View>
                <View className="flex-row flex-wrap gap-3">
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() => {
                      setDirty(true)
                      setSaveHint('')
                      applyBoard((current) => {
                        if (!current) return current
                        const index = BOARD_NOTE_COLORS.indexOf(el.color ?? '')
                        const color = BOARD_NOTE_COLORS[(index + 1) % BOARD_NOTE_COLORS.length]
                        return updateBoardElement(current, el.id, { color })
                      })
                    }}
                  >
                    <Text className="text-xs text-primary">换色</Text>
                  </Button>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() => {
                      if (linkFromId && linkFromId !== el.id) {
                        setDirty(true)
                        setSaveHint('')
                        applyBoard((current) =>
                          current ? addBoardConnector(current, linkFromId, el.id) : current,
                        )
                        setLinkFromId(null)
                      } else {
                        setLinkFromId(linkFromId === el.id ? null : el.id)
                      }
                    }}
                  >
                    <Text className="text-xs text-primary">
                      {linkFromId === el.id ? '取消连线' : linkFromId ? '连到此处' : '连线'}
                    </Text>
                  </Button>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() => {
                      setDirty(true)
                      setSaveHint('')
                      applyBoard((current) =>
                        current ? duplicateBoardElement(current, el.id) : current,
                      )
                    }}
                  >
                    <Text className="text-xs text-primary">复制</Text>
                  </Button>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() => {
                      setDirty(true)
                      setSaveHint('')
                      applyBoard((current) =>
                        current ? bringBoardElementToFront(current, el.id) : current,
                      )
                    }}
                  >
                    <Text className="text-xs text-primary">置顶</Text>
                  </Button>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() => {
                      setDirty(true)
                      setSaveHint('')
                      applyBoard((current) =>
                        current ? sendBoardElementToBack(current, el.id) : current,
                      )
                    }}
                  >
                    <Text className="text-xs text-primary">置底</Text>
                  </Button>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() => {
                      setDirty(true)
                      setSaveHint('')
                      applyBoard((current) =>
                        current ? removeBoardElement(current, el.id) : current,
                      )
                    }}
                  >
                    <Text className="text-xs text-destructive">删除</Text>
                  </Button>
                </View>
              </View>
            ))}
            {(board.connectors ?? []).length > 0 ? (
              <View className="mt-2 gap-2">
                <Text className="text-xs font-medium text-muted-foreground">连线</Text>
                {(board.connectors ?? []).map((connector) => (
                  <View key={connector.id} className="flex-row items-center gap-2">
                    <Text className="text-xs text-muted-foreground" numberOfLines={1}>
                      {(board.elements.find((el) => el.id === connector.from)?.text || '元素') +
                        ' → ' +
                        (board.elements.find((el) => el.id === connector.to)?.text || '元素')}
                    </Text>
                    <Input
                      plain
                      className="flex-1 rounded-md border border-line-container px-1 py-0.5 text-xs text-foreground"
                      value={connector.label ?? ''}
                      placeholder="连线标签"
                      onChangeText={(label) => {
                        setDirty(true)
                        setSaveHint('')
                        setSaveError('')
                        applyBoard((current) =>
                          current
                            ? updateBoardConnectorLabel(current, connector.id, label)
                            : current,
                        )
                      }}
                    />
                    <Button
                      variant="ghost"
                      size="auto"
                      onPress={() => {
                        setDirty(true)
                        setSaveHint('')
                        applyBoard((current) =>
                          current ? removeBoardConnector(current, connector.id) : current,
                        )
                      }}
                    >
                      <Text className="text-xs text-destructive">删</Text>
                    </Button>
                  </View>
                ))}
              </View>
            ) : null}
            <Button
              variant="ghost"
              size="auto"
              onPress={() => {
                setDirty(true)
                setSaveHint('')
                applyBoard((current) =>
                  current
                    ? addBoardElement(
                        current,
                        createBoardElement('note', {
                          x: 40 + current.elements.length * 24,
                          y: 40 + current.elements.length * 24,
                          text: '新便签',
                        }),
                      )
                    : current,
                )
              }}
            >
              <Text className="text-sm text-primary">＋ 添加便签</Text>
            </Button>
            <Button
              variant="ghost"
              size="auto"
              onPress={() => {
                setDirty(true)
                setSaveHint('')
                setSaveError('')
                applyBoard((current) =>
                  current
                    ? addBoardElement(
                        current,
                        createBoardElement('text', {
                          x: 40 + current.elements.length * 24,
                          y: 40 + current.elements.length * 24,
                          text: '新文本',
                        }),
                      )
                    : current,
                )
              }}
            >
              <Text className="text-sm text-primary">＋ 添加文本</Text>
            </Button>
            <Button
              variant="ghost"
              size="auto"
              onPress={() => {
                setDirty(true)
                setSaveHint('')
                setSaveError('')
                applyBoard((current) =>
                  current
                    ? addBoardElement(
                        current,
                        createBoardElement('rect', {
                          x: 40 + current.elements.length * 24,
                          y: 40 + current.elements.length * 24,
                          text: '',
                        }),
                      )
                    : current,
                )
              }}
            >
              <Text className="text-sm text-primary">＋ 添加矩形</Text>
            </Button>{' '}
          </View>
        </ScrollView>
      ) : docxSeed ? (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            paddingTop: rnSpacingFor.pagePadTop,
            paddingHorizontal: rnSpacingFor.pagePadX,
            paddingBottom: rnSpacingFor.pageBottom,
            gap: rnSpacing.sm,
          }}
        >
          <View className="flex-row items-center justify-between">
            <Text className="flex-1 text-xs text-muted-foreground">
              {saveError ||
                saveHint ||
                (dirty
                  ? '有未保存修改'
                  : docxSeed.tables.length > 0
                    ? `Word 文档 · ${docxSeed.bodyParagraphIndexes.length} 段 · ${docxSeed.tables.length} 个表格`
                    : `Word 文档 · ${docxSeed.bodyParagraphIndexes.length} 段`)}
            </Text>
            <Button
              variant="ghost"
              size="auto"
              onPress={() => {
                if (dirty && !saving) void saveDocx()
              }}
            >
              <Text
                className={
                  dirty && !saving
                    ? 'text-sm font-medium text-primary'
                    : 'text-sm text-muted-foreground'
                }
              >
                {saving ? '保存中…' : '保存'}
              </Text>
            </Button>
            <Button
              variant="ghost"
              size="auto"
              onPress={() => {
                setDocxAiOpen((open) => !open)
                setDocxAiScope(null)
                setDocxAiResult(null)
                setDocxAiError('')
              }}
            >
              <Text className="text-sm text-primary">AI 修订</Text>
            </Button>
          </View>
          {docxAiOpen ? (
            <View
              testID="docx-ai-revise-panel"
              className="gap-2 rounded-md border border-line-container p-2"
            >
              <Text className="text-xs text-muted-foreground">
                {docxAiScope === null ? 'AI 修订 · 整篇文档' : `AI 修订 · 第 ${docxAiScope + 1} 段`}
              </Text>
              <Input
                plain
                className="rounded-md border border-line-container px-2 py-1 text-sm text-foreground"
                value={docxAiInstruction}
                placeholder="修订要求（如：更正式、精简）"
                onChangeText={setDocxAiInstruction}
              />
              <View className="flex-row flex-wrap items-center gap-2">
                <Button
                  variant="ghost"
                  size="auto"
                  disabled={docxAiLoading}
                  onPress={() => {
                    void runDocxAiRevision(docxAiScope)
                  }}
                >
                  <Text className="text-sm text-primary">
                    {docxAiLoading ? '修订中…' : '开始修订'}
                  </Text>
                </Button>
                <Button
                  variant="ghost"
                  size="auto"
                  onPress={() => {
                    setDocxAiOpen(false)
                    setDocxAiResult(null)
                    setDocxAiError('')
                  }}
                >
                  <Text className="text-sm text-muted-foreground">收起</Text>
                </Button>
                {docxAiResult ? (
                  <>
                    <Button
                      variant="ghost"
                      size="auto"
                      onPress={() =>
                        setDocxAiResult((current) =>
                          current
                            ? {
                                ...current,
                                accepted: new Set(current.diff.hunks.map((hunk) => hunk.id)),
                              }
                            : current,
                        )
                      }
                    >
                      <Text className="text-xs text-primary">全部接受</Text>
                    </Button>
                    <Button
                      variant="ghost"
                      size="auto"
                      onPress={() =>
                        setDocxAiResult((current) =>
                          current ? { ...current, accepted: new Set<number>() } : current,
                        )
                      }
                    >
                      <Text className="text-xs text-primary">全部驳回</Text>
                    </Button>
                    <Button variant="ghost" size="auto" onPress={applyDocxAiResult}>
                      <Text className="text-xs text-primary">应用修订</Text>
                    </Button>
                  </>
                ) : null}
              </View>
              {docxAiError ? (
                <Text className="text-xs text-muted-foreground">{docxAiError}</Text>
              ) : null}
              {docxAiResult ? (
                <View className="gap-2">
                  <Text className="text-xs text-muted-foreground">
                    {docxAiResult.diff.hunks.length === 0
                      ? '没有需要调整的内容'
                      : `共 ${docxAiResult.diff.hunks.length} 处修改`}
                  </Text>
                  {docxAiResult.diff.hunks.map((hunk) => {
                    const accepted = docxAiResult.accepted.has(hunk.id)
                    const before = hunk.rows
                      .filter((row) => row.oldLine)
                      .map((row) => row.oldLine?.text ?? '')
                      .join('\n')
                    const after = hunk.rows
                      .filter((row) => row.newLine)
                      .map((row) => row.newLine?.text ?? '')
                      .join('\n')
                    return (
                      <View
                        key={hunk.id}
                        testID={`docx-ai-revise-hunk-${hunk.id}`}
                        className="gap-1 rounded-md border border-line-container p-2"
                      >
                        {before ? (
                          <Text className="text-xs text-muted-foreground">{before}</Text>
                        ) : null}
                        {after ? <Text className="text-xs text-foreground">{after}</Text> : null}
                        <Button
                          variant="ghost"
                          size="auto"
                          onPress={() => toggleDocxAiHunk(hunk.id)}
                        >
                          <Text className="text-xs text-primary">
                            {accepted ? '保留修改' : '驳回修改'}
                          </Text>
                        </Button>
                      </View>
                    )
                  })}
                </View>
              ) : null}
            </View>
          ) : null}
          <View className="flex-row items-center gap-1">
            <Input
              plain
              className="flex-1 rounded-md border border-line-container px-2 py-1 text-sm text-foreground"
              value={docxCustomColorDraft}
              placeholder="自定义字色（六位色值，如 FF8800）"
              onChangeText={setDocxCustomColorDraft}
            />
          </View>
          {docxSeed.bodyParagraphIndexes.length === 0 && docxSeed.tables.length === 0 ? (
            <Text className="text-sm text-muted-foreground">没有可编辑的段落文本</Text>
          ) : (
            docxSeed.bodyParagraphIndexes.map((paragraphIndex) => {
              const paragraphRuns = docxRunSeed.get(paragraphIndex) ?? []
              const paragraphOriginal = paragraphRuns.map((run) => run.text).join('')
              const paragraphTextChanged =
                (docxSeed.paragraphs[paragraphIndex] ?? '') !== paragraphOriginal
              return (
                <View key={paragraphIndex} className="gap-1">
                  <Input
                    plain
                    className="rounded-md border border-line-container px-2 py-1 text-sm text-foreground"
                    value={docxSeed.paragraphs[paragraphIndex] ?? ''}
                    placeholder={`第 ${paragraphIndex + 1} 段`}
                    onChangeText={(next) => {
                      setDirty(true)
                      setSaveHint('')
                      setSaveError('')
                      setDocxRunEdits((current) => {
                        let removed = false
                        const nextEdits = new Map(current)
                        for (const key of nextEdits.keys()) {
                          if (key.startsWith(`${paragraphIndex}:`)) {
                            nextEdits.delete(key)
                            removed = true
                          }
                        }
                        return removed ? nextEdits : current
                      })
                      setDocxSeed((current) =>
                        current
                          ? {
                              ...current,
                              paragraphs: current.paragraphs.map((item, i) =>
                                i === paragraphIndex ? next : item,
                              ),
                            }
                          : current,
                      )
                    }}
                  />
                  <View className="flex-row">
                    <Button
                      variant="ghost"
                      size="auto"
                      onPress={() => {
                        setDocxAiOpen(true)
                        setDocxAiScope(paragraphIndex)
                        setDocxAiResult(null)
                        setDocxAiError('')
                      }}
                    >
                      <Text className="text-xs text-primary">AI 修订本段</Text>
                    </Button>
                  </View>
                  <View className="flex-row flex-wrap items-center gap-1">
                    <Button
                      variant="ghost"
                      size="auto"
                      onPress={() => toggleDocxParagraphMark(paragraphIndex, 'bold')}
                    >
                      <Text className="text-xs text-primary">
                        {(docxSeed.paragraphMarks[paragraphIndex]?.bold ?? false)
                          ? '取消加粗'
                          : '加粗'}
                      </Text>
                    </Button>
                    <Button
                      variant="ghost"
                      size="auto"
                      onPress={() => toggleDocxParagraphMark(paragraphIndex, 'italic')}
                    >
                      <Text className="text-xs text-primary">
                        {(docxSeed.paragraphMarks[paragraphIndex]?.italic ?? false)
                          ? '取消斜体'
                          : '斜体'}
                      </Text>
                    </Button>
                    <Button
                      variant="ghost"
                      size="auto"
                      onPress={() => toggleDocxParagraphMark(paragraphIndex, 'underline')}
                    >
                      <Text className="text-xs text-primary">
                        {(docxSeed.paragraphMarks[paragraphIndex]?.underline ?? false)
                          ? '取消下划线'
                          : '下划线'}
                      </Text>
                    </Button>
                    <Button
                      variant="ghost"
                      size="auto"
                      onPress={() => adjustDocxParagraphFontSize(paragraphIndex, -2)}
                    >
                      <Text className="text-xs text-primary">字号-</Text>
                    </Button>
                    <Text className="text-xs text-muted-foreground">
                      {`字号 ${docxSeed.paragraphTextStyles[paragraphIndex]?.fontSize ?? 12}`}
                    </Text>
                    <Button
                      variant="ghost"
                      size="auto"
                      onPress={() => adjustDocxParagraphFontSize(paragraphIndex, 2)}
                    >
                      <Text className="text-xs text-primary">字号+</Text>
                    </Button>
                    <Button
                      variant="ghost"
                      size="auto"
                      onPress={() => cycleDocxParagraphColor(paragraphIndex)}
                    >
                      <Text className="text-xs text-primary">
                        {docxColorLabel(docxSeed.paragraphTextStyles[paragraphIndex]?.color)}
                      </Text>
                    </Button>
                    <Button
                      variant="ghost"
                      size="auto"
                      onPress={() => cycleDocxParagraphFont(paragraphIndex)}
                    >
                      <Text className="text-xs text-primary">
                        {docxFontLabel(docxSeed.paragraphTextStyles[paragraphIndex]?.fontFamily)}
                      </Text>
                    </Button>
                    <Button
                      variant="ghost"
                      size="auto"
                      onPress={() => applyDocxCustomColor(paragraphIndex)}
                    >
                      <Text className="text-xs text-primary">应用自定义色</Text>
                    </Button>
                    <Button
                      variant="ghost"
                      size="auto"
                      onPress={() => cycleDocxParagraphAlign(paragraphIndex)}
                    >
                      <Text className="text-xs text-primary">
                        {docxAlignLabel(docxSeed.paragraphAligns[paragraphIndex] ?? 'left')}
                      </Text>
                    </Button>
                    <Button
                      variant="ghost"
                      size="auto"
                      onPress={() => deleteDocxParagraph(paragraphIndex)}
                    >
                      <Text className="text-xs text-destructive">删除</Text>
                    </Button>
                  </View>
                  {paragraphRuns.length > 0 && !paragraphTextChanged ? (
                    <View className="gap-1 rounded-md border border-line-container px-2 py-1">
                      <Text className="text-xs text-muted-foreground">局部文字片段格式</Text>
                      {paragraphRuns.map((run) => {
                        const effective = docxRunEffectiveOf(run)
                        return (
                          <View
                            key={`docx-run-${paragraphIndex}-${run.runIndex}`}
                            className="flex-row flex-wrap items-center gap-1"
                          >
                            <Text className="text-xs text-muted-foreground">
                              {`片段 ${run.runIndex + 1}「${docxRunSnippet(run.text)}」`}
                            </Text>
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() => toggleDocxRunMark(run, 'bold')}
                            >
                              <Text className="text-xs text-primary">
                                {effective.bold ? '取消加粗' : '加粗'}
                              </Text>
                            </Button>
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() => toggleDocxRunMark(run, 'italic')}
                            >
                              <Text className="text-xs text-primary">
                                {effective.italic ? '取消斜体' : '斜体'}
                              </Text>
                            </Button>
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() => toggleDocxRunMark(run, 'underline')}
                            >
                              <Text className="text-xs text-primary">
                                {effective.underline ? '取消下划线' : '下划线'}
                              </Text>
                            </Button>
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() => adjustDocxRunFontSize(run, -2)}
                            >
                              <Text className="text-xs text-primary">字号-</Text>
                            </Button>
                            <Text className="text-xs text-muted-foreground">
                              {`${effective.fontSize ?? 12}`}
                            </Text>
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() => adjustDocxRunFontSize(run, 2)}
                            >
                              <Text className="text-xs text-primary">字号+</Text>
                            </Button>
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() => cycleDocxRunColor(run)}
                            >
                              <Text className="text-xs text-primary">
                                {effective.color ? `颜色 ${effective.color}` : '文字颜色'}
                              </Text>
                            </Button>
                          </View>
                        )
                      })}
                    </View>
                  ) : paragraphRuns.length > 0 && paragraphTextChanged ? (
                    <Text className="text-xs text-muted-foreground">
                      本段文字已改动，保存后可重新编辑局部片段格式
                    </Text>
                  ) : null}
                </View>
              )
            })
          )}
          {docxSeed.bodyParagraphIndexes.length > 0 ? (
            <Button variant="ghost" size="auto" onPress={addDocxParagraph}>
              <Text className="text-sm text-primary">＋ 新增段落</Text>
            </Button>
          ) : null}
          {docxSeed.tables.map((table) => (
            <View key={`docx-table-${table.sourceIndex}`} className="gap-1">
              <Text className="text-xs font-medium text-muted-foreground">
                {`表格 ${table.sourceIndex + 1}（${table.rowCount} 行 × ${table.colCount} 列）`}
              </Text>
              <View className="flex-row flex-wrap items-center gap-1">
                <Button
                  variant="ghost"
                  size="auto"
                  onPress={() => patchDocxTableLevel(table.sourceIndex, { tableAlign: 'left' })}
                >
                  <Text className="text-xs text-primary">整表左对齐</Text>
                </Button>
                <Button
                  variant="ghost"
                  size="auto"
                  onPress={() => patchDocxTableLevel(table.sourceIndex, { tableAlign: 'center' })}
                >
                  <Text className="text-xs text-primary">整表居中</Text>
                </Button>
                <Button
                  variant="ghost"
                  size="auto"
                  onPress={() => patchDocxTableLevel(table.sourceIndex, { tableAlign: 'right' })}
                >
                  <Text className="text-xs text-primary">整表右对齐</Text>
                </Button>
                <Button
                  variant="ghost"
                  size="auto"
                  onPress={() =>
                    patchDocxTableLevel(table.sourceIndex, {
                      repeatHeader: !(
                        docxTableEdits.get(table.sourceIndex)?.repeatHeader ?? table.repeatHeader
                      ),
                    })
                  }
                >
                  <Text className="text-xs text-primary">
                    {(docxTableEdits.get(table.sourceIndex)?.repeatHeader ?? table.repeatHeader)
                      ? '取消标题行重复'
                      : '标题行跨页重复'}
                  </Text>
                </Button>
                <Button
                  variant="ghost"
                  size="auto"
                  onPress={() => toggleDocxTableBorders(table.sourceIndex)}
                >
                  <Text className="text-xs text-primary">
                    {(() => {
                      const borders = docxTableEffectiveBorders(table.sourceIndex)
                      return borders &&
                        borders.top &&
                        borders.right &&
                        borders.bottom &&
                        borders.left &&
                        borders.insideH &&
                        borders.insideV
                        ? '清除边框设置'
                        : '设置表格边框'
                    })()}
                  </Text>
                </Button>
                <Button
                  variant="ghost"
                  size="auto"
                  onPress={() => adjustDocxTableCellPadding(table.sourceIndex, -60)}
                >
                  <Text className="text-xs text-primary">内边距-</Text>
                </Button>
                <Text className="text-xs text-muted-foreground">
                  {`内边距 ${Math.round(docxTableEffectivePadding(table.sourceIndex) / 20)} 磅`}
                </Text>
                <Button
                  variant="ghost"
                  size="auto"
                  onPress={() => adjustDocxTableCellPadding(table.sourceIndex, 60)}
                >
                  <Text className="text-xs text-primary">内边距+</Text>
                </Button>
              </View>
              {docxActiveCell && docxActiveCell.tableIndex === table.sourceIndex ? (
                <View className="flex-row flex-wrap items-center gap-1">
                  <Text className="text-xs text-muted-foreground">
                    {`当前单元格 ${docxActiveCell.row + 1} 行 ${docxActiveCell.col + 1} 列`}
                  </Text>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() =>
                      patchDocxTableCellStyle(
                        docxActiveCell.tableIndex,
                        docxActiveCell.row,
                        docxActiveCell.col,
                        { bold: !(activeDocxCellStyle.bold === true) },
                      )
                    }
                  >
                    <Text className="text-xs text-primary">
                      {activeDocxCellStyle.bold ? '取消加粗' : '加粗'}
                    </Text>
                  </Button>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() =>
                      patchDocxTableCellStyle(
                        docxActiveCell.tableIndex,
                        docxActiveCell.row,
                        docxActiveCell.col,
                        { italic: !(activeDocxCellStyle.italic === true) },
                      )
                    }
                  >
                    <Text className="text-xs text-primary">
                      {activeDocxCellStyle.italic ? '取消斜体' : '斜体'}
                    </Text>
                  </Button>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() => {
                      const base = activeDocxCellStyle.fontSize ?? 12
                      patchDocxTableCellStyle(
                        docxActiveCell.tableIndex,
                        docxActiveCell.row,
                        docxActiveCell.col,
                        { fontSize: Math.min(72, Math.max(6, base - 2)) },
                      )
                    }}
                  >
                    <Text className="text-xs text-primary">字号-</Text>
                  </Button>
                  <Text className="text-xs text-muted-foreground">
                    {`字号 ${activeDocxCellStyle.fontSize ?? 12}`}
                  </Text>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() => {
                      const base = activeDocxCellStyle.fontSize ?? 12
                      patchDocxTableCellStyle(
                        docxActiveCell.tableIndex,
                        docxActiveCell.row,
                        docxActiveCell.col,
                        { fontSize: Math.min(72, Math.max(6, base + 2)) },
                      )
                    }}
                  >
                    <Text className="text-xs text-primary">字号+</Text>
                  </Button>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() =>
                      patchDocxTableCellStyle(
                        docxActiveCell.tableIndex,
                        docxActiveCell.row,
                        docxActiveCell.col,
                        { shade: activeDocxCellStyle.shade === 'FFF2CC' ? null : 'FFF2CC' },
                      )
                    }
                  >
                    <Text className="text-xs text-primary">
                      {activeDocxCellStyle.shade === 'FFF2CC' ? '取消底纹' : '浅黄底纹'}
                    </Text>
                  </Button>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() =>
                      patchDocxTableCellStyle(
                        docxActiveCell.tableIndex,
                        docxActiveCell.row,
                        docxActiveCell.col,
                        { align: 'left' },
                      )
                    }
                  >
                    <Text className="text-xs text-primary">左对齐</Text>
                  </Button>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() =>
                      patchDocxTableCellStyle(
                        docxActiveCell.tableIndex,
                        docxActiveCell.row,
                        docxActiveCell.col,
                        { align: 'center' },
                      )
                    }
                  >
                    <Text className="text-xs text-primary">居中</Text>
                  </Button>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() =>
                      patchDocxTableCellStyle(
                        docxActiveCell.tableIndex,
                        docxActiveCell.row,
                        docxActiveCell.col,
                        { align: 'right' },
                      )
                    }
                  >
                    <Text className="text-xs text-primary">右对齐</Text>
                  </Button>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() =>
                      patchDocxTableCellStyle(
                        docxActiveCell.tableIndex,
                        docxActiveCell.row,
                        docxActiveCell.col,
                        { vertical: 'top' },
                      )
                    }
                  >
                    <Text className="text-xs text-primary">靠上</Text>
                  </Button>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() =>
                      patchDocxTableCellStyle(
                        docxActiveCell.tableIndex,
                        docxActiveCell.row,
                        docxActiveCell.col,
                        { vertical: 'center' },
                      )
                    }
                  >
                    <Text className="text-xs text-primary">垂直居中</Text>
                  </Button>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() =>
                      patchDocxTableCellStyle(
                        docxActiveCell.tableIndex,
                        docxActiveCell.row,
                        docxActiveCell.col,
                        { vertical: 'bottom' },
                      )
                    }
                  >
                    <Text className="text-xs text-primary">靠下</Text>
                  </Button>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() => {
                      const borders = activeDocxCellStyle.borders
                      const allOn =
                        borders !== null &&
                        borders !== undefined &&
                        borders.top &&
                        borders.right &&
                        borders.bottom &&
                        borders.left
                      patchDocxTableCellStyle(
                        docxActiveCell.tableIndex,
                        docxActiveCell.row,
                        docxActiveCell.col,
                        {
                          borders: allOn
                            ? null
                            : { top: true, right: true, bottom: true, left: true },
                        },
                      )
                    }}
                  >
                    <Text className="text-xs text-primary">
                      {(() => {
                        const borders = activeDocxCellStyle.borders
                        return borders &&
                          borders.top &&
                          borders.right &&
                          borders.bottom &&
                          borders.left
                          ? '清除单元格边框'
                          : '设置单元格边框'
                      })()}
                    </Text>
                  </Button>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() =>
                      mergeDocxTableCellRight(
                        docxActiveCell.tableIndex,
                        docxActiveCell.row,
                        docxActiveCell.col,
                      )
                    }
                  >
                    <Text className="text-xs text-primary">向右合并</Text>
                  </Button>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() =>
                      mergeDocxTableCellDown(
                        docxActiveCell.tableIndex,
                        docxActiveCell.row,
                        docxActiveCell.col,
                      )
                    }
                  >
                    <Text className="text-xs text-primary">向下合并</Text>
                  </Button>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() =>
                      unmergeDocxTableCell(
                        docxActiveCell.tableIndex,
                        docxActiveCell.row,
                        docxActiveCell.col,
                      )
                    }
                  >
                    <Text className="text-xs text-destructive">取消合并</Text>
                  </Button>
                  {(docxTableEdits.get(table.sourceIndex)?.merges ?? table.merges).length === 0 ? (
                    <>
                      <Button
                        variant="ghost"
                        size="auto"
                        onPress={() => addDocxTableRow(table.sourceIndex)}
                      >
                        <Text className="text-xs text-primary">＋ 末尾加行</Text>
                      </Button>
                      <Button
                        variant="ghost"
                        size="auto"
                        onPress={() => addDocxTableColumn(table.sourceIndex)}
                      >
                        <Text className="text-xs text-primary">＋ 末尾加列</Text>
                      </Button>
                      <Button
                        variant="ghost"
                        size="auto"
                        onPress={() => deleteDocxTableRow(table.sourceIndex, docxActiveCell.row)}
                      >
                        <Text className="text-xs text-destructive">删除当前行</Text>
                      </Button>
                      <Button
                        variant="ghost"
                        size="auto"
                        onPress={() => deleteDocxTableColumn(table.sourceIndex, docxActiveCell.col)}
                      >
                        <Text className="text-xs text-destructive">删除当前列</Text>
                      </Button>
                    </>
                  ) : null}
                </View>
              ) : null}
              {table.rows.flatMap((row, rowIndex) =>
                row.map((cell, colIndex) => (
                  <Input
                    key={`${table.sourceIndex}-${rowIndex}-${colIndex}`}
                    plain
                    className="rounded-md border border-line-container px-2 py-1 text-sm text-foreground"
                    value={cell}
                    placeholder={`第 ${rowIndex + 1} 行第 ${colIndex + 1} 列`}
                    onFocus={() =>
                      setDocxActiveCell({
                        tableIndex: table.sourceIndex,
                        row: rowIndex,
                        col: colIndex,
                      })
                    }
                    onChangeText={(next) =>
                      updateDocxTableCell(table.sourceIndex, rowIndex, colIndex, next)
                    }
                  />
                )),
              )}
            </View>
          ))}
        </ScrollView>
      ) : xlsxSeed ? (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            paddingTop: rnSpacingFor.pagePadTop,
            paddingHorizontal: rnSpacingFor.pagePadX,
            paddingBottom: rnSpacingFor.pageBottom,
            gap: rnSpacing.sm,
          }}
        >
          <View className="flex-row items-center justify-between">
            <Text className="flex-1 text-xs text-muted-foreground">
              {saveError ||
                saveHint ||
                (dirty ? '有未保存修改' : `电子表格 · ${xlsxSeed.sheets.length} 张工作表`)}
            </Text>
            <Button
              variant="ghost"
              size="auto"
              onPress={() => {
                if (dirty && !saving && xlsxCanSave) void saveXlsx()
              }}
            >
              <Text
                className={
                  dirty && !saving && xlsxCanSave
                    ? 'text-sm font-medium text-primary'
                    : 'text-sm text-muted-foreground'
                }
              >
                {saving ? '保存中…' : '保存'}
              </Text>
            </Button>
          </View>
          <View className="flex-row flex-wrap items-center gap-1">
            <Button
              variant="ghost"
              size="auto"
              disabled={saving}
              onPress={() => {
                void recalcXlsxFormulasNow()
              }}
            >
              <Text className="text-xs text-primary">重算公式</Text>
            </Button>
            <Button
              variant="ghost"
              size="auto"
              disabled={saving}
              onPress={() => {
                void createXlsxPivotNow()
              }}
            >
              <Text className="text-xs text-primary">生成透视表</Text>
            </Button>
            <Button
              variant="ghost"
              size="auto"
              onPress={() => {
                const colCount = Math.max(
                  2,
                  ...(xlsxSeed.sheets[xlsxSheetIndex]?.rows.map((row) => row.length) ?? [2]),
                )
                const limit = Math.min(20, colCount)
                setXlsxPivotRowField((current) => (current + 1) % limit)
              }}
            >
              <Text className="text-xs text-primary">{`分组列：第${xlsxPivotRowField + 1}列`}</Text>
            </Button>
            <Button
              variant="ghost"
              size="auto"
              onPress={() => {
                const colCount = Math.max(
                  2,
                  ...(xlsxSeed.sheets[xlsxSheetIndex]?.rows.map((row) => row.length) ?? [2]),
                )
                const limit = Math.min(20, colCount)
                setXlsxPivotValueField((current) => (current + 1) % limit)
              }}
            >
              <Text className="text-xs text-primary">{`数值列：第${xlsxPivotValueField + 1}列`}</Text>
            </Button>
            <Button
              variant="ghost"
              size="auto"
              onPress={() => {
                const colCount = Math.max(
                  2,
                  ...(xlsxSeed.sheets[xlsxSheetIndex]?.rows.map((row) => row.length) ?? [2]),
                )
                const limit = Math.min(20, colCount)
                if (xlsxPivotSecondValueField !== null) {
                  setXlsxPivotSecondValueField(null)
                  return
                }
                let candidate = (xlsxPivotValueField + 1) % limit
                if (candidate === xlsxPivotRowField) candidate = (candidate + 1) % limit
                setXlsxPivotSecondValueField(candidate)
              }}
            >
              <Text className="text-xs text-primary">
                {xlsxPivotSecondValueField === null
                  ? '＋次数值列（平均值）'
                  : `次数值列：第${xlsxPivotSecondValueField + 1}列（平均值）`}
              </Text>
            </Button>
            <Button
              variant="ghost"
              size="auto"
              onPress={() => {
                const colCount = Math.max(
                  2,
                  ...(xlsxSeed.sheets[xlsxSheetIndex]?.rows.map((row) => row.length) ?? [2]),
                )
                const limit = Math.min(20, colCount)
                if (xlsxPivotSecondRowField !== null) {
                  setXlsxPivotSecondRowField(null)
                  setXlsxPivotRowFilter('全部')
                  return
                }
                let candidate = (xlsxPivotRowField + 1) % limit
                if (candidate === xlsxPivotRowField) candidate = (candidate + 1) % limit
                setXlsxPivotSecondRowField(candidate)
                setXlsxPivotRowFilter('全部')
              }}
            >
              <Text className="text-xs text-primary">
                {xlsxPivotSecondRowField === null
                  ? '＋次行字段'
                  : `次行字段：第${xlsxPivotSecondRowField + 1}列`}
              </Text>
            </Button>
            {xlsxPivotSecondRowField !== null ? (
              <Button
                variant="ghost"
                size="auto"
                onPress={() => {
                  const first = xlsxPivotRowField
                  const second = xlsxPivotSecondRowField
                  setXlsxPivotRowField(second)
                  setXlsxPivotSecondRowField(first)
                  setXlsxPivotRowFilter('全部')
                }}
              >
                <Text className="text-xs text-primary">交换行字段顺序</Text>
              </Button>
            ) : null}
            <Button
              variant="ghost"
              size="auto"
              onPress={() => {
                const sheet = xlsxSeed.sheets[xlsxSheetIndex]
                const values = Array.from(
                  new Set(
                    (sheet?.rows.slice(1) ?? [])
                      .map((row) => (row[xlsxPivotRowField] ?? '').trim())
                      .filter((value) => value !== ''),
                  ),
                ).slice(0, 20)
                const options = ['全部', ...values]
                const index = options.indexOf(xlsxPivotRowFilter)
                setXlsxPivotRowFilter(options[(index + 1) % options.length] ?? '全部')
              }}
            >
              <Text className="text-xs text-primary">{`筛选：${xlsxPivotRowFilter}`}</Text>
            </Button>
            <Button
              variant="ghost"
              size="auto"
              onPress={() =>
                setXlsxPivotStyle((current) =>
                  current === 'medium' ? 'compact' : current === 'compact' ? 'bold' : 'medium',
                )
              }
            >
              <Text className="text-xs text-primary">
                {`样式：${xlsxPivotStyle === 'compact' ? '浅色' : xlsxPivotStyle === 'bold' ? '加粗' : '中等'}`}
              </Text>
            </Button>
            <Button
              variant="ghost"
              size="auto"
              onPress={() => setXlsxPivotRowStripes((value) => !value)}
            >
              <Text className="text-xs text-primary">{`行条纹：${xlsxPivotRowStripes ? '开' : '关'}`}</Text>
            </Button>
            <Button
              variant="ghost"
              size="auto"
              onPress={() => setXlsxPivotColStripes((value) => !value)}
            >
              <Text className="text-xs text-primary">{`列条纹：${xlsxPivotColStripes ? '开' : '关'}`}</Text>
            </Button>
            <Button
              variant="ghost"
              size="auto"
              onPress={() => setXlsxPivotLastColumn((value) => !value)}
            >
              <Text className="text-xs text-primary">{`末列加粗：${xlsxPivotLastColumn ? '开' : '关'}`}</Text>
            </Button>
            <Button
              variant="ghost"
              size="auto"
              onPress={() =>
                setXlsxPivotAggregate((current) =>
                  current === 'sum' ? 'average' : current === 'average' ? 'count' : 'sum',
                )
              }
            >
              <Text className="text-xs text-primary">
                {`汇总：${xlsxPivotAggregate === 'sum' ? '求和' : xlsxPivotAggregate === 'average' ? '平均值' : '计数'}`}
              </Text>
            </Button>
            <Button variant="ghost" size="auto" onPress={addXlsxChart}>
              <Text className="text-xs text-primary">＋图表</Text>
            </Button>
            {xlsxChartObjectOps.length > 0 ? (
              <Text className="text-xs text-muted-foreground">
                {`图表对象调整待保存：${xlsxChartObjectOps.length} 项`}
              </Text>
            ) : null}
          </View>
          {xlsxSeed.sheets[xlsxSheetIndex]
            ? (() => {
                const sheet = xlsxSeed.sheets[xlsxSheetIndex]!
                const colCount = Math.min(20, Math.max(2, ...sheet.rows.map((row) => row.length)))
                const fieldLabelOf = (col: number): string => {
                  const header = (sheet.rows[0]?.[col] ?? '').trim()
                  return header ? `第${col + 1}列（${header}）` : `第${col + 1}列`
                }
                return (
                  <View className="gap-1 rounded-md border border-line-container p-2">
                    <Text className="text-xs text-muted-foreground">
                      拖拽下方列字段到「行字段」或「值字段」区域
                    </Text>
                    <View className="flex-row gap-2">
                      <View
                        ref={xlsxPivotRowZoneRef}
                        onLayout={measureXlsxPivotZones}
                        className={
                          xlsxPivotDragField !== null
                            ? 'flex-1 rounded-md border border-line-selected bg-muted p-2'
                            : 'flex-1 rounded-md border border-line-container p-2'
                        }
                      >
                        <Text className="text-xs text-foreground">
                          {`行字段：${fieldLabelOf(xlsxPivotRowField)}`}
                        </Text>
                      </View>
                      <View
                        ref={xlsxPivotValueZoneRef}
                        onLayout={measureXlsxPivotZones}
                        className={
                          xlsxPivotDragField !== null
                            ? 'flex-1 rounded-md border border-line-selected bg-muted p-2'
                            : 'flex-1 rounded-md border border-line-container p-2'
                        }
                      >
                        <Text className="text-xs text-foreground">
                          {`值字段：${fieldLabelOf(xlsxPivotValueField)}`}
                        </Text>
                      </View>
                    </View>
                    <View className="flex-row flex-wrap gap-1">
                      {Array.from({ length: colCount }, (_, col) => {
                        const dragging = xlsxPivotDragField === col
                        const chipResponder = PanResponder.create({
                          onStartShouldSetPanResponder: () => true,
                          onMoveShouldSetPanResponder: () => true,
                          onPanResponderGrant: () => {
                            setXlsxPivotDragField(col)
                            measureXlsxPivotZones()
                          },
                          onPanResponderMove: () => {},
                          onPanResponderRelease: (_evt, gesture) => {
                            const pageY = Number.isFinite(gesture.moveY)
                              ? gesture.moveY
                              : gesture.y0
                            const pageX = Number.isFinite(gesture.moveX)
                              ? gesture.moveX
                              : gesture.x0
                            const inRect = (
                              rect: {
                                top: number
                                bottom: number
                                left: number
                                right: number
                              } | null,
                            ): boolean =>
                              rect !== null &&
                              pageX >= rect.left - 8 &&
                              pageX <= rect.right + 8 &&
                              pageY >= rect.top - 8 &&
                              pageY <= rect.bottom + 8
                            if (inRect(xlsxPivotRowZoneRectRef.current)) {
                              setXlsxPivotRowField(col)
                              setXlsxPivotRowFilter('全部')
                            } else if (inRect(xlsxPivotValueZoneRectRef.current)) {
                              setXlsxPivotValueField(col)
                            }
                            setXlsxPivotDragField(null)
                          },
                          onPanResponderTerminate: () => setXlsxPivotDragField(null),
                        })
                        return (
                          <View
                            key={`xlsx-pivot-field-${col}`}
                            {...chipResponder.panHandlers}
                            className={
                              dragging
                                ? 'rounded-md border border-line-selected bg-muted px-2 py-1'
                                : 'rounded-md border border-line-container px-2 py-1'
                            }
                          >
                            <Text className="text-xs text-primary">{fieldLabelOf(col)}</Text>
                          </View>
                        )
                      })}
                    </View>
                  </View>
                )
              })()
            : null}
          {xlsxSeed.sheets[xlsxSheetIndex] &&
          (xlsxChartSeed.get(xlsxSeed.sheets[xlsxSheetIndex]!.name) ?? []).length > 0 ? (
            <View className="gap-1 rounded-md border border-line-container p-2">
              <Text className="text-xs text-muted-foreground">工作表图表</Text>
              {(xlsxChartSeed.get(xlsxSeed.sheets[xlsxSheetIndex]!.name) ?? []).map((chart) => (
                <View
                  key={`xlsx-chart-${chart.chartIndex}-${chart.chartPath}`}
                  className="flex-row flex-wrap items-center gap-1"
                >
                  <Text className="text-xs text-foreground">
                    {`图表 ${chart.chartIndex + 1}：${chart.data.title || '无标题'}（${pptxChartTypeLabel(chart.data.chartType)}）`}
                  </Text>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() =>
                      cycleXlsxChartType(
                        xlsxSeed.sheets[xlsxSheetIndex]!.name,
                        chart.chartIndex,
                        chart.data.chartType,
                      )
                    }
                  >
                    <Text className="text-xs text-primary">切换类型</Text>
                  </Button>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() =>
                      removeXlsxChart(xlsxSeed.sheets[xlsxSheetIndex]!.name, chart.chartIndex)
                    }
                  >
                    <Text className="text-xs text-destructive">删除图表</Text>
                  </Button>
                </View>
              ))}
            </View>
          ) : null}
          <View className="flex-row flex-wrap items-center gap-1">
            {xlsxSeed.sheets.map((sheet, index) => (
              <Button
                key={sheet.name}
                variant="ghost"
                size="auto"
                onPress={() => {
                  setXlsxRenameDraft(null)
                  setXlsxActiveCell(null)
                  setXlsxMergeAnchor(null)
                  setXlsxSheetIndex(index)
                }}
              >
                <Text
                  className={
                    index === xlsxSheetIndex
                      ? 'text-sm font-medium text-primary'
                      : 'text-sm text-muted-foreground'
                  }
                >
                  {sheet.hidden ? `${sheet.name}（隐藏）` : sheet.name}
                </Text>
              </Button>
            ))}
            <Button variant="ghost" size="auto" onPress={addXlsxSheet}>
              <Text className="text-sm text-primary">＋ 新建工作表</Text>
            </Button>
            {xlsxSeed.sheets[xlsxSheetIndex] ? (
              <Button
                variant="ghost"
                size="auto"
                onPress={() => {
                  setSaveError('')
                  setXlsxRenameDraft(xlsxSeed.sheets[xlsxSheetIndex]!.name)
                }}
              >
                <Text className="text-sm text-primary">重命名</Text>
              </Button>
            ) : null}
            {xlsxSeed.sheets.length > 1 && xlsxSheetIndex > 0 ? (
              <Button
                variant="ghost"
                size="auto"
                onPress={() => moveXlsxSheet(xlsxSheetIndex, xlsxSheetIndex - 1)}
              >
                <Text className="text-sm text-primary">前移</Text>
              </Button>
            ) : null}
            {xlsxSeed.sheets.length > 1 && xlsxSheetIndex < xlsxSeed.sheets.length - 1 ? (
              <Button
                variant="ghost"
                size="auto"
                onPress={() => moveXlsxSheet(xlsxSheetIndex, xlsxSheetIndex + 1)}
              >
                <Text className="text-sm text-primary">后移</Text>
              </Button>
            ) : null}
            {xlsxSeed.sheets[xlsxSheetIndex] ? (
              <Button
                variant="ghost"
                size="auto"
                onPress={() => toggleXlsxSheetHidden(xlsxSeed.sheets[xlsxSheetIndex]!.name)}
              >
                <Text className="text-sm text-primary">
                  {xlsxSeed.sheets[xlsxSheetIndex]!.hidden ? '取消隐藏' : '隐藏工作表'}
                </Text>
              </Button>
            ) : null}
            {xlsxSeed.sheets[xlsxSheetIndex] ? (
              <Button variant="ghost" size="auto" onPress={() => toggleXlsxFrozen('row')}>
                <Text className="text-sm text-primary">
                  {(xlsxSeed.sheets[xlsxSheetIndex]!.frozenRows ?? 0) > 0
                    ? '取消冻结首行'
                    : '冻结首行'}
                </Text>
              </Button>
            ) : null}
            {xlsxSeed.sheets[xlsxSheetIndex] ? (
              <Button variant="ghost" size="auto" onPress={() => toggleXlsxFrozen('col')}>
                <Text className="text-sm text-primary">
                  {(xlsxSeed.sheets[xlsxSheetIndex]!.frozenCols ?? 0) > 0
                    ? '取消冻结首列'
                    : '冻结首列'}
                </Text>
              </Button>
            ) : null}
            {xlsxSeed.sheets[xlsxSheetIndex] ? (
              <Button variant="ghost" size="auto" onPress={toggleXlsxAutoFilter}>
                <Text className="text-sm text-primary">
                  {xlsxSeed.sheets[xlsxSheetIndex]!.autoFilter ? '关闭筛选' : '开启筛选'}
                </Text>
              </Button>
            ) : null}
            {xlsxSeed.sheets[xlsxSheetIndex] ? (
              <Button variant="ghost" size="auto" onPress={toggleXlsxProtected}>
                <Text className="text-sm text-primary">
                  {xlsxSeed.sheets[xlsxSheetIndex]!.protected ? '取消保护' : '保护工作表'}
                </Text>
              </Button>
            ) : null}
            {xlsxSeed.sheets[xlsxSheetIndex] ? (
              <Button variant="ghost" size="auto" onPress={cycleXlsxTabColor}>
                <Text className="text-sm text-primary">
                  {xlsxTabColorLabel(xlsxSeed.sheets[xlsxSheetIndex]!.tabColor)}
                </Text>
              </Button>
            ) : null}
            {xlsxSeed.sheets.length > 1 && xlsxSeed.sheets[xlsxSheetIndex] ? (
              <Button
                variant="ghost"
                size="auto"
                onPress={() => deleteXlsxSheet(xlsxSeed.sheets[xlsxSheetIndex]!.name)}
              >
                <Text className="text-sm text-destructive">删除工作表</Text>
              </Button>
            ) : null}
          </View>
          {xlsxSeed.sheets[xlsxSheetIndex] ? (
            <View className="gap-1">
              <View className="flex-row items-center gap-1">
                <Input
                  plain
                  className="flex-1 rounded-md border border-line-container px-2 py-1 text-sm text-foreground"
                  value={xlsxValidationDraft}
                  placeholder="当前单元格下拉选项（用逗号分隔）"
                  onChangeText={setXlsxValidationDraft}
                />
                <Button variant="ghost" size="auto" onPress={addXlsxDataValidation}>
                  <Text className="text-sm text-primary">设为下拉</Text>
                </Button>
              </View>
              <View className="flex-row items-center gap-1">
                <Input
                  plain
                  className="flex-1 rounded-md border border-line-container px-2 py-1 text-sm text-foreground"
                  value={xlsxNumberRangeDraft}
                  placeholder="范围（最小值,最大值）"
                  onChangeText={setXlsxNumberRangeDraft}
                />
                <Button variant="ghost" size="auto" onPress={() => addXlsxRangeValidation(false)}>
                  <Text className="text-sm text-primary">数值范围</Text>
                </Button>
                <Button variant="ghost" size="auto" onPress={() => addXlsxRangeValidation(true)}>
                  <Text className="text-sm text-primary">整数范围</Text>
                </Button>
              </View>
              <View className="flex-row items-center gap-1">
                <Input
                  plain
                  className="flex-1 rounded-md border border-line-container px-2 py-1 text-sm text-foreground"
                  value={xlsxTextLengthDraft}
                  placeholder="文本长度上限（1~255）"
                  onChangeText={setXlsxTextLengthDraft}
                />
                <Button variant="ghost" size="auto" onPress={addXlsxTextLengthValidation}>
                  <Text className="text-sm text-primary">限定文本长度</Text>
                </Button>
              </View>
              {(xlsxSeed.sheets[xlsxSheetIndex]!.dataValidations ?? []).map((rule) => (
                <View key={rule.range} className="flex-row items-center justify-between">
                  <Text className="text-xs text-muted-foreground">
                    {`数据验证 ${rule.range}：${xlsxDataValidationSummary(rule)}`}
                  </Text>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() => removeXlsxDataValidation(rule.range)}
                  >
                    <Text className="text-xs text-destructive">清除</Text>
                  </Button>
                </View>
              ))}
            </View>
          ) : null}
          {xlsxSeed.sheets[xlsxSheetIndex] ? (
            <View className="gap-1">
              <View className="flex-row flex-wrap items-center gap-1">
                <Input
                  plain
                  className="flex-1 rounded-md border border-line-container px-2 py-1 text-sm text-foreground"
                  value={xlsxConditionDraft}
                  placeholder="条件值或文字（用于大于/小于/包含）"
                  onChangeText={setXlsxConditionDraft}
                />
              </View>
              <View className="flex-row flex-wrap items-center gap-1">
                <Button
                  variant="ghost"
                  size="auto"
                  onPress={() => addXlsxConditionalFormat('duplicate')}
                >
                  <Text className="text-xs text-primary">重复值标红</Text>
                </Button>
                <Button
                  variant="ghost"
                  size="auto"
                  onPress={() => addXlsxConditionalFormat('greaterThan')}
                >
                  <Text className="text-xs text-primary">大于标红</Text>
                </Button>
                <Button
                  variant="ghost"
                  size="auto"
                  onPress={() => addXlsxConditionalFormat('lessThan')}
                >
                  <Text className="text-xs text-primary">小于标红</Text>
                </Button>
                <Button
                  variant="ghost"
                  size="auto"
                  onPress={() => addXlsxConditionalFormat('contains')}
                >
                  <Text className="text-xs text-primary">包含高亮</Text>
                </Button>
              </View>
              {(xlsxSeed.sheets[xlsxSheetIndex]!.conditionalFormats ?? []).map((rule) => (
                <View
                  key={`${rule.range}-${rule.kind}`}
                  className="flex-row items-center justify-between"
                >
                  <Text className="text-xs text-muted-foreground">
                    {`条件 ${rule.range}：${xlsxConditionalSummary(rule)}`}
                  </Text>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() => removeXlsxConditionalFormat(rule.range, rule.kind)}
                  >
                    <Text className="text-xs text-destructive">清除</Text>
                  </Button>
                </View>
              ))}
            </View>
          ) : null}
          {xlsxSeed.sheets[xlsxSheetIndex] ? (
            <View className="gap-1">
              <View className="flex-row items-center gap-1">
                <Input
                  plain
                  className="flex-1 rounded-md border border-line-container px-2 py-1 text-sm text-foreground"
                  value={xlsxHyperlinkDraft}
                  placeholder="链接地址（http/https/mailto 或 # 开头）"
                  onChangeText={setXlsxHyperlinkDraft}
                />
                <Button variant="ghost" size="auto" onPress={addXlsxHyperlink}>
                  <Text className="text-sm text-primary">设为链接</Text>
                </Button>
              </View>
              {Object.entries(xlsxSeed.sheets[xlsxSheetIndex]!.hyperlinks ?? {}).map(
                ([ref, target]) => (
                  <View key={ref} className="flex-row items-center justify-between">
                    <Text className="text-xs text-muted-foreground">{`链接 ${ref}：${target}`}</Text>
                    <Button variant="ghost" size="auto" onPress={() => removeXlsxHyperlink(ref)}>
                      <Text className="text-xs text-destructive">清除</Text>
                    </Button>
                  </View>
                ),
              )}
            </View>
          ) : null}
          {xlsxSeed.sheets[xlsxSheetIndex] ? (
            <View className="gap-1">
              <View className="flex-row flex-wrap items-center gap-1">
                <Input
                  plain
                  className="flex-1 rounded-md border border-line-container px-2 py-1 text-sm text-foreground"
                  value={xlsxSparklineDraft}
                  placeholder="迷你图数据区域（如 B2:F2）"
                  onChangeText={setXlsxSparklineDraft}
                />
              </View>
              <View className="flex-row flex-wrap items-center gap-1">
                <Button variant="ghost" size="auto" onPress={() => addXlsxSparkline('line')}>
                  <Text className="text-xs text-primary">折线图</Text>
                </Button>
                <Button variant="ghost" size="auto" onPress={() => addXlsxSparkline('column')}>
                  <Text className="text-xs text-primary">柱形图</Text>
                </Button>
                <Button variant="ghost" size="auto" onPress={() => addXlsxSparkline('winLoss')}>
                  <Text className="text-xs text-primary">盈亏图</Text>
                </Button>
                <Button variant="ghost" size="auto" onPress={cycleXlsxSparklineColor}>
                  <Text className="text-xs text-primary">
                    {`颜色 ${xlsxSparklineColorLabel(xlsxSparklineColor)}`}
                  </Text>
                </Button>
              </View>
              {(xlsxSeed.sheets[xlsxSheetIndex]!.sparklines ?? []).map((rule) => (
                <View key={rule.target} className="flex-row items-center justify-between">
                  <Text className="text-xs text-muted-foreground">
                    {`迷你图 ${rule.target}：${xlsxSparklineSummary(rule)}`}
                  </Text>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() => removeXlsxSparkline(rule.target)}
                  >
                    <Text className="text-xs text-destructive">清除</Text>
                  </Button>
                </View>
              ))}
            </View>
          ) : null}
          {xlsxRenameDraft !== null && xlsxSeed.sheets[xlsxSheetIndex] ? (
            <View className="flex-row items-center gap-1">
              <Input
                plain
                className="flex-1 rounded-md border border-line-container px-2 py-1 text-sm text-foreground"
                value={xlsxRenameDraft}
                placeholder="输入新的工作表名称"
                onChangeText={setXlsxRenameDraft}
              />
              <Button
                variant="ghost"
                size="auto"
                onPress={() => {
                  const currentName = xlsxSeed.sheets[xlsxSheetIndex]!.name
                  if (renameXlsxSheet(currentName, xlsxRenameDraft)) {
                    setXlsxRenameDraft(null)
                  }
                }}
              >
                <Text className="text-sm text-primary">确定</Text>
              </Button>
              <Button
                variant="ghost"
                size="auto"
                onPress={() => {
                  setXlsxRenameDraft(null)
                  setSaveError('')
                }}
              >
                <Text className="text-sm text-muted-foreground">取消</Text>
              </Button>
            </View>
          ) : null}
          {xlsxActiveCell && xlsxSeed.sheets[xlsxSheetIndex] ? (
            <View className="flex-row flex-wrap items-center gap-1">
              <Text className="text-xs text-muted-foreground">
                {`当前单元格 ${xlsxCellRef(xlsxActiveCell.row, xlsxActiveCell.col)}`}
              </Text>
              <Button
                variant="ghost"
                size="auto"
                onPress={() =>
                  patchXlsxActiveCellStyle({ bold: !(xlsxActiveCellStyle?.bold === true) })
                }
              >
                <Text className="text-sm text-primary">
                  {xlsxActiveCellStyle?.bold ? '取消加粗' : '加粗'}
                </Text>
              </Button>
              <Button
                variant="ghost"
                size="auto"
                onPress={() =>
                  patchXlsxActiveCellStyle({ italic: !(xlsxActiveCellStyle?.italic === true) })
                }
              >
                <Text className="text-sm text-primary">
                  {xlsxActiveCellStyle?.italic ? '取消斜体' : '斜体'}
                </Text>
              </Button>
              <Button
                variant="ghost"
                size="auto"
                onPress={() =>
                  patchXlsxActiveCellStyle({
                    underline: !(xlsxActiveCellStyle?.underline === true),
                  })
                }
              >
                <Text className="text-sm text-primary">
                  {xlsxActiveCellStyle?.underline ? '取消下划线' : '下划线'}
                </Text>
              </Button>
              <Button
                variant="ghost"
                size="auto"
                onPress={() =>
                  patchXlsxActiveCellStyle({
                    align: xlsxActiveCellStyle?.align === 'left' ? null : 'left',
                  })
                }
              >
                <Text className="text-sm text-primary">左对齐</Text>
              </Button>
              <Button
                variant="ghost"
                size="auto"
                onPress={() =>
                  patchXlsxActiveCellStyle({
                    align: xlsxActiveCellStyle?.align === 'center' ? null : 'center',
                  })
                }
              >
                <Text className="text-sm text-primary">居中</Text>
              </Button>
              <Button
                variant="ghost"
                size="auto"
                onPress={() =>
                  patchXlsxActiveCellStyle({
                    align: xlsxActiveCellStyle?.align === 'right' ? null : 'right',
                  })
                }
              >
                <Text className="text-sm text-primary">右对齐</Text>
              </Button>
              <Button
                variant="ghost"
                size="auto"
                onPress={() =>
                  patchXlsxActiveCellStyle({
                    fill: xlsxActiveCellStyle?.fill === 'FFF2CC' ? null : 'FFF2CC',
                  })
                }
              >
                <Text className="text-sm text-primary">
                  {xlsxActiveCellStyle?.fill === 'FFF2CC' ? '清除填充' : '黄色填充'}
                </Text>
              </Button>
              <Button
                variant="ghost"
                size="auto"
                onPress={() =>
                  patchXlsxActiveCellStyle({
                    fontSize: Math.min(72, (xlsxActiveCellStyle?.fontSize ?? 12) + 2),
                  })
                }
              >
                <Text className="text-sm text-primary">字号+</Text>
              </Button>
              <Button
                variant="ghost"
                size="auto"
                onPress={() => {
                  const currentSize = xlsxActiveCellStyle?.fontSize ?? 12
                  if (currentSize <= 6) return
                  patchXlsxActiveCellStyle({ fontSize: Math.max(6, currentSize - 2) })
                }}
              >
                <Text className="text-sm text-primary">字号-</Text>
              </Button>
              <Button
                variant="ghost"
                size="auto"
                onPress={() =>
                  patchXlsxActiveCellStyle({
                    color: xlsxActiveCellStyle?.color === 'FF0000' ? null : 'FF0000',
                  })
                }
              >
                <Text className="text-sm text-primary">
                  {xlsxActiveCellStyle?.color === 'FF0000' ? '清除字色' : '红字'}
                </Text>
              </Button>
              <Button
                variant="ghost"
                size="auto"
                onPress={() =>
                  patchXlsxActiveCellStyle({ wrap: !(xlsxActiveCellStyle?.wrap === true) })
                }
              >
                <Text className="text-sm text-primary">
                  {xlsxActiveCellStyle?.wrap ? '取消换行' : '自动换行'}
                </Text>
              </Button>
              <Button
                variant="ghost"
                size="auto"
                onPress={() => {
                  setSaveError('')
                  setXlsxMergeAnchor(xlsxActiveCell)
                }}
              >
                <Text className="text-sm text-primary">选择合并区域</Text>
              </Button>
            </View>
          ) : null}
          {xlsxActiveCell && xlsxSeed.sheets[xlsxSheetIndex] ? (
            <View className="flex-row flex-wrap items-center gap-1">
              <Text className="text-xs text-muted-foreground">
                {`列宽 ${
                  xlsxSeed.sheets[xlsxSheetIndex]!.colWidths?.[xlsxActiveCell.col] ??
                  DEFAULT_XLSX_COL_WIDTH
                } · 行高 ${
                  xlsxSeed.sheets[xlsxSheetIndex]!.rowHeights?.[xlsxActiveCell.row + 1] ??
                  DEFAULT_XLSX_ROW_HEIGHT
                }`}
              </Text>
              <Button
                variant="ghost"
                size="auto"
                onPress={() => adjustXlsxColumnWidth(xlsxActiveCell.col, -12)}
              >
                <Text className="text-sm text-primary">列宽-</Text>
              </Button>
              <Button
                variant="ghost"
                size="auto"
                onPress={() => adjustXlsxColumnWidth(xlsxActiveCell.col, 12)}
              >
                <Text className="text-sm text-primary">列宽+</Text>
              </Button>
              <Button
                variant="ghost"
                size="auto"
                onPress={() => adjustXlsxRowHeight(xlsxActiveCell.row, -6)}
              >
                <Text className="text-sm text-primary">行高-</Text>
              </Button>
              <Button
                variant="ghost"
                size="auto"
                onPress={() => adjustXlsxRowHeight(xlsxActiveCell.row, 6)}
              >
                <Text className="text-sm text-primary">行高+</Text>
              </Button>
              <Button variant="ghost" size="auto" onPress={toggleXlsxActiveRowHidden}>
                <Text className="text-sm text-primary">
                  {xlsxActiveRowHidden ? '取消隐藏此行' : '隐藏当前行'}
                </Text>
              </Button>
              <Button variant="ghost" size="auto" onPress={toggleXlsxActiveColHidden}>
                <Text className="text-sm text-primary">
                  {xlsxActiveColHidden ? '取消隐藏此列' : '隐藏当前列'}
                </Text>
              </Button>
            </View>
          ) : null}
          {xlsxMergeAnchor && xlsxActiveCell ? (
            <View className="flex-row flex-wrap items-center gap-1">
              <Text className="text-xs text-muted-foreground">
                {`合并选区 ${xlsxMergeRangeText ?? ''}`}
              </Text>
              <Button variant="ghost" size="auto" onPress={mergeXlsxSelection}>
                <Text className="text-sm text-primary">合并</Text>
              </Button>
              <Button variant="ghost" size="auto" onPress={() => setXlsxMergeAnchor(null)}>
                <Text className="text-sm text-muted-foreground">取消选区</Text>
              </Button>
            </View>
          ) : null}
          {(xlsxSeed.sheets[xlsxSheetIndex]?.merges ?? []).map((range) => (
            <View key={range} className="flex-row items-center justify-between">
              <Text className="text-xs text-muted-foreground">{`合并区域 ${range}`}</Text>
              <Button variant="ghost" size="auto" onPress={() => removeXlsxMerge(range)}>
                <Text className="text-xs text-destructive">取消合并</Text>
              </Button>
            </View>
          ))}
          {(xlsxSeed.sheets[xlsxSheetIndex]?.hiddenRows ?? []).map((rowNumber) => (
            <View key={`hr-${rowNumber}`} className="flex-row items-center justify-between">
              <Text className="text-xs text-muted-foreground">{`隐藏行 第 ${rowNumber} 行`}</Text>
              <Button variant="ghost" size="auto" onPress={() => unhideXlsxRow(rowNumber)}>
                <Text className="text-xs text-primary">取消隐藏</Text>
              </Button>
            </View>
          ))}
          {(xlsxSeed.sheets[xlsxSheetIndex]?.hiddenCols ?? []).map((col) => (
            <View key={`hc-${col}`} className="flex-row items-center justify-between">
              <Text className="text-xs text-muted-foreground">{`隐藏列 第 ${col + 1} 列`}</Text>
              <Button variant="ghost" size="auto" onPress={() => unhideXlsxCol(col)}>
                <Text className="text-xs text-primary">取消隐藏</Text>
              </Button>
            </View>
          ))}
          {xlsxSeed.sheets[xlsxSheetIndex] && xlsxSeed.sheets[xlsxSheetIndex]!.rows.length > 0 ? (
            <ScrollView horizontal>
              <View>
                {xlsxSeed.sheets[xlsxSheetIndex]!.rows.map((row, rowIndex) => (
                  <View key={rowIndex} className="flex-row">
                    {row.map((cell, colIndex) => {
                      const cellStyle =
                        xlsxSeed.sheets[xlsxSheetIndex]!.styles?.[rowIndex]?.[colIndex] ?? null
                      return (
                        <Input
                          key={`${rowIndex}-${colIndex}`}
                          plain
                          className={[
                            'w-28 rounded-md border border-line-container px-1 py-0.5 text-xs text-foreground',
                            cellStyle?.bold ? 'font-bold' : '',
                            cellStyle?.italic ? 'italic' : '',
                            cellStyle?.underline ? 'underline' : '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                          value={cell}
                          onFocus={() => setXlsxActiveCell({ row: rowIndex, col: colIndex })}
                          onChangeText={(next) =>
                            updateXlsxCell(xlsxSheetIndex, rowIndex, colIndex, next)
                          }
                        />
                      )
                    })}
                  </View>
                ))}
              </View>
            </ScrollView>
          ) : (
            <Text className="text-sm text-muted-foreground">该工作表没有可编辑内容</Text>
          )}
        </ScrollView>
      ) : pptxSeed ? (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            paddingTop: rnSpacingFor.pagePadTop,
            paddingHorizontal: rnSpacingFor.pagePadX,
            paddingBottom: rnSpacingFor.pageBottom,
            gap: rnSpacing.sm,
          }}
        >
          <View className="flex-row items-center justify-between">
            <Text className="flex-1 text-xs text-muted-foreground">
              {saveError ||
                saveHint ||
                (dirty ? '有未保存修改' : `演示文稿 · ${pptxSeed.slides.length} 页`)}
            </Text>
            <Button
              variant="ghost"
              size="auto"
              onPress={() => {
                if (dirty && !saving && pptxCanSave) void savePptx()
              }}
            >
              <Text
                className={
                  dirty && !saving && pptxCanSave
                    ? 'text-sm font-medium text-primary'
                    : 'text-sm text-muted-foreground'
                }
              >
                {saving ? '保存中…' : '保存'}
              </Text>
            </Button>
          </View>
          <View className="flex-row items-center gap-1">
            <Button variant="ghost" size="auto" onPress={markPptxBlankSlideAdded}>
              <Text className="text-sm text-primary">＋ 新增空白页</Text>
            </Button>
          </View>
          {pptxAddedBlankSlides > 0 ? (
            <View className="flex-row items-center justify-between">
              <Text className="text-xs text-muted-foreground">
                {`已标记新增 ${pptxAddedBlankSlides} 页空白幻灯片（保存后生效）`}
              </Text>
              <Button variant="ghost" size="auto" onPress={undoPptxBlankSlideAdded}>
                <Text className="text-xs text-destructive">撤销</Text>
              </Button>
            </View>
          ) : null}
          {pptxDuplicates.length > 0 ? (
            <View className="gap-1">
              {pptxDuplicates.map((item) => (
                <View key={item.key} className="flex-row items-center justify-between">
                  <Text className="text-xs text-muted-foreground">
                    {`已标记复制第 ${item.slideIndex + 1} 页（保存后生成新页）`}
                  </Text>
                  <Button variant="ghost" size="auto" onPress={() => removePptxDuplicate(item.key)}>
                    <Text className="text-xs text-destructive">撤销</Text>
                  </Button>
                </View>
              ))}
            </View>
          ) : null}
          {pptxRemovedSlides.length > 0 ? (
            <View className="gap-1">
              {pptxRemovedSlides.map((slideIndex) => (
                <View key={slideIndex} className="flex-row items-center justify-between">
                  <Text className="text-xs text-destructive">
                    {`已标记删除第 ${slideIndex + 1} 页（保存后生效）`}
                  </Text>
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() => markPptxSlideRemoved(slideIndex)}
                  >
                    <Text className="text-xs text-primary">撤销</Text>
                  </Button>
                </View>
              ))}
            </View>
          ) : null}
          {pptxSlideSizeSeed || pptxSlideSizeEdit
            ? (() => {
                const size =
                  pptxSlideSizeEdit ??
                  (pptxSlideSizeSeed
                    ? { cx: pptxSlideSizeSeed.cx, cy: pptxSlideSizeSeed.cy }
                    : null)
                if (!size) return null
                const inchW = (size.cx / 914400).toFixed(1)
                const inchH = (size.cy / 914400).toFixed(1)
                const step = 457200
                return (
                  <View className="flex-row flex-wrap items-center gap-1">
                    <Text className="text-xs text-muted-foreground">
                      {`页面尺寸 ${inchW}×${inchH} 英寸`}
                    </Text>
                    <Button
                      variant="ghost"
                      size="auto"
                      onPress={() => updatePptxSlideSize({ cx: 12192000, cy: 6858000 })}
                    >
                      <Text className="text-xs text-primary">16:9 宽屏</Text>
                    </Button>
                    <Button
                      variant="ghost"
                      size="auto"
                      onPress={() => updatePptxSlideSize({ cx: 9144000, cy: 6858000 })}
                    >
                      <Text className="text-xs text-primary">4:3 标准</Text>
                    </Button>
                    <Button
                      variant="ghost"
                      size="auto"
                      onPress={() => updatePptxSlideSize({ cx: 12192000, cy: 7620000 })}
                    >
                      <Text className="text-xs text-primary">16:10 宽屏</Text>
                    </Button>
                    <Button
                      variant="ghost"
                      size="auto"
                      onPress={() => updatePptxSlideSize({ cx: size.cx - step })}
                    >
                      <Text className="text-xs text-primary">宽-</Text>
                    </Button>
                    <Button
                      variant="ghost"
                      size="auto"
                      onPress={() => updatePptxSlideSize({ cx: size.cx + step })}
                    >
                      <Text className="text-xs text-primary">宽+</Text>
                    </Button>
                    <Button
                      variant="ghost"
                      size="auto"
                      onPress={() => updatePptxSlideSize({ cy: size.cy - step })}
                    >
                      <Text className="text-xs text-primary">高-</Text>
                    </Button>
                    <Button
                      variant="ghost"
                      size="auto"
                      onPress={() => updatePptxSlideSize({ cy: size.cy + step })}
                    >
                      <Text className="text-xs text-primary">高+</Text>
                    </Button>
                  </View>
                )
              })()
            : null}
          {pptxSeed.slides.length === 0 ? (
            <Text className="text-sm text-muted-foreground">该演示文稿没有可编辑文本</Text>
          ) : (
            pptxSeed.slides.map((slide) => {
              const pendingBoxes = pptxNewBoxes.filter((box) => box.slideIndex === slide.slideIndex)
              const slideTransition = pptxTransitionOf(slide.slideIndex)
              const slideHidden = pptxSlideHiddenOf(slide.slideIndex)
              const slideLayoutPath =
                pptxLayoutEdits.get(slide.slideIndex) ??
                pptxLayoutSeed?.slides.find((item) => item.slideIndex === slide.slideIndex)
                  ?.currentLayoutPath
              const slideLayoutInfo = pptxLayoutSeed?.layouts.find(
                (item) => item.layoutPath === slideLayoutPath,
              )
              const slideLayoutName = slideLayoutInfo?.name ?? '未知版式'
              const slideLayoutPlaceholderCount = slideLayoutInfo?.placeholderCount ?? 0
              const slideLayoutPlaceholders = slideLayoutInfo?.placeholders ?? []
              const layoutPlaceholderLabel = (type: string): string => {
                if (type === 'title') return '标题'
                if (type === 'ctrTitle') return '居中标题'
                if (type === 'subTitle') return '副标题'
                if (type === 'body') return '正文'
                if (type === 'dt') return '日期'
                if (type === 'ftr') return '页脚'
                if (type === 'sldNum') return '页码'
                return type
              }
              const layoutInch = (value: number | undefined): string =>
                value === undefined ? '?' : (value / 914400).toFixed(1)
              const layoutCanvasWidth = Math.max(
                1,
                ...slideLayoutPlaceholders.map((item) => (item.x ?? 0) + (item.width ?? 0)),
              )
              const layoutCanvasHeight = Math.max(
                1,
                ...slideLayoutPlaceholders.map((item) => (item.y ?? 0) + (item.height ?? 0)),
              )
              const slideAnimations = animationsOfSlide(slide.slideIndex)
              const slideImagePending = pptxImageLifecycleOps.filter(
                (op) => op.slideIndex === slide.slideIndex,
              ).length
              const activeShapeSource = (() => {
                const activeKey = pptxActiveShapeKey
                if (activeKey && activeKey.startsWith(`${slide.slideIndex}:`)) {
                  const value = Number(activeKey.split(':')[1])
                  if (Number.isInteger(value)) return value
                }
                const firstGeometry = Array.from(pptxGeometrySeed.keys()).find((key) =>
                  key.startsWith(`${slide.slideIndex}:`),
                )
                if (firstGeometry) return Number(firstGeometry.split(':')[1])
                const firstBlock = slide.blocks[0]
                return firstBlock ? firstBlock.sourceIndex : null
              })()
              const slideShapeKeys = Array.from(pptxGeometrySeed.keys())
                .filter((key) => key.startsWith(`${slide.slideIndex}:`))
                .sort((a, b) => Number(a.split(':')[1]) - Number(b.split(':')[1]))
              const slideImageKeys = Array.from(pptxImageSeed.keys())
                .filter((key) => key.startsWith(`${slide.slideIndex}:`))
                .sort((a, b) => Number(a.split(':')[1]) - Number(b.split(':')[1]))
              const slideChartKeys = Array.from(pptxChartSeed.keys())
                .filter((key) => key.startsWith(`${slide.slideIndex}:`))
                .sort((a, b) => Number(a.split(':')[1]) - Number(b.split(':')[1]))
              const slideGroups = pptxShapeGroupSeed.get(slide.slideIndex) ?? []
              const groupSelected = pptxGroupSelection.get(slide.slideIndex) ?? []
              const pendingGroupOps = pptxGroupOps.get(slide.slideIndex) ?? []
              return (
                <View key={slide.slideIndex} className="gap-1">
                  <View className="flex-row items-center justify-between">
                    <Text className="text-xs font-medium text-muted-foreground">
                      {`第 ${slide.slideIndex + 1} 页${slideHidden ? '（已隐藏）' : ''}`}
                    </Text>
                    <View className="flex-row items-center gap-1">
                      {slide.slideIndex > 0 ? (
                        <Button
                          variant="ghost"
                          size="auto"
                          onPress={() => movePptxSlide(slide.slideIndex, slide.slideIndex - 1)}
                        >
                          <Text className="text-xs text-primary">上移</Text>
                        </Button>
                      ) : null}
                      {slide.slideIndex < pptxSeed.slides.length - 1 ? (
                        <Button
                          variant="ghost"
                          size="auto"
                          onPress={() => movePptxSlide(slide.slideIndex, slide.slideIndex + 1)}
                        >
                          <Text className="text-xs text-primary">下移</Text>
                        </Button>
                      ) : null}
                      <Button
                        variant="ghost"
                        size="auto"
                        onPress={() => addPptxDuplicate(slide.slideIndex)}
                      >
                        <Text className="text-xs text-primary">复制此页</Text>
                      </Button>
                      <Button
                        variant="ghost"
                        size="auto"
                        onPress={() => markPptxSlideRemoved(slide.slideIndex)}
                      >
                        <Text className="text-xs text-destructive">
                          {pptxRemovedSlides.includes(slide.slideIndex) ? '取消删除' : '删除此页'}
                        </Text>
                      </Button>
                      <Button
                        variant="ghost"
                        size="auto"
                        onPress={() => togglePptxSlideHidden(slide.slideIndex)}
                      >
                        <Text className="text-xs text-primary">
                          {slideHidden ? '取消隐藏' : '隐藏此页'}
                        </Text>
                      </Button>
                      {slideImagePending > 0 ? (
                        <Text className="text-xs text-muted-foreground">
                          {`图片待保存 ${slideImagePending} 项`}
                        </Text>
                      ) : null}
                      {pptxImageLifecycleOps.map((op, opIndex) =>
                        op.kind === 'add' && op.slideIndex === slide.slideIndex ? (
                          <AppImage
                            key={`pending-img-${slide.slideIndex}-${opIndex}`}
                            source={{ uri: op.dataUrl }}
                            style={{
                              ...OFFICE_PREVIEW_PENDING_IMAGE_SIZE,
                              borderRadius: rnRadiusFor.control,
                            }}
                          />
                        ) : null,
                      )}
                      <Button
                        variant="ghost"
                        size="auto"
                        disabled={pptxImageBusyKey !== null}
                        onPress={() => {
                          void addPptxImageToSlide(slide.slideIndex)
                        }}
                      >
                        <Text
                          className={
                            pptxImageBusyKey !== null
                              ? 'text-xs text-muted-foreground'
                              : 'text-xs text-primary'
                          }
                        >
                          {pptxImageBusyKey === `add:${slide.slideIndex}` ? '读取中…' : '＋图片'}
                        </Text>
                      </Button>
                    </View>
                  </View>
                  <View className="flex-row flex-wrap items-center gap-1">
                    <Text className="text-xs text-muted-foreground">
                      {`切换效果：${pptxTransitionLabel(slideTransition?.effect ?? null)}`}
                    </Text>
                    <Button
                      variant="ghost"
                      size="auto"
                      onPress={() => cyclePptxTransitionEffect(slide.slideIndex)}
                    >
                      <Text className="text-xs text-primary">切换效果</Text>
                    </Button>
                    {slideTransition ? (
                      <Button
                        variant="ghost"
                        size="auto"
                        onPress={() => cyclePptxTransitionSpeed(slide.slideIndex)}
                      >
                        <Text className="text-xs text-primary">
                          {`速度 ${pptxTransitionSpeedLabel(slideTransition.speed)}`}
                        </Text>
                      </Button>
                    ) : null}
                    {slideTransition ? (
                      <Button
                        variant="ghost"
                        size="auto"
                        onPress={() => cyclePptxTransitionAdvance(slide.slideIndex)}
                      >
                        <Text className="text-xs text-primary">
                          {`换片 ${pptxTransitionAdvanceLabel(slideTransition.advanceMs)}`}
                        </Text>
                      </Button>
                    ) : null}
                  </View>
                  {pptxLayoutSeed && pptxLayoutSeed.layouts.length > 0 ? (
                    <View className="gap-1">
                      <View className="flex-row flex-wrap items-center gap-1">
                        <Text className="text-xs text-muted-foreground">
                          {`版式：${slideLayoutName}（${slideLayoutPlaceholderCount} 个占位符）`}
                        </Text>
                        {slideLayoutInfo?.themeMajorFont || slideLayoutInfo?.themeMinorFont ? (
                          <Text className="text-xs text-muted-foreground">
                            {`主题字体：${slideLayoutInfo?.themeMajorFont ?? '默认'}（标题）/ ${slideLayoutInfo?.themeMinorFont ?? '默认'}（正文）`}
                          </Text>
                        ) : null}
                        {slideLayoutInfo?.background ? (
                          <View
                            className="h-3 w-3 rounded-full border border-line-container"
                            style={{ backgroundColor: `#${slideLayoutInfo.background}` }}
                          />
                        ) : slideLayoutInfo?.backgroundGradient?.length ? (
                          <View className="flex-row items-center gap-1">
                            {slideLayoutInfo.backgroundGradient.map((color, colorIndex) => (
                              <View
                                key={`layout-gradient-${colorIndex}-${color}`}
                                className="h-3 w-3 rounded-full border border-line-container"
                                style={{ backgroundColor: `#${color}` }}
                              />
                            ))}
                          </View>
                        ) : null}
                        {slideLayoutInfo?.themeEffectStyles?.length ? (
                          <Text className="text-xs text-muted-foreground">
                            {`主题效果：${slideLayoutInfo.themeEffectStyles.join('、')}`}
                          </Text>
                        ) : null}
                        <Button
                          variant="ghost"
                          size="auto"
                          onPress={() => cyclePptxSlideLayout(slide.slideIndex)}
                        >
                          <Text className="text-xs text-primary">切换版式</Text>
                        </Button>
                      </View>
                      {slideLayoutPlaceholders.length > 0 ? (
                        <View>
                          <View
                            className="w-full overflow-hidden rounded-md border border-line-container bg-muted"
                            style={{
                              height: OFFICE_PREVIEW_LAYOUT_PREVIEW_HEIGHT,
                              ...(slideLayoutInfo?.background
                                ? { backgroundColor: `#${slideLayoutInfo.background}` }
                                : slideLayoutInfo?.backgroundGradient?.length
                                  ? { backgroundColor: `#${slideLayoutInfo.backgroundGradient[0]}` }
                                  : {}),
                              ...(slideLayoutInfo?.themeEffectStyles?.some(
                                (effect) => effect === '外阴影' || effect === '发光',
                              )
                                ? OFFICE_PREVIEW_THEME_SHADOW
                                : {}),
                              ...(slideLayoutInfo?.themeEffectStyles?.includes('柔化边缘')
                                ? { opacity: 0.9 }
                                : {}),
                              ...(slideLayoutInfo?.themeEffectStyles?.includes('模糊')
                                ? { opacity: 0.82 }
                                : {}),
                            }}
                          >
                            {slideLayoutInfo?.backgroundImageDataUrl ? (
                              <AppImage
                                source={{ uri: slideLayoutInfo.backgroundImageDataUrl }}
                                style={{
                                  position: 'absolute',
                                  ...OFFICE_PREVIEW_FULL_INSET,
                                }}
                              />
                            ) : null}
                            {slideLayoutPlaceholders.map((placeholder, placeholderIndex) => (
                              <View
                                key={`layout-box-${placeholderIndex}-${placeholder.name}`}
                                className="absolute rounded-md border border-line-container bg-background p-0.5"
                                style={{
                                  left: `${Math.max(0, ((placeholder.x ?? 0) / layoutCanvasWidth) * 100)}%`,
                                  top: `${Math.max(0, ((placeholder.y ?? 0) / layoutCanvasHeight) * 100)}%`,
                                  width: `${Math.max(4, ((placeholder.width ?? 0) / layoutCanvasWidth) * 100)}%`,
                                  height: `${Math.max(6, ((placeholder.height ?? 0) / layoutCanvasHeight) * 100)}%`,
                                }}
                              >
                                <Text numberOfLines={1} className="text-xs text-muted-foreground">
                                  {layoutPlaceholderLabel(placeholder.type)}
                                </Text>
                              </View>
                            ))}
                          </View>
                          <View className="mt-1 flex-row flex-wrap items-center gap-1">
                            {slideLayoutPlaceholders.map((placeholder, placeholderIndex) => (
                              <View
                                key={`layout-ph-${placeholderIndex}-${placeholder.name}`}
                                className="rounded-md border border-line-container px-2 py-1"
                              >
                                <Text className="text-xs text-muted-foreground">
                                  {`${layoutPlaceholderLabel(placeholder.type)} · ${placeholder.name}（${layoutInch(placeholder.x)},${layoutInch(placeholder.y)} 英寸 · ${layoutInch(placeholder.width)}×${layoutInch(placeholder.height)}）`}
                                </Text>
                              </View>
                            ))}
                          </View>
                        </View>
                      ) : null}
                    </View>
                  ) : null}
                  {activeShapeSource !== null ? (
                    <View className="flex-row flex-wrap items-center gap-1">
                      <Text className="text-xs text-muted-foreground">
                        {`对象动画（形状 ${activeShapeSource + 1}）：${slideAnimations.length === 0 ? '无' : slideAnimations.map((item) => `${pptxAnimationEffectLabel(item.effect)}·${item.sourceIndex + 1}`).join('、')}`}
                      </Text>
                      <Button
                        variant="ghost"
                        size="auto"
                        onPress={() =>
                          addPptxSlideAnimation(slide.slideIndex, activeShapeSource, 'fade')
                        }
                      >
                        <Text className="text-xs text-primary">＋淡出</Text>
                      </Button>
                      <Button
                        variant="ghost"
                        size="auto"
                        onPress={() =>
                          addPptxSlideAnimation(slide.slideIndex, activeShapeSource, 'appear')
                        }
                      >
                        <Text className="text-xs text-primary">＋出现</Text>
                      </Button>
                      <Button
                        variant="ghost"
                        size="auto"
                        onPress={() =>
                          addPptxSlideAnimation(slide.slideIndex, activeShapeSource, 'flyIn')
                        }
                      >
                        <Text className="text-xs text-primary">＋飞入</Text>
                      </Button>
                      <Button
                        variant="ghost"
                        size="auto"
                        onPress={() =>
                          addPptxSlideAnimation(slide.slideIndex, activeShapeSource, 'dissolve')
                        }
                      >
                        <Text className="text-xs text-primary">＋溶解</Text>
                      </Button>
                      <Button
                        variant="ghost"
                        size="auto"
                        onPress={() =>
                          addPptxSlideAnimation(slide.slideIndex, activeShapeSource, 'bounce')
                        }
                      >
                        <Text className="text-xs text-primary">＋弹跳</Text>
                      </Button>
                      <Button
                        variant="ghost"
                        size="auto"
                        onPress={() =>
                          addPptxSlideAnimation(slide.slideIndex, activeShapeSource, 'wheel')
                        }
                      >
                        <Text className="text-xs text-primary">＋轮辐</Text>
                      </Button>
                      <Button
                        variant="ghost"
                        size="auto"
                        onPress={() =>
                          addPptxSlideAnimation(slide.slideIndex, activeShapeSource, 'path')
                        }
                      >
                        <Text className="text-xs text-primary">＋路径</Text>
                      </Button>
                      {slideAnimations.map((item, animationIndex) =>
                        item.sourceIndex === activeShapeSource ? (
                          <View
                            key={`anim-${animationIndex}-${item.effect}`}
                            className="flex-row flex-wrap items-center gap-1"
                          >
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() =>
                                cyclePptxAnimationTrigger(slide.slideIndex, animationIndex)
                              }
                            >
                              <Text className="text-xs text-primary">
                                {pptxAnimationTriggerLabel(item.trigger)}
                              </Text>
                            </Button>
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() =>
                                cyclePptxAnimationDuration(slide.slideIndex, animationIndex)
                              }
                            >
                              <Text className="text-xs text-primary">
                                {`${Math.round(item.durationMs / 100) / 10} 秒`}
                              </Text>
                            </Button>
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() =>
                                cyclePptxAnimationDelay(slide.slideIndex, animationIndex)
                              }
                            >
                              <Text className="text-xs text-primary">
                                {`延迟 ${Math.round((item.delayMs ?? 0) / 100) / 10} 秒`}
                              </Text>
                            </Button>
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() =>
                                cyclePptxAnimationRepeat(slide.slideIndex, animationIndex)
                              }
                            >
                              <Text className="text-xs text-primary">
                                {`重复 ${item.repeatCount ?? 1} 次`}
                              </Text>
                            </Button>
                            {item.effect === 'path' ? (
                              <Button
                                variant="ghost"
                                size="auto"
                                onPress={() =>
                                  cyclePptxAnimationPath(slide.slideIndex, animationIndex)
                                }
                              >
                                <Text className="text-xs text-primary">
                                  {`路径 ${Math.round((item.pathDx ?? 0.25) * 100)}%,${Math.round((item.pathDy ?? 0) * 100)}%`}
                                </Text>
                              </Button>
                            ) : null}
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() =>
                                cyclePptxAnimationEasing(slide.slideIndex, animationIndex)
                              }
                            >
                              <Text className="text-xs text-primary">
                                {`缓动：${item.easing === 'easeIn' ? '渐入' : item.easing === 'easeOut' ? '渐出' : item.easing === 'easeInOut' ? '渐入渐出' : '无'}`}
                              </Text>
                            </Button>
                            {animationIndex > 0 ? (
                              <Button
                                variant="ghost"
                                size="auto"
                                onPress={() =>
                                  movePptxAnimationAt(slide.slideIndex, animationIndex, -1)
                                }
                              >
                                <Text className="text-xs text-primary">前移</Text>
                              </Button>
                            ) : null}
                            {animationIndex < slideAnimations.length - 1 ? (
                              <Button
                                variant="ghost"
                                size="auto"
                                onPress={() =>
                                  movePptxAnimationAt(slide.slideIndex, animationIndex, 1)
                                }
                              >
                                <Text className="text-xs text-primary">后移</Text>
                              </Button>
                            ) : null}
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() =>
                                removePptxSlideAnimation(
                                  slide.slideIndex,
                                  activeShapeSource,
                                  item.effect,
                                )
                              }
                            >
                              <Text className="text-xs text-destructive">
                                {`清除${pptxAnimationEffectLabel(item.effect)}`}
                              </Text>
                            </Button>
                          </View>
                        ) : null,
                      )}
                    </View>
                  ) : null}
                  {slideAnimations.length > 0 ? (
                    <View className="gap-1 rounded-md border border-line-container p-2">
                      <View className="flex-row flex-wrap items-center gap-1">
                        <Text className="text-xs text-muted-foreground">
                          {`本页动画序列（${slideAnimations.length} 条）`}
                        </Text>
                        <Button
                          variant="ghost"
                          size="auto"
                          onPress={() => clearPptxSlideAnimations(slide.slideIndex)}
                        >
                          <Text className="text-xs text-destructive">清空本页动画</Text>
                        </Button>
                      </View>
                      {slideAnimations.map((item, timelineIndex) => (
                        <View
                          key={`timeline-${timelineIndex}-${item.sourceIndex}-${item.effect}`}
                          className="flex-row flex-wrap items-center gap-1"
                        >
                          <Button
                            variant="ghost"
                            size="auto"
                            onPress={() =>
                              setPptxActiveShapeKey(`${slide.slideIndex}:${item.sourceIndex}`)
                            }
                          >
                            <Text className="text-xs text-foreground">
                              {`${timelineIndex + 1}. 形状 ${item.sourceIndex + 1} · ${pptxAnimationEffectLabel(item.effect)}`}
                            </Text>
                          </Button>
                          <Text className="text-xs text-muted-foreground">
                            {`${pptxAnimationTriggerLabel(item.trigger)} · ${Math.round(item.durationMs / 100) / 10} 秒 · 延迟 ${Math.round((item.delayMs ?? 0) / 100) / 10} 秒 · 重复 ${item.repeatCount ?? 1} 次`}
                          </Text>
                          {timelineIndex > 0 ? (
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() =>
                                movePptxAnimationAt(slide.slideIndex, timelineIndex, -1)
                              }
                            >
                              <Text className="text-xs text-primary">前移</Text>
                            </Button>
                          ) : null}
                          {timelineIndex < slideAnimations.length - 1 ? (
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() =>
                                movePptxAnimationAt(slide.slideIndex, timelineIndex, 1)
                              }
                            >
                              <Text className="text-xs text-primary">后移</Text>
                            </Button>
                          ) : null}
                          <Button
                            variant="ghost"
                            size="auto"
                            onPress={() =>
                              removePptxSlideAnimation(
                                slide.slideIndex,
                                item.sourceIndex,
                                item.effect,
                              )
                            }
                          >
                            <Text className="text-xs text-destructive">删除</Text>
                          </Button>
                        </View>
                      ))}
                    </View>
                  ) : null}
                  <View className="gap-1">
                    <Text className="text-xs text-muted-foreground">演讲者备注</Text>
                    <Input
                      plain
                      multiline
                      className="min-h-16 rounded-md border border-line-container px-2 py-1 text-sm text-foreground"
                      value={pptxNotesOf(slide.slideIndex)}
                      onChangeText={(text) => updatePptxSpeakerNotes(slide.slideIndex, text)}
                      placeholder="输入本页演讲者备注，可换行"
                    />
                  </View>
                  {slideShapeKeys.length > 0 ? (
                    <View className="flex-row flex-wrap items-center gap-1">
                      <Text className="text-xs text-muted-foreground">选择形状：</Text>
                      {slideShapeKeys.map((shapeKey) => {
                        const shapeSource = Number(shapeKey.split(':')[1])
                        const selected = pptxActiveShapeKey === shapeKey
                        return (
                          <Button
                            key={shapeKey}
                            variant="ghost"
                            size="auto"
                            onPress={() => setPptxActiveShapeKey(shapeKey)}
                          >
                            <Text
                              className={
                                selected
                                  ? 'text-xs font-medium text-primary'
                                  : 'text-xs text-muted-foreground'
                              }
                            >
                              {`形状 ${shapeSource + 1}`}
                            </Text>
                          </Button>
                        )
                      })}
                    </View>
                  ) : null}
                  {pendingGroupOps.length > 0 ? (
                    <View className="flex-row flex-wrap items-center gap-1">
                      <Text className="text-xs text-muted-foreground">
                        {`形状组合待保存：${pendingGroupOps
                          .map((op) =>
                            op.kind === 'group'
                              ? `组合 ${op.sourceIndexes.length} 个形状`
                              : `取消组合 ${op.groupIndex + 1}`,
                          )
                          .join('、')}`}
                      </Text>
                      <Button
                        variant="ghost"
                        size="auto"
                        onPress={() => undoPptxGroupOp(slide.slideIndex)}
                      >
                        <Text className="text-xs text-primary">撤销上一步</Text>
                      </Button>
                    </View>
                  ) : slideGroups.length > 0 || groupSelected.length > 0 ? (
                    <View className="gap-1">
                      {slideGroups.length > 0 ? (
                        <View className="flex-row flex-wrap items-center gap-1">
                          <Text className="text-xs text-muted-foreground">已有组合：</Text>
                          {slideGroups.map((group) => (
                            <Button
                              key={`group-${group.groupIndex}`}
                              variant="ghost"
                              size="auto"
                              onPress={() =>
                                addPptxGroupOp(slide.slideIndex, {
                                  kind: 'ungroup',
                                  groupIndex: group.groupIndex,
                                })
                              }
                            >
                              <Text className="text-xs text-primary">
                                {`${group.name}（${group.childCount} 个）取消组合`}
                              </Text>
                            </Button>
                          ))}
                        </View>
                      ) : null}
                      {groupSelected.length > 0 ? (
                        <View className="flex-row flex-wrap items-center gap-1">
                          <Text className="text-xs text-muted-foreground">
                            {`已选 ${groupSelected.length} 个形状：${groupSelected
                              .map((sourceIndex) => `形状 ${sourceIndex + 1}`)
                              .join('、')}`}
                          </Text>
                          {groupSelected.length >= 2 ? (
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() =>
                                addPptxGroupOp(slide.slideIndex, {
                                  kind: 'group',
                                  sourceIndexes: [...groupSelected],
                                })
                              }
                            >
                              <Text className="text-xs text-primary">组合所选</Text>
                            </Button>
                          ) : null}
                          <Button
                            variant="ghost"
                            size="auto"
                            onPress={() => clearPptxGroupSelection(slide.slideIndex)}
                          >
                            <Text className="text-xs text-muted-foreground">清空选择</Text>
                          </Button>
                        </View>
                      ) : null}
                    </View>
                  ) : null}
                  {slideImageKeys.length > 0 ? (
                    <View className="gap-1">
                      <Text className="text-xs text-muted-foreground">
                        {`图片：${slideImagePending > 0 ? `待保存 ${slideImagePending} 项` : ''}`}
                      </Text>
                      {slideImageKeys.map((imageKey) => {
                        const info = pptxImageSeed.get(imageKey)
                        if (!info) return null
                        const [imageSlide, imageIndex] = imageKey.split(':').map(Number)
                        if (imageSlide === undefined || imageIndex === undefined) return null
                        const pending = pptxImageEdits.has(imageKey)
                        const transformEdited = pptxImageTransformEdits.has(imageKey)
                        const active = pptxActiveImageKey === imageKey
                        const transform = pptxImageTransformOf(imageKey)
                        const geometry = pptxImageGeometryOf(imageKey)
                        const geometryStep = 91440
                        const crop = transform.crop
                        const percent = (value: number): string => `${Math.round(value * 100)}%`
                        return (
                          <View key={imageKey} className="gap-1">
                            <View className="flex-row flex-wrap items-center gap-1">
                              <Button
                                variant="ghost"
                                size="auto"
                                onPress={() => setPptxActiveImageKey(active ? null : imageKey)}
                              >
                                <Text
                                  className={
                                    active
                                      ? 'text-xs font-medium text-primary'
                                      : 'text-xs text-muted-foreground'
                                  }
                                >
                                  {`${info.name}${pending || transformEdited ? '（待保存）' : ''}`}
                                </Text>
                              </Button>
                              <Button
                                variant="ghost"
                                size="auto"
                                disabled={pptxImageBusyKey === imageKey}
                                onPress={() => {
                                  void replacePptxImage(imageSlide, imageIndex)
                                }}
                              >
                                <Text className="text-xs text-primary">替换图片</Text>
                              </Button>
                              <Button
                                variant="ghost"
                                size="auto"
                                onPress={() => setPptxActiveImageKey(active ? null : imageKey)}
                              >
                                <Text className="text-xs text-primary">
                                  {active ? '收起调整' : '旋转裁剪'}
                                </Text>
                              </Button>
                              <Button
                                variant="ghost"
                                size="auto"
                                onPress={() => removePptxImageFromSlide(imageSlide, imageIndex)}
                              >
                                <Text className="text-xs text-destructive">删除</Text>
                              </Button>
                            </View>
                            {active ? (
                              <View className="gap-1 rounded-md border border-line-container p-2">
                                {(() => {
                                  const previewUri =
                                    pptxImageEdits.get(imageKey) ?? info.previewDataUrl
                                  return previewUri ? (
                                    <AppImage
                                      source={{ uri: previewUri }}
                                      style={{
                                        ...OFFICE_PREVIEW_EDIT_IMAGE_SIZE,
                                        borderRadius: rnRadiusFor.control,
                                      }}
                                    />
                                  ) : null
                                })()}
                                {(() => {
                                  const slideWidth =
                                    pptxSlideSizeEdit?.cx ?? pptxSlideSizeSeed?.cx ?? 12192000
                                  const slideHeight =
                                    pptxSlideSizeEdit?.cy ?? pptxSlideSizeSeed?.cy ?? 6858000
                                  const padWidth = OFFICE_PREVIEW_EDIT_IMAGE_SIZE.width
                                  const padHeight = Math.max(
                                    48,
                                    Math.round((padWidth * slideHeight) / slideWidth),
                                  )
                                  const thumbWidth = Math.max(
                                    10,
                                    (geometry.width / slideWidth) * padWidth,
                                  )
                                  const thumbHeight = Math.max(
                                    10,
                                    (geometry.height / slideHeight) * padHeight,
                                  )
                                  const dragResponder = PanResponder.create({
                                    onStartShouldSetPanResponder: () => true,
                                    onMoveShouldSetPanResponder: () => true,
                                    onPanResponderGrant: () => {
                                      pptxImageDragBaseRef.current = {
                                        key: imageKey,
                                        x: geometry.x,
                                        y: geometry.y,
                                      }
                                    },
                                    onPanResponderMove: (_evt, gesture) => {
                                      const base = pptxImageDragBaseRef.current
                                      if (!base || base.key !== imageKey) return
                                      const maxX = Math.max(0, slideWidth - geometry.width)
                                      const maxY = Math.max(0, slideHeight - geometry.height)
                                      const nextX = Math.max(
                                        0,
                                        Math.min(
                                          maxX,
                                          base.x + gesture.dx * (slideWidth / padWidth),
                                        ),
                                      )
                                      const nextY = Math.max(
                                        0,
                                        Math.min(
                                          maxY,
                                          base.y + gesture.dy * (slideHeight / padHeight),
                                        ),
                                      )
                                      adjustPptxImageGeometry(imageSlide, imageIndex, {
                                        x: Math.round(nextX),
                                        y: Math.round(nextY),
                                      })
                                    },
                                    onPanResponderRelease: () => {
                                      pptxImageDragBaseRef.current = null
                                    },
                                    onPanResponderTerminate: () => {
                                      pptxImageDragBaseRef.current = null
                                    },
                                  })
                                  return (
                                    <View className="gap-1">
                                      <Text className="text-xs text-muted-foreground">
                                        拖动小画布调整图片位置
                                      </Text>
                                      <View
                                        className="overflow-hidden rounded border border-line-container bg-muted"
                                        style={{ width: padWidth, height: padHeight }}
                                        {...dragResponder.panHandlers}
                                      >
                                        <View
                                          className="absolute rounded border border-line-selected bg-background"
                                          style={{
                                            left: Math.max(0, (geometry.x / slideWidth) * padWidth),
                                            top: Math.max(
                                              0,
                                              (geometry.y / slideHeight) * padHeight,
                                            ),
                                            width: thumbWidth,
                                            height: thumbHeight,
                                          }}
                                        />
                                      </View>
                                    </View>
                                  )
                                })()}
                                <View className="flex-row flex-wrap items-center gap-1">
                                  <Text className="text-xs text-muted-foreground">
                                    {`位置 ${(geometry.x / 914400).toFixed(1)},${(geometry.y / 914400).toFixed(1)} 尺寸 ${(geometry.width / 914400).toFixed(1)}×${(geometry.height / 914400).toFixed(1)} 英寸`}
                                  </Text>
                                  <Button
                                    variant="ghost"
                                    size="auto"
                                    onPress={() =>
                                      adjustPptxImageGeometry(imageSlide, imageIndex, {
                                        x: Math.max(0, geometry.x - geometryStep),
                                      })
                                    }
                                  >
                                    <Text className="text-xs text-primary">左移</Text>
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="auto"
                                    onPress={() =>
                                      adjustPptxImageGeometry(imageSlide, imageIndex, {
                                        x: geometry.x + geometryStep,
                                      })
                                    }
                                  >
                                    <Text className="text-xs text-primary">右移</Text>
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="auto"
                                    onPress={() =>
                                      adjustPptxImageGeometry(imageSlide, imageIndex, {
                                        y: Math.max(0, geometry.y - geometryStep),
                                      })
                                    }
                                  >
                                    <Text className="text-xs text-primary">上移</Text>
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="auto"
                                    onPress={() =>
                                      adjustPptxImageGeometry(imageSlide, imageIndex, {
                                        y: geometry.y + geometryStep,
                                      })
                                    }
                                  >
                                    <Text className="text-xs text-primary">下移</Text>
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="auto"
                                    onPress={() =>
                                      adjustPptxImageGeometry(imageSlide, imageIndex, {
                                        width: geometry.width - geometryStep,
                                      })
                                    }
                                  >
                                    <Text className="text-xs text-primary">变窄</Text>
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="auto"
                                    onPress={() =>
                                      adjustPptxImageGeometry(imageSlide, imageIndex, {
                                        width: geometry.width + geometryStep,
                                      })
                                    }
                                  >
                                    <Text className="text-xs text-primary">变宽</Text>
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="auto"
                                    onPress={() =>
                                      adjustPptxImageGeometry(imageSlide, imageIndex, {
                                        height: geometry.height - geometryStep,
                                      })
                                    }
                                  >
                                    <Text className="text-xs text-primary">变矮</Text>
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="auto"
                                    onPress={() =>
                                      adjustPptxImageGeometry(imageSlide, imageIndex, {
                                        height: geometry.height + geometryStep,
                                      })
                                    }
                                  >
                                    <Text className="text-xs text-primary">变高</Text>
                                  </Button>
                                </View>
                                <View className="flex-row flex-wrap items-center gap-1">
                                  <Text className="text-xs text-muted-foreground">
                                    {`旋转 ${transform.rotation}°`}
                                  </Text>
                                  <Button
                                    variant="ghost"
                                    size="auto"
                                    onPress={() => rotatePptxImage(imageSlide, imageIndex, -15)}
                                  >
                                    <Text className="text-xs text-primary">左转 15°</Text>
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="auto"
                                    onPress={() => rotatePptxImage(imageSlide, imageIndex, 15)}
                                  >
                                    <Text className="text-xs text-primary">右转 15°</Text>
                                  </Button>
                                </View>
                                <View className="flex-row flex-wrap items-center gap-1">
                                  <Text className="text-xs text-muted-foreground">
                                    {`裁剪 左 ${percent(crop.left)} 上 ${percent(crop.top)} 右 ${percent(crop.right)} 下 ${percent(crop.bottom)}`}
                                  </Text>
                                  {(Object.keys(crop) as (keyof PptxImageCrop)[]).map((side) => (
                                    <View key={side} className="flex-row items-center gap-1">
                                      <Text className="text-xs text-muted-foreground">
                                        {pptxCropSideLabel(side)}
                                      </Text>
                                      <Button
                                        variant="ghost"
                                        size="auto"
                                        onPress={() =>
                                          adjustPptxImageCrop(imageSlide, imageIndex, side, -0.05)
                                        }
                                      >
                                        <Text className="text-xs text-primary">减</Text>
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="auto"
                                        onPress={() =>
                                          adjustPptxImageCrop(imageSlide, imageIndex, side, 0.05)
                                        }
                                      >
                                        <Text className="text-xs text-primary">加</Text>
                                      </Button>
                                    </View>
                                  ))}
                                </View>
                                <Button
                                  variant="ghost"
                                  size="auto"
                                  onPress={() => clearPptxImageCrop(imageSlide, imageIndex)}
                                >
                                  <Text className="text-xs text-destructive">清除裁剪</Text>
                                </Button>
                              </View>
                            ) : null}
                          </View>
                        )
                      })}
                    </View>
                  ) : null}
                  <View className="flex-row flex-wrap items-center gap-1">
                    <Text className="text-xs text-muted-foreground">图表</Text>
                    <Button
                      variant="ghost"
                      size="auto"
                      onPress={() => addPptxChartToSlide(slide.slideIndex)}
                    >
                      <Text className="text-xs text-primary">＋图表</Text>
                    </Button>
                    {pptxChartObjectOps.filter((op) => op.slideIndex === slide.slideIndex).length >
                    0 ? (
                      <Text className="text-xs text-muted-foreground">
                        {`图表对象调整待保存：${pptxChartObjectOps.filter((op) => op.slideIndex === slide.slideIndex).length} 项`}
                      </Text>
                    ) : null}
                  </View>
                  {slideChartKeys.map((chartKey) => {
                    const chartInfo = pptxChartSeed.get(chartKey)
                    const chartData = pptxChartDataOf(chartKey)
                    if (!chartInfo || !chartData) return null
                    const chartEdited = pptxChartEdits.has(chartKey)
                    const chartObjectPending = pptxChartObjectOps.some(
                      (op) =>
                        op.slideIndex === slide.slideIndex &&
                        (op.kind === 'add' || op.chartIndex === chartInfo.chartIndex),
                    )
                    return (
                      <View
                        key={chartKey}
                        className="gap-1 rounded-md border border-line-container p-2"
                      >
                        <View className="flex-row flex-wrap items-center gap-1">
                          <Text className="text-xs font-medium text-foreground">
                            {`图表 ${chartInfo.chartIndex + 1} · ${pptxChartTypeLabel(chartData.chartType)}${chartEdited || chartObjectPending ? '（待保存）' : ''}`}
                          </Text>
                          <Text className="text-xs text-muted-foreground">
                            {`标题：${chartData.title || '无标题'}`}
                          </Text>
                          <Button
                            variant="ghost"
                            size="auto"
                            onPress={() =>
                              setPptxChartDraft({
                                chartKey,
                                kind: 'title',
                                text: chartData.title,
                              })
                            }
                          >
                            <Text className="text-xs text-primary">改标题</Text>
                          </Button>
                          <Button
                            variant="ghost"
                            size="auto"
                            onPress={() =>
                              cyclePptxChartObjectType(
                                slide.slideIndex,
                                chartInfo.chartIndex,
                                chartData.chartType,
                              )
                            }
                          >
                            <Text className="text-xs text-primary">切换类型</Text>
                          </Button>
                          <Button
                            variant="ghost"
                            size="auto"
                            onPress={() =>
                              removePptxChartFromSlide(slide.slideIndex, chartInfo.chartIndex)
                            }
                          >
                            <Text className="text-xs text-destructive">删除图表</Text>
                          </Button>
                        </View>
                        {pptxChartDraft?.chartKey === chartKey ? (
                          <View className="flex-row items-center gap-1">
                            <Input
                              plain
                              className="flex-1 rounded-md border border-line-container px-2 py-1 text-sm text-foreground"
                              value={pptxChartDraft.text}
                              onChangeText={(text) =>
                                setPptxChartDraft((current) =>
                                  current ? { ...current, text } : current,
                                )
                              }
                              placeholder={
                                pptxChartDraft.kind === 'value' ? '请输入数值' : '请输入文字'
                              }
                            />
                            <Button variant="ghost" size="auto" onPress={confirmPptxChartDraft}>
                              <Text className="text-xs text-primary">确定</Text>
                            </Button>
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() => setPptxChartDraft(null)}
                            >
                              <Text className="text-xs text-muted-foreground">取消</Text>
                            </Button>
                          </View>
                        ) : null}
                        {chartData.series.map((series, seriesIndex) => (
                          <View key={`${chartKey}:s:${seriesIndex}`} className="gap-1">
                            <View className="flex-row flex-wrap items-center gap-1">
                              <Text className="text-xs text-muted-foreground">
                                {`系列 ${seriesIndex + 1}：${series.name}`}
                              </Text>
                              <Button
                                variant="ghost"
                                size="auto"
                                onPress={() =>
                                  setPptxChartDraft({
                                    chartKey,
                                    kind: 'series',
                                    seriesIndex,
                                    text: series.name,
                                  })
                                }
                              >
                                <Text className="text-xs text-primary">改名称</Text>
                              </Button>
                            </View>
                            <View className="flex-row flex-wrap items-center gap-1">
                              {series.values.map((value, valueIndex) => (
                                <Button
                                  key={`${chartKey}:v:${seriesIndex}:${valueIndex}`}
                                  variant="ghost"
                                  size="auto"
                                  onPress={() =>
                                    setPptxChartDraft({
                                      chartKey,
                                      kind: 'value',
                                      seriesIndex,
                                      valueIndex,
                                      text: String(value),
                                    })
                                  }
                                >
                                  <Text className="text-xs text-primary">
                                    {`${chartData.categories[valueIndex] ?? `第${valueIndex + 1}项`}：${value}（改）`}
                                  </Text>
                                </Button>
                              ))}
                            </View>
                          </View>
                        ))}
                      </View>
                    )
                  })}
                  {pptxActiveShapeKey && pptxActiveShapeKey.startsWith(`${slide.slideIndex}:`)
                    ? (() => {
                        const geometry = pptxShapeGeometryOf(pptxActiveShapeKey)
                        if (!geometry) return null
                        const [shapeSlide, shapeSource] = pptxActiveShapeKey.split(':').map(Number)
                        if (shapeSlide === undefined || shapeSource === undefined) return null
                        const step = 91440
                        const inchX = (geometry.x / 914400).toFixed(1)
                        const inchY = (geometry.y / 914400).toFixed(1)
                        const inchW = (geometry.width / 914400).toFixed(1)
                        const inchH = (geometry.height / 914400).toFixed(1)
                        const shapeColors = pptxShapeColorsOf(pptxActiveShapeKey)
                        const layerDelta = pptxLayerEdits.get(pptxActiveShapeKey) ?? 0
                        return (
                          <View className="flex-row flex-wrap items-center gap-1">
                            <Text className="text-xs text-muted-foreground">
                              {`形状 ${shapeSource + 1} 位置 ${inchX},${inchY} 英寸 尺寸 ${inchW}×${inchH} 英寸`}
                            </Text>
                            {layerDelta !== 0 ? (
                              <Text className="text-xs text-muted-foreground">
                                {`层级待保存：${layerDelta > 0 ? `上移 ${layerDelta} 层` : `下移 ${-layerDelta} 层`}`}
                              </Text>
                            ) : null}
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() =>
                                updatePptxShapeGeometry(shapeSlide, shapeSource, {
                                  x: geometry.x - step,
                                })
                              }
                            >
                              <Text className="text-xs text-primary">左移</Text>
                            </Button>
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() =>
                                updatePptxShapeGeometry(shapeSlide, shapeSource, {
                                  x: geometry.x + step,
                                })
                              }
                            >
                              <Text className="text-xs text-primary">右移</Text>
                            </Button>
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() =>
                                updatePptxShapeGeometry(shapeSlide, shapeSource, {
                                  y: geometry.y - step,
                                })
                              }
                            >
                              <Text className="text-xs text-primary">上移</Text>
                            </Button>
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() =>
                                updatePptxShapeGeometry(shapeSlide, shapeSource, {
                                  y: geometry.y + step,
                                })
                              }
                            >
                              <Text className="text-xs text-primary">下移</Text>
                            </Button>
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() =>
                                updatePptxShapeGeometry(shapeSlide, shapeSource, {
                                  width: Math.max(91440, geometry.width - step),
                                })
                              }
                            >
                              <Text className="text-xs text-primary">宽-</Text>
                            </Button>
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() =>
                                updatePptxShapeGeometry(shapeSlide, shapeSource, {
                                  width: geometry.width + step,
                                })
                              }
                            >
                              <Text className="text-xs text-primary">宽+</Text>
                            </Button>
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() =>
                                updatePptxShapeGeometry(shapeSlide, shapeSource, {
                                  height: Math.max(91440, geometry.height - step),
                                })
                              }
                            >
                              <Text className="text-xs text-primary">高-</Text>
                            </Button>
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() =>
                                updatePptxShapeGeometry(shapeSlide, shapeSource, {
                                  height: geometry.height + step,
                                })
                              }
                            >
                              <Text className="text-xs text-primary">高+</Text>
                            </Button>
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() => shiftPptxShapeLayer(shapeSlide, shapeSource, 1)}
                            >
                              <Text className="text-xs text-primary">上移一层</Text>
                            </Button>
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() => shiftPptxShapeLayer(shapeSlide, shapeSource, -1)}
                            >
                              <Text className="text-xs text-primary">下移一层</Text>
                            </Button>
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() => togglePptxGroupSelect(shapeSlide, shapeSource)}
                            >
                              <Text className="text-xs text-primary">
                                {(pptxGroupSelection.get(shapeSlide) ?? []).includes(shapeSource)
                                  ? '移出组合选择'
                                  : '加入组合选择'}
                              </Text>
                            </Button>
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() =>
                                cyclePptxShapeColor(
                                  shapeSlide,
                                  shapeSource,
                                  'fill',
                                  shapeColors.fill,
                                )
                              }
                            >
                              <Text className="text-xs text-primary">
                                {`填充 ${pptxShapeColorLabel(shapeColors.fill)}`}
                              </Text>
                            </Button>
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() =>
                                cyclePptxShapeColor(
                                  shapeSlide,
                                  shapeSource,
                                  'line',
                                  shapeColors.line,
                                )
                              }
                            >
                              <Text className="text-xs text-primary">
                                {`轮廓 ${pptxShapeColorLabel(shapeColors.line)}`}
                              </Text>
                            </Button>
                          </View>
                        )
                      })()
                    : null}
                  {slide.blocks.length === 0 &&
                  slide.tables.length === 0 &&
                  pendingBoxes.length === 0 ? (
                    <Text className="text-sm text-muted-foreground">该页没有可编辑文本</Text>
                  ) : null}
                  {slide.blocks.map((block) => {
                    const blockKey = `${slide.slideIndex}:${block.sourceIndex}`
                    const styleInfo = {
                      ...(pptxStyleSeed.get(blockKey) ?? {}),
                      ...(pptxStyleEdits.get(blockKey) ?? {}),
                    }
                    const blockRuns = pptxRichSeed.get(blockKey) ?? []
                    const blockRunsText = blockRuns.map((run) => run.text).join('')
                    const blockTextChanged = block.text.replace(/\n/g, '') !== blockRunsText
                    if (pptxDeletedBlocks.has(blockKey)) {
                      return (
                        <View
                          key={`deleted-${blockKey}`}
                          className="flex-row items-center justify-between"
                        >
                          <Text className="text-sm text-muted-foreground">
                            {`文本 ${block.sourceIndex + 1} 已标记删除（保存后生效）`}
                          </Text>
                          <Button
                            variant="ghost"
                            size="auto"
                            onPress={() =>
                              togglePptxBlockDelete(slide.slideIndex, block.sourceIndex)
                            }
                          >
                            <Text className="text-sm text-primary">撤销</Text>
                          </Button>
                        </View>
                      )
                    }
                    return (
                      <View key={blockKey} className="gap-1">
                        <View className="flex-row items-center gap-1">
                          <Input
                            plain
                            className="flex-1 rounded-md border border-line-container px-2 py-1 text-sm text-foreground"
                            value={block.text}
                            placeholder={`文本 ${block.sourceIndex + 1}`}
                            onFocus={() => setPptxActiveShapeKey(blockKey)}
                            onChangeText={(next) =>
                              updatePptxBlock(slide.slideIndex, block.sourceIndex, next)
                            }
                          />
                          <Button
                            variant="ghost"
                            size="auto"
                            onPress={() =>
                              togglePptxBlockDelete(slide.slideIndex, block.sourceIndex)
                            }
                          >
                            <Text className="text-xs text-destructive">删除</Text>
                          </Button>
                        </View>
                        <View className="flex-row flex-wrap items-center gap-1">
                          <Button
                            variant="ghost"
                            size="auto"
                            onPress={() =>
                              updatePptxBlockStyle(slide.slideIndex, block.sourceIndex, {
                                bold: !(styleInfo.bold === true),
                              })
                            }
                          >
                            <Text className="text-xs text-primary">
                              {styleInfo.bold ? '取消加粗' : '加粗'}
                            </Text>
                          </Button>
                          <Button
                            variant="ghost"
                            size="auto"
                            onPress={() => {
                              const base = styleInfo.fontSizePt ?? 18
                              updatePptxBlockStyle(slide.slideIndex, block.sourceIndex, {
                                fontSizePt: Math.min(96, Math.max(6, base - 2)),
                              })
                            }}
                          >
                            <Text className="text-xs text-primary">字号-</Text>
                          </Button>
                          <Text className="text-xs text-muted-foreground">
                            {`字号 ${styleInfo.fontSizePt ?? 18}`}
                          </Text>
                          <Button
                            variant="ghost"
                            size="auto"
                            onPress={() => {
                              const base = styleInfo.fontSizePt ?? 18
                              updatePptxBlockStyle(slide.slideIndex, block.sourceIndex, {
                                fontSizePt: Math.min(96, Math.max(6, base + 2)),
                              })
                            }}
                          >
                            <Text className="text-xs text-primary">字号+</Text>
                          </Button>
                          <Button
                            variant="ghost"
                            size="auto"
                            onPress={() =>
                              cyclePptxBlockColor(
                                slide.slideIndex,
                                block.sourceIndex,
                                styleInfo.color,
                              )
                            }
                          >
                            <Text className="text-xs text-primary">
                              {pptxColorLabel(styleInfo.color)}
                            </Text>
                          </Button>
                        </View>
                        {blockRuns.length > 0 && !blockTextChanged ? (
                          <View className="gap-1 rounded-md border border-line-container px-2 py-1">
                            <Text className="text-xs text-muted-foreground">局部文字片段格式</Text>
                            {blockRuns.map((run) => {
                              const richKey = `${slide.slideIndex}:${run.sourceIndex}:${run.paragraphIndex}:${run.runIndex}`
                              const effective = pptxRichRunEffective(
                                run,
                                pptxRichRunEdits.get(richKey),
                              )
                              return (
                                <View
                                  key={`pptx-rich-${richKey}`}
                                  className="flex-row flex-wrap items-center gap-1"
                                >
                                  <Text className="text-xs text-muted-foreground">
                                    {`片段 ${run.runIndex + 1}「${docxRunSnippet(run.text)}」`}
                                  </Text>
                                  <Button
                                    variant="ghost"
                                    size="auto"
                                    onPress={() =>
                                      togglePptxRichRunMark(slide.slideIndex, run, 'bold')
                                    }
                                  >
                                    <Text className="text-xs text-primary">
                                      {effective.bold ? '取消加粗' : '加粗'}
                                    </Text>
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="auto"
                                    onPress={() =>
                                      togglePptxRichRunMark(slide.slideIndex, run, 'italic')
                                    }
                                  >
                                    <Text className="text-xs text-primary">
                                      {effective.italic ? '取消斜体' : '斜体'}
                                    </Text>
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="auto"
                                    onPress={() =>
                                      togglePptxRichRunMark(slide.slideIndex, run, 'underline')
                                    }
                                  >
                                    <Text className="text-xs text-primary">
                                      {effective.underline ? '取消下划线' : '下划线'}
                                    </Text>
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="auto"
                                    onPress={() =>
                                      adjustPptxRichRunFontSize(slide.slideIndex, run, -2)
                                    }
                                  >
                                    <Text className="text-xs text-primary">字号-</Text>
                                  </Button>
                                  <Text className="text-xs text-muted-foreground">
                                    {`${effective.fontSizePt ?? 18}`}
                                  </Text>
                                  <Button
                                    variant="ghost"
                                    size="auto"
                                    onPress={() =>
                                      adjustPptxRichRunFontSize(slide.slideIndex, run, 2)
                                    }
                                  >
                                    <Text className="text-xs text-primary">字号+</Text>
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="auto"
                                    onPress={() => cyclePptxRichRunColor(slide.slideIndex, run)}
                                  >
                                    <Text className="text-xs text-primary">
                                      {effective.color ? `颜色 ${effective.color}` : '文字颜色'}
                                    </Text>
                                  </Button>
                                </View>
                              )
                            })}
                          </View>
                        ) : blockRuns.length > 0 && blockTextChanged ? (
                          <Text className="text-xs text-muted-foreground">
                            本段文字已改动，保存后可重新编辑局部片段格式
                          </Text>
                        ) : null}
                      </View>
                    )
                  })}
                  {slide.tables.map((table) => {
                    const rowCount = table.cells.reduce(
                      (max, cell) => Math.max(max, cell.row + 1),
                      0,
                    )
                    const colCount = table.cells.reduce(
                      (max, cell) => Math.max(max, cell.col + 1),
                      0,
                    )
                    const tableKey = `${slide.slideIndex}:${table.sourceIndex}`
                    const pendingOps = pptxTableStructureEdits.get(tableKey) ?? []
                    const pendingMergeOps = pptxTableMergeOps.get(tableKey) ?? []
                    const mergeRegions = pptxTableMergeSeed.get(tableKey) ?? []
                    return (
                      <View key={`t-${table.sourceIndex}`} className="gap-1">
                        <View className="flex-row flex-wrap items-center gap-1">
                          <Text className="text-xs font-medium text-muted-foreground">
                            {`表格 ${table.sourceIndex + 1} · ${rowCount} 行 × ${colCount} 列`}
                          </Text>
                          {pendingOps.length > 0 ? (
                            <Text className="text-xs text-muted-foreground">
                              {`行列调整待保存：${pendingOps
                                .map((op) =>
                                  op.kind === 'insertRow'
                                    ? '加行'
                                    : op.kind === 'insertCol'
                                      ? '加列'
                                      : op.kind === 'deleteRow'
                                        ? '删行'
                                        : '删列',
                                )
                                .join('、')}`}
                            </Text>
                          ) : pendingMergeOps.length > 0 ? (
                            <View className="flex-row flex-wrap items-center gap-1">
                              <Text className="text-xs text-muted-foreground">
                                {`单元格合并待保存（${pendingMergeOps.length} 步）`}
                              </Text>
                              <Button
                                variant="ghost"
                                size="auto"
                                onPress={() =>
                                  undoPptxTableMergeOp(slide.slideIndex, table.sourceIndex)
                                }
                              >
                                <Text className="text-xs text-primary">撤销上一步</Text>
                              </Button>
                            </View>
                          ) : (
                            <View className="flex-row flex-wrap items-center gap-1">
                              <Button
                                variant="ghost"
                                size="auto"
                                onPress={() =>
                                  addPptxTableStructureOp(slide.slideIndex, table.sourceIndex, {
                                    kind: 'insertRow',
                                    index: rowCount,
                                  })
                                }
                              >
                                <Text className="text-xs text-primary">＋行</Text>
                              </Button>
                              <Button
                                variant="ghost"
                                size="auto"
                                onPress={() =>
                                  addPptxTableStructureOp(slide.slideIndex, table.sourceIndex, {
                                    kind: 'insertCol',
                                    index: colCount,
                                  })
                                }
                              >
                                <Text className="text-xs text-primary">＋列</Text>
                              </Button>
                              {rowCount > 1 ? (
                                <Button
                                  variant="ghost"
                                  size="auto"
                                  onPress={() =>
                                    addPptxTableStructureOp(slide.slideIndex, table.sourceIndex, {
                                      kind: 'deleteRow',
                                      index: rowCount - 1,
                                    })
                                  }
                                >
                                  <Text className="text-xs text-destructive">删末行</Text>
                                </Button>
                              ) : null}
                              {colCount > 1 ? (
                                <Button
                                  variant="ghost"
                                  size="auto"
                                  onPress={() =>
                                    addPptxTableStructureOp(slide.slideIndex, table.sourceIndex, {
                                      kind: 'deleteCol',
                                      index: colCount - 1,
                                    })
                                  }
                                >
                                  <Text className="text-xs text-destructive">删末列</Text>
                                </Button>
                              ) : null}
                            </View>
                          )}
                        </View>
                        {mergeRegions.length > 0 &&
                        pendingOps.length === 0 &&
                        pendingMergeOps.length === 0 ? (
                          <View className="flex-row flex-wrap items-center gap-1">
                            <Text className="text-xs text-muted-foreground">已合并：</Text>
                            {mergeRegions.map((merge) => (
                              <Button
                                key={`merge-${merge.row}-${merge.col}`}
                                variant="ghost"
                                size="auto"
                                onPress={() =>
                                  addPptxTableMergeOp(slide.slideIndex, table.sourceIndex, {
                                    kind: 'unmerge',
                                    row: merge.row,
                                    col: merge.col,
                                  })
                                }
                              >
                                <Text className="text-xs text-primary">
                                  {`第${merge.row + 1}行第${merge.col + 1}列（跨${merge.rowSpan}行${merge.colSpan}列）取消合并`}
                                </Text>
                              </Button>
                            ))}
                          </View>
                        ) : null}
                        {table.cells.map((cell) => {
                          const cellKey = `${slide.slideIndex}:${table.sourceIndex}:${cell.row}:${cell.col}`
                          const cellStyle = pptxTableCellStyleOf(cellKey)
                          return (
                            <View
                              key={`${table.sourceIndex}-${cell.row}-${cell.col}`}
                              className="gap-1"
                            >
                              <Input
                                plain
                                className="rounded-md border border-line-container px-2 py-1 text-sm text-foreground"
                                value={cell.text}
                                placeholder={`第 ${cell.row + 1} 行第 ${cell.col + 1} 列`}
                                onChangeText={(next) =>
                                  updatePptxCell(
                                    slide.slideIndex,
                                    table.sourceIndex,
                                    cell.row,
                                    cell.col,
                                    next,
                                  )
                                }
                              />
                              <View className="flex-row flex-wrap items-center gap-1">
                                <Text className="text-xs text-muted-foreground">
                                  {`第 ${cell.row + 1} 行第 ${cell.col + 1} 列`}
                                </Text>
                                <Button
                                  variant="ghost"
                                  size="auto"
                                  onPress={() =>
                                    cyclePptxTableCellFill(
                                      slide.slideIndex,
                                      table.sourceIndex,
                                      cell.row,
                                      cell.col,
                                      cellStyle.fill,
                                    )
                                  }
                                >
                                  <Text className="text-xs text-primary">
                                    {`填充 ${pptxShapeColorLabel(cellStyle.fill)}`}
                                  </Text>
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="auto"
                                  onPress={() =>
                                    cyclePptxTableCellAlign(
                                      slide.slideIndex,
                                      table.sourceIndex,
                                      cell.row,
                                      cell.col,
                                      cellStyle.align,
                                    )
                                  }
                                >
                                  <Text className="text-xs text-primary">
                                    {`对齐 ${pptxTableCellAlignLabel(cellStyle.align)}`}
                                  </Text>
                                </Button>
                                {pendingOps.length === 0 && pendingMergeOps.length === 0 ? (
                                  cell.col < colCount - 1 ? (
                                    <Button
                                      variant="ghost"
                                      size="auto"
                                      onPress={() =>
                                        addPptxTableMergeOp(slide.slideIndex, table.sourceIndex, {
                                          kind: 'merge',
                                          row: cell.row,
                                          col: cell.col,
                                          rowSpan: 1,
                                          colSpan: 2,
                                        })
                                      }
                                    >
                                      <Text className="text-xs text-primary">向右合并</Text>
                                    </Button>
                                  ) : null
                                ) : null}
                                {pendingOps.length === 0 && pendingMergeOps.length === 0 ? (
                                  cell.row < rowCount - 1 ? (
                                    <Button
                                      variant="ghost"
                                      size="auto"
                                      onPress={() =>
                                        addPptxTableMergeOp(slide.slideIndex, table.sourceIndex, {
                                          kind: 'merge',
                                          row: cell.row,
                                          col: cell.col,
                                          rowSpan: 2,
                                          colSpan: 1,
                                        })
                                      }
                                    >
                                      <Text className="text-xs text-primary">向下合并</Text>
                                    </Button>
                                  ) : null
                                ) : null}
                                {pendingOps.length === 0 && pendingMergeOps.length === 0 ? (
                                  cell.col === 0 && cell.row > 0 ? (
                                    <Button
                                      variant="ghost"
                                      size="auto"
                                      onPress={() =>
                                        addPptxTableStructureOp(
                                          slide.slideIndex,
                                          table.sourceIndex,
                                          {
                                            kind: 'insertRow',
                                            index: cell.row,
                                          },
                                        )
                                      }
                                    >
                                      <Text className="text-xs text-primary">上方插行</Text>
                                    </Button>
                                  ) : null
                                ) : null}
                                {pendingOps.length === 0 && pendingMergeOps.length === 0 ? (
                                  cell.col === 0 && rowCount > 1 ? (
                                    <Button
                                      variant="ghost"
                                      size="auto"
                                      onPress={() =>
                                        addPptxTableStructureOp(
                                          slide.slideIndex,
                                          table.sourceIndex,
                                          {
                                            kind: 'deleteRow',
                                            index: cell.row,
                                          },
                                        )
                                      }
                                    >
                                      <Text className="text-xs text-destructive">删除本行</Text>
                                    </Button>
                                  ) : null
                                ) : null}
                                {pendingOps.length === 0 && pendingMergeOps.length === 0 ? (
                                  cell.row === 0 && cell.col > 0 ? (
                                    <Button
                                      variant="ghost"
                                      size="auto"
                                      onPress={() =>
                                        addPptxTableStructureOp(
                                          slide.slideIndex,
                                          table.sourceIndex,
                                          {
                                            kind: 'insertCol',
                                            index: cell.col,
                                          },
                                        )
                                      }
                                    >
                                      <Text className="text-xs text-primary">左侧插列</Text>
                                    </Button>
                                  ) : null
                                ) : null}
                                {pendingOps.length === 0 && pendingMergeOps.length === 0 ? (
                                  cell.row === 0 && colCount > 1 ? (
                                    <Button
                                      variant="ghost"
                                      size="auto"
                                      onPress={() =>
                                        addPptxTableStructureOp(
                                          slide.slideIndex,
                                          table.sourceIndex,
                                          {
                                            kind: 'deleteCol',
                                            index: cell.col,
                                          },
                                        )
                                      }
                                    >
                                      <Text className="text-xs text-destructive">删除本列</Text>
                                    </Button>
                                  ) : null
                                ) : null}
                              </View>
                            </View>
                          )
                        })}
                      </View>
                    )
                  })}
                  {pendingBoxes.map((box, boxIndex) => (
                    <View key={box.key} className="flex-row items-center gap-1">
                      <Input
                        plain
                        className="flex-1 rounded-md border border-line-container px-2 py-1 text-sm text-foreground"
                        value={box.text}
                        placeholder={`新文本框 ${boxIndex + 1}`}
                        onChangeText={(next) => updatePptxNewBoxText(box.key, next)}
                      />
                      <Button variant="ghost" size="auto" onPress={() => removePptxNewBox(box.key)}>
                        <Text className="text-xs text-destructive">移除</Text>
                      </Button>
                    </View>
                  ))}
                  <Button
                    variant="ghost"
                    size="auto"
                    onPress={() => addPptxTextBox(slide.slideIndex)}
                  >
                    <Text className="text-sm text-primary">＋ 添加文本框</Text>
                  </Button>
                </View>
              )
            })
          )}
        </ScrollView>
      ) : bitable ? (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            paddingTop: rnSpacingFor.pagePadTop,
            paddingHorizontal: rnSpacingFor.pagePadX,
            paddingBottom: rnSpacingFor.pageBottom,
          }}
        >
          <View className="mb-2 flex-row items-center justify-between">
            <Text className="flex-1 text-xs text-muted-foreground">
              {saveError || saveHint || (dirty ? '有未保存修改' : '多维表格')}
            </Text>
            <View className="flex-row items-center gap-3">
              <Button variant="ghost" size="auto" onPress={() => void exportBitableCsv()}>
                <Text className="text-sm text-primary">导出 CSV</Text>
              </Button>
              <Button
                variant="ghost"
                size="auto"
                onPress={() => {
                  if (dirty && !saving) saveBitable()
                }}
              >
                <Text
                  className={
                    dirty && !saving
                      ? 'text-sm font-medium text-primary'
                      : 'text-sm text-muted-foreground'
                  }
                >
                  {saving ? '保存中…' : '保存'}
                </Text>
              </Button>
            </View>
          </View>
          <Input
            plain
            className="mb-2 rounded-md border border-line-container px-2 py-1 text-sm text-foreground"
            value={bitable.name}
            placeholder="多维表格名称"
            onChangeText={(text) => {
              setDirty(true)
              setSaveHint('')
              setSaveError('')
              setBitable((current) => (current ? renameBitableDoc(current, text) : current))
            }}
          />
          <View className="mb-2 flex-row flex-wrap items-center gap-2">
            {bitable.tables.length > 1
              ? bitable.tables.map((table, index) => (
                  <Button
                    key={table.id}
                    variant="ghost"
                    size="auto"
                    onPress={() => {
                      setTableIndex(index)
                      setViewIndex(0)
                    }}
                  >
                    <Text
                      className={
                        index === tableIndex
                          ? 'rounded-md bg-primary px-2 py-1 text-xs text-primary-foreground'
                          : 'rounded-md border border-line-container px-2 py-1 text-xs text-muted-foreground'
                      }
                    >
                      {table.name}
                    </Text>
                  </Button>
                ))
              : null}
            <Button
              variant="ghost"
              size="auto"
              onPress={() => {
                setDirty(true)
                setSaveHint('')
                setSaveError('')
                const nextIndex = bitable.tables.length
                setBitable((current) =>
                  current ? addBitableTable(current, `表${nextIndex + 1}`) : current,
                )
                setTableIndex(nextIndex)
                setViewIndex(0)
              }}
            >
              <Text className="text-xs text-primary">＋ 新建数据表</Text>
            </Button>
          </View>
          {bitable && activeTable ? (
            <View className="mb-2 flex-row items-center gap-2">
              <Input
                plain
                className="flex-1 rounded-md border border-line-container px-1 py-0.5 text-xs text-foreground"
                value={activeTable.name}
                placeholder="数据表名称"
                onChangeText={(text) => {
                  setDirty(true)
                  setSaveHint('')
                  setSaveError('')
                  setBitable((current) =>
                    current ? renameBitableTable(current, activeTable.id, text) : current,
                  )
                }}
              />
              {bitable.tables.length > 1 ? (
                <Button
                  variant="ghost"
                  size="auto"
                  onPress={() => {
                    setDirty(true)
                    setSaveHint('')
                    setSaveError('')
                    setBitable((current) =>
                      current ? removeBitableTable(current, activeTable.id) : current,
                    )
                    setTableIndex(0)
                    setViewIndex(0)
                  }}
                >
                  <Text className="text-xs text-destructive">删除数据表</Text>
                </Button>
              ) : null}
            </View>
          ) : null}
          {activeTable ? (
            <View className="mb-2 flex-row flex-wrap items-center gap-2">
              {activeTable.views.map((view, index) => (
                <Button
                  key={view.id}
                  variant="ghost"
                  size="auto"
                  onPress={() => setViewIndex(index)}
                >
                  <Text
                    className={
                      index === viewIndex
                        ? 'rounded-md bg-secondary px-2 py-1 text-xs text-foreground'
                        : 'rounded-md border border-line-container px-2 py-1 text-xs text-muted-foreground'
                    }
                  >
                    {view.name}
                  </Text>
                </Button>
              ))}
              <Button
                variant="ghost"
                size="auto"
                onPress={() => {
                  if (!activeTable) return
                  setDirty(true)
                  setSaveHint('')
                  setSaveError('')
                  const nextIndex = activeTable.views.length
                  setBitable((current) =>
                    current ? addBitableView(current, activeTable.id, 'grid') : current,
                  )
                  setViewIndex(nextIndex)
                }}
              >
                <Text className="text-xs text-primary">＋ 新建视图</Text>
              </Button>
            </View>
          ) : null}
          {activeTable && activeView ? (
            <View className="mb-2 flex-row items-center gap-2">
              <Input
                plain
                className="flex-1 rounded-md border border-line-container px-1 py-0.5 text-xs text-foreground"
                value={activeView.name}
                placeholder="视图名称"
                onChangeText={(text) => {
                  setDirty(true)
                  setSaveHint('')
                  setSaveError('')
                  setBitable((current) =>
                    current
                      ? updateBitableView(current, activeTable.id, activeView.id, { name: text })
                      : current,
                  )
                }}
              />
              <Button
                variant="ghost"
                size="auto"
                onPress={() => {
                  setDirty(true)
                  setSaveHint('')
                  setSaveError('')
                  const nextIndex = activeTable.views.length
                  setBitable((current) =>
                    current
                      ? duplicateBitableView(current, activeTable.id, activeView.id)
                      : current,
                  )
                  setViewIndex(nextIndex)
                }}
              >
                <Text className="text-xs text-primary">复制视图</Text>
              </Button>
              {activeTable.views.length > 1 ? (
                <Button
                  variant="ghost"
                  size="auto"
                  onPress={() => {
                    setDirty(true)
                    setSaveHint('')
                    setSaveError('')
                    setBitable((current) =>
                      current ? removeBitableView(current, activeTable.id, activeView.id) : current,
                    )
                    setViewIndex(0)
                  }}
                >
                  <Text className="text-xs text-destructive">删除视图</Text>
                </Button>
              ) : null}
            </View>
          ) : null}
          {activeTable ? (
            <View className="mb-2">
              <SearchInput
                colorScheme={resolvedTheme}
                value={bitableQuery}
                onChangeText={setBitableQuery}
                placeholder="搜索记录"
                accessibilityLabel="搜索记录"
              />
            </View>
          ) : null}
          {bitableViewType === 'kanban' ? (
            <ScrollView horizontal className="mb-3">
              {kanbanGroups.map((group) => (
                <View
                  key={group.key}
                  className="mr-2 w-36 rounded border border-line-container p-2"
                >
                  <Text className="mb-1 text-xs font-semibold text-foreground">
                    {(group.key || '未分组') + '（' + group.records.length + '）'}
                  </Text>
                  {group.records.slice(0, 10).map((record) => (
                    <Text
                      key={record.id}
                      className="mb-1 text-xs text-muted-foreground"
                      numberOfLines={2}
                    >
                      {formatBitableCell(record.cells[activeTable?.fields[0]?.id ?? ''])}
                    </Text>
                  ))}
                </View>
              ))}
            </ScrollView>
          ) : null}
          {bitableViewType === 'calendar' && calendarResult ? (
            <View className="mb-3 gap-1 rounded border border-line-container p-2">
              <Text className="text-xs font-semibold text-foreground">日历视图</Text>
              {calendarResult.items.length === 0 ? (
                <EmptyState
                  dense
                  title="暂无带日期的记录"
                  aiPrompt="我在办公文件的多维表格日历视图看到暂无带日期的记录，请告诉我怎样给记录补充日期。"
                  colorScheme={resolvedTheme}
                />
              ) : (
                calendarResult.items.slice(0, 30).map((item) => (
                  <Text key={item.recordId + item.date} className="text-xs text-muted-foreground">
                    {item.date + ' · ' + item.title}
                  </Text>
                ))
              )}
            </View>
          ) : null}
          {bitableViewType === 'gantt' && ganttResult ? (
            <View className="mb-3 gap-1 rounded border border-line-container p-2">
              <Text className="text-xs font-semibold text-foreground">甘特视图</Text>
              {ganttResult.items.length === 0 ? (
                <EmptyState
                  dense
                  title="暂无带开始/结束日期的记录"
                  aiPrompt="我在办公文件的多维表格甘特视图看到暂无带开始或结束日期的记录，请告诉我怎样补齐起止日期。"
                  colorScheme={resolvedTheme}
                />
              ) : (
                ganttResult.items.slice(0, 30).map((item) => (
                  <Text key={item.recordId} className="text-xs text-muted-foreground">
                    {item.title + '：' + item.start + ' → ' + item.end}
                  </Text>
                ))
              )}
            </View>
          ) : null}
          {bitableViewType === 'dashboard' && dashboardWidgets.length > 0 ? (
            <View className="mb-3 gap-1 rounded border border-line-container p-2">
              <Text className="text-xs font-semibold text-foreground">仪表盘视图</Text>
              {dashboardWidgets.map((item) => (
                <Text key={item.widget.id} className="text-xs text-muted-foreground">
                  {(item.widget.title || item.widget.chart) +
                    '：' +
                    item.value +
                    (item.slices.length > 0
                      ? '（' +
                        item.slices.map((slice) => slice.key + ' ' + slice.value).join('，') +
                        '）'
                      : '')}
                </Text>
              ))}
            </View>
          ) : null}
          <ScrollView horizontal>
            <View>
              {activeTable ? (
                <>
                  <View className="flex-row border-b border-line-container pb-1">
                    <Text className="w-8 text-xs text-muted-foreground">选</Text>
                    {activeTable.fields.map((field) => (
                      <View key={field.id} className="w-28 flex-row items-center">
                        {isBitableSystemField(field) || isBitableComputedField(field) ? (
                          <Text className="text-xs font-semibold text-foreground" numberOfLines={1}>
                            {field.name}
                          </Text>
                        ) : (
                          <>
                            <Input
                              plain
                              className="flex-1 rounded-md border border-line-container px-1 text-xs font-semibold text-foreground"
                              value={field.name}
                              onChangeText={(text) => {
                                setDirty(true)
                                setSaveHint('')
                                setSaveError('')
                                setBitable((current) =>
                                  current
                                    ? updateBitableField(current, activeTable.id, field.id, {
                                        name: text,
                                      })
                                    : current,
                                )
                              }}
                            />
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() => {
                                setBitableOptionDrafts(null)
                                setBitableFieldConfigId((current) =>
                                  current === field.id ? null : field.id,
                                )
                              }}
                            >
                              <Text className="px-1 text-xs text-primary">设置</Text>
                            </Button>
                            <Button
                              variant="ghost"
                              size="auto"
                              onPress={() => {
                                setDirty(true)
                                setSaveHint('')
                                setSaveError('')
                                setBitable((current) =>
                                  current
                                    ? removeBitableField(current, activeTable.id, field.id)
                                    : current,
                                )
                              }}
                            >
                              <X
                                size={ICON_SIZES.md}
                                color={tk.danger.DEFAULT}
                                style={{ marginLeft: rnSpacing.xs }}
                              />
                            </Button>
                          </>
                        )}
                      </View>
                    ))}
                  </View>
                  {visibleBitableRecords.map((record) => (
                    <View key={record.id} className="flex-row border-b border-line-container py-1">
                      <Button
                        variant="ghost"
                        size="auto"
                        onPress={() =>
                          setSelectedRecordIds((current) =>
                            current.includes(record.id)
                              ? current.filter((id) => id !== record.id)
                              : [...current, record.id],
                          )
                        }
                      >
                        <View className="w-8 items-center">
                          {selectedRecordIds.includes(record.id) ? (
                            <Check size={ICON_SIZES.md} color={tk.text.primary} />
                          ) : (
                            <Square size={ICON_SIZES.md} color={tk.text.tertiary} />
                          )}
                        </View>
                      </Button>
                      {activeTable.fields.map((field) => {
                        const value = record.cells[field.id]
                        if (isBitableComputedField(field) || isBitableSystemField(field)) {
                          return (
                            <Text
                              key={field.id}
                              className="w-28 text-xs text-muted-foreground"
                              numberOfLines={1}
                            >
                              {formatBitableCell(value)}
                            </Text>
                          )
                        }
                        if (field.type === 'checkbox') {
                          return (
                            <Button
                              key={field.id}
                              variant="ghost"
                              size="auto"
                              onPress={() => {
                                setDirty(true)
                                setSaveHint('')
                                setSaveError('')
                                setBitable((current) =>
                                  current
                                    ? updateBitableCell(
                                        current,
                                        activeTable.id,
                                        record.id,
                                        field.id,
                                        !(value === true),
                                      )
                                    : current,
                                )
                              }}
                            >
                              <View className="w-28 items-center">
                                {value === true ? (
                                  <Check size={ICON_SIZES.md} color={tk.text.primary} />
                                ) : (
                                  <Square size={ICON_SIZES.md} color={tk.text.tertiary} />
                                )}
                              </View>
                            </Button>
                          )
                        }
                        if (field.type === 'single_select') {
                          return (
                            <Button
                              key={field.id}
                              variant="ghost"
                              size="auto"
                              onPress={() =>
                                setMultiPicker({ recordId: record.id, fieldId: field.id })
                              }
                            >
                              <Text className="w-28 text-xs text-foreground" numberOfLines={1}>
                                {typeof value === 'string' && value ? value : '（点选）'}
                              </Text>
                            </Button>
                          )
                        }
                        if (field.type === 'multi_select') {
                          return (
                            <Button
                              key={field.id}
                              variant="ghost"
                              size="auto"
                              onPress={() =>
                                setMultiPicker({ recordId: record.id, fieldId: field.id })
                              }
                            >
                              <Text className="w-28 text-xs text-foreground" numberOfLines={1}>
                                {formatBitableCell(value) || '（点选）'}
                              </Text>
                            </Button>
                          )
                        }
                        if (Array.isArray(value)) {
                          return (
                            <Text
                              key={field.id}
                              className="w-28 text-xs text-foreground"
                              numberOfLines={1}
                            >
                              {formatBitableCell(value)}
                            </Text>
                          )
                        }
                        return (
                          <Input
                            plain
                            key={field.id}
                            className="w-28 rounded-md border border-line-container px-1 text-xs text-foreground"
                            value={
                              typeof value === 'string'
                                ? value
                                : value === null || value === undefined
                                  ? ''
                                  : String(value)
                            }
                            onChangeText={(text) => {
                              setDirty(true)
                              setSaveHint('')
                              setSaveError('')
                              setBitable((current) =>
                                current
                                  ? updateBitableCell(
                                      current,
                                      activeTable.id,
                                      record.id,
                                      field.id,
                                      text,
                                    )
                                  : current,
                              )
                            }}
                          />
                        )
                      })}
                      <Button
                        variant="ghost"
                        size="auto"
                        onPress={() => {
                          setDirty(true)
                          setSaveHint('')
                          setSaveError('')
                          setBitable((current) =>
                            current
                              ? duplicateBitableRecords(current, activeTable.id, [record.id])
                              : current,
                          )
                        }}
                      >
                        <Text className="w-8 text-xs text-primary">复</Text>
                      </Button>
                      <Button
                        variant="ghost"
                        size="auto"
                        onPress={() => {
                          setDirty(true)
                          setSaveHint('')
                          setSaveError('')
                          setBitable((current) =>
                            current
                              ? removeBitableRecord(current, activeTable.id, record.id)
                              : current,
                          )
                        }}
                      >
                        <Text className="w-10 text-xs text-destructive">删</Text>
                      </Button>
                    </View>
                  ))}
                </>
              ) : (
                <Text className="text-sm text-muted-foreground">空表格</Text>
              )}
            </View>
          </ScrollView>
          {activeTable &&
          multiPicker &&
          multiPickerField &&
          multiPickerField.type === 'multi_select' ? (
            <View className="mt-2 gap-1 rounded border border-line-container p-2">
              <Text className="text-xs font-medium text-muted-foreground">
                选择「{multiPickerField.name}」的选项
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {(multiPickerField.options ?? []).map((option) => {
                  const selected = multiPickerValues.includes(option)
                  return (
                    <Button
                      key={option}
                      variant="ghost"
                      size="auto"
                      onPress={() => {
                        const next = selected
                          ? multiPickerValues.filter((item) => item !== option)
                          : [...multiPickerValues, option]
                        setDirty(true)
                        setSaveHint('')
                        setSaveError('')
                        setBitable((current) =>
                          current
                            ? updateBitableCell(
                                current,
                                activeTable.id,
                                multiPicker.recordId,
                                multiPicker.fieldId,
                                next,
                              )
                            : current,
                        )
                      }}
                    >
                      <View
                        className={
                          selected
                            ? 'flex-row items-center gap-1 rounded-md bg-primary px-2 py-1'
                            : 'flex-row items-center gap-1 rounded-md border border-line-container px-2 py-1'
                        }
                      >
                        {selected ? (
                          <Check size={ICON_SIZES.md} color={tk.surface.onBrand} />
                        ) : (
                          <Square size={ICON_SIZES.md} color={tk.text.secondary} />
                        )}
                        <Text
                          className={
                            selected
                              ? 'text-xs text-primary-foreground'
                              : 'text-xs text-muted-foreground'
                          }
                        >
                          {option}
                        </Text>
                      </View>
                    </Button>
                  )
                })}
              </View>
              <Button variant="ghost" size="auto" onPress={() => setMultiPicker(null)}>
                <Text className="text-xs text-primary">关闭选择</Text>
              </Button>
            </View>
          ) : null}
          {activeTable &&
          multiPicker &&
          multiPickerField &&
          multiPickerField.type === 'single_select' ? (
            <View className="mt-2 gap-1 rounded border border-line-container p-2">
              <Text className="text-xs font-medium text-muted-foreground">
                选择「{multiPickerField.name}」
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {(multiPickerField.options ?? []).map((option) => {
                  const selected = multiPickerValues.includes(option)
                  return (
                    <Button
                      key={option}
                      variant="ghost"
                      size="auto"
                      onPress={() => {
                        setDirty(true)
                        setSaveHint('')
                        setSaveError('')
                        setBitable((current) =>
                          current
                            ? updateBitableCell(
                                current,
                                activeTable.id,
                                multiPicker.recordId,
                                multiPicker.fieldId,
                                option,
                              )
                            : current,
                        )
                        setMultiPicker(null)
                      }}
                    >
                      <Text
                        className={
                          selected
                            ? 'rounded-md bg-primary px-2 py-1 text-xs text-primary-foreground'
                            : 'rounded-md border border-line-container px-2 py-1 text-xs text-muted-foreground'
                        }
                      >
                        {option}
                      </Text>
                    </Button>
                  )
                })}
              </View>
              <Button variant="ghost" size="auto" onPress={() => setMultiPicker(null)}>
                <Text className="text-xs text-primary">关闭选择</Text>
              </Button>
            </View>
          ) : null}
          {activeTable && bitableConfigField ? (
            <View className="mt-2 gap-2 rounded border border-line-container p-2">
              <Text className="text-xs font-medium text-muted-foreground">
                字段设置「{bitableConfigField.name}」
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {RN_BITABLE_FIELD_TYPE_OPTIONS.map((option) => {
                  const active = bitableConfigField.type === option.type
                  return (
                    <Button
                      key={option.type}
                      variant="ghost"
                      size="auto"
                      onPress={() => {
                        setDirty(true)
                        setSaveHint('')
                        setSaveError('')
                        setBitableOptionDrafts(null)
                        setBitable((current) =>
                          current
                            ? updateBitableField(current, activeTable.id, bitableConfigField.id, {
                                type: option.type,
                              })
                            : current,
                        )
                      }}
                    >
                      <Text
                        className={
                          active
                            ? 'rounded-md bg-primary px-2 py-1 text-xs text-primary-foreground'
                            : 'rounded-md border border-line-container px-2 py-1 text-xs text-muted-foreground'
                        }
                      >
                        {option.label}
                      </Text>
                    </Button>
                  )
                })}
              </View>
              {bitableConfigField.type === 'single_select' ||
              bitableConfigField.type === 'multi_select' ||
              bitableConfigField.type === 'person' ? (
                <View className="gap-1">
                  <Text className="text-xs text-muted-foreground">字段选项</Text>
                  {bitableConfigOptions.map((option, optionIndex) => (
                    <View
                      key={`bitable-option-${bitableConfigField.id}-${optionIndex}`}
                      className="flex-row items-center gap-1"
                    >
                      <Input
                        plain
                        className="flex-1 rounded-md border border-line-container px-1 text-xs text-foreground"
                        value={option}
                        onChangeText={(text) => {
                          setBitableOptionDrafts(
                            bitableConfigOptions.map((item, index) =>
                              index === optionIndex ? text : item,
                            ),
                          )
                        }}
                      />
                      <Button
                        variant="ghost"
                        size="auto"
                        onPress={() => {
                          setBitableOptionDrafts(
                            bitableConfigOptions.filter((_, index) => index !== optionIndex),
                          )
                        }}
                      >
                        <Text className="text-xs text-destructive">删除选项</Text>
                      </Button>
                    </View>
                  ))}
                  <View className="flex-row gap-3">
                    <Button
                      variant="ghost"
                      size="auto"
                      onPress={() => {
                        setBitableOptionDrafts([
                          ...bitableConfigOptions,
                          `选项${bitableConfigOptions.length + 1}`,
                        ])
                      }}
                    >
                      <Text className="text-xs text-primary">＋ 添加选项</Text>
                    </Button>
                    <Button
                      variant="ghost"
                      size="auto"
                      onPress={() => {
                        setDirty(true)
                        setSaveHint('')
                        setSaveError('')
                        setBitable((current) =>
                          current
                            ? updateBitableField(current, activeTable.id, bitableConfigField.id, {
                                options: bitableConfigOptions,
                              })
                            : current,
                        )
                        setBitableOptionDrafts(null)
                      }}
                    >
                      <Text className="text-xs text-primary">保存选项</Text>
                    </Button>
                  </View>
                </View>
              ) : null}
              <Button
                variant="ghost"
                size="auto"
                onPress={() => {
                  setBitableFieldConfigId(null)
                  setBitableOptionDrafts(null)
                }}
              >
                <Text className="text-xs text-primary">收起字段设置</Text>
              </Button>
            </View>
          ) : null}
          {activeTable ? (
            <View className="mt-3 flex-row gap-4">
              <Button
                variant="ghost"
                size="auto"
                onPress={() => {
                  setDirty(true)
                  setSaveHint('')
                  setSaveError('')
                  setBitable((current) =>
                    current ? addBitableRecord(current, activeTable.id) : current,
                  )
                }}
              >
                <Text className="text-sm text-primary">＋ 添加记录</Text>
              </Button>
              {selectedRecordIds.length > 0 ? (
                <Button
                  variant="ghost"
                  size="auto"
                  onPress={() => {
                    setDirty(true)
                    setSaveHint('')
                    setSaveError('')
                    setBitable((current) =>
                      current
                        ? removeBitableRecords(current, activeTable.id, selectedRecordIds)
                        : current,
                    )
                    setSelectedRecordIds([])
                  }}
                >
                  <Text className="text-sm text-destructive">
                    删除所选（{selectedRecordIds.length}）
                  </Text>
                </Button>
              ) : null}
              <Button
                variant="ghost"
                size="auto"
                onPress={() => {
                  setDirty(true)
                  setSaveHint('')
                  setSaveError('')
                  setBitable((current) =>
                    current
                      ? addBitableField(
                          current,
                          activeTable.id,
                          `字段${activeTable.fields.length + 1}`,
                          'text',
                        )
                      : current,
                  )
                }}
              >
                <Text className="text-sm text-primary">＋ 添加字段</Text>
              </Button>
            </View>
          ) : null}
        </ScrollView>
      ) : (
        <View className="flex-1 items-center justify-center p-6">
          <Text className="text-sm text-muted-foreground">暂不支持预览该文件类型</Text>
        </View>
      )}
    </View>
  )
}
