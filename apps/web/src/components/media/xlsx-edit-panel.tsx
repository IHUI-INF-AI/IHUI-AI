// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  BarChart3,
  Bold,
  ChevronLeft,
  ChevronRight,
  Copy,
  Filter,
  Italic,
  Link2,
  MessageSquare,
  ListChecks,
  Merge as MergeIcon,
  Plus,
  Printer,
  Redo2,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Strikethrough,
  Table2,
  Trash2,
  Underline,
  Undo2,
  WrapText,
  X,
} from 'lucide-react'
import { ExternalLink, Eye, EyeOff } from '@/components/icons/lucide-safe'
import { useTranslations } from 'next-intl'
import type { OfficeCollabScope } from '@ihui/types'
import { TapTarget, Loading, Button, NativeSelect, Input } from '@ihui/ui-react'
import { Checkbox } from '@/components/form'
import { TYPE_STEPS } from '@ihui/design-tokens'
import { SearchInput } from '@ihui/ui-react/search-input'
import { toast } from '@/components/common'
import { Tooltip } from '@/components/feedback'
import { fetchApi } from '@/lib/api'
import { downloadBlob } from '@/lib/download'
import { useBeforeUnloadGuard } from '@/hooks/use-before-unload-guard'
import {
  classifyCellInput,
  evaluateXlsxDataValidation,
  patchXlsxCells,
  patchXlsxCellStyles,
  patchXlsxPrintSettings,
  readXlsxPrintSettings,
  patchXlsxMerges,
  patchXlsxSheetFeatures,
  patchXlsxSheetSizes,
  patchXlsxSheetStructure,
  recalculateXlsxFormulas,
  createXlsxPivotTable,
  type XlsxCellEdit,
  type XlsxCellInput,
  type XlsxCellStyleEdit,
  type XlsxBorderLineStyle,
  type XlsxBorderSide,
  type XlsxBorderSides,
  type XlsxConditionalKind,
  type XlsxConditionalRule,
  type XlsxDataValidationCheck,
  type XlsxDataValidationErrorStyle,
  type XlsxDataValidationOperator,
  type XlsxDataValidationRule,
  type XlsxDataValidationType,
  type XlsxMergeEdit,
  type XlsxPatchReason,
  type XlsxSheetFeatureEdit,
  type XlsxSheetPrintSetting,
  type XlsxSheetSizeEdit,
  type XlsxSparklineRule,
  type XlsxSparklineType,
  type XlsxSheetStructureEdit,
  type XlsxStylePatch,
} from '@/lib/xlsx-revision'
import {
  buildGridMergeMaps,
  buildSpreadsheetPrintInput,
  cellRefAt,
  computeAutoFitColumnWidths,
  computeAutoFitRowHeights,
  createBlankSpreadsheetSheet,
  deleteSpreadsheetColumn,
  deleteSpreadsheetRow,
  displayValueFromRaw,
  nextSheetId,
  editedSpreadsheetName,
  filterSpreadsheetRowIndexes,
  insertSpreadsheetColumn,
  insertSpreadsheetRow,
  parseCellRefAbs,
  patchSheetJsWorkbook,
  readSpreadsheetModel,
  serializeDelimitedRows,
  shiftFormulaByOffset,
  spreadsheetAutoFilterRange,
  spreadsheetExtOf,
  spreadsheetMimeOf,
  styleToCss,
  cellRotationCss,
  supportsSpreadsheetMerges,
  supportsSpreadsheetSheets,
  supportsSpreadsheetStyles,
  trimDelimitedRows,
  SPREADSHEET_MAX_EDIT_COLS,
  SPREADSHEET_MAX_EDIT_ROWS,
  type SpreadsheetCellStyle,
  type SpreadsheetEditExt,
  type SpreadsheetSheetModel,
} from '@/lib/spreadsheet-workbook'
import {
  parseXlsxChartAnchor,
  parseXlsxChartRange,
  patchXlsxCharts,
  readXlsxCharts,
  xlsxChartPreviewData,
  type XlsxChartDraft,
  type XlsxChartRemoval,
  type XlsxChartType,
} from '@/lib/xlsx-chart'
import { patchXlsxComments, readXlsxComments, type XlsxCellComment } from '@/lib/xlsx-comments'
import {
  buildXlsxPivotRows,
  computeXlsxPivot,
  xlsxPivotFields,
  type XlsxPivotAggregation,
  type XlsxPivotConfig,
} from '@/lib/xlsx-pivot'
import { recalculateSpreadsheetWorkbook } from '@/lib/spreadsheet-formula'
import { computeAutoSumFormula } from '@/lib/spreadsheet-autosum'
import { cn } from '@/lib/utils'
import { computeXlsxGridWindow } from './xlsx-grid-window'

const GRID_HEADER_HEIGHT = 28
const GRID_ROW_HEADER_WIDTH = 40
const GRID_DEFAULT_ROW_HEIGHT = 32
const GRID_DEFAULT_COL_WIDTH = 96
import { xlsxColumnRef } from './office-preview-helpers'
import { useOfficeCollab, type OfficeCollabRemoteCell } from '@/hooks/use-office-collab'
import { OfficeCollabPresence } from './office-collab-presence'
import { SpreadsheetPrintDialog } from './spreadsheet-print-dialog'
import { SheetAiInsightsPanel, type SheetInsightsPayload } from './sheet-ai-insights-panel'
import { XlsxChartPreview } from './xlsx-chart-view'

const XLSX_COLLAB_MAX_CELL_DIFFS = 200

/** 工作表除单元格内容外的全部元数据(名称/样式/合并/行列尺寸/冻结/筛选/校验等)指纹。 */
function sheetStructureFingerprint(sheet: SpreadsheetSheetModel): string {
  const { rows: _rows, raws: _raws, ...rest } = sheet
  return JSON.stringify(rest)
}

interface XlsxCollabCellDiff {
  sheetName: string
  ref: string
  raw: string
}

/** 比较前后工作簿:结构/样式有变返回 null,仅单元格变化返回逐格差异(超上限也用状态同步兜底)。 */
function collectXlsxCellDiffs(
  previousSheets: readonly SpreadsheetSheetModel[],
  nextSheets: readonly SpreadsheetSheetModel[],
): XlsxCollabCellDiff[] | null {
  if (previousSheets.length !== nextSheets.length) return null
  for (let i = 0; i < previousSheets.length; i += 1) {
    if (
      sheetStructureFingerprint(previousSheets[i]!) !== sheetStructureFingerprint(nextSheets[i]!)
    ) {
      return null
    }
  }
  const previousById = new Map(previousSheets.map((sheet) => [sheet.id, sheet]))
  const diffs: XlsxCollabCellDiff[] = []
  for (const sheet of nextSheets) {
    const previous = previousById.get(sheet.id)
    if (!previous) return null
    const rowCount = Math.max(previous.raws.length, sheet.raws.length)
    for (let r = 0; r < rowCount; r += 1) {
      const prevRow = previous.raws[r] ?? []
      const nextRow = sheet.raws[r] ?? []
      const colCount = Math.max(prevRow.length, nextRow.length)
      for (let c = 0; c < colCount; c += 1) {
        const before = prevRow[c] ?? ''
        const after = nextRow[c] ?? ''
        if (before !== after) {
          diffs.push({ sheetName: sheet.name, ref: cellRefAt(sheet, r, c), raw: after })
          if (diffs.length > XLSX_COLLAB_MAX_CELL_DIFFS) return diffs
        }
      }
    }
  }
  return diffs
}

interface XlsxEditPanelProps {
  readonly file: Blob
  readonly name: string
  readonly onClose: () => void
  /** 保存成功后把编辑稿交给查看器刷新预览。 */
  readonly onSaved?: (blob: Blob, name: string) => void
  /** 工作区文件 ID:传入后启用多人单元格实时协同(仅登录且工作区文件可用)。 */
  readonly collabFileId?: string
  /**
   * 把「是否有未保存修改 / 保存」两个能力交给查看器:查看器顶栏点打印前若编辑面板有未保存的改稿,
   * 会先走一次自动保存再打印,不打印旧内容也不丢未保存的修改。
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

interface OriginSheetSnapshot {
  readonly name: string
  readonly startRow: number
  readonly startCol: number
  readonly raws: readonly (readonly string[])[]
  readonly styles: Readonly<Record<string, SpreadsheetCellStyle>>
  readonly merges: readonly string[]
  readonly colWidths: Readonly<Record<number, number>>
  readonly rowHeights: Readonly<Record<number, number>>
  readonly frozenRows?: number
  readonly frozenCols?: number
  readonly autoFilter?: string
  readonly hiddenRows?: readonly number[]
  readonly hiddenCols?: readonly number[]
  readonly protected?: boolean
  readonly tabColor?: string
  readonly hidden?: boolean
  readonly conditionalFormats?: readonly XlsxConditionalRule[]
  readonly dataValidations?: readonly XlsxDataValidationRule[]
  readonly sparklines?: readonly XlsxSparklineRule[]
  readonly hyperlinks?: Readonly<Record<string, string>>
}

interface WorkbookState {
  readonly sheets: readonly SpreadsheetSheetModel[]
  readonly activeId: string
}

interface HistoryState {
  readonly past: readonly WorkbookState[]
  readonly future: readonly WorkbookState[]
}

interface CellPoint {
  readonly row: number
  readonly col: number
}

interface CellSelection {
  readonly anchor: CellPoint
  readonly focus: CellPoint
}

interface SelectionRect {
  readonly r1: number
  readonly r2: number
  readonly c1: number
  readonly c2: number
}

type UiChartDraft = XlsxChartDraft & { readonly sheetId: string }

function chartDraftChanged(baseline: UiChartDraft, next: XlsxChartDraft): boolean {
  return (
    baseline.sheetName !== next.sheetName ||
    baseline.type !== next.type ||
    baseline.title !== next.title ||
    baseline.range !== next.range ||
    baseline.anchor.col !== next.anchor.col ||
    baseline.anchor.row !== next.anchor.row ||
    baseline.widthCols !== next.widthCols ||
    baseline.heightRows !== next.heightRows
  )
}

const EMPTY_HISTORY: HistoryState = { past: [], future: [] }
const EMPTY_STATE: WorkbookState = { sheets: [], activeId: '' }

const FONT_FAMILIES = [
  { value: '', label: 'fontOption' },
  { value: '\u5b8b\u4f53', label: 'fontSimSun' },
  { value: '\u9ed1\u4f53', label: 'fontSimHei' },
  { value: '\u5fae\u8f6f\u96c5\u9ed1', label: 'fontYaHei' },
  { value: '\u6977\u4f53', label: 'fontKaiTi' },
  { value: '\u4eff\u5b8b', label: 'fontFangSong' },
  { value: '\u7b49\u7ebf', label: 'fontDengXian' },
  { value: 'Arial', label: 'fontArial' },
  { value: 'Times New Roman', label: 'fontTimes' },
]
const FONT_SIZES = [9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 36]
const NUM_FMT_OPTIONS = [
  { value: '', label: 'numGeneral' },
  { value: '0.00', label: 'numDecimal' },
  { value: '#,##0.00', label: 'numThousands' },
  { value: '\u00a5#,##0.00', label: 'numCurrency' },
  { value: '0.00%', label: 'numPercent' },
  { value: 'yyyy-mm-dd', label: 'numDate' },
  { value: '@', label: 'numText' },
]
const BORDER_PRESETS = [
  { value: 'all', label: 'borderAll' },
  { value: 'outer', label: 'borderOuter' },
  { value: 'thickOuter', label: 'borderThickOuter' },
  { value: 'bottom', label: 'borderBottom' },
  { value: 'top', label: 'borderTop' },
  { value: 'left', label: 'borderLeft' },
  { value: 'right', label: 'borderRight' },
  { value: 'none', label: 'borderNone' },
] as const
type BorderPreset = (typeof BORDER_PRESETS)[number]['value']
const FREEZE_PRESETS = [
  { value: '0:0', label: 'freezeNone' },
  { value: '1:0', label: 'freezeFirstRow' },
  { value: '0:1', label: 'freezeFirstCol' },
  { value: '1:1', label: 'freezeBoth' },
] as const

const TAB_COLOR_OPTIONS = [
  { value: '', label: 'tabColorNone' },
  { value: '#EF4444', label: 'tabColorRed' },
  { value: '#F59E0B', label: 'tabColorAmber' },
  { value: '#22C55E', label: 'tabColorGreen' },
  { value: '#3B82F6', label: 'tabColorBlue' },
  { value: '#8B5CF6', label: 'tabColorViolet' },
] as const

const STYLE_FIELDS: ReadonlyArray<keyof SpreadsheetCellStyle> = [
  'bold',
  'italic',
  'underline',
  'strike',
  'fontSize',
  'fontFamily',
  'color',
  'fill',
  'align',
  'vertical',
  'wrap',
  'indent',
  'rotation',
  'numFmt',
  'borders',
]
const CLEAR_FORMAT_PATCH: XlsxStylePatch = {
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  fontSize: TYPE_STEPS.caption.size,
  fontFamily: null,
  color: null,
  fill: null,
  align: null,
  vertical: null,
  wrap: false,
  indent: null,
  rotation: null,
  numFmt: null,
  borders: null,
}

function sameStyleValue(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    return JSON.stringify(a) === JSON.stringify(b)
  }
  return false
}

function borderSide(style: XlsxBorderLineStyle, color: string): XlsxBorderSide {
  return { style, color }
}

function reasonText(reason: XlsxPatchReason | undefined, t: (key: string) => string): string {
  switch (reason) {
    case 'not-xlsx':
      return t('reasonNotXlsx')
    case 'no-workbook':
    case 'no-sheet':
    case 'invalid-sheet':
      return t('reasonStructure')
    case 'invalid-cell':
      return t('reasonInvalidCell')
    case 'invalid-sheet-name':
      return t('reasonInvalidSheetName')
    case 'duplicate-sheet':
      return t('reasonDuplicateSheet')
    case 'last-sheet':
      return t('reasonLastSheet')
    default:
      return t('saveFailed')
  }
}

function cloneWorkbookState(state: WorkbookState): WorkbookState {
  return JSON.parse(JSON.stringify(state)) as WorkbookState
}

function activeSheetOf(state: WorkbookState): SpreadsheetSheetModel | undefined {
  return state.sheets.find((sheet) => sheet.id === state.activeId) ?? state.sheets[0]
}

function originRawAt(
  sheet: SpreadsheetSheetModel,
  origin: OriginSheetSnapshot | undefined,
  rowIndex: number,
  colIndex: number,
): string {
  if (!origin) return ''
  const absRow = sheet.startRow + rowIndex + 1
  const absCol = sheet.startCol + colIndex
  const relRow = absRow - (origin.startRow + 1)
  const relCol = absCol - origin.startCol
  return origin.raws[relRow]?.[relCol] ?? ''
}

function mergeStylePatch(
  base: SpreadsheetCellStyle | undefined,
  patch: XlsxStylePatch,
): SpreadsheetCellStyle {
  const next: Record<string, unknown> = { ...(base ?? {}) }
  for (const [key, value] of Object.entries(patch) as Array<[string, unknown]>) {
    if (value === undefined) continue
    if (value === null || value === false || value === '') {
      delete next[key]
    } else {
      next[key] = value
    }
  }
  return next as SpreadsheetCellStyle
}

function collectSheetStructure(
  state: WorkbookState,
  originMap: ReadonlyMap<string, OriginSheetSnapshot>,
): XlsxSheetStructureEdit {
  const currentIds = new Set(state.sheets.map((sheet) => sheet.id))
  const rename = state.sheets
    .filter((sheet) => sheet.originalName && sheet.originalName !== sheet.name)
    .map((sheet) => ({ from: sheet.originalName!, to: sheet.name }))
  const add = state.sheets.filter((sheet) => !sheet.originalName).map((sheet) => sheet.name)
  const remove: string[] = []
  for (const [id, origin] of originMap) {
    if (!currentIds.has(id)) remove.push(origin.name)
  }
  const renameMap = new Map(rename.map((item) => [item.from, item.to]))
  const expectedOrder: string[] = []
  for (const [id, origin] of originMap) {
    if (currentIds.has(id)) expectedOrder.push(renameMap.get(origin.name) ?? origin.name)
  }
  expectedOrder.push(...add)
  const actualOrder = state.sheets.map((sheet) => sheet.name)
  const orderChanged = expectedOrder.join('\u0000') !== actualOrder.join('\u0000')
  const hidden: Record<string, boolean> = {}
  for (const sheet of state.sheets) {
    const wasHidden = Boolean(originMap.get(sheet.id)?.hidden)
    if (Boolean(sheet.hidden) !== wasHidden) hidden[sheet.name] = Boolean(sheet.hidden)
  }
  return {
    rename,
    add,
    delete: remove,
    ...(orderChanged ? { order: actualOrder } : {}),
    ...(Object.keys(hidden).length > 0 ? { hidden } : {}),
  }
}

interface CellChange {
  readonly sheetId: string
  readonly sheetName: string
  readonly ref: string
  readonly input: XlsxCellInput
}

function collectCellChanges(
  state: WorkbookState,
  originMap: ReadonlyMap<string, OriginSheetSnapshot>,
): CellChange[] {
  const changes: CellChange[] = []
  for (const sheet of state.sheets) {
    const origin = originMap.get(sheet.id)
    for (let r = 0; r < sheet.raws.length; r += 1) {
      const rawRow = sheet.raws[r] ?? []
      for (let c = 0; c < rawRow.length; c += 1) {
        const raw = rawRow[c] ?? ''
        const original = originRawAt(sheet, origin, r, c)
        if (raw === original) continue
        if (!origin && raw === '') continue
        const absRow = sheet.startRow + r + 1
        const absCol = sheet.startCol + c
        const ref = `${xlsxColumnRef(absCol)}${absRow}`
        changes.push({
          sheetId: sheet.id,
          sheetName: sheet.name,
          ref,
          input: classifyCellInput(raw),
        })
      }
    }
  }
  return changes
}

function collectXlsxStyleEdits(
  state: WorkbookState,
  originMap: ReadonlyMap<string, OriginSheetSnapshot>,
): XlsxCellStyleEdit[] {
  const edits: XlsxCellStyleEdit[] = []
  for (const sheet of state.sheets) {
    const origin = originMap.get(sheet.id)
    const originStyles = origin?.styles ?? {}
    const refs = new Set<string>([...Object.keys(sheet.styles), ...Object.keys(originStyles)])
    for (const ref of refs) {
      const current = sheet.styles[ref]
      const original = originStyles[ref]
      const patch: Record<string, unknown> = {}
      for (const field of STYLE_FIELDS) {
        const a = current?.[field]
        const b = original?.[field]
        if (sameStyleValue(a, b)) continue
        if (a === undefined || a === '' || a === false) {
          patch[field] =
            field === 'bold' ||
            field === 'italic' ||
            field === 'underline' ||
            field === 'strike' ||
            field === 'wrap'
              ? false
              : null
        } else {
          patch[field] = a
        }
      }
      if (Object.keys(patch).length > 0) {
        edits.push({ sheet: sheet.name, ref, patch: patch as XlsxStylePatch })
      }
    }
  }
  return edits
}

function mergeKey(merges: readonly string[]): string {
  return [...merges].sort().join('|')
}

function collectMergeEdits(
  state: WorkbookState,
  originMap: ReadonlyMap<string, OriginSheetSnapshot>,
): XlsxMergeEdit[] {
  const edits: XlsxMergeEdit[] = []
  for (const sheet of state.sheets) {
    const origin = originMap.get(sheet.id)
    if (mergeKey(sheet.merges) === mergeKey(origin?.merges ?? [])) continue
    edits.push({ sheet: sheet.name, merges: [...sheet.merges] })
  }
  return edits
}

function collectSizeEdits(
  state: WorkbookState,
  originMap: ReadonlyMap<string, OriginSheetSnapshot>,
): XlsxSheetSizeEdit[] {
  const edits: XlsxSheetSizeEdit[] = []
  for (const sheet of state.sheets) {
    const origin = originMap.get(sheet.id)
    const originCols = origin?.colWidths ?? {}
    const originRows = origin?.rowHeights ?? {}
    const colKeys = new Set([...Object.keys(sheet.colWidths), ...Object.keys(originCols)])
    const rowKeys = new Set([...Object.keys(sheet.rowHeights), ...Object.keys(originRows)])
    const colChanged = [...colKeys].some(
      (key) => (sheet.colWidths[Number(key)] ?? 96) !== (originCols[Number(key)] ?? 96),
    )
    const rowChanged = [...rowKeys].some(
      (key) => (sheet.rowHeights[Number(key)] ?? 32) !== (originRows[Number(key)] ?? 32),
    )
    const originFrozenRows = origin?.frozenRows ?? 0
    const originFrozenCols = origin?.frozenCols ?? 0
    const frozenRows = sheet.frozenRows ?? 0
    const frozenCols = sheet.frozenCols ?? 0
    const frozenChanged = frozenRows !== originFrozenRows || frozenCols !== originFrozenCols
    const originAutoFilter = origin?.autoFilter ?? ''
    const autoFilter = sheet.autoFilter ?? ''
    const autoFilterChanged = autoFilter !== originAutoFilter
    if (!colChanged && !rowChanged && !frozenChanged && !autoFilterChanged) continue
    edits.push({
      sheet: sheet.name,
      colWidths: { ...sheet.colWidths },
      rowHeights: { ...sheet.rowHeights },
      ...(frozenChanged ? { frozenRows, frozenCols } : {}),
      ...(autoFilterChanged ? { autoFilter: autoFilter || null } : {}),
    })
  }
  return edits
}

function countSizeChanges(
  state: WorkbookState,
  originMap: ReadonlyMap<string, OriginSheetSnapshot>,
): number {
  let count = 0
  for (const sheet of state.sheets) {
    const origin = originMap.get(sheet.id)
    const originCols = origin?.colWidths ?? {}
    const originRows = origin?.rowHeights ?? {}
    const colKeys = new Set([...Object.keys(sheet.colWidths), ...Object.keys(originCols)])
    const rowKeys = new Set([...Object.keys(sheet.rowHeights), ...Object.keys(originRows)])
    for (const key of colKeys) {
      if ((sheet.colWidths[Number(key)] ?? 96) !== (originCols[Number(key)] ?? 96)) count += 1
    }
    for (const key of rowKeys) {
      if ((sheet.rowHeights[Number(key)] ?? 32) !== (originRows[Number(key)] ?? 32)) count += 1
    }
    if (
      (sheet.frozenRows ?? 0) !== (origin?.frozenRows ?? 0) ||
      (sheet.frozenCols ?? 0) !== (origin?.frozenCols ?? 0)
    ) {
      count += 1
    }
    if ((sheet.autoFilter ?? '') !== (origin?.autoFilter ?? '')) count += 1
  }
  return count
}

function numberListKey(list: readonly number[] | undefined): string {
  return [...(list ?? [])].sort((a, b) => a - b).join(',')
}

function sameJson(a: unknown, b: unknown): boolean {
  return JSON.stringify(a ?? []) === JSON.stringify(b ?? [])
}

function normalizeHyperlinkTarget(raw: string): string | null {
  const value = raw.trim()
  if (!value) return ''
  if (value.startsWith('#')) return value.length > 1 ? value : null
  if (/^https?:\/\//i.test(value) || /^mailto:/i.test(value)) return value
  if (/^www\./i.test(value) || /^[^\s/:]+\.[a-z]{2,}(?:[/?#].*)?$/i.test(value)) {
    return `https://${value}`
  }
  return null
}

function canOpenHyperlink(target: string): boolean {
  return /^(https?:\/\/|mailto:)/i.test(target)
}

function withSheetHyperlink(
  sheet: SpreadsheetSheetModel,
  ref: string,
  target: string,
): SpreadsheetSheetModel {
  const next: Record<string, string> = { ...(sheet.hyperlinks ?? {}) }
  if (target) next[ref] = target
  else delete next[ref]
  if (Object.keys(next).length === 0) {
    const rest = { ...sheet }
    delete rest.hyperlinks
    return rest
  }
  return { ...sheet, hyperlinks: next }
}

function collectFeatureEdits(
  state: WorkbookState,
  originMap: ReadonlyMap<string, OriginSheetSnapshot>,
): XlsxSheetFeatureEdit[] {
  const edits: XlsxSheetFeatureEdit[] = []
  for (const sheet of state.sheets) {
    const origin = originMap.get(sheet.id)
    const hiddenRowsChanged = numberListKey(sheet.hiddenRows) !== numberListKey(origin?.hiddenRows)
    const hiddenColsChanged = numberListKey(sheet.hiddenCols) !== numberListKey(origin?.hiddenCols)
    const protectedChanged = Boolean(sheet.protected) !== Boolean(origin?.protected)
    const tabColorChanged = (sheet.tabColor ?? '') !== (origin?.tabColor ?? '')
    const conditionalChanged = !sameJson(sheet.conditionalFormats, origin?.conditionalFormats)
    const validationChanged = !sameJson(sheet.dataValidations, origin?.dataValidations)
    const sparklinesChanged = !sameJson(sheet.sparklines, origin?.sparklines)
    const hyperlinksChanged = !sameJson(sheet.hyperlinks, origin?.hyperlinks)
    if (
      !hiddenRowsChanged &&
      !hiddenColsChanged &&
      !protectedChanged &&
      !tabColorChanged &&
      !conditionalChanged &&
      !validationChanged &&
      !sparklinesChanged &&
      !hyperlinksChanged
    ) {
      continue
    }
    edits.push({
      sheet: sheet.name,
      ...(hiddenRowsChanged ? { hiddenRows: [...(sheet.hiddenRows ?? [])] } : {}),
      ...(hiddenColsChanged ? { hiddenCols: [...(sheet.hiddenCols ?? [])] } : {}),
      ...(protectedChanged ? { protected: Boolean(sheet.protected) } : {}),
      ...(tabColorChanged ? { tabColor: sheet.tabColor ?? null } : {}),
      ...(conditionalChanged ? { conditionalFormats: [...(sheet.conditionalFormats ?? [])] } : {}),
      ...(validationChanged ? { dataValidations: [...(sheet.dataValidations ?? [])] } : {}),
      ...(sparklinesChanged ? { sparklines: [...(sheet.sparklines ?? [])] } : {}),
      ...(hyperlinksChanged ? { hyperlinks: { ...(sheet.hyperlinks ?? {}) } } : {}),
    })
  }
  return edits
}

function countFeatureChanges(
  state: WorkbookState,
  originMap: ReadonlyMap<string, OriginSheetSnapshot>,
): number {
  let count = 0
  for (const sheet of state.sheets) {
    const origin = originMap.get(sheet.id)
    if (numberListKey(sheet.hiddenRows) !== numberListKey(origin?.hiddenRows)) count += 1
    if (numberListKey(sheet.hiddenCols) !== numberListKey(origin?.hiddenCols)) count += 1
    if (Boolean(sheet.protected) !== Boolean(origin?.protected)) count += 1
    if ((sheet.tabColor ?? '') !== (origin?.tabColor ?? '')) count += 1
    if (!sameJson(sheet.conditionalFormats, origin?.conditionalFormats)) count += 1
    if (!sameJson(sheet.dataValidations, origin?.dataValidations)) count += 1
    if (!sameJson(sheet.sparklines, origin?.sparklines)) count += 1
    if (!sameJson(sheet.hyperlinks, origin?.hyperlinks)) count += 1
  }
  return count
}

function rangeContainsAbsCell(range: string, absRow: number, absCol: number): boolean {
  const [start, end] = range.split(':')
  const a = start ? parseCellRefAbs(start) : null
  const b = end ? parseCellRefAbs(end) : a
  if (!a || !b) return false
  return (
    absRow >= Math.min(a.row, b.row) &&
    absRow <= Math.max(a.row, b.row) &&
    absCol >= Math.min(a.col, b.col) &&
    absCol <= Math.max(a.col, b.col)
  )
}

/** 取出覆盖该单元格的列表验证选项；没有列表规则或无有效选项时返回 null。 */
function listValidationOptionsAt(
  sheet: { readonly dataValidations?: readonly XlsxDataValidationRule[] },
  ref: string,
): string[] | null {
  const anchor = parseCellRefAbs(ref)
  if (!anchor) return null
  const rule = (sheet.dataValidations ?? []).find(
    (item) =>
      item.type === 'list' && rangeContainsAbsCell(item.range, anchor.row, anchor.col),
  )
  if (!rule) return null
  const options = rule.formula1
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item !== '')
  return options.length > 0 ? options : null
}

function validationCellValue(raw: string): number | string | boolean | null {
  const text = raw.trim()
  if (!text) return null
  if (text.startsWith('=')) return text
  const upper = text.toUpperCase()
  if (upper === 'TRUE') return true
  if (upper === 'FALSE') return false
  const numeric = Number(text)
  return Number.isFinite(numeric) ? numeric : text
}

function validationBlockedMessage(
  rule: XlsxDataValidationRule,
  check: XlsxDataValidationCheck,
  t: (key: string, values?: Record<string, number | string>) => string,
): string {
  // 规则自带提示文案优先；否则按原因码映射本地化兜底文案。
  if (rule.prompt) return rule.prompt
  switch (check.reason) {
    case 'list':
      return t('validationBlockedList', { options: (check.options ?? []).join('、') })
    case 'blank-required':
      return t('validationBlockedBlank')
    case 'not-number':
      return t('validationBlockedNumber')
    case 'not-whole':
      return t('validationBlockedWhole')
    case 'length':
      return t('validationBlockedLength')
    case 'not-date':
      return t('validationBlockedDate')
    case 'not-time':
      return t('validationBlockedTime')
    case 'custom':
      return t('validationBlockedCustom')
    case 'out-of-range':
      if (check.operator === 'between') {
        return t('validationBlockedBetween', { min: check.min ?? '', max: check.max ?? '' })
      }
      if (check.operator === 'notBetween') {
        return t('validationBlockedOutsideBetween', { min: check.min ?? '', max: check.max ?? '' })
      }
      return t('validationBlockedRange')
    default:
      return t('validationBlockedRange')
  }
}

function conditionalRuleMatches(rule: XlsxConditionalRule, raw: string, display: string): boolean {
  if (rule.kind === 'duplicate') return false
  const value = (rule.value ?? '').trim()
  if (rule.kind === 'contains') return display.includes(value)
  if (value === '') return false
  const num = Number(raw)
  const target = Number(value)
  if (rule.kind === 'between') {
    const target2 = Number((rule.value2 ?? '').trim())
    if (![num, target, target2].every(Number.isFinite)) return false
    const low = Math.min(target, target2)
    const high = Math.max(target, target2)
    return num >= low && num <= high
  }
  if (Number.isFinite(num) && Number.isFinite(target)) {
    if (rule.kind === 'greaterThan') return num > target
    if (rule.kind === 'lessThan') return num < target
    return num === target
  }
  if (rule.kind === 'equal') return display.trim() === value
  return false
}

function sparklineValuesOf(sheet: SpreadsheetSheetModel, range: string): number[] {
  const [start, end] = range.split(':')
  const a = start ? parseCellRefAbs(start) : null
  const b = end ? parseCellRefAbs(end) : a
  if (!a || !b) return []
  const values: number[] = []
  for (let absRow = Math.min(a.row, b.row); absRow <= Math.max(a.row, b.row); absRow += 1) {
    for (let absCol = Math.min(a.col, b.col); absCol <= Math.max(a.col, b.col); absCol += 1) {
      const raw = String(
        sheet.raws[absRow - sheet.startRow - 1]?.[absCol - sheet.startCol] ?? '',
      ).trim()
      if (!raw || raw.startsWith('=')) continue
      const value = Number(raw)
      if (Number.isFinite(value)) values.push(value)
    }
  }
  return values
}

function SparklineCell({
  rule,
  sheet,
}: {
  readonly rule: XlsxSparklineRule
  readonly sheet: SpreadsheetSheetModel
}): React.ReactElement | null {
  const values = sparklineValuesOf(sheet, rule.range)
  if (values.length === 0) return null
  const width = 88
  const height = 24
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const color = rule.color ?? '#2563EB'
  const type = rule.type ?? 'line'
  const points = values.map((value, index) => {
    const x = values.length === 1 ? width / 2 : (index / (values.length - 1)) * (width - 2) + 1
    const y = height - 2 - ((value - min) / span) * (height - 4)
    return { x, y }
  })
  const slot = (width - 2) / values.length
  const barWidth = Math.max(1, slot - 1)
  const maxAbs = Math.max(...values.map((value) => Math.abs(value)), 1)
  return (
    <svg
      data-testid="xlsx-edit-sparkline"
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      role="img"
      aria-label={rule.target}
      className="block"
    >
      {type === 'line' ? (
        <polyline
          fill="none"
          stroke={color}
          strokeWidth={1.5}
          points={points.map((point) => `${point.x},${point.y}`).join(' ')}
        />
      ) : type === 'column' ? (
        points.map((point, index) => (
          <rect
            key={index}
            x={1 + index * slot}
            y={point.y}
            width={barWidth}
            height={Math.max(1, height - 2 - point.y)}
            fill={color}
          />
        ))
      ) : (
        values.map((value, index) => {
          const base = height / 2
          const length = Math.max(1, (Math.abs(value) / maxAbs) * (height / 2 - 1))
          const y = value >= 0 ? base - length : base
          return (
            <rect
              key={index}
              x={1 + index * slot}
              y={y}
              width={barWidth}
              height={length}
              fill={color}
            />
          )
        })
      )}
    </svg>
  )
}

function countModifiedCells(
  state: WorkbookState,
  originMap: ReadonlyMap<string, OriginSheetSnapshot>,
): number {
  let count = 0
  for (const sheet of state.sheets) {
    const origin = originMap.get(sheet.id)
    for (let r = 0; r < sheet.raws.length; r += 1) {
      const rawRow = sheet.raws[r] ?? []
      for (let c = 0; c < rawRow.length; c += 1) {
        const raw = rawRow[c] ?? ''
        const original = originRawAt(sheet, origin, r, c)
        if (raw !== original && (origin || raw !== '')) count += 1
      }
    }
  }
  return count
}

function rectOfSelection(
  selection: CellSelection | null,
  sheet: SpreadsheetSheetModel | undefined,
): SelectionRect | null {
  if (!selection || !sheet) return null
  const rowCount = sheet.rows.length
  const colCount = sheet.rows[0]?.length ?? 0
  if (rowCount === 0 || colCount === 0) return null
  const r1 = Math.max(0, Math.min(selection.anchor.row, selection.focus.row))
  const r2 = Math.min(rowCount - 1, Math.max(selection.anchor.row, selection.focus.row))
  const c1 = Math.max(0, Math.min(selection.anchor.col, selection.focus.col))
  const c2 = Math.min(colCount - 1, Math.max(selection.anchor.col, selection.focus.col))
  if (r1 > r2 || c1 > c2) return null
  return { r1, r2, c1, c2 }
}

function mergeRangesOverlap(a: string, b: string): boolean {
  const [a1, a2] = a.split(':')
  const [b1, b2] = b.split(':')
  const as = a1 ? parseCellRefAbs(a1) : null
  const ae = a2 ? parseCellRefAbs(a2) : null
  const bs = b1 ? parseCellRefAbs(b1) : null
  const be = b2 ? parseCellRefAbs(b2) : null
  if (!as || !ae || !bs || !be) return false
  const aR1 = Math.min(as.row, ae.row)
  const aR2 = Math.max(as.row, ae.row)
  const aC1 = Math.min(as.col, ae.col)
  const aC2 = Math.max(as.col, ae.col)
  const bR1 = Math.min(bs.row, be.row)
  const bR2 = Math.max(bs.row, be.row)
  const bC1 = Math.min(bs.col, be.col)
  const bC2 = Math.max(bs.col, be.col)
  return aR1 <= bR2 && aR2 >= bR1 && aC1 <= bC2 && aC2 >= bC1
}

function parseClipboardTable(text: string, delimiter: string): string[][] {
  let source = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  if (source.endsWith('\n')) source = source.slice(0, -1)
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let inQuotes = false
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i]!
    if (inQuotes) {
      if (char === '"' && source[i + 1] === '"') {
        cell += '"'
        i += 1
      } else if (char === '"') {
        inQuotes = false
      } else {
        cell += char
      }
    } else if (char === '"' && cell.length === 0) {
      inQuotes = true
    } else if (char === delimiter) {
      row.push(cell)
      cell = ''
    } else if (char === '\n') {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else {
      cell += char
    }
  }
  row.push(cell)
  rows.push(row)
  return rows
}

function escapeClipboardCell(value: string, delimiter: string): string {
  if (
    value.includes(delimiter) ||
    value.includes('"') ||
    value.includes('\n') ||
    value.includes('\r')
  ) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

function compareSortText(a: string, b: string, descending: boolean): number {
  const emptyA = a.trim() === ''
  const emptyB = b.trim() === ''
  if (emptyA && emptyB) return 0
  if (emptyA) return 1
  if (emptyB) return -1
  const numA = Number(a)
  const numB = Number(b)
  let result: number
  if (Number.isFinite(numA) && Number.isFinite(numB)) {
    result = numA - numB
  } else {
    result = a.localeCompare(b, 'zh-CN', { numeric: true })
  }
  return descending ? -result : result
}

function columnLetterOf(col: number): string {
  let n = col + 1
  let out = ''
  while (n > 0) {
    const rest = (n - 1) % 26
    out = String.fromCharCode(65 + rest) + out
    n = Math.floor((n - 1) / 26)
  }
  return out
}

function saveLabel(ext: SpreadsheetEditExt, t: (key: string) => string): string {
  switch (ext) {
    case 'xls':
      return t('saveXls')
    case 'ods':
      return t('saveOds')
    case 'csv':
      return t('exportCsv')
    case 'tsv':
      return t('exportTsv')
    default:
      return t('saveExcel')
  }
}

function formatHintText(ext: SpreadsheetEditExt, t: (key: string) => string): string {
  if (ext === 'xlsx') {
    return t('hintXlsx')
  }
  if (ext === 'xls' || ext === 'ods') {
    return t('hintLegacy')
  }
  return t('hintDelimited')
}

/**
 * 统一办公系统的表格编辑面板：复用 xlsx 解析与预览样式，
 * 支持 xlsx / xls / csv / tsv / ods 的内容编辑，样式、合并、工作表与打印统一走现有办公链。
 */
function formatPivotPreviewValue(value: number | null): string {
  if (value === null) return '—'
  return value.toLocaleString('zh-CN', { maximumFractionDigits: 4 })
}

export function XlsxEditPanel({
  file,
  name,
  onClose,
  onSaved,
  collabFileId,
  registerSaveHandle,
  skipDownloadOnSave = false,
}: XlsxEditPanelProps) {
  const t = useTranslations('xlsxEdit')
  const ext: SpreadsheetEditExt = React.useMemo(() => spreadsheetExtOf(name), [name])
  const stylesSupported = supportsSpreadsheetStyles(ext)
  const sheetsSupported = supportsSpreadsheetSheets(ext)
  const mergesSupported = supportsSpreadsheetMerges(ext)
  const sizesSupported = ext === 'xlsx'
  const chartsSupported = ext === 'xlsx'

  const [originalBytes, setOriginalBytes] = React.useState<Uint8Array | null>(null)
  const [workbookState, setWorkbookState] = React.useState<WorkbookState>(EMPTY_STATE)
  const stateRef = React.useRef<WorkbookState>(EMPTY_STATE)
  const originRef = React.useRef<Map<string, OriginSheetSnapshot>>(new Map())
  const [history, setHistory] = React.useState<HistoryState>(EMPTY_HISTORY)
  const historyRef = React.useRef<HistoryState>(EMPTY_HISTORY)
  const [selection, setSelection] = React.useState<CellSelection | null>(null)
  const selectionRef = React.useRef<CellSelection | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [loadError, setLoadError] = React.useState('')
  const [saving, setSaving] = React.useState(false)
  const [printOpen, setPrintOpen] = React.useState(false)
  const [printSettings, setPrintSettings] = React.useState<Record<string, XlsxSheetPrintSetting>>({})
  const originalPrintSettingsRef = React.useRef<Record<string, XlsxSheetPrintSetting>>({})
  const [borderColor, setBorderColor] = React.useState('#111827')
  const [renamingId, setRenamingId] = React.useState<string | null>(null)
  const [renameValue, setRenameValue] = React.useState('')
  const cancelRenameRef = React.useRef(false)
  const renamingIdRef = React.useRef<string | null>(null)
  const renameInputRef = React.useRef<HTMLInputElement | null>(null)
  const cellInputRef = React.useRef<HTMLInputElement | null>(null)
  const [findOpen, setFindOpen] = React.useState(false)
  const [commentOpen, setCommentOpen] = React.useState(false)
  const [commentDraft, setCommentDraft] = React.useState('')
  const [comments, setComments] = React.useState<XlsxCellComment[]>([])
  const commentsTouchedRef = React.useRef(false)
  const findInputRef = React.useRef<HTMLInputElement>(null)
  const [findText, setFindText] = React.useState('')
  const [replaceText, setReplaceText] = React.useState('')
  const [linkOpen, setLinkOpen] = React.useState(false)
  const [linkDraft, setLinkDraft] = React.useState('')
  const [linkError, setLinkError] = React.useState(false)
  const [filterPopoverCol, setFilterPopoverCol] = React.useState<number | null>(null)
  const [filterDraft, setFilterDraft] = React.useState<string[]>([])
  const [filterCriteria, setFilterCriteria] = React.useState<{
    sheetId: string
    columns: Record<number, string[]>
  }>({ sheetId: '', columns: {} })
  const [featurePanel, setFeaturePanel] = React.useState<
    'cond' | 'validate' | 'chart' | 'pivot' | 'sparkline' | null
  >(null)
  const [formulaAiOpen, setFormulaAiOpen] = React.useState(false)
  const [insightsOpen, setInsightsOpen] = React.useState(false)
  const [formulaAiInstruction, setFormulaAiInstruction] = React.useState('')
  const [formulaAiBusy, setFormulaAiBusy] = React.useState(false)
  const [formulaAiResult, setFormulaAiResult] = React.useState<{
    formula: string
    explanation: string
    cellRef: string
    rangeRef: string
  } | null>(null)
  const [chartDrafts, setChartDrafts] = React.useState<UiChartDraft[]>([])
  const [removedChartDrafts, setRemovedChartDrafts] = React.useState<XlsxChartRemoval[]>([])
  const originalChartDraftsRef = React.useRef<Map<string, UiChartDraft>>(new Map())
  const [chartType, setChartType] = React.useState<XlsxChartType>('bar')
  const [chartTitle, setChartTitle] = React.useState('')
  const [chartRange, setChartRange] = React.useState('A1:C6')
  const [chartAnchor, setChartAnchor] = React.useState('E2')
  const [pivotRange, setPivotRange] = React.useState('A1:C10')
  const [pivotRowField, setPivotRowField] = React.useState(0)
  const [pivotColumnField, setPivotColumnField] = React.useState<number | null>(1)
  const [pivotValueField, setPivotValueField] = React.useState(2)
  const [pivotAggregation, setPivotAggregation] = React.useState<XlsxPivotAggregation>('sum')
  const [nativePivotPending, setNativePivotPending] = React.useState<{
    sourceSheet: string
    rowField: number
    valueField: number
    aggregate: 'sum' | 'count' | 'average'
    range: { startRow: number; startCol: number; rowCount: number; colCount: number }
  } | null>(null)
  const [formatPainter, setFormatPainter] = React.useState<SpreadsheetCellStyle | null>(null)
  const [condKind, setCondKind] = React.useState<XlsxConditionalKind>('greaterThan')
  const [condValue, setCondValue] = React.useState('')
  const [condValue2, setCondValue2] = React.useState('')
  const [condFill, setCondFill] = React.useState('#FEF3C7')
  const [condColor, setCondColor] = React.useState('#92400E')
  const [sparklineType, setSparklineType] = React.useState<XlsxSparklineType>('line')
  const [sparklineColor, setSparklineColor] = React.useState('#2563EB')
  const [sparklineTarget, setSparklineTarget] = React.useState('')
  const [validationType, setValidationType] = React.useState<XlsxDataValidationType>('list')
  const [validationOperator, setValidationOperator] =
    React.useState<XlsxDataValidationOperator>('between')
  const [validationErrorStyle, setValidationErrorStyle] =
    React.useState<XlsxDataValidationErrorStyle>('stop')
  const [validationAllowBlank, setValidationAllowBlank] = React.useState(true)
  const [validationFormula1, setValidationFormula1] = React.useState('')
  const [validationFormula2, setValidationFormula2] = React.useState('')
  const [validationPrompt, setValidationPrompt] = React.useState('')
  const [multiSortOpen, setMultiSortOpen] = React.useState(false)
  const [multiSortPrimary, setMultiSortPrimary] = React.useState(0)
  const [multiSortPrimaryDesc, setMultiSortPrimaryDesc] = React.useState(false)
  const [multiSortSecondary, setMultiSortSecondary] = React.useState(-1)
  const [multiSortSecondaryDesc, setMultiSortSecondaryDesc] = React.useState(false)
  const draggingRef = React.useRef(false)
  const editSessionRef = React.useRef<string | null>(null)
  const collabSendRef = React.useRef<
    ((sheetName: string, ref: string, raw: string) => void) | null
  >(null)
  const collabSendStateRef = React.useRef<
    ((scope: 'xlsx', fields: Record<string, unknown>) => void) | null
  >(null)
  const collabChartBaselineRef = React.useRef<string | null>(null)
  const findCursorRef = React.useRef<CellPoint | null>(null)
  const scrollRef = React.useRef<HTMLDivElement | null>(null)
  const [gridViewport, setGridViewport] = React.useState({
    width: 0,
    height: 0,
    scrollTop: 0,
    scrollLeft: 0,
  })

  React.useEffect(() => {
    selectionRef.current = selection
  }, [selection])

  React.useEffect(() => {
    setFilterPopoverCol(null)
  }, [workbookState.activeId])

  React.useEffect(() => {
    if (!renamingId) return
    const input = renameInputRef.current
    if (!input) return
    input.focus()
    input.select()
  }, [renamingId])

  const activeSheetId = workbookState.activeId

  // 大表虚拟滚动：同步滚动容器的视口尺寸与滚动位置（未测量时退回全量渲染）。
  React.useEffect(() => {
    const root = scrollRef.current
    if (!root) return
    const sync = (): void => {
      const next = {
        width: root.clientWidth,
        height: root.clientHeight,
        scrollTop: root.scrollTop,
        scrollLeft: root.scrollLeft,
      }
      setGridViewport((previous) =>
        previous.width === next.width &&
        previous.height === next.height &&
        previous.scrollTop === next.scrollTop &&
        previous.scrollLeft === next.scrollLeft
          ? previous
          : next,
      )
    }
    sync()
    let observer: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(sync)
      observer.observe(root)
    }
    window.addEventListener('resize', sync)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', sync)
    }
  }, [activeSheetId, loading])
  const selectionRow = selection?.anchor.row
  const selectionCol = selection?.anchor.col
  const selectionFocusRow = selection?.focus.row
  const selectionFocusCol = selection?.focus.col
  React.useEffect(() => {
    if (loading || selectionRow === undefined || selectionCol === undefined) return
    if (selectionRow !== selectionFocusRow || selectionCol !== selectionFocusCol) return
    const input = cellInputRef.current
    if (!input) return
    input.focus({ preventScroll: true })
    input.select()
  }, [activeSheetId, loading, selectionCol, selectionFocusCol, selectionFocusRow, selectionRow])

  const updateWorkbookState = React.useCallback((next: WorkbookState) => {
    stateRef.current = next
    setWorkbookState(next)
  }, [])

  const updateHistory = React.useCallback((next: HistoryState) => {
    historyRef.current = next
    setHistory(next)
  }, [])

  const resetEditSession = React.useCallback(() => {
    editSessionRef.current = null
  }, [])

  const pushHistorySnapshot = React.useCallback(() => {
    const current = stateRef.current
    const h = historyRef.current
    updateHistory({
      past: [...h.past.slice(-49), cloneWorkbookState(current)],
      future: [],
    })
  }, [updateHistory])

  const mutate = React.useCallback(
    (
      updater: (current: WorkbookState) => WorkbookState,
      options?: { readonly record?: boolean; readonly remote?: boolean },
    ) => {
      const current = stateRef.current
      const next = updater(current)
      if (next === current) return
      const previousById = new Map(current.sheets.map((sheet) => [sheet.id, sheet]))
      let needsRecalc = false
      for (const sheet of next.sheets) {
        const previous = previousById.get(sheet.id)
        if (!previous || previous.raws !== sheet.raws || previous.styles !== sheet.styles) {
          needsRecalc = true
          break
        }
      }
      const nextState = needsRecalc
        ? { ...next, sheets: recalculateSpreadsheetWorkbook(next.sheets) }
        : next
      if (
        options?.remote !== true &&
        nextState.sheets !== current.sheets &&
        (collabSendRef.current || collabSendStateRef.current)
      ) {
        const cellDiffs = collectXlsxCellDiffs(current.sheets, nextState.sheets)
        if (!cellDiffs || cellDiffs.length > XLSX_COLLAB_MAX_CELL_DIFFS) {
          collabSendStateRef.current?.('xlsx', { sheets: nextState.sheets })
        } else if (cellDiffs.length > 0) {
          for (const diff of cellDiffs) {
            collabSendRef.current?.(diff.sheetName, diff.ref, diff.raw)
          }
        }
      }
      if (options?.record !== false) {
        const h = historyRef.current
        updateHistory({
          past: [...h.past.slice(-49), cloneWorkbookState(current)],
          future: [],
        })
      }
      updateWorkbookState(nextState)
    },
    [updateHistory, updateWorkbookState],
  )

  const scrollToCell = React.useCallback((sheetId: string, ref: string) => {
    window.requestAnimationFrame(() => {
      const root = scrollRef.current
      if (!root) return
      // 大表虚拟滚动下目标单元格可能尚未挂载：直接按行列尺寸计算滚动位置并同步窗口状态。
      const sheet = stateRef.current.sheets.find((item) => item.id === sheetId)
      if (root.clientHeight > 0 && sheet) {
        const parsed = parseCellRefAbs(ref)
        if (parsed) {
          const rowIndex = parsed.row - 1 - sheet.startRow
          const colIndex = parsed.col - sheet.startCol
          const hiddenRows = new Set(sheet.hiddenRows ?? [])
          const hiddenCols = new Set(sheet.hiddenCols ?? [])
          const colCount = sheet.rows[0]?.length ?? 0
          let top = GRID_HEADER_HEIGHT
          for (let r = 0; r < rowIndex && r < sheet.rows.length; r += 1) {
            if (hiddenRows.has(sheet.startRow + r + 1)) continue
            top += sheet.rowHeights[sheet.startRow + r + 1] ?? GRID_DEFAULT_ROW_HEIGHT
          }
          const rowHeight =
            sheet.rowHeights[sheet.startRow + rowIndex + 1] ?? GRID_DEFAULT_ROW_HEIGHT
          let left = GRID_ROW_HEADER_WIDTH
          for (let c = 0; c < colIndex && c < colCount; c += 1) {
            if (hiddenCols.has(sheet.startCol + c)) continue
            left += sheet.colWidths[sheet.startCol + c] ?? GRID_DEFAULT_COL_WIDTH
          }
          const colWidth = sheet.colWidths[sheet.startCol + colIndex] ?? GRID_DEFAULT_COL_WIDTH
          if (top < root.scrollTop + GRID_HEADER_HEIGHT) {
            root.scrollTop = Math.max(0, top - GRID_HEADER_HEIGHT)
          } else if (top + rowHeight > root.scrollTop + root.clientHeight) {
            root.scrollTop = top + rowHeight - root.clientHeight
          }
          if (left < root.scrollLeft + GRID_ROW_HEADER_WIDTH) {
            root.scrollLeft = Math.max(0, left - GRID_ROW_HEADER_WIDTH)
          } else if (left + colWidth > root.scrollLeft + root.clientWidth) {
            root.scrollLeft = left + colWidth - root.clientWidth
          }
          const nextViewport = {
            width: root.clientWidth,
            height: root.clientHeight,
            scrollTop: root.scrollTop,
            scrollLeft: root.scrollLeft,
          }
          setGridViewport((previous) =>
            previous.width === nextViewport.width &&
            previous.height === nextViewport.height &&
            previous.scrollTop === nextViewport.scrollTop &&
            previous.scrollLeft === nextViewport.scrollLeft
              ? previous
              : nextViewport,
          )
          return
        }
      }
      const target = root.querySelector(`[data-cell-ref="${sheetId}!${ref}"]`)
      if (target instanceof HTMLElement) {
        target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      }
    })
  }, [])

  React.useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError('')
    setOriginalBytes(null)
    updateWorkbookState(EMPTY_STATE)
    updateHistory(EMPTY_HISTORY)
    setSelection(null)
    setRenamingId(null)
    renamingIdRef.current = null
    setFindOpen(false)
    setFindText('')
    setReplaceText('')
    setLinkOpen(false)
    setLinkDraft('')
    setLinkError(false)
    findCursorRef.current = null
    originRef.current = new Map()
    setFilterPopoverCol(null)
    setFilterCriteria({ sheetId: '', columns: {} })
    setPrintSettings({})
    originalPrintSettingsRef.current = {}
    setFeaturePanel(null)
    setFormulaAiOpen(false)
    setInsightsOpen(false)
    setFormulaAiInstruction('')
    setFormulaAiBusy(false)
    setFormulaAiResult(null)
    setChartDrafts([])
    setRemovedChartDrafts([])
    collabChartBaselineRef.current = null
    originalChartDraftsRef.current = new Map()
    setChartType('bar')
    setChartTitle('')
    setChartRange('A1:C6')
    setChartAnchor('E2')
    setFormatPainter(null)
    resetEditSession()

    void file
      .arrayBuffer()
      .then(async (buffer) => {
        const bytes = new Uint8Array(buffer)
        const { sheets } = await readSpreadsheetModel(bytes, ext)
        if (sheets.length === 0) throw new Error('empty')
        const origins = new Map<string, OriginSheetSnapshot>()
        for (const sheet of sheets) {
          origins.set(sheet.id, {
            name: sheet.name,
            startRow: sheet.startRow,
            startCol: sheet.startCol,
            raws: sheet.raws,
            styles: sheet.styles,
            merges: sheet.merges,
            colWidths: sheet.colWidths,
            rowHeights: sheet.rowHeights,
            frozenRows: sheet.frozenRows,
            frozenCols: sheet.frozenCols,
            autoFilter: sheet.autoFilter,
            hiddenRows: sheet.hiddenRows,
            hiddenCols: sheet.hiddenCols,
            protected: sheet.protected,
            tabColor: sheet.tabColor,
            hidden: sheet.hidden,
            conditionalFormats: sheet.conditionalFormats,
            dataValidations: sheet.dataValidations,
            sparklines: sheet.sparklines,
            hyperlinks: sheet.hyperlinks,
          })
        }
        let existingChartDrafts: UiChartDraft[] = []
        if (ext === 'xlsx') {
          try {
            const rawCharts = await readXlsxCharts(bytes)
            const sheetIdByName = new Map(sheets.map((sheet) => [sheet.name, sheet.id]))
            existingChartDrafts = rawCharts.map((chart) => ({
              ...chart,
              sheetId: sheetIdByName.get(chart.sheetName) ?? sheets[0]!.id,
            }))
          } catch {
            existingChartDrafts = []
          }
          try {
            const rawPrintSettings = await readXlsxPrintSettings(bytes)
            if (!cancelled) {
              setPrintSettings(rawPrintSettings)
              originalPrintSettingsRef.current = rawPrintSettings
            }
          } catch {
            if (!cancelled) {
              setPrintSettings({})
              originalPrintSettingsRef.current = {}
            }
          }
          try {
            const rawComments = await readXlsxComments(bytes)
            if (!cancelled) {
              setComments(rawComments)
              commentsTouchedRef.current = false
            }
          } catch {
            if (!cancelled) setComments([])
          }
        }
        if (cancelled) return
        originRef.current = origins
        originalChartDraftsRef.current = new Map(
          existingChartDrafts.map((draft) => [draft.id, draft]),
        )
        setChartDrafts(existingChartDrafts)
        setOriginalBytes(bytes)
        const recalculatedSheets = recalculateSpreadsheetWorkbook(sheets)
        updateWorkbookState({
          sheets: recalculatedSheets,
          activeId: (recalculatedSheets.find((sheet) => !sheet.hidden) ?? recalculatedSheets[0])!.id,
        })
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError(
            ext === 'xlsx' || ext === 'xls' || ext === 'ods'
              ? t('loadInvalidDoc')
              : t('loadInvalidDelimited'),
          )
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [ext, file, resetEditSession, updateHistory, updateWorkbookState])

  const activeSheet = activeSheetOf(workbookState)
  const activePrintSetting = activeSheet ? printSettings[activeSheet.name] : undefined
  const printDialogInitialOptions = React.useMemo(
    () => ({
      printRange: activePrintSetting?.printArea ?? '',
      repeatHeaderRows: activePrintSetting?.repeatTitleRows ?? 0,
    }),
    [activePrintSetting],
  )
  const printSettingsChanged = React.useMemo(() => {
    const names = new Set([
      ...Object.keys(printSettings),
      ...Object.keys(originalPrintSettingsRef.current),
    ])
    for (const name of names) {
      const current = printSettings[name]
      const original = originalPrintSettingsRef.current[name]
      if ((current?.printArea ?? '') !== (original?.printArea ?? '')) return true
      if ((current?.repeatTitleRows ?? 0) !== (original?.repeatTitleRows ?? 0)) return true
    }
    return false
  }, [printSettings])
  const sortColumnCount = activeSheet
    ? activeSheet.rows.reduce((max, row) => Math.max(max, row.length), 0)
    : 0
  const rect = React.useMemo(
    () => rectOfSelection(selection, activeSheet),
    [activeSheet, selection],
  )
  const activePoint = selection?.anchor ?? null
  const activeStyle =
    activeSheet && activePoint
      ? activeSheet.styles[cellRefAt(activeSheet, activePoint.row, activePoint.col)]
      : undefined
  const selectedRef =
    activeSheet && activePoint ? cellRefAt(activeSheet, activePoint.row, activePoint.col) : ''
  const activeHyperlink =
    activeSheet && selectedRef ? (activeSheet.hyperlinks?.[selectedRef] ?? '') : ''
  const activeComment =
    activeSheet && selectedRef
      ? (comments.find((item) => item.sheet === activeSheet.name && item.ref === selectedRef)
          ?.text ?? '')
      : ''
  React.useEffect(() => {
    if (!commentOpen) return
    setCommentDraft(activeComment)
  }, [commentOpen, selectedRef, activeComment])
  const saveComment = () => {
    if (!activeSheet || !selectedRef) return
    const text = commentDraft.trim()
    setComments((prev) => {
      const rest = prev.filter(
        (item) => !(item.sheet === activeSheet.name && item.ref === selectedRef),
      )
      return text ? [...rest, { sheet: activeSheet.name, ref: selectedRef, text }] : rest
    })
    commentsTouchedRef.current = true
    setCommentOpen(false)
  }
  React.useEffect(() => {
    if (!linkOpen) return
    setLinkDraft(activeHyperlink)
    setLinkError(false)
  }, [linkOpen, selectedRef, activeHyperlink])
  const removeComment = () => {
    if (!activeSheet || !selectedRef) return
    setComments((prev) =>
      prev.filter((item) => !(item.sheet === activeSheet.name && item.ref === selectedRef)),
    )
    commentsTouchedRef.current = true
    setCommentOpen(false)
  }
  const saveHyperlink = () => {
    if (!activeSheet || !selectedRef) return
    const target = normalizeHyperlinkTarget(linkDraft)
    if (target === null) {
      setLinkError(true)
      return
    }
    mutate((state) => ({
      ...state,
      sheets: state.sheets.map((item) =>
        item.id === activeSheet.id ? withSheetHyperlink(item, selectedRef, target) : item,
      ),
    }))
    setLinkOpen(false)
    setLinkError(false)
  }
  const selectedRangeRef =
    activeSheet && rect && selection && (rect.r1 !== rect.r2 || rect.c1 !== rect.c2)
      ? `${cellRefAt(activeSheet, rect.r1, rect.c1)}:${cellRefAt(activeSheet, rect.r2, rect.c2)}`
      : selectedRef
  const formulaAiTargetCount =
    rect && selection ? (rect.r2 - rect.r1 + 1) * (rect.c2 - rect.c1 + 1) : 0
  const editValue =
    activeSheet && activePoint ? (activeSheet.raws[activePoint.row]?.[activePoint.col] ?? '') : ''
  const activeColWidth =
    activeSheet && activePoint
      ? (activeSheet.colWidths[activeSheet.startCol + activePoint.col] ?? 96)
      : 96
  const activeRowHeight =
    activeSheet && activePoint
      ? (activeSheet.rowHeights[activeSheet.startRow + activePoint.row + 1] ?? 32)
      : 32
  const sizeInputKey =
    activeSheet && rect
      ? `${activeSheet.id}:${rect.r1}:${rect.r2}:${rect.c1}:${rect.c2}:${activeColWidth}:${activeRowHeight}`
      : 'none'
  const isSingleSelection = Boolean(
    selection &&
    selection.anchor.row === selection.focus.row &&
    selection.anchor.col === selection.focus.col,
  )

  const mergeMaps = React.useMemo(() => {
    if (!activeSheet) {
      return {
        starts: new Map<string, { rowSpan: number; colSpan: number }>(),
        covered: new Set<string>(),
      }
    }
    const rowCount = activeSheet.rows.length
    const colCount = activeSheet.rows[0]?.length ?? 0
    return buildGridMergeMaps(
      activeSheet.merges,
      activeSheet.startRow,
      activeSheet.startCol,
      rowCount,
      colCount,
    )
  }, [activeSheet])

  const modifiedCount = React.useMemo(
    () => countModifiedCells(workbookState, originRef.current),
    [workbookState],
  )
  const sizeChangeCount = React.useMemo(
    () => (sizesSupported ? countSizeChanges(workbookState, originRef.current) : 0),
    [sizesSupported, workbookState],
  )
  const featureChangeCount = React.useMemo(
    () => (sizesSupported ? countFeatureChanges(workbookState, originRef.current) : 0),
    [sizesSupported, workbookState],
  )
  const chartChangeCount = chartsSupported ? chartDrafts.length : 0
  useBeforeUnloadGuard(
    modifiedCount > 0 || sizeChangeCount > 0 || featureChangeCount > 0 || chartChangeCount > 0,
  )
  const pivotFields = React.useMemo(
    () => (activeSheet ? xlsxPivotFields(activeSheet.rows, pivotRange) : []),
    [activeSheet, pivotRange],
  )
  const pivotConfig = React.useMemo<XlsxPivotConfig>(
    () => ({
      range: pivotRange,
      rowField: pivotRowField,
      columnField: pivotColumnField,
      valueField: pivotValueField,
      aggregation: pivotAggregation,
    }),
    [pivotAggregation, pivotColumnField, pivotRange, pivotRowField, pivotValueField],
  )
  const pivotResult = React.useMemo(
    () => (activeSheet ? computeXlsxPivot(activeSheet.rows, pivotConfig) : null),
    [activeSheet, pivotConfig],
  )

  const printInput = React.useMemo(
    () => buildSpreadsheetPrintInput(name, workbookState.sheets, activeSheet?.name),
    [activeSheet?.name, name, workbookState.sheets],
  )

  const updateCellRaw = React.useCallback(
    (rowIndex: number, colIndex: number, raw: string) => {
      const currentState = stateRef.current
      const sheet = activeSheetOf(currentState)
      if (!sheet) return
      const currentRaw = sheet.raws[rowIndex]?.[colIndex] ?? ''
      if (currentRaw === raw) return
      const ref = cellRefAt(sheet, rowIndex, colIndex)
      const anchor = parseCellRefAbs(ref)
      const validationRule = (sheet.dataValidations ?? []).find((item) =>
        anchor ? rangeContainsAbsCell(item.range, anchor.row, anchor.col) : false,
      )
      if (validationRule && anchor) {
        const check = evaluateXlsxDataValidation(validationRule, raw, {
          row: anchor.row,
          col: anchor.col,
          sheetName: sheet.name,
          getCell: (targetSheetName, targetRef) => {
            const targetParsed = parseCellRefAbs(targetRef)
            if (!targetParsed) return null
            const targetSheet = targetSheetName
              ? stateRef.current.sheets.find((item) => item.name === targetSheetName)
              : sheet
            if (!targetSheet) return null
            if (
              targetSheet.id === sheet.id &&
              targetParsed.row === anchor.row &&
              targetParsed.col === anchor.col
            ) {
              return validationCellValue(raw)
            }
            const targetRow = targetParsed.row - 1 - targetSheet.startRow
            const targetCol = targetParsed.col - targetSheet.startCol
            return validationCellValue(targetSheet.raws[targetRow]?.[targetCol] ?? '')
          },
        })
        if (!check.valid) {
          const message = validationBlockedMessage(validationRule, check, t)
          // 警告/信息级别只提示不拦截；默认（含未设置）为停止级别，拒绝录入。
          if (
            validationRule.errorStyle === 'warning' ||
            validationRule.errorStyle === 'information'
          ) {
            toast.warning(message)
          } else {
            toast.error(message)
            return
          }
        }
      }
      const key = `${sheet.id}!${ref}`
      if (editSessionRef.current !== key) {
        pushHistorySnapshot()
        editSessionRef.current = key
      }
      mutate(
        (current) => ({
          ...current,
          sheets: current.sheets.map((item) => {
            if (item.id !== sheet.id) return item
            const display = displayValueFromRaw(raw, item.styles[ref])
            const rows = item.rows.map((row, r) =>
              r === rowIndex ? row.map((value, c) => (c === colIndex ? display : value)) : row,
            )
            const raws = item.raws.map((row, r) =>
              r === rowIndex ? row.map((value, c) => (c === colIndex ? raw : value)) : row,
            )
            return { ...item, rows, raws }
          }),
        }),
        { record: false },
      )
    },
    [mutate, pushHistorySnapshot, t],
  )

  const applyRemoteCell = React.useCallback(
    (cell: OfficeCollabRemoteCell) => {
      const parsed = parseCellRefAbs(cell.ref)
      if (!parsed) return
      const current = stateRef.current
      const sheet = current.sheets.find((s) => s.name === cell.sheetName)
      if (!sheet) return
      // parseCellRefAbs 的 row 是 1 基行号、col 是 0 基列号,换算成工作表内相对下标。
      const rowIndex = parsed.row - 1 - sheet.startRow
      const colIndex = parsed.col - sheet.startCol
      if (rowIndex < 0 || colIndex < 0) return
      if (rowIndex >= SPREADSHEET_MAX_EDIT_ROWS || colIndex >= SPREADSHEET_MAX_EDIT_COLS) return
      const inCurrentGrid =
        rowIndex < sheet.raws.length && colIndex < (sheet.raws[rowIndex]?.length ?? 0)
      if (inCurrentGrid && (sheet.raws[rowIndex]?.[colIndex] ?? '') === cell.raw) return
      mutate(
        (stateNow) => ({
          ...stateNow,
          sheets: stateNow.sheets.map((item) => {
            if (item.id !== sheet.id) return item
            const colCount = Math.max(item.rows[0]?.length ?? 0, colIndex + 1)
            const rowCount = Math.max(item.rows.length, rowIndex + 1)
            const rows = Array.from({ length: rowCount }, (_, r) =>
              Array.from({ length: colCount }, (_, c) => item.rows[r]?.[c] ?? ''),
            )
            const raws = Array.from({ length: rowCount }, (_, r) =>
              Array.from({ length: colCount }, (_, c) => item.raws[r]?.[c] ?? ''),
            )
            const ref = cellRefAt(item, rowIndex, colIndex)
            const display = displayValueFromRaw(cell.raw, item.styles[ref])
            rows[rowIndex]![colIndex] = display
            raws[rowIndex]![colIndex] = cell.raw
            return { ...item, rows, raws }
          }),
        }),
        { record: false, remote: true },
      )
    },
    [mutate],
  )

  const applyRemoteState = React.useCallback(
    (scope: OfficeCollabScope, fields: Record<string, unknown>) => {
      if (scope !== 'xlsx') return
      const remoteSheets = fields.sheets
      if (
        Array.isArray(remoteSheets) &&
        remoteSheets.length > 0 &&
        remoteSheets.every(
          (item) =>
            typeof item === 'object' &&
            item !== null &&
            typeof (item as { id?: unknown }).id === 'string' &&
            Array.isArray((item as { rows?: unknown }).rows) &&
            Array.isArray((item as { raws?: unknown }).raws),
        )
      ) {
        const nextSheets = remoteSheets as SpreadsheetSheetModel[]
        mutate(
          (stateNow) => {
            if (stateNow.sheets === nextSheets) return stateNow
            const activeExists = nextSheets.some((sheet) => sheet.id === stateNow.activeId)
            const fallback = nextSheets.find((sheet) => !sheet.hidden) ?? nextSheets[0]!
            return {
              ...stateNow,
              sheets: nextSheets,
              activeId: activeExists ? stateNow.activeId : fallback.id,
            }
          },
          { record: false, remote: true },
        )
      }
      const remoteCharts = fields.charts
      if (
        typeof remoteCharts === 'object' &&
        remoteCharts !== null &&
        Array.isArray((remoteCharts as { drafts?: unknown }).drafts) &&
        Array.isArray((remoteCharts as { removed?: unknown }).removed)
      ) {
        const drafts = (remoteCharts as { drafts: UiChartDraft[] }).drafts
        const removed = (remoteCharts as { removed: XlsxChartRemoval[] }).removed
        collabChartBaselineRef.current = JSON.stringify({ drafts, removed })
        setChartDrafts(drafts)
        setRemovedChartDrafts(removed)
      }
    },
    [mutate],
  )

  // 文档字节尚未解析完成时不加入房间:否则先到的远端单元格会因为找不到工作表而被丢弃。
  const collab = useOfficeCollab(loading || loadError ? undefined : collabFileId, {
    getLocation: () => {
      const sheet = activeSheetOf(stateRef.current)
      const point = selectionRef.current?.anchor
      if (!sheet || !point) return null
      return { sheetName: sheet.name, ref: cellRefAt(sheet, point.row, point.col) }
    },
    onRemoteCell: applyRemoteCell,
    onRemoteState: applyRemoteState,
    onConflict: () => toast.warning(t('collabConflict')),
  })
  const collabSynced = collab.synced
  const collabSendState = collab.sendState
  collabSendRef.current = collab.sendCell
  collabSendStateRef.current = collabSendState

  // 表格图表草稿与删除记录单独同步;以 JSON 指纹判断变化,避免每次渲染重复广播。
  React.useEffect(() => {
    if (loading || loadError) return
    const serialized = JSON.stringify({ drafts: chartDrafts, removed: removedChartDrafts })
    if (!collabFileId) {
      collabChartBaselineRef.current = serialized
      return
    }
    const baseline = collabChartBaselineRef.current
    if (baseline === null) {
      collabChartBaselineRef.current = serialized
      return
    }
    if (serialized === baseline) return
    if (!collabSynced) return
    collabChartBaselineRef.current = serialized
    collabSendState('xlsx', {
      charts: { drafts: chartDrafts, removed: removedChartDrafts },
    })
  }, [
    chartDrafts,
    removedChartDrafts,
    loading,
    loadError,
    collabFileId,
    collabSynced,
    collabSendState,
  ])

  const applyAutoSum = React.useCallback(() => {
    const sheet = activeSheetOf(stateRef.current)
    const rectNow = rectOfSelection(selectionRef.current, sheet)
    if (!sheet || !rectNow) {
      toast.error(t('autoSumNoNumbers'))
      return
    }
    const colCount = sheet.rows[0]?.length ?? 0
    const multi = rectNow.r1 !== rectNow.r2 || rectNow.c1 !== rectNow.c2
    if (multi && rectNow.r2 + 1 >= sheet.rows.length && rectNow.c2 + 1 >= colCount) {
      toast.error(t('autoSumNoSpace'))
      return
    }
    const result = computeAutoSumFormula(sheet, rectNow)
    if (!result) {
      toast.error(t('autoSumNoNumbers'))
      return
    }
    resetEditSession()
    updateCellRaw(result.row, result.col, result.formula)
    resetEditSession()
    setSelection({
      anchor: { row: result.row, col: result.col },
      focus: { row: result.row, col: result.col },
    })
    scrollToCell(sheet.id, cellRefAt(sheet, result.row, result.col))
  }, [resetEditSession, scrollToCell, t, updateCellRaw])

  function buildFormulaAiRequest() {
    const sheet = activeSheetOf(stateRef.current)
    const point = selectionRef.current?.anchor
    if (!sheet || !point) return null
    const colCount = Math.min(20, sheet.rows[0]?.length ?? 0)
    const headers = Array.from({ length: colCount }, (_, c) =>
      String(sheet.rows[0]?.[c] ?? '').trim(),
    )
    const sampleRows = sheet.rows
      .slice(1, 9)
      .map((row) => Array.from({ length: colCount }, (_, c) => String(row[c] ?? '')))
    const cellRef = cellRefAt(sheet, point.row, point.col)
    return {
      sheetName: sheet.name,
      cellRef,
      rangeRef: selectedRangeRef || cellRef,
      headers,
      sampleRows,
    }
  }

  function buildSheetInsightsRequest(): SheetInsightsPayload | null {
    const sheet = activeSheetOf(stateRef.current)
    if (!sheet) return null
    const rawRows = sheet.rows.slice(0, 31)
    let colCount = 0
    for (const row of rawRows) {
      const limit = Math.min(15, row.length)
      for (let c = 0; c < limit; c++) {
        if (String(row[c] ?? '').trim()) colCount = Math.max(colCount, c + 1)
      }
    }
    if (colCount === 0) return { sheetName: sheet.name, headers: [], sampleRows: [] }
    const headers = Array.from({ length: colCount }, (_, c) =>
      String(sheet.rows[0]?.[c] ?? '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 80),
    )
    const sampleRows = sheet.rows
      .slice(1, 31)
      .map((row) =>
        Array.from({ length: colCount }, (_, c) =>
          String(row[c] ?? '')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 80),
        ),
      )
      .filter((row) => row.some(Boolean))
      .slice(0, 30)
    return { sheetName: sheet.name, headers, sampleRows }
  }

  async function runFormulaAi() {
    const payload = buildFormulaAiRequest()
    if (!payload) {
      toast.error(t('aiFormulaEmpty'))
      return
    }
    const instruction = formulaAiInstruction.trim()
    if (!instruction) {
      toast.error(t('aiFormulaInstructionRequired'))
      return
    }
    setFormulaAiBusy(true)
    setFormulaAiResult(null)
    try {
      const res = await fetchApi<{
        formula: string
        explanation: string
        cellRef: string
        rangeRef: string
      }>('/api/office/formula', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ instruction, ...payload }),
        timeoutMs: 120_000,
      })
      if (!res.success) throw new Error(res.error || 'AI_ERROR')
      setFormulaAiResult({
        formula: res.data.formula,
        explanation: res.data.explanation,
        cellRef: res.data.cellRef || payload.cellRef,
        rangeRef: res.data.rangeRef || payload.rangeRef,
      })
    } catch {
      toast.error(t('aiFormulaFailed'))
    } finally {
      setFormulaAiBusy(false)
    }
  }

  function applyFormulaAiResult() {
    const result = formulaAiResult
    if (!result) return
    const sheet = activeSheetOf(stateRef.current)
    const rectNow = rectOfSelection(selectionRef.current, sheet)
    const anchor = selectionRef.current?.anchor
    if (!sheet || !rectNow || !anchor) {
      toast.error(t('aiFormulaEmpty'))
      return
    }
    if (
      result.cellRef !== cellRefAt(sheet, anchor.row, anchor.col) ||
      result.rangeRef !== selectedRangeRef
    ) {
      toast.error(t('aiFormulaRangeChanged'))
      return
    }
    const cells: Array<{ row: number; col: number; raw: string }> = []
    for (let r = rectNow.r1; r <= rectNow.r2; r += 1) {
      for (let c = rectNow.c1; c <= rectNow.c2; c += 1) {
        cells.push({
          row: r,
          col: c,
          raw: shiftFormulaByOffset(result.formula, r - anchor.row, c - anchor.col),
        })
      }
    }
    if (cells.length === 0) return
    resetEditSession()
    mutate((current) => ({
      ...current,
      sheets: current.sheets.map((item) => {
        if (item.id !== sheet.id) return item
        const rows = item.rows.map((row) => [...row])
        const raws = item.raws.map((row) => [...row])
        for (const cell of cells) {
          const row = rows[cell.row]
          const rawRow = raws[cell.row]
          if (!row || !rawRow) continue
          const ref = cellRefAt(item, cell.row, cell.col)
          rawRow[cell.col] = cell.raw
          row[cell.col] = displayValueFromRaw(cell.raw, item.styles[ref])
        }
        return { ...item, rows, raws }
      }),
    }))
    setFormulaAiResult(null)
    setFormulaAiOpen(false)
    toast.success(t('aiFormulaApplied'))
  }

  const moveFocus = React.useCallback(
    (deltaRow: number, deltaCol: number, extend = false) => {
      const sheet = activeSheetOf(stateRef.current)
      const current = selectionRef.current
      if (!sheet || !current) return
      const rowCount = sheet.rows.length
      const colCount = sheet.rows[0]?.length ?? 0
      const base = extend ? current.focus : current.anchor
      const next = {
        row: Math.max(0, Math.min(rowCount - 1, base.row + deltaRow)),
        col: Math.max(0, Math.min(colCount - 1, base.col + deltaCol)),
      }
      resetEditSession()
      const nextSelection = extend
        ? { anchor: current.anchor, focus: next }
        : { anchor: next, focus: next }
      setSelection(nextSelection)
      scrollToCell(sheet.id, cellRefAt(sheet, next.row, next.col))
    },
    [resetEditSession, scrollToCell],
  )

  const applyStyle = React.useCallback(
    (patch: XlsxStylePatch) => {
      if (!stylesSupported) {
        toast.error(t('styleUnsupported'))
        return
      }
      const rectNow = rectOfSelection(selectionRef.current, activeSheetOf(stateRef.current))
      if (!rectNow) {
        toast.error(t('selectStyleCells'))
        return
      }
      resetEditSession()
      mutate((current) => {
        const sheet = activeSheetOf(current)
        if (!sheet) return current
        const nextStyles: Record<string, SpreadsheetCellStyle> = { ...sheet.styles }
        for (let r = rectNow.r1; r <= rectNow.r2; r += 1) {
          for (let c = rectNow.c1; c <= rectNow.c2; c += 1) {
            const ref = cellRefAt(sheet, r, c)
            const nextStyle = mergeStylePatch(sheet.styles[ref], patch)
            if (Object.keys(nextStyle).length === 0) delete nextStyles[ref]
            else nextStyles[ref] = nextStyle
          }
        }
        return {
          ...current,
          sheets: current.sheets.map((item) =>
            item.id === sheet.id ? { ...item, styles: nextStyles } : item,
          ),
        }
      })
    },
    [mutate, resetEditSession, stylesSupported],
  )

  const applyBorderPreset = React.useCallback(
    (preset: BorderPreset, color: string) => {
      if (!stylesSupported) {
        toast.error(t('styleUnsupported'))
        return
      }
      const rectNow = rectOfSelection(selectionRef.current, activeSheetOf(stateRef.current))
      if (!rectNow) {
        toast.error(t('selectBorderCells'))
        return
      }
      const thin = borderSide('thin', color)
      const medium = borderSide('medium', color)
      resetEditSession()
      mutate((current) => {
        const sheet = activeSheetOf(current)
        if (!sheet) return current
        const nextStyles: Record<string, SpreadsheetCellStyle> = { ...sheet.styles }
        for (let r = rectNow.r1; r <= rectNow.r2; r += 1) {
          for (let c = rectNow.c1; c <= rectNow.c2; c += 1) {
            const ref = cellRefAt(sheet, r, c)
            const base = sheet.styles[ref]
            const existing = base?.borders ?? {}
            let borders: XlsxBorderSides | null = null
            if (preset === 'none') {
              borders = null
            } else if (preset === 'all') {
              borders = { top: thin, right: thin, bottom: thin, left: thin }
            } else if (preset === 'outer' || preset === 'thickOuter') {
              const side = preset === 'thickOuter' ? medium : thin
              const next: {
                top?: XlsxBorderSide
                right?: XlsxBorderSide
                bottom?: XlsxBorderSide
                left?: XlsxBorderSide
              } = {}
              if (r === rectNow.r1) next.top = side
              if (r === rectNow.r2) next.bottom = side
              if (c === rectNow.c1) next.left = side
              if (c === rectNow.c2) next.right = side
              borders = next
            } else if (preset === 'top') {
              borders = { ...existing, top: thin }
            } else if (preset === 'right') {
              borders = { ...existing, right: thin }
            } else if (preset === 'bottom') {
              borders = { ...existing, bottom: thin }
            } else {
              borders = { ...existing, left: thin }
            }
            const nextStyle = mergeStylePatch(base, { borders })
            if (Object.keys(nextStyle).length === 0) delete nextStyles[ref]
            else nextStyles[ref] = nextStyle
          }
        }
        return {
          ...current,
          sheets: current.sheets.map((item) =>
            item.id === sheet.id ? { ...item, styles: nextStyles } : item,
          ),
        }
      })
    },
    [mutate, resetEditSession, stylesSupported],
  )

  const mergeSelection = React.useCallback(() => {
    if (!mergesSupported) {
      toast.error(t('mergeUnsupported'))
      return
    }
    const sheet = activeSheetOf(stateRef.current)
    const rectNow = rectOfSelection(selectionRef.current, sheet)
    if (!sheet || !rectNow) return
    if (rectNow.r1 === rectNow.r2 && rectNow.c1 === rectNow.c2) {
      toast.error(t('mergeNeedTwo'))
      return
    }
    const startRef = cellRefAt(sheet, rectNow.r1, rectNow.c1)
    const endRef = cellRefAt(sheet, rectNow.r2, rectNow.c2)
    const newMerge = `${startRef}:${endRef}`
    resetEditSession()
    mutate((current) => ({
      ...current,
      sheets: current.sheets.map((item) =>
        item.id === sheet.id
          ? {
              ...item,
              merges: [
                ...item.merges.filter((merge) => !mergeRangesOverlap(merge, newMerge)),
                newMerge,
              ],
            }
          : item,
      ),
    }))
  }, [mergesSupported, mutate, resetEditSession])

  const unmergeSelection = React.useCallback(() => {
    if (!mergesSupported) {
      toast.error(t('mergeUnsupported'))
      return
    }
    const sheet = activeSheetOf(stateRef.current)
    const rectNow = rectOfSelection(selectionRef.current, sheet)
    if (!sheet || !rectNow) return
    const startRef = cellRefAt(sheet, rectNow.r1, rectNow.c1)
    const endRef = cellRefAt(sheet, rectNow.r2, rectNow.c2)
    const probe = `${startRef}:${endRef}`
    const remaining = sheet.merges.filter((merge) => !mergeRangesOverlap(merge, probe))
    if (remaining.length === sheet.merges.length) {
      toast.error(t('noMergedSelection'))
      return
    }
    resetEditSession()
    mutate((current) => ({
      ...current,
      sheets: current.sheets.map((item) =>
        item.id === sheet.id ? { ...item, merges: remaining } : item,
      ),
    }))
  }, [mergesSupported, mutate, resetEditSession])

  const setSelectionSize = React.useCallback(
    (kind: 'colWidth' | 'rowHeight', value: number) => {
      if (!sizesSupported) return
      const current = stateRef.current
      const sheet = activeSheetOf(current)
      const rectNow = rectOfSelection(selectionRef.current, sheet)
      if (!sheet || !rectNow) return
      const clamped =
        kind === 'colWidth'
          ? Math.min(400, Math.max(40, Math.round(value)))
          : Math.min(300, Math.max(20, Math.round(value)))
      if (!Number.isFinite(clamped)) return
      const startCol = sheet.startCol
      const startRow = sheet.startRow
      if (kind === 'colWidth') {
        const changed = Array.from({ length: rectNow.c2 - rectNow.c1 + 1 }, (_, i) => {
          const col = startCol + rectNow.c1 + i
          return { col, previous: sheet.colWidths[col] ?? 96 }
        }).some(({ previous }) => previous !== clamped)
        if (!changed) return
        mutate((state) => ({
          ...state,
          sheets: state.sheets.map((item) => {
            if (item.id !== sheet.id) return item
            const colWidths = { ...item.colWidths }
            for (let col = startCol + rectNow.c1; col <= startCol + rectNow.c2; col += 1) {
              colWidths[col] = clamped
            }
            return { ...item, colWidths }
          }),
        }))
      } else {
        const changed = Array.from({ length: rectNow.r2 - rectNow.r1 + 1 }, (_, i) => {
          const row = startRow + rectNow.r1 + i + 1
          return { row, previous: sheet.rowHeights[row] ?? 32 }
        }).some(({ previous }) => previous !== clamped)
        if (!changed) return
        mutate((state) => ({
          ...state,
          sheets: state.sheets.map((item) => {
            if (item.id !== sheet.id) return item
            const rowHeights = { ...item.rowHeights }
            for (let row = startRow + rectNow.r1 + 1; row <= startRow + rectNow.r2 + 1; row += 1) {
              rowHeights[row] = clamped
            }
            return { ...item, rowHeights }
          }),
        }))
      }
    },
    [mutate, sizesSupported],
  )

  const addRow = React.useCallback(() => {
    const sheet = activeSheetOf(stateRef.current)
    if (!sheet) return
    const colCount = sheet.rows[0]?.length ?? 0
    if (sheet.rows.length >= SPREADSHEET_MAX_EDIT_ROWS) {
      toast.error(t('maxRows', { count: SPREADSHEET_MAX_EDIT_ROWS }))
      return
    }
    resetEditSession()
    mutate((current) => ({
      ...current,
      sheets: current.sheets.map((item) =>
        item.id === sheet.id
          ? {
              ...item,
              rows: [...item.rows, new Array<string>(colCount).fill('')],
              raws: [...item.raws, new Array<string>(colCount).fill('')],
            }
          : item,
      ),
    }))
  }, [mutate, resetEditSession])

  const addColumn = React.useCallback(() => {
    const sheet = activeSheetOf(stateRef.current)
    if (!sheet) return
    const colCount = sheet.rows[0]?.length ?? 0
    if (colCount >= SPREADSHEET_MAX_EDIT_COLS) {
      toast.error(t('maxCols', { count: SPREADSHEET_MAX_EDIT_COLS }))
      return
    }
    resetEditSession()
    mutate((current) => ({
      ...current,
      sheets: current.sheets.map((item) =>
        item.id === sheet.id
          ? {
              ...item,
              rows: item.rows.map((row) => [...row, '']),
              raws: item.raws.map((row) => [...row, '']),
            }
          : item,
      ),
    }))
  }, [mutate, resetEditSession])

  const insertRowAtSelection = React.useCallback(() => {
    const sheet = activeSheetOf(stateRef.current)
    const point = selectionRef.current?.anchor
    if (!sheet || !point) {
      toast.error(t('selectInsertRow'))
      return
    }
    if (sheet.truncated) {
      toast.error(t('insertRowUnsupported'))
      return
    }
    const next = insertSpreadsheetRow(sheet, point.row)
    if (!next) {
      toast.error(t('maxRows', { count: SPREADSHEET_MAX_EDIT_ROWS }))
      return
    }
    resetEditSession()
    mutate((current) => ({
      ...current,
      sheets: current.sheets.map((item) => (item.id === sheet.id ? next : item)),
    }))
    const nextSelection = { anchor: point, focus: point }
    selectionRef.current = nextSelection
    setSelection(nextSelection)
  }, [mutate, resetEditSession])

  const deleteRowAtSelection = React.useCallback(() => {
    const sheet = activeSheetOf(stateRef.current)
    const point = selectionRef.current?.anchor
    if (!sheet || !point) {
      toast.error(t('selectDeleteRow'))
      return
    }
    if (sheet.truncated) {
      toast.error(t('deleteRowUnsupported'))
      return
    }
    const next = deleteSpreadsheetRow(sheet, point.row)
    if (!next) {
      toast.error(t('keepOneRow'))
      return
    }
    resetEditSession()
    mutate((current) => ({
      ...current,
      sheets: current.sheets.map((item) => (item.id === sheet.id ? next : item)),
    }))
    const col = Math.min(point.col, Math.max(0, (next.rows[0]?.length ?? 1) - 1))
    const nextSelection = {
      anchor: { row: Math.min(point.row, next.rows.length - 1), col },
      focus: { row: Math.min(point.row, next.rows.length - 1), col },
    }
    selectionRef.current = nextSelection
    setSelection(nextSelection)
  }, [mutate, resetEditSession])

  const insertColumnAtSelection = React.useCallback(() => {
    const sheet = activeSheetOf(stateRef.current)
    const point = selectionRef.current?.anchor
    if (!sheet || !point) {
      toast.error(t('selectInsertCol'))
      return
    }
    if (sheet.truncated) {
      toast.error(t('insertColUnsupported'))
      return
    }
    const next = insertSpreadsheetColumn(sheet, point.col)
    if (!next) {
      toast.error(t('maxCols', { count: SPREADSHEET_MAX_EDIT_COLS }))
      return
    }
    resetEditSession()
    mutate((current) => ({
      ...current,
      sheets: current.sheets.map((item) => (item.id === sheet.id ? next : item)),
    }))
    const nextSelection = { anchor: point, focus: point }
    selectionRef.current = nextSelection
    setSelection(nextSelection)
  }, [mutate, resetEditSession])

  const deleteColumnAtSelection = React.useCallback(() => {
    const sheet = activeSheetOf(stateRef.current)
    const point = selectionRef.current?.anchor
    if (!sheet || !point) {
      toast.error(t('selectDeleteCol'))
      return
    }
    if (sheet.truncated) {
      toast.error(t('deleteColUnsupported'))
      return
    }
    const next = deleteSpreadsheetColumn(sheet, point.col)
    if (!next) {
      toast.error(t('keepOneCol'))
      return
    }
    resetEditSession()
    mutate((current) => ({
      ...current,
      sheets: current.sheets.map((item) => (item.id === sheet.id ? next : item)),
    }))
    const col = Math.min(point.col, Math.max(0, (next.rows[0]?.length ?? 1) - 1))
    const row = Math.min(point.row, next.rows.length - 1)
    const nextSelection = { anchor: { row, col }, focus: { row, col } }
    selectionRef.current = nextSelection
    setSelection(nextSelection)
  }, [mutate, resetEditSession])

  const autoFitColumnWidths = React.useCallback(() => {
    const sheet = activeSheetOf(stateRef.current)
    if (!sheet) return
    resetEditSession()
    const colWidths = computeAutoFitColumnWidths(sheet)
    mutate((current) => ({
      ...current,
      sheets: current.sheets.map((item) => (item.id === sheet.id ? { ...item, colWidths } : item)),
    }))
  }, [mutate, resetEditSession])

  const autoFitRowHeights = React.useCallback(() => {
    const sheet = activeSheetOf(stateRef.current)
    if (!sheet) return
    resetEditSession()
    const rowHeights = computeAutoFitRowHeights(sheet)
    mutate((current) => ({
      ...current,
      sheets: current.sheets.map((item) => (item.id === sheet.id ? { ...item, rowHeights } : item)),
    }))
  }, [mutate, resetEditSession])

  const setFrozenPanes = React.useCallback(
    (nextRows: number, nextCols: number) => {
      const sheet = activeSheetOf(stateRef.current)
      if (!sheet || !sizesSupported) return
      resetEditSession()
      mutate((current) => ({
        ...current,
        sheets: current.sheets.map((item) =>
          item.id === sheet.id ? { ...item, frozenRows: nextRows, frozenCols: nextCols } : item,
        ),
      }))
    },
    [mutate, resetEditSession, sizesSupported],
  )

  const toggleAutoFilter = React.useCallback(() => {
    const sheet = activeSheetOf(stateRef.current)
    if (!sheet || !sizesSupported) return
    resetEditSession()
    setFilterPopoverCol(null)
    if (sheet.autoFilter) {
      setFilterCriteria({ sheetId: sheet.id, columns: {} })
      mutate((current) => ({
        ...current,
        sheets: current.sheets.map((item) =>
          item.id === sheet.id ? { ...item, autoFilter: undefined } : item,
        ),
      }))
      return
    }
    const range = spreadsheetAutoFilterRange(sheet)
    if (!range) {
      toast.error(t('filterNeedsData'))
      return
    }
    setFilterCriteria({ sheetId: sheet.id, columns: {} })
    mutate((current) => ({
      ...current,
      sheets: current.sheets.map((item) =>
        item.id === sheet.id ? { ...item, autoFilter: range } : item,
      ),
    }))
  }, [mutate, resetEditSession, sizesSupported])

  const applyStylePatchFromSelection = React.useCallback(
    (patch: XlsxStylePatch) => applyStyle(patch),
    [applyStyle],
  )

  const undo = React.useCallback(() => {
    const h = historyRef.current
    const previous = h.past[h.past.length - 1]
    if (!previous) return
    const current = stateRef.current
    updateHistory({
      past: h.past.slice(0, -1),
      future: [cloneWorkbookState(current), ...h.future].slice(0, 50),
    })
    updateWorkbookState(previous)
    setSelection(null)
    resetEditSession()
    findCursorRef.current = null
  }, [resetEditSession, updateHistory, updateWorkbookState])

  const redo = React.useCallback(() => {
    const h = historyRef.current
    const next = h.future[0]
    if (!next) return
    const current = stateRef.current
    updateHistory({
      past: [...h.past.slice(-49), cloneWorkbookState(current)],
      future: h.future.slice(1),
    })
    updateWorkbookState(next)
    setSelection(null)
    resetEditSession()
    findCursorRef.current = null
  }, [resetEditSession, updateHistory, updateWorkbookState])

  const startRename = React.useCallback(
    (sheet: SpreadsheetSheetModel) => {
      if (!sheetsSupported) return
      cancelRenameRef.current = false
      renamingIdRef.current = sheet.id
      setRenamingId(sheet.id)
      setRenameValue(sheet.name)
    },
    [sheetsSupported],
  )

  const commitRename = React.useCallback(() => {
    const currentRenamingId = renamingIdRef.current
    if (!currentRenamingId) return
    renamingIdRef.current = null
    if (cancelRenameRef.current) {
      cancelRenameRef.current = false
      setRenamingId(null)
      return
    }
    const target = workbookState.sheets.find((sheet) => sheet.id === currentRenamingId)
    const nextName = renameValue.trim()
    setRenamingId(null)
    if (!target || nextName === target.name) return
    if (!nextName || nextName.length > 31 || /[\\/?*[\]:]/.test(nextName)) {
      toast.error(t('sheetNameInvalid'))
      return
    }
    const duplicate = workbookState.sheets.some(
      (sheet) => sheet.id !== target.id && sheet.name.toLowerCase() === nextName.toLowerCase(),
    )
    if (duplicate) {
      toast.error(t('sheetNameDuplicate'))
      return
    }
    resetEditSession()
    mutate((current) => ({
      ...current,
      sheets: current.sheets.map((sheet) =>
        sheet.id === target.id ? { ...sheet, name: nextName } : sheet,
      ),
    }))
  }, [mutate, renameValue, resetEditSession, workbookState.sheets])

  const addSheet = React.useCallback(() => {
    if (!sheetsSupported) return
    resetEditSession()
    mutate((current) => {
      const names = new Set(current.sheets.map((sheet) => sheet.name.toLowerCase()))
      let index = current.sheets.length + 1
      let candidate = `Sheet${index}`
      while (names.has(candidate.toLowerCase())) {
        index += 1
        candidate = `Sheet${index}`
      }
      const blank = createBlankSpreadsheetSheet(candidate)
      return {
        sheets: [...current.sheets, blank],
        activeId: blank.id,
      }
    })
    setSelection(null)
    findCursorRef.current = null
  }, [mutate, resetEditSession, sheetsSupported])

  const deleteSheet = React.useCallback(
    (sheetId: string) => {
      if (!sheetsSupported) return
      const current = stateRef.current
      if (current.sheets.length <= 1) {
        toast.error(t('keepOneSheet'))
        return
      }
      resetEditSession()
      mutate((state) => {
        const remaining = state.sheets.filter((sheet) => sheet.id !== sheetId)
        return {
          sheets: remaining,
          activeId: state.activeId === sheetId ? remaining[0]!.id : state.activeId,
        }
      })
      setSelection(null)
      findCursorRef.current = null
    },
    [mutate, resetEditSession, sheetsSupported],
  )

  const duplicateSheet = React.useCallback(
    (sheetId: string) => {
      if (!sheetsSupported) return
      const source = stateRef.current.sheets.find((sheet) => sheet.id === sheetId)
      if (!source) return
      resetEditSession()
      mutate((current) => {
        const names = new Set(current.sheets.map((sheet) => sheet.name.toLowerCase()))
        const suffix = t('sheetCopySuffix')
        let index = 1
        let candidate = ''
        do {
          const tail = index === 1 ? suffix : `${suffix}${index}`
          candidate = `${source.name.slice(0, Math.max(1, 31 - tail.length))}${tail}`
          index += 1
        } while (names.has(candidate.toLowerCase()))
        const copy: SpreadsheetSheetModel = {
          ...source,
          id: nextSheetId(),
          name: candidate,
          originalName: undefined,
          rows: source.rows.map((row) => [...row]),
          raws: source.raws.map((row) => [...row]),
          styles: { ...source.styles },
          merges: [...source.merges],
          colWidths: { ...source.colWidths },
          rowHeights: { ...source.rowHeights },
          hidden: undefined,
          hiddenRows: source.hiddenRows ? [...source.hiddenRows] : undefined,
          hiddenCols: source.hiddenCols ? [...source.hiddenCols] : undefined,
          conditionalFormats: source.conditionalFormats
            ? source.conditionalFormats.map((rule) => ({ ...rule }))
            : undefined,
          dataValidations: source.dataValidations
            ? source.dataValidations.map((rule) => ({ ...rule }))
            : undefined,
          sparklines: source.sparklines
            ? source.sparklines.map((rule) => ({ ...rule }))
            : undefined,
        }
        const position = current.sheets.findIndex((sheet) => sheet.id === sheetId)
        const sheets = [...current.sheets]
        sheets.splice(position + 1, 0, copy)
        return { sheets, activeId: copy.id }
      })
      setSelection(null)
      findCursorRef.current = null
    },
    [mutate, resetEditSession, sheetsSupported, t],
  )

  const toggleSheetHidden = React.useCallback(
    (sheetId: string) => {
      if (!sheetsSupported) return
      const current = stateRef.current
      const target = current.sheets.find((sheet) => sheet.id === sheetId)
      if (!target) return
      const nextHidden = !target.hidden
      if (
        nextHidden &&
        current.sheets.filter((sheet) => sheet.id !== sheetId && !sheet.hidden).length === 0
      ) {
        toast.error(t('cannotHideLastSheet'))
        return
      }
      resetEditSession()
      mutate((state) => {
        const sheets = state.sheets.map((sheet) => {
          if (sheet.id !== sheetId) return sheet
          if (nextHidden) return { ...sheet, hidden: true }
          const next = { ...sheet }
          delete next.hidden
          return next
        })
        const activeId =
          nextHidden && state.activeId === sheetId
            ? (sheets.find((sheet) => !sheet.hidden)?.id ?? state.activeId)
            : state.activeId
        return { ...state, sheets, activeId }
      })
      if (nextHidden && current.activeId === sheetId) {
        setSelection(null)
        findCursorRef.current = null
      }
    },
    [mutate, resetEditSession, sheetsSupported, t],
  )

  const moveSheet = React.useCallback(
    (sheetId: string, delta: number) => {
      if (!sheetsSupported) return
      const current = stateRef.current
      const from = current.sheets.findIndex((sheet) => sheet.id === sheetId)
      const to = from + delta
      if (from < 0 || to < 0 || to >= current.sheets.length) return
      resetEditSession()
      mutate((state) => {
        const sheets = [...state.sheets]
        const [moved] = sheets.splice(from, 1)
        if (!moved) return state
        sheets.splice(to, 0, moved)
        return { ...state, sheets }
      })
    },
    [mutate, resetEditSession, sheetsSupported],
  )

  const switchSheet = React.useCallback(
    (sheetId: string) => {
      resetEditSession()
      mutate(
        (current) => (current.activeId === sheetId ? current : { ...current, activeId: sheetId }),
        {
          record: false,
        },
      )
      setSelection(null)
      findCursorRef.current = null
    },
    [mutate, resetEditSession],
  )

  const clearSelectionValues = React.useCallback(() => {
    const sheet = activeSheetOf(stateRef.current)
    const rectNow = rectOfSelection(selectionRef.current, sheet)
    if (!sheet || !rectNow) return
    resetEditSession()
    mutate((current) => ({
      ...current,
      sheets: current.sheets.map((item) => {
        if (item.id !== sheet.id) return item
        const rows = item.rows.map((row, r) =>
          r >= rectNow.r1 && r <= rectNow.r2
            ? row.map((value, c) => (c >= rectNow.c1 && c <= rectNow.c2 ? '' : value))
            : row,
        )
        const raws = item.raws.map((row, r) =>
          r >= rectNow.r1 && r <= rectNow.r2
            ? row.map((value, c) => (c >= rectNow.c1 && c <= rectNow.c2 ? '' : value))
            : row,
        )
        return { ...item, rows, raws }
      }),
    }))
  }, [mutate, resetEditSession])

  const applySortByKeys = React.useCallback(
    (keys: readonly { col: number; descending: boolean }[]): boolean => {
      const sheet = activeSheetOf(stateRef.current)
      const rectNow = rectOfSelection(selectionRef.current, sheet)
      const primary = keys[0]
      if (!sheet || !rectNow || !primary) {
        toast.error(t('selectSortRange'))
        return false
      }
      const sortCol = primary.col
      let rowStart = rectNow.r1
      let rowEnd = rectNow.r2
      if (rowStart === rowEnd) {
        rowStart = 0
        rowEnd = sheet.raws.length - 1
        while (rowEnd > rowStart && (sheet.raws[rowEnd]?.[sortCol] ?? '') === '') rowEnd -= 1
      }
      if (rowEnd <= rowStart) {
        toast.error(t('sortNoData'))
        return false
      }
      const blocked = sheet.merges.some((merge) => {
        const start = parseCellRefAbs(merge.split(':')[0] ?? '')
        const end = parseCellRefAbs(merge.split(':')[1] ?? '')
        if (!start || !end) return false
        const r1 = Math.min(start.row, end.row) - 1 - sheet.startRow
        const r2 = Math.max(start.row, end.row) - 1 - sheet.startRow
        return r1 <= rowEnd && r2 >= rowStart
      })
      if (blocked) {
        toast.error(t('sortMerged'))
        return false
      }
      resetEditSession()
      mutate((current) => ({
        ...current,
        sheets: current.sheets.map((item) => {
          if (item.id !== sheet.id) return item
          const indexes = Array.from({ length: rowEnd - rowStart + 1 }, (_, i) => rowStart + i)
          indexes.sort((a, b) => {
            for (const key of keys) {
              const diff = compareSortText(
                item.raws[a]?.[key.col] ?? '',
                item.raws[b]?.[key.col] ?? '',
                key.descending,
              )
              if (diff !== 0) return diff
            }
            return 0
          })
          const rows = [...item.rows]
          const raws = [...item.raws]
          for (let i = 0; i < indexes.length; i += 1) {
            rows[rowStart + i] = item.rows[indexes[i]!] ?? []
            raws[rowStart + i] = item.raws[indexes[i]!] ?? []
          }
          const colCount = item.rows[0]?.length ?? 0
          const nextStyles: Record<string, SpreadsheetCellStyle> = { ...item.styles }
          for (let r = rowStart; r <= rowEnd; r += 1) {
            for (let c = 0; c < colCount; c += 1) {
              delete nextStyles[cellRefAt(item, r, c)]
            }
          }
          for (let i = 0; i < indexes.length; i += 1) {
            const sourceRow = indexes[i]!
            const destRow = rowStart + i
            for (let c = 0; c < colCount; c += 1) {
              const style = item.styles[cellRefAt(item, sourceRow, c)]
              if (style) nextStyles[cellRefAt(item, destRow, c)] = style
            }
          }
          return { ...item, rows, raws, styles: nextStyles }
        }),
      }))
      return true
    },
    [mutate, resetEditSession],
  )

  const sortActiveSelection = React.useCallback(
    (descending: boolean) => {
      const sheet = activeSheetOf(stateRef.current)
      const rectNow = rectOfSelection(selectionRef.current, sheet)
      const sortCol = rectNow?.c1 ?? 0
      applySortByKeys([{ col: sortCol, descending }])
    },
    [applySortByKeys],
  )

  const findNext = React.useCallback(() => {
    const sheet = activeSheetOf(stateRef.current)
    const needle = findText.trim().toLowerCase()
    if (!sheet) return
    if (!needle) {
      toast.error(t('enterFindText'))
      return
    }
    const colCount = sheet.rows[0]?.length ?? 0
    const cursor = findCursorRef.current
    const startIndex = cursor ? cursor.row * colCount + cursor.col + 1 : 0
    const total = sheet.raws.length * colCount
    for (let offset = 0; offset < total; offset += 1) {
      const index = (startIndex + offset) % total
      const r = Math.floor(index / colCount)
      const c = index % colCount
      const text = String(sheet.rows[r]?.[c] ?? '').toLowerCase()
      const raw = String(sheet.raws[r]?.[c] ?? '').toLowerCase()
      if (text.includes(needle) || raw.includes(needle)) {
        findCursorRef.current = { row: r, col: c }
        setSelection({ anchor: { row: r, col: c }, focus: { row: r, col: c } })
        scrollToCell(sheet.id, cellRefAt(sheet, r, c))
        return
      }
    }
    toast.error(t('notFound', { text: findText }))
  }, [findText, scrollToCell])

  const replaceAll = React.useCallback(() => {
    const sheet = activeSheetOf(stateRef.current)
    const needle = findText
    if (!sheet) return
    if (!needle) {
      toast.error(t('enterFindText'))
      return
    }
    let count = 0
    resetEditSession()
    mutate((current) => ({
      ...current,
      sheets: current.sheets.map((item) => {
        if (item.id !== sheet.id) return item
        const rows: string[][] = []
        const raws: string[][] = []
        for (let r = 0; r < item.raws.length; r += 1) {
          const rawRow = item.raws[r] ?? []
          const nextRaws: string[] = []
          const nextRows: string[] = []
          for (let c = 0; c < rawRow.length; c += 1) {
            const rawValue = rawRow[c] ?? ''
            const displayValue = item.rows[r]?.[c] ?? ''
            const nextRaw = rawValue.replaceAll(needle, replaceText)
            const nextDisplay = displayValue.replaceAll(needle, replaceText)
            if (nextRaw !== rawValue || nextDisplay !== displayValue) count += 1
            nextRaws.push(nextRaw)
            nextRows.push(nextDisplay)
          }
          raws.push(nextRaws)
          rows.push(nextRows)
        }
        return { ...item, rows, raws }
      }),
    }))
    if (count > 0) toast.success(t('replacedCells', { count }))
    else toast.error(t('notFound', { text: needle }))
  }, [findText, mutate, replaceText, resetEditSession])

  const handleCopy = React.useCallback((event: React.ClipboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return
    const sheet = activeSheetOf(stateRef.current)
    const rectNow = rectOfSelection(selectionRef.current, sheet)
    if (!sheet || !rectNow) return
    const lines: string[] = []
    for (let r = rectNow.r1; r <= rectNow.r2; r += 1) {
      const cells: string[] = []
      for (let c = rectNow.c1; c <= rectNow.c2; c += 1) {
        cells.push(escapeClipboardCell(String(sheet.rows[r]?.[c] ?? ''), '\t'))
      }
      lines.push(cells.join('\t'))
    }
    event.preventDefault()
    event.clipboardData.setData('text/plain', lines.join('\n'))
  }, [])

  const pasteTableAtSelection = React.useCallback(
    (text: string) => {
      const sheet = activeSheetOf(stateRef.current)
      const point = selectionRef.current?.anchor
      if (!sheet || !point || !text) return
      const parsed = parseClipboardTable(text, '\t')
      if (parsed.length === 0) return
      const pastedCols = parsed.reduce((max, row) => Math.max(max, row.length), 0)
      if (pastedCols === 0) return
      resetEditSession()
      mutate((current) => ({
        ...current,
        sheets: current.sheets.map((item) => {
          if (item.id !== sheet.id) return item
          const oldCols = item.rows[0]?.length ?? 0
          const neededCols = Math.min(
            SPREADSHEET_MAX_EDIT_COLS,
            Math.max(oldCols, point.col + pastedCols),
          )
          const neededRows = Math.min(
            SPREADSHEET_MAX_EDIT_ROWS,
            Math.max(item.rows.length, point.row + parsed.length),
          )
          const rows: string[][] = []
          const raws: string[][] = []
          for (let r = 0; r < neededRows; r += 1) {
            const baseRow = item.rows[r] ?? []
            const baseRaw = item.raws[r] ?? []
            rows.push(Array.from({ length: neededCols }, (_, c) => baseRow[c] ?? ''))
            raws.push(Array.from({ length: neededCols }, (_, c) => baseRaw[c] ?? ''))
          }
          for (let r = 0; r < parsed.length; r += 1) {
            const destRow = point.row + r
            if (destRow >= neededRows) break
            const sourceRow = parsed[r] ?? []
            for (let c = 0; c < sourceRow.length; c += 1) {
              const destCol = point.col + c
              if (destCol >= neededCols) break
              const raw = sourceRow[c] ?? ''
              const style =
                item.styles[
                  `${xlsxColumnRef(item.startCol + destCol)}${item.startRow + destRow + 1}`
                ]
              raws[destRow]![destCol] = raw
              rows[destRow]![destCol] = displayValueFromRaw(raw, style)
            }
          }
          return { ...item, rows, raws }
        }),
      }))
    },
    [mutate, resetEditSession],
  )

  const handlePaste = React.useCallback(
    (event: React.ClipboardEvent<HTMLDivElement>) => {
      const target = event.target as HTMLElement
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return
      const text = event.clipboardData.getData('text/plain')
      if (!text) return
      event.preventDefault()
      pasteTableAtSelection(text)
    },
    [pasteTableAtSelection],
  )

  const handleRootKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.nativeEvent.isComposing) return
      const mod = event.metaKey || event.ctrlKey
      const key = event.key.toLowerCase()
      if (mod && key === 'z') {
        event.preventDefault()
        if (event.shiftKey) redo()
        else undo()
        return
      }
      if (mod && key === 'y') {
        event.preventDefault()
        redo()
        return
      }
      const target = event.target as HTMLElement
      const typing =
        target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT'
      if (typing) return
      if (!selectionRef.current) return
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        moveFocus(1, 0, event.shiftKey)
      } else if (event.key === 'ArrowUp') {
        event.preventDefault()
        moveFocus(-1, 0, event.shiftKey)
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        moveFocus(0, -1, event.shiftKey)
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        moveFocus(0, 1, event.shiftKey)
      } else if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault()
        clearSelectionValues()
      }
    },
    [clearSelectionValues, moveFocus, redo, undo],
  )

  const selectionAbsRange = (): { sheet: SpreadsheetSheetModel; range: string } | null => {
    const sheet = activeSheetOf(stateRef.current)
    const rectNow = rectOfSelection(selectionRef.current, sheet)
    if (!sheet || !rectNow) return null
    const start = cellRefAt(sheet, rectNow.r1, rectNow.c1)
    const end = cellRefAt(sheet, rectNow.r2, rectNow.c2)
    return { sheet, range: start === end ? start : `${start}:${end}` }
  }

  const toggleHiddenSelection = (kind: 'row' | 'col'): void => {
    if (!sizesSupported) return
    const current = stateRef.current
    const sheet = activeSheetOf(current)
    const rectNow = rectOfSelection(selectionRef.current, sheet)
    if (!sheet || !rectNow) {
      toast.error(t('selectStyleCells'))
      return
    }
    resetEditSession()
    if (kind === 'row') {
      const absRows = Array.from(
        { length: rectNow.r2 - rectNow.r1 + 1 },
        (_, i) => sheet.startRow + rectNow.r1 + i + 1,
      )
      const hidden = new Set(sheet.hiddenRows ?? [])
      const allHidden = absRows.every((row) => hidden.has(row))
      for (const row of absRows) {
        if (allHidden) hidden.delete(row)
        else hidden.add(row)
      }
      if (!allHidden && hidden.size >= sheet.rows.length) {
        toast.error(t('cannotHideAllRows'))
        return
      }
      const hiddenRows = [...hidden].sort((a, b) => a - b)
      mutate((state) => ({
        ...state,
        sheets: state.sheets.map((item) => (item.id === sheet.id ? { ...item, hiddenRows } : item)),
      }))
    } else {
      const absCols = Array.from(
        { length: rectNow.c2 - rectNow.c1 + 1 },
        (_, i) => sheet.startCol + rectNow.c1 + i,
      )
      const hidden = new Set(sheet.hiddenCols ?? [])
      const allHidden = absCols.every((col) => hidden.has(col))
      for (const col of absCols) {
        if (allHidden) hidden.delete(col)
        else hidden.add(col)
      }
      const totalCols = sheet.rows[0]?.length ?? 0
      if (!allHidden && hidden.size >= totalCols) {
        toast.error(t('cannotHideAllCols'))
        return
      }
      const hiddenCols = [...hidden].sort((a, b) => a - b)
      mutate((state) => ({
        ...state,
        sheets: state.sheets.map((item) => (item.id === sheet.id ? { ...item, hiddenCols } : item)),
      }))
    }
  }

  const toggleSheetProtection = (): void => {
    if (!sizesSupported) return
    const sheet = activeSheetOf(stateRef.current)
    if (!sheet) return
    resetEditSession()
    mutate((state) => ({
      ...state,
      sheets: state.sheets.map((item) =>
        item.id === sheet.id ? { ...item, protected: !item.protected } : item,
      ),
    }))
  }

  const setSheetTabColor = (sheetId: string, color: string): void => {
    if (!sizesSupported) return
    const sheet = stateRef.current.sheets.find((item) => item.id === sheetId)
    if (!sheet) return
    if (!color) {
      if (!sheet.tabColor) return
    } else if (sheet.tabColor === color) {
      return
    }
    resetEditSession()
    mutate((state) => ({
      ...state,
      sheets: state.sheets.map((item) => {
        if (item.id !== sheetId) return item
        if (color) return { ...item, tabColor: color }
        const next = { ...item }
        delete next.tabColor
        return next
      }),
    }))
  }

  const applyConditionalRule = (): void => {
    if (!sizesSupported) {
      toast.error(t('styleUnsupported'))
      return
    }
    const target = selectionAbsRange()
    if (!target) {
      toast.error(t('selectStyleCells'))
      return
    }
    const value = condValue.trim()
    const value2 = condValue2.trim()
    if (condKind !== 'duplicate' && !value) {
      toast.error(t('condValueRequired'))
      return
    }
    if (condKind === 'between' && !value2) {
      toast.error(t('condValueRequired'))
      return
    }
    const rule: XlsxConditionalRule = {
      range: target.range,
      kind: condKind,
      ...(condKind !== 'duplicate' ? { value } : {}),
      ...(condKind === 'between' ? { value2 } : {}),
      fill: condFill,
      color: condColor,
    }
    resetEditSession()
    mutate((state) => ({
      ...state,
      sheets: state.sheets.map((item) =>
        item.id === target.sheet.id
          ? { ...item, conditionalFormats: [...(item.conditionalFormats ?? []), rule] }
          : item,
      ),
    }))
  }

  const clearConditionalRules = (): void => {
    if (!sizesSupported) return
    const sheet = activeSheetOf(stateRef.current)
    if (!sheet || (sheet.conditionalFormats?.length ?? 0) === 0) return
    resetEditSession()
    mutate((state) => ({
      ...state,
      sheets: state.sheets.map((item) =>
        item.id === sheet.id ? { ...item, conditionalFormats: [] } : item,
      ),
    }))
  }

  const openSparklinePanel = (): void => {
    if (featurePanel === 'sparkline') {
      setFeaturePanel(null)
      return
    }
    const sheet = activeSheetOf(stateRef.current)
    const rectNow = sheet ? rectOfSelection(selectionRef.current, sheet) : null
    if (sheet && rectNow) {
      setSparklineTarget(cellRefAt(sheet, rectNow.r1, rectNow.c2 + 1))
    }
    setFeaturePanel('sparkline')
  }

  const applySparkline = (): void => {
    if (!sizesSupported) {
      toast.error(t('styleUnsupported'))
      return
    }
    const target = selectionAbsRange()
    if (!target) {
      toast.error(t('selectStyleCells'))
      return
    }
    const cell = sparklineTarget.trim().toUpperCase().replace(/\$/g, '')
    if (!/^[A-Z]{1,3}[1-9]\d*$/.test(cell)) {
      toast.error(t('sparklineTargetInvalid'))
      return
    }
    const rule: XlsxSparklineRule = {
      range: target.range,
      target: cell,
      type: sparklineType,
      color: sparklineColor,
    }
    resetEditSession()
    mutate((state) => ({
      ...state,
      sheets: state.sheets.map((item) =>
        item.id === target.sheet.id
          ? { ...item, sparklines: [...(item.sparklines ?? []), rule] }
          : item,
      ),
    }))
  }

  const clearSparklines = (): void => {
    if (!sizesSupported) return
    const sheet = activeSheetOf(stateRef.current)
    if (!sheet || (sheet.sparklines?.length ?? 0) === 0) return
    resetEditSession()
    mutate((state) => ({
      ...state,
      sheets: state.sheets.map((item) =>
        item.id === sheet.id ? { ...item, sparklines: [] } : item,
      ),
    }))
  }

  const applyValidationRule = (): void => {
    if (!sizesSupported) {
      toast.error(t('styleUnsupported'))
      return
    }
    const target = selectionAbsRange()
    if (!target) {
      toast.error(t('selectStyleCells'))
      return
    }
    const formula1 = validationFormula1.trim()
    const formula2 = validationFormula2.trim()
    if (!formula1) {
      toast.error(t('validationFormulaRequired'))
      return
    }
    const needsTwo =
      validationType !== 'list' &&
      validationType !== 'custom' &&
      (validationOperator === 'between' || validationOperator === 'notBetween')
    if (needsTwo && !formula2) {
      toast.error(t('validationFormulaRequired'))
      return
    }
    const rule: XlsxDataValidationRule = {
      range: target.range,
      type: validationType,
      ...(validationType === 'list' || validationType === 'custom'
        ? {}
        : { operator: validationOperator }),
      formula1,
      ...(needsTwo ? { formula2 } : {}),
      ...(validationPrompt.trim() ? { prompt: validationPrompt.trim() } : {}),
      ...(validationErrorStyle !== 'stop' ? { errorStyle: validationErrorStyle } : {}),
      ...(validationAllowBlank ? {} : { allowBlank: false }),
    }
    resetEditSession()
    mutate((state) => ({
      ...state,
      sheets: state.sheets.map((item) =>
        item.id === target.sheet.id
          ? { ...item, dataValidations: [...(item.dataValidations ?? []), rule] }
          : item,
      ),
    }))
  }

  const clearValidationRules = (): void => {
    if (!sizesSupported) return
    const sheet = activeSheetOf(stateRef.current)
    if (!sheet || (sheet.dataValidations?.length ?? 0) === 0) return
    resetEditSession()
    mutate((state) => ({
      ...state,
      sheets: state.sheets.map((item) =>
        item.id === sheet.id ? { ...item, dataValidations: [] } : item,
      ),
    }))
  }

  const handleFormatPainter = (): void => {
    if (!stylesSupported) {
      toast.error(t('styleUnsupported'))
      return
    }
    const target = selectionAbsRange()
    if (!target) {
      toast.error(t('selectStyleCells'))
      return
    }
    if (!formatPainter) {
      const sheet = activeSheetOf(stateRef.current)
      const point = selectionRef.current?.anchor
      if (!sheet || !point) return
      const style = sheet.styles[cellRefAt(sheet, point.row, point.col)]
      if (!style || Object.keys(style).length === 0) {
        toast.error(t('painterEmpty'))
        return
      }
      setFormatPainter(style)
      toast.success(t('painterCopied'))
      return
    }
    const cleared = mergeStylePatch(undefined, CLEAR_FORMAT_PATCH)
    const painted = mergeStylePatch(cleared, formatPainter as XlsxStylePatch)
    const rectNow = rectOfSelection(selectionRef.current, target.sheet)
    if (!rectNow) return
    resetEditSession()
    mutate((state) => ({
      ...state,
      sheets: state.sheets.map((item) => {
        if (item.id !== target.sheet.id) return item
        const styles = { ...item.styles }
        for (let r = rectNow.r1; r <= rectNow.r2; r += 1) {
          for (let c = rectNow.c1; c <= rectNow.c2; c += 1) {
            const ref = cellRefAt(item, r, c)
            if (Object.keys(painted).length === 0) delete styles[ref]
            else styles[ref] = { ...painted }
          }
        }
        return { ...item, styles }
      }),
    }))
    setFormatPainter(null)
  }

  const fillSelectionSeries = (direction: 'down' | 'right'): void => {
    const sheet = activeSheetOf(stateRef.current)
    const rectNow = rectOfSelection(selectionRef.current, sheet)
    if (!sheet || !rectNow) {
      toast.error(t('selectStyleCells'))
      return
    }
    if (direction === 'down' ? rectNow.r1 === rectNow.r2 : rectNow.c1 === rectNow.c2) {
      toast.error(direction === 'down' ? t('fillDownNeedsRange') : t('fillRightNeedsRange'))
      return
    }
    resetEditSession()
    const numericPattern = (first: string, second: string): number | null => {
      const a = Number(first.trim())
      const b = Number(second.trim())
      if (first.trim() === '' || second.trim() === '') return null
      if (!Number.isFinite(a) || !Number.isFinite(b)) return null
      return b - a
    }
    mutate((state) => ({
      ...state,
      sheets: state.sheets.map((item) => {
        if (item.id !== sheet.id) return item
        const raws = item.raws.map((row) => [...row])
        const rows = item.rows.map((row) => [...row])
        const writeCell = (r: number, c: number, raw: string): void => {
          while (raws[r] === undefined) raws.push([])
          while (rows[r] === undefined) rows.push([])
          raws[r]![c] = raw
          const ref = cellRefAt(item, r, c)
          rows[r]![c] = displayValueFromRaw(raw, item.styles[ref])
        }
        if (direction === 'down') {
          for (let c = rectNow.c1; c <= rectNow.c2; c += 1) {
            const first = String(item.raws[rectNow.r1]?.[c] ?? '')
            const second = String(item.raws[rectNow.r1 + 1]?.[c] ?? '')
            const step = numericPattern(first, second)
            const base = Number(first.trim())
            for (let r = rectNow.r1 + 1; r <= rectNow.r2; r += 1) {
              const offset = r - rectNow.r1
              const raw =
                step !== null && Number.isFinite(base)
                  ? String(Number((base + step * offset).toFixed(10)))
                  : first
              writeCell(r, c, raw)
            }
          }
        } else {
          for (let r = rectNow.r1; r <= rectNow.r2; r += 1) {
            const first = String(item.raws[r]?.[rectNow.c1] ?? '')
            const second = String(item.raws[r]?.[rectNow.c1 + 1] ?? '')
            const step = numericPattern(first, second)
            const base = Number(first.trim())
            for (let c = rectNow.c1 + 1; c <= rectNow.c2; c += 1) {
              const offset = c - rectNow.c1
              const raw =
                step !== null && Number.isFinite(base)
                  ? String(Number((base + step * offset).toFixed(10)))
                  : first
              writeCell(r, c, raw)
            }
          }
        }
        return { ...item, raws, rows }
      }),
    }))
  }

  const save = async (): Promise<boolean> => {
    if (!originalBytes || saving) return false
    const state = stateRef.current
    if (state.sheets.length === 0) return false
    const structure = collectSheetStructure(state, originRef.current)
    const cellChanges = collectCellChanges(state, originRef.current)
    const styleEdits = stylesSupported ? collectXlsxStyleEdits(state, originRef.current) : []
    const mergeEdits = mergesSupported ? collectMergeEdits(state, originRef.current) : []
    const sizeEdits = sizesSupported ? collectSizeEdits(state, originRef.current) : []
    const featureEdits = sizesSupported ? collectFeatureEdits(state, originRef.current) : []
    const resolvedChartDrafts: XlsxChartDraft[] = []
    const removedCharts: XlsxChartRemoval[] = removedChartDrafts.flatMap((draft) =>
      draft.chartPath && draft.drawingPath && draft.chartRid
        ? [
            {
              chartPath: draft.chartPath,
              drawingPath: draft.drawingPath,
              chartRid: draft.chartRid,
            },
          ]
        : [],
    )
    if (chartsSupported) {
      for (const draft of chartDrafts) {
        const sheet = state.sheets.find((item) => item.id === draft.sheetId)
        if (!sheet) continue
        const range = parseXlsxChartRange(draft.range)
        if (!range) {
          toast.error(t('chartInvalidRange'))
          return false
        }
        const resolved: XlsxChartDraft = {
          ...draft,
          sheetName: sheet.name,
          range: range.normalized,
        }
        const baseline = originalChartDraftsRef.current.get(draft.id)
        if (!baseline || chartDraftChanged(baseline, resolved)) resolvedChartDrafts.push(resolved)
      }
    }
    const hasStructure =
      (structure.rename?.length ?? 0) +
        (structure.add?.length ?? 0) +
        (structure.delete?.length ?? 0) +
        (structure.order?.length ?? 0) +
        Object.keys(structure.hidden ?? {}).length >
      0
    if (
      cellChanges.length === 0 &&
      styleEdits.length === 0 &&
      mergeEdits.length === 0 &&
      sizeEdits.length === 0 &&
      featureEdits.length === 0 &&
      resolvedChartDrafts.length === 0 &&
      removedCharts.length === 0 &&
      !hasStructure &&
      !printSettingsChanged &&
      !nativePivotPending
    ) {
      toast.error(t('noCellChanges'))
      return false
    }
    setSaving(true)
    try {
      let outputBytes: Uint8Array | null = null
      if (ext === 'csv' || ext === 'tsv') {
        const sheet = activeSheetOf(state) ?? state.sheets[0]
        if (!sheet) return false
        outputBytes = serializeDelimitedRows(
          trimDelimitedRows(sheet.raws),
          ext === 'tsv' ? '\t' : ',',
        )
      } else if (ext === 'xlsx') {
        let bytes: Uint8Array | null = originalBytes
        if (hasStructure) {
          const result = await patchXlsxSheetStructure(bytes, structure)
          if (!result.bytes) {
            toast.error(reasonText(result.reason, t))
            return false
          }
          bytes = result.bytes
        }
        if (cellChanges.length > 0) {
          const edits: XlsxCellEdit[] = cellChanges.map(
            (change) =>
              ({
                sheet: change.sheetName,
                ref: change.ref,
                ...change.input,
              }) as XlsxCellEdit,
          )
          const result = await patchXlsxCells(bytes, edits)
          if (!result.bytes) {
            toast.error(reasonText(result.reason, t))
            return false
          }
          bytes = result.bytes
        }
        if (styleEdits.length > 0) {
          const result = await patchXlsxCellStyles(bytes, styleEdits)
          if (!result.bytes) {
            toast.error(reasonText(result.reason, t))
            return false
          }
          bytes = result.bytes
        }
        if (mergeEdits.length > 0) {
          const result = await patchXlsxMerges(bytes, mergeEdits)
          if (!result.bytes) {
            toast.error(reasonText(result.reason, t))
            return false
          }
          bytes = result.bytes
        }
        if (sizeEdits.length > 0) {
          const result = await patchXlsxSheetSizes(bytes, sizeEdits)
          if (!result.bytes) {
            toast.error(reasonText(result.reason, t))
            return false
          }
          bytes = result.bytes
        }
        if (featureEdits.length > 0) {
          const result = await patchXlsxSheetFeatures(bytes, featureEdits)
          if (!result.bytes) {
            toast.error(reasonText(result.reason, t))
            return false
          }
          bytes = result.bytes
        }
        if (resolvedChartDrafts.length > 0 || removedCharts.length > 0) {
          const result = await patchXlsxCharts(bytes, resolvedChartDrafts, removedCharts)
          if (!result.bytes) {
            toast.error(reasonText(result.reason, t))
            return false
          }
          bytes = result.bytes
        }
        if (commentsTouchedRef.current) {
          const result = await patchXlsxComments(bytes, comments)
          if (!result.bytes) {
            toast.error(reasonText(result.reason, t))
            return false
          }
          bytes = result.bytes
        }
        if (printSettingsChanged) {
          const sheetNames = new Set(state.sheets.map((sheet) => sheet.name))
          const edits = Object.entries(printSettings)
            .filter(([sheetName]) => sheetNames.has(sheetName))
            .map(([sheetName, setting]) => ({
              sheetName,
              printArea: setting.printArea,
              repeatTitleRows: setting.repeatTitleRows,
            }))
          const result = await patchXlsxPrintSettings(bytes, edits)
          if (!result.bytes) {
            toast.error(reasonText(result.reason, t))
            return false
          }
          bytes = result.bytes
        }
        // 保存前复用共享层唯一公式引擎重算并把缓存值写回 <v>；失败则回退当前字节，不阻断保存。
        const recalculated = await recalculateXlsxFormulas(bytes)
        if (recalculated.bytes) bytes = recalculated.bytes
        if (nativePivotPending) {
          const pivotSaved = await createXlsxPivotTable(bytes, {
            sourceSheet: nativePivotPending.sourceSheet,
            rowField: nativePivotPending.rowField,
            valueField: nativePivotPending.valueField,
            aggregate: nativePivotPending.aggregate,
            range: nativePivotPending.range,
          })
          if (pivotSaved.bytes) bytes = pivotSaved.bytes
          else toast.error(t('pivotNativeFailed'))
        }
        outputBytes = bytes
      } else {
        const result = await patchSheetJsWorkbook(originalBytes, ext, {
          structure: {
            rename: structure.rename ?? [],
            add: structure.add ?? [],
            delete: structure.delete ?? [],
          },
          cells: cellChanges.map((change) => ({
            sheet: change.sheetName,
            ref: change.ref,
            input: change.input,
          })),
          merges: mergeEdits.map((merge) => ({ sheet: merge.sheet, merges: merge.merges })),
        })
        if (!result) {
          toast.error(t('saveFailedCorrupt'))
          return false
        }
        outputBytes = result
      }
      if (!outputBytes) {
        toast.error(t('saveFailed'))
        return false
      }
      const copy = new Uint8Array(outputBytes.byteLength)
      copy.set(outputBytes)
      const output = new Blob([copy], { type: spreadsheetMimeOf(ext) })
      const outputName = editedSpreadsheetName(name, ext)
      if (!skipDownloadOnSave) {
        downloadBlob(output, outputName, { revokeDelayMs: 30_000 })
        toast.success(t('generatedCopy', { name: outputName }))
      }
      onSaved?.(output, outputName)
      return true
    } catch {
      toast.error(t('saveFailed'))
      return false
    } finally {
      setSaving(false)
    }
  }

  // 把保存句柄交给查看器：顶栏点「打印」时若这里有未保存的改稿，查看器先调用 save 再取新字节打印，
  // 不会打印旧文件，也不会丢掉没保存的修改。每次渲染重新登记，保证闭包里的状态最新。
  React.useEffect(() => {
    if (!registerSaveHandle) return
    registerSaveHandle({
      isDirty: () =>
        historyRef.current.past.length > 0 ||
        chartDrafts.length > 0 ||
        removedChartDrafts.length > 0 ||
        nativePivotPending !== null ||
        commentsTouchedRef.current,
      save: () => save(),
    })
    return () => registerSaveHandle(null)
  })

  React.useEffect(() => {
    const handleMouseUp = (): void => {
      if (!draggingRef.current) return
      draggingRef.current = false
      const current = selectionRef.current
      if (
        current &&
        (current.anchor.row !== current.focus.row || current.anchor.col !== current.focus.col)
      ) {
        scrollRef.current?.focus({ preventScroll: true })
      }
    }
    document.addEventListener('mouseup', handleMouseUp)
    return () => document.removeEventListener('mouseup', handleMouseUp)
  }, [])

  const rows = activeSheet?.rows ?? []
  const colCount = rows[0]?.length ?? 0
  const currentStyle = activeStyle
  const fontSizeValue = currentStyle?.fontSize ? String(currentStyle.fontSize) : '11'
  const fontSizeOptions = FONT_SIZES.includes(Number(fontSizeValue))
    ? FONT_SIZES
    : [...FONT_SIZES, Number(fontSizeValue)].sort((a, b) => a - b)
  const fontFamilyValue = currentStyle?.fontFamily ?? ''
  const hasCustomFontFamily =
    Boolean(fontFamilyValue) && !FONT_FAMILIES.some((option) => option.value === fontFamilyValue)
  const numFmtValue = currentStyle?.numFmt ?? ''
  const hasCustomNumFmt =
    numFmtValue !== '' && !NUM_FMT_OPTIONS.some((option) => option.value === numFmtValue)
  const freezeRows = Math.max(0, activeSheet?.frozenRows ?? 0)
  const freezeCols = Math.max(0, activeSheet?.frozenCols ?? 0)
  const freezeSelectValue = `${freezeRows}:${freezeCols}`
  const hasCustomFreeze = !FREEZE_PRESETS.some((option) => option.value === freezeSelectValue)
  const frozenTopByRow = new Map<number, number>()
  if (freezeRows > 0) {
    let top = 28
    for (let rowIndex = 0; rowIndex < freezeRows && rowIndex < rows.length; rowIndex += 1) {
      frozenTopByRow.set(rowIndex, top)
      const rowNo = (activeSheet?.startRow ?? 0) + rowIndex + 1
      top += activeSheet?.rowHeights[rowNo] ?? 32
    }
  }
  const frozenLeftByCol = new Map<number, number>()
  if (freezeCols > 0) {
    let left = 40
    for (let colIndex = 0; colIndex < freezeCols && colIndex < colCount; colIndex += 1) {
      frozenLeftByCol.set(colIndex, left)
      left += activeSheet?.colWidths[(activeSheet.startCol ?? 0) + colIndex] ?? 96
    }
  }
  const autoFilterActive = Boolean(activeSheet?.autoFilter)
  const filterColumns =
    activeSheet && filterCriteria.sheetId === activeSheet.id ? filterCriteria.columns : {}
  const hiddenRowsSet = new Set(activeSheet?.hiddenRows ?? [])
  const hiddenColsSet = new Set(activeSheet?.hiddenCols ?? [])
  const visibleColIndexes = Array.from({ length: colCount }, (_, col) => col).filter(
    (col) => !hiddenColsSet.has((activeSheet?.startCol ?? 0) + col),
  )
  const visibleRowIndexes =
    activeSheet && autoFilterActive
      ? filterSpreadsheetRowIndexes(activeSheet, filterColumns)
      : rows.map((_, rowIndex) => rowIndex)
  const renderedRowIndexes = visibleRowIndexes.filter(
    (rowIndex) => !hiddenRowsSet.has((activeSheet?.startRow ?? 0) + rowIndex + 1),
  )
  // 大表虚拟滚动：按滚动位置与视口尺寸只渲染窗口内行列，冻结行列/选区/合并起点强制保留。
  const gridRowItems = renderedRowIndexes.map((rowIndex) => ({
    index: rowIndex,
    size:
      activeSheet?.rowHeights[(activeSheet?.startRow ?? 0) + rowIndex + 1] ??
      GRID_DEFAULT_ROW_HEIGHT,
  }))
  const gridColItems = visibleColIndexes.map((colIndex) => ({
    index: colIndex,
    size:
      activeSheet?.colWidths[(activeSheet?.startCol ?? 0) + colIndex] ?? GRID_DEFAULT_COL_WIDTH,
  }))
  const gridPinnedRows = gridRowItems.filter((item) => item.index < freezeRows).length
  const gridPinnedCols = gridColItems.filter((item) => item.index < freezeCols).length
  const gridRowPosByIndex = new Map<number, number>()
  gridRowItems.forEach((item, position) => gridRowPosByIndex.set(item.index, position))
  const gridColPosByIndex = new Map<number, number>()
  gridColItems.forEach((item, position) => gridColPosByIndex.set(item.index, position))
  const gridKeepRows = new Set<number>()
  const gridKeepCols = new Set<number>()
  if (selection) {
    for (const point of [selection.anchor, selection.focus]) {
      const rowPosition = gridRowPosByIndex.get(point.row)
      if (rowPosition !== undefined) gridKeepRows.add(rowPosition)
      const colPosition = gridColPosByIndex.get(point.col)
      if (colPosition !== undefined) gridKeepCols.add(colPosition)
    }
  }
  for (const mergeKey of mergeMaps.starts.keys()) {
    const [mergeRowRaw, mergeColRaw] = mergeKey.split(':')
    const rowPosition = gridRowPosByIndex.get(Number(mergeRowRaw))
    if (rowPosition !== undefined) gridKeepRows.add(rowPosition)
    const colPosition = gridColPosByIndex.get(Number(mergeColRaw))
    if (colPosition !== undefined) gridKeepCols.add(colPosition)
  }
  const gridWindow = computeXlsxGridWindow({
    rows: gridRowItems,
    cols: gridColItems,
    viewportWidth: gridViewport.width,
    viewportHeight: gridViewport.height,
    scrollTop: gridViewport.scrollTop,
    scrollLeft: gridViewport.scrollLeft,
    headerHeight: GRID_HEADER_HEIGHT,
    rowHeaderWidth: GRID_ROW_HEADER_WIDTH,
    pinnedRows: gridPinnedRows,
    pinnedCols: gridPinnedCols,
    keepRows: [...gridKeepRows],
    keepCols: [...gridKeepCols],
  })
  const renderedColIndexes = gridWindow.colPositions.map(
    (position) => gridColItems[position]!.index,
  )
  const renderedGridRows = gridWindow.rowPositions.map((position) => ({
    position,
    rowIndex: gridRowItems[position]!.index,
  }))
  const gridSpacerColSpan =
    renderedColIndexes.length +
    1 +
    (gridWindow.leftSpacer > 0 ? 1 : 0) +
    (gridWindow.rightSpacer > 0 ? 1 : 0)
  const activeRowHidden =
    activeSheet && selection
      ? hiddenRowsSet.has(activeSheet.startRow + selection.anchor.row + 1)
      : false
  const activeColHidden =
    activeSheet && selection
      ? hiddenColsSet.has(activeSheet.startCol + selection.anchor.col)
      : false
  const duplicateCounts = new Map<number, Map<string, number>>()
  if (activeSheet) {
    ;(activeSheet.conditionalFormats ?? []).forEach((rule, ruleIndex) => {
      if (rule.kind !== 'duplicate') return
      const counts = new Map<string, number>()
      for (let r = 0; r < rows.length; r += 1) {
        for (let c = 0; c < colCount; c += 1) {
          const absRow = activeSheet.startRow + r + 1
          const absCol = activeSheet.startCol + c
          if (!rangeContainsAbsCell(rule.range, absRow, absCol)) continue
          const value = String(rows[r]?.[c] ?? '').trim()
          if (!value) continue
          counts.set(value, (counts.get(value) ?? 0) + 1)
        }
      }
      duplicateCounts.set(ruleIndex, counts)
    })
  }
  const conditionalStyleAt = (rowIndex: number, colIndex: number): React.CSSProperties => {
    if (!activeSheet) return {}
    const rules = activeSheet.conditionalFormats ?? []
    if (rules.length === 0) return {}
    const absRow = activeSheet.startRow + rowIndex + 1
    const absCol = activeSheet.startCol + colIndex
    const raw = String(activeSheet.raws[rowIndex]?.[colIndex] ?? '')
    const display = String(activeSheet.rows[rowIndex]?.[colIndex] ?? '')
    for (let i = 0; i < rules.length; i += 1) {
      const rule = rules[i]!
      if (!rangeContainsAbsCell(rule.range, absRow, absCol)) continue
      if (rule.kind === 'duplicate') {
        const value = display.trim()
        if (value && (duplicateCounts.get(i)?.get(value) ?? 0) > 1) {
          return { backgroundColor: rule.fill, color: rule.color ?? '#111827' }
        }
        continue
      }
      if (conditionalRuleMatches(rule, raw, display)) {
        return { backgroundColor: rule.fill, color: rule.color ?? '#111827' }
      }
    }
    return {}
  }
  const uniqueFilterValues = (colIndex: number): string[] => {
    const values = new Set<string>()
    for (let rowIndex = 1; rowIndex < rows.length; rowIndex += 1) {
      values.add(String(rows[rowIndex]?.[colIndex] ?? ''))
    }
    return [...values].sort((a, b) => a.localeCompare(b, 'zh-CN', { numeric: true }))
  }
  const openFilterPopover = (colIndex: number): void => {
    if (!activeSheet) return
    if (filterPopoverCol === colIndex) {
      setFilterPopoverCol(null)
      return
    }
    const allValues = uniqueFilterValues(colIndex)
    setFilterDraft([...(filterColumns[colIndex] ?? allValues)])
    setFilterPopoverCol(colIndex)
  }
  const applyColumnFilter = (colIndex: number): void => {
    if (!activeSheet) return
    const allValues = uniqueFilterValues(colIndex)
    const next = { ...filterColumns }
    if (filterDraft.length === 0 || filterDraft.length === allValues.length) {
      delete next[colIndex]
    } else {
      next[colIndex] = [...filterDraft]
    }
    setFilterCriteria({ sheetId: activeSheet.id, columns: next })
    setFilterPopoverCol(null)
  }
  const clearColumnFilter = (colIndex: number): void => {
    if (!activeSheet) return
    const next = { ...filterColumns }
    delete next[colIndex]
    setFilterCriteria({ sheetId: activeSheet.id, columns: next })
    setFilterPopoverCol(null)
  }
  const openChartPanel = (): void => {
    if (featurePanel === 'chart') {
      setFeaturePanel(null)
      return
    }
    if (activeSheet && rect) {
      const c1 = activeSheet.startCol + rect.c1
      const c2 = activeSheet.startCol + rect.c2
      const r1 = activeSheet.startRow + rect.r1 + 1
      const r2 = activeSheet.startRow + rect.r2 + 1
      setChartRange(
        c2 > c1 && r2 > r1 ? `${xlsxColumnRef(c1)}${r1}:${xlsxColumnRef(c2)}${r2}` : 'A1:C6',
      )
      setChartAnchor(`${xlsxColumnRef(c2 + 2)}${r1}`)
    }
    setFeaturePanel('chart')
  }
  const updateChartDraft = (id: string, patch: Partial<XlsxChartDraft>): void => {
    setChartDrafts((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)))
  }
  const removeChartDraft = (draft: UiChartDraft): void => {
    setChartDrafts((prev) => prev.filter((item) => item.id !== draft.id))
    const { chartPath, drawingPath, chartRid } = draft
    if (chartPath && drawingPath && chartRid) {
      setRemovedChartDrafts((prev) =>
        prev.some((item) => item.chartPath === chartPath)
          ? prev
          : [...prev, { chartPath, drawingPath, chartRid }],
      )
    }
  }
  const openPivotPanel = (): void => {
    if (featurePanel === 'pivot') {
      setFeaturePanel(null)
      return
    }
    if (activeSheet) {
      let range = ''
      if (rect && rect.c2 > rect.c1 && rect.r2 > rect.r1) {
        range = `${xlsxColumnRef(rect.c1)}${rect.r1 + 1}:${xlsxColumnRef(rect.c2)}${rect.r2 + 1}`
      } else {
        let lastRow = 0
        let lastCol = 0
        for (let r = 0; r < activeSheet.raws.length; r += 1) {
          const row = activeSheet.raws[r] ?? []
          for (let c = 0; c < row.length; c += 1) {
            if ((row[c] ?? '').trim()) {
              lastRow = Math.max(lastRow, r)
              lastCol = Math.max(lastCol, c)
            }
          }
        }
        if (lastRow < 1 || lastCol < 1) {
          toast.error(t('pivotNeedData'))
          return
        }
        range = `A1:${xlsxColumnRef(lastCol)}${lastRow + 1}`
      }
      setPivotRange(range)
      const fields = xlsxPivotFields(activeSheet.rows, range)
      setPivotRowField(0)
      setPivotColumnField(fields.length >= 3 ? 1 : null)
      setPivotValueField(Math.max(fields.length - 1, 0))
    }
    setFeaturePanel('pivot')
  }
  const insertPivotSheet = (): void => {
    if (!activeSheet || !pivotResult || pivotResult.recordCount === 0) {
      toast.error(t('pivotEmpty'))
      return
    }
    if (!sheetsSupported) {
      toast.error(t('pivotUnsupported'))
      return
    }
    const dataRows = buildXlsxPivotRows(pivotResult, pivotConfig, pivotFields)
    if (dataRows.length === 0) return
    const names = new Set(workbookState.sheets.map((sheet) => sheet.name.toLowerCase()))
    let suffix = 1
    let candidate = t('pivotSheetName')
    while (names.has(candidate.toLowerCase())) {
      suffix += 1
      candidate = `${t('pivotSheetName')}${suffix}`
    }
    const blank = createBlankSpreadsheetSheet(candidate)
    const baseCols = blank.rows[0]?.length ?? 0
    const totalRows = Math.max(blank.rows.length, dataRows.length)
    const totalCols = Math.max(baseCols, dataRows[0]?.length ?? 0)
    const rows: string[][] = []
    const raws: string[][] = []
    for (let r = 0; r < totalRows; r += 1) {
      const row = Array.from({ length: totalCols }, () => '')
      const raw = Array.from({ length: totalCols }, () => '')
      const source = dataRows[r]
      if (source) {
        for (let c = 0; c < source.length; c += 1) {
          row[c] = source[c] ?? ''
          raw[c] = source[c] ?? ''
        }
      }
      rows.push(row)
      raws.push(raw)
    }
    const styles: Record<string, SpreadsheetCellStyle> = {}
    const columnCount = dataRows[0]?.length ?? 1
    for (let c = 0; c < columnCount; c += 1) {
      styles[`${xlsxColumnRef(c)}1`] = { bold: true, fill: '#E8EEF7' }
    }
    const totalRow = dataRows.length
    for (let c = 0; c < columnCount; c += 1) {
      styles[`${xlsxColumnRef(c)}${totalRow}`] = { bold: true, fill: '#F3F4F6' }
    }
    const colWidths: Record<number, number> = {}
    for (let c = 0; c < columnCount; c += 1) colWidths[c] = c === 0 ? 140 : 96
    const nextSheet: SpreadsheetSheetModel = {
      ...blank,
      rows,
      raws,
      styles,
      colWidths,
    }
    resetEditSession()
    mutate((current) => ({
      sheets: [...current.sheets, nextSheet],
      activeId: nextSheet.id,
    }))
    setSelection(null)
    findCursorRef.current = null
    setFeaturePanel(null)
    toast.success(t('pivotInserted', { name: candidate }))
  }
  const insertChartDraft = (): void => {
    if (!activeSheet || !chartsSupported) return
    const range = parseXlsxChartRange(chartRange)
    if (!range) {
      toast.error(t('chartInvalidRange'))
      return
    }
    const anchor = parseXlsxChartAnchor(chartAnchor)
    if (!anchor) {
      toast.error(t('chartInvalidAnchor'))
      return
    }
    setChartDrafts((prev) => [
      ...prev,
      {
        id: `chart-${Date.now()}-${prev.length}`,
        sheetId: activeSheet.id,
        sheetName: activeSheet.name,
        type: chartType,
        title: chartTitle.trim() || t('chart'),
        range: range.normalized,
        anchor,
        widthCols: 10,
        heightRows: 16,
      },
    ])
    setChartTitle('')
  }

  const handleSaveShortcut = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.nativeEvent.isComposing) return
    const mod = event.metaKey || event.ctrlKey
    const key = event.key.toLowerCase()
    if (mod && key === 's') {
      event.preventDefault()
      event.stopPropagation()
      void save()
      return
    }
    if (mod && key === 'f') {
      event.preventDefault()
      event.stopPropagation()
      setFindOpen(true)
      findInputRef.current?.focus()
    }
  }

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- 根容器监听编辑器级快捷键(Ctrl+S 保存)，具体交互由内部控件处理，容器本身无需交互 role。
    <div
      className="flex min-h-0 flex-1 flex-col bg-shell-panel"
      aria-busy={loading || saving}
      onKeyDown={handleSaveShortcut}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 text-label text-muted-foreground">
          <span className="shrink-0 font-medium text-foreground">{t('titleEdit')}</span>
          <span aria-hidden className="shrink-0">
            ·
          </span>
          <span className="min-w-0 flex-1 truncate" data-tooltip={formatHintText(ext, t)}>
            {formatHintText(ext, t)}
          </span>
          {modifiedCount > 0 ||
          sizeChangeCount > 0 ||
          featureChangeCount > 0 ||
          chartChangeCount > 0 ? (
            <span
              className="ml-2 shrink-0 rounded-md bg-muted-soft px-1.5 py-0.5 text-size-badge text-foreground"
              data-testid="xlsx-edit-changed"
            >
              {[
                modifiedCount > 0 ? t('modifiedCells', { count: modifiedCount }) : '',
                sizeChangeCount > 0 ? t('sizeChanges', { count: sizeChangeCount }) : '',
                featureChangeCount > 0 ? t('featureChanges', { count: featureChangeCount }) : '',
                chartChangeCount > 0 ? t('chartChanges', { count: chartChangeCount }) : '',
              ]
                .filter(Boolean)
                .join(t('listSep'))}
            </span>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <OfficeCollabPresence
            active={collab.active}
            connected={collab.connected}
            peers={collab.peers}
            testIdPrefix="xlsx-collab"
          />
          <Button
            variant="ghost"
            size="sm"
            type="button"
            data-testid="xlsx-edit-print"
            onClick={() => setPrintOpen(true)}
            disabled={loading || !!loadError}

          >
            <Printer className="h-4 w-4" />
            {t('print')}
          </Button>
          <Button variant="ghost" size="sm" type="button" onClick={onClose} >
            <X className="h-4 w-4" />
            {t('exitEdit')}
          </Button>
          <Tooltip content={`${saveLabel(ext, t)} · Ctrl+S`}>
            <span className="inline-flex">
              <Button
                variant="default"
                size="sm"
                type="button"
                data-testid="xlsx-edit-save"
                onClick={() => void save()}
                disabled={loading || saving || !!loadError}

              >
                {saving ? (
                  <Loading iconOnly size="md" className="h-4 w-4" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {saving ? t('generating') : saveLabel(ext, t)}
              </Button>
            </span>
          </Tooltip>
        </div>
      </div>

      {loading ? (
        <div className="empty-state-center" role="status" aria-live="polite">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('preparing')}
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="m-4 overflow-hidden rounded-md bg-destructive-soft px-3 py-3 text-body text-destructive"
        >
          {loadError}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-1 bg-muted-soft px-3 py-1.5">
            {workbookState.sheets.map((sheet, sheetIndex) => (
              <div key={sheet.id} className="inline-flex items-center">
                {renamingId === sheet.id ? (
                  <Input
                    ref={renameInputRef}
                    value={renameValue}
                    onChange={(event) => setRenameValue(event.target.value)}
                    onBlur={commitRename}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        commitRename()
                      } else if (event.key === 'Escape') {
                        event.preventDefault()
                        cancelRenameRef.current = true
                        renamingIdRef.current = null
                        setRenamingId(null)
                      }
                    }}
                    className="h-6 w-24 rounded-md border border-line-selected bg-background px-1.5 text-size-badge text-foreground outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                  />
                ) : (
                  <Button padX="2" padY="0.5"
                    size="auto"
                    type="button"
                    variant="ghost"
                    data-testid="xlsx-edit-sheet-tab"
                    aria-label={
                      sheetsSupported ? t('sheetRenameAria', { name: sheet.name }) : sheet.name
                    }
                    onClick={() => switchSheet(sheet.id)}
                    onDoubleClick={() => startRename(sheet)}
                    className={cn("gap-1 text-size-badge", sheet.id === activeSheet?.id
                        ? 'bg-muted-soft font-medium text-foreground'
                        : 'text-muted-foreground hover:bg-muted', sheet.hidden && 'italic opacity-60')}
                  >
                    {sheet.tabColor ? (
                      <span
                        aria-hidden="true"
                        data-testid="xlsx-edit-sheet-tab-color"
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: sheet.tabColor }}
                      />
                    ) : null}
                    {sheet.name}
                  </Button>
                )}
                {sheetsSupported ? (
                  <Button
                    size="icon-xs"
                    type="button"
                    variant="icon-muted"
                    data-testid="xlsx-edit-sheet-hide"
                    aria-label={
                      sheet.hidden
                        ? t('showSheetAria', { name: sheet.name })
                        : t('hideSheetAria', { name: sheet.name })
                    }
                    data-tooltip={
                      sheet.hidden
                        ? t('showSheetAria', { name: sheet.name })
                        : t('hideSheetAria', { name: sheet.name })
                    }
                    onClick={(event) => {
                      event.stopPropagation()
                      toggleSheetHidden(sheet.id)
                    }}
                    className="shrink-0"
                  >
                    {sheet.hidden ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                  </Button>
                ) : null}
                {sheetsSupported ? (
                  <Button
                    size="icon-xs"
                    type="button"
                    variant="icon-muted"
                    data-testid="xlsx-edit-sheet-move-left"
                    aria-label={t('moveSheetLeftAria', { name: sheet.name })}
                    disabled={sheetIndex === 0}
                    onClick={(event) => {
                      event.stopPropagation()
                      moveSheet(sheet.id, -1)
                    }}
                    className="shrink-0"
                  >
                    <ChevronLeft className="h-3 w-3" />
                  </Button>
                ) : null}
                {sheetsSupported ? (
                  <Button
                    size="icon-xs"
                    type="button"
                    variant="icon-muted"
                    data-testid="xlsx-edit-sheet-move-right"
                    aria-label={t('moveSheetRightAria', { name: sheet.name })}
                    disabled={sheetIndex === workbookState.sheets.length - 1}
                    onClick={(event) => {
                      event.stopPropagation()
                      moveSheet(sheet.id, 1)
                    }}
                    className="shrink-0"
                  >
                    <ChevronRight className="h-3 w-3" />
                  </Button>
                ) : null}
                {sheetsSupported ? (
                  <Button
                    size="icon-xs"
                    type="button"
                    variant="icon-muted"
                    data-testid="xlsx-edit-sheet-duplicate"
                    aria-label={t('duplicateSheetAria', { name: sheet.name })}
                    onClick={(event) => {
                      event.stopPropagation()
                      duplicateSheet(sheet.id)
                    }}
                    className="shrink-0"
                  >
                    <Copy className="h-3 w-3" />
                  </Button>
                ) : null}
                {sheetsSupported && workbookState.sheets.length > 1 ? (
                  <Button
                    size="icon-xs"
                    type="button"
                    variant="icon-muted"
                    aria-label={t('deleteSheetAria', { name: sheet.name })}
                    onClick={(event) => {
                      event.stopPropagation()
                      deleteSheet(sheet.id)
                    }}
                    className="shrink-0"
                  >
                    <X className="h-3 w-3" />
                  </Button>
                ) : null}
              </div>
            ))}
            {sheetsSupported ? (
              <Button
                size="xs"
                type="button"
                variant="ghost"
                aria-label={t('addSheetAria')}
                onClick={addSheet}
                className="gap-0.5 text-size-badge text-muted-foreground"
              >
                <Plus className="h-3 w-3" />
                {t('sheetLabel')}
              </Button>
            ) : null}
            {sheetsSupported ? (
              <NativeSelect
                data-tooltip={t('tabColor')}
                aria-label={t('tabColor')}
                value={activeSheet?.tabColor ?? ''}
                disabled={!activeSheet}
                onChange={(event) => {
                  if (activeSheet) setSheetTabColor(activeSheet.id, event.target.value)
                }}
                className="ml-1 h-6 max-w-[120px] rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground outline-none disabled:opacity-45"
                data-testid="xlsx-edit-tab-color"
              >
                {TAB_COLOR_OPTIONS.map((option) => (
                  <option key={option.label} value={option.value}>
                    {t(option.label)}
                  </option>
                ))}
              </NativeSelect>
            ) : null}
            {activeSheet?.truncated ? (
              <span className="ml-auto text-size-badge text-muted-foreground">
                {t('truncatedHint', {
                  rows: SPREADSHEET_MAX_EDIT_ROWS,
                  cols: SPREADSHEET_MAX_EDIT_COLS,
                })}
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-1 bg-background px-3 py-1.5">
            <ToolButton
              title={`${t('undoTitle')} · Ctrl+Z`}
              aria-label={t('undo')}
              onClick={undo}
              disabled={history.past.length === 0}
              testId="xlsx-edit-undo"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </ToolButton>
            <ToolButton
              title={`${t('redoTitle')} · Ctrl+Y`}
              aria-label={t('redo')}
              onClick={redo}
              disabled={history.future.length === 0}
              testId="xlsx-edit-redo"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </ToolButton>
            <span className="mx-0.5 h-5 w-px shrink-0 bg-line-container" aria-hidden="true" />
            <ToolButton
              title={`${t('findTitle')} · Ctrl+F`}
              aria-label={t('find')}
              onClick={() => setFindOpen((prev) => !prev)}
              active={findOpen}
              testId="xlsx-edit-find-toggle"
            >
              <Search className="h-3.5 w-3.5" />
            </ToolButton>
            <ToolButton
              title={t('hyperlinkTitle')}
              aria-label={t('hyperlink')}
              onClick={() => setLinkOpen((prev) => !prev)}
              disabled={!activeSheet || !selectedRef}
              active={linkOpen || Boolean(activeHyperlink)}
              testId="xlsx-edit-link-toggle"
            >
              <Link2 className="h-3.5 w-3.5" />
            </ToolButton>
            <ToolButton
              title={t('commentTitle')}
              aria-label={t('commentTitle')}
              onClick={() => setCommentOpen((prev) => !prev)}
              disabled={!activeSheet || !selectedRef}
              active={commentOpen || Boolean(activeComment)}
              testId="xlsx-edit-comment-toggle"
            >
              <MessageSquare className="h-3.5 w-3.5" />
            </ToolButton>
            {activeHyperlink && canOpenHyperlink(activeHyperlink) ? (
              <ToolButton
                title={t('openLink')}
                aria-label={t('openLink')}
                onClick={() => window.open(activeHyperlink, '_blank', 'noopener,noreferrer')}
                testId="xlsx-edit-open-link"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </ToolButton>
            ) : null}
            <ToolButton
              title={t('sortAscTitle')}
              onClick={() => sortActiveSelection(false)}
              testId="xlsx-edit-sort-asc"
            >
              {t('sortAsc')}
            </ToolButton>
            <ToolButton
              title={t('sortDescTitle')}
              onClick={() => sortActiveSelection(true)}
              testId="xlsx-edit-sort-desc"
            >
              {t('sortDesc')}
            </ToolButton>
            <ToolButton
              title={t('multiSortTitle')}
              onClick={() => {
                const rectNow = rectOfSelection(selectionRef.current, activeSheet)
                setMultiSortPrimary(rectNow?.c1 ?? 0)
                setMultiSortPrimaryDesc(false)
                setMultiSortSecondary(-1)
                setMultiSortSecondaryDesc(false)
                setMultiSortOpen(true)
              }}
              testId="xlsx-edit-multi-sort"
            >
              {t('multiSort')}
            </ToolButton>
            <span className="mx-0.5 h-5 w-px shrink-0 bg-line-container" aria-hidden="true" />
            <ToolButton
              title={t('bold')}
              aria-label={t('bold')}
              onClick={() => applyStylePatchFromSelection({ bold: !currentStyle?.bold })}
              disabled={!stylesSupported || !activeSheet}
              active={Boolean(currentStyle?.bold)}
              testId="xlsx-edit-bold"
            >
              <Bold className="h-3.5 w-3.5" />
            </ToolButton>
            <ToolButton
              title={t('italic')}
              aria-label={t('italic')}
              onClick={() => applyStylePatchFromSelection({ italic: !currentStyle?.italic })}
              disabled={!stylesSupported || !activeSheet}
              active={Boolean(currentStyle?.italic)}
              testId="xlsx-edit-italic"
            >
              <Italic className="h-3.5 w-3.5" />
            </ToolButton>
            <ToolButton
              title={t('underline')}
              aria-label={t('underline')}
              onClick={() => applyStylePatchFromSelection({ underline: !currentStyle?.underline })}
              disabled={!stylesSupported || !activeSheet}
              active={Boolean(currentStyle?.underline)}
              testId="xlsx-edit-underline"
            >
              <Underline className="h-3.5 w-3.5" />
            </ToolButton>
            <ToolButton
              title={t('strike')}
              aria-label={t('strike')}
              onClick={() => applyStylePatchFromSelection({ strike: !currentStyle?.strike })}
              disabled={!stylesSupported || !activeSheet}
              active={Boolean(currentStyle?.strike)}
              testId="xlsx-edit-strike"
            >
              <Strikethrough className="h-3.5 w-3.5" />
            </ToolButton>
            <NativeSelect
              data-tooltip={t('fontLabel')}
              aria-label={t('fontLabel')}
              value={fontFamilyValue}
              disabled={!stylesSupported || !activeSheet}
              onChange={(event) =>
                applyStylePatchFromSelection({ fontFamily: event.target.value || null })
              }
              className="h-7 max-w-[112px] rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground outline-none disabled:opacity-45"
              data-testid="xlsx-edit-font-family"
            >
              {FONT_FAMILIES.map((option) => (
                <option key={option.value} value={option.value}>
                  {t(option.label)}
                </option>
              ))}
              {hasCustomFontFamily ? (
                <option value={fontFamilyValue}>{fontFamilyValue}</option>
              ) : null}
            </NativeSelect>
            <NativeSelect
              data-tooltip={t('fontSize')}
              aria-label={t('fontSize')}
              value={fontSizeValue}
              disabled={!stylesSupported || !activeSheet}
              onChange={(event) =>
                applyStylePatchFromSelection({ fontSize: Number(event.target.value) })
              }
              className="h-7 w-20 max-w-[96px] shrink-0 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground outline-none disabled:opacity-45"
            >
              {fontSizeOptions.map((size) => (
                <option key={size} value={String(size)}>
                  {t('fontSizeValue', { size })}
                </option>
              ))}
            </NativeSelect>
            <label
              className={cn(
                'inline-flex h-7 items-center gap-1 rounded-md border border-line-container px-1.5 text-size-badge text-muted-foreground',
                (!stylesSupported || !activeSheet) && 'opacity-45',
              )}
            >
              <span aria-hidden>{t('textColorLabel')}</span>
              <Input
                type="color"
                aria-label={t('textColorAria')}
                disabled={!stylesSupported || !activeSheet}
                value={currentStyle?.color ?? '#111827'}
                onChange={(event) => applyStylePatchFromSelection({ color: event.target.value })}
                className="inline-block h-4 w-5 cursor-pointer rounded-none border-0 bg-transparent p-0 shadow-none"
              />
            </label>
            <label
              className={cn(
                'inline-flex h-7 items-center gap-1 rounded-md border border-line-container px-1.5 text-size-badge text-muted-foreground',
                (!stylesSupported || !activeSheet) && 'opacity-45',
              )}
            >
              <span aria-hidden>{t('fillColorLabel')}</span>
              <Input
                type="color"
                aria-label={t('fillColorAria')}
                disabled={!stylesSupported || !activeSheet}
                value={currentStyle?.fill ?? '#FFF2CC'}
                onChange={(event) => applyStylePatchFromSelection({ fill: event.target.value })}
                className="inline-block h-4 w-5 cursor-pointer rounded-none border-0 bg-transparent p-0 shadow-none"
              />
            </label>
            <label
              className={cn(
                'inline-flex h-7 items-center gap-1 rounded-md border border-line-container px-1.5 text-size-badge text-muted-foreground',
                (!stylesSupported || !activeSheet) && 'opacity-45',
              )}
            >
              <span aria-hidden>{t('borderColorLabel')}</span>
              <Input
                type="color"
                aria-label={t('borderColorAria')}
                disabled={!stylesSupported || !activeSheet}
                value={borderColor}
                onChange={(event) => setBorderColor(event.target.value)}
                className="inline-block h-4 w-5 cursor-pointer rounded-none border-0 bg-transparent p-0 shadow-none"
              />
            </label>
            <NativeSelect
              data-tooltip={t('cellBorder')}
              aria-label={t('cellBorder')}
              value=""
              disabled={!stylesSupported || !activeSheet}
              onChange={(event) => {
                const preset = event.target.value as BorderPreset
                if (preset) applyBorderPreset(preset, borderColor)
              }}
              className="h-7 max-w-[104px] rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground outline-none disabled:opacity-45"
              data-testid="xlsx-edit-border-preset"
            >
              <option value="">{t('borderSelect')}</option>
              {BORDER_PRESETS.map((preset) => (
                <option key={preset.value} value={preset.value}>
                  {t(preset.label)}
                </option>
              ))}
            </NativeSelect>
            <ToolButton
              title={t('alignLeft')}
              aria-label={t('alignLeft')}
              onClick={() => applyStylePatchFromSelection({ align: 'left' })}
              disabled={!stylesSupported || !activeSheet}
              active={currentStyle?.align === 'left'}
            >
              <AlignLeft className="h-3.5 w-3.5" />
            </ToolButton>
            <ToolButton
              title={t('alignCenter')}
              aria-label={t('alignCenter')}
              onClick={() => applyStylePatchFromSelection({ align: 'center' })}
              disabled={!stylesSupported || !activeSheet}
              active={currentStyle?.align === 'center'}
            >
              <AlignCenter className="h-3.5 w-3.5" />
            </ToolButton>
            <ToolButton
              title={t('alignRight')}
              aria-label={t('alignRight')}
              onClick={() => applyStylePatchFromSelection({ align: 'right' })}
              disabled={!stylesSupported || !activeSheet}
              active={currentStyle?.align === 'right'}
            >
              <AlignRight className="h-3.5 w-3.5" />
            </ToolButton>
            <ToolButton
              title={t('alignJustify')}
              aria-label={t('alignJustify')}
              onClick={() => applyStylePatchFromSelection({ align: 'justify' })}
              disabled={!stylesSupported || !activeSheet}
              active={currentStyle?.align === 'justify'}
            >
              <AlignJustify className="h-3.5 w-3.5" />
            </ToolButton>
            <ToolButton
              title={t('wrap')}
              aria-label={t('wrap')}
              onClick={() => applyStylePatchFromSelection({ wrap: !currentStyle?.wrap })}
              disabled={!stylesSupported || !activeSheet}
              active={Boolean(currentStyle?.wrap)}
            >
              <WrapText className="h-3.5 w-3.5" />
            </ToolButton>
            <NativeSelect
              data-tooltip={t('verticalAlign')}
              aria-label={t('verticalAlign')}
              value={currentStyle?.vertical ?? ''}
              disabled={!stylesSupported || !activeSheet}
              onChange={(event) => {
                const value = event.target.value
                applyStylePatchFromSelection({
                  vertical: value ? (value as 'top' | 'center' | 'bottom') : null,
                })
              }}
              className="h-7 max-w-[88px] rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground outline-none disabled:opacity-45"
              data-testid="xlsx-edit-vertical-align"
            >
              <option value="">{t('verticalSelect')}</option>
              <option value="top">{t('verticalTop')}</option>
              <option value="center">{t('verticalCenter')}</option>
              <option value="bottom">{t('verticalBottom')}</option>
            </NativeSelect>
            <NativeSelect
              data-tooltip={t('indent')}
              aria-label={t('indent')}
              value={String(currentStyle?.indent ?? 0)}
              disabled={!stylesSupported || !activeSheet}
              onChange={(event) => {
                const level = Number(event.target.value)
                applyStylePatchFromSelection({ indent: level > 0 ? level : null })
              }}
              className="h-7 max-w-[96px] rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground outline-none disabled:opacity-45"
              data-testid="xlsx-edit-indent"
            >
              <option value="0">{t('indentNone')}</option>
              {[1, 2, 3].map((level) => (
                <option key={level} value={String(level)}>
                  {t('indentLevel', { level })}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect
              data-tooltip={t('rotation')}
              aria-label={t('rotation')}
              value={String(currentStyle?.rotation ?? 0)}
              disabled={!stylesSupported || !activeSheet}
              onChange={(event) => {
                const degrees = Number(event.target.value)
                applyStylePatchFromSelection({ rotation: degrees !== 0 ? degrees : null })
              }}
              className="h-7 max-w-[112px] rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground outline-none disabled:opacity-45"
              data-testid="xlsx-edit-rotation"
            >
              <option value="0">{t('rotationNone')}</option>
              <option value="45">{t('rotationCcw45')}</option>
              <option value="90">{t('rotationCcw90')}</option>
              <option value="-45">{t('rotationCw45')}</option>
              <option value="-90">{t('rotationCw90')}</option>
            </NativeSelect>
            <NativeSelect
              data-tooltip={t('numFormat')}
              aria-label={t('numFormat')}
              value={numFmtValue}
              disabled={!stylesSupported || !activeSheet}
              onChange={(event) =>
                applyStylePatchFromSelection({ numFmt: event.target.value || null })
              }
              className="h-7 max-w-[104px] rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground outline-none disabled:opacity-45"
            >
              {NUM_FMT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {t(option.label)}
                </option>
              ))}
              {hasCustomNumFmt ? <option value={numFmtValue}>{numFmtValue}</option> : null}
            </NativeSelect>
            <ToolButton
              title={t('clearFormat')}
              onClick={() => applyStylePatchFromSelection(CLEAR_FORMAT_PATCH)}
              disabled={!stylesSupported || !activeSheet}
            >
              {t('clearFormatShort')}
            </ToolButton>
            <ToolButton
              title={formatPainter ? t('painterApplyTitle') : t('painterCopyTitle')}
              onClick={handleFormatPainter}
              disabled={!stylesSupported || !activeSheet}
              active={Boolean(formatPainter)}
              testId="xlsx-edit-format-painter"
            >
              {formatPainter ? t('painterApply') : t('formatPainter')}
            </ToolButton>
            <ToolButton
              title={t('fillDownTitle')}
              onClick={() => fillSelectionSeries('down')}
              disabled={!activeSheet || !activePoint}
              testId="xlsx-edit-fill-down"
            >
              {t('fillDown')}
            </ToolButton>
            <ToolButton
              title={t('fillRightTitle')}
              onClick={() => fillSelectionSeries('right')}
              disabled={!activeSheet || !activePoint}
              testId="xlsx-edit-fill-right"
            >
              {t('fillRight')}
            </ToolButton>
            <span className="mx-0.5 h-5 w-px shrink-0 bg-line-container" aria-hidden="true" />
            <ToolButton
              title={t('mergeTitle')}
              onClick={mergeSelection}
              disabled={!mergesSupported || !activeSheet}
              testId="xlsx-edit-merge"
            >
              <MergeIcon className="h-3.5 w-3.5" />
              {t('merge')}
            </ToolButton>
            <ToolButton
              title={t('unmergeTitle')}
              onClick={unmergeSelection}
              disabled={!mergesSupported || !activeSheet}
              testId="xlsx-edit-unmerge"
            >
              {t('unmerge')}
            </ToolButton>
            <span className="mx-0.5 h-5 w-px shrink-0 bg-line-container" aria-hidden="true" />
            <ToolButton title={t('addRowTitle')} onClick={addRow} disabled={!activeSheet}>
              <Plus className="h-3.5 w-3.5" />
              {t('addRow')}
            </ToolButton>
            <ToolButton title={t('addColTitle')} onClick={addColumn} disabled={!activeSheet}>
              <Plus className="h-3.5 w-3.5" />
              {t('addCol')}
            </ToolButton>
            <ToolButton
              title={t('insertRowTitle')}
              onClick={insertRowAtSelection}
              disabled={!activeSheet || activeSheet.truncated}
              testId="xlsx-edit-insert-row"
            >
              {t('insertRow')}
            </ToolButton>
            <ToolButton
              title={t('deleteRowTitle')}
              onClick={deleteRowAtSelection}
              disabled={!activeSheet || activeSheet.truncated}
              testId="xlsx-edit-delete-row"
            >
              {t('deleteRow')}
            </ToolButton>
            <ToolButton
              title={t('insertColTitle')}
              onClick={insertColumnAtSelection}
              disabled={!activeSheet || activeSheet.truncated}
              testId="xlsx-edit-insert-col"
            >
              {t('insertCol')}
            </ToolButton>
            <ToolButton
              title={t('deleteColTitle')}
              onClick={deleteColumnAtSelection}
              disabled={!activeSheet || activeSheet.truncated}
              testId="xlsx-edit-delete-col"
            >
              {t('deleteCol')}
            </ToolButton>
            <ToolButton
              title={t('autoSumTitle')}
              onClick={applyAutoSum}
              disabled={!activeSheet || activeSheet.truncated}
              testId="xlsx-edit-auto-sum"
            >
              {t('autoSum')}
            </ToolButton>
            {!stylesSupported ? (
              <span className="ml-1 text-size-badge text-muted-foreground">{t('styleHint')}</span>
            ) : null}
          </div>

          <div className="flex items-center gap-2 bg-background px-3 pt-1.5 text-label">
            <span className="min-w-16 max-w-40 shrink-0 truncate rounded bg-muted px-1 py-0.5 text-center tabular-nums">
              {selectedRangeRef || '—'}
            </span>
            <span className="shrink-0 text-muted-foreground">fx</span>
            <Input
              data-testid="xlsx-edit-formula-input"
              value={editValue}
              disabled={!activePoint}
              placeholder={activePoint ? t('formulaPlaceholder') : t('cellPlaceholder')}
              onChange={(event) => {
                if (activePoint) updateCellRaw(activePoint.row, activePoint.col, event.target.value)
              }}
              onBlur={() => resetEditSession()}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  resetEditSession()
                  moveFocus(1, 0)
                } else if (event.key === 'Tab') {
                  event.preventDefault()
                  resetEditSession()
                  moveFocus(0, event.shiftKey ? -1 : 1)
                }
              }}
              className="h-7 min-w-0 flex-1 rounded-md border border-line-container bg-background px-2 text-label text-foreground outline-none focus-visible:ring-2 focus-visible:ring-line-selected disabled:opacity-60"
            />
            <Button
              variant="ghost"
              size="xs"
              type="button"
              data-testid="xlsx-edit-ai-formula-toggle"
              aria-expanded={formulaAiOpen}
              aria-label={t('aiFormulaTitle')}
              onClick={() => {
                setFormulaAiOpen((prev) => {
                  if (!prev) setInsightsOpen(false)
                  return !prev
                })
                setFormulaAiResult(null)
              }}
              disabled={!activePoint}
              className="shrink-0 text-size-badge"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {t('aiFormula')}
            </Button>
            <Button
              variant="ghost"
              size="xs"
              type="button"
              data-testid="xlsx-edit-ai-insights-toggle"
              aria-expanded={insightsOpen}
              aria-label={t('aiInsightsTitle')}
              onClick={() => {
                setInsightsOpen((prev) => {
                  const next = !prev
                  if (next) {
                    setFormulaAiOpen(false)
                    setFormulaAiResult(null)
                  }
                  return next
                })
              }}
              disabled={!activeSheet}
              className="shrink-0 text-size-badge"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {t('aiInsights')}
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2 bg-background px-3 py-1.5 text-label">
            <span className="mx-0.5 h-5 w-px shrink-0 bg-line-container" aria-hidden="true" />
            <label
              className={cn(
                'inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-line-container px-1.5 text-size-badge text-muted-foreground',
                (!sizesSupported || !activePoint) && 'opacity-45',
              )}
            >
              <span aria-hidden>{t('colWidth')}</span>
              <Input
                key={`col-width-${sizeInputKey}`}
                data-testid="xlsx-edit-col-width"
                type="number"
                min={40}
                max={400}
                step={4}
                defaultValue={activeColWidth}
                disabled={!sizesSupported || !activePoint}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    event.currentTarget.blur()
                  }
                }}
                onBlur={(event) => {
                  const raw = event.currentTarget.value.trim()
                  const parsed = Number(raw)
                  if (raw === '' || !Number.isFinite(parsed)) {
                    event.currentTarget.value = String(activeColWidth)
                    return
                  }
                  const clamped = Math.min(400, Math.max(40, Math.round(parsed)))
                  event.currentTarget.value = String(clamped)
                  setSelectionSize('colWidth', clamped)
                }}
                className="h-5 w-14 rounded-md border border-line-container bg-background px-1 text-label tabular-nums text-foreground outline-none focus-visible:ring-2 focus-visible:ring-line-selected disabled:opacity-60"
              />
            </label>
            <label
              className={cn(
                'inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-line-container px-1.5 text-size-badge text-muted-foreground',
                (!sizesSupported || !activePoint) && 'opacity-45',
              )}
            >
              <span aria-hidden>{t('rowHeight')}</span>
              <Input
                key={`row-height-${sizeInputKey}`}
                data-testid="xlsx-edit-row-height"
                type="number"
                min={20}
                max={300}
                step={4}
                defaultValue={activeRowHeight}
                disabled={!sizesSupported || !activePoint}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    event.currentTarget.blur()
                  }
                }}
                onBlur={(event) => {
                  const raw = event.currentTarget.value.trim()
                  const parsed = Number(raw)
                  if (raw === '' || !Number.isFinite(parsed)) {
                    event.currentTarget.value = String(activeRowHeight)
                    return
                  }
                  const clamped = Math.min(300, Math.max(20, Math.round(parsed)))
                  event.currentTarget.value = String(clamped)
                  setSelectionSize('rowHeight', clamped)
                }}
                className="h-5 w-14 rounded-md border border-line-container bg-background px-1 text-label tabular-nums text-foreground outline-none focus-visible:ring-2 focus-visible:ring-line-selected disabled:opacity-60"
              />
            </label>
            <ToolButton
              title={t('autoColTitle')}
              onClick={autoFitColumnWidths}
              disabled={!sizesSupported || !activeSheet}
              testId="xlsx-edit-auto-col-width"
            >
              {t('autoCol')}
            </ToolButton>
            <ToolButton
              title={t('autoRowTitle')}
              onClick={autoFitRowHeights}
              disabled={!sizesSupported || !activeSheet}
              testId="xlsx-edit-auto-row-height"
            >
              {t('autoRow')}
            </ToolButton>
            <NativeSelect
              data-tooltip={t('freezeTitle')}
              aria-label={t('freezeTitle')}
              value={freezeSelectValue}
              disabled={!sizesSupported || !activeSheet}
              onChange={(event) => {
                const [nextRows, nextCols] = event.target.value.split(':').map(Number)
                setFrozenPanes(nextRows || 0, nextCols || 0)
              }}
              className="h-7 max-w-[128px] rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground outline-none disabled:opacity-45"
              data-testid="xlsx-edit-freeze-panes"
            >
              {FREEZE_PRESETS.map((option) => (
                <option key={option.value} value={option.value}>
                  {t(option.label)}
                </option>
              ))}
              {hasCustomFreeze ? (
                <option value={freezeSelectValue}>
                  {t('frozenSummary', { rows: freezeRows, cols: freezeCols })}
                </option>
              ) : null}
            </NativeSelect>
            <ToolButton
              title={autoFilterActive ? t('filterOff') : t('filterOn')}
              onClick={toggleAutoFilter}
              disabled={!sizesSupported || !activeSheet}
              active={autoFilterActive}
              testId="xlsx-edit-autofilter-toggle"
            >
              <Filter className="h-3.5 w-3.5" />
              {t('filter')}
            </ToolButton>
            {autoFilterActive ? (
              <span
                className="shrink-0 whitespace-nowrap text-size-badge text-muted-foreground"
                data-testid="xlsx-edit-filter-count"
              >
                {t('filterCount', {
                  visible: Math.max(0, visibleRowIndexes.length - 1),
                  total: Math.max(0, rows.length - 1),
                })}
              </span>
            ) : null}
            <span className="mx-0.5 h-5 w-px shrink-0 bg-line-container" aria-hidden="true" />
            <ToolButton
              title={activeRowHidden ? t('unhideRowTitle') : t('hideRowTitle')}
              onClick={() => toggleHiddenSelection('row')}
              disabled={!sizesSupported || !activeSheet || !activePoint}
              active={activeRowHidden}
              testId="xlsx-edit-toggle-hide-row"
            >
              <EyeOff className="h-3.5 w-3.5" />
              {activeRowHidden ? t('unhideRow') : t('hideRow')}
            </ToolButton>
            <ToolButton
              title={activeColHidden ? t('unhideColTitle') : t('hideColTitle')}
              onClick={() => toggleHiddenSelection('col')}
              disabled={!sizesSupported || !activeSheet || !activePoint}
              active={activeColHidden}
              testId="xlsx-edit-toggle-hide-col"
            >
              <EyeOff className="h-3.5 w-3.5" />
              {activeColHidden ? t('unhideCol') : t('hideCol')}
            </ToolButton>
            <ToolButton
              title={activeSheet?.protected ? t('unprotectTitle') : t('protectTitle')}
              onClick={toggleSheetProtection}
              disabled={!sizesSupported || !activeSheet}
              active={Boolean(activeSheet?.protected)}
              testId="xlsx-edit-toggle-protect"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {activeSheet?.protected ? t('unprotect') : t('protect')}
            </ToolButton>
            <ToolButton
              title={t('condFormatTitle')}
              onClick={() => setFeaturePanel((prev) => (prev === 'cond' ? null : 'cond'))}
              disabled={!sizesSupported || !activeSheet}
              active={featurePanel === 'cond'}
              testId="xlsx-edit-cond-format"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {t('condFormat')}
            </ToolButton>
            <ToolButton
              title={t('dataValidationTitle')}
              onClick={() => setFeaturePanel((prev) => (prev === 'validate' ? null : 'validate'))}
              disabled={!sizesSupported || !activeSheet}
              active={featurePanel === 'validate'}
              testId="xlsx-edit-data-validation"
            >
              <ListChecks className="h-3.5 w-3.5" />
              {t('dataValidation')}
            </ToolButton>
            <ToolButton
              title={t('sparklineTitle')}
              onClick={openSparklinePanel}
              disabled={!sizesSupported || !activeSheet}
              active={featurePanel === 'sparkline'}
              testId="xlsx-edit-sparkline-toggle"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              {t('sparkline')}
            </ToolButton>
            <ToolButton
              title={t('chartInsertTitle')}
              onClick={openChartPanel}
              disabled={!chartsSupported || !activeSheet}
              active={featurePanel === 'chart'}
              testId="xlsx-edit-chart-toggle"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              {t('chart')}
              {chartDrafts.length > 0 ? ` (${chartDrafts.length})` : ''}
            </ToolButton>
            <ToolButton
              title={t('pivotTitle')}
              onClick={openPivotPanel}
              disabled={!activeSheet}
              active={featurePanel === 'pivot'}
              testId="xlsx-edit-pivot-toggle"
            >
              <Table2 className="h-3.5 w-3.5" />
              {t('pivot')}
            </ToolButton>
          </div>

          {formulaAiOpen ? (
            <div
              className="flex flex-col gap-1.5 border-b border-line-divider bg-muted-soft px-3 py-2 text-label"
              data-testid="xlsx-edit-ai-formula-panel"
            >
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  data-testid="xlsx-edit-ai-formula-input"
                  value={formulaAiInstruction}
                  placeholder={t('aiFormulaPlaceholder')}
                  disabled={formulaAiBusy}
                  onChange={(event) => setFormulaAiInstruction(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !formulaAiBusy) {
                      event.preventDefault()
                      void runFormulaAi()
                    }
                  }}
                  className="h-7 min-w-0 flex-1 rounded-md border border-line-container bg-background px-2 text-label text-foreground outline-none focus-visible:ring-2 focus-visible:ring-line-selected disabled:opacity-60"
                />
                <Button
                  variant="default"
                  size="xs"
                  type="button"
                  data-testid="xlsx-edit-ai-formula-run"
                  onClick={() => void runFormulaAi()}
                  disabled={formulaAiBusy || !formulaAiInstruction.trim()}
                  className="shrink-0 text-size-badge"
                >
                  {formulaAiBusy ? (
                    <Loading iconOnly size="md" className="h-3.5 w-3.5" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  {t('aiFormulaRun')}
                </Button>
              </div>
              <p className="text-size-badge text-muted-foreground">{t('aiFormulaHint')}</p>
              {formulaAiResult ? (
                <div
                  className="rounded-md border border-line-container bg-background px-2.5 py-2"
                  data-testid="xlsx-edit-ai-formula-result"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-foreground">
                      {t('aiFormulaPreviewTitle')}
                    </span>
                    <span className="text-size-badge text-muted-foreground">
                      {selectedRangeRef}
                      {formulaAiTargetCount > 1
                        ? ` · ${t('aiFormulaSummary', { count: formulaAiTargetCount })}`
                        : ''}
                    </span>
                  </div>
                  <div
                    className="mt-1 break-all text-label font-medium text-foreground"
                    data-testid="xlsx-edit-ai-formula-code"
                  >
                    {formulaAiResult.formula}
                  </div>
                  <p className="mt-1 text-size-badge text-muted-foreground">
                    {formulaAiResult.explanation}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <Button
                      variant="default"
                      size="sm"
                      type="button"
                      data-testid="xlsx-edit-ai-formula-apply"
                      onClick={applyFormulaAiResult}
                    >
                      {t('aiFormulaApply')}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      type="button"
                      data-testid="xlsx-edit-ai-formula-discard"
                      onClick={() => setFormulaAiResult(null)}
                    >
                      {t('aiFormulaDiscard')}
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {insightsOpen ? (
            <div className="border-b border-line-divider bg-muted-soft px-3 py-2">
              <SheetAiInsightsPanel
                sheetKey={activeSheet?.id ?? ''}
                sheetName={activeSheet?.name ?? 'Sheet1'}
                getPayload={buildSheetInsightsRequest}
                onClose={() => setInsightsOpen(false)}
              />
            </div>
          ) : null}

          {featurePanel === 'cond' ? (
            <div
              className="flex flex-wrap items-center gap-1.5 bg-muted-soft px-3 py-1.5 text-label"
              data-testid="xlsx-edit-cond-panel"
            >
              <NativeSelect
                aria-label={t('condRuleLabel')}
                value={condKind}
                onChange={(event) => setCondKind(event.target.value as XlsxConditionalKind)}
                className="h-7 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground outline-none"
              >
                <option value="greaterThan">{t('condGreaterThan')}</option>
                <option value="lessThan">{t('condLessThan')}</option>
                <option value="between">{t('condBetween')}</option>
                <option value="equal">{t('condEqual')}</option>
                <option value="contains">{t('condContains')}</option>
                <option value="duplicate">{t('condDuplicate')}</option>
              </NativeSelect>
              {condKind !== 'duplicate' ? (
                <Input
                  value={condValue}
                  onChange={(event) => setCondValue(event.target.value)}
                  placeholder={
                    condKind === 'contains' ? t('condTextPlaceholder') : t('condValuePlaceholder')
                  }
                  className="h-7 w-24 rounded-md border border-line-container bg-background px-2 text-label text-foreground outline-none focus-visible:ring-2 focus-visible:ring-line-selected"
                />
              ) : null}
              {condKind === 'between' ? (
                <Input
                  value={condValue2}
                  onChange={(event) => setCondValue2(event.target.value)}
                  placeholder={t('condValue2Placeholder')}
                  className="h-7 w-24 rounded-md border border-line-container bg-background px-2 text-label text-foreground outline-none focus-visible:ring-2 focus-visible:ring-line-selected"
                />
              ) : null}
              <label className="inline-flex h-7 items-center gap-1 rounded-md border border-line-container px-1.5 text-size-badge text-muted-foreground">
                <span>{t('condFillLabel')}</span>
                <Input
                  type="color"
                  aria-label={t('condFillLabel')}
                  value={condFill}
                  onChange={(event) => setCondFill(event.target.value)}
                  className="inline-block h-4 w-5 cursor-pointer rounded-none border-0 bg-transparent p-0 shadow-none"
                />
              </label>
              <label className="inline-flex h-7 items-center gap-1 rounded-md border border-line-container px-1.5 text-size-badge text-muted-foreground">
                <span>{t('condColorLabel')}</span>
                <Input
                  type="color"
                  aria-label={t('condColorLabel')}
                  value={condColor}
                  onChange={(event) => setCondColor(event.target.value)}
                  className="inline-block h-4 w-5 cursor-pointer rounded-none border-0 bg-transparent p-0 shadow-none"
                />
              </label>
              <ToolButton
                title={t('condApplyTitle')}
                onClick={applyConditionalRule}
                testId="xlsx-edit-cond-apply"
              >
                {t('applyToSelection')}
              </ToolButton>
              <ToolButton
                title={t('condClearTitle')}
                onClick={clearConditionalRules}
                disabled={(activeSheet?.conditionalFormats?.length ?? 0) === 0}
                testId="xlsx-edit-cond-clear"
              >
                {t('clearRules')}
              </ToolButton>
              <span className="text-size-badge text-muted-foreground">
                {t('ruleCount', { count: activeSheet?.conditionalFormats?.length ?? 0 })}
              </span>
            </div>
          ) : null}

          {featurePanel === 'validate' ? (
            <div
              className="flex flex-wrap items-center gap-1.5 bg-muted-soft px-3 py-1.5 text-label"
              data-testid="xlsx-edit-validation-panel"
            >
              <NativeSelect
                aria-label={t('validationTypeLabel')}
                value={validationType}
                onChange={(event) =>
                  setValidationType(event.target.value as XlsxDataValidationType)
                }
                className="h-7 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground outline-none"
              >
                <option value="list">{t('validationList')}</option>
                <option value="whole">{t('validationWhole')}</option>
                <option value="decimal">{t('validationDecimal')}</option>
                <option value="textLength">{t('validationTextLength')}</option>
                <option value="date">{t('validationDate')}</option>
                <option value="time">{t('validationTime')}</option>
                <option value="custom">{t('validationCustom')}</option>
              </NativeSelect>
              {validationType !== 'list' && validationType !== 'custom' ? (
                <NativeSelect
                  aria-label={t('validationOperatorLabel')}
                  value={validationOperator}
                  onChange={(event) =>
                    setValidationOperator(event.target.value as XlsxDataValidationOperator)
                  }
                  className="h-7 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground outline-none"
                >
                  <option value="between">{t('opBetween')}</option>
                  <option value="notBetween">{t('opNotBetween')}</option>
                  <option value="equal">{t('opEqual')}</option>
                  <option value="notEqual">{t('opNotEqual')}</option>
                  <option value="greaterThan">{t('opGreaterThan')}</option>
                  <option value="lessThan">{t('opLessThan')}</option>
                  <option value="greaterThanOrEqual">{t('opGte')}</option>
                  <option value="lessThanOrEqual">{t('opLte')}</option>
                </NativeSelect>
              ) : null}
              <NativeSelect
                aria-label={t('validationErrorStyleLabel')}
                value={validationErrorStyle}
                onChange={(event) =>
                  setValidationErrorStyle(event.target.value as XlsxDataValidationErrorStyle)
                }
                className="h-7 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground outline-none"
              >
                <option value="stop">{t('validationErrorStyleStop')}</option>
                <option value="warning">{t('validationErrorStyleWarning')}</option>
                <option value="information">{t('validationErrorStyleInformation')}</option>
              </NativeSelect>
              <Checkbox
                checked={validationAllowBlank}
                onChange={setValidationAllowBlank}
                label={t('validationAllowBlankLabel')}
              />
              <Input
                value={validationFormula1}
                onChange={(event) => setValidationFormula1(event.target.value)}
                placeholder={
                  validationType === 'list'
                    ? t('validationListPlaceholder')
                    : validationType === 'custom'
                      ? t('validationCustomPlaceholder')
                      : t('validationFormula1Placeholder')
                }
                className="h-7 w-40 rounded-md border border-line-container bg-background px-2 text-label text-foreground outline-none focus-visible:ring-2 focus-visible:ring-line-selected"
              />
              {validationType !== 'list' &&
              (validationOperator === 'between' || validationOperator === 'notBetween') ? (
                <Input
                  value={validationFormula2}
                  onChange={(event) => setValidationFormula2(event.target.value)}
                  placeholder={t('validationFormula2Placeholder')}
                  className="h-7 w-24 rounded-md border border-line-container bg-background px-2 text-label text-foreground outline-none focus-visible:ring-2 focus-visible:ring-line-selected"
                />
              ) : null}
              <Input
                value={validationPrompt}
                onChange={(event) => setValidationPrompt(event.target.value)}
                placeholder={t('validationPromptPlaceholder')}
                className="h-7 w-36 rounded-md border border-line-container bg-background px-2 text-label text-foreground outline-none focus-visible:ring-2 focus-visible:ring-line-selected"
              />
              <ToolButton
                title={t('validationApplyTitle')}
                onClick={applyValidationRule}
                testId="xlsx-edit-validation-apply"
              >
                {t('applyToSelection')}
              </ToolButton>
              <ToolButton
                title={t('validationClearTitle')}
                onClick={clearValidationRules}
                disabled={(activeSheet?.dataValidations?.length ?? 0) === 0}
                testId="xlsx-edit-validation-clear"
              >
                {t('clearRules')}
              </ToolButton>
              <span className="text-size-badge text-muted-foreground">
                {t('ruleCount', { count: activeSheet?.dataValidations?.length ?? 0 })}
              </span>
            </div>
          ) : null}

          {featurePanel === 'sparkline' ? (
            <div
              className="flex flex-wrap items-center gap-1.5 bg-muted-soft px-3 py-1.5 text-label"
              data-testid="xlsx-edit-sparkline-panel"
            >
              <NativeSelect
                aria-label={t('sparklineTypeLabel')}
                value={sparklineType}
                onChange={(event) => setSparklineType(event.target.value as XlsxSparklineType)}
                className="h-7 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground outline-none"
              >
                <option value="line">{t('sparklineTypeLine')}</option>
                <option value="column">{t('sparklineTypeColumn')}</option>
                <option value="winLoss">{t('sparklineTypeWinLoss')}</option>
              </NativeSelect>
              <label className="inline-flex h-7 items-center gap-1 rounded-md border border-line-container px-1.5 text-size-badge text-muted-foreground">
                <span>{t('sparklineTargetLabel')}</span>
                <Input
                  value={sparklineTarget}
                  onChange={(event) => setSparklineTarget(event.target.value.toUpperCase())}
                  placeholder="G2"
                  aria-label={t('sparklineTargetLabel')}
                  data-testid="xlsx-edit-sparkline-target"
                  className="h-5 w-14 border-0 bg-transparent text-label text-foreground outline-none"
                />
              </label>
              <label className="inline-flex h-7 items-center gap-1 rounded-md border border-line-container px-1.5 text-size-badge text-muted-foreground">
                <span>{t('sparklineColorLabel')}</span>
                <Input
                  type="color"
                  aria-label={t('sparklineColorLabel')}
                  value={sparklineColor}
                  onChange={(event) => setSparklineColor(event.target.value)}
                  className="inline-block h-4 w-5 cursor-pointer rounded-none border-0 bg-transparent p-0 shadow-none"
                />
              </label>
              <ToolButton
                title={t('sparklineApplyTitle')}
                onClick={applySparkline}
                testId="xlsx-edit-sparkline-apply"
              >
                {t('sparklineApply')}
              </ToolButton>
              <ToolButton
                title={t('sparklineClearTitle')}
                onClick={clearSparklines}
                disabled={(activeSheet?.sparklines?.length ?? 0) === 0}
                testId="xlsx-edit-sparkline-clear"
              >
                {t('sparklineClear')}
              </ToolButton>
              <span className="text-size-badge text-muted-foreground">
                {t('sparklineHint', { count: activeSheet?.sparklines?.length ?? 0 })}
              </span>
            </div>
          ) : null}

          {featurePanel === 'chart' ? (
            <div className="bg-muted-soft px-3 py-2 text-label" data-testid="xlsx-edit-chart-panel">
              <div className="flex flex-wrap items-center gap-1.5">
                <BarChart3 className="h-3.5 w-3.5 text-muted-foreground" />
                <NativeSelect
                  aria-label={t('chartTypeLabel')}
                  value={chartType}
                  onChange={(event) => setChartType(event.target.value as XlsxChartType)}
                  data-testid="xlsx-edit-chart-type"
                  className="h-7 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground outline-none"
                >
                  <option value="bar">{t('chartTypeBar')}</option>
                  <option value="barH">{t('chartTypeBarH')}</option>
                  <option value="scatter">{t('chartTypeScatter')}</option>
                  <option value="bubble">{t('chartTypeBubble')}</option>
                  <option value="radar">{t('chartTypeRadar')}</option>
                  <option value="line">{t('chartTypeLine')}</option>
                  <option value="pie">{t('chartTypePie')}</option>
                  <option value="doughnut">{t('chartTypeDoughnut')}</option>
                  <option value="area">{t('chartTypeArea')}</option>
                  <option value="waterfall">{t('chartTypeWaterfall')}</option>
                </NativeSelect>
                <Input
                  value={chartTitle}
                  onChange={(event) => setChartTitle(event.target.value)}
                  placeholder={t('chartTitlePlaceholder')}
                  aria-label={t('chartTitleLabel')}
                  data-testid="xlsx-edit-chart-title-input"
                  className="h-7 w-36 rounded-md border border-line-container bg-background px-2 text-label text-foreground outline-none focus-visible:ring-2 focus-visible:ring-line-selected"
                />
                <Input
                  value={chartRange}
                  onChange={(event) => setChartRange(event.target.value)}
                  placeholder={t('chartRangePlaceholder')}
                  aria-label={t('chartRangeLabel')}
                  data-testid="xlsx-edit-chart-range-input"
                  className="h-7 w-28 rounded-md border border-line-container bg-background px-2 text-label text-foreground outline-none focus-visible:ring-2 focus-visible:ring-line-selected"
                />
                <Input
                  value={chartAnchor}
                  onChange={(event) => setChartAnchor(event.target.value)}
                  placeholder={t('chartAnchorPlaceholder')}
                  aria-label={t('chartAnchorLabel')}
                  data-testid="xlsx-edit-chart-anchor-input"
                  className="h-7 w-20 rounded-md border border-line-container bg-background px-2 text-label text-foreground outline-none focus-visible:ring-2 focus-visible:ring-line-selected"
                />
                <ToolButton
                  title={t('chartInsert')}
                  onClick={insertChartDraft}
                  disabled={!chartsSupported || !activeSheet}
                  testId="xlsx-edit-chart-insert"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t('chartInsert')}
                </ToolButton>
              </div>
              {chartDrafts.length === 0 ? (
                <p className="mt-2 text-size-badge text-muted-foreground">{t('chartEmpty')}</p>
              ) : (
                <div
                  className="mt-2 max-h-[280px] space-y-2 overflow-auto"
                  data-testid="xlsx-edit-chart-list"
                >
                  {chartDrafts.map((draft) => {
                    const owner = workbookState.sheets.find((item) => item.id === draft.sheetId)
                    const previewData = owner
                      ? xlsxChartPreviewData(
                          owner.rows,
                          draft.range,
                          draft.type,
                          owner.startRow,
                          owner.startCol,
                        )
                      : null
                    return (
                      <div
                        key={draft.id}
                        data-testid={`xlsx-edit-chart-item-${draft.id}`}
                        className="rounded-md bg-muted-soft p-2"
                      >
                        <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                          <NativeSelect
                            aria-label={t('chartTypeLabel')}
                            value={draft.type}
                            onChange={(event) =>
                              updateChartDraft(draft.id, {
                                type: event.target.value as XlsxChartType,
                              })
                            }
                            data-testid={`xlsx-edit-chart-item-type-${draft.id}`}
                            className="h-6 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground outline-none"
                          >
                            <option value="bar">{t('chartTypeBar')}</option>
                            <option value="barH">{t('chartTypeBarH')}</option>
                            <option value="scatter">{t('chartTypeScatter')}</option>
                            <option value="bubble">{t('chartTypeBubble')}</option>
                            <option value="radar">{t('chartTypeRadar')}</option>
                            <option value="line">{t('chartTypeLine')}</option>
                            <option value="pie">{t('chartTypePie')}</option>
                            <option value="doughnut">{t('chartTypeDoughnut')}</option>
                            <option value="area">{t('chartTypeArea')}</option>
                            <option value="waterfall">{t('chartTypeWaterfall')}</option>
                          </NativeSelect>
                          <Input
                            value={draft.title}
                            onChange={(event) =>
                              updateChartDraft(draft.id, { title: event.target.value })
                            }
                            aria-label={t('chartTitleLabel')}
                            data-testid={`xlsx-edit-chart-item-title-${draft.id}`}
                            className="h-6 w-32 rounded-md border border-line-container bg-background px-1.5 text-label text-foreground outline-none focus-visible:border-line-focus"
                          />
                          <Input
                            value={draft.range}
                            onChange={(event) =>
                              updateChartDraft(draft.id, { range: event.target.value })
                            }
                            aria-label={t('chartRangeLabel')}
                            data-testid={`xlsx-edit-chart-item-range-${draft.id}`}
                            className="h-6 w-24 rounded-md border border-line-container bg-background px-1.5 text-label text-foreground outline-none focus-visible:border-line-focus"
                          />
                          <span className="text-size-badge text-muted-foreground">
                            {owner?.name ?? draft.sheetName}
                          </span>
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => removeChartDraft(draft)}
                            aria-label={t('chartDelete')}
                            data-testid={`xlsx-edit-chart-delete-${draft.id}`}
                            className="ml-auto text-size-badge"
                          >
                            <Trash2 className="h-3 w-3" />
                            {t('chartDelete')}
                          </Button>
                        </div>
                        <div className="max-w-[420px]">
                          <XlsxChartPreview
                            type={draft.type}
                            title={draft.title}
                            data={previewData}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          ) : null}

          {featurePanel === 'pivot' ? (
            <div className="bg-muted-soft px-3 py-2 text-label" data-testid="xlsx-edit-pivot-panel">
              <div className="flex flex-wrap items-center gap-1.5">
                <Table2 className="h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  value={pivotRange}
                  onChange={(event) => setPivotRange(event.target.value)}
                  placeholder={t('pivotRangePlaceholder')}
                  aria-label={t('pivotRangeLabel')}
                  data-testid="xlsx-edit-pivot-range"
                  className="h-7 w-28 rounded-md border border-line-container bg-background px-2 text-size-badge text-foreground outline-none focus-visible:ring-2 focus-visible:ring-line-selected"
                />
                <NativeSelect
                  aria-label={t('pivotRowField')}
                  value={pivotRowField}
                  onChange={(event) => setPivotRowField(Number(event.target.value))}
                  data-testid="xlsx-edit-pivot-row-field"
                  className="h-7 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground outline-none"
                >
                  {pivotFields.map((field, index) => (
                    <option key={`row-${index}`} value={index}>
                      {t('pivotRowField')}：{field}
                    </option>
                  ))}
                </NativeSelect>
                <NativeSelect
                  aria-label={t('pivotColumnField')}
                  value={pivotColumnField === null ? '' : String(pivotColumnField)}
                  onChange={(event) =>
                    setPivotColumnField(
                      event.target.value === '' ? null : Number(event.target.value),
                    )
                  }
                  data-testid="xlsx-edit-pivot-column-field"
                  className="h-7 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground outline-none"
                >
                  <option value="">{t('pivotNoColumnField')}</option>
                  {pivotFields.map((field, index) => (
                    <option key={`col-${index}`} value={index}>
                      {t('pivotColumnField')}：{field}
                    </option>
                  ))}
                </NativeSelect>
                <NativeSelect
                  aria-label={t('pivotValueField')}
                  value={pivotValueField}
                  onChange={(event) => setPivotValueField(Number(event.target.value))}
                  data-testid="xlsx-edit-pivot-value-field"
                  className="h-7 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground outline-none"
                >
                  {pivotFields.map((field, index) => (
                    <option key={`value-${index}`} value={index}>
                      {t('pivotValueField')}：{field}
                    </option>
                  ))}
                </NativeSelect>
                <NativeSelect
                  aria-label={t('pivotAggregation')}
                  value={pivotAggregation}
                  onChange={(event) =>
                    setPivotAggregation(event.target.value as XlsxPivotAggregation)
                  }
                  data-testid="xlsx-edit-pivot-aggregation"
                  className="h-7 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground outline-none"
                >
                  <option value="sum">{t('pivotSum')}</option>
                  <option value="count">{t('pivotCount')}</option>
                  <option value="average">{t('pivotAverage')}</option>
                  <option value="max">{t('pivotMax')}</option>
                  <option value="min">{t('pivotMin')}</option>
                </NativeSelect>
                <ToolButton
                  title={t('pivotInsert')}
                  onClick={insertPivotSheet}
                  disabled={!sheetsSupported || !pivotResult || pivotResult.recordCount === 0}
                  testId="xlsx-edit-pivot-insert"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t('pivotInsert')}
                </ToolButton>
                <ToolButton
                  title={t('pivotNativeInsert')}
                  onClick={() => {
                    const rect = parseXlsxChartRange(pivotRange)
                    if (!rect || !activeSheet || !sheetsSupported || !pivotResult || pivotResult.recordCount === 0) {
                      toast.error(t('pivotEmpty'))
                      return
                    }
                    if (pivotAggregation === 'max' || pivotAggregation === 'min') {
                      toast.error(t('pivotNativeUnsupported'))
                      return
                    }
                    setNativePivotPending({
                      sourceSheet: activeSheet.name,
                      rowField: pivotRowField,
                      valueField: pivotValueField,
                      aggregate: pivotAggregation,
                      range: {
                        startRow: rect.r1,
                        startCol: rect.c1,
                        rowCount: rect.r2 - rect.r1 + 1,
                        colCount: rect.c2 - rect.c1 + 1,
                      },
                    })
                    toast.success(t('pivotNativeQueued'))
                  }}
                  disabled={!sheetsSupported || !pivotResult || pivotResult.recordCount === 0}
                  testId="xlsx-edit-pivot-native-insert"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t('pivotNativeInsert')}
                </ToolButton>
              </div>
              {pivotFields.length === 0 ? (
                <p className="mt-2 text-size-badge text-destructive">{t('pivotInvalidRange')}</p>
              ) : pivotResult && pivotResult.recordCount > 0 ? (
                <>
                  <p className="mt-1.5 text-size-badge text-muted-foreground">
                    {t('pivotRecordCount', { count: pivotResult.recordCount })}
                  </p>
                  <div
                    className="mt-2 max-h-[260px] overflow-auto rounded-md bg-muted-soft"
                    data-testid="xlsx-edit-pivot-preview"
                  >
                    <table className="w-full border-collapse text-size-badge">
                      <thead>
                        <tr className="bg-muted-soft text-foreground">
                          <th className="border-b border-r border-line-divider px-2 py-1 text-left font-medium">
                            {pivotFields[pivotRowField] ?? t('pivotRowField')}
                          </th>
                          {(pivotColumnField === null || pivotResult.columnLabels.length === 0
                            ? [pivotFields[pivotValueField] ?? t('pivotValueField')]
                            : pivotResult.columnLabels
                          ).map((label, index) => (
                            <th
                              key={`pivot-head-${index}`}
                              className="border-b border-r border-line-divider px-2 py-1 text-right font-medium"
                            >
                              {label}
                            </th>
                          ))}
                          <th className="px-2 py-1 text-right font-medium">{t('pivotTotal')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pivotResult.rowLabels.map((label, r) => (
                          <tr key={`pivot-row-${label}-${r}`}>
                            <th className="border-b border-r border-line-divider px-2 py-1 text-left font-normal text-foreground">
                              {label}
                            </th>
                            {(pivotResult.values[r] ?? []).map((value, c) => (
                              <td
                                key={`pivot-cell-${r}-${c}`}
                                className="border-b border-r border-line-divider px-2 py-1 text-right tabular-nums text-foreground"
                              >
                                {formatPivotPreviewValue(value)}
                              </td>
                            ))}
                            <td className="px-2 py-1 text-right font-medium tabular-nums text-foreground">
                              {formatPivotPreviewValue(pivotResult.rowTotals[r] ?? null)}
                            </td>
                          </tr>
                        ))}
                        <tr className="bg-muted-soft font-medium text-foreground">
                          <th className="px-2 py-1 text-left">{t('pivotTotal')}</th>
                          {pivotResult.columnTotals.map((value, c) => (
                            <td
                              key={`pivot-col-total-${c}`}
                              className="px-2 py-1 text-right tabular-nums"
                            >
                              {formatPivotPreviewValue(value)}
                            </td>
                          ))}
                          <td className="px-2 py-1 text-right tabular-nums">
                            {formatPivotPreviewValue(pivotResult.grandTotal)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <p className="mt-2 text-size-badge text-muted-foreground">{t('pivotEmpty')}</p>
              )}
              {!sheetsSupported ? (
                <p className="mt-2 text-size-badge text-muted-foreground">
                  {t('pivotUnsupported')}
                </p>
              ) : null}
            </div>
          ) : null}

          {linkOpen ? (
            <div
              className="flex flex-wrap items-center gap-1.5 bg-muted-soft px-3 py-1.5 text-label"
              data-testid="xlsx-edit-link-panel"
            >
              <Link2 className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-size-badge font-medium text-foreground">{selectedRef}</span>
              <Input
                value={linkDraft}
                onChange={(event) => {
                  setLinkDraft(event.target.value)
                  setLinkError(false)
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    saveHyperlink()
                  } else if (event.key === 'Escape') {
                    setLinkOpen(false)
                  }
                }}
                placeholder={t('linkPlaceholder')}
                data-testid="xlsx-edit-link-input"
                className="h-7 w-72 rounded-md border border-line-container bg-background px-2 text-label text-foreground outline-none focus-visible:ring-2 focus-visible:ring-line-selected"
              />
              <ToolButton
                title={t('linkSave')}
                onClick={saveHyperlink}
                testId="xlsx-edit-link-save"
              >
                {t('linkSave')}
              </ToolButton>
              {activeHyperlink ? (
                <ToolButton
                  title={t('linkRemove')}
                  onClick={() => {
                    if (!activeSheet || !selectedRef) return
                    mutate((state) => ({
                      ...state,
                      sheets: state.sheets.map((item) =>
                        item.id === activeSheet.id
                          ? withSheetHyperlink(item, selectedRef, '')
                          : item,
                      ),
                    }))
                    setLinkOpen(false)
                  }}
                  testId="xlsx-edit-link-remove"
                >
                  {t('linkRemove')}
                </ToolButton>
              ) : null}
              {linkError ? (
                <span className="text-size-badge text-destructive">{t('linkInvalid')}</span>
              ) : null}
              <Button
                size="icon-xs"
                type="button"
                variant="icon-muted"
                aria-label={t('closeFind')}
                onClick={() => setLinkOpen(false)}
                className="ml-auto"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          ) : null}

          {commentOpen ? (
            <div
              className="flex flex-wrap items-center gap-1.5 bg-muted-soft px-3 py-1.5 text-label"
              data-testid="xlsx-edit-comment-panel"
            >
              <MessageSquare className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-size-badge font-medium text-foreground">{selectedRef}</span>
              <Input
                value={commentDraft}
                onChange={(event) => setCommentDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    saveComment()
                  } else if (event.key === 'Escape') {
                    setCommentOpen(false)
                  }
                }}
                placeholder={t('commentPlaceholder')}
                data-testid="xlsx-edit-comment-input"
                className="h-7 w-72 rounded-md border border-line-container bg-background px-2 text-label text-foreground outline-none focus-visible:ring-2 focus-visible:ring-line-selected"
              />
              <ToolButton
                title={t('commentSave')}
                onClick={saveComment}
                testId="xlsx-edit-comment-save"
              >
                {t('commentSave')}
              </ToolButton>
              {activeComment ? (
                <ToolButton
                  title={t('commentRemove')}
                  onClick={removeComment}
                  testId="xlsx-edit-comment-remove"
                >
                  {t('commentRemove')}
                </ToolButton>
              ) : null}
              <Button
                size="icon-xs"
                type="button"
                variant="icon-muted"
                aria-label={t('closeFind')}
                onClick={() => setCommentOpen(false)}
                className="ml-auto"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          ) : null}

          {findOpen ? (
            <div className="flex flex-wrap items-center gap-1.5 bg-muted-soft px-3 py-1.5 text-label">
              <SearchInput
                ref={findInputRef}
                focusOnMount
                value={findText}
                onChange={(event) => setFindText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    findNext()
                  } else if (event.key === 'Escape') {
                    event.preventDefault()
                    setFindOpen(false)
                  }
                }}
                placeholder={t('findPlaceholder')}
                wrapperClassName="w-44"
                data-testid="xlsx-edit-find-input"
              />
              <Input
                value={replaceText}
                onChange={(event) => setReplaceText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    event.preventDefault()
                    setFindOpen(false)
                  }
                }}
                placeholder={t('replacePlaceholder')}
                className="h-7 w-40 rounded-md border border-line-container bg-background px-2 text-label text-foreground outline-none focus-visible:ring-2 focus-visible:ring-line-selected"
              />
              <ToolButton title={t('findNextTitle')} onClick={findNext}>
                {t('findNext')}
              </ToolButton>
              <ToolButton title={t('replaceAllTitle')} onClick={replaceAll}>
                {t('replaceAll')}
              </ToolButton>
              <Button
                size="icon-xs"
                type="button"
                variant="icon-muted"
                aria-label={t('closeFind')}
                onClick={() => setFindOpen(false)}
                className="ml-auto"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          ) : null}

          {multiSortOpen ? (
            <div
              className="flex flex-wrap items-center gap-1.5 bg-muted-soft px-3 py-1.5 text-label"
              data-testid="xlsx-edit-multi-sort-panel"
            >
              <span>{t('sortPrimaryLabel')}</span>
              <NativeSelect
                aria-label={t('sortPrimaryLabel')}
                value={String(multiSortPrimary)}
                onChange={(event) => {
                  const next = Number(event.target.value)
                  setMultiSortPrimary(next)
                  if (multiSortSecondary === next) setMultiSortSecondary(-1)
                }}
                className="h-7 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground outline-none"
              >
                {Array.from({ length: Math.max(1, sortColumnCount) }, (_, col) => (
                  <option key={col} value={String(col)}>
                    {t('sortColumnOption', { column: columnLetterOf(col) })}
                  </option>
                ))}
              </NativeSelect>
              <NativeSelect
                aria-label={t('sortPrimaryOrderLabel')}
                value={multiSortPrimaryDesc ? 'desc' : 'asc'}
                onChange={(event) => setMultiSortPrimaryDesc(event.target.value === 'desc')}
                className="h-7 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground outline-none"
              >
                <option value="asc">{t('sortAsc')}</option>
                <option value="desc">{t('sortDesc')}</option>
              </NativeSelect>
              <span>{t('sortSecondaryLabel')}</span>
              <NativeSelect
                aria-label={t('sortSecondaryLabel')}
                value={String(multiSortSecondary)}
                onChange={(event) => setMultiSortSecondary(Number(event.target.value))}
                className="h-7 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground outline-none"
              >
                <option value="-1">{t('sortSecondaryNone')}</option>
                {Array.from({ length: Math.max(1, sortColumnCount) }, (_, col) => (
                  <option key={col} value={String(col)} disabled={col === multiSortPrimary}>
                    {t('sortColumnOption', { column: columnLetterOf(col) })}
                  </option>
                ))}
              </NativeSelect>
              {multiSortSecondary >= 0 ? (
                <NativeSelect
                  aria-label={t('sortSecondaryOrderLabel')}
                  value={multiSortSecondaryDesc ? 'desc' : 'asc'}
                  onChange={(event) => setMultiSortSecondaryDesc(event.target.value === 'desc')}
                  className="h-7 rounded-md border border-line-container bg-background px-1 text-size-badge text-foreground outline-none"
                >
                  <option value="asc">{t('sortAsc')}</option>
                  <option value="desc">{t('sortDesc')}</option>
                </NativeSelect>
              ) : null}
              <Button
                size="sm"
                type="button"
                onClick={() => {
                  const keys: { col: number; descending: boolean }[] = [
                    { col: multiSortPrimary, descending: multiSortPrimaryDesc },
                  ]
                  if (multiSortSecondary >= 0) {
                    keys.push({ col: multiSortSecondary, descending: multiSortSecondaryDesc })
                  }
                  if (applySortByKeys(keys)) setMultiSortOpen(false)
                }}
                data-testid="xlsx-edit-multi-sort-apply"
              >
                {t('sortApply')}
              </Button>
              <Button
                size="icon-xs"
                type="button"
                variant="icon-muted"
                aria-label={t('closeSort')}
                onClick={() => setMultiSortOpen(false)}
                className="ml-auto"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          ) : null}

          <div
            ref={scrollRef}
            role="grid"
            aria-label={t('gridAria')}
            tabIndex={0}
            onKeyDown={handleRootKeyDown}
            onCopy={handleCopy}
            onPaste={handlePaste}
            className="min-h-0 flex-1 overflow-auto outline-none"
            onScroll={(event) => {
              const root = event.currentTarget
              const next = {
                width: root.clientWidth,
                height: root.clientHeight,
                scrollTop: root.scrollTop,
                scrollLeft: root.scrollLeft,
              }
              setGridViewport((previous) =>
                previous.width === next.width &&
                previous.height === next.height &&
                previous.scrollTop === next.scrollTop &&
                previous.scrollLeft === next.scrollLeft
                  ? previous
                  : next,
              )
            }}
          >
            <table className="border-collapse text-label" data-testid="xlsx-edit-table">
              <thead className="sticky top-0 z-10">
                <tr>
                  <th className="sticky left-0 z-20 h-7 w-10 border border-line-container bg-muted px-1 py-1 text-size-badge text-muted-foreground" />
                  {gridWindow.leftSpacer > 0 ? (
                    <th
                      aria-hidden
                      data-testid="xlsx-edit-col-spacer"
                      className="h-7 border-0 p-0"
                      style={{ width: gridWindow.leftSpacer, minWidth: gridWindow.leftSpacer }}
                    />
                  ) : null}
                  {renderedColIndexes.map((col) => {
                    const width = activeSheet?.colWidths[(activeSheet.startCol ?? 0) + col] ?? 96
                    return (
                      <th
                        key={`col-${col}`}
                        style={{ minWidth: width, width }}
                        className="relative h-7 border border-line-container bg-muted px-1.5 py-1 text-size-badge font-medium text-muted-foreground"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span>{xlsxColumnRef((activeSheet?.startCol ?? 0) + col)}</span>
                          {autoFilterActive ? (
                            <Button
                              size="icon-xs"
                              type="button"
                              variant="icon-muted"
                              aria-label={t('filterColAria', { index: col + 1 })}
                              data-tooltip={t('filterColTitle')}
                              data-testid={`xlsx-edit-filter-${col}`}
                              onMouseDown={(event) => event.stopPropagation()}
                              onClick={(event) => {
                                event.stopPropagation()
                                openFilterPopover(col)
                              }}
                              className={cn("shrink-0", filterColumns[col] && 'bg-muted-soft text-foreground')}
                            >
                              <Filter className="h-3 w-3" />
                            </Button>
                          ) : null}
                        </div>
                        {autoFilterActive && filterPopoverCol === col ? (
                          <div
                            data-testid="xlsx-edit-filter-popover"
                            className="absolute left-0 top-full z-popover mt-0.5 w-44 rounded-lg border border-line-container bg-card p-2 text-left text-label font-normal normal-case text-foreground shadow-elevation-lg"
                          >
                            <div className="max-h-44 space-y-0.5 overflow-auto pr-1">
                              {uniqueFilterValues(col).map((value) => (
                                <label
                                  key={value || '__blank__'}
                                  className="flex cursor-pointer items-center gap-1.5 rounded px-1 py-0.5 hover:bg-muted"
                                >
                                  <Checkbox
                                    checked={filterDraft.includes(value)}
                                    onChange={(checked) =>
                                      setFilterDraft((previous) =>
                                        checked
                                          ? [...previous, value]
                                          : previous.filter((item) => item !== value),
                                      )
                                    }
                                    className="h-3.5 w-3.5 shrink-0"
                                  />
                                  <span className="truncate">
                                    {value === '' ? t('blankValue') : value}
                                  </span>
                                </label>
                              ))}
                            </div>
                            <div className="mt-1.5 flex items-center justify-between gap-1 pt-1.5">
                              <Button
                                size="xs"
                                type="button"
                                variant="ghost"
                                onClick={() => clearColumnFilter(col)}
                                className="text-size-badge"
                              >
                                {t('clearCol')}
                              </Button>
                              <Button
                                size="xs"
                                type="button"
                                variant="default"
                                onClick={() => applyColumnFilter(col)}
                                className="text-size-badge"
                              >
                                {t('confirm')}
                              </Button>
                            </div>
                          </div>
                        ) : null}
                      </th>
                    )
                  })}
                  {gridWindow.rightSpacer > 0 ? (
                    <th
                      aria-hidden
                      data-testid="xlsx-edit-col-spacer"
                      className="h-7 border-0 p-0"
                      style={{ width: gridWindow.rightSpacer, minWidth: gridWindow.rightSpacer }}
                    />
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {renderedGridRows.map(({ position: rowPosition, rowIndex }) => {
                  const row = rows[rowIndex] ?? []
                  const rowNo = (activeSheet?.startRow ?? 0) + rowIndex + 1
                  const frozenTop = frozenTopByRow.get(rowIndex)
                  return (
                    <React.Fragment key={`row-wrap-${rowIndex}`}>
                    {gridWindow.topSpacer > 0 && rowPosition === gridPinnedRows ? (
                      <tr
                        aria-hidden
                        data-testid="xlsx-edit-row-spacer"
                        style={{ height: gridWindow.topSpacer }}
                      >
                        <td
                          colSpan={gridSpacerColSpan}
                          className="border-0 p-0"
                          style={{ height: gridWindow.topSpacer }}
                        />
                      </tr>
                    ) : null}
                    <tr
                      key={`row-${rowIndex}`}
                      style={
                        activeSheet?.rowHeights[rowNo]
                          ? { height: activeSheet.rowHeights[rowNo] }
                          : undefined
                      }
                    >
                      <th
                        style={frozenTop !== undefined ? { top: frozenTop } : undefined}
                        className={cn(
                          'sticky left-0 border border-line-container bg-muted px-1 py-1 text-size-badge font-normal text-muted-foreground',
                          frozenTop !== undefined ? 'z-30' : 'z-10',
                        )}
                      >
                        {rowNo}
                      </th>
                      {gridWindow.leftSpacer > 0 ? (
                        <td
                          aria-hidden
                          data-testid="xlsx-edit-col-spacer"
                          className="border-0 p-0"
                          style={{ width: gridWindow.leftSpacer, minWidth: gridWindow.leftSpacer }}
                        />
                      ) : null}
                      {renderedColIndexes.map((colIndex) => {
                        const display = row[colIndex] ?? ''
                        const spanKey = `${rowIndex}:${colIndex}`
                        if (mergeMaps.covered.has(spanKey)) return null
                        const span = mergeMaps.starts.get(spanKey)
                        const ref = activeSheet ? cellRefAt(activeSheet, rowIndex, colIndex) : ''
                        const style = activeSheet?.styles[ref]
                        const isSingleCell =
                          selection &&
                          selection.anchor.row === rowIndex &&
                          selection.anchor.col === colIndex &&
                          isSingleSelection
                        const active =
                          selection?.anchor.row === rowIndex && selection?.anchor.col === colIndex
                        const remotePeer = activeSheet
                          ? collab.peers.find(
                              (peer) =>
                                !peer.isSelf &&
                                peer.sheetName === activeSheet.name &&
                                peer.ref === ref,
                            )
                          : undefined
                        const inSelection = Boolean(
                          rect &&
                          rowIndex >= rect.r1 &&
                          rowIndex <= rect.r2 &&
                          colIndex >= rect.c1 &&
                          colIndex <= rect.c2,
                        )
                        const modified = activeSheet
                          ? (activeSheet.raws[rowIndex]?.[colIndex] ?? '') !==
                            originRawAt(
                              activeSheet,
                              originRef.current.get(activeSheet.id),
                              rowIndex,
                              colIndex,
                            )
                          : false
                        const rawValue = activeSheet?.raws[rowIndex]?.[colIndex] ?? ''
                        const listOptions =
                          isSingleCell && activeSheet
                            ? listValidationOptionsAt(activeSheet, ref)
                            : null
                        const width =
                          activeSheet?.colWidths[(activeSheet.startCol ?? 0) + colIndex] ?? 96
                        const frozenLeft = frozenLeftByCol.get(colIndex)
                        const isFrozenCell = frozenTop !== undefined || frozenLeft !== undefined
                        const cellCss = styleToCss(style)
                        const textRotationCss = cellRotationCss(style)
                        const cellHyperlink = activeSheet?.hyperlinks?.[ref]
                        const condCss = conditionalStyleAt(rowIndex, colIndex)
                        const sparkline = activeSheet?.sparklines?.find(
                          (rule) => rule.target === ref,
                        )
                        const mergedCss = { ...cellCss, ...condCss }
                        const peerCss = remotePeer
                          ? { outline: `2px solid ${remotePeer.color}`, outlineOffset: -2 }
                          : {}
                        const cellStyle: React.CSSProperties = isFrozenCell
                          ? {
                              ...mergedCss,
                              ...peerCss,
                              ...(!mergedCss.backgroundColor
                                ? { backgroundColor: 'var(--color-background, #fff)' }
                                : {}),
                              ...(frozenTop !== undefined ? { top: frozenTop } : {}),
                              ...(frozenLeft !== undefined ? { left: frozenLeft } : {}),
                              position: 'sticky',
                              zIndex: frozenTop !== undefined || frozenLeft !== undefined ? 20 : 0,
                            }
                          : { ...mergedCss, ...peerCss }
                        return (
                          <TapTarget asChild key={`cell-${colIndex}`}><td
                            key={`cell-${colIndex}`}
                            data-testid="xlsx-edit-cell"
                            data-cell-ref={activeSheet ? `${activeSheet.id}!${ref}` : undefined}
                            data-remote-peer={remotePeer?.name}
                            rowSpan={span?.rowSpan}
                            colSpan={span?.colSpan}
                            style={cellStyle}
                            onMouseDown={(event) => {
                              if (event.button !== 0) return
                              const target = event.target as HTMLElement
                              if (target.tagName === 'INPUT' || target.tagName === 'SELECT') return
                              event.preventDefault()
                              resetEditSession()
                              findCursorRef.current = null
                              draggingRef.current = true
                              const point = { row: rowIndex, col: colIndex }
                              setSelection((previous) =>
                                event.shiftKey && previous
                                  ? { anchor: previous.anchor, focus: point }
                                  : { anchor: point, focus: point },
                              )
                              if (event.shiftKey) scrollRef.current?.focus({ preventScroll: true })
                            }}
                            onMouseEnter={() => {
                              if (!draggingRef.current) return
                              setSelection((previous) =>
                                previous
                                  ? {
                                      anchor: previous.anchor,
                                      focus: { row: rowIndex, col: colIndex },
                                    }
                                  : previous,
                              )
                            }}
                            className={cn(
                              'h-8 border border-line-container p-0 align-middle',
                              inSelection && 'bg-muted-soft',
                              active && 'ring-2 ring-inset ring-line-selected',
                              modified && !inSelection && 'bg-amber-50 dark:bg-warning-tint',
                              !isSingleCell && 'hover:bg-muted/50',
                            )}
                          >
                            {isSingleCell && listOptions ? (
                              <NativeSelect
                                aria-label={t('validationListPick')}
                                value={listOptions.includes(rawValue) ? rawValue : ''}
                                onChange={(event) =>
                                  updateCellRaw(rowIndex, colIndex, event.target.value)
                                }
                                onBlur={() => resetEditSession()}
                                className="h-8 w-full bg-transparent px-2 text-label text-foreground outline-none"
                              >
                                <option value="">{t('validationListPick')}</option>
                                {listOptions.map((option) => (
                                  <option key={option} value={option}>
                                    {option}
                                  </option>
                                ))}
                              </NativeSelect>
                            ) : isSingleCell ? (
                              <Input
                                ref={cellInputRef}
                                value={rawValue}
                                onChange={(event) =>
                                  updateCellRaw(rowIndex, colIndex, event.target.value)
                                }
                                onBlur={() => resetEditSession()}
                                onKeyDown={(event) => {
                                  if (event.key === 'Enter') {
                                    event.preventDefault()
                                    resetEditSession()
                                    moveFocus(1, 0)
                                  } else if (event.key === 'Tab') {
                                    event.preventDefault()
                                    resetEditSession()
                                    moveFocus(0, event.shiftKey ? -1 : 1)
                                  } else if (event.key === 'Escape') {
                                    event.currentTarget.blur()
                                  }
                                }}
                                style={{ minWidth: Math.max(64, width - 16) }}
                                className="h-8 w-full bg-transparent px-2 text-label text-foreground outline-none"
                              />
                            ) : (
                              <div
                                style={{
                                  minWidth: Math.max(64, width - 16),
                                  ...textRotationCss,
                                }}
                                className="min-h-8 w-full px-2 py-1.5 text-label text-foreground"
                              >
                                {sparkline && activeSheet ? (
                                  <SparklineCell rule={sparkline} sheet={activeSheet} />
                                ) : cellHyperlink ? (
                                  <span className="inline-flex max-w-full items-center gap-1 text-primary underline underline-offset-2">
                                    <span className="truncate">{display || cellHyperlink}</span>
                                    <Link2 className="h-3 w-3 shrink-0" />
                                  </span>
                                ) : (
                                  display
                                )}
                              </div>
                            )}
                          </td></TapTarget>
                        )
                      })}
                      {gridWindow.rightSpacer > 0 ? (
                        <td
                          aria-hidden
                          data-testid="xlsx-edit-col-spacer"
                          className="border-0 p-0"
                          style={{ width: gridWindow.rightSpacer, minWidth: gridWindow.rightSpacer }}
                        />
                      ) : null}
                    </tr>
                    </React.Fragment>
                  )
                })}
                {gridWindow.bottomSpacer > 0 ? (
                  <tr
                    aria-hidden
                    data-testid="xlsx-edit-row-spacer"
                    style={{ height: gridWindow.bottomSpacer }}
                  >
                    <td
                      colSpan={gridSpacerColSpan}
                      className="border-0 p-0"
                      style={{ height: gridWindow.bottomSpacer }}
                    />
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </>
      )}

      <SpreadsheetPrintDialog
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        input={printInput}
        initialSheetOptions={printDialogInitialOptions}
        onSheetOptionsChange={(options) => {
          if (!activeSheet) return
          const nextSetting: XlsxSheetPrintSetting = {
            printArea: (options.printRange ?? '').trim(),
            repeatTitleRows: options.repeatHeaderRows ?? 0,
          }
          setPrintSettings((prev) => {
            const current = prev[activeSheet.name]
            if (
              current &&
              current.printArea === nextSetting.printArea &&
              current.repeatTitleRows === nextSetting.repeatTitleRows
            ) {
              return prev
            }
            return { ...prev, [activeSheet.name]: nextSetting }
          })
        }}
      />
    </div>
  )
}

interface ToolButtonProps {
  readonly title: string
  readonly 'aria-label'?: string
  readonly onClick: () => void
  readonly disabled?: boolean
  readonly active?: boolean
  readonly testId?: string
  readonly children: React.ReactNode
}

function ToolButton({
  title,
  'aria-label': ariaLabel,
  onClick,
  disabled,
  active,
  testId,
  children,
}: ToolButtonProps) {
  return (
    <Tooltip content={title}>
      <span className="inline-flex">
        <Button
          type="button"
          variant="outline"
          size="xs"
          aria-label={ariaLabel ?? title}
          data-testid={testId}
          disabled={disabled}
          onMouseDown={(event) => event.preventDefault()}
          onClick={onClick}
          className={cn("min-w-7 shrink-0 gap-1 whitespace-nowrap text-size-badge", active
              ? 'border-line-selected bg-muted-soft text-foreground'
              : 'border-transparent text-muted-foreground hover:bg-muted hover:text-foreground', disabled ? 'cursor-not-allowed opacity-45' : '')}
        >
          {children}
        </Button>
      </span>
    </Tooltip>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
